import { pokerTerm } from './pokerText'
import type { LifetimeStats, RollPoint, VenueRecord } from '@/store/profile'
import type { SeatStats } from '@/lib/reads'
import type { PricedStreet } from '@/lib/coach'
import { bbPer100, emptyReviewStats, type EvidenceKey, type ReviewStats } from '@/lib/review/stats'
import { rollTrend } from '@/lib/rollRange'
import { venueById } from '@/config/venues'

// Coaching across hands — the membership's half of the coaching line.
//
// **The split, settled long before this file (Will, 2026-07-30): the hand is
// free, the player is paid.** `lib/coach.ts` reads one hand and stays
// `HandRecord -> HandRead | null`, and it must not grow a paid branch inside
// it. This module reads what you have done across every hand you have ever
// played and names what it costs you.
//
// The rule used to be written as "nothing here imports it", and that was a
// proxy for the real one rather than the thing itself. This file now takes the
// `PricedStreet` type from there, because there is one set of four streets and
// two spellings of it would be worse. **The property being protected is that
// `lib/coach.ts` never behaves differently for a member** — it holds by there
// being nothing in that file to gate, not by an import graph. See
// docs/membership.md.
//
// **This was left unspecced on purpose** (technology#56) until there was data
// to write it against, because a spec written first would have been a list of
// features we hoped the numbers supported. So everything below is derived from
// fields that are already persisted and already counted:
//
// - `tendencies`  — lifetime SeatStats for the hero. VPIP, aggression,
//   fold-to-bet and showdowns, counted hand by hand since v9.
// - `stats`       — lifetime counters, including showdowns actually won.
// - `venueRecords`— entries, wins and best finish per table.
// - `rollHistory` — the Roll sampled at every result since v7.
// - `reviewStats` — every priced decision, scored at the moment it was made
//   and summed in big blinds, since v20 (see lib/review/stats). The one input
//   that can say *where* the money goes rather than how often you fold.
//
// Nothing here is a model, a simulation or a guess. Every number is a ratio of
// two things that were counted.
//
// **Two rules this file holds itself to, and they are the reason it is worth
// paying for rather than just longer:**
//
// 1. **A leak carries its own sample.** Every finding says how many hands it is
//    drawn from, and none appears below its own minimum. A confident sentence
//    about eleven hands is worse than silence — it is the same mistake the
//    odds calculator prints an error bar to avoid.
// 2. **It never tells you to play more.** Not one finding here can be resolved
//    by sitting at another table, and none of them is a streak, a goal, or
//    anything you can be behind on. It is a mirror, not a lever — the rule
//    `lib/drills/rating.ts` already sets for progress, applied to coaching.

/** How many hands before this file will say anything at all about your play. */
export const DEEP_MIN_HANDS = 120
/** How many showdowns before the showdown findings are worth reading. */
export const DEEP_MIN_SHOWDOWNS = 25
/** How many results before the trend is a trend rather than a fortnight. */
export const DEEP_MIN_RESULTS = 12
/** How many priced decisions on a street before its cost is worth naming. */
export const DEEP_MIN_PRICED = 25
/**
 * Big blinds per hundred hands before a street is worth naming as *the* one.
 *
 * Under this it is noise dressed as a finding: the estimates behind it each
 * carry a band, and a street that has cost you a blind and a half over two
 * hundred hands has told you nothing you can act on.
 */
export const COSTLY_STREET_BB100 = 1.5

/**
 * Where a healthy number sits, per thing this file measures.
 *
 * **Named, because the report draws them.** Each finding below used to compare
 * against a literal, and the screen showed the sentence the comparison
 * produced. It now shows the number *on the band as well*, and a band typed out
 * a second time in a component is a band that disagrees with the sentence
 * beside it the first time somebody tunes one. So the meter and the verdict
 * read the same four numbers.
 *
 * `scale` is how much of the axis to draw — not a judgement, just the range a
 * human number lives in, so a marker at the far right means something.
 */
export const BANDS = {
  /** Hands entered voluntarily. */
  vpip: { band: [0.16, 0.55] as const, costlyAbove: 0.68, scale: [0, 1] as const },
  /** Share of continues that are bets or raises. */
  aggression: { band: [0.28, 0.72] as const, costlyBelow: 0.2, scale: [0, 1] as const },
  /** Share of bets faced that get folded to. */
  foldToBet: {
    band: [0.3, 0.62] as const,
    costlyAbove: 0.72,
    costlyBelow: 0.2,
    scale: [0, 1] as const,
  },
  /** Share of showdowns reached that are won. */
  showdown: { band: [0.4, 0.75] as const, costlyBelow: 0.32, scale: [0, 1] as const },
} as const

export type LeakSeverity = 'watch' | 'costly'

/**
 * The number behind a finding, ready to draw.
 *
 * Optional because not every finding has one: "you have entered The Pub nine
 * times and never won it" is a fact, not a position on a scale, and a meter
 * under it would be decoration.
 */
export interface LeakMetric {
  /**
   * What is being measured, in two or three words.
   *
   * Not the finding's title: that is a verdict ("you enter too many pots") and
   * a verdict is the wrong thing to write beside a marker on a scale. The
   * meter says *what* is plotted; the card around it says what it means.
   */
  label: string
  value: number
  /** Where a healthy number sits, from `BANDS`. */
  band: readonly [number, number]
  /** The axis to draw it on. */
  scale: readonly [number, number]
  unit: 'percent' | 'bb'
}

export interface Leak {
  id: string
  /** What it is, in four or five words. */
  title: string
  /** The number, stated plainly, with the sample it came from. */
  finding: string
  /** What to do differently. One sentence, actionable at a table. */
  advice: string
  severity: LeakSeverity
  /** Hands (or showdowns, or results) this is drawn from. */
  sample: number
  metric?: LeakMetric
  /**
   * Which bucket of kept hands proves it, if any.
   *
   * The report's answer to "says who?" — the worst few hands this has actually
   * happened in, kept as `/hand` tokens (see lib/review/stats). A finding with
   * none is not weaker, it just is not the kind of claim a single hand can show.
   */
  evidence?: EvidenceKey
}

export interface DeepCoachInput {
  tendencies: SeatStats
  stats: LifetimeStats
  venueRecords: Record<string, VenueRecord>
  rollHistory: readonly RollPoint[]
  /**
   * The career table of priced decisions. Optional so a caller that predates it
   * — or a profile synced from a device that does — still gets a report, minus
   * the findings that need it.
   */
  reviewStats?: ReviewStats
}

/** One street's share of what the priced decisions cost. */
export interface StreetCost {
  street: PricedStreet
  /** Big blinds given up per hundred hands. */
  bbPer100: number
  /** Decisions the price could settle: right plus wrong, never the close ones. */
  settled: number
  right: number
}

export interface DeepRead {
  /** Findings, worst first. Empty when there is nothing worth saying. */
  leaks: Leak[]
  /** What is going right, so a report is not only a list of faults. */
  strengths: Leak[]
  /** Hands counted. Null when there are too few to say anything. */
  hands: number | null
  /**
   * Why there is nothing to report, when there is nothing to report. Null once
   * the sample is there. A blank screen with no explanation is the worst thing
   * a paid feature can render.
   */
  waitingFor: string | null
  /**
   * What the priced decisions have cost, in big blinds per hundred hands, and
   * the sample under it. Null until there are enough of them.
   */
  cost: {
    bbPer100: number
    right: number
    wrong: number
    /** Inside the noise floor — neither right nor wrong, and said so. */
    close: number
    hands: number
  } | null
  /** The same, split by street, worst first. Empty below the sample. */
  streets: StreetCost[]
}

const pct = (n: number) => `${Math.round(n * 100)}%`

/**
 * Read a player across every hand they have played.
 *
 * Pure: it is handed the four persisted shapes and returns findings. No store,
 * no clock, no randomness, so the same profile always produces the same report
 * and it can be tested without a browser.
 */
export function deepRead(input: DeepCoachInput): DeepRead {
  const { tendencies: t, stats, venueRecords, rollHistory } = input
  const review = input.reviewStats ?? emptyReviewStats()
  const hands = t.handsDealt

  if (hands < DEEP_MIN_HANDS) {
    return {
      leaks: [],
      strengths: [],
      hands: null,
      cost: null,
      streets: [],
      waitingFor: `累计 ${DEEP_MIN_HANDS} 手后解锁报告。你已玩 ${hands} 手，目前样本还不足以判断牌风。`,
    }
  }

  const leaks: Leak[] = []
  const strengths: Leak[] = []

  // --- how many hands you enter --------------------------------------------
  // The bands are the ones `lib/reads.ts` already uses on opponents, so the
  // coach and the player dialog cannot describe the same behaviour two ways.
  const vpip = t.vpipHands / hands
  const vpipMetric: LeakMetric = {
    label: '入池率',
    value: vpip,
    band: BANDS.vpip.band,
    scale: BANDS.vpip.scale,
    unit: 'percent',
  }
  if (vpip > BANDS.vpip.band[1]) {
    leaks.push({
      id: 'too-loose',
      title: '入池过多',
      finding: `在 ${hands} 手中，你有 ${pct(vpip)} 主动入池。`,
      advice: '前位少玩边缘牌。这些底池往往对你不利。',
      severity: vpip > BANDS.vpip.costlyAbove ? 'costly' : 'watch',
      sample: hands,
      metric: vpipMetric,
      evidence: 'preflop-call',
    })
  } else if (vpip < BANDS.vpip.band[0]) {
    leaks.push({
      id: 'too-tight',
      title: '弃牌过多',
      finding: `在 ${hands} 手中，你只玩了 ${pct(vpip)}。`,
      advice: '不管玩不玩都要下盲注。庄位可以适当放宽开池范围。',
      severity: 'watch',
      sample: hands,
      metric: vpipMetric,
    })
  } else {
    strengths.push({
      id: 'selection',
      title: '选牌合理',
      finding: `你的入池率为 ${pct(vpip)}，处于合理范围。`,
      advice: '继续保持。',
      severity: 'watch',
      sample: hands,
      metric: vpipMetric,
    })
  }

  // --- betting versus calling ----------------------------------------------
  const actions = t.raises + t.calls
  if (actions >= 40) {
    const aggression = t.raises / actions
    const aggressionMetric: LeakMetric = {
      label: '下注与加注',
      value: aggression,
      band: BANDS.aggression.band,
      scale: BANDS.aggression.scale,
      unit: 'percent',
    }
    if (aggression < BANDS.aggression.band[0]) {
      leaks.push({
        id: 'passive',
        title: '跟注远多于主动下注',
        finding: `在 ${actions} 次继续投入筹码的行动中，下注或加注仅占 ${pct(aggression)}。`,
        advice: '跟注前想一想：主动出击能否直接赢下底池？跟注只能靠摊牌，下注还能让对手弃牌。',
        severity: aggression < BANDS.aggression.costlyBelow ? 'costly' : 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    } else if (aggression > BANDS.aggression.band[1]) {
      leaks.push({
        id: 'over-aggressive',
        title: '出手过于激进',
        finding: `在 ${actions} 次继续投入筹码的行动中，下注或加注占 ${pct(aggression)}。`,
        advice: '对手很少弃牌时，诈唬只会增加损失。在河牌圈拿弱牌可以随后过牌。',
        severity: 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    } else {
      strengths.push({
        id: 'aggression',
        title: '主动进攻',
        finding: `继续投入筹码时，下注或加注占 ${pct(aggression)}。`,
        advice: '继续保持。',
        severity: 'watch',
        sample: actions,
        metric: aggressionMetric,
      })
    }
  }

  // --- folding to bets ------------------------------------------------------
  if (t.betsFaced >= 40) {
    const foldRate = t.foldsToBet / t.betsFaced
    const foldMetric: LeakMetric = {
      label: '面对下注的弃牌率',
      value: foldRate,
      band: BANDS.foldToBet.band,
      scale: BANDS.foldToBet.scale,
      unit: 'percent',
    }
    if (foldRate > BANDS.foldToBet.band[1]) {
      leaks.push({
        id: 'folds-to-pressure',
        title: '太容易被打退',
        finding: `面对 ${t.betsFaced} 次下注，你有 ${pct(foldRate)} 选择弃牌。`,
        advice: '每局选一手通常会放弃的牌，尝试跟到摊牌。只用顶端范围继续，很容易被对手利用。',
        severity: foldRate > BANDS.foldToBet.costlyAbove ? 'costly' : 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
        evidence: 'tight-fold',
      })
    } else if (foldRate < BANDS.foldToBet.band[0]) {
      leaks.push({
        id: 'cannot-fold',
        title: '弃牌不够果断',
        finding: `面对 ${t.betsFaced} 次下注，你只有 ${pct(foldRate)} 选择弃牌。`,
        advice: '跟注前先算底池赔率。一次次勉强跟注，代价会越来越高。',
        severity: foldRate < BANDS.foldToBet.costlyBelow ? 'costly' : 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
        evidence: 'loose-call',
      })
    } else {
      strengths.push({
        id: 'discipline',
        title: '弃牌频率合理',
        finding: `面对 ${t.betsFaced} 次下注，你有 ${pct(foldRate)} 选择弃牌。`,
        advice: '继续保持。',
        severity: 'watch',
        sample: t.betsFaced,
        metric: foldMetric,
      })
    }
  }

  // --- what happens when you get there -------------------------------------
  // Both directions are real findings, and the high one is the counter-intuitive
  // one worth paying for: winning almost every showdown means the hands you
  // folded on the way were winners too.
  if (t.showdowns >= DEEP_MIN_SHOWDOWNS) {
    const winRate = stats.showdownsWon / t.showdowns
    const showdownMetric: LeakMetric = {
      label: '摊牌获胜',
      value: winRate,
      band: BANDS.showdown.band,
      scale: BANDS.showdown.scale,
      unit: 'percent',
    }
    if (winRate < BANDS.showdown.band[0]) {
      leaks.push({
        id: 'paying-off',
        title: '摊牌前跟注过多',
        finding: `在 ${t.showdowns} 次摊牌中，你赢了 ${pct(winRate)}。`,
        advice: '河牌跟注通常最贵。如果只能赢过诈唬，先判断对手是否会拿足够多的弱牌下注。',
        severity: winRate < BANDS.showdown.costlyBelow ? 'costly' : 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
        evidence: 'river-call',
      })
    } else if (winRate > BANDS.showdown.band[1]) {
      leaks.push({
        id: 'too-selective-late',
        title: '只用极强牌摊牌',
        finding: `在 ${t.showdowns} 次摊牌中，你赢了 ${pct(winRate)}，高于通常水平。`,
        advice: '你可能过早放弃了能赢的牌。偶尔用中等牌力跟到摊牌。',
        severity: 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
      })
    } else {
      strengths.push({
        id: 'showdown',
        title: '摊牌选牌合理',
        finding: `在 ${t.showdowns} 次摊牌中，你赢了 ${pct(winRate)}。`,
        advice: '继续保持。',
        severity: 'watch',
        sample: t.showdowns,
        metric: showdownMetric,
      })
    }
  }

  // --- where the money actually leaves by -----------------------------------
  //
  // **This is the finding none of the rates above can make.** "You win 38% of
  // your showdowns" is true and it does not say that the river is costing four
  // big blinds a hundred hands while the flop is costing nothing. Every number
  // here is a sum of decisions that were each priced at the moment they were
  // made (lib/review/stats) — counted, not modelled.
  const streets: StreetCost[] = (['preflop', 'flop', 'turn', 'river'] as const)
    .map((street) => {
      const tally = review.byStreet[street]
      const rate = bbPer100(tally, review.hands)
      // Settled, not priced: a spot the estimate could not call is in neither
      // column, so "51 of 80" would be quietly counting it as a failure.
      const settled = tally.priced - (tally.close ?? 0)
      return rate === null ? null : { street, bbPer100: rate, settled, right: tally.right }
    })
    .filter((s): s is StreetCost => s !== null && s.settled >= DEEP_MIN_PRICED)
    .sort((a, b) => b.bbPer100 - a.bbPer100)

  const leakiest = streets[0]
  if (leakiest && leakiest.bbPer100 >= COSTLY_STREET_BB100) {
    leaks.push({
      id: `leaky-${leakiest.street}`,
      title: `${pokerTerm(leakiest.street)}损失最多`,
      finding: `在 ${leakiest.settled} 次可评估决策中，${pokerTerm(leakiest.street)}的跟注和弃牌平均每百手损失 ${leakiest.bbPer100.toFixed(1)} 个大盲注。`,
      advice:
        leakiest.street === 'river'
          ? '河牌圈没有下一张牌可等。只能赢过诈唬时，多考虑弃牌。'
          : `每局选一次通常会在${pokerTerm(leakiest.street)}继续的情况，先算底池赔率再行动。`,
      severity: leakiest.bbPer100 >= 4 ? 'costly' : 'watch',
      sample: leakiest.settled,
      evidence: leakiest.street === 'river' ? 'river-call' : undefined,
    })
  }

  // Which way the mistakes go, when there are enough of them to have a shape.
  const calls = review.calls
  const folds = review.folds
  if (calls.priced + folds.priced >= DEEP_MIN_PRICED * 2) {
    const callCost = calls.bbLost
    const foldCost = folds.bbLost
    if (callCost > foldCost * 2) {
      leaks.push({
        id: 'costly-calls',
        title: '主要损失来自跟注',
        finding: `在 ${calls.priced + folds.priced} 次决策中，跟注造成的损失占 ${pct(callCost / (callCost + foldCost))}。`,
        advice: '试着每局多放弃一次勉强说服自己做出的跟注。',
        severity: 'watch',
        sample: calls.priced + folds.priced,
        evidence: 'loose-call',
      })
    } else if (foldCost > callCost * 2) {
      leaks.push({
        id: 'costly-folds',
        title: '主要损失来自弃牌',
        finding: `在 ${calls.priced + folds.priced} 次决策中，弃牌造成的损失占 ${pct(foldCost / (callCost + foldCost))}。`,
        advice: '底池大、下注小时，即便牌力一般，也可能值得跟注。',
        severity: 'watch',
        sample: calls.priced + folds.priced,
        evidence: 'tight-fold',
      })
    }
  }

  // --- the table you keep going back to ------------------------------------
  // Entries and wins are counted per venue, so this is arithmetic rather than a
  // judgement. Only fires on a real sample at one table, because "0 from 3" is
  // not a pattern.
  const worst = Object.entries(venueRecords)
    .filter(([, r]) => r.entered >= 10)
    .map(([id, r]) => ({ id, ...r, rate: r.won / r.entered }))
    .sort((a, b) => a.rate - b.rate)[0]
  if (worst && worst.won === 0) {
    leaks.push({
      id: 'wrong-table',
      title: '这张牌桌不太顺利',
      // The record is keyed by id; the player knows the table by its name.
      finding: `你已参加${venueById(worst.id)?.name ?? 'one table'} ${worst.entered} 次，还没有夺冠。`,
      advice: '先降一级打，赢下比赛再回来挑战。',
      severity: 'costly',
      sample: worst.entered,
    })
  }

  // --- which way it is going ------------------------------------------------
  // The Roll at every recorded result. Halves compared rather than a fitted
  // line: a line implies a precision this sample does not have.
  if (rollHistory.length >= DEEP_MIN_RESULTS) {
    // The same function the graph's own sentence uses (lib/rollRange), so a
    // finding here and the line above the chart cannot disagree about which
    // way a run of results went.
    const trend = rollTrend(rollHistory)
    if (trend === 'up') {
      strengths.push({
        id: 'trending-up',
        title: '筹码稳步增长',
        finding: `最近 ${rollHistory.length} 局，后半段的平均筹码多于前半段。`,
        advice: '继续保持。',
        severity: 'watch',
        sample: rollHistory.length,
      })
    } else if (trend === 'down') {
      leaks.push({
        id: 'trending-down',
        title: '筹码有所下滑',
        finding: `最近 ${rollHistory.length} 局，后半段的平均筹码少于前半段。`,
        advice: '通常是注额过高。试着降低一级，观察表现。',
        severity: 'watch',
        sample: rollHistory.length,
      })
    }
  }

  // Worst first, and within a severity the bigger sample first: a finding drawn
  // from 400 hands outranks one drawn from 45.
  const rank = (a: Leak, b: Leak) =>
    a.severity === b.severity ? b.sample - a.sample : a.severity === 'costly' ? -1 : 1
  leaks.sort(rank)

  const close = (calls.close ?? 0) + (folds.close ?? 0)
  const settled = calls.priced + folds.priced - close
  const cost =
    settled >= DEEP_MIN_PRICED
      ? {
          bbPer100: ((calls.bbLost + folds.bbLost) / review.hands) * 100,
          right: calls.right + folds.right,
          wrong: settled - (calls.right + folds.right),
          close,
          hands: review.hands,
        }
      : null

  return { leaks, strengths, hands, waitingFor: null, cost, streets }
}

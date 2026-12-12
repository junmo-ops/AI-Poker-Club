// Collectible "special chips" — awards earned when something worth remembering
// happens (see docs/awards.md). Pure: definitions + detection only. The game
// store decides when to run detection and the profile store persists what's
// been earned; nothing here touches React or storage.

import { VENUES, type Venue } from '@/config/venues'
import { RANKS } from '@/config/ranks'
import { NICKNAMES, nicknameKeyFor } from '@/config/handNames'
import { CHALLENGEABLE_CAST, isChallengeTable } from '@/lib/challenge'
import type { Card } from '@/lib/poker/cards'

export type AwardKind = 'venue' | 'hand' | 'moment' | 'nickname' | 'journey' | 'scalp'

export interface AwardDef {
  id: string
  kind: AwardKind
  name: string
  /** How it's earned — shown on the shelf. */
  how: string
  /** Chip disc colour. */
  color: string
  /** Short motif stamped in the chip's centre. */
  glyph: string
}

const PIP = '#7c8cf0'
const SUIT_RED = '#f0574e'
const GOLD = '#e8b923'
const AMBER = '#e0a458'
const JADE = '#3fa78e'
/** The challenge tables' accent, so a scalp reads as one collection on sight. */
const VIOLET = '#9a7fd1'

/** Venue chips — earned by *winning* the venue, not entering it. */
const venueChips: AwardDef[] = VENUES.map((v, i) => ({
  id: `venue-${v.id}`,
  kind: 'venue',
  name: v.name,
  how: `赢下${v.name}`,
  color: v.accent,
  glyph: String(i + 1),
}))

/** Hand chips — first time the hand *wins a showdown* (a real moment, not a folded-out technicality). */
const handChips: AwardDef[] = [
  {
    id: 'hand-straight',
    kind: 'hand',
    name: '顺子',
    how: '以顺子赢下摊牌',
    color: SUIT_RED,
    glyph: 'ST',
  },
  {
    id: 'hand-flush',
    kind: 'hand',
    name: '同花',
    how: '以同花赢下摊牌',
    color: SUIT_RED,
    glyph: 'FL',
  },
  {
    id: 'hand-fullhouse',
    kind: 'hand',
    name: '葫芦',
    how: '以葫芦赢下摊牌',
    color: SUIT_RED,
    glyph: 'FH',
  },
  {
    id: 'hand-quads',
    kind: 'hand',
    name: '四条',
    how: '以四条赢下摊牌',
    color: SUIT_RED,
    glyph: '4K',
  },
  {
    id: 'hand-straightflush',
    kind: 'hand',
    name: '同花顺',
    how: '以同花顺赢下摊牌',
    color: SUIT_RED,
    glyph: 'SF',
  },
  {
    id: 'hand-royal',
    kind: 'hand',
    name: '皇家同花顺',
    how: '以皇家同花顺赢下摊牌',
    color: GOLD,
    glyph: 'RF',
  },
  {
    id: 'hand-wheel',
    kind: 'hand',
    name: '小顺子',
    how: '以 A-2-3-4-5 赢下摊牌',
    color: SUIT_RED,
    glyph: 'A5',
  },
]

/** Moment chips — plays that make a story. */
const momentChips: AwardDef[] = [
  {
    id: 'moment-sevendeuce',
    kind: 'moment',
    name: '七二奇迹',
    how: '手持 7-2 赢得底池',
    color: AMBER,
    glyph: '72',
  },
  {
    id: 'moment-knockout',
    kind: 'moment',
    name: '清场',
    how: '赢下全部底池并淘汰对手',
    color: AMBER,
    glyph: 'KO',
  },
  {
    id: 'moment-comeback',
    kind: 'moment',
    name: '绝地反击',
    how: '筹码跌至开局的十分之一后夺冠',
    color: AMBER,
    glyph: '10%',
  },
  {
    id: 'moment-chipandchair',
    kind: 'moment',
    name: '一息尚存',
    how: '只剩一个大盲注后逆转夺冠',
    color: AMBER,
    glyph: '1BB',
  },
  {
    id: 'moment-bullets',
    kind: 'moment',
    name: '双子弹',
    how: '手持 AA 赢得底池',
    color: AMBER,
    glyph: 'AA',
  },
  {
    id: 'moment-bigslick',
    kind: 'moment',
    name: '大滑头',
    how: '手持 AK 赢下摊牌',
    color: AMBER,
    glyph: 'AK',
  },
  {
    id: 'moment-doubleko',
    kind: 'moment',
    name: '一箭双雕',
    how: '一手淘汰两人',
    color: AMBER,
    glyph: '2×',
  },
]

// The three most iconic named hands keep their bespoke moment chips (The
// Bullets, Big Slick, The Seven Deuce) — they're not duplicated here.
const NICKNAME_MOMENTS = new Set(['AA', 'AK', '72o'])

/**
 * Nickname chips — win a pot holding one of poker's folk-named starting hands
 * (`config/handNames.ts`). Generated so the shelf tracks that list one-to-one,
 * minus the three hands that already have their own moment chip.
 */
const nicknameChips: AwardDef[] = Object.entries(NICKNAMES)
  .filter(([key]) => !NICKNAME_MOMENTS.has(key))
  .map(([key, name]) => ({
    id: `nickname-${key}`,
    kind: 'nickname',
    name,
    how: `手持 ${key.slice(0, 2)} 赢得底池`,
    color: JADE,
    glyph: key.slice(0, 2),
  }))

/**
 * Scalp chips: one per challengeable cast member, earned by beating them
 * heads-up at a challenge table. Generated from `CHALLENGEABLE_CAST` so the
 * collection tracks the cast one-to-one; the glyph is the first two letters of
 * the id, and a test keeps those unique so a new character cannot quietly ship
 * a duplicate.
 */
const scalpChips: AwardDef[] = CHALLENGEABLE_CAST.map((ch) => ({
  id: `scalp-${ch.id}`,
  kind: 'scalp',
  name: ch.name,
  how: `在挑战赛中击败${ch.name}`,
  color: VIOLET,
  glyph: ch.id.slice(0, 2).toUpperCase(),
}))

/**
 * The three journey rungs on the scalp collection.
 *
 * The top rung's threshold is the collection's size, not a literal 22: a 23rd
 * challenger would otherwise put it permanently out of reach. Its id carries no
 * number for the mirror-image reason: a persisted `journey-scalps-22` would be
 * orphaned the day the cast grew.
 */
const SCALP_RUNGS: readonly { id: string; at: number }[] = [
  { id: 'journey-scalps-5', at: 5 },
  { id: 'journey-scalps-13', at: 13 },
  { id: 'journey-scalps-all', at: CHALLENGEABLE_CAST.length },
]

const rankMin = (name: string) => RANKS.find((r) => r.name === name)!.min

/** Journey chips — the story of the grind. */
const journeyChips: AwardDef[] = [
  {
    id: 'journey-first',
    kind: 'journey',
    name: '首胜',
    how: '第一次赢得底池',
    color: PIP,
    glyph: '★',
  },
  {
    id: 'journey-kitchen',
    kind: 'journey',
    name: '东山再起',
    how: '赢得厨房小桌免费赛后，在再次破产前赢得一场晋级赛',
    color: PIP,
    glyph: '↺',
  },
  {
    id: 'journey-regular',
    kind: 'journey',
    name: '常客',
    how: '达到常客段位',
    color: PIP,
    glyph: '1K',
  },
  {
    id: 'journey-shark',
    kind: 'journey',
    name: '鲨鱼',
    how: '达到鲨鱼段位',
    color: PIP,
    glyph: '10K',
  },
  {
    id: 'journey-pro',
    kind: 'journey',
    name: '职业牌手',
    how: '达到职业牌手段位',
    color: PIP,
    glyph: '.1M',
  },
  {
    id: 'journey-legend',
    kind: 'journey',
    name: '传奇',
    how: '达到传奇段位',
    color: PIP,
    glyph: '1M',
  },
  {
    id: 'journey-scalps-5',
    kind: 'journey',
    name: '五连斩',
    how: '击败五名挑战者',
    color: PIP,
    glyph: '5',
  },
  {
    id: 'journey-scalps-13',
    kind: 'journey',
    name: '熟面孔',
    how: '击败十三名挑战者',
    color: PIP,
    glyph: '13',
  },
  {
    id: 'journey-scalps-all',
    kind: 'journey',
    name: '全员制霸',
    how: '击败所有挑战者',
    color: PIP,
    glyph: 'ALL',
  },
]

export const AWARDS: readonly AwardDef[] = [
  ...venueChips,
  ...handChips,
  ...momentChips,
  ...nicknameChips,
  ...scalpChips,
  ...journeyChips,
]

/** The scalp collection, in cast order. The shelf renders it as one block. */
export const SCALPS: readonly AwardDef[] = scalpChips

/** How many challengers a player has beaten, read off the chips they own. */
export const scalpCount = (owned: Record<string, number>): number =>
  SCALPS.filter((a) => owned[a.id] !== undefined).length

const byId = new Map(AWARDS.map((a) => [a.id, a]))
export const awardById = (id: string): AwardDef | undefined => byId.get(id)

/** Everything detection needs to know about a just-finished hand. */
export interface AwardContext {
  venue: Venue
  /** Hero won at least one pot this hand. */
  heroWon: boolean
  /** The hand went to showdown. */
  showdown: boolean
  /** Hero's evaluated hand at showdown (engine `result.evaluations`). */
  heroHand?: { name: string; description: string }
  /** Hero's hole cards this hand. */
  heroHole?: readonly Card[]
  /** Hero took every pot in a hand where an opponent was eliminated. */
  knockedOut: boolean
  /** Opponents busted in the just-finished hand (for a double knockout). */
  eliminatedCount: number
  /** The big blind in force this hand (for the chip-and-a-chair moment). */
  bigBlind: number
  /** Hero's lowest between-hands stack this tournament. */
  lowestStack: number
  /** The tournament's starting stack. */
  startingStack: number
  /** Hero just won the whole tournament. */
  tournamentWon: boolean
  /** The comeback flag: the player's current run started at the Kitchen Table. */
  cameFromFreeroll: boolean
  /** Peak Roll AFTER any prize was added. */
  peakRoll: number
  /**
   * The cast member being challenged, when this is a challenge table. Undefined
   * everywhere else, which is what keeps a scalp off a normal duel.
   */
  challengerId?: string
}

const isSevenDeuce = (hole?: readonly Card[]): boolean =>
  hole?.length === 2 &&
  new Set(hole.map((c) => c.rank)).size === 2 &&
  hole.every((c) => c.rank === '7' || c.rank === '2')

const isPocketAces = (hole?: readonly Card[]): boolean =>
  hole?.length === 2 && hole.every((c) => c.rank === 'A')

const isAceKing = (hole?: readonly Card[]): boolean => {
  if (hole?.length !== 2) return false
  const ranks = new Set(hole.map((c) => c.rank))
  return ranks.has('A') && ranks.has('K')
}

/** Newly earned chips for a finished hand — never re-grants anything in `owned`. */
export function detectAwards(ctx: AwardContext, owned: Record<string, number>): AwardDef[] {
  const earned: AwardDef[] = []
  const add = (id: string) => {
    if (owned[id] === undefined && !earned.some((a) => a.id === id)) {
      const def = byId.get(id)
      if (def) earned.push(def)
    }
  }

  // Hand chips certify a showdown win with the hand itself.
  if (ctx.heroWon && ctx.showdown && ctx.heroHand) {
    const { name, description } = ctx.heroHand
    if (name === 'Straight') add('hand-straight')
    if (name === 'Flush') add('hand-flush')
    if (name === 'Full House') add('hand-fullhouse')
    if (name === 'Four of a Kind') add('hand-quads')
    if (name === 'Straight Flush') add('hand-straightflush')
    if (description === 'Royal Flush') add('hand-royal') // a royal also earns the straight-flush chip
    if (name === 'Straight' && description === 'Straight, 5 High') add('hand-wheel')
  }

  // Moment chips.
  if (ctx.heroWon && isSevenDeuce(ctx.heroHole)) add('moment-sevendeuce')
  if (ctx.heroWon && isPocketAces(ctx.heroHole)) add('moment-bullets')
  if (ctx.heroWon && ctx.showdown && isAceKing(ctx.heroHole)) add('moment-bigslick')
  if (ctx.knockedOut) add('moment-knockout')
  if (ctx.knockedOut && ctx.eliminatedCount >= 2) add('moment-doubleko')
  if (ctx.tournamentWon && ctx.venue.freeroll !== true) {
    if (ctx.lowestStack <= ctx.startingStack / 10) add('moment-comeback')
    if (ctx.lowestStack <= ctx.bigBlind) add('moment-chipandchair')
  }

  // Nickname chips — any won pot holding a folk-named starting hand. The three
  // hands with bespoke moment chips have no `nickname-*` def, so `add` no-ops.
  if (ctx.heroWon && ctx.heroHole) {
    const key = nicknameKeyFor(ctx.heroHole)
    if (key) add(`nickname-${key}`)
  }

  // Venue + comeback chips fire on taking the table down (ladder venues only).
  if (ctx.tournamentWon && ctx.venue.freeroll !== true) {
    add(`venue-${ctx.venue.id}`)
    if (ctx.cameFromFreeroll) add('journey-kitchen')
  }

  // Scalps: taking the standing challenger's last chip. Only a win records one
  // (a loss rotates the challenger and nothing else), and only at a challenge
  // table, so the 2.5x duels are the one place a scalp can come from.
  //
  // The count is read off the chips already owned rather than the profile's
  // `challengeWins`, so detection does not care whether the store recorded the
  // win before or after it ran.
  if (ctx.tournamentWon && ctx.challengerId && isChallengeTable(ctx.venue)) {
    const scalpId = `scalp-${ctx.challengerId}`
    // A pinned character has no scalp chip, so they move no rung either.
    if (byId.has(scalpId)) {
      add(scalpId)
      const scalps = scalpCount(owned) + (owned[scalpId] === undefined ? 1 : 0)
      for (const rung of SCALP_RUNGS) if (scalps >= rung.at) add(rung.id)
    }
  }

  // The journey: first pot, then rank chips from the (already updated) peak Roll.
  if (ctx.heroWon) add('journey-first')
  if (ctx.peakRoll >= rankMin('Regular')) add('journey-regular')
  if (ctx.peakRoll >= rankMin('Shark')) add('journey-shark')
  if (ctx.peakRoll >= rankMin('Pro')) add('journey-pro')
  if (ctx.peakRoll >= rankMin('Legend')) add('journey-legend')

  return earned
}

import { actionText, pokerTerm, resultText } from '../pokerText'
/**
 * What to say at each step of a replayed hand.
 *
 * Two lines at most: **what happened**, and — only when it was one of your own
 * priced decisions — **what the price said about it**. Pure, so the sentence a
 * player reads is testable and cannot quietly become advice built on a card
 * they could not see.
 *
 * **Bets and raises get described, never graded.** What makes a bet good is
 * whether they fold, which is a guess about somebody else rather than a number
 * on the table — `lib/coach.ts` sets that line and everything downstream of it
 * keeps it. "You should have bet here" would be the first dishonest sentence in
 * the feature, and it would be the most quotable one.
 */

import { priceLine } from './grade'
import { HERO_ID, type ReplayStep } from './handState'
import { gradeMove, gradeable, type MoveGrade } from './moveGrade'
import type { ReviewHand } from './session'

export interface Commentary {
  /** What just happened, in a few words. */
  said: string
  /** The engine's read on it, when there is one to give. */
  verdict: string | null
  tone: 'good' | 'bad' | 'flat'
  /** The graded move this step landed on, for the chip beside the line. */
  move: MoveGrade | null
}

/** "Flop" → "The flop lands." */
const BOARD_LINE: Record<string, string> = {
  Flop: '翻牌圈。',
  Turn: '转牌圈。',
  River: '河牌圈。',
  Runout: '全下，发完剩余公共牌。',
}

export function commentaryAt(
  hand: ReviewHand,
  frame: ReplayStep,
  money: (n: number) => string,
  /** Memoised equity, shared with the seat badges. See `gradeMove`. */
  solve?: Parameters<typeof gradeMove>[2],
  /**
   * Somebody else's game (docs/games.md): the hero is called by their name,
   * and the price's second opinion, which talks to "you", is left out.
   */
  watching = false,
): Commentary {
  const { record } = hand
  const event = frame.lastEvent

  // Before the first step, and after the last: bookends, rather than an empty
  // line that reads as something failing to load.
  if (!event) return { said: '开始发牌。', verdict: null, tone: 'flat', move: null }

  if (event.kind === 'board') {
    return {
      said: BOARD_LINE[event.label] ?? `${pokerTerm(event.label)}。`,
      verdict: null,
      tone: 'flat',
      move: null,
    }
  }

  const mine = !watching && event.playerId === HERO_ID
  const said = `${mine ? '你' : event.playerName}${actionText(event, money)}。`
  const tail = frame.done && record.summary ? resultText(record.summary) : null

  // **Everybody's move is graded, not only yours** — seeing where the table
  // went wrong is most of what makes a replay worth stepping through, and the
  // arithmetic does not care whose turn it was (lib/review/moveGrade).
  const move = gradeMove(record, frame.lastIndex, solve, money, watching)
  if (!move) {
    // A hand from before the review kept what a rating needs shows nothing at
    // all otherwise, which reads as the feature being broken rather than as the
    // hand being old.
    const why = gradeable(record) ? tail : '本手早于评分功能上线，暂无评分。'
    return { said, verdict: why, tone: 'flat', move: null }
  }

  return {
    said,
    verdict: `${move.line}${watching ? '' : priceNote(hand, frame.lastIndex, move.bb)}`,
    tone:
      move.verdict === 'mistake' || move.verdict === 'blunder'
        ? 'bad'
        : move.verdict === 'standard'
          ? 'flat'
          : 'good',
    move,
  }
}

/**
 * The one sentence that stops a review teaching the wrong lesson.
 *
 * The rating is hindsight — every card face up — and hindsight is the point of
 * a replay. But a call that was right on the price and lost is not a mistake,
 * and a call that was wrong on the price and got there is not a read. Where the
 * two disagree, this says so, using the price the pot actually laid
 * (`lib/coach.ts`, which sees only what you could see).
 *
 * Only your own calls and folds carry that second opinion: they are the only
 * moves scored from a snapshot of what was visible at the time.
 */
function priceNote(hand: ReviewHand, eventIndex: number, gained: number): string {
  const priced = hand.decisions.find((d) => d.eventIndex === eventIndex)
  if (!priced || priced.verdict === 'unknowable') return ''
  if (priced.verdict === 'right' && gained < 0) {
    return priced.folded
      ? ` ${priceLine(priced)}，弃牌是对的，尽管这次跟注能赢。`
      : ` ${priceLine(priced)}，跟注是对的，只是这次对手的牌更好。`
  }
  if (priced.verdict === 'wrong' && gained > 0) {
    return priced.folded
      ? ` ${priceLine(priced)}，当时值得跟注，弃牌只是碰巧少输了。`
      : ` ${priceLine(priced)}，当时应该弃牌，这次只是运气好。`
  }
  return ''
}

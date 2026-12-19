import { determineWinners } from '../poker/handEval'
import { potSize, type HandState } from '../poker/engine'
import { RANKS, type Card } from '../poker/cards'

// Only cast IDs (or an anonymous human), never player-provided names.
export type Fact = {
  type:
    | 'open'
    | 'reraise'
    | 'shove'
    | 'heavy'
    | 'crowd'
    | 'pot'
    | 'paired'
    | 'suited'
    | 'connected'
    | 'showdown'
    | 'split'
    | 'swing'
    | 'river'
    | 'caught'
    | 'streak'
    | 'change'
    | 'pressure'
    | 'take'
  actor: string | null
  other: string | null
  bb: number
}
export type Past = { ago: number; event: Fact }
type SeatRef = (id: string) => string | null
const live = (p: HandState['players'][number]) => p.status === 'active' || p.status === 'allin'
const aggressive = (a: HandState['actions'][number]) => a.type === 'bet' || a.type === 'raise'
const units = (amount: number, bb: number) => Math.round((amount / bb) * 10) / 10

function boardChange(cards: Card[]): Fact['type'] | undefined {
  const last = cards.at(-1)
  if (!last) return
  const ranks = cards.map((c) => RANKS.indexOf(c.rank) + 2)
  if (
    cards.slice(0, -1).some((c) => c.rank === last.rank) ||
    (cards.length === 3 && new Set(ranks).size < 3)
  )
    return 'paired'
  if (cards.filter((c) => c.suit === last.suit).length >= 3) return 'suited'
  const connected = (values: number[]) => {
    const set = new Set(values)
    if (set.has(14)) set.add(1)
    return Array.from({ length: 11 }, (_, i) => i + 1).some((x) =>
      [x, x + 1, x + 2, x + 3].every((n) => set.has(n)),
    )
  }
  if (connected(ranks) && !connected(ranks.slice(0, -1))) return 'connected'
}

// No hand strength is inspected until the UI has actually exposed a showdown.
// Restrict comparisons to one winner in a single pot (no side pots).
function settlement(h: HandState, ref: SeatRef): Fact | undefined {
  const r = h.result!
  const amount = units(potSize(h), h.bigBlind)
  const shown = h.players.filter(live)
  const winners = r.potsAwarded[0]?.winners ?? []
  const single = r.potsAwarded.length === 1 && winners.length === 1
  if (!single)
    return {
      type: r.potsAwarded.length === 1 ? 'split' : 'showdown',
      actor: null,
      other: null,
      bb: amount,
    }
  const id = winners[0]
  const net = (p: HandState['players'][number]) => (r.payouts[p.id] ?? 0) - p.committedThisHand
  const loser = h.players.filter((p) => p.id !== id).sort((a, b) => net(a) - net(b))[0]
  const gain = units(net(h.players.find((p) => p.id === id)!), h.bigBlind)
  const base = { actor: ref(id), other: loser && net(loser) < 0 ? ref(loser.id) : null, bb: gain }
  if (
    r.showdown &&
    shown.length >= 2 &&
    h.community.length === 5 &&
    shown.every((p) => r.evaluations?.[p.id])
  ) {
    const river = h.actions.filter((a) => a.street === 'river')
    const bet = river.filter(aggressive).at(-1)
    if (
      bet &&
      bet.playerId !== id &&
      river.some((a) => a.type === 'call' && a.playerId === id) &&
      shown.some((p) => p.id === bet.playerId) &&
      r.evaluations?.[bet.playerId]?.name === 'High Card'
    ) {
      return { ...base, type: 'caught', other: ref(bet.playerId) }
    }
    const turn = determineWinners(
      shown.map((p) => ({ id: p.id, hole: p.hole })),
      h.community.slice(0, 4),
    )
    if (turn.winners.length === 1 && turn.winners[0] !== id)
      return { ...base, type: 'river', other: ref(turn.winners[0]) }
  }
  if (gain >= 12) return { ...base, type: 'swing' }
  if (r.showdown)
    return {
      ...base,
      type: 'showdown',
      other: shown.length === 2 ? ref(shown.find((p) => p.id !== id)!.id) : null,
    }
  if (gain >= 3) return { ...base, type: 'take', other: null }
}

export function detectEvent(before: HandState, h: HandState, ref: SeatRef): Fact | undefined {
  const a = h.actions.at(-1)
  if (!a) return
  if (h.result) return settlement(h, ref)
  const actor = ref(a.playerId)
  const p = h.players.find((p) => p.id === a.playerId)!
  const previous = before.actions.filter((x) => x.street === a.street && aggressive(x)).at(-1)
  const other = previous ? ref(previous.playerId) : null
  const bb = units(a.to, h.bigBlind)
  if (p.status === 'allin') return { type: 'shove', actor, other, bb }
  if (aggressive(a)) {
    if (previous) return { type: 'reraise', actor, other, bb }
    if (bb >= 6 || (a.street !== 'preflop' && a.to >= Math.max(potSize(before), 3 * h.bigBlind)))
      return { type: 'heavy', actor, other: null, bb }
    if (a.street === 'preflop') return { type: 'open', actor, other: null, bb }
    if (a.street === 'river' || a.to * 2 >= potSize(before))
      return { type: 'pressure', actor, other: null, bb }
  }
  const board = h.community.length > before.community.length && boardChange(h.community)
  if (board) return { type: board, actor: null, other: null, bb: 0 }
  if (potSize(before) < 20 * h.bigBlind && potSize(h) >= 20 * h.bigBlind)
    return { type: 'pot', actor: null, other: null, bb: 20 }
  if (h.street === 'flop' && before.street === 'preflop' && h.players.filter(live).length >= 3)
    return { type: 'crowd', actor: null, other: null, bb: 0 }
}

// A short, table-local log. Track observed preflop raises rather than inferring
// traits or intent. Only selected public facts survive a change of hand.
export class PublicHistory {
  private facts: { hand: number; event: Fact }[] = []
  private raised = new Map<string, number[]>()
  observe(before: HandState, h: HandState, hand: number, ref: SeatRef) {
    this.facts = this.facts.filter((x) => hand - x.hand <= 3)
    let event = detectEvent(before, h, ref)
    const a = h.actions.at(-1)
    const who = a && ref(a.playerId)
    if (who && a.street === 'preflop' && a.type === 'raise') {
      const hands = (this.raised.get(who) ?? []).filter((n) => hand - n <= 3)
      if (!hands.includes(hand)) {
        if (event?.type === 'open' && hands.includes(hand - 1)) event = { ...event, type: 'streak' }
        hands.push(hand)
        this.raised.set(who, hands)
      }
    }
    if (who && a.street === 'preflop' && a.type === 'fold' && !event) {
      const prior = this.raised.get(who) ?? []
      if (prior.includes(hand - 1) && prior.includes(hand - 2) && !prior.includes(hand))
        event = { type: 'change', actor: who, other: null, bb: 0 }
    }
    if (
      event &&
      ['caught', 'river', 'swing', 'reraise', 'shove', 'streak', 'showdown'].includes(event.type)
    ) {
      this.facts.push({ hand, event })
      this.facts = this.facts.slice(-16)
    }
    return event
  }
  related(hand: number, event: Fact, speaker: string): Past[] {
    // A result stands on its own. A previous winner is not evidence about
    // this hand. Only recall pressure from this actor or their shown river bet.
    if (
      !event.actor ||
      !['open', 'reraise', 'heavy', 'streak', 'change', 'shove', 'pressure'].includes(event.type)
    )
      return []
    return this.facts
      .filter(({ hand: prior, event: f }) => {
        if (prior >= hand || hand - prior > 3) return false
        if (f.type === 'caught') return f.other === event.actor
        // A specific rematch, never a bystander's unrelated prior result.
        if (['river', 'swing', 'showdown'].includes(f.type))
          return (
            !!event.other &&
            !!f.other &&
            ((f.actor === event.actor && f.other === event.other) ||
              (f.actor === event.other && f.other === event.actor))
          )
        if (f.actor !== event.actor) return false
        if (f.type === 'reraise')
          return f.other === speaker || (!!event.other && f.other === event.other)
        return f.type === 'streak' || f.type === 'shove'
      })
      .slice(-2)
      .map((f) => ({ ago: hand - f.hand, event: f.event }))
  }
}

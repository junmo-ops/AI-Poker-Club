import type { Action, HandState } from '../poker/engine'
import type { Form } from '../../config/cast'
import type { AiProfile } from '../poker/ai/policy'

// One shared random range plus a soft action bias. No ranks, equity or hole cards.
export function thinkingMs(
  h: HandState,
  move: Action,
  seat: { form?: Form; ai?: AiProfile } | undefined,
  rhythm: 'quick' | 'standard' | 'immersive',
  random = Math.random,
) {
  const actor = h.players[h.toActIndex]
  const cost = h.currentBet - actor.committedThisStreet
  const shove =
    cost > 0 &&
    (cost >= actor.stack ||
      h.players.some((p) => p.status === 'allin' && p.committedThisStreet === h.currentBet))
  const pressure = cost >= 6 * h.bigBlind || cost >= actor.stack * 0.33
  const bias = { fold: 0, check: 230, call: 520, bet: 1080, raise: 1230, draw: 0 }[move.type]
  const base = shove
    ? 3000 + random() * 3500
    : pressure
      ? 2400 + random() * 2150
      : 600 + random() * 1020 + bias * (0.55 + random() * 0.95)
  const character =
    (seat?.form === 'quiet' ? 1.1 : seat?.form === 'loud' ? 0.9 : 1) +
    ((seat?.ai?.tightness ?? 0.3) - (seat?.ai?.aggression ?? 0.3)) * 0.2
  return Math.round(base * character * { quick: 0.38, standard: 0.91, immersive: 1.13 }[rhythm])
}

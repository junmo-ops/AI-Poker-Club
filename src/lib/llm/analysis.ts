import type { TableMemory } from '../poker/ai/memory'
import { opponentRanges } from '../poker/ai/weightedRange'
import { mulberry32 } from '../poker/cards'
import type { HandState } from '../poker/engine'
import { estimateEquity } from '../poker/equity'

// Optional, local estimate only. Never send the ranges, reads or a policy action.
// Missing assist = original mode. A null share keeps the flexible persona preflop.
export type Assist = { share: number | null }
export function assistance(h: HandState, memory: TableMemory): Assist {
  if (h.street === 'preflop') return { share: null }
  const self = h.players[h.toActIndex]
  const field = h.players.filter(
    (p) => p !== self && (p.status === 'active' || p.status === 'allin'),
  )
  if (!field.length) return { share: null }
  const { equity } = estimateEquity({
    hole: self.hole,
    community: h.community,
    opponents: field.length,
    opponentRanges: opponentRanges(h, self, field, memory, 1),
    iterations: 1000,
    fastShowdown: true,
    // Keep simulation separate from both the deal and traditional AI draws.
    rng: mulberry32(390),
  })
  return { share: Number.isFinite(equity) ? Math.round(equity * 100) : null }
}

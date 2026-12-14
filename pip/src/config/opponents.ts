import type { AiProfile } from '@/lib/poker/ai/policy'

/** A human-readable play style from the seat's AI profile. */
export function styleFor(ai: AiProfile): string {
  const tight = ai.tightness >= 0.42
  const loose = ai.tightness <= 0.28
  const aggressive = ai.aggression >= 0.55
  const passive = ai.aggression <= 0.35
  if (tight && aggressive) return '紧凶型'
  if (loose && aggressive) return '松凶型'
  if (tight && passive) return '紧弱型'
  if (loose && passive) return '松弱型'
  return '均衡型'
}

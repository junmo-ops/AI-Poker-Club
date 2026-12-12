import { RING_TABLES, type Venue } from './venues'

export const FREE_ID = 'free'
export const sizes = [2, 3, 4, 6]
export const blinds = [10, 20, 50]
export const depths = [50, 100, 200]
export type PublicModel = { id: string; name: string }
export type FreeSpec = {
  seats: number
  bb: number
  depth: number
  mode: 'all' | 'classic' | 'custom'
  // ai0, ai1, ... in stable seat ID order. null explicitly opts out of T01.
  profiles: (string | null)[]
}
export function defaultSpec(models: PublicModel[]): FreeSpec {
  const first = models[0]?.id ?? null
  return {
    seats: 6,
    bb: 20,
    depth: 100,
    mode: first ? 'all' : 'classic',
    profiles: Array(5).fill(first),
  }
}
export function validSpec(s: FreeSpec): boolean {
  return (
    !!s &&
    sizes.includes(s.seats) &&
    blinds.includes(s.bb) &&
    depths.includes(s.depth) &&
    Array.isArray(s.profiles) &&
    s.profiles.length === s.seats - 1 &&
    s.profiles.every(
      (p) => p === null || (typeof p === 'string' && /^[A-Z][A-Z0-9_]{0,31}$/.test(p)),
    ) &&
    (s.mode === 'custom' ||
      (s.mode === 'classic' && s.profiles.every((p) => p === null)) ||
      (s.mode === 'all' && s.profiles.every((p) => p && p === s.profiles[0])))
  )
}
export function freeVenue(spec: FreeSpec): Venue {
  if (!validSpec(spec)) throw new Error('自由牌桌配置无效')
  return {
    ...RING_TABLES[0],
    id: FREE_ID,
    name: '自由牌桌',
    tagline: '无限注德州扑克',
    free: spec,
    seats: spec.seats,
    smallBlind: spec.bb / 2,
    bigBlind: spec.bb,
    startingStack: spec.bb * spec.depth,
    buyIn: 0,
  }
}

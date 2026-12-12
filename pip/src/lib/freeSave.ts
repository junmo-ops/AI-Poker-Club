import { FREE_ID, validSpec, type FreeSpec } from '@/config/freeTable'
import type { TableSnapshot } from '@/store/game'
// One atomic local slot. Never touch pip.table, escrow, profile or cloud sync.
const key = 'pip.free.v1'
type Saved = { spec: FreeSpec; snapshot?: TableSnapshot; pending?: boolean }
export function saveFree(value: Saved): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function loadFree(): Saved | null {
  try {
    const value: Saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!validSpec(value?.spec)) return null
    const { snapshot: s, spec } = value
    if (
      s &&
      (s.venueId !== FREE_ID ||
        s.seats.length !== spec.seats ||
        !s.seats.some((p) => p.isHuman) ||
        spec.profiles.some((_, i) => !s.seats.some((p) => !p.isHuman && p.id === `ai${i}`)) ||
        (s.live && (s.live.hand.bigBlind !== spec.bb || s.live.hand.players.length !== spec.seats)))
    )
      return { spec }
    return value
  } catch {
    return null
  }
}

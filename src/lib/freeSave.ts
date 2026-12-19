import { FREE_ID, validSpec, type FreeSpec } from '@/config/freeTable'
import { RANKS, SUITS } from './poker/cards'
import type { TableSnapshot } from '@/store/game'
const key = 'pip.free.v1'
type Saved = { spec: FreeSpec; snapshot?: TableSnapshot; pending?: boolean }
type Slot =
  | { state: 'ok'; value: Saved | null; raw: string | null }
  | { state: 'invalid' | 'blocked'; value: null; raw: null }

function validSnapshot(s: TableSnapshot, spec: FreeSpec) {
  const chips = (n: number) => Number.isSafeInteger(n) && n >= 0
  const ids = ['hero', ...spec.profiles.map((_, i) => `ai${i}`)]
  if (
    s.venueId !== FREE_ID ||
    !chips(s.handIndex) ||
    !ids.includes(s.buttonSeatId) ||
    !Array.isArray(s.seats) ||
    s.seats.length !== ids.length ||
    !ids.every((id) =>
      s.seats.some(
        (p) =>
          p.id === id &&
          p.isHuman === (id === 'hero') &&
          chips(p.stack) &&
          typeof p.name === 'string' &&
          typeof p.avatar?.seed === 'string',
      ),
    ) ||
    (s.memoryHand !== undefined && (typeof s.memoryHand !== 'string' || !s.memoryHand))
  )
    return false
  if (s.live === undefined) return true
  const l = s.live,
    h = l.hand
  if (
    h.variant !== 'holdem' ||
    h.bigBlind !== spec.bb ||
    h.smallBlind !== spec.bb / 2 ||
    !chips(l.handIndex) ||
    !chips(h.currentBet) ||
    !chips(h.lastRaiseSize) ||
    !['preflop', 'flop', 'turn', 'river', 'showdown', 'complete'].includes(h.street) ||
    !Array.isArray(h.pots) ||
    (l.observations !== undefined && !Array.isArray(l.observations)) ||
    !Array.isArray(l.events) ||
    !Array.isArray(l.vpip) ||
    !Array.isArray(h.players) ||
    !Array.isArray(h.actions) ||
    !Array.isArray(h.deck) ||
    !Array.isArray(h.community) ||
    h.players.length !== ids.length ||
    !h.players[h.buttonIndex] ||
    (!h.result && !h.players[h.toActIndex]) ||
    !ids.every((id) =>
      h.players.some(
        (p) =>
          p.id === id &&
          chips(p.stack) &&
          ['active', 'folded', 'allin'].includes(p.status) &&
          chips(p.committedThisHand) &&
          chips(p.committedThisStreet) &&
          Array.isArray(p.hole) &&
          p.hole.length === 2,
      ),
    )
  )
    return false
  if (
    !h.result &&
    h.players.some(
      (p) => p.stack + p.committedThisHand !== s.seats.find((seat) => seat.id === p.id)?.stack,
    )
  )
    return false
  const cards = [...h.deck, ...h.community, ...h.players.flatMap((p) => p.hole)]
  return (
    cards.length === 52 &&
    cards.every((c) => RANKS.includes(c.rank) && SUITS.includes(c.suit)) &&
    new Set(cards.map((c) => c.rank + c.suit)).size === 52
  )
}

export function readSlot(): Slot {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return { state: 'blocked', value: null, raw: null }
  }
  if (raw === null) return { state: 'ok', value: null, raw }
  try {
    const v: Saved = JSON.parse(raw)
    if (
      validSpec(v?.spec) &&
      (v.pending === undefined || typeof v.pending === 'boolean') &&
      (v.snapshot === undefined || (!v.pending && validSnapshot(v.snapshot, v.spec)))
    )
      return { state: 'ok', value: v, raw }
  } catch {
    /* Keep the original bytes for recovery. */
  }
  return { state: 'invalid', value: null, raw: null }
}

// A live tab must not overwrite a replacement table opened in another tab.
let last: string | null | undefined
// Hold the same origin-wide lock while checking ownership, writing the hand
// and recording its settlement. Never hold it while waiting for an opponent.
export async function withTableLock<T>(operation: () => T): Promise<T> {
  if (typeof window === 'undefined') return operation()
  if (navigator.locks) return navigator.locks.request(key, operation)
  // Older browsers serialize read/write transactions on a shared object store.
  // Read the sentinel inside the transaction and complete the synchronous update
  // before releasing it. No game data is stored in this database.
  try {
    return await new Promise<T>((resolve, reject) => {
      const open = indexedDB.open('pip.table-lock', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('lock')
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('lock', 'readwrite')
        const acquire = tx.objectStore('lock').get(key)
        let result: T
        acquire.onsuccess = () => {
          try {
            result = operation()
          } catch (error) {
            reject(error)
            tx.abort()
          }
        }
        tx.oncomplete = () => {
          db.close()
          resolve(result)
        }
        tx.onabort = () => {
          db.close()
          reject(tx.error)
        }
      }
    })
  } catch (error) {
    window.alert('无法锁定牌桌。请检查浏览器存储权限后重试。')
    throw error
  }
}
export function tableOwnership() {
  try {
    return localStorage.getItem(key) === (last ?? null) ? 'current' : 'conflict'
  } catch {
    return 'blocked'
  }
}
export function loadFree(): Saved | null {
  const slot = readSlot()
  if (slot.state === 'ok') last = slot.raw
  return slot.value
}
export function saveFree(value: Saved, expected = last): boolean {
  try {
    const current = localStorage.getItem(key)
    if (expected !== undefined ? current !== expected : readSlot().state !== 'ok') return false
    const next = JSON.stringify(value)
    localStorage.setItem(key, next)
    last = next
    return true
  } catch {
    return false
  }
}

export function beginFree(spec: FreeSpec, previous: Slot) {
  const slot = readSlot()
  if (slot.state !== 'ok' || previous.state !== 'ok') return '无法读取原存档，已保留原数据。'
  if (slot.raw !== previous.raw) return '牌桌进度已变化，请刷新后再试。'
  if (
    (slot.value?.snapshot || slot.value?.pending) &&
    !window.confirm('新牌桌会替换当前牌桌，原进度将无法继续。确定另开一桌？')
  )
    return ''
  if (!validSpec(spec) || !saveFree({ spec, pending: true }, slot.raw))
    return '未能保存，请刷新并检查本机存储。'
  window.location.assign('/play/free')
  return ''
}

export function removeTable() {
  try {
    localStorage.removeItem(key)
    last = null
    return true
  } catch {
    return false
  }
}

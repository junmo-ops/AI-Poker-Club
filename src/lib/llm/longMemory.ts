import { CAST, characterById } from '../../config/cast'
import type { HandState } from '../poker/engine'
import { potSize } from '../poker/engine'
import { personaFor, type Persona } from './persona'
import {
  accepted,
  innerVoice,
  observations,
  type Opinion,
  type Encounter,
  type Counts,
  type Summary,
  type ReadHint,
  validSummary,
  validHints,
  validOpinion,
  memories,
  reactions,
} from './impression'
import type { SeatMeta } from '../../store/game'
import type { Fact } from './tableEvents'

type Event = { kind: Encounter; time: number; bb: number; hand: string; used?: boolean }
type Change = Opinion & { thought?: string; time: number; label: string; at: number }
type Pair = {
  first: number
  last: number
  stats: Counts
  window: string
  events: Event[]
  changes: Change[]
  updated: number
  attempt: number
  baseline?: Counts
}
type Book = { pairs: Record<string, Pair>; seen: string[]; sent: number }
type Job = { persona: Persona; profile: string; targets: string[] }
const prefix = 'pip.freeMemory.v1.'
const flag = `${prefix}enabled`,
  epoch = `${prefix}epoch`,
  throttle = `${prefix}last`,
  quoted = `${prefix}quoted`
const jobs = new Map<string, Job>()
let request: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const resets = new Set<() => void>()
let revision = 0
export const version = () => revision
function notify() {
  revision++
  for (const f of listeners) f()
}
export function subscribeMemory(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export function onMemoryReset(f: () => void) {
  resets.add(f)
  return () => {
    resets.delete(f)
  }
}
export function enabled() {
  try {
    return localStorage.getItem(flag) !== 'off'
  } catch {
    return false
  }
}
function invalidate() {
  request?.abort()
  request = undefined
  clearTimeout(timer)
  timer = undefined
  jobs.clear()
  for (const f of resets) f()
  notify()
}
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === epoch || e.key === flag) invalidate()
    else if (e.key.startsWith(prefix)) notify()
  })
class InvalidBook extends Error {}
function book(id: string): Book {
  const raw = localStorage.getItem(prefix + id)
  if (raw === null) return { pairs: {}, seen: [], sent: 0 }
  let value: Book
  try {
    value = JSON.parse(raw)
  } catch {
    throw new InvalidBook()
  }
  if (
    !value?.pairs ||
    typeof value.pairs !== 'object' ||
    Array.isArray(value.pairs) ||
    !Array.isArray(value.seen) ||
    !value.seen.every((k) => typeof k === 'string') ||
    !Number.isFinite(value.sent) ||
    !Object.values(value.pairs).every(
      (p) =>
        p &&
        p.stats &&
        ['hands', 'entered', 'raises', 'calls', 'faced', 'folds', 'duels', 'recent'].every(
          (key) =>
            Number.isSafeInteger(p.stats[key as keyof Counts]) && p.stats[key as keyof Counts] >= 0,
        ) &&
        [p.first, p.last, p.updated, p.attempt].every(Number.isFinite) &&
        typeof p.window === 'string' &&
        Array.isArray(p.events) &&
        Array.isArray(p.changes) &&
        p.events.every(
          (e) =>
            e &&
            Object.hasOwn(memories, e.kind) &&
            Number.isFinite(e.time) &&
            Number.isFinite(e.bb),
        ) &&
        p.changes.every(
          (c) =>
            c &&
            validOpinion({ focus: c.focus, reaction: c.reaction }) &&
            typeof c.label === 'string' &&
            (c.thought === undefined || typeof c.thought === 'string'),
        ),
    )
  )
    throw new InvalidBook('角色记忆损坏')
  return value
}
function write(id: string, b: Book) {
  localStorage.setItem(prefix + id, JSON.stringify(b))
}
export function manageMemory(action: 'on' | 'off' | 'clear', id?: string) {
  try {
    if (id && (!characterById(id) || !enabled())) return false
    if (action !== 'clear') localStorage.setItem(flag, action)
    localStorage.setItem(epoch, token())
    if (action === 'clear') {
      for (const ch of CAST) {
        if (!id || ch.id === id) localStorage.removeItem(prefix + ch.id)
        else {
          let b: Book
          try {
            b = book(ch.id)
          } catch (error) {
            if (error instanceof InvalidBook) continue
            throw error
          }
          if (b.pairs[id]) {
            delete b.pairs[id]
            write(ch.id, b)
          }
        }
      }
      localStorage.removeItem(quoted)
      if (!id) localStorage.removeItem(throttle)
    }
    return true
  } catch {
    return false
  } finally {
    invalidate()
  }
}
export function token() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
}
export function dossier(id: string): Pair | null | undefined {
  if (!enabled()) return
  try {
    return book(id).pairs.hero
  } catch {
    return null
  }
}
function fresh(now: number): Pair {
  return {
    first: now,
    last: now,
    stats: { hands: 0, entered: 0, raises: 0, calls: 0, faced: 0, folds: 0, duels: 0, recent: 0 },
    window: '',
    events: [],
    changes: [],
    updated: 0,
    attempt: 0,
  }
}
// Blinds are not actions. A duel is a response to a named aggressor or a
// shared showdown, counted once per hand regardless of street count.
function observe(h: HandState, me: string, other: string, p: Pair, key: string, now: number) {
  const c = p.stats
  const blind = h.players[(h.buttonIndex + (h.players.length === 2 ? 1 : 2)) % h.players.length]
  let entered = false,
    duel = false,
    aggressor = '',
    street = ''
  let kind: Encounter | undefined
  for (const a of h.actions) {
    if (street !== a.street) {
      aggressor = ''
      street = a.street
    }
    const raise = a.type === 'raise' || a.type === 'bet'
    if (a.playerId === other) {
      if (a.street === 'preflop' && (a.type === 'call' || raise)) entered = true
      if (raise) c.raises++
      if (a.type === 'call') c.calls++
      if (aggressor || (a.street === 'preflop' && blind.id !== other)) {
        c.faced++
        if (a.type === 'fold') c.folds++
      }
    }
    if ((aggressor === me && a.playerId === other) || (aggressor === other && a.playerId === me)) {
      if (a.type === 'call' || raise) {
        duel = true
        if (raise) kind = a.playerId === other ? 'raised' : 'reraised'
        else if (street === 'river') kind = a.playerId === other ? 'called' : 'paid'
      }
    }
    if (raise) aggressor = a.playerId
  }
  const bb = Math.round(potSize(h) / h.bigBlind)
  const shown = (id: string) =>
    h.players.some((x) => x.id === id && (x.status === 'active' || x.status === 'allin'))
  if (h.result?.showdown && shown(me) && shown(other)) {
    duel = true
    if (bb >= 20) {
      const awards = h.result.potsAwarded
      const solo =
        awards.length === 1 && awards[0].winners.length === 1 ? awards[0].winners[0] : null
      kind = solo === me ? 'won' : solo === other ? 'lost' : 'shown'
    }
  }
  if (kind) p.events = [{ kind, time: now, bb, hand: key }, ...p.events].slice(0, 5)
  c.hands++
  if (duel) c.duels++
  if (entered) c.entered++
  p.last = now
  p.window = (p.window + Number(entered)).slice(-5)
  c.recent = p.window.split('1').length - 1
}
function due(p: Pair) {
  const n = p.stats.hands
  return (
    n >= 10 &&
    (!p.attempt || n - p.attempt >= 4) &&
    (!p.updated ||
      n - p.updated >= 20 ||
      (n - p.updated >= 8 && p.events[0]?.time === p.last && p.events[0].bb >= 40))
  )
}
function opponents(seats: SeatMeta[], h: HandState) {
  return h.players.flatMap((player, seat) => {
    const s = seats.find((x) => x.id === player.id)
    const id = s?.isHuman ? 'hero' : s?.characterId
    return s && id && player.status !== 'out' ? [{ s, id, seat, player }] : []
  })
}
export function remember(
  h: HandState,
  seats: SeatMeta[],
  profiles: (string | null)[],
  key: string,
) {
  if (!key || !h.result) return true
  try {
    if (localStorage.getItem(flag) === 'off') return true
    const now = Date.now(),
      table = opponents(seats, h)
    let complete = true
    for (const { s, id } of table) {
      const persona = personaFor(s, false)
      if (!persona || s.isHuman) continue
      let b: Book
      try {
        b = book(id)
      } catch (error) {
        if (!(error instanceof InvalidBook)) complete = false
        continue
      }
      if (b.seen.includes(key)) continue
      b.seen = [key, ...b.seen].slice(0, 32)
      const targets: string[] = []
      for (const other of table) {
        if (other.id === id) continue
        b.pairs[other.id] ??= fresh(now)
        const p = b.pairs[other.id]
        observe(h, s.id, other.s.id, p, key, now)
        if (due(p)) targets.push(other.id)
      }
      try {
        write(id, b)
      } catch {
        complete = false
        continue
      }
      const profile = profiles[Number(s.id.slice(2))]
      if (profile && targets.length && now - b.sent >= 60000)
        jobs.set(id, { persona, profile, targets })
    }
    notify()
    schedule()
    return complete
  } catch {
    return false
  }
}
function schedule() {
  if (!jobs.size || timer || request || !enabled()) return
  timer = setTimeout(() => {
    timer = undefined
    void summarize()
      .catch(() => {})
      .finally(schedule)
  }, 600)
}
async function summarize() {
  if (!enabled() || request) return
  const delay = Number(localStorage.getItem(throttle)) + 12000 - Date.now()
  if (delay > 0 && delay <= 12000) {
    timer = setTimeout(() => {
      timer = undefined
      schedule()
    }, delay)
    return
  }
  const job = jobs.values().next().value
  if (!job) return
  const { persona, targets, profile } = job,
    id = persona.id
  jobs.delete(id)
  const b = book(id),
    now = Date.now()
  if (now - b.sent < 60000 || (typeof document !== 'undefined' && document.hidden)) return
  const v: Summary = {
    kind: 'impression',
    persona,
    opponents: targets.flatMap((target) => {
      const p = b.pairs[target]
      if (!p || !due(p)) return []
      const last = p.changes[0]
      return [
        {
          target,
          counts: p.stats,
          events: p.events.slice(0, 2).map((e) => e.kind),
          previous:
            last && p.baseline
              ? { focus: last.focus, reaction: last.reaction, counts: p.baseline }
              : null,
        },
      ]
    }),
  }
  if (!validSummary(v)) return
  const generation = localStorage.getItem(epoch)
  b.sent = now
  for (const x of v.opponents) b.pairs[x.target].attempt = x.counts.hands
  localStorage.setItem(throttle, String(now))
  write(id, b)
  const controller = new AbortController()
  request = controller
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    const r = await fetch('/api/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pip-Profile': profile },
      body: JSON.stringify(v),
      signal: controller.signal,
      redirect: 'error',
      cache: 'no-store',
    })
    if (!r.ok) return
    const reply = await r.json()
    if (
      controller.signal.aborted ||
      !enabled() ||
      localStorage.getItem(epoch) !== generation ||
      !accepted(v, reply)
    )
      return
    const current = book(id)
    if (current.sent !== now) return
    v.opponents.forEach(({ target, counts }, i) => {
      const p = current.pairs[target]
      if (!p || p.attempt !== counts.hands) return
      const { focus, reaction } = reply.opinions[i] as Opinion
      const thought = target === 'hero' ? innerVoice(reply.opinions[i].thought) : undefined
      const label = observations(counts)[focus]!
      const old = p.changes[0]
      if (old?.label !== label || old.reaction !== reaction)
        p.changes = [
          { focus, reaction, label, thought, time: Date.now(), at: counts.hands },
          ...p.changes,
        ].slice(0, 5)
      p.baseline = counts
      p.updated = counts.hands
    })
    write(id, current)
    notify()
  } finally {
    clearTimeout(timeout)
    if (request === controller) request = undefined
  }
}
export function hints(h: HandState, seats: SeatMeta[], id: string) {
  if (!enabled()) return
  try {
    const b = book(id)
    const last = h.actions.filter((a) => a.type === 'raise' || a.type === 'bet').at(-1)?.playerId
    const list: ReadHint[] = opponents(seats, h)
      .filter((x) => x.id !== id && x.player.status !== 'folded')
      .sort(
        (a, b) =>
          Number(b.player.id === last) - Number(a.player.id === last) ||
          Number(b.id === 'hero') - Number(a.id === 'hero'),
      )
      .flatMap((x) => {
        const p = b.pairs[x.id]
        return p?.stats.hands >= 10
          ? [{ seat: x.seat, counts: p.stats, reaction: p.changes[0]?.reaction ?? null }]
          : []
      })
      .slice(0, 2)
    if (validHints(list, h.toActIndex, h.players.length)) return list
  } catch {}
}
export function recall(id: string, event: Fact) {
  if (
    !enabled() ||
    !event.actor ||
    event.actor === id ||
    !['shove', 'heavy', 'reraise', 'pressure'].includes(event.type)
  )
    return
  try {
    const b = book(id),
      p = b.pairs[event.actor]
    if (!p || p.stats.hands < 10 || Date.now() - Number(localStorage.getItem(quoted)) < 120000)
      return
    const e = p.events.find(
      (e) =>
        !e.used &&
        Date.now() - e.time > 90000 &&
        (event.type === 'reraise'
          ? e.kind === 'raised'
          : ['lost', 'won', 'shown', 'paid'].includes(e.kind)),
    )
    if (!e || !Object.hasOwn(memories, e.kind)) return
    const reaction = p.changes[0]?.reaction
    localStorage.setItem(quoted, String(Date.now()))
    for (const pair of Object.values(b.pairs))
      for (const x of pair.events) if (x.hand === e.hand) x.used = true
    write(id, b)
    return { kind: e.kind, reaction: reactions[reaction] ? reaction : null }
  } catch {
    return
  }
}

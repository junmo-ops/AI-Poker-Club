import { shortSummary } from './observation'
import { characterById } from '../../config/cast'
import type { ReadHint } from './impression'
import { assistance, type Assist } from './analysis'
import type { TableMemory } from '../poker/ai/memory'
import type { PublicModel } from '../../config/freeTable'
import { MAX_DECISION_MS } from './serverProfiles'
import type { DecisionHealth } from './decisionWindow'
import type { Persona } from './persona'
import { legalActions, potSize, presetRaiseTo, type HandState, type Action } from '../poker/engine'

export function menu(h: HandState) {
  const l = legalActions(h)
  if (!l || h.variant !== 'holdem' || h.mystery) throw Error('unsupported')
  const options = new Map<string, Action>()
  if (l.canFold) options.set('fold', { type: 'fold' })
  if (l.canCheck) options.set('check', { type: 'check' })
  if (l.canCall) options.set('call', { type: 'call' })
  if (l.canBet || l.canRaise) {
    const type = l.canBet ? 'bet' : 'raise'
    for (const amount of [
      l.minRaiseTo,
      presetRaiseTo(h, l, 0.5),
      presetRaiseTo(h, l, 1),
      l.maxRaiseTo,
    ])
      options.set(`${type}To${amount}`, { type, amount })
  }
  return options
}

export function view(h: HandState) {
  const actor = h.players[h.toActIndex]
  const seat = (id: string) => h.players.findIndex((p) => p.id === id)
  return {
    street: h.street,
    actor: h.toActIndex,
    button: h.buttonIndex,
    bigBlind: h.bigBlind,
    hole: actor.hole,
    board: h.community,
    pot: potSize(h),
    callCost: legalActions(h)!.callAmount,
    players: h.players.map(({ stack, status, committedThisStreet }) => ({
      stack,
      status,
      committedThisStreet,
    })),
    history: (h.actions ?? [])
      .slice(-16)
      .map(({ playerId, street, type, to }) => ({ seat: seat(playerId), street, type, to })),
    options: [...menu(h).keys()],
  }
}

export type DecisionView = ReturnType<typeof view>
type Attempt = { profile: string; ms: number; reason: string | null }
export type Decision = {
  summary?: string
  modelLabel?: string
  attempts?: Attempt[]
  backup?: string
  profile: string
  action: Action | null
  source: 'llm' | 'fallback' | 'cancelled'
  reason: string | null
  ms: number
}

export async function requestMove(
  h: HandState,
  cancel: AbortSignal,
  current: () => boolean,
  profile = 'DEFAULT',
  timeout = MAX_DECISION_MS + 1000,
  persona?: Persona,
  reads?: TableMemory,
  hints?: ReadHint[],
  observe = false,
): Promise<Decision> {
  const start = performance.now()
  const request = new AbortController()
  const stop = () => request.abort()
  cancel.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(stop, timeout)
  const elapsed = () => Math.round(performance.now() - start)
  const stale = () => cancel.aborted || !current()
  const failed = (reason: string): Decision => ({
    source: 'fallback',
    profile,
    action: null,
    ms: elapsed(),
    reason,
  })
  const cancelled = (): Decision => ({
    source: 'cancelled',
    profile,
    action: null,
    ms: elapsed(),
    reason: 'stale',
  })
  try {
    if (stale()) return cancelled()
    const context = view(h)
    let assist: Assist | undefined
    if (reads) {
      try {
        const experience = persona?.social ? characterById(persona.id)?.leisure?.level : undefined
        assist =
          experience === 'new' || experience === 'casual' ? { share: null } : assistance(h, reads)
      } catch {
        // Optional analysis must never force a fallback to the traditional policy.
        assist = { share: null }
      }
    }
    const response = await fetch('/api/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pip-Profile': profile },
      signal: request.signal,
      body: JSON.stringify({ ...context, persona, assist, hints, observe: observe || undefined }),
      cache: 'no-store',
      redirect: 'error',
    })
    const body = await response.json()
    if (stale()) return cancelled()
    if (request.signal.aborted || elapsed() >= timeout) return failed('timeout')
    if (!response.ok)
      return failed(
        typeof body?.error === 'string' &&
          /^(unconfigured|invalid_request|origin|timeout|network|invalid_json|illegal_choice|provider_error|http_\d{3}|busy|quota)$/.test(
            body.error,
          )
          ? body.error
          : `http_${response.status}`,
      )
    const action =
      typeof body?.choice === 'string' &&
      Object.keys(body).every(
        (key) =>
          key === 'choice' ||
          key === 'say' ||
          (observe && (key === 'summary' || key === 'modelLabel')),
      )
        ? menu(h).get(body.choice)
        : null
    if (!action) return failed('illegal_choice')
    return {
      profile,
      action,
      ms: elapsed(),
      source: 'llm',
      reason: null,
      ...(observe
        ? {
            summary: shortSummary(body.summary),
            modelLabel:
              typeof body.modelLabel === 'string' ? body.modelLabel.slice(0, 32) : undefined,
          }
        : {}),
    }
  } catch (error) {
    if (stale()) return cancelled()
    return failed(
      request.signal.aborted
        ? 'timeout'
        : error instanceof SyntaxError
          ? 'invalid_json'
          : 'network',
    )
  } finally {
    clearTimeout(timer)
    cancel.removeEventListener('abort', stop)
  }
}

// Discover alternatives only after a failure. Every attempt goes through the
// same authenticated, quota-counted route and rechecks the original action menu.
async function alternatives(signal: AbortSignal, budget: number): Promise<PublicModel[]> {
  const controller = new AbortController()
  const stop = () => controller.abort()
  signal.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(stop, Math.min(4000, budget))
  try {
    const r = await fetch('/api/models', {
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'error',
    })
    if (!r.ok) return []
    const list = (await r.json()).models
    if (!Array.isArray(list) || controller.signal.aborted) return []
    return list.filter(
      (m) =>
        typeof m?.id === 'string' &&
        /^[A-Z][A-Z0-9_]{0,31}$/.test(m.id) &&
        typeof m.name === 'string' &&
        m.name.length <= 32,
    )
  } catch {
    return []
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
  }
}

export async function requestSeatMove(
  h: HandState,
  cancel: AbortSignal,
  current: () => boolean,
  primary: string,
  persona?: Persona,
  reads?: TableMemory,
  hints?: ReadHint[],
  observe = false,
  window?: { deadline: number; health: DecisionHealth; attempting: (id?: string) => void },
): Promise<Decision> {
  const start = performance.now()
  const attempts: Attempt[] = []
  const queue: PublicModel[] = [{ id: primary, name: '' }]
  const tried = new Set<string>()
  const stale = () => cancel.aborted || !current()
  const elapsed = () => Math.round(performance.now() - start)
  const cancelled = (): Decision => ({
    source: 'cancelled',
    reason: 'stale',
    action: null,
    profile: primary,
    attempts,
    ms: elapsed(),
  })
  const remaining = () => (window?.deadline ?? Infinity) - performance.now()
  let reason: string | null = null
  for (const { id, name } of queue) {
    if (tried.has(id)) continue
    if (stale()) return cancelled()
    if (remaining() <= 0) break
    tried.add(id)
    const cooling = window?.health.reason(id)
    if (cooling) {
      reason = cooling
    } else {
      window?.attempting(id)
      const result = await requestMove(
        h,
        cancel,
        current,
        id,
        Math.min(MAX_DECISION_MS + 1000, remaining()),
        persona,
        reads,
        hints,
        observe,
      )
      attempts.push({ profile: id, ms: result.ms, reason: result.reason })
      if (stale() || result.source === 'cancelled') return cancelled()
      window?.attempting()
      window?.health.note(id, result.reason)
      if (result.action)
        return {
          ...result,
          attempts,
          ms: elapsed(),
          backup: id === primary ? undefined : name || id,
        }
      reason = result.reason
    }
    // Auth, invalid game data and shared limits apply to the whole route.
    if (['origin', 'invalid_request', 'quota', 'busy'].includes(reason ?? '')) break
    if (id === primary && remaining() > 0) {
      const cached = window?.health.catalog()
      const others = cached ?? (await alternatives(cancel, remaining()))
      if (stale()) return cancelled()
      if (!cached && remaining() > 0) window?.health.catalog(others)
      queue.push(...others)
    }
  }
  return { source: 'fallback', action: null, profile: primary, reason, attempts, ms: elapsed() }
}

export function logMove(
  seat: string,
  hand: number,
  street: string,
  action: Action | null,
  decision?: Decision,
  accelerated = false,
  totalMs?: number,
) {
  const source = decision?.source ?? 'classic'
  console.info(
    '[pip-ai]',
    JSON.stringify({
      seat,
      hand,
      street,
      action: action?.type ?? null,
      source,
      profile: decision?.profile ?? null,
      attempts: decision?.attempts,
      ms: decision?.ms ?? 0,
      ...(totalMs !== undefined ? { totalMs: Math.round(totalMs) } : {}),
      reason: decision?.reason ?? null,
      ...(accelerated ? { accelerated } : {}),
      degraded: source === 'fallback',
    }),
  )
}

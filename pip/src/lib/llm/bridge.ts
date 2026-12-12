import { assistance, type Assist } from './analysis'
import type { TableMemory } from '../poker/ai/memory'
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
type Decision = {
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
  timeout = 6000,
  persona?: Persona,
  reads?: TableMemory,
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
        assist = assistance(h, reads)
      } catch {
        // Optional analysis must never force a fallback to the traditional policy.
        assist = { share: null }
      }
    }
    const response = await fetch('/api/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pip-Profile': profile },
      signal: request.signal,
      body: JSON.stringify({ ...context, persona, assist }),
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
      Object.keys(body).every((key) => key === 'choice' || key === 'say')
        ? menu(h).get(body.choice)
        : null
    if (!action) return failed('illegal_choice')
    return { profile, action, ms: elapsed(), source: 'llm', reason: null }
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

export function logMove(
  seat: string,
  hand: number,
  street: string,
  action: Action | null,
  decision?: Decision,
  accelerated = false,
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
      ms: decision?.ms ?? 0,
      reason: decision?.reason ?? null,
      ...(accelerated ? { accelerated } : {}),
      degraded: source === 'fallback',
    }),
  )
}

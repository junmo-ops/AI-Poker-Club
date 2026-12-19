import type { PublicModel } from '../../config/freeTable'
import { MAX_DECISION_MS } from './serverProfiles'

export const offerLocalAfter = 15_000
export const fidgetAfter = 5_000
export const fidgetInterval = 7_000

type End = 'deadline' | 'manual' | 'stale'

/** One wall-clock budget from the instant the seat receives the turn. */
export async function decisionWindow<T>(
  started: number,
  owner: AbortSignal,
  decide: (signal: AbortSignal, deadline: number) => Promise<T>,
  offer: (takeLocal: (() => void) | null) => void,
  fidget: () => void,
): Promise<{ value: T } | { end: End }> {
  const deadline = started + MAX_DECISION_MS
  const remaining = () => deadline - performance.now()
  if (owner.aborted) return { end: 'stale' }
  if (remaining() <= 0) return { end: 'deadline' }

  const transport = new AbortController()
  let end: End | undefined
  let opened = false
  let finish!: (result: { end: End }) => void
  const stopped = new Promise<{ end: End }>((resolve) => {
    finish = resolve
  })
  const stop = (why: End) => {
    if (end) return
    end = why
    finish({ end: why })
    transport.abort()
  }
  const cancel = () => stop('stale')
  owner.addEventListener('abort', cancel, { once: true })
  const budget = setTimeout(() => stop('deadline'), remaining())
  const manual = setTimeout(
    () => {
      if (end || remaining() <= 0) return
      opened = true
      offer(() => stop(owner.aborted ? 'stale' : remaining() <= 0 ? 'deadline' : 'manual'))
    },
    Math.max(0, started + offerLocalAfter - performance.now()),
  )
  let nextSound: ReturnType<typeof setTimeout>
  function tick() {
    if (end || remaining() <= 0) return
    fidget()
    nextSound = setTimeout(tick, fidgetInterval)
  }
  nextSound = setTimeout(tick, Math.max(0, started + fidgetAfter - performance.now()))
  try {
    const result = await Promise.race([
      decide(transport.signal, deadline).then((value) => ({ value })),
      stopped,
    ])
    // Also enforce the absolute bound after a browser timer stall.
    if (owner.aborted) return { end: 'stale' }
    if (end) return { end }
    return remaining() <= 0 ? { end: 'deadline' } : result
  } finally {
    clearTimeout(budget)
    clearTimeout(manual)
    clearTimeout(nextSound)
    owner.removeEventListener('abort', cancel)
    transport.abort()
    if (opened) offer(null)
  }
}

/** Keep a failing provider off the following seats briefly, then allow a probe. */
export function decisionHealth(now = () => performance.now()) {
  const blocked = new Map<string, { until: number; reason: string }>()
  let alternatives: { until: number; models: PublicModel[] } | undefined
  return {
    reason(id: string) {
      const failure = blocked.get(id)
      if (failure && failure.until > now()) return failure.reason
      blocked.delete(id)
      return null
    },
    note(id: string, reason: string | null) {
      // Invalid choices can depend on the hand; do not sideline a model for those.
      if (
        reason &&
        /^(network|unconfigured|provider_error|timeout|busy|http_(429|5\d\d))$/.test(reason)
      )
        blocked.set(id, { until: now() + 20_000, reason })
      else if (!reason) blocked.delete(id)
    },
    catalog(models?: PublicModel[]) {
      if (models) alternatives = { models, until: now() + 8000 }
      return alternatives && alternatives.until > now() ? alternatives.models : undefined
    },
    reset() {
      blocked.clear()
      alternatives = undefined
    },
  }
}

export type DecisionHealth = ReturnType<typeof decisionHealth>

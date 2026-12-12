import test from 'ava'
import { VENUES } from '@/config/venues'

const storage = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  },
})
process.env.NEXT_PUBLIC_LLM_SEAT = 'ai0'
const { useGame, loadTableSnapshot } = await import('@/store/game')

test.serial(
  'one synthetic decision after snapshot recovery; pause, resume and table switch discard old replies',
  async (t) => {
    const original = globalThis.fetch
    const timers = new Set<() => Promise<void>>()
    const real = globalThis.setTimeout
    const clear = globalThis.clearTimeout
    const requests: { signal: AbortSignal; finish: () => void }[] = []
    const human = {
      name: 'Hero',
      member: false,
      avatar: { seed: 'hero', backgroundColor: 'b6e3f4' },
    }
    const garage = VENUES[0]
    globalThis.setTimeout = ((fn: () => Promise<void>, ms: number) => {
      if (ms !== 0) return real(fn, ms)
      timers.add(fn)
      return fn
    }) as unknown as typeof setTimeout
    globalThis.clearTimeout = ((id: unknown) => {
      if (!timers.delete(id as () => Promise<void>)) clear(id as ReturnType<typeof setTimeout>)
    }) as typeof clearTimeout
    const tick = () => {
      t.is(timers.size, 1)
      const fn = [...timers][0]
      timers.delete(fn)
      return fn()
    }
    globalThis.fetch = (_, init) =>
      JSON.parse(String(init?.body)).kind === 'chat'
        ? Promise.resolve(Response.json({ say: '' }))
        : new Promise((resolve) => {
            requests.push({
              signal: init!.signal!,
              finish: () => resolve(Response.json({ choice: 'call' })),
            })
          })
    try {
      useGame.getState().sitDown(garage, human)
      const snap = loadTableSnapshot()!
      t.is(useGame.getState().aiThinkingId, 'ai0')
      const before = tick()
      useGame.getState().pauseAI(true)
      t.true(requests[0].signal.aborted)
      useGame.getState().pauseAI(false)
      useGame.getState().pauseAI(false)
      const resumed = tick()
      requests[0].finish()
      await before
      t.is(useGame.getState().hand!.actions.length, 0)
      useGame.getState().resumeTable(garage, snap, false)
      t.true(requests[1].signal.aborted)
      const fresh = tick()
      requests[2].finish()
      await fresh
      requests[1].finish()
      await resumed
      t.deepEqual(
        useGame.getState().hand!.actions.map((a) => a.playerId),
        ['ai0'],
      )
      t.is(loadTableSnapshot()!.live!.hand.actions.length, 1)
      t.is(useGame.getState().aiThinkingId, null)
      useGame.getState().sitDown(garage, human)
      const old = tick()
      useGame.getState().sitDown(VENUES[1], human)
      const other = useGame.getState().hand
      t.true(requests[3].signal.aborted)
      requests[3].finish()
      await old
      t.is(useGame.getState().hand, other)
      t.is(requests.length, 4)
    } finally {
      useGame.getState().leave()
      globalThis.fetch = original
      globalThis.setTimeout = real
      globalThis.clearTimeout = clear
    }
  },
)

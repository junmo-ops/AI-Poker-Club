import test from 'ava'
import { decisionHealth, decisionWindow } from '@/lib/llm/decisionWindow'

const no = () => {}
const never = () => new Promise<never>(() => {})

test('an immediate result does not offer local or play waiting audio', async (t) => {
  const owner = new AbortController()
  const unexpected = () => t.fail('waiting effects are not needed')
  t.deepEqual(
    await decisionWindow(
      performance.now(),
      owner.signal,
      async () => 'model',
      unexpected,
      unexpected,
    ),
    { value: 'model' },
  )
})

test('expiry releases the turn even when the transport ignores abort', async (t) => {
  const owner = new AbortController()
  let transport: AbortSignal | undefined
  const result = await decisionWindow(
    performance.now() - 29_950,
    owner.signal,
    (signal) => {
      transport = signal
      return never()
    },
    no,
    no,
  )
  t.deepEqual(result, { end: 'deadline' })
  t.true(transport?.aborted)
  t.false(owner.signal.aborted)
})

test('manual handoff aborts transport, closes the offer and does not cancel the turn', async (t) => {
  const owner = new AbortController()
  let opened = 0
  let closed = 0
  let transport: AbortSignal | undefined
  const result = await decisionWindow(
    performance.now() - 16_000,
    owner.signal,
    (signal) => {
      transport = signal
      return never()
    },
    (takeLocal) => {
      if (!takeLocal) {
        closed++
        return
      }
      opened++
      takeLocal()
      takeLocal()
    },
    no,
  )
  t.deepEqual(result, { end: 'manual' })
  t.is(opened, 1)
  t.is(closed, 1)
  t.true(transport?.aborted)
  t.false(owner.signal.aborted)
})

test('a suspended clock cannot accept a successful response beyond the absolute deadline', async (t) => {
  const owner = new AbortController()
  const result = await decisionWindow(
    performance.now() - 29_990,
    owner.signal,
    async (_signal, deadline) => {
      // A busy browser can resolve the network microtask before the queued timer.
      while (performance.now() < deadline) {}
      return 'too late'
    },
    no,
    no,
  )
  t.deepEqual(result, { end: 'deadline' })
})

test('stale ownership cancels without a local action and expired restart does not send', async (t) => {
  const owner = new AbortController()
  let transport: AbortSignal | undefined
  const attempt = decisionWindow(
    performance.now(),
    owner.signal,
    (signal) => {
      transport = signal
      return never()
    },
    no,
    no,
  )
  owner.abort()
  t.deepEqual(await attempt, { end: 'stale' })
  t.true(transport?.aborted)
  const fresh = new AbortController()
  t.deepEqual(
    await decisionWindow(
      performance.now() - 31_000,
      fresh.signal,
      async () => t.fail('deadline cannot reset on resume'),
      no,
      no,
    ),
    { end: 'deadline' },
  )
})

test('outage backoff is per model and temporary, and does not punish invalid choices', (t) => {
  let now = 100
  const health = decisionHealth(() => now)
  health.note('A', 'http_503')
  health.catalog([])
  t.deepEqual(health.catalog(), [])
  health.note('B', 'illegal_choice')
  t.is(health.reason('A'), 'http_503')
  t.is(health.reason('B'), null)
  now += 20_000
  t.is(health.reason('A'), null)
  t.is(health.catalog(), undefined)
  health.note('A', 'provider_error')
  health.reset()
  t.is(health.reason('A'), null)
})

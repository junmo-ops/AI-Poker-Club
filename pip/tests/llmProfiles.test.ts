import test from 'ava'
import { seatProfiles } from '@/lib/llm/seats'
import { view, requestMove, requestSeatMove } from '@/lib/llm/bridge'
import { startHand, applyAction } from '@/lib/poker/engine'
import { mulberry32 } from '@/lib/poker/cards'
import { onRequestPost } from '../functions/api/decision'

const env = {
  LLM_PROFILE_A_API_ENDPOINT: 'https://one.invalid/chat',
  LLM_PROFILE_A_MODEL: 'first',
  LLM_PROFILE_A_API_KEY: 'key-one',
  LLM_PROFILE_B_API_ENDPOINT: 'https://two.invalid/chat',
  LLM_PROFILE_B_MODEL: 'second',
  LLM_PROFILE_B_API_KEY: 'key-two',
  LLM_PROFILE_B_FORMAT: 'json_object',
  LLM_PROFILE_B_TIMEOUT_MS: '100',
  LLM_PROFILE_C_MODEL: 'partial',
  LLM_PROFILE_C_API_ENDPOINT: 'https://three.invalid/chat',
  LLM_API_KEY: 'default-should-stay-private',
}
const h = startHand({
  seats: ['ai0', 'hero', 'ai1'].map((id) => ({ id, name: id, stack: 100 })),
  buttonIndex: 0,
  smallBlind: 1,
  bigBlind: 2,
  rng: mulberry32(71),
})
const origin = 'http://127.0.0.1:8788'
const original = globalThis.fetch
test.afterEach.always(() => {
  globalThis.fetch = original
})

test.serial(
  'stable seat selection supports legacy, sharing, mixed classic and ambiguous entries',
  (t) => {
    t.deepEqual([...seatProfiles()], [])
    t.deepEqual([...seatProfiles('', 'ai0')], [['ai0', 'DEFAULT']])
    t.deepEqual(
      [...seatProfiles('ai0=A, ai1=B, ai3=A', 'ai2')],
      [
        ['ai0', 'A'],
        ['ai1', 'B'],
        ['ai3', 'A'],
      ],
    )
    t.deepEqual([...seatProfiles('ai0=A,ai0=B,ai1=B,hero=A,ai2=https://invalid')], [['ai1', 'B']])
  },
)

// Only the upstream HTTP response is synthetic. Exercise both ends of the Pages route.
function transport(provider: typeof fetch) {
  globalThis.fetch = async (url, init) => {
    if (url !== '/api/decision') return provider(url, init)
    const headers = new Headers(init?.headers)
    headers.set('origin', origin)
    return onRequestPost({ request: new Request(origin + url, { ...init, headers }), env })
  }
}
const ask = (hand: typeof h, profile: string) =>
  requestMove(hand, new AbortController().signal, () => true, profile)
const answer = (choice: string) =>
  Response.json({ choices: [{ message: { content: JSON.stringify({ choice }) } }] })

test.serial(
  'two profiles in one hand use independent credentials, formats and hole cards',
  async (t) => {
    const seen: string[] = []
    transport(async (url, init) => {
      const body = JSON.parse(String(init?.body))
      const first = body.model === 'first'
      const endpoint = first ? env.LLM_PROFILE_A_API_ENDPOINT : env.LLM_PROFILE_B_API_ENDPOINT
      t.is(url, endpoint)
      t.is(
        new Headers(init?.headers).get('authorization'),
        first ? 'Bearer key-one' : 'Bearer key-two',
      )
      t.is(body.response_format.type, first ? 'json_schema' : 'json_object')
      const hand = first ? h : bb
      const sent = JSON.parse(body.messages[1].content)
      t.deepEqual(sent, view(hand))
      t.deepEqual(sent.hole, hand.players[hand.toActIndex].hole)
      seen.push(body.model)
      return answer(first ? 'call' : 'check')
    })
    const a = await ask(h, 'A')
    t.is(a.source, 'llm')
    const bb = applyAction(applyAction(h, a.action!), { type: 'call' })
    const b = await ask(bb, 'B')
    t.is(b.source, 'llm')
    t.is(applyAction(bb, b.action!).street, 'flop')
    t.deepEqual(seen, ['first', 'second'])
  },
)

test.serial('unknown, missing and timed out profiles never borrow another model', async (t) => {
  const calls: string[] = []
  transport(async (url, init) => {
    calls.push(String(url))
    if (url === env.LLM_PROFILE_B_API_ENDPOINT)
      return new Promise((_, reject) =>
        init?.signal?.addEventListener('abort', () => reject(Error())),
      )
    return answer('call')
  })
  for (const id of ['UNKNOWN', 'C', 'bad/path']) {
    const failed = await ask(h, id)
    t.is(failed.source, 'fallback')
    t.is(failed.profile, id)
  }
  t.deepEqual(calls, [])
  const [slow, fast] = await Promise.all([ask(h, 'B'), ask(h, 'A')])
  t.is(slow.reason, 'timeout')
  t.is(fast.source, 'llm')
  t.deepEqual(calls, [env.LLM_PROFILE_B_API_ENDPOINT, env.LLM_PROFILE_A_API_ENDPOINT])
})

test.serial(
  'Astra uses the local relay only on opt-in and never forwards credentials to it',
  async (t) => {
    const endpoint = 'https://api.openai.com/v1/chat/completions'
    const askAstra = (proxy: string) =>
      onRequestPost({
        request: new Request(`${origin}/api/decision`, {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json', 'x-pip-profile': 'B' },
          body: JSON.stringify(view(h)),
        }),
        env: {
          ...env,
          LLM_PROFILE_B_MODEL: 'gpt-6.3-astra',
          LLM_PROFILE_B_API_ENDPOINT: endpoint,
          LLM_PROFILE_B_LOCAL_PROXY: proxy,
          LLM_PROFILE_B_FORMAT: 'json_schema',
        },
      })
    globalThis.fetch = async (url, init) => {
      t.is(url, endpoint)
      const body = JSON.parse(String(init?.body))
      t.is(body.model, 'gpt-6.3-astra')
      t.is(body.reasoning_effort, 'low')
      t.is(body.store, false)
      t.is(body.response_format.type, 'json_schema')
      return answer('call')
    }
    t.is((await askAstra('0')).status, 200)
    globalThis.fetch = async (url, init) => {
      t.is(url, 'http://127.0.0.1:8791/api/decision')
      t.false(new Headers(init?.headers).has('authorization'))
      t.deepEqual(JSON.parse(String(init?.body)), view(h))
      t.is(init?.redirect, 'manual')
      return Response.redirect('https://example.invalid')
    }
    t.is((await askAstra('1')).status, 502)
  },
)

const catalog = () =>
  Response.json({
    models: [
      { id: 'A', name: '甲' },
      { id: 'B', name: '乙' },
      { id: 'A', name: '甲' },
      { id: 'C', name: '丙' },
    ],
  })
const seat = (signal = new AbortController().signal) => requestSeatMove(h, signal, () => true, 'B')
test.serial(
  'a timed out seat tries another profile once, then prefers its own on the next turn',
  async (t) => {
    const ids: string[] = []
    let firstBody: string | undefined
    globalThis.fetch = async (url, init) => {
      if (url === '/api/models') return catalog()
      ids.push(new Headers(init?.headers).get('x-pip-profile')!)
      firstBody ??= String(init?.body)
      t.is(String(init?.body), firstBody)
      if (ids.length === 1) return Response.json({ error: 'timeout' }, { status: 502 })
      return Response.json({ choice: 'call' })
    }
    const a = await seat()
    t.is(a.source, 'llm')
    t.is(a.profile, 'A')
    t.is(a.backup, '甲')
    t.deepEqual(
      a.attempts?.map((r) => r.reason),
      ['timeout', null],
    )
    t.is(applyAction(h, a.action!).actions.length, h.actions.length + 1)
    const next = await seat()
    t.is(next.profile, 'B')
    t.is(next.backup, undefined)
    t.deepEqual(ids, ['B', 'A', 'B'])
  },
)

test.serial(
  'network, illegal menu choice and upstream failure exhaust distinct models before classic',
  async (t) => {
    globalThis.fetch = async (url, init) => {
      if (url === '/api/models') return catalog()
      switch (new Headers(init?.headers).get('x-pip-profile')) {
        case 'B':
          throw Error('network')
        case 'A':
          return Response.json({ choice: 'check' })
        default:
          return Response.json({ error: 'http_429' }, { status: 502 })
      }
    }
    const result = await seat()
    t.is(result.source, 'fallback')
    t.is(result.action, null)
    t.deepEqual(
      result.attempts?.map((a) => [a.profile, a.reason]),
      [
        ['B', 'network'],
        ['A', 'illegal_choice'],
        ['C', 'http_429'],
      ],
    )
  },
)

test.serial('shared quota and cancelled turns never continue failover', async (t) => {
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    return Response.json({ error: 'quota' }, { status: 429 })
  }
  t.is((await seat()).reason, 'quota')
  t.is(calls, 1)
  for (const stopAt of ['catalog', 'backup']) {
    const controller = new AbortController()
    const tried: string[] = []
    globalThis.fetch = async (url, init) => {
      if (url === '/api/models') {
        if (stopAt === 'catalog') controller.abort()
        return catalog()
      }
      const id = new Headers(init?.headers).get('x-pip-profile')!
      tried.push(id)
      if (id === 'B') return Response.json({ error: 'timeout' }, { status: 502 })
      controller.abort()
      return Response.json({ choice: 'call' })
    }
    const result = await seat(controller.signal)
    t.is(result.source, 'cancelled')
    t.is(result.action, null)
    t.deepEqual(tried, stopAt === 'catalog' ? ['B'] : ['B', 'A'])
  }
})

test.serial(
  '30s server deadline, client headroom and a fresh budget reservation per provider',
  async (t) => {
    const deadlines: number[] = []
    const real = globalThis.setTimeout
    globalThis.setTimeout = ((fn: () => void, ms: number) => {
      deadlines.push(ms)
      return real(fn, ms)
    }) as unknown as typeof setTimeout
    let reservations = 0
    const configured = {
      ...env,
      LLM_PROFILE_B_TIMEOUT_MS: '30000',
      MODEL_BUDGET: {
        prepare: () => ({
          bind: () => ({
            first: async () => {
              reservations++
              return {}
            },
          }),
        }),
      },
    }
    try {
      globalThis.fetch = async (url, init) => {
        if (url === '/api/models') return catalog()
        if (url === '/api/decision') {
          const headers = new Headers(init?.headers)
          headers.set('origin', origin)
          return onRequestPost({
            request: new Request(origin + url, { ...init, headers }),
            env: configured,
          })
        }
        if (url === env.LLM_PROFILE_B_API_ENDPOINT) return new Response('', { status: 503 })
        return answer('call')
      }
      t.is((await seat()).backup, '甲')
      t.is(reservations, 2)
      t.is(deadlines.filter((n) => n === 30000).length, 2)
      t.is(deadlines.filter((n) => n === 31000).length, 2)
    } finally {
      globalThis.setTimeout = real
    }
  },
)

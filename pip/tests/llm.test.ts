import test from 'ava'
import { mulberry32 } from '@/lib/poker/cards'
import { startHand, applyAction } from '@/lib/poker/engine'
import { view, menu, requestMove } from '@/lib/llm/bridge'
import { onRequestPost } from '../functions/api/decision'

const deal = (stack = 100) =>
  startHand({
    seats: ['ai0', 'hero', 'ai1'].map((id, i) => ({
      id,
      name: `private-${id}`,
      stack: i ? 100 : stack,
    })),
    buttonIndex: 0,
    smallBlind: 1,
    bigBlind: 2,
    rng: mulberry32(71),
  })
const h = deal()
const v = view(h)
const origin = 'http://127.0.0.1:8788'
const post = (body: unknown, format = 'json_schema', from = origin) =>
  onRequestPost({
    request: new Request(`${origin}/api/decision`, {
      method: 'POST',
      headers: { origin: from, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env: {
      LLM_API_ENDPOINT: 'https://example.invalid/chat',
      LLM_MODEL: 'test',
      LLM_API_KEY: 'fixture',
      LLM_FORMAT: format,
    },
  })
const original = globalThis.fetch
test.afterEach.always(() => {
  globalThis.fetch = original
})
test.serial('one private hand, anonymous seats and public action history', async (t) => {
  t.deepEqual(v.hole, h.players[h.toActIndex].hole)
  t.false('deck' in v)
  t.false(v.players.some((p) => 'hole' in p || 'name' in p))
  t.deepEqual(view(applyAction(h, { type: 'call' })).history, [
    { seat: 0, street: 'preflop', type: 'call', to: 2 },
  ])
  t.deepEqual([...menu(deal(1)).keys()], ['fold', 'call'])
  for (const action of menu(h).values()) t.is(applyAction(h, action).actions.length, 1)
  globalThis.fetch = async () => {
    t.fail('should not send')
    throw Error()
  }
  t.is((await post({ ...v, deck: h.deck })).status, 400)
  t.is((await post({ ...v, players: h.players })).status, 400)
  t.is((await post(v, 'json_schema', 'https://other.invalid')).status, 403)
})
for (const mode of ['json_schema', 'json_object']) {
  test.serial(`synthetic transport: ${mode}`, async (t) => {
    globalThis.fetch = async (_, init) => {
      const body = JSON.parse(String(init?.body))
      t.deepEqual(JSON.parse(body.messages[1].content), v)
      t.is(body.response_format.type, mode)
      if (mode === 'json_schema')
        t.deepEqual(body.response_format.json_schema.schema.properties.choice.enum, v.options)
      return Response.json({ choices: [{ message: { content: '{"choice":"call"}' } }] })
    }
    t.deepEqual(await (await post(v, mode)).json(), { choice: 'call' })
  })
}
test.serial(
  'illegal reply, provider rejection and invalid JSON never expose raw content',
  async (t) => {
    for (const [r, reason] of [
      [
        Response.json({ choices: [{ message: { content: '{"choice":"check"}' } }] }),
        'illegal_choice',
      ],
      [new Response('secret', { status: 429 }), 'http_429'],
      [new Response('secret'), 'invalid_json'],
    ] as const) {
      globalThis.fetch = async () => r
      t.deepEqual(await (await post(v)).json(), { error: reason })
    }
  },
)
test.serial(
  'client rechecks menu, ignores stale replies, handles abort, offline and timeout',
  async (t) => {
    const c = new AbortController()
    const run = (ms = 2000) => requestMove(h, c.signal, () => true, 'DEFAULT', ms)
    globalThis.fetch = async () => Response.json({ choice: 'call' })
    const result = await run()
    t.is(result.source, 'llm')
    t.is(applyAction(h, result.action!).actions.length, 1)
    globalThis.fetch = async () => Response.json({ choice: 'check' })
    t.is((await run()).reason, 'illegal_choice')
    let current = true
    globalThis.fetch = async () => {
      current = false
      return Response.json({ choice: 'call' })
    }
    t.is((await requestMove(h, c.signal, () => current)).source, 'cancelled')
    globalThis.fetch = async () => {
      throw Error('offline')
    }
    t.is((await run()).reason, 'network')
    globalThis.fetch = (_, init) =>
      new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(Error())))
    t.is((await run(15)).reason, 'timeout')
    const pending = run()
    c.abort()
    t.is((await pending).source, 'cancelled')
  },
)

for (const mode of ['json_object', 'json_schema'])
  test.serial(`observation is optional and isolated ${mode}`, async (t) => {
    let observe = false
    let summary: unknown = '这手先看看翻牌'
    let sent = 0
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body))
      if (url === '/api/decision') {
        t.is(body.observe, observe ? true : undefined)
        return post(body, mode)
      }
      sent++
      const data = JSON.parse(body.messages[1].content)
      t.deepEqual(data, v)
      t.is(body.messages[0].content.includes('summary'), observe)
      if (mode === 'json_schema')
        t.is('summary' in body.response_format.json_schema.schema.properties, observe)
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({ choice: 'call', ...(observe ? { summary } : {}) }),
            },
          },
        ],
      })
    }
    const run = () =>
      requestMove(
        h,
        new AbortController().signal,
        () => true,
        'DEFAULT',
        1000,
        undefined,
        undefined,
        undefined,
        observe,
      )
    t.is((await run()).summary, undefined)
    observe = true
    t.is((await run()).summary, '这手先看看翻牌')
    for (const bad of [
      null,
      undefined,
      '例'.repeat(120),
      { other: 'drop' },
      'abc',
      '<script>注入',
    ]) {
      summary = bad
      const d = await run()
      t.is(d.action?.type, 'call')
      t.is(d.summary, undefined)
    }
    t.is(sent, 8)
    t.is((await post({ ...v, observe: 'true' })).status, 400)
    t.is((await post({ ...v, summary: '旧数据' })).status, 400)
  })
test.serial('expired observed action has no summary', async (t) => {
  let current = true
  globalThis.fetch = async () => {
    current = false
    return Response.json({ choice: 'call', summary: '本次行动已过期' })
  }
  const d = await requestMove(
    h,
    new AbortController().signal,
    () => current,
    'DEFAULT',
    1000,
    undefined,
    undefined,
    undefined,
    true,
  )
  t.is(d.source, 'cancelled')
  t.is(d.summary, undefined)
})

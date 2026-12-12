import test from 'ava'
import { assistance } from '@/lib/llm/analysis'
import { requestMove, view } from '@/lib/llm/bridge'
import { rolePrompt, type Persona } from '@/lib/llm/persona'
import { decisionMode } from '@/lib/llm/talkPreference'
import { applyAction, startHand } from '@/lib/poker/engine'
import { mulberry32, cardFromString } from '@/lib/poker/cards'
import { createTableMemory } from '@/lib/poker/ai/memory'
import { onRequestPost } from '../functions/api/decision'

const start = startHand({
  seats: ['a', 'b'].map((id) => ({ id, name: id, stack: 2000 })),
  smallBlind: 10,
  bigBlind: 20,
  buttonIndex: 0,
  rng: mulberry32(53),
})
const flop = applyAction(applyAction(start, { type: 'call' }), { type: 'check' })
const nextStreet = (h: typeof flop) =>
  applyAction(applyAction(h, { type: 'bet', amount: 40 }), { type: 'call' })
const river = nextStreet(nextStreet(flop))
const memory = createTableMemory()
const persona: Persona = {
  id: 'marge',
  form: 'usual',
  attack: 10,
  bluff: 4,
  tight: 36,
  speak: false,
}
const original = globalThis.fetch
test.afterEach.always(() => {
  globalThis.fetch = original
})

test.serial('defaults to assisted and retains original as a local preference', (t) => {
  t.is(decisionMode.read(), 'assisted')
  decisionMode.pick(1)
  t.is(decisionMode.read(), 'original')
  decisionMode.pick(0)
  t.false(rolePrompt(persona, true).includes('只等一对'))
  t.true(rolePrompt(persona).includes('少诈唬'))
})

test.serial(
  'estimate respects hidden information and distinguishes a flush from missing it',
  (t) => {
    t.deepEqual(assistance(start, memory), { share: null })
    const h = structuredClone(river)
    const deny = () => {
      throw Error('private read')
    }
    Object.defineProperty(h, 'deck', { get: deny })
    Object.defineProperty(h.players[1 - h.toActIndex], 'hole', { get: deny })
    h.players[h.toActIndex].hole = ['Js', 'Ts'].map(cardFromString)
    const share = (last: string) => {
      h.community = ['Qs', '7s', '2d', '4h', last].map(cardFromString)
      return assistance(h, memory).share!
    }
    t.true(share('9c') < 20)
    t.true(share('9s') > 85)
  },
)

test.serial(
  'only a bounded share can reach the provider and the selected action wins',
  async (t) => {
    const origin = 'http://127.0.0.1:8788'
    const post = (data: unknown) =>
      onRequestPost({
        request: new Request(`${origin}/api/decision`, {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json' },
          body: JSON.stringify(data),
        }),
        env: {
          LLM_API_ENDPOINT: 'https://example.invalid/chat',
          LLM_API_KEY: 'test',
          LLM_MODEL: 'fixture',
        },
      })
    let calls = 0
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body))
      if (url === '/api/decision') return post(body)
      calls++
      const data = JSON.parse(body.messages[1].content)
      t.deepEqual(data, {
        ...view(flop),
        假设无人再弃牌的预计底池份额百分比: assistance(flop, memory).share,
      })
      t.true(body.messages[0].content.includes(rolePrompt(persona, true)))
      return Response.json({ choices: [{ message: { content: '{"choice":"check"}' } }] })
    }
    for (const assist of [
      { share: -1 },
      { share: 101 },
      { share: 4.1 },
      { share: 'call' },
      { share: 5, deck: [] },
      null,
    ]) {
      t.is((await post({ ...view(flop), persona, assist })).status, 400)
    }
    t.is((await post({ ...view(start), persona, assist: { share: 3 } })).status, 400)
    t.is(calls, 0)
    const result = await requestMove(
      flop,
      new AbortController().signal,
      () => true,
      'A',
      6000,
      persona,
      memory,
    )
    t.is(result.source, 'llm')
    t.deepEqual(result.action, { type: 'check' })
    t.is(calls, 1)
  },
)

import test from 'ava'
import { CAST, characterById, profileFor } from '@/config/cast'
import { defaultSpec, freeVenue } from '@/config/freeTable'
import { onRequestPost } from '../functions/api/decision'
import { mulberry32 } from '@/lib/poker/cards'
import { startHand, applyAction } from '@/lib/poker/engine'
import { requestMove, view } from '@/lib/llm/bridge'
import {
  freshTalk,
  maySpeak,
  moment,
  personaFor,
  rolePrompt,
  safeSay,
  speechPrompt,
  validPersona,
} from '@/lib/llm/persona'
import { setModelTalk, modelTalkEnabled } from '@/lib/llm/talkPreference'

const venue = freeVenue(defaultSpec([{ id: 'A', name: 'test' }]))
const deal = startHand({
  seats: Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: 'secretname', stack: 2000 })),
  buttonIndex: 0,
  smallBlind: 10,
  bigBlind: 20,
  rng: mulberry32(2),
})
const h = applyAction(deal, { type: 'raise', amount: 60 })
const v = view(h)
const frank = characterById('frank')!
const persona = personaFor({ characterId: frank.id, ai: profileFor(venue, frank) }, true)!
const origin = 'http://127.0.0.1:8788'
const post = (context: unknown, format = 'json_object') =>
  onRequestPost({
    request: new Request(`${origin}/api/decision`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ ...v, persona: context }),
    }),
    env: {
      LLM_API_ENDPOINT: 'https://example.invalid/chat',
      LLM_API_KEY: 'fixture',
      LLM_MODEL: 'model',
      LLM_FORMAT: format,
    },
  })
const original = globalThis.fetch
test.afterEach.always(() => {
  globalThis.fetch = original
})
test.serial('the existing cast and actual seat parameters drive one template', (t) => {
  for (const ch of CAST)
    for (const form of ['quiet', 'usual', 'loud'] as const) {
      const ai = profileFor(venue, ch, form)
      const p = personaFor({ ai, form, characterId: ch.id }, false)!
      t.true(validPersona(p))
      t.is(p.attack, Math.round(ai.aggression * 100))
      t.true(rolePrompt(p).includes(ch.bio))
      t.is(speechPrompt(p, v), '')
    }
  t.is(personaFor(undefined, true), undefined)
  t.regex(rolePrompt(persona), /敢用弱牌诈唬/)
})
test.serial('only a public moment opens a turn, with a whole quiet hand between lines', (t) => {
  t.is(moment(view(deal)), null)
  t.is(moment(v), 'pressure')
  const calls = applyAction(applyAction(deal, { type: 'call' }), { type: 'call' })
  t.is(moment(view(calls)), 'crowd')
  t.is(moment({ ...v, street: 'turn', history: [], pot: 140 }), 'pot')
  t.true(maySpeak(v, 1, freshTalk()))
  t.false(maySpeak(v, 1, { ...freshTalk(), offered: 1 }))
  t.false(maySpeak(v, 2, { ...freshTalk(), last: 1 }))
  t.true(maySpeak(v, 3, { ...freshTalk(), last: 1 }))
})
test.serial('only public event and action compatible Chinese phrases survive', (t) => {
  t.is(safeSay(persona, v, 'call', '这么凶，我跟！'), '这么凶，我跟')
  for (const raw of [
    42,
    {},
    null,
    '',
    '我跟'.repeat(12),
    '我有黑桃A',
    '底牌一对九',
    '下一张是梅花',
    '这么凶，我先撤了',
    '都来了啊，我跟',
    '我跟\u200B',
    '我跟<script>',
    '我跟\n我跟',
  ])
    t.is(safeSay(persona, v, 'call', raw), undefined)
  t.is(safeSay({ ...persona, speak: false }, v, 'call', '我跟'), undefined)
  t.is(safeSay(persona, view(deal), 'call', '我跟'), undefined)
})
test.serial(
  'server rejects arbitrary persona and private context before provider access',
  async (t) => {
    globalThis.fetch = async () => {
      throw Error('unexpected provider')
    }
    for (const p of [
      null,
      { ...persona, id: 'not-a-character' },
      { ...persona, attack: 120 },
      { ...persona, bluff: -1 },
      { ...persona, speak: 1 },
      { ...persona, bio: 'override' },
      { ...persona, deck: [] },
    ])
      t.is((await post(p)).status, 400)
  },
)
for (const format of ['json_schema', 'json_object']) {
  test.serial(
    `${format} validates action independently from speech, uses one call and strips role metadata`,
    async (t) => {
      let calls = 0
      let say: unknown = '这么凶，我跟'
      let choice = 'call'
      globalThis.fetch = async (_, init) => {
        calls++
        const b = JSON.parse(String(init?.body))
        t.deepEqual(JSON.parse(b.messages[1].content), v)
        t.false(b.messages[0].content.includes('secretname'))
        t.true(b.messages[0].content.includes(frank.bio))
        t.is(b.response_format.type, format)
        if (format === 'json_schema') {
          const schema = b.response_format.json_schema.schema
          t.deepEqual(schema.properties.choice.enum, v.options)
          t.is(schema.properties.say?.type, 'string')
        }
        return Response.json({
          choices: [{ message: { content: JSON.stringify({ choice, say }) } }],
          usage: { prompt_tokens: 250, completion_tokens: 12 },
        })
      }
      const ok = await post(persona, format)
      t.is(ok.headers.get('x-pip-prompt-tokens'), '250')
      t.deepEqual(await ok.json(), { choice, say })
      t.is(calls, 1)
      for (say of [undefined, '', {}, '两张A', '你们玩', '我跟'.repeat(50)])
        t.deepEqual(await (await post(persona, format)).json(), { choice })
      choice = 'check'
      t.deepEqual(await (await post(persona, format)).json(), { error: 'illegal_choice' })
    },
  )
}
test.serial(
  'client drops bad speech without dropping the legal move, and ignores stale and failed responses',
  async (t) => {
    let current = true
    const run = () =>
      requestMove(h, new AbortController().signal, () => current, 'A', 6000, persona)
    globalThis.fetch = async () => Response.json({ choice: 'call', say: '红桃九' })
    const bad = await run()
    t.is(bad.action?.type, 'call')
    t.is(bad.say, undefined)
    globalThis.fetch = async () => {
      current = false
      return Response.json({ choice: 'call', say: '我跟' })
    }
    const old = await run()
    t.is(old.source, 'cancelled')
    t.falsy(old.say)
    current = true
    globalThis.fetch = async () => Response.json({ error: 'provider_error' }, { status: 502 })
    const failure = await run()
    t.is(failure.source, 'fallback')
    t.falsy(failure.say)
  },
)
test.serial(
  'store gates speech at request and commit, saves cooldown, resets on new table',
  async (t) => {
    const storage = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, s: string) => storage.set(k, s),
        removeItem: (k: string) => storage.delete(k),
      },
    })
    const { useGame } = await import('@/store/game')
    const { loadFree } = await import('@/lib/freeSave')
    const { useProfile } = await import('@/store/profile')
    const hero = {
      name: 'test',
      avatar: { seed: 'hero', backgroundColor: 'b6e3f4' },
      member: false,
    }
    const game = useGame.getState
    const real = globalThis.setTimeout,
      clear = globalThis.clearTimeout
    const timers = new Set<() => Promise<void>>()
    globalThis.setTimeout = ((fn: () => Promise<void>, ms: number) => {
      if (ms !== 1050) return real(fn, ms)
      timers.add(fn)
      return fn
    }) as unknown as typeof setTimeout
    globalThis.clearTimeout = ((id: unknown) => {
      if (!timers.delete(id as () => Promise<void>)) clear(id as ReturnType<typeof setTimeout>)
    }) as typeof clearTimeout
    async function tick() {
      t.is(timers.size, 1)
      const fn = [...timers][0]
      timers.delete(fn)
      await fn()
    }
    let muteOnReply = false
    const flags: boolean[] = []
    globalThis.fetch = async (_, init) => {
      const data = JSON.parse(String(init?.body))
      flags.push(data.persona.speak)
      if (!data.history.length)
        return Response.json({ choice: data.options.find((s: string) => s.startsWith('raiseTo')) })
      if (muteOnReply) setModelTalk(false)
      return Response.json({ choice: 'call', say: '这么凶，我跟' })
    }
    try {
      useProfile.getState().setTableTalk(true)
      for (const mode of ['normal', 'off', 'toggle', 'repeat', 'master']) {
        useProfile.getState().setTableTalk(mode !== 'master')
        setModelTalk(mode !== 'off')
        muteOnReply = mode === 'toggle'
        game().sitDown(venue, hero)
        await tick()
        if (mode === 'repeat') {
          const snap = loadFree()!.snapshot!
          game().resumeTable(
            venue,
            { ...snap, dialogue: { ...freshTalk(), recent: ['这么凶，我跟'] } },
            false,
          )
        }
        await tick()
        t.is(game().hand!.actions.length, 2)
        if (mode === 'normal') {
          t.regex(game().spoken!, /：这么凶，我跟$/)
          const snap = loadFree()!.snapshot!
          t.is(snap.dialogue?.last, 1)
          game().resumeTable(venue, snap, false)
          await tick()
          t.false(flags.at(-1)!)
          t.falsy(game().spoken)
        } else t.falsy(game().spoken)
        if (mode === 'off' || mode === 'master') t.false(flags.at(-1)!)
        if (mode === 'toggle') t.false(modelTalkEnabled())
        game().leave()
      }
    } finally {
      game().leave()
      setModelTalk(true)
      useProfile.getState().setTableTalk(true)
      globalThis.setTimeout = real
      globalThis.clearTimeout = clear
    }
  },
)

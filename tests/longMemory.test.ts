import test from 'ava'
import { characterById, profileFor } from '@/config/cast'
import { freeVenue, defaultSpec } from '@/config/freeTable'
import type { SeatMeta } from '@/store/game'
import { applyAction, startHand, legalActions } from '@/lib/poker/engine'
import { remember, dossier, manageMemory, hints, recall, token } from '@/lib/llm/longMemory'
import { innerVoice, validSummary, accepted, type Summary } from '@/lib/llm/impression'
import { onRequestPost } from '../functions/api/decision'
import { personaFor } from '@/lib/llm/persona'
import { view } from '@/lib/llm/bridge'

const data = new Map<string, string>()
const prefix = 'pip.freeMemory.v1.'
let writes = 0,
  reads = 0
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem(k: string) {
      if (!k.endsWith('enabled')) reads++
      return data.get(k) ?? null
    },
    setItem(k: string, v: string) {
      writes++
      data.set(k, v)
    },
    removeItem(k: string) {
      data.delete(k)
    },
  },
})
const venue = freeVenue(defaultSpec([]))
const seats: SeatMeta[] = ['hero', 'doris', 'marge', 'frank', 'gus', 'benny'].map((id, i) => ({
  id: i ? `ai${i - 1}` : 'hero',
  stack: 2000,
  isHuman: !i,
  name: 'private name',
  avatar: { seed: 'test', backgroundColor: 'b6e3f4' },
  ...(i ? { characterId: id, ai: profileFor(venue, characterById(id)!) } : {}),
}))
function deal() {
  return startHand({ seats, buttonIndex: 0, smallBlind: 10, bigBlind: 20 })
}
function showdown() {
  let h = deal()
  while (!h.result) {
    const l = legalActions(h)!
    h = applyAction(
      h,
      h.toActIndex === 0 && l.canRaise
        ? { type: 'raise', amount: 200 }
        : l.canCheck
          ? { type: 'check' }
          : { type: 'call' },
    )
  }
  return h
}
const hand = showdown()
const original = globalThis.fetch
const time = Date.now
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
function play(n: number, model: string | null = null) {
  for (let i = 0; i < n; i++) remember(hand, seats, [model, null, null, null, null], token())
}
const reply = (v: Summary) =>
  Response.json({
    opinions: v.opponents.map(() => ({ focus: 0, reaction: 2, thought: '我想试试他到底有多耐心' })),
  })
test.beforeEach(() => {
  data.clear()
})
test.afterEach.always(() => {
  globalThis.fetch = original
  Date.now = time
  manageMemory('clear')
})
test.serial('10,000 hands: one observer write, deduplication and bounded public history', (t) => {
  writes = 0
  const key = token()
  remember(hand, seats, [], key)
  remember(hand, seats, [], key)
  t.is(writes, 5)
  play(9999)
  t.is(writes, 50000)
  const size = Buffer.byteLength([...data.values()].join(''))
  t.log('bytes', size)
  t.true(size < 50000)
  t.is(dossier('doris')?.stats.hands, 10000)
  t.is(dossier('doris')?.stats.duels, 10000)
  t.is(dossier('doris')?.events.length, 5)
  t.false([...data.values()].some((s) => /private name|deck|hole|evaluations|community/.test(s)))
  const b = JSON.parse(data.get(`${prefix}doris`)!)
  t.is(b.pairs.marge.stats.hands, 10000)
  t.is(b.seen.length, 32)
  t.is(dossier('sofia'), undefined)
})
test.serial(
  'observer to observer memory, targeted deletion and disabled mode never read books',
  (t) => {
    play(10)
    const live = deal()
    const id = seats[live.toActIndex].characterId!
    t.is(hints(live, seats, id)?.length, 2)
    manageMemory('clear', 'marge')
    t.is(dossier('marge'), undefined)
    t.falsy(JSON.parse(data.get(`${prefix}doris`)!).pairs.marge)
    t.is(dossier('doris')?.stats.hands, 10)
    manageMemory('off')
    reads = 0
    play(20, 'B')
    t.is(dossier('doris'), undefined)
    t.is(hints(live, seats, id), undefined)
    t.is(recall('doris', { type: 'heavy', actor: 'hero', other: null, bb: 11 }), undefined)
    t.is(reads, 0)
    manageMemory('on')
    t.is(dossier('doris')?.stats.hands, 10)
    manageMemory('off')
    t.true(manageMemory('clear'))
    manageMemory('on')
    t.is(dossier('doris'), undefined)
  },
)
test.serial(
  'batch, cooldown, in-flight settlements, previous read, switch models, failures',
  async (t) => {
    let now = time()
    Date.now = () => now
    const requests: Summary[] = []
    let finish!: (r: Response) => void
    globalThis.fetch = async (_, opts) => {
      const payload = JSON.parse(String(opts?.body))
      requests.push(payload)
      return new Promise<Response>((resolve) => {
        finish = resolve
      })
    }
    play(9, 'A')
    await pause(640)
    t.is(requests.length, 0)
    play(1, 'A')
    await pause(700)
    t.is(requests.length, 1)
    t.is(requests[0].opponents.length, 5)
    t.true(validSummary(requests[0]))
    t.false(/private name|deck|hole|community/.test(JSON.stringify(requests[0])))
    t.false(validSummary({ ...requests[0], deck: [] } as Summary))
    t.false(accepted(requests[0], { opinions: [] }))
    play(2, 'A')
    finish(reply(requests[0]))
    await pause(20)
    t.is(dossier('doris')?.stats.hands, 12)
    t.is(dossier('doris')?.updated, 10)
    play(6, 'B')
    await pause(680)
    t.is(requests.length, 1)
    now += 121000
    const event = { type: 'heavy' as const, actor: 'hero', other: null, bb: 12 }
    t.truthy(recall('doris', event))
    t.falsy(recall('doris', event))
    play(1, 'B')
    await pause(700)
    t.is(requests.length, 2)
    t.is(requests[1].opponents[0].previous?.counts.hands, 10)
    finish(new Response(null, { status: 503 }))
    await pause(20)
    t.is(dossier('doris')?.updated, 10)
    t.is(dossier('doris')?.changes.length, 1)
    now += 121000
    play(4, 'B')
    await pause(700)
    finish(reply(requests[2]))
    await pause(20)
    t.is(dossier('doris')?.changes.length, 1)
    t.is(dossier('doris')?.updated, 23)
  },
)
for (const action of ['off', 'clear', 'role'] as const)
  test.serial(`late response cannot undo ${action}`, async (t) => {
    let finish!: () => void
    let signal: AbortSignal | undefined
    globalThis.fetch = async (_, opts) => {
      const v = JSON.parse(String(opts?.body))
      signal = opts?.signal ?? undefined
      return new Promise<Response>((resolve) => {
        finish = () => resolve(reply(v))
      })
    }
    play(10, 'A')
    await pause(700)
    if (action === 'role') manageMemory('clear', 'doris')
    else manageMemory(action)
    t.true(signal?.aborted)
    manageMemory('on')
    finish()
    await pause(20)
    t.is(dossier('doris')?.changes.length, action === 'off' ? 0 : undefined)
  })
test.serial('route: bounded inputs and decision autonomy across both formats', async (t) => {
  play(10)
  const h = deal()
  const persona = personaFor(seats[h.toActIndex], false)!
  const payload = {
    ...view(h),
    persona,
    assist: { share: null },
    hints: hints(h, seats, persona.id),
  }
  const origin = 'http://127.0.0.1:8788'
  const send = (body: unknown, format: string) =>
    onRequestPost({
      request: new Request(`${origin}/api/decision`, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      env: {
        LLM_FORMAT: format,
        LLM_API_ENDPOINT: 'https://example.invalid/chat',
        LLM_MODEL: 'test',
        LLM_API_KEY: 'test',
      },
    })
  let choice = payload.options[0]
  globalThis.fetch = async (_, opts) => {
    const body = JSON.parse(String(opts?.body))
    t.truthy(JSON.parse(body.messages[1].content).同桌记录)
    return Response.json({ choices: [{ message: { content: JSON.stringify({ choice }) } }] })
  }
  for (const format of ['json_schema', 'json_object']) {
    t.is((await send(payload, format)).status, 200)
    t.is(
      (await send({ ...payload, hints: [{ ...payload.hints![0], hole: [] }] }, format)).status,
      400,
    )
  }
  choice = 'raiseTo999999'
  t.is((await send(payload, 'json_schema')).status, 502)
  t.is(innerVoice('我知道他上次诈唬了'), undefined)
})

test.serial(
  '20 more ordinary hands, changed opinion across a fresh table and seat swap',
  async (t) => {
    let now = time()
    Date.now = () => now
    const batch: Summary[] = []
    globalThis.fetch = async (_, opts) => {
      const summary = JSON.parse(String(opts?.body)) as Summary
      batch.push(summary)
      return Response.json({
        opinions: summary.opponents.map(() => ({ focus: 0, reaction: batch.length, thought: '' })),
      })
    }
    play(10, 'A')
    await pause(720)
    t.is(batch.length, 1)
    now += 125000
    const swapped = seats.map((s, i) =>
      i === 1 ? { ...seats[2], id: s.id } : i === 2 ? { ...seats[1], id: s.id } : s,
    )
    const next = () => startHand({ seats: swapped, buttonIndex: 0, smallBlind: 10, bigBlind: 20 })
    const round = () => {
      let h = next()
      while (!h.result) h = applyAction(h, { type: 'fold' })
      remember(h, swapped, [null, 'B'], token())
    }
    for (let i = 1; i < 20; i++) round()
    await pause(700)
    t.is(batch.length, 1)
    t.is(dossier('doris')?.stats.hands, 29)
    round()
    await pause(700)
    t.is(batch.length, 2)
    t.is(batch[1]?.persona.id, 'doris')
    t.is(batch[1]?.opponents[0].previous?.counts.hands, 10)
    t.is(dossier('doris')?.changes.length, 2)
    t.is(dossier('doris')?.changes[0].reaction, 2)
    t.is(dossier('doris')?.stats.entered, 10)
    t.is(dossier('doris')?.stats.recent, 0)
    t.is(dossier('doris')?.updated, 30)
  },
)

test.serial(
  'one damaged observer preserves its bytes and other observers still settle once',
  (t) => {
    const invalid = JSON.stringify({ pairs: { hero: { stats: null } }, seen: [], sent: 0 })
    data.set(`${prefix}doris`, invalid)
    t.true(remember(hand, seats, [], 'isolated-hand'))
    t.true(remember(hand, seats, [], 'isolated-hand'))
    t.is(data.get(`${prefix}doris`), invalid)
    t.is(dossier('doris'), null)
    for (const id of ['marge', 'frank', 'gus', 'benny']) t.is(dossier(id)?.stats.hands, 1)
  },
)

test.serial('a refused observer write retries that hand without duplicating its peers', (t) => {
  const original = localStorage.setItem
  try {
    localStorage.setItem = (key, value) => {
      if (key === `${prefix}doris`) throw Error('simulated refusal')
      original(key, value)
    }
    t.false(remember(hand, seats, [], 'retry-hand'))
    t.is(dossier('marge')?.stats.hands, 1)
    t.is(dossier('doris'), undefined)
  } finally {
    localStorage.setItem = original
  }
  t.true(remember(hand, seats, [], 'retry-hand'))
  t.is(dossier('marge')?.stats.hands, 1)
  t.is(dossier('doris')?.stats.hands, 1)
})

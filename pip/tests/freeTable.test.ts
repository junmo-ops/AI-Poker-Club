import test from 'ava'
import { pace } from '@/lib/llm/talkPreference'
import { onRequestGet } from '../functions/api/models'
import { sizes, blinds, depths, freeVenue, defaultSpec, validSpec } from '@/config/freeTable'
import { loadFree, saveFree } from '@/lib/freeSave'
import { cashOutValue, VENUES } from '@/config/venues'

const storage = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  },
})
process.env.NEXT_PUBLIC_LLM_SEATS = 'ai0=LEGACY'
const { useGame, loadTableSnapshot } = await import('@/store/game')
const { useProfile } = await import('@/store/profile')
pace.pick(0)
const game = useGame.getState
const hero = { name: '测试', member: false, avatar: { seed: 'test', backgroundColor: 'b6e3f4' } }
const six = defaultSpec([{ id: 'A', name: 'DeepSeek' }])

test.serial('catalog lists only configured public aliases and prioritises DeepSeek', async (t) => {
  const env = {
    LLM_PROFILE_A_MODEL: 'private',
    LLM_PROFILE_A_API_KEY: 'fixture',
    LLM_PROFILE_A_API_ENDPOINT: 'https://example.invalid/chat',
    LLM_PROFILE_A_LABEL: '本地测试',
    LLM_PROFILE_B_MODEL: 'deepseek-flash',
    LLM_PROFILE_B_API_KEY: 'fixture',
    LLM_PROFILE_B_API_ENDPOINT: 'https://api.deepseek.com/chat',
    LLM_PROFILE_C_MODEL: 'partial',
    LLM_PROFILE_D_MODEL: 'bad',
    LLM_PROFILE_D_API_ENDPOINT: 'http://example.invalid',
    LLM_PROFILE_D_API_KEY: 'fixture',
  }
  const response = onRequestGet({ env })
  t.deepEqual(await response.json(), {
    models: [
      { id: 'B', name: 'DeepSeek' },
      { id: 'A', name: '本地测试' },
    ],
  })
  t.is(response.headers.get('cache-control'), 'no-store')
  t.deepEqual(await onRequestGet({ env: {} }).json(), { models: [] })
  t.is(defaultSpec([]).mode, 'classic')
})
test.serial('all 36 fixed blind sizes use the ring engine without paying chips', (t) => {
  t.deepEqual(six.profiles, ['A', 'A', 'A', 'A', 'A'])
  for (const seats of sizes)
    for (const bb of blinds)
      for (const depth of depths) {
        const v = freeVenue({ ...six, seats, bb, depth, profiles: Array(seats - 1).fill('A') })
        t.true(v.cash)
        t.false(v.escalation)
        t.is(v.startingStack, bb * depth)
        t.is(v.smallBlind, bb / 2)
        t.is(cashOutValue(v, 500), 0)
      }
  for (const change of [
    { seats: 7 },
    { bb: 30 },
    { depth: 12 },
    { profiles: ['A'] },
    { profiles: Array(5).fill('https://invalid') },
    { profiles: Array(5).fill(null) },
  ])
    t.false(validSpec({ ...six, ...change }))
})
test.serial(
  'free table pause, mixed map, reload, handover and exit preserve original escrow, review and stats',
  async (t) => {
    const old = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = async (_, init) => {
      if (JSON.parse(String(init?.body)).kind === 'chat') return Response.json({ say: '' })
      requests.push(new Headers(init?.headers).get('X-Pip-Profile')!)
      return Response.json({ choice: 'fold' })
    }
    try {
      game().sitDown(VENUES[0], hero)
      game().pauseAI(true)
      const normal = loadTableSnapshot()!
      const before = JSON.stringify(useProfile.getState())
      const original = storage.get('pip.table')
      const review = storage.get('pip.review')
      const spec = { ...six, seats: 3, mode: 'custom' as const, profiles: ['B', null] }
      const v = freeVenue(spec)
      game().sitDown(v, hero)
      game().pauseFree(true)
      const snap = loadFree()!
      t.deepEqual(snap.spec, spec)
      t.is(snap.snapshot!.live!.hand.actions.length, 0)
      game().leave()
      t.deepEqual(loadTableSnapshot(), normal)
      game().resumeTable(v, snap.snapshot!, false)
      await new Promise((resolve) => setTimeout(resolve, 1900))
      t.deepEqual(requests, ['B'])
      t.is(game().hand!.actions.length, 1)
      game().act({ type: 'fold' })
      t.is(game().status, 'handover')
      t.falsy(loadFree()!.snapshot!.live)
      t.is(JSON.stringify(useProfile.getState()), before)
      const next = loadFree()!.snapshot!
      game().resumeTable(v, { ...next, handIndex: 120 }, false)
      t.is(game().handIndex, 121)
      t.is(game().bigBlind, 20)
      game().leave()
      const classic = freeVenue({ ...defaultSpec([]), seats: 3, profiles: [null, null] })
      game().sitDown(classic, hero)
      await new Promise((resolve) => setTimeout(resolve, 1900))
      t.deepEqual(requests, ['B'])
      t.true(game().hand!.actions.length >= 1)
      game().leave()
      t.is(storage.get('pip.table'), original)
      t.is(storage.get('pip.review'), review)
      t.is(JSON.stringify(useProfile.getState()), before)
      t.true(saveFree({ spec }))
      t.falsy(loadFree()?.snapshot)
      t.deepEqual(loadFree()?.spec, spec)
    } finally {
      globalThis.fetch = old
      if (game().venue?.free) game().leave()
    }
  },
)

test.serial('bust ends only the free table and cannot buy chips from the Roll', async (t) => {
  const { startHand, applyAction } = await import('@/lib/poker/engine')
  const { mulberry32 } = await import('@/lib/poker/cards')
  const spec = { ...defaultSpec([]), seats: 2, profiles: [null] }
  const v = freeVenue(spec)
  const original = storage.get('pip.table')
  const before = JSON.stringify(useProfile.getState())
  game().sitDown(v, hero)
  const snap = loadFree()!.snapshot!
  const seats = snap.seats.map((s) => ({ ...s, stack: s.isHuman ? 12 : 20 }))
  // Hero posts ten, then calls the last two. Find a losing runout deterministically.
  for (let i = 1; i <= 50; i++) {
    const hand = startHand({
      seats,
      buttonIndex: 0,
      smallBlind: 10,
      bigBlind: 20,
      rng: mulberry32(i),
    })
    if (applyAction(hand, { type: 'call' }).players[0].stack !== 0) continue
    game().resumeTable(v, { ...snap, seats, live: { ...snap.live!, hand } }, false)
    game().act({ type: 'call' })
    break
  }
  t.is(game().status, 'busted')
  game().rebuy()
  t.is(game().status, 'busted')
  t.deepEqual(loadFree(), { spec })
  game().leave()
  t.is(storage.get('pip.table'), original)
  t.is(JSON.stringify(useProfile.getState()), before)
})

test.serial(
  'free pause cancels in flight and a missing profile falls back visibly exactly once',
  async (t) => {
    const original = globalThis.fetch
    let reply!: (r: Response) => void
    let signal: AbortSignal | null | undefined
    const v = freeVenue({ ...six, seats: 3, profiles: ['A', 'A'] })
    try {
      const started = new Promise<void>((resolve) => {
        globalThis.fetch = (_, init) =>
          new Promise((done) => {
            signal = init?.signal
            reply = done
            resolve()
          })
      })
      game().sitDown(v, hero)
      await started
      game().pauseFree(true)
      t.true(signal?.aborted)
      reply(Response.json({ choice: 'fold' }))
      await new Promise((resolve) => setTimeout(resolve, 10))
      t.is(game().hand!.actions.length, 0)
      globalThis.fetch = async () => Response.json({ error: 'unconfigured' }, { status: 503 })
      game().pauseFree(false)
      await new Promise((resolve) => setTimeout(resolve, 1900))
      t.is(game().hand!.actions.length, 1)
      t.is(game().seats[0].lastMove?.source, 'fallback')
      t.regex(game().freeNotice!, /传统 AI/)
    } finally {
      game().leave()
      globalThis.fetch = original
    }
  },
)

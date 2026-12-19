import test from 'ava'
import { applyAction, startHand, type HandState } from '@/lib/poker/engine'
import { mulberry32, type Card } from '@/lib/poker/cards'
import { detectEvent, PublicHistory } from '@/lib/llm/tableEvents'
import { publicChat, validChat, describeEvent } from '@/lib/llm/chat'
const ref = (s: string) => s
const deal = (n = 4) =>
  startHand({
    seats: ['frank', 'hero', 'doris', 'gus']
      .slice(0, n)
      .map((id) => ({ id, name: '私人昵称', stack: 2000 })),
    buttonIndex: 0,
    smallBlind: 10,
    bigBlind: 20,
    rng: mulberry32(51),
  })
const cards = (s: string) => s.split(' ').map((x) => ({ rank: x[0], suit: x[1] }) as Card)
const raise = (h: HandState, amount: number) => applyAction(h, { type: 'raise', amount })
const check = (h: HandState) => applyAction(h, { type: 'check' })
const call = (h: HandState) => applyAction(h, { type: 'call' })
const fold = (h: HandState) => applyAction(h, { type: 'fold' })
test('a quiet call passes, an open, a big raise, reraising and shoving are distinct', (t) => {
  const h = deal(),
    open = raise(h, 40)
  t.is(detectEvent(h, call(h), ref), undefined)
  t.is(detectEvent(h, open, ref)?.type, 'open')
  t.is(detectEvent(h, raise(h, 200), ref)?.type, 'heavy')
  t.is(detectEvent(h, raise(h, 2000), ref)?.type, 'shove')
  t.deepEqual(detectEvent(open, raise(open, 120), ref), {
    type: 'reraise',
    actor: 'frank',
    other: 'gus',
    bb: 6,
  })
  const big = raise(h, 250)
  t.is(detectEvent(big, call(big), ref)?.type, 'pot')
})
test('board facts need a newly exposed card; no hidden field is touched', (t) => {
  const before = call(call(call(deal())))
  const flop = check(before)
  for (const [board, kind] of [
    ['Kh 6c 2s', 'crowd'],
    ['Kh Kc 2s', 'paired'],
    ['Kh 6h 2h', 'suited'],
  ]) {
    const visible = { ...structuredClone(flop), community: cards(board) }
    const next = check(visible)
    for (const p of visible.players)
      Object.defineProperty(p, 'hole', {
        get() {
          throw Error('hidden')
        },
      })
    Object.defineProperty(visible, 'deck', {
      get() {
        throw Error('hidden')
      },
    })
    const event = detectEvent(before, visible, ref)!
    t.is(String(event.type), kind)
    t.is(detectEvent(visible, next, ref), undefined)
    const data = publicChat(
      visible,
      'frank',
      { id: 'frank', form: 'usual', tight: 10, attack: 30, bluff: 15, speak: true },
      event,
      [],
      [],
    )!
    t.true(validChat(data))
    t.false(JSON.stringify(data).includes('私人昵称'))
  }
  t.is(
    detectEvent(flop, { ...flop, community: cards('4d 5c 6h 7s'), street: 'turn' }, ref)?.type,
    'connected',
  )
})
test('only already shown hands establish a river reversal or a called high-card river bet', (t) => {
  const h = deal(2)
  h.players[0].hole = cards('Ac Ad')
  h.players[1].hole = cards('Kc Ks')
  const river = { ...h, street: 'river' as const, community: cards('2s 7d 9h Jc Kh') }
  const shown = {
    ...river,
    street: 'complete' as const,
    result: {
      showdown: true,
      payouts: { hero: 30 },
      potsAwarded: [{ amount: 30, winners: ['hero'] }],
      evaluations: {
        hero: { name: 'Three of a Kind', description: '' },
        frank: { name: 'Pair', description: '' },
      },
    },
    actions: [{ street: 'river' as const, playerId: 'hero', type: 'check' as const, to: 0 }],
  }
  t.is(detectEvent(river, shown, ref)?.type, 'river')
  const air = {
    ...shown,
    players: shown.players.map((p) => (p.id === 'frank' ? { ...p, hole: cards('Ac Qd') } : p)),
    actions: [
      { street: 'river' as const, playerId: 'frank', type: 'bet' as const, to: 20 },
      { street: 'river' as const, playerId: 'hero', type: 'call' as const, to: 20 },
    ],
    result: {
      ...shown.result,
      evaluations: { ...shown.result.evaluations, frank: { name: 'High Card', description: '' } },
    },
  }
  t.is(detectEvent(river, air, ref)?.type, 'caught')
  const history = new PublicHistory()
  const caught = history.observe(river, air, 1, ref)!
  const reversal = history.observe(river, shown, 2, ref)!
  const summary = describeEvent(reversal)
  t.true('赢家' in summary && summary.赢家 === '真人牌友')
  t.deepEqual(history.related(2, reversal, 'frank'), [])
  const pressure = { type: 'heavy' as const, actor: 'frank', other: null, bb: 12 }
  t.deepEqual(history.related(3, pressure, 'hero'), [{ ago: 2, event: caught }])
  t.deepEqual(history.related(3, { ...pressure, actor: 'gus' }, 'hero'), [])
  t.is(history.related(3, { ...pressure, type: 'reraise', other: 'hero' }, 'hero').length, 2)
  const unshown = { ...air, result: { ...air.result, showdown: false } }
  for (const p of unshown.players)
    Object.defineProperty(p, 'hole', {
      get() {
        throw Error('unshown')
      },
    })
  t.is(detectEvent(river, unshown, ref), undefined)
})
test('public behaviour changes and recent evidence expire; unrelated seats do not inherit it', (t) => {
  const history = new PublicHistory()
  const h = deal(),
    open = raise(h, 40)
  history.observe(h, open, 1, ref)
  t.is(history.observe(h, open, 2, ref)?.type, 'streak')
  const changed = history.observe(h, fold(h), 3, ref)!
  t.is(changed.type, 'change')
  t.is(history.related(3, changed, 'frank').length, 1)
  t.is(history.related(3, { ...changed, actor: 'doris' }, 'frank').length, 0)
  t.is(history.related(6, changed, 'frank').length, 0)
})

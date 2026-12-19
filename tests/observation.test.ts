import test from 'ava'
import { cardFromString as card } from '@/lib/poker/cards'
import { holding } from '@/components/table/Observation'
import { requestSeatMove } from '@/lib/llm/bridge'
import { startHand } from '@/lib/poker/engine'
test('hand and draw display uses only hole and board', (t) => {
  const read = (s: string, b: string) =>
    holding(s.split(' ').map(card), b ? b.split(' ').map(card) : [])
  t.is(read('Ad As', ''), '口袋对子')
  t.regex(read('8s 9s', '6s 7s Qh'), /听同花/)
  t.regex(read('8s 9s', '6s 7s Qh'), /听顺子/)
  t.regex(read('Ah 4d', '2c 5h Js'), /听顺子/)
  t.is(read('8s 9s', '6s 7s Qh Jd Ts'), '同花顺')
})
test.serial('only the accepted model can supply a visible summary', async (t) => {
  const original = global.fetch
  const h = startHand({
    seats: ['a', 'b', 'c'].map((id) => ({ id, name: id, stack: 500 })),
    buttonIndex: 0,
    smallBlind: 5,
    bigBlind: 10,
  })
  try {
    let valid = true
    global.fetch = async (url, init) => {
      if (url === '/api/models') return Response.json({ models: [{ id: 'B', name: '备用' }] })
      const choice =
        valid && new Headers(init?.headers).get('X-Pip-Profile') === 'B' ? 'call' : 'check'
      return Response.json({
        choice,
        summary: choice === 'call' ? '这个价钱我愿意看牌' : '不该展示这一句',
      })
    }
    const run = () =>
      requestSeatMove(
        h,
        new AbortController().signal,
        () => true,
        'A',
        undefined,
        undefined,
        undefined,
        true,
      )
    const d = await run()
    t.is(d.profile, 'B')
    t.is(d.summary, '这个价钱我愿意看牌')
    valid = false
    const fallback = await run()
    t.is(fallback.source, 'fallback')
    t.is(fallback.summary, undefined)
  } finally {
    global.fetch = original
  }
})

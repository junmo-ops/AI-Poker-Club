import test from 'ava'
import { showdownOdds } from '@/lib/poker/equity'
import { cardFromString } from '@/lib/poker/cards'
const cards = (...s: string[]) => s.map(cardFromString)
test('with every card known the river is one runout, not an estimate', (t) => {
  // Aces up against queens on a finished board. There is nothing left to deal,
  // so the answer is the showdown itself.
  const odds = showdownOdds(
    [
      { id: 'hero', hole: cards('As', 'Kc') },
      { id: 'ai2', hole: cards('Qs', 'Qh') },
    ],
    cards('Ah', 'Kd', '7c', '2d', '3s'),
  )
  t.true(odds.exact)
  t.is(odds.runouts, 1)
  t.is(odds.share.hero, 1)
  t.is(odds.share.ai2, 0)
})

test('the turn deals every last card, and the shares are a share of one', (t) => {
  const odds = showdownOdds(
    [
      { id: 'hero', hole: cards('As', 'Kc') },
      { id: 'ai2', hole: cards('Qs', 'Qh') },
    ],
    cards('Ah', 'Kd', '7c', '2d'),
  )
  t.true(odds.exact)
  t.is(odds.runouts, 44, 'the turn has forty-four cards left in the deck')
  t.is(Math.round((odds.share.hero + odds.share.ai2) * 1000), 1000)
  t.true(odds.share.hero > 0.9, 'two pair with an ace kicker is not a coin flip')
})

test('a chop splits the pot rather than picking a winner', (t) => {
  // The board plays: both hands are the same, and neither is ahead.
  const odds = showdownOdds(
    [
      { id: 'a', hole: cards('2c', '3d') },
      { id: 'b', hole: cards('2h', '3s') },
    ],
    cards('Ah', 'Kd', 'Qc', 'Js', 'Td'),
  )
  t.is(odds.share.a, 0.5)
  t.is(odds.share.b, 0.5)
})

test('preflop it samples, and it says so', (t) => {
  // Five cards to come off a forty-eight card deck is nearly two million
  // boards. The screen prints "about" off this flag.
  const odds = showdownOdds(
    [
      { id: 'a', hole: cards('As', 'Ad') },
      { id: 'b', hole: cards('7c', '2h') },
    ],
    [],
    { samples: 400 },
  )
  t.false(odds.exact)
  t.is(odds.runouts, 400)
  t.true(odds.share.a > 0.7, 'aces against seven-deuce is not close')
})

test('one player left has all of it, and no player has none of it', (t) => {
  t.deepEqual(showdownOdds([{ id: 'solo', hole: cards('As', 'Kc') }], []).share, { solo: 1 })
  t.deepEqual(showdownOdds([], []).share, {})
})

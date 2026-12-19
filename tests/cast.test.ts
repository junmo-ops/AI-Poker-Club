import { VENUES } from '../scripts/benchmarks'
import { drawGuests } from '@/config/freeTable'
import test from 'ava'
import { CAST, profileFor, characterById } from '@/config/cast'
import { mulberry32 } from '@/lib/poker/cards'

test('character ids are unique and every character has lines', (t) => {
  t.is(new Set(CAST.map((ch) => ch.id)).size, CAST.length)
  for (const ch of CAST) {
    t.true(ch.lines.seat.length > 0, `${ch.id} has no seat lines`)
    t.true(ch.lines.win.length > 0, `${ch.id} has no win lines`)
    t.true(ch.lines.bust.length > 0, `${ch.id} has no bust lines`)
    t.truthy(ch.bio)
  }
})

test('drawGuests draws distinct characters and is reproducible with a seed', (t) => {
  const a = drawGuests('legacy', 5, mulberry32(42))
  const b = drawGuests('legacy', 5, mulberry32(42))
  t.deepEqual(
    a.map((ch) => ch.id),
    b.map((ch) => ch.id),
  )
  t.is(new Set(a.map((ch) => ch.id)).size, 5)
})

test('profileFor nudges personality but never skill, and clamps to [0,1]', (t) => {
  const venue = VENUES.find((v) => v.id === 'garage')! // tightness 0.15
  const marge = characterById('marge')! // tightness +0.2
  const doris = characterById('doris')! // tightness -0.2
  t.true(profileFor(venue, marge).tightness > venue.ai.tightness)
  t.true(profileFor(venue, doris).tightness >= 0)
  t.is(profileFor(venue, marge).skill, venue.ai.skill)
  t.is(profileFor(venue, marge).iterations, venue.ai.iterations)
  // A big negative delta can't push below zero: 0.15 - 0.2 clamps to 0.
  t.true(venue.ai.tightness + (doris.delta?.tightness ?? 0) < 0)
  t.is(profileFor(venue, doris).tightness, 0)
})

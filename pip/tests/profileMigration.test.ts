import test from 'ava'
import { migrateProfile, PERSIST_VERSION } from '@/store/profile'
import { DEFAULT_CARD_BACK } from '@/config/cardBacks'

/** A v11 profile: everything before challengers, nothing after. */
const v11 = () => ({
  created: true,
  name: 'Player',
  avatar: null,
  cardBack: DEFAULT_CARD_BACK.id,
  tableTalk: true,
  deckFace: 'classic',
  tableFinish: null,
})
test('v13 → v14 leaves haptics off for an existing player', (t) => {
  // Off, and not "off unless they seem like the type". A vibration nobody
  // asked for is the one thing in this build that can startle someone.
  const v13 = { ...v11(), challengeWins: [], challengesPlayed: 0, handCoaching: true }
  const after = migrateProfile(v13, 13)
  t.false(after.haptics)
})

test('v20 → v21 adds the new cosmetics on their free defaults and hands out nothing', (t) => {
  // Rings, dealer buttons and sound packs. Unlike v10 → v11, which
  // grandfathered three card backs that were genuinely being taken away, none
  // of this existed before — so an old profile starts exactly where a new one
  // does, and `owned` is not touched on the way through.
  const v20 = {
    ...v11(),
    challengeWins: [],
    challengesPlayed: 0,
    drills: {},
    blackjack: null,
    reviewStats: { hands: 0 },
    owned: ['ocean', 'back-noir'],
  }
  const p = migrateProfile(v20, 20)

  t.is(p.avatarRing, null, 'a profile was handed a ring it never chose')
  t.is(p.dealerButton, 'button-house')
  t.is(p.soundPack, 'sound-house')
})

test('an ancient profile survives the whole chain', (t) => {
  // A v1 save is a name, a Roll and nothing else. Every branch has to fire.
  const ancient = { created: true, name: 'Player', avatar: null, roll: 800 }
  const p = migrateProfile(ancient, 1)

  t.is(p.cardBack, DEFAULT_CARD_BACK.id)
  t.true(p.showOdds)
  t.false(p.haptics)
  t.is(p.avatarRing, null)
  t.is(p.dealerButton, 'button-house')
  t.is(p.soundPack, 'sound-house')
})

test('v25 → v26 keeps the win odds on for an existing player', (t) => {
  const v25 = { created: true, name: 'Ada', roll: 900 } as Record<string, unknown>
  const after = migrateProfile(v25, 25) as unknown as { showOdds: boolean }
  t.true(after.showOdds)
})

test('a player who switched the win odds off keeps them off', (t) => {
  const current = { ...v11(), showOdds: false }
  t.false(migrateProfile(current, PERSIST_VERSION).showOdds)
})

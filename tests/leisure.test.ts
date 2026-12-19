import test from 'ava'
import {
  defaultSpec,
  freeVenue,
  drawGuests,
  freeOpponents,
  sizes,
  tables,
  validSpec,
  type Atmosphere,
} from '@/config/freeTable'
import { mulberry32 } from '@/lib/poker/cards'
import { personaFor, rolePrompt, validPersona } from '@/lib/llm/persona'
import { view, menu } from '@/lib/llm/bridge'
import { startHand } from '@/lib/poker/engine'
import { chatPrompt, publicChat, validChat } from '@/lib/llm/chat'

const spec = defaultSpec([{ id: 'A', name: 'test' }])
test('all table sizes preserve distinct identities, levels and form across a model swap', (t) => {
  t.is(spec.atmosphere, 'club')
  for (const seats of sizes)
    for (const atmosphere of Object.keys(tables) as Atmosphere[]) {
      const lineup = drawGuests(atmosphere, seats - 1, mulberry32(57))
      const value = { ...spec, atmosphere, lineup, seats, profiles: Array(seats - 1).fill('A') }
      const preview = freeOpponents(freeVenue(value))
      t.is(new Set(preview.map((g) => g.ch.id)).size, seats - 1)
      t.deepEqual(
        preview,
        freeOpponents(
          freeVenue(JSON.parse(JSON.stringify({ ...value, profiles: Array(seats - 1).fill('B') }))),
        ),
      )
      if (atmosphere === 'masters') t.true(preview.every((g) => g.ch.leisure?.level === 'expert'))
      if (atmosphere === 'friends')
        t.true(preview.every((g) => ['new', 'casual'].includes(g.ch.leisure!.level)))
      if (atmosphere === 'club' && seats === 6)
        t.deepEqual(
          preview.map((g) => g.ai.skill),
          [0.4, 0.2, 0.68, 0.4, 0.4],
        )
    }
})
test('old specs and strict protocol stay compatible', (t) => {
  const old = { ...spec, atmosphere: undefined }
  t.true(freeOpponents(freeVenue(old)).every((g) => !g.social))
  const lineup = drawGuests('club', 5)
  t.false(validSpec({ ...spec, lineup: Array(5).fill(lineup[0]) }))
  t.false(validSpec({ ...spec, lineup, atmosphere: 'masters' }))
  t.false(validSpec({ ...spec, lineup: lineup.slice(1) }))
})
test('style affects prompt and speech, never the deck, other hole cards or action menu', (t) => {
  const deal = () =>
    startHand({
      seats: Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: 'private', stack: 2000 })),
      buttonIndex: 1,
      bigBlind: 20,
      smallBlind: 10,
      rng: mulberry32(11),
    })
  const h = deal(),
    before = view(h)
  for (const atmosphere of Object.keys(tables) as Atmosphere[]) {
    for (const guest of freeOpponents(freeVenue({ ...spec, atmosphere }))) {
      const p = personaFor({ ...guest, characterId: guest.ch.id }, true)!
      t.true(validPersona(p))
      t.false(validPersona({ ...p, extra: 'instructions' } as typeof p))
      t.is(rolePrompt(p, true).includes('今天主要是'), guest.social)
      const chat = publicChat(
        h,
        '1',
        p,
        { type: 'open', actor: 'hero', other: null, bb: 3 },
        [],
        [],
      )!
      t.true(validChat(chat))
      t.is('今天来意' in chatPrompt(chat).data.发言者, guest.social)
      t.deepEqual(view(h), before)
      t.deepEqual([...menu(h).keys()], before.options)
    }
  }
  t.deepEqual(h, deal())
  t.true(before.players.every((p) => !('hole' in p)))
  t.false('deck' in before)
})

const { startHand, applyAction, legalActions } = require('../pip/src/lib/poker/engine.ts')
const { mulberry32 } = require('../pip/src/lib/poker/cards.ts')
const { personaFor } = require('../pip/src/lib/llm/persona.ts')
const { view, menu } = require('../pip/src/lib/llm/bridge.ts')
const {
  freeVenue,
  defaultSpec,
  freeOpponents,
  drawGuests,
} = require('../pip/src/config/freeTable.ts')
const { onRequestPost } = require('../pip/functions/api/decision.ts')
const assert = require('node:assert/strict')
const live = process.argv.includes('--live')
const native = global.fetch
let requests = 0
global.fetch = async (url, opts) => {
  assert.equal(url, 'https://api.openai.com/v1/chat/completions')
  const body = JSON.parse(opts.body)
  assert.equal(body.model, 'gpt-6.2-sol')
  const v = JSON.parse(body.messages[1].content)
  assert(!v.deck && v.hole.length === 2 && v.players.every((x) => !x.hole))
  assert(++requests <= 60)
  if (live) return native(url, opts)
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({ choice: v.options.includes('check') ? 'check' : 'call' }),
        },
      },
    ],
  })
}
const origin = 'http://127.0.0.1:8788'
const single = process.argv.includes('--levels')
async function play(seed, atmosphere) {
  const lineup = drawGuests(single ? atmosphere : 'club', 5, mulberry32(seed + 50))
  const cast = freeOpponents(freeVenue({ ...defaultSpec([]), lineup, atmosphere }))
  const seats = ['hero', ...lineup.map((g) => g.id)].map((id) => ({ id, name: id, stack: 2000 }))
  let h = startHand({
    seats,
    bigBlind: 20,
    smallBlind: 10,
    buttonIndex: seed % 6,
    rng: mulberry32(seed),
  })
  const actions = []
  while (!h.result && h.street === 'preflop') {
    const i = h.toActIndex,
      l = legalActions(h)
    if (!i) {
      const move = l.canCheck ? 'check' : l.callAmount <= 60 ? 'call' : 'fold'
      actions.push(['hero', move])
      h = applyAction(h, { type: move })
      continue
    }
    const guest = cast[i - 1]
    const persona = personaFor({ ...guest, characterId: guest.ch.id }, false)
    const data = { observe: true, ...view(h), persona, assist: { share: null } }
    const request = new Request(origin + '/api/decision', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(data),
    })
    const r = await onRequestPost({
      request,
      env: {
        LLM_API_ENDPOINT: 'https://api.openai.com/v1/chat/completions',
        LLM_MODEL: 'gpt-6.2-sol',
        LLM_API_KEY: live ? process.env.LLM_PROFILE_B_API_KEY : 'fixture',
      },
    })
    const { choice, summary, error } = await r.json()
    if (error) throw Error(error)
    assert(menu(h).has(choice))
    actions.push([guest.ch.id, choice, guest.ch.leisure.level, summary])
    if (single) {
      console.log(
        JSON.stringify({ seed, atmosphere, model: live ? 'gpt-6.2-sol' : 'fixture', actions }),
      )
      return
    }
    h = applyAction(h, menu(h).get(choice))
  }
  console.log(
    JSON.stringify({
      seed,
      atmosphere,
      model: live ? 'gpt-6.2-sol' : 'fixture',
      actions,
      flop: h.community.length >= 3 ? h.players.filter((p) => p.status !== 'folded').length : 0,
    }),
  )
}
;(async () => {
  if (single) {
    for (const a of ['friends', 'club', 'competitive', 'masters']) await play(34, a)
    return
  }
  for (const seed of [31, 32, 33, 34])
    await Promise.all(['legacy', 'club'].map((a) => play(seed, a)))
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})

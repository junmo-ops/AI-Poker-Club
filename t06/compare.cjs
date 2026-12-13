// Synthetic public actions through Pip. No browser storage, no private account data.
const assert = require('node:assert/strict')
const { startHand, applyAction, legalActions } = require('../pip/src/lib/poker/engine.ts')
const { mulberry32 } = require('../pip/src/lib/poker/cards.ts')
const { characterById, profileFor } = require('../pip/src/config/cast.ts')
const { freeVenue, defaultSpec } = require('../pip/src/config/freeTable.ts')
const { remember } = require('../pip/src/lib/llm/longMemory.ts')
const { personaFor } = require('../pip/src/lib/llm/persona.ts')
const { onRequestPost } = require('../pip/functions/api/decision.ts')
const { observations, reactions, innerVoice } = require('../pip/src/lib/llm/impression.ts')
const store = new Map()
global.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
const venue = freeVenue(defaultSpec([]))
const seats = ['hero', 'doris', 'marge'].map((id, i) => ({
  id: i ? 'ai' + (i - 1) : 'hero',
  name: 'fixture',
  isHuman: !i,
  stack: 2000,
  ...(i ? { characterId: id, ai: profileFor(venue, characterById(id)) } : {}),
}))
const origin = 'http://127.0.0.1:8788'
const live = process.argv.includes('--live')
const native = global.fetch
global.fetch = (url, opts) => {
  assert.equal(url, 'https://api.openai.com/v1/chat/completions')
  const body = JSON.parse(opts.body)
  assert.equal(body.model, 'gpt-6.2-sol')
  assert(!/deck|hole|fixture|hero/.test(body.messages[1].content))
  if (live) return native(url, opts)
  return Response.json({
    choices: [
      {
        message: {
          content: JSON.stringify({ opinions: [{ focus: 0, reaction: 1, thought: '' }] }),
        },
      },
    ],
  })
}
async function main() {
  const previous = {}
  if (live) assert(process.env.LLM_PROFILE_B_API_KEY)
  for (let i = 1; i <= 30; i++) {
    let h = startHand({ seats, buttonIndex: 0, smallBlind: 10, bigBlind: 20, rng: mulberry32(i) })
    while (!h.result) {
      const hero = h.players[h.toActIndex].id === 'hero'
      const l = legalActions(h)
      const action =
        hero && i <= 8
          ? { type: 'fold' }
          : hero && h.street === 'preflop' && l.canRaise
            ? { type: 'raise', amount: 60 }
            : hero && l.canBet && h.street === 'river'
              ? { type: 'bet', amount: 100 }
              : l.canCheck
                ? { type: 'check' }
                : { type: 'call' }
      h = applyAction(h, action)
    }
    remember(h, seats, [null, null], String(i))
    if (i !== 10 && i !== 30) continue
    for (const seat of seats.slice(1)) {
      const id = seat.characterId
      const pair = JSON.parse(store.get('pip.freeMemory.v1.' + id)).pairs.hero
      assert.equal(pair.stats.hands, i)
      const payload = {
        kind: 'impression',
        persona: personaFor(seat, false),
        opponents: [
          {
            target: 'hero',
            counts: pair.stats,
            events: pair.events.slice(0, 2).map((e) => e.kind),
            previous: previous[id] ?? null,
          },
        ],
      }
      const request = new Request(origin + '/api/decision', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const t = Date.now()
      const r = await onRequestPost({
        request,
        env: {
          LLM_API_ENDPOINT: 'https://api.openai.com/v1/chat/completions',
          LLM_MODEL: 'gpt-6.2-sol',
          LLM_API_KEY: live ? process.env.LLM_PROFILE_B_API_KEY : 'fixture',
          LLM_FORMAT: 'json_schema',
        },
      })
      const data = await r.json()
      if (!r.ok) throw Error(data.error)
      const { focus, reaction, thought } = data.opinions[0]
      console.log(
        JSON.stringify({
          model: live ? 'gpt-6.2-sol' : 'fixture',
          id,
          ...payload.opponents[0],
          focus,
          reaction,
          label: observations(pair.stats)[focus],
          text: innerVoice(thought) || reactions[reaction],
          ms: Date.now() - t,
        }),
      )
      previous[id] = { focus, reaction, counts: pair.stats }
    }
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})

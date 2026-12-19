const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.4')
// From root, with tsx. Reuse T05.3 snapshots without modifying any saved game.
const { cases, roles } = require('../../docs/stages/t05.3/cases.json')
const { startHand, applyAction } = require('../../src/lib/poker/engine.ts')
const { mulberry32 } = require('../../src/lib/poker/cards.ts')
const { createTableMemory, observeAction } = require('../../src/lib/poker/ai/memory.ts')
const { requestMove, view } = require('../../src/lib/llm/bridge.ts')
const { onRequestPost } = require('../../functions/api/decision.ts')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const output = process.env.OUT || stageDir + '/sol.jsonl'
const live = process.argv.includes('--live')
const original = globalThis.fetch
const origin = 'http://127.0.0.1:8788'
let sent, usage
globalThis.fetch = async (url, opts) => {
  if (url !== '/api/decision') {
    assert.equal(url, 'https://api.openai.com/v1/chat/completions')
    const body = JSON.parse(opts.body)
    assert.equal(body.model, 'gpt-6.2-sol')
    const input = JSON.parse(body.messages[1].content)
    assert(!input.deck && !input.assist && !input.memory)
    if (live) return original(url, opts)
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ choice: input.options[0] }) } }],
    })
  }
  sent = JSON.parse(opts.body)
  const request = new Request(origin + url, { ...opts, headers: { ...opts.headers, origin } })
  const r = await onRequestPost({
    request,
    env: {
      LLM_PROFILE_B_API_ENDPOINT: 'https://api.openai.com/v1/chat/completions',
      LLM_PROFILE_B_MODEL: 'gpt-6.2-sol',
      LLM_PROFILE_B_API_KEY: live ? process.env.LLM_PROFILE_B_API_KEY : 'fixture',
      LLM_PROFILE_B_FORMAT: 'json_schema',
    },
  })
  usage = ['Prompt', 'Completion'].map(
    (k) => Number(r.headers.get('X-Pip-' + k + '-Tokens')) || null,
  )
  return r
}
async function main() {
  if (live) assert(!fs.existsSync(output) && process.env.LLM_PROFILE_B_API_KEY)
  for (const { label, v } of cases) {
    if (live && !['P1', 'F3', 'T1', 'R1', 'R2'].includes(label)) continue
    let h = startHand({
      seats: v.players.map((_, i) => ({ id: String(i), name: 'test', stack: 2000 })),
      buttonIndex: 0,
      smallBlind: 10,
      bigBlind: 20,
      rng: mulberry32(53),
    })
    const memory = createTableMemory()
    for (const { type, to } of v.history) {
      const a = ['bet', 'raise'].includes(type) ? { type, amount: to } : { type }
      observeAction(memory, h, a)
      h = applyAction(h, a)
    }
    h.community = v.board
    h.players[v.actor].hole = v.hole
    const deny = () => {
      throw Error('private read')
    }
    Object.defineProperty(h, 'deck', { get: deny })
    for (const [i, p] of h.players.entries())
      if (i !== v.actor) Object.defineProperty(p, 'hole', { get: deny })
    assert.deepEqual(view(h), v)
    for (const [i, { id, persona }] of roles.entries())
      for (const mode of (i + cases.findIndex((c) => c.label === label)) % 2
        ? ['new', 'old']
        : ['old', 'new']) {
        if (live && mode === 'old' && process.argv.includes('--new-only')) continue
        const result = await requestMove(
          h,
          new AbortController().signal,
          () => true,
          'B',
          6000,
          persona,
          mode === 'new' ? memory : undefined,
        )
        const { assist, persona: role, ...publicView } = sent
        assert.deepEqual(publicView, v)
        if (mode === 'old') assert.equal(assist, undefined)
        else if (v.street === 'preflop') assert.equal(assist.share, null)
        else assert(Number.isInteger(assist.share))
        const row = {
          label,
          id,
          mode,
          assist,
          ms: result.ms,
          action: result.action,
          error: result.reason,
          usage,
        }
        if (live) {
          fs.appendFileSync(output, JSON.stringify(row) + '\n')
          console.log(label, id, mode, row.action?.type, row.error, row.ms)
        } else assert.equal(result.source, 'llm')
      }
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

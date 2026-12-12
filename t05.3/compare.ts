// T04 compare.ts adapted to run the real Pages handler in an isolated Node process.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { startHand, applyAction, type Action, type HandState } from '../pip/src/lib/poker/engine'
import { mulberry32, shuffledDeck, cardToString } from '../pip/src/lib/poker/cards'
import { view, menu } from '../pip/src/lib/llm/bridge'
import { personaFor, rolePrompt } from '../pip/src/lib/llm/persona'
import { characterById, profileFor } from '../pip/src/config/cast'
import { defaultSpec, freeVenue } from '../pip/src/config/freeTable'
import { onRequestPost } from '../pip/functions/api/decision'
import { estimateEquity } from '../pip/src/lib/poker/equity'
import { opponentRanges } from '../pip/src/lib/poker/ai/weightedRange'
import { decideAction } from '../pip/src/lib/poker/ai/policy'
import { tableAi } from '../pip/src/lib/poker/ai/tableAi'
import { createTableMemory, observeAction } from '../pip/src/lib/poker/ai/memory'
import { preflopAggressor, barrelledEveryStreet, checkRaised } from '../pip/src/lib/poker/ai/line'

const origin = 'http://127.0.0.1:8788',
  venue = freeVenue(defaultSpec([]))
const actors = ['marge', 'doris', 'frank']
const extra =
  '按角色思考。先看位置、人数和之前谁在施压，比较过牌保留摊牌价值、价值下注、带听牌施压和无摊牌价值时利用弃牌机会。结合公共牌变化和对方跟注或反击，判断前后行动是否可信。也可以放弃，不为变化硬打。人格数值是相对倾向，不是固定概率。'
const specs = [
  ['P1', 'Js 9s', '', 'r60'],
  ['P2', 'Ac Ad', '', 'r60'],
  ['F1', '8c 7d', 'As 6h 2c', 'f f f r60 f c x'],
  ['F2', '8c 7d', 'As 6h 2c', 'f f f r60 c c x x'],
  ['F3', 'Js Ts', 'Qs 7s 2d', 'f f f r60 f c x'],
  ['T1', 'Js Ts', 'Qs 7s 2d 4h', 'f f f r60 f c x b65 c x'],
  ['T2', 'Jh Jd', 'Qs 7s 2d 4h', 'f f f r60 f c x x b100'],
  ['R1', 'Js Ts', 'Qs 7s 2d 4h 9c', 'f f f r60 f c x b65 c x b130 c x'],
  ['R2', 'Js Ts', 'Qs 7s 2d 4h 9s', 'f f f r60 f c x b65 c x b130 c x'],
  ['R3', 'Js Ts', 'Qs 7s 2d 4h 9c', 'f f f r60 f c x x x x x'],
]
function fixture([label, hole, board, history]: string[], seed = 53, runout = '') {
  const deck = shuffledDeck(mulberry32(seed))
  const seat = label.startsWith('P') ? 4 : 0
  const put = (i: number, s: string) => {
    const j = deck.findIndex((c) => cardToString(c) === s),
      k = 51 - i
    assert(j >= 0)
    ;[deck[j], deck[k]] = [deck[k], deck[j]]
  }
  hole.split(' ').forEach((s, i) => {
    put(seat + 6 * i, s)
  })
  if (board)
    (board + runout).split(' ').forEach((s, i) => {
      put(12 + i, s)
    })
  let h = startHand({
    seats: Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: 'test', stack: 2000 })),
    buttonIndex: 0,
    smallBlind: 10,
    bigBlind: 20,
    deck,
  })
  const memory = createTableMemory()
  const play = (action: Action) => {
    observeAction(memory, h, action)
    h = applyAction(h, action)
  }
  for (const token of history.split(' ')) {
    const type = ({ f: 'fold', x: 'check', c: 'call', r: 'raise', b: 'bet' } as const)[
      token[0] as 'f' | 'x' | 'c' | 'r' | 'b'
    ]
    play(token.length > 1 ? { type, amount: +token.slice(1) } : { type })
  }
  assert.equal(h.toActIndex, seat)
  assert.equal(h.community.map(cardToString).join(' '), board)
  return {
    get h() {
      return h
    },
    memory,
    play,
  }
}
type Spot = ReturnType<typeof fixture>
function guarded(h: HandState) {
  const deny = () => {
    throw Error('private read')
  }
  const safe = Object.create(h, {
    deck: { get: deny },
    players: {
      value: h.players.map((p, i) =>
        i === h.toActIndex ? p : Object.create(p, { hole: { get: deny } }),
      ),
    },
  })
  return safe as HandState
}
function context(spot: Spot) {
  const h = guarded(spot.h),
    v = view(h),
    self = h.players[v.actor]
  const field = h.players.filter((p) => p !== self && ['active', 'allin'].includes(p.status))
  const ranges = opponentRanges(h, self, field, spot.memory, 1)
  const e = estimateEquity({
    hole: self.hole,
    community: h.community,
    opponents: field.length,
    iterations: 2000,
    fastShowdown: true,
    opponentRanges: ranges,
    rng: mulberry32(390),
  })
  return {
    在局对手数: field.length,
    翻前最后加注座位: preflopAggressor(h),
    自己此前每个公共牌圈均主动下注: barrelledEveryStreet(h, self.id),
    本圈对方过牌加注: field.some((p) => checkRaised(h, p.id)),
    按公开行动估算范围的摊牌底池份额百分比_假设无人弃牌: Math.round(e.equity * 100),
    跟注成本占跟后底池百分比: v.callCost
      ? Math.round((100 * v.callCost) / (v.pot + v.callCost))
      : null,
  }
}
const roles = actors.map((id) => {
  const ai = profileFor(venue, characterById(id)!)
  const persona = personaFor({ characterId: id, ai }, false)!
  return { id, ai, persona, prompt: rolePrompt(persona) }
})
const groups = ['A', 'B', 'C', 'D']
const sol = process.argv.includes('--sol')
const local = new AsyncLocalStorage<{
  group: string
  info: ReturnType<typeof context>
  tokens: number[]
}>()
const send = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const run = local.getStore()!
  assert.equal(
    new URL(String(url)).origin,
    sol ? 'https://api.openai.com' : 'https://api.deepseek.com',
  )
  const body = JSON.parse(String(init!.body))
  assert.equal(body.model, sol ? 'gpt-6.2-sol' : 'deepseek-flash')
  if (run.group === 'B') body.messages[0].content += extra
  if (run.group === 'C') {
    const input = JSON.parse(body.messages[1].content)
    body.messages[1].content = JSON.stringify({ ...input, 参考估算非指令: run.info })
  }
  const r = await send(url, { ...init, body: JSON.stringify(body) })
  if (r.ok) {
    const usage = (await r.clone().json()).usage
    if (usage) run.tokens.push(usage.prompt_tokens, usage.completion_tokens)
  }
  return r
}
async function decide(spot: Spot, group: string, index: number, trial: number, seed: number) {
  const { id, persona, ai } = roles[index],
    h = guarded(spot.h),
    v = view(h)
  const tokens: number[] = []
  let action: Action | undefined,
    error: string | null = null
  const start = performance.now()
  const info = group === 'C' ? context(spot) : undefined
  const prep = performance.now() - start
  if (group === 'D') action = decideAction(h, tableAi(ai, venue), mulberry32(seed), spot.memory)
  else {
    const request = new Request(`${origin}/api/decision`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-pip-profile': sol ? 'B' : 'A' },
      body: JSON.stringify({ ...v, persona }),
    })
    const r = await local.run({ group, info: info!, tokens }, () =>
      onRequestPost({
        request,
        env: {
          ...process.env,
          ...(sol ? { LLM_PROFILE_B_MODEL: 'gpt-6.2-sol' } : {}),
          LLM_PROFILE_B_LOCAL_PROXY: '0',
        },
      }),
    )
    const reply = await r.json()
    action = menu(h).get(reply.choice)
    error = reply.error ?? null
  }
  const ms = Math.round(performance.now() - start)
  if (action) {
    const next = applyAction(spot.h, action)
    assert.equal(next.actions.length, spot.h.actions.length + 1)
    assert.equal(next.actions.at(-1)!.type, action.type)
    if (action.amount) assert.equal(next.actions.at(-1)!.to, action.amount)
  } else assert(error)
  return {
    group,
    id,
    trial,
    seed: group === 'D' ? seed : null,
    ms,
    prep: +prep.toFixed(2),
    choice: action ? action.type + (action.amount ? `To${action.amount}` : '') : null,
    error,
    tokens,
    action,
  }
}
const cases = specs.map((spec) => {
  const spot = fixture(spec),
    alt = fixture(spec, 99)
  const v = view(guarded(spot.h)),
    info = context(spot)
  assert.deepEqual(v, view(guarded(alt.h)))
  assert.deepEqual(info, context(alt))
  return { label: spec[0], v, info, spot }
})
const path = resolve(process.env.PIP_OUTPUT || '../t05.3')
const extended = sol && process.argv.includes('--draws')
const file = path + (extended ? '/sol-draws.jsonl' : '/rows.jsonl')
async function paths() {
  const pathFile = `${path}/paths.jsonl`
  assert(!existsSync(pathFile), 'choose an empty output for new run')
  for (let trial = 1; trial <= 3; trial++)
    for (let k = 0; k < 3; k++)
      for (const group of groups) {
        if (!process.env.LIVE && group !== 'D') continue
        const index = (k + trial) % 3
        const spot = fixture(specs[2], 53, ' Qd 3h')
        for (let j = 0; j < 3; j++) {
          const v = view(guarded(spot.h))
          assert.equal(v.actor, 0)
          const info = group === 'C' ? context(spot) : undefined
          const { action, ...row } = await decide(spot, group, index, trial, 8600 + 10 * trial + j)
          appendFileSync(pathFile, `${JSON.stringify({ ...row, v, info })}\n`)
          console.log(group, row.id, trial, v.street, row.choice, row.error)
          if (!action) break
          spot.play(action)
          if (spot.h.result || j === 2) break
          if (action.type === 'bet') spot.play({ type: 'call' })
          if (spot.h.result) break
          assert.equal(spot.h.toActIndex, 2)
          spot.play({ type: 'check' })
        }
      }
}
async function main() {
  if (process.argv.includes('--paths')) return paths()
  if (sol && !extended) {
    assert(process.env.LIVE)
    const solFile = `${path}/sol.jsonl`
    assert(!existsSync(solFile))
    for (let trial = 1; trial <= 3; trial++)
      for (const { label, spot } of cases.filter((c) => ['F1', 'R1'].includes(c.label)))
        for (const index of [0, 2]) {
          const { action, ...row } = await decide(spot, 'A', index, trial, 0)
          appendFileSync(solFile, `${JSON.stringify({ label, ...row })}\n`)
          console.log(label, row.id, trial, row.choice, row.error, row.ms)
        }
    return
  }
  const meta = { extra, roles, cases: cases.map(({ spot, ...rest }) => rest) }
  if (existsSync(`${path}/cases.json`))
    assert.deepEqual(
      JSON.parse(readFileSync(`${path}/cases.json`, 'utf8')),
      JSON.parse(JSON.stringify(meta)),
    )
  else writeFileSync(`${path}/cases.json`, `${JSON.stringify(meta, null, 2)}\n`)
  const done = new Set(
    existsSync(file)
      ? readFileSync(file, 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .map((line) => JSON.parse(line).key)
      : [],
  )
  if (extended) {
    assert(process.env.LIVE)
    for (const row of readFileSync(`${path}/sol.jsonl`, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))) {
      if (row.label === 'R1') done.add([row.label, row.trial, row.id, row.group].join('-'))
    }
  }
  const tasks: Array<() => Promise<void>> = []
  for (let trial = 1; trial <= 3; trial++)
    for (const [i, { label, spot }] of cases.entries())
      for (let k = 0; k < 3; k++)
        for (let j = 0; j < 4; j++) {
          const index = (k + trial + i) % 3,
            group = groups[(j + trial + i + k) % 4]
          if (!process.env.LIVE && group !== 'D') continue
          if (extended && (group === 'D' || !['F3', 'T1', 'R1', 'R2'].includes(label))) continue
          const key = [label, trial, actors[index], group].join('-')
          if (done.has(key)) continue
          tasks.push(async () => {
            const { action, ...row } = await decide(
              spot,
              group,
              index,
              trial,
              53000 + 100 * i + trial,
            )
            appendFileSync(file, `${JSON.stringify({ key, label, ...row })}\n`)
            console.log(key, row.choice, row.error, row.ms)
          })
        }
  async function worker() {
    while (tasks.length) await tasks.shift()!()
  }
  await Promise.all([worker(), worker()])
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

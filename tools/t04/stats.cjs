const assert = require('node:assert/strict')
const { rows: cases } = require('../../docs/stages/t04/comparison.json')
const runs = ['play-390', 'play-320', 'final/play-320'].map((id) => ({
  id,
  ...require('../../docs/stages/t04/' + id + '.json'),
}))
const old = ['decisions-390', 'decisions-320', 'series'].map((id) =>
  require('../../docs/stages/t03/' + id + '.json'),
)
function mean(rows, key) {
  const values = rows.map((r) => Number(r[key]))
  if (rows.some((r) => r[key] == null) || !values.every(Number.isFinite)) return null
  return +(values.reduce((x, y) => x + y, 0) / rows.length).toFixed(1)
}
function metrics(rows) {
  const ms = rows.map((r) => r.ms).sort((a, b) => a - b)
  return {
    n: rows.length,
    mean: mean(rows, 'ms'),
    median: (ms[Math.floor((ms.length - 1) / 2)] + ms[Math.floor(ms.length / 2)]) / 2,
    min: ms[0],
    max: ms.at(-1),
    prompt: mean(rows, 'prompt'),
    completion: mean(rows, 'completion'),
  }
}
function summary(games) {
  const rows = games.flatMap((g) => {
    const decisions = g.rows.filter((r) => r.source !== 'classic')
    assert.equal(decisions.length, (g.entries || g.requests).length)
    assert.deepEqual(g.errors, [])
    return decisions.map((r, i) => ({ ...g.entries?.[i], ...r }))
  })
  return {
    ...metrics(rows),
    hands: games.reduce((n, g) => n + (g.count || Math.max(...g.rows.map((r) => r.hand))), 0),
    adopted: rows.filter((r) => r.source === 'llm' && r.action).length,
    fallback: rows.filter((r) => r.degraded).length,
    cancelled: rows.filter((r) => r.source === 'cancelled').length,
    spoken: games.flatMap((g) => g.bubbles || []).length,
  }
}
const profiles = Object.fromEntries(
  ['T03', 'marge', 'doris', 'frank'].map((id) => {
    const sample = cases.filter((r) => r.id === id)
    return [
      id,
      {
        ...metrics(sample),
        fold: sample.filter((r) => r.choice === 'fold').length,
        call: sample.filter((r) => r.choice === 'call').length,
        raise: sample.filter((r) => r.choice?.startsWith('raiseTo')).length,
      },
    ]
  }),
)
const live = {
  T03: summary(old),
  ...Object.fromEntries(runs.map((g) => [g.id, summary([g])])),
  T04: summary(runs),
}
const prompts = {
  T03: metrics(cases.filter((r) => r.id === 'T03')),
  silent: metrics(cases.filter((r) => r.id !== 'T03' && !r.speak)),
  invited: metrics(cases.filter((r) => r.speak)),
  T04: metrics(cases.filter((r) => r.id !== 'T03')),
}
console.log(JSON.stringify({ profiles, prompts, live }, null, 2))

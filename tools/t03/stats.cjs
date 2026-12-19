const assert = require('node:assert/strict')
const runs = ['decisions-390', 'decisions-320', 'series'].map((name) => ({
  name,
  ...require('../../docs/stages/t03/' + name + '.json'),
}))
function summary(name, requests, rows) {
  const values = rows
    .filter((r) => r.source !== 'classic')
    .map((r) => r.ms)
    .sort((a, b) => a - b)
  const adopted = rows.filter((r) => r.source === 'llm' && r.action).length
  assert.equal(values.length, requests.length)
  return {
    name,
    requests: requests.length,
    adopted,
    rate: ((100 * adopted) / requests.length).toFixed(1) + '%',
    classic: rows.length - values.length,
    fallback: rows.filter((r) => r.degraded).length,
    cancelled: rows.filter((r) => r.source === 'cancelled').length,
    meanMs: +(values.reduce((a, b) => a + b) / values.length).toFixed(1),
    medianMs:
      (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2,
    minMs: values[0],
    maxMs: values.at(-1),
  }
}
console.table([
  ...runs.map((r) => summary(r.name, r.requests, r.rows)),
  summary(
    '合计',
    runs.flatMap((r) => r.requests),
    runs.flatMap((r) => r.rows),
  ),
])

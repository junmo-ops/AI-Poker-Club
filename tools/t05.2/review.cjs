const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.2')
// Render the live console record verbatim, including topics that produced no line.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const dir = process.env.PIP_OUTPUT || stageDir
const session = JSON.parse(fs.readFileSync(dir + '/session.json', 'utf8'))
const topics = new Map()
let active = null
for (const ev of session.topics) {
  if (ev.phase === 'start') {
    assert.equal(active, null)
    active = ev.id
    assert.ok(!topics.has(ev.id))
    topics.set(ev.id, { ...ev, lines: [], requests: [] })
  }
  assert.equal(ev.id, active)
  const t = topics.get(ev.id)
  if (ev.phase === 'request') {
    const ctx = ev.context
    assert.deepEqual(ctx.触发, t.event)
    assert.equal(ctx.本事件对话.length, t.lines.length)
    if (t.lines.length) {
      const prev = t.lines[0]
      assert.deepEqual(ctx.本事件对话, [[prev.name, prev.line]])
      assert.notEqual(prev.name, ev.name)
    }
    assert.ok(ctx.相关往事.length <= 2)
    if (t.street === 'complete') assert.equal(ctx.相关往事.length, 0)
    t.requests.push(ev)
  }
  if (ev.phase === 'line') {
    assert.equal(ev.name, t.requests.at(-1).name)
    assert.equal(ev.replyTo, t.lines[0]?.name ?? null)
    t.lines.push(ev)
    assert.ok(t.lines.length <= 2)
  }
  if (ev.phase === 'end') {
    t.reason = ev.reason
    active = null
  }
}
assert.equal(active, null)
assert.equal(session.requests, session.topics.filter((t) => t.phase === 'request').length)
assert.deepEqual(session.errors, [])
const show = (obj) =>
  Object.entries(obj)
    .map(([k, v]) => (k === '事件' ? v : k + ' ' + v))
    .join(' · ')
const street = {
  preflop: '翻牌前',
  flop: '翻牌圈',
  turn: '转牌圈',
  river: '河牌圈',
  complete: '结算',
}
const lines = [
  '# 连续实玩对话记录',
  '',
  '按对局顺序列出进入发言流程的全部话题。编号为手数和本手行动序号。底池以虚拟筹码计，下注和净赢以大盲计。所有引语直接取自客户端采纳记录。',
  '',
]
for (let i = 1; i <= session.done; i++) {
  lines.push('## 第 ' + i + ' 手', '')
  const group = [...topics.values()].filter((t) => Number(t.id.split('-')[0]) === i)
  if (!group.length) lines.push('本手没有触发话题。', '')
  for (const t of group) {
    lines.push('**' + t.id + ' · ' + street[t.street] + ' · ' + show(t.event) + '**', '')
    lines.push('底池 ' + t.pot + (t.board.length ? ' · 公共牌 ' + t.board.join(' ') : ''), '')
    for (const req of t.requests) {
      for (const fact of req.context.相关往事)
        lines.push('提供给' + req.name + '的公开往事 · ' + show(fact), '')
      const l = t.lines.find((x) => x.name === req.name)
      lines.push(
        l
          ? '> ' + l.name + (l.replyTo ? ' 回应' + l.replyTo : '') + '：' + l.line
          : req.name + ' 没有显示台词。',
        '',
      )
    }
    lines.push('结束原因 · ' + t.reason, '')
  }
}
fs.writeFileSync(dir + '/review.md', lines.join('\n'))
console.log({
  hands: session.done,
  decisions: session.actions.length,
  other: session.actions.filter((x) => x.source !== 'llm').length,
  seats: new Set(session.actions.map((x) => x.seat)).size,
  topics: topics.size,
  lines: session.topics.filter((x) => x.phase === 'line').length,
  requests: session.requests,
})

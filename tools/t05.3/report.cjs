const stageDir = process.env.PIP_OUTPUT || require('node:path').resolve(__dirname, '../../docs/stages/t05.3')
const fs = require('node:fs'),
  assert = require('node:assert/strict')
const { roles, cases } = require(stageDir + '/cases.json')
const read = (file) =>
  fs
    .readFileSync(`${stageDir}/${file}.jsonl`, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l))
const rows = read('rows'),
  groups = ['A', 'B', 'C', 'D']
const avg = (xs) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-')
const category = (x) => x.choice?.split('To')[0] || 'error'
const pretty = (x) =>
  ({ fold: '弃', check: '过', call: '跟', raise: '加', bet: '下', error: '失败' })[category(x)] +
  (x.choice?.split('To')[1] || '')
const active = (x) => ['raise', 'bet'].includes(category(x))
const stats = []
const print = (...args) => stats.push(args.join(' '))
assert.equal(rows.length, 360)
assert.equal(new Set(rows.map((r) => r.key)).size, 360)
print('# 固定场景逐次决策\n')
print('列内依次为第 1、2、3 次。下为下注，加为加注至，数字是本街总投入筹码。失败不补传统动作。\n')
print('|场景|角色|A 当前|B 提示|C 分析|D 传统|\n|---|---|---|---|---|---|')
for (const { label, v } of cases)
  for (const { id } of roles) {
    const cells = groups.map((g) => {
      const a = rows
        .filter((r) => r.group === g && r.label === label && r.id === id)
        .sort((a, b) => a.trial - b.trial)
      assert.deepEqual(
        a.map((r) => r.trial),
        [1, 2, 3],
      )
      for (const r of a) if (g !== 'D' && r.choice) assert(v.options.includes(r.choice))
      return a.map(pretty).join(' / ')
    })
    print(
      '|' +
        [label, { marge: '玛吉', doris: '多丽丝', frank: '弗兰克' }[id], ...cells].join('|') +
        '|',
    )
  }
for (const group of groups) {
  const a = rows.filter((r) => r.group === group),
    b = a.filter((r) => r.choice)
  const sets = new Set(b.map((r) => r.label + r.id))
  const change = [...sets].filter(
    (s) => new Set(b.filter((r) => r.label + r.id === s).map(category)).size > 1,
  )
  const dist = (arr) =>
    ['fold', 'check', 'call', 'bet', 'raise'].map(
      (c) => arr.filter((r) => category(r) === c).length,
    )
  const part = a.filter((r) => r.tokens.length)
  const time = a.map((r) => r.ms).sort((a, b) => a - b)
  console.log(
    group,
    b.length,
    dist(b),
    change.length,
    'ms',
    avg(time),
    time[85],
    avg(a.map((r) => r.prep)),
    'usage',
    part.length,
    avg(part.map((r) => r.tokens[0])),
    avg(part.map((r) => r.tokens[1])),
  )
  console.log(
    'active',
    cases.map((c) => b.filter((r) => r.label === c.label && active(r)).length),
    'roles',
    roles.map((p) => dist(b.filter((r) => r.id === p.id))),
  )
}
fs.writeFileSync(`${stageDir}/decisions.md`, `${stats.join('\n')}\n`)
const paths = read('paths'),
  sol = read('sol')
const names = { marge: '玛吉', doris: '多丽丝', frank: '弗兰克' }
const more = [
  '# 连续行动和跨模型复核',
  '',
  '每一格按翻牌、转牌、河牌排列。下注后大盲跟注，下一圈先过牌。',
  '',
  '|组别|角色|第 1 次|第 2 次|第 3 次|',
  '|---|---|---|---|---|',
]
for (const g of groups)
  for (const { id } of roles) {
    const cells = [1, 2, 3].map((t) => {
      const line = paths.filter((r) => r.group === g && r.id === id && r.trial === t)
      assert.deepEqual(
        line.map((r) => r.v.street),
        ['flop', 'turn', 'river'],
      )
      for (const [i, r] of line.entries()) {
        assert(r.choice)
        if (g !== 'D') assert(r.v.options.includes(r.choice))
        assert.equal(r.v.board.length, 3 + i)
        if (i) {
          const prior = line[i - 1]
          const action = r.v.history.find((a) => a.seat === 0 && a.street === prior.v.street)
          assert.equal(action.type, category(prior))
          if (action.type === 'bet') assert.equal(`betTo${action.to}`, prior.choice)
        }
      }
      return line.map(pretty).join(' → ')
    })
    more.push(`|${[g, names[id], ...cells].join('|')}|`)
  }
more.push(
  '',
  '## 同一基础提示下的两种模型配置',
  '',
  '|场景|角色|DeepSeek Flash|GPT-6.2 Sol|',
  '|---|---|---|---|',
)
for (const label of ['F1', 'R1'])
  for (const id of ['marge', 'frank']) {
    const cells = [rows, sol].map((a) => {
      const line = a.filter((r) => r.group === 'A' && r.label === label && r.id === id)
      assert.equal(line.length, 3)
      return line.map((r) => r.error || pretty(r)).join(' / ')
    })
    more.push(`|${[label, names[id], ...cells].join('|')}|`)
  }
fs.writeFileSync(`${stageDir}/sequences.md`, `${more.join('\n')}\n`)
const labels = ['F3', 'T1', 'R1', 'R2']
const fullSol = sol.filter((r) => r.label === 'R1').concat(read('sol-draws'))
const lines = [
  '# 听花到河牌的两种模型对照',
  '',
  '每格三次独立决策，按试次排序。下表示下注金额，过表示过牌。F3、T1、R1 和 R2 是固定行动历史下的独立决策点。R1 和 R2 只改变河牌花色。',
  '',
  '|场景|角色|DeepSeek A|B|C|Sol A|B|C|传统 D|',
  '|---|---|---|---|---|---|---|---|---|',
]
assert.equal(fullSol.length, 108)
for (const label of labels)
  for (const { id } of roles) {
    const cells = [rows, fullSol].flatMap((s) =>
      ['A', 'B', 'C'].map((g) => {
        const a = s
          .filter((r) => r.label === label && r.id === id && r.group === g)
          .sort((x, y) => x.trial - y.trial)
        assert.deepEqual(
          a.map((r) => r.trial),
          [1, 2, 3],
        )
        for (const r of a)
          if (r.choice) assert(cases.find((c) => c.label === label).v.options.includes(r.choice))
        return a.map((r) => r.error || pretty(r)).join(' / ')
      }),
    )
    cells.push(
      rows
        .filter((r) => r.group === 'D' && r.id === id && r.label === label)
        .map(pretty)
        .join(' / '),
    )
    lines.push(`|${[label, names[id], ...cells].join('|')}|`)
  }
lines.push(
  '',
  '## 相同四个场景的统计',
  '',
  '耗时含失败，P95 取向上取整的顺序统计量。Token 均值只统计有 usage 的请求。',
  '',
  '|模型|组|有效|翻牌下注|转牌下注|落空下注|成花下注|均值 ms|P95 ms|输入 Token|输出 Token|',
  '|---|---|---|---|---|---|---|---|---|---|---|',
)
for (const s of [rows, fullSol])
  for (const g of ['A', 'B', 'C']) {
    const a = s.filter((r) => labels.includes(r.label) && r.group === g)
    const part = a.filter((r) => r.tokens.length)
    const ms = a.map((r) => r.ms).sort((x, y) => x - y)
    lines.push(
      '|' +
        [
          s === rows ? 'DeepSeek' : 'Sol',
          g,
          `${a.filter((r) => r.choice).length}/36`,
          ...labels.map((l) => `${a.filter((r) => r.label === l && active(r)).length}/9`),
          avg(ms),
          ms[34],
          avg(part.map((r) => r.tokens[0])),
          avg(part.map((r) => r.tokens[1])),
        ].join('|') +
        '|',
    )
  }
fs.writeFileSync(`${stageDir}/draws.md`, `${lines.join('\n')}\n`)

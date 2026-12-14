import type { HandActionEvent, HandEvent } from './handRecord'
// Presentation only. Engine labels, seat actions and shared hand records keep their wire values.
const terms: Record<string, string> = {
  preflop: '翻牌前',
  flop: '翻牌圈',
  turn: '转牌圈',
  river: '河牌圈',
  runout: '发完公共牌',
  showdown: '摊牌',
  draw: '换牌',
  postdraw: '换牌后',
  complete: '已结束',
  fold: '弃牌',
  check: '过牌',
  call: '跟注',
  bet: '下注',
  raise: '加注',
  'all in': '全下',
  'high card': '高牌',
  pair: '一对',
  'one pair': '一对',
  'two pair': '两对',
  'three of a kind': '三条',
  straight: '顺子',
  flush: '同花',
  'full house': '葫芦',
  'four of a kind': '四条',
  'straight flush': '同花顺',
  'royal flush': '皇家同花顺',
  amateur: '业余牌手',
  regular: '常客',
  shark: '鲨鱼',
  pro: '职业牌手',
  legend: '传奇',
  novice: '新手',
  steady: '稳健',
  solid: '扎实',
  strong: '强手',
  expert: '专家',
  master: '大师',
  you: '你',
  'they have': '对手',
  'hand a': '甲方',
  'hand b': '乙方',
  'they split it': '平分底池',
}
export function pokerTerm(label: string): string {
  const key = label.toLowerCase().replace(/^an? /, '')
  return Object.hasOwn(terms, key) ? terms[key] : label
}

// Old saves and shared replays also carry the original English summary.
export function resultText(summary: string): string {
  const match = /^(.+) wins ([\p{N},.٬\u00a0\u202f]+)(?: with (.+))?$/u.exec(summary)
  if (!match) return summary.replace(/ takes it\.$/, ' 获胜')
  const [, names, amount, hand] = match
  return (
    names.replaceAll(' & ', '、') +
    (hand && hand !== 'undefined' ? `以${pokerTerm(hand)}` : '') +
    (names.includes(' & ') ? '平分底池 ' : '赢得 ') +
    amount
  )
}

/** Action amounts are already expressed as call costs or street totals in the history. */
export function actionText(event: HandActionEvent, money: (n: number) => string): string {
  switch (event.type) {
    case 'fold':
    case 'check':
    case 'draw':
      return pokerTerm(event.type)
    case 'raise':
      return `加注至 ${money(event.amount ?? 0)}`
    default:
      return `${pokerTerm(event.type)} ${money(event.amount ?? 0)}`
  }
}

/** One line of commentary for the current beat. */
export function narrate(ev: HandEvent | undefined, money: (n: number) => string): string {
  if (!ev) return '逐步回看这手牌。'
  if (ev.kind === 'board') return pokerTerm(ev.label)
  return `${ev.playerName}${actionText(ev, money)}`
}

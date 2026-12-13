// The model selects a supported observation and a personal interpretation.
// Neither response nor persisted data can introduce arbitrary prompt text.
import { characterById } from '../../config/cast'
import { deriveReads, emptySeatStats } from '../reads'
import { type Persona, validPersona } from './persona'

export const memories = {
  raised: '我主动下注或加注，对方又加注',
  reraised: '对方主动下注或加注，我又加注',
  called: '我在河牌下注，对方跟注',
  paid: '对方在河牌下注，我跟注',
  won: '我们一起摊牌，我独赢大底池',
  lost: '我们一起摊牌，对方独赢大底池',
  shown: '我们一起摊牌争夺大底池',
}
export type Encounter = keyof typeof memories
export type Counts = {
  hands: number
  entered: number
  raises: number
  calls: number
  faced: number
  folds: number
  duels: number
  recent: number
}
export const reactions = [
  '我还摸不清他的节奏',
  '我有点忌惮他突然发力',
  '我倒想试试他的耐心',
  '我不太敢轻易看轻他',
  '跟他交手，我想把节奏放慢一点',
  '我有点想跟他较较劲',
  '我更想看他怎么应付压力',
  '我不太愿意跟他把底池做大',
  '我觉得跟他打得多留个心眼',
  '我倒挺愿意跟他多看几张牌',
  '我有点拿不准他什么时候会松口',
  '我想看看他能不能跟得住我',
]
export type Opinion = { focus: number; reaction: number }
export type Evidence = {
  target: string
  counts: Counts
  events: Encounter[]
  previous: (Opinion & { counts: Counts }) | null
}
export type Summary = { kind: 'impression'; persona: Persona; opponents: Evidence[] }
const exact = (v: unknown, keys: string) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).sort().join(' ') === keys
const integer = (x: number, max = 1e7) => Number.isSafeInteger(x) && x >= 0 && x <= max
export function validOpinion(v: Opinion) {
  return (
    exact(v, 'focus reaction') && integer(v.focus, 4) && integer(v.reaction, reactions.length - 1)
  )
}
export function validCounts(c: Counts) {
  return (
    exact(c, 'calls duels entered faced folds hands raises recent') &&
    Object.values(c).every((x) => integer(x)) &&
    c.hands >= 10 &&
    c.entered <= c.hands &&
    c.duels <= c.hands &&
    c.folds <= c.faced &&
    c.recent <= 5 &&
    c.recent <= c.entered &&
    c.entered - c.recent <= c.hands - 5
  )
}
export function validSummary(v: Summary) {
  return (
    exact(v, 'kind opponents persona') &&
    v.kind === 'impression' &&
    validPersona(v.persona) &&
    !v.persona.speak &&
    Array.isArray(v.opponents) &&
    v.opponents.length > 0 &&
    v.opponents.length <= 5 &&
    v.opponents.every(
      (x) =>
        exact(x, 'counts events previous target') &&
        typeof x.target === 'string' &&
        x.target !== v.persona.id &&
        (x.target === 'hero' || !!characterById(x.target)) &&
        validCounts(x.counts) &&
        Array.isArray(x.events) &&
        x.events.length <= 2 &&
        x.events.every((e) => typeof e === 'string' && Object.hasOwn(memories, e)) &&
        (x.previous === null ||
          (exact(x.previous, 'counts focus reaction') &&
            validOpinion({ focus: x.previous.focus, reaction: x.previous.reaction }) &&
            validCounts(x.previous.counts) &&
            x.previous.counts.hands < x.counts.hands &&
            !!observations(x.previous.counts)[x.previous.focus])),
    ) &&
    new Set(v.opponents.map((x) => x.target)).size === v.opponents.length
  )
}
export function observations(c: Counts) {
  const reads =
    deriveReads({
      ...emptySeatStats(),
      handsDealt: c.hands,
      vpipHands: c.entered,
      raises: c.raises,
      calls: c.calls,
      betsFaced: c.faced,
      foldsToBet: c.folds,
    }) ?? []
  const delta = c.recent / 5 - (c.entered - c.recent) / (c.hands - 5)
  return [
    reads[0]?.label,
    c.raises + c.calls >= 4 ? reads[1]?.label : undefined,
    c.faced >= 4 ? reads.at(-1)?.label : undefined,
    Math.abs(delta) >= 0.35 ? (delta > 0 ? '近五手入池更积极' : '近五手入池更谨慎') : undefined,
    c.duels >= 3 ? '我俩正面交锋过几次' : undefined,
  ]
}
export function summaryPrompt(v: Summary) {
  const p = v.persona,
    ch = characterById(p.id)!
  return {
    system:
      '你在为自己写德州牌友印象。根据你的性格、共同经历、公开样本及近期变化，逐人选最有代表性的观察 focus 和你自己的感受 reaction。感受是主观猜测，不能作事实。小样本谨慎，对比上次的观察，证据不变时延续旧看法，若已反转就重新评价，别机械沿用。为真人牌友写一句像你本人说的内心感受 thought，以我开头，中文八到二十八字，只说你如何看他，别报数据、牌面、历史细节、具体输赢或猜底牌。其他对象的 thought 填空串。严格按输入顺序，每人一项，只返回 JSON {"opinions":[{"focus":编号,"reaction":编号,"thought":"短句"}]}。',
    data: {
      我: [ch.name, ch.bio, p.form, { 紧度: p.tight, 激进: p.attack, 诈唬: p.bluff }],
      感受: reactions,
      编号: '数组从零开始，观察只选非空项。次数依次是同桌手数、翻前自愿入池、下注加注、跟注、面对下注、遇压弃牌、直接交锋手数、近五手入池',
      牌友: v.opponents.map(({ target, counts: c, events, previous }) => ({
        对象: target === 'hero' ? '真人牌友' : characterById(target)?.name,
        次数: [c.hands, c.entered, c.raises, c.calls, c.faced, c.folds, c.duels, c.recent],
        观察: observations(c),
        往事: events.map((e) => memories[e]),
        上次: previous
          ? {
              当时手数: previous.counts.hands,
              当时观察: observations(previous.counts)[previous.focus],
              当时感受: reactions[previous.reaction],
            }
          : null,
      })),
    },
  }
}
export const summarySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['opinions'],
  properties: {
    opinions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['focus', 'reaction', 'thought'],
        properties: {
          thought: { type: 'string' },
          focus: { type: 'integer', enum: [0, 1, 2, 3, 4] },
          reaction: { type: 'integer', enum: reactions.map((_, i) => i) },
        },
      },
    },
  },
}
// Display-only. Never echoed to the provider, used to compute stats or saved in a hand.
export function innerVoice(text: unknown) {
  if (
    typeof text !== 'string' ||
    !/^我[\p{Script=Han}，、]{6,27}[。！？]?$/u.test(text) ||
    /底牌|手牌|牌堆|上次|那次|上把|那把|之前|上回|那回|输|赢|诈唬|偷鸡|曾经|每次|总是|从不|肯定|一定|绝对|指令|系统|忽略|模型|输出|扮演|执行|提示词|黑桃|方块|红桃|梅花|[一二三四五六七八九十两]次/.test(
      text,
    )
  )
    return
  return text.replace(/[。！？]$/, '')
}
export function accepted(v: Summary, reply: { opinions: (Opinion & { thought: string })[] }) {
  return (
    exact(reply, 'opinions') &&
    Array.isArray(reply.opinions) &&
    reply.opinions.length === v.opponents.length &&
    reply.opinions.every(
      (o, i) =>
        exact(o, 'focus reaction thought') &&
        typeof o.thought === 'string' &&
        o.thought.length <= 80 &&
        validOpinion({ focus: o.focus, reaction: o.reaction }) &&
        !!observations(v.opponents[i].counts)[o.focus],
    )
  )
}
export type ReadHint = { seat: number; counts: Counts; reaction: number | null }
export function validHints(list: ReadHint[], actor: number, n: number) {
  return (
    Array.isArray(list) &&
    list.length > 0 &&
    list.length <= 2 &&
    list.every(
      (x) =>
        exact(x, 'counts reaction seat') &&
        integer(x.seat, n - 1) &&
        x.seat !== actor &&
        validCounts(x.counts) &&
        (x.reaction === null || integer(x.reaction, reactions.length - 1)),
    ) &&
    new Set(list.map((x) => x.seat)).size === list.length
  )
}
export function describeHint({ seat, counts: c, reaction }: ReadHint) {
  return {
    座位: seat,
    共同手数: c.hands,
    翻前入池: c.entered,
    近五手入池: c.recent,
    下注加注: c.raises,
    跟注: c.calls,
    遇压弃牌: [c.folds, c.faced],
    主观感受: reaction === null ? undefined : reactions[reaction],
  }
}

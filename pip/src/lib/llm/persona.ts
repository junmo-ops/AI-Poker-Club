import { characterById, type Form } from '../../config/cast'
import type { AiProfile, Habit } from '../poker/ai/policy'
import type { DecisionView } from './bridge'

// Only a cast key, bounded numbers and flags cross the trust boundary. Never
// accept a prompt, nickname, bio or line of prose supplied by a browser.
export type Persona = {
  id: string
  form: Form
  tight: number
  attack: number
  bluff: number
  speak: boolean
}
export function personaFor(
  seat: { characterId?: string; ai?: AiProfile; form?: Form } | undefined,
  speak: boolean,
): Persona | undefined {
  if (!seat?.characterId || !seat.ai || !characterById(seat.characterId)) return
  return {
    id: seat.characterId,
    form: seat.form ?? 'usual',
    tight: Math.round(seat.ai.tightness * 100),
    attack: Math.round(seat.ai.aggression * 100),
    bluff: Math.round(seat.ai.bluff * 100),
    speak,
  }
}
export function validPersona(p: Persona) {
  return (
    !!p &&
    typeof p === 'object' &&
    Object.keys(p).sort().join(' ') === 'attack bluff form id speak tight' &&
    typeof p.id === 'string' &&
    !!characterById(p.id) &&
    ['quiet', 'usual', 'loud'].includes(p.form) &&
    [p.tight, p.attack, p.bluff].every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
    typeof p.speak === 'boolean'
  )
}
const habits: Record<Habit, string> = {
  barreler: '喜欢连续施压',
  caller: '爱跟到底',
  trapper: '爱慢打设局',
  positional: '看重位置',
  shifter: '常变换节奏',
  threeBettor: '常再加注',
  smallBall: '偏爱小底池',
  overbettor: '常超池下注',
  checkRaiser: '偏好过牌加注',
}
export function rolePrompt(p: Persona) {
  const ch = characterById(p.id)!
  const tight = ch.delta?.tightness ?? 0
  const attack = ch.delta?.aggression ?? 0
  const style = [
    tight >= 0.1 || p.tight >= 50
      ? '入池谨慎，边缘牌面对加注倾向弃牌'
      : tight <= -0.1 || p.tight <= 10
        ? '爱看翻牌，边缘牌也愿意跟注'
        : '按位置挑牌',
    attack >= 0.1 || p.attack >= 55
      ? '主动施压，能跟也考虑加注'
      : p.attack <= 25
        ? '偏好过牌跟注，少主动做大底池'
        : '攻守均衡',
    p.bluff >= 12 ? '敢用弱牌诈唬' : '少诈唬',
    ch.habit && habits[ch.habit],
  ].filter(Boolean)
  return `你扮演${ch.name}：${ch.bio}今晚${{ quiet: '收敛', usual: '如常', loud: '张扬' }[p.form]}。紧度${p.tight}、激进${p.attack}、诈唬${p.bluff}（满分100）。${style.join('，')}。结合牌局按此风格取舍，不能超出菜单。`
}

type PublicSpot = Pick<DecisionView, 'street' | 'history' | 'pot' | 'bigBlind' | 'callCost'>
export function moment(v: PublicSpot) {
  const street = v.history.filter((a) => a.street === v.street)
  if (v.callCost > 0 && street.some((a) => a.type === 'raise' || a.type === 'bet'))
    return 'pressure'
  if (street.filter((a) => a.type === 'call').length >= 2) return 'crowd'
  if (v.street !== 'preflop' && v.pot >= 6 * v.bigBlind) return 'pot'
  return null
}
export type TalkMemory = { last: number; recent: string[]; offered: number }
export const freshTalk = (): TalkMemory => ({ last: -2, recent: [], offered: 0 })
export function maySpeak(v: PublicSpot, hand: number, m: TalkMemory, gap = 2) {
  return hand - m.last >= gap && hand !== m.offered && !!moment(v)
}

// A closed, composable Chinese vocabulary. Never render arbitrary model prose,
// even if a hidden card happens to be written as a homophone or a suit emoji.
const openings = {
  pressure: ['这么凶', '来真的啊', '好大的气势'],
  crowd: ['真热闹', '都来了啊', '这么多人'],
  pot: ['这锅不小', '有点意思', '热闹起来了'],
}
const endings = {
  fold: ['我先撤了', '你们玩', '我歇会儿'],
  call: ['算我一个', '我跟', '奉陪'],
  check: ['你先请', '我过', '先等等'],
  bet: ['我来开个头', '我先来', '试试水'],
  raise: ['再添点', '我再加点', '再热闹点'],
}
function language(p: Persona, v: PublicSpot) {
  const event = moment(v)
  if (!event || !p.speak) return
  const ch = characterById(p.id)!
  const voice =
    p.form === 'quiet' || (ch.delta?.tightness ?? 0) > 0
      ? '嗯'
      : p.bluff >= 10
        ? '信不信由你'
        : (ch.delta?.aggression ?? 0) > 0
          ? '来吧'
          : '嘿'
  return [...openings[event], voice]
}
function verb(choice: string) {
  return choice.replace(/To\d+$/, '') as keyof typeof endings
}
export function speechPrompt(p: Persona, v: DecisionView) {
  const starts = language(p, v)
  if (!starts) return ''
  const allowed = [...new Set(v.options.map(verb))].map((k) => `${k}=${endings[k].join('/')}`)
  return `此刻可附带say，没话说填空串。只回应公开动作，严禁透露任何牌或分析。按你的口吻选中文短句：可用开头「${starts.join('/')}」加逗号，再选对应动作的结尾「${allowed.join('；')}」。不要照读选项列表。`
}
export function safeSay(
  p: Persona | undefined,
  v: PublicSpot,
  choice: string,
  raw: unknown,
): string | undefined {
  if (!p || typeof raw !== 'string' || !raw || raw.length > 14) return
  const starts = language(p, v)
  if (!starts) return
  const text = raw.replace(/[。！!?？]$/u, '')
  const parts = text.split(/[，,]/u)
  if (parts.length > 2 || (parts.length === 2 && !starts.includes(parts[0]))) return
  const end = parts.at(-1)!
  if (!endings[verb(choice)]?.includes(end)) return
  return parts.join('，')
}

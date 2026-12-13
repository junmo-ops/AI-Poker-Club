import { characterById, type Form } from '../../config/cast'
import type { AiProfile, Habit } from '../poker/ai/policy'

// Only a cast key, bounded numbers and flags cross the trust boundary. Never
// accept a prompt, nickname, bio or line of prose supplied by a browser.
export type Persona = {
  social?: true
  id: string
  form: Form
  tight: number
  attack: number
  bluff: number
  speak: boolean
}
export function personaFor(
  seat: { social?: boolean; characterId?: string; ai?: AiProfile; form?: Form } | undefined,
  speak: boolean,
): Persona | undefined {
  if (!seat?.characterId || !seat.ai || !characterById(seat.characterId)) return
  return {
    id: seat.characterId,
    ...(seat.social ? { social: true as const } : {}),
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
    Object.keys(p).sort().join(' ') ===
      (p.social === true
        ? 'attack bluff form id social speak tight'
        : 'attack bluff form id speak tight') &&
    (!p.social || !!characterById(p.id)?.leisure) &&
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
export function rolePrompt(p: Persona, flexible = false) {
  const ch = characterById(p.id)!
  if (p.social && ch.leisure) {
    const { level, motive } = ch.leisure
    const experience = {
      new: '初学者，只懂基本规则。凭第一眼的喜好玩，花色相同、相邻、小对子或一张大牌就可能觉得有戏。小额跟着看翻牌本身有乐趣，不熟悉起手牌表和精确胜率。',
      casual:
        '周末休闲牌友。小钱换看三张牌也值得，尤其有人陪玩，愿意平跟看个究竟；喜欢的牌有个人理由，并不只玩标准强牌。大注会心疼筹码。',
      regular: '普通常客，懂位置和下注代价，也会凭兴趣参与便宜的多人底池，偶尔试探。',
      expert: '经验丰富，权衡位置、范围、赔率和对手倾向，追求长期筹码收益。',
    }[level]
    return `你是${ch.name}，${ch.bio}${experience}今天主要是${motivation[motive]}。今晚${{ quiet: '收敛', usual: '如常', loud: '张扬' }[p.form]}，${p.tight >= 42 ? '挑牌' : p.tight <= 28 ? '爱入池' : '看情况选牌'}，${p.attack >= 55 ? '爱主动施压' : p.attack <= 35 ? '倾向跟着玩' : '攻守兼有'}，${p.bluff >= 12 ? '敢诈唬' : '诈唬挑时机'}。${ch.habit ? `${habits[ch.habit]}。` : ''}按眼前代价和局面独立判断，别为了热闹硬跟，也别故意送筹码。`
  }
  const tight = ch.delta?.tightness ?? 0
  const attack = ch.delta?.aggression ?? 0
  if (flexible) {
    const style = [
      tight >= 0.1 || p.tight >= 50
        ? '起手牌挑得严，边缘牌更在意跟注成本'
        : tight <= -0.1 || p.tight <= 10
          ? '喜欢看翻牌，有潜力的边缘牌也愿意付点代价'
          : '看重位置',
      attack >= 0.1 || p.attack >= 55
        ? '喜欢用听牌持续施压，也会根据反击收手'
        : p.attack <= 25
          ? '听牌时喜欢便宜看牌，成牌后愿意争取价值'
          : '攻守均衡',
      p.bluff >= 12 ? '敢用没摊牌价值的牌争底池' : '诈唬更挑时机',
      ch.habit && habits[ch.habit],
    ].filter(Boolean)
    return `你扮演${ch.name}，今晚${{ quiet: '收敛', usual: '如常', loud: '张扬' }[p.form]}。风格倾向（非概率）：紧度${p.tight}、激进${p.attack}、诈唬${p.bluff}。${style.join('，')}。按位置、牌面变化和对手反应灵活取舍，估算不含弃牌收益。只从菜单选择。`
  }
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

export type TalkMemory = { last: number; recent: string[]; offered: number }
export const freshTalk = (): TalkMemory => ({ last: -2, recent: [], offered: 0 })

export const motivation = {
  fun: '玩得开心，享受翻牌的惊喜',
  company: '和大家一起玩，享受多人参与',
  curious: '满足好奇，想看牌局怎么发展',
  compete: '和同桌较量，争取赢下筹码',
}

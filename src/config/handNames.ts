// Poker's folk names for starting hands — Snowmen, Big Slick, The Hammer.
// A curated set of genuinely established nicknames (no invented ones), shown
// as a whisper when you're dealt a named hand. Teaches the culture ambiently.

import { RANKS, type Card } from '@/lib/poker/cards'

// Keys: rank pair high-first (`AA`), optionally suffixed `s`/`o` when the
// nickname belongs to only one variant (The Hammer is 7-2 *offsuit*). Bare
// keys apply to suited and offsuit alike. Non-pair keys are high rank first to
// match `holeKey` — otherwise they never resolve.
export const NICKNAMES: Record<string, string> = {
  AA: '口袋火箭',
  KK: '牛仔',
  QQ: '姐妹花',
  JJ: '鱼钩',
  TT: '硬币',
  '99': '格雷茨基',
  '88': '雪人',
  '77': '曲棍球杆',
  '66': '66 号公路',
  '55': '魔术师',
  '44': '帆船',
  '33': '螃蟹',
  '22': '小鸭',
  AK: '大滑头',
  AQ: '安东尼与艳后',
  AJ: '阿贾克斯',
  A8: '死人之手',
  KQ: '婚姻',
  KJ: '科杰克',
  KT: '凯蒂',
  K9: '猎犬',
  QJ: '独行侠',
  QT: '棉签',
  Q7: '电脑牌',
  J5: '摩城',
  J4: '爆胎',
  T2: '布伦森',
  T4: '收到',
  '95': '多莉·帕顿',
  '98': '奥兹莫比尔',
  '96': '大舔勺',
  '72o': '铁锤',
  '75': '亨氏',
  '93': '杰克·本尼',
  '54': '钱庄',
  '32': '乔丹',
}

/** Canonical starting-hand key: high rank first, `s`/`o` for non-pairs. */
export function holeKey(cards: readonly Card[]): string | null {
  if (cards.length !== 2) return null
  const [a, b] = [...cards].sort((x, y) => RANKS.indexOf(y.rank) - RANKS.indexOf(x.rank))
  if (a.rank === b.rank) return `${a.rank}${b.rank}`
  return `${a.rank}${b.rank}${a.suit === b.suit ? 's' : 'o'}`
}

/**
 * The canonical `NICKNAMES` key these hole cards resolve to, or null. Prefers
 * the exact key (`72o`) and falls back to the bare rank pair (`72`), so a
 * suited-only nickname never leaks onto the offsuit hand and vice versa.
 */
export function nicknameKeyFor(cards: readonly Card[]): string | null {
  const key = holeKey(cards)
  if (!key) return null
  if (NICKNAMES[key]) return key
  const bare = key.slice(0, 2)
  return NICKNAMES[bare] ? bare : null
}

/** The folk name for these hole cards, or null — most hands have none. */
export function nicknameFor(cards: readonly Card[]): string | null {
  const key = nicknameKeyFor(cards)
  return key ? NICKNAMES[key] : null
}

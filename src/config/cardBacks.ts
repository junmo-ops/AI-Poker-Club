// Card backs — a curated set of designs rather than free-form colour × pattern.
// Each is a deliberate pairing of a muted tone and a fine pattern, so every
// choice looks considered (iOS-grade restraint). The profile persists a design
// id; components look the design up with `cardBackById`.

export type CardPattern =
  | 'solid'
  | 'pinstripe'
  | 'crosshatch'
  | 'waves'
  | 'rings'
  | 'pips'
  | 'checker'
  | 'diamonds'
  | 'dots'

export interface CardBackDesign {
  id: string
  name: string
  color: string
  pattern: CardPattern
  /** Pattern + keyline ink. Light backs need dark ink. Defaults to 'light'. */
  ink?: 'light' | 'dark'
  foil?: boolean
}
export const ALL_CARD_BACKS: readonly CardBackDesign[] = [
  { id: 'back-lockin', name: '打烊后', color: '#B5835A', pattern: 'crosshatch', foil: true },
  { id: 'back-backroom', name: '密室', color: '#3F8F7A', pattern: 'diamonds', foil: true },
  { id: 'back-rematch', name: '睡前一杯', color: '#7A6FD1', pattern: 'rings', foil: true },
  { id: 'back-lastorders', name: '最后一轮', color: '#D4614A', pattern: 'waves', foil: true },
  { id: 'back-oyster', name: '珍珠白', color: '#C9CFD4', pattern: 'dots', ink: 'dark', foil: true },
  { id: 'back-cask', name: '酒桶', color: '#6A4A2F', pattern: 'pinstripe', foil: true },
  { id: 'back-eclipse', name: '日蚀', color: '#1B1D2B', pattern: 'rings', foil: true },
  // Keep the legacy colour for nearestCardBack migrations. CardBack renders the club navy.
  { id: 'pip', name: '俱乐部经典', color: '#7E89D0', pattern: 'solid' },
  { id: 'ivy', name: '常春藤', color: '#5F8A72', pattern: 'pinstripe' },
  { id: 'burgundy', name: '酒红', color: '#82505A', pattern: 'diamonds' },
  { id: 'sand', name: '沙色', color: '#C7B292', pattern: 'checker', ink: 'dark' },
  { id: 'cream', name: '奶油', color: '#E7DFCE', pattern: 'pips', ink: 'dark' },
  { id: 'back-garage', name: '好友车库', color: '#7C8CF0', pattern: 'checker' },
  { id: 'back-pub', name: '小酒馆', color: '#5AA9E6', pattern: 'rings' },
  { id: 'back-poolhall', name: '台球厅', color: '#4FB477', pattern: 'dots' },
  { id: 'back-cardroom', name: '棋牌室', color: '#E0A458', pattern: 'pips' },
  { id: 'back-casino', name: '市中心娱乐场', color: '#D9534F', pattern: 'diamonds' },
  { id: 'back-riverboat', name: '河上游轮', color: '#17A2B8', pattern: 'waves' },
  { id: 'back-penthouse', name: '顶层公寓', color: '#C049D4', pattern: 'pinstripe' },
  { id: 'back-montecarlo', name: '蒙特卡洛', color: '#E8B923', pattern: 'crosshatch' },
  { id: 'back-vegas', name: '拉斯维加斯锦标赛', color: '#FF7A45', pattern: 'rings' },
  { id: 'back-mainevent', name: '主赛事', color: '#F0574E', pattern: 'pips' },
  { id: 'back-kindling', name: '火种', color: '#B4512C', pattern: 'diamonds' },
  { id: 'back-phoenix', name: '凤凰', color: '#C2452D', pattern: 'rings' },
  { id: 'ocean', name: '海蓝', color: '#57779B', pattern: 'waves' },
  { id: 'rose', name: '玫瑰粉', color: '#C27B93', pattern: 'dots' },
  { id: 'slate', name: '石板灰', color: '#5C6672', pattern: 'crosshatch' },
  { id: 'lilac', name: '丁香紫', color: '#B9B2C8', pattern: 'rings', ink: 'dark' },
  { id: 'midnight', name: '午夜蓝', color: '#232936', pattern: 'pinstripe' },
  { id: 'back-penny', name: '铜币', color: '#8A5A44', pattern: 'dots' },
  { id: 'back-terracotta', name: '赤陶', color: '#B5654A', pattern: 'checker' },
  { id: 'back-lagoon', name: '潟湖', color: '#2F7F86', pattern: 'rings' },
  { id: 'back-plum', name: '梅紫', color: '#6A3F6B', pattern: 'diamonds' },
  { id: 'back-powder', name: '粉蓝', color: '#9FB6CD', pattern: 'waves', ink: 'dark' },
  { id: 'back-mustard', name: '芥末黄', color: '#C99A2E', pattern: 'crosshatch', ink: 'dark' },
  { id: 'back-noir', name: '墨黑', color: '#17171C', pattern: 'solid' },
  { id: 'back-frost', name: '霜白', color: '#D7E3EA', pattern: 'pips', ink: 'dark' },
  { id: 'back-indigo', name: '靛蓝', color: '#2E3A6B', pattern: 'waves' },
  { id: 'back-coral', name: '珊瑚', color: '#E0705F', pattern: 'dots' },
  { id: 'back-racing', name: '赛车绿', color: '#3F6B52', pattern: 'pinstripe' },
  { id: 'back-goldleaf', name: '金箔', color: '#9A7B2D', pattern: 'diamonds' },
  { id: 'back-millionaire', name: '百万富翁', color: '#CDAA3D', pattern: 'pips' },
]
export const CARD_BACKS = ['pip', 'ivy', 'burgundy', 'sand', 'cream'].map(
  (id) => ALL_CARD_BACKS.find((b) => b.id === id)!,
)
export const DEFAULT_CARD_BACK = CARD_BACKS[0]
export function cardBackById(id: string) {
  return ALL_CARD_BACKS.find((b) => b.id === id) ?? DEFAULT_CARD_BACK
}
export function nearestCardBack(color: string | undefined): CardBackDesign {
  if (!color || !/^#[0-9a-fA-F]{6}$/.test(color)) return DEFAULT_CARD_BACK
  const rgb = (hex: string): [number, number, number] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
  const [r, g, b] = rgb(color)
  let best = DEFAULT_CARD_BACK
  let bestDist = Infinity
  for (const design of CARD_BACKS) {
    const [dr, dg, db] = rgb(design.color)
    const dist = (r - dr) ** 2 + (g - dg) ** 2 + (b - db) ** 2
    if (dist < bestDist) {
      bestDist = dist
      best = design
    }
  }
  return best
}

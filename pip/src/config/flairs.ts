// Flairs — the small mark after your name (Will, 2026-12-06: "flairs like
// chess.com have"). One at a time, or none. It shows wherever your name does:
// the sidebar, your profile, your friends' lists, your seat.
//
// Three ways to have one, the same three as every other cosmetic
// (config/cosmetics.ts):
//
// - **Free.** The emoji. Everybody has all of them from the start.
// - **Bought with chips** at Pearl's counter. These are drawn for Pip
//   (components/Flair.tsx), not emoji, so a bought one never looks like a free
//   one.
// - **Earned** by a streak, or **with the membership**.
//
// Style and story, never edge (docs/shop.md): a flair is a picture.

import type { Cosmetic } from './cosmetics'

export interface Flair extends Cosmetic {
  /** A free flair: the emoji itself. Absent for one drawn in components/Flair.tsx. */
  emoji?: string
}

export const FLAIRS: readonly Flair[] = [
  // --- free ---
  { id: 'flair-joker', name: '小丑', blurb: '理论上是万能牌。', price: 0, emoji: '🃏' },
  { id: 'flair-dice', name: '骰子', blurb: '游戏不对，态度对了。', price: 0, emoji: '🎲' },
  { id: 'flair-clover', name: '四叶草', blurb: '靠的可不全是运气。', price: 0, emoji: '🍀' },
  { id: 'flair-shark', name: '鲨鱼', blurb: '展现实力。', price: 0, emoji: '🦈' },
  { id: 'flair-fish', name: '小鱼', blurb: '至少很诚实。', price: 0, emoji: '🐟' },
  { id: 'flair-rock', name: '磐石', blurb: '常常弃牌，引以为傲。', price: 0, emoji: '🪨' },
  { id: 'flair-coffee', name: '咖啡', blurb: '再打一圈。', price: 0, emoji: '☕' },
  { id: 'flair-moon', name: '月亮', blurb: '夜猫子。', price: 0, emoji: '🌙' },
  // --- bought with chips, cheapest first ---
  { id: 'flair-spade', name: '黑桃', blurb: '黄铜制成的黑桃。', price: 500 },
  { id: 'flair-cherries', name: '樱桃', blurb: '正好一对。', price: 1_000 },
  { id: 'flair-bolt', name: '闪电', blurb: '出手飞快。', price: 2_000 },
  { id: 'flair-horseshoe', name: '马蹄铁', blurb: '开口朝上，接住好运。', price: 3_500 },
  { id: 'flair-bullseye', name: '靶心', blurb: '偶尔也能听中。', price: 5_000 },
  { id: 'flair-chips', name: '筹码堆', blurb: '三枚筹码，整整齐齐。', price: 8_000 },
  { id: 'flair-rocket', name: '火箭', blurb: '口袋火箭。', price: 12_000 },
  { id: 'flair-star', name: '星星', blurb: '五个角都属于你。', price: 20_000 },
  { id: 'flair-gem', name: '宝石', blurb: '精心打磨而成。', price: 40_000 },
  {
    id: 'flair-trophy',
    name: '奖杯',
    blurb: '就摆在壁炉上吧。',
    price: 75_000,
  },
  { id: 'flair-crown', name: '皇冠', blurb: '沉甸甸的，值了。', price: 150_000 },
  // --- earned by a streak ---
  {
    id: 'flair-ember',
    name: '余烬',
    blurb: '连续 45 天，火光未熄。',
    price: 0,
    streakDay: 45,
  },
  {
    id: 'flair-comet',
    name: '彗星',
    blurb: '220 天，周而复始。',
    price: 0,
    streakDay: 220,
  },
  // --- the membership ---
  {
    id: 'flair-pip',
    name: '点数',
    blurb: 'Pip 标志，会员专享。',
    price: 0,
    membersOnly: true,
  },
  {
    id: 'flair-laurel',
    name: '月桂',
    blurb: '轻轻戴上胜利的花环。',
    price: 100_000,
    membersOnly: true,
  },
]

/** The flair a player is wearing, or undefined for none, or one Pip no longer has. */
export function flairById(id: string | null | undefined): Flair | undefined {
  return id ? FLAIRS.find((f) => f.id === id) : undefined
}

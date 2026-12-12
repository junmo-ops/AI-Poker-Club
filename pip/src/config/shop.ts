// The Chip Shop — where the Roll buys style, and only ever style. The rule
// that governs everything here (docs/shop.md): the shop sells STYLE AND STORY,
// NEVER EDGE. No odds, no information, no insurance, no re-buys — and award
// chips are never for sale. Spending trades progression for taste; that trade
// is the point.

import type { AwardDef } from '@/lib/awards'
import { AVATAR_RINGS, DEALER_BUTTONS, SOUND_PACKS, type Cosmetic } from './cosmetics'
import {
  MEMBER_BACKS,
  MEMBER_SHOP_BACKS,
  SHOP_BACKS,
  STREAK_BACKS,
  type CardBackDesign,
} from './cardBacks'
import { BACKDROPS, backdropOwnedId } from './backdrops'
import { FLAIRS } from './flairs'
import { membershipFor } from './membership'
import { KITCHEN_TABLE, SIDE_TABLES, VENUES } from './venues'

export type ShopItemKind =
  | 'back'
  | 'face'
  | 'finish'
  | 'souvenir'
  | 'ring'
  | 'button'
  | 'sound'
  | 'backdrop'
  | 'flair'

export interface ShopItem {
  id: string
  kind: ShopItemKind
  name: string
  /** One dry line under the name. */
  blurb: string
  /**
   * Chips. **Zero is a real price here**, and it was not before: the shelves
   * now carry free stock — the Hairline ring, the Hush pack, the Big Index
   * deck, the Baize finish — so that the new categories are not four more
   * things a free player can only look at. A zero-priced row shows "Use", never
   * a disabled Buy.
   */
  price: number
  /** Winning this venue unlocks the right to buy (souvenirs, hybrid backs). */
  requiresVenueWin?: string
  /**
   * The member shelf. With a `price`, the membership opens the right to buy and
   * chips still buy it; without one, it simply comes with the membership. See
   * the table on `Cosmetic` in config/cosmetics.ts — that is the whole economy.
   */
  membersOnly?: boolean
  /** Earned on this day of a streak by the daily reward, never bought (lib/dailyReward). */
  streakDay?: number
  /** Display accent (finishes, souvenirs). */
  swatch?: string
  /** Souvenirs render as chips (AwardChip) — the motif stamped in the centre. */
  glyph?: string
}

// --- deck faces ----------------------------------------------------------------

export const DECK_FACES: readonly ShopItem[] = [
  {
    // **Free, and it has to be.** A bigger rank is the change somebody makes
    // because they cannot comfortably read the small one, and a readability
    // option behind a price is a toll on the players least able to skip it.
    // The same argument the Hush sound pack makes (config/cosmetics.ts), and
    // the reason neither of them is ever given a price "later".
    id: 'face-bigindex',
    kind: 'face',
    name: '大字牌',
    blurb: '角标更大，永久免费。',
    price: 0,
  },
  {
    id: 'face-contrast',
    kind: 'face',
    name: '高对比度牌',
    blurb: '黑白分明，一眼看清。',
    price: 3_000,
  },
  {
    id: 'face-fourcolor',
    kind: 'face',
    name: '四色牌',
    blurb: '方块蓝色，梅花绿色，不再看错。',
    price: 5_000,
  },
  {
    id: 'face-minimal',
    kind: 'face',
    name: '极简牌',
    blurb: '轻盈字体，小巧花色，会员专享。',
    price: 0,
    membersOnly: true,
  },
] as const

// --- table finishes --------------------------------------------------------------

export interface TableFinish extends ShopItem {
  swatch: string
}

export const TABLE_FINISHES: readonly TableFinish[] = [
  {
    // The one everybody pictures when you say "card table", given away so that
    // the plain felt is a choice rather than the only thing a free player has.
    id: 'finish-baize',
    kind: 'finish',
    name: '绿呢',
    blurb: '经典绿呢，免费使用。',
    price: 0,
    swatch: '#2F6B4F',
  },
  {
    id: 'finish-clay',
    kind: 'finish',
    name: '陶土',
    blurb: '温暖朴素，换个心情。',
    price: 1_000,
    swatch: '#8A5A46',
  },
  {
    id: 'finish-slate',
    kind: 'finish',
    name: '石板灰',
    blurb: '冷灰色，干练利落。',
    price: 2_500,
    swatch: '#5C6672',
  },
  {
    id: 'finish-lagoon',
    kind: 'finish',
    name: '潟湖',
    blurb: '从侧面看深水。',
    price: 4_000,
    swatch: '#2E6F74',
  },
  {
    id: 'finish-plum',
    kind: 'finish',
    name: '梅紫',
    blurb: '深色更有韵味。',
    price: 5_000,
    swatch: '#5A3C63',
  },
  {
    id: 'finish-walnut',
    kind: 'finish',
    name: '胡桃木',
    blurb: '像书房一样温暖。',
    price: 7_500,
    swatch: '#6B4A36',
  },
  {
    id: 'finish-dune',
    kind: 'finish',
    name: '沙丘',
    blurb: '暮色中的沙丘。',
    price: 10_000,
    swatch: '#9A8562',
  },
  {
    id: 'finish-navy',
    kind: 'finish',
    name: '藏青',
    blurb: '一丝不苟，略显严肃。',
    price: 12_000,
    swatch: '#263A5E',
  },
  {
    id: 'finish-midnight',
    kind: 'finish',
    name: '午夜蓝',
    blurb: '通宵也要讲究。',
    price: 15_000,
    swatch: '#232936',
  },
  {
    id: 'finish-rosewood',
    kind: 'finish',
    name: '红木',
    blurb: '岁月打磨出的红色。',
    price: 20_000,
    swatch: '#7A4250',
  },
  {
    id: 'finish-forest',
    kind: 'finish',
    name: '森林',
    blurb: '林间牌室。',
    price: 25_000,
    swatch: '#33584A',
  },
  {
    id: 'finish-oxblood',
    kind: 'finish',
    name: '暗红',
    blurb: '老皮革的颜色。',
    price: 50_000,
    swatch: '#5E3138',
  },
  {
    id: 'finish-embers',
    kind: 'finish',
    name: '炭火',
    blurb: '连续 60 天，牌桌也开始发光。',
    price: 0,
    streakDay: 60,
    swatch: '#7A3322',
  },
  {
    id: 'finish-smoke',
    kind: 'finish',
    name: '烟雾',
    blurb: '灰中透紫，会员专享。',
    price: 0,
    membersOnly: true,
    swatch: '#5A5566',
  },
  {
    id: 'finish-marble',
    kind: 'finish',
    name: '大理石',
    blurb: '冰凉素雅，不太适合打牌。',
    price: 120_000,
    membersOnly: true,
    swatch: '#8E9AA6',
  },
] as const

export function tableFinishById(id: string | null): TableFinish | undefined {
  return TABLE_FINISHES.find((f) => f.id === id)
}

// --- souvenirs --------------------------------------------------------------------
// Win a venue and its souvenir appears in the shop; chips buy it; it sits on
// the shelf in your profile. Earned unlocks the item, bought completes it.
// Every table has one — including the side tables and the Kitchen Table
// (winning the freeroll deserves a memento more than most wins do).

const SOUVENIR_NAMES: Record<string, { name: string; blurb: string; glyph: string }> = {
  garage: { name: '备用钥匙', blurb: '格斯说你该有一把。', glyph: 'KEY' },
  pub: { name: '杯垫', blurb: '有点潮，却很有纪念意义。', glyph: 'ALE' },
  poolhall: {
    name: '白球',
    blurb: '索菲娅从未失手，你倒是有过一次。',
    glyph: '○',
  },
  cardroom: { name: '庄家按钮', blurb: '好位置，随身带。', glyph: 'D' },
  casino: { name: '骰子', blurb: '只掷一次，永久珍藏。', glyph: '⚄' },
  riverboat: { name: '铜铃', blurb: '河牌送来好运时响起。', glyph: '☸' },
  penthouse: { name: '天际线明信片', blurb: '真希望你还在这里。', glyph: '✉' },
  montecarlo: { name: '大理石筹码', blurb: '触手清凉。', glyph: '●' },
  vegas: { name: '招牌灯泡', blurb: '还带着余温。', glyph: '✶' },
  mainevent: { name: '金手链', blurb: '健二还没拿到的那条。', glyph: '◎' },
  redeye: { name: '登机牌', blurb: '靠窗，彻夜未眠。', glyph: '✈' },
  study: { name: '书签', blurb: '第 300 页，耐心点。', glyph: '§' },
  duel: { name: '决斗手套', blurb: '接下挑战，留作纪念。', glyph: '⚔' },
  docks: { name: '货钩', blurb: '俊的备用钩，别多问。', glyph: '⚓' },
  allnighter: {
    name: '空保温杯',
    blurb: '阿斯特丽德想拿回去，没门。',
    glyph: '3AM',
  },
  chopshop: { name: '厨房计时器', blurb: '伊莱恩的，还会响。', glyph: '✂' },
  vault: { name: '破锁', blurb: '塞布尔差点笑了。', glyph: '×2' },
  kitchen: { name: '茶巾', blurb: '雷叔坚持要送你。', glyph: 'TEA' },
}

const venueSouvenir = (venue: { id: string; buyIn: number; accent: string }): ShopItem => ({
  id: `souvenir-${venue.id}`,
  kind: 'souvenir' as const,
  name: SOUVENIR_NAMES[venue.id]?.name ?? venue.id,
  blurb: SOUVENIR_NAMES[venue.id]?.blurb ?? '',
  // Half the buy-in, floored so the freeroll's tea towel still costs something.
  price: Math.max(25, Math.round(venue.buyIn / 2)),
  requiresVenueWin: venue.id,
  swatch: venue.accent,
  glyph: SOUVENIR_NAMES[venue.id]?.glyph ?? '·',
})

export const SOUVENIRS: readonly ShopItem[] = [
  ...[...VENUES, ...SIDE_TABLES, KITCHEN_TABLE].map(venueSouvenir),
  // The one absurdity on the souvenir shelf — no win required, just means.
  {
    id: 'souvenir-goldenpip',
    kind: 'souvenir',
    name: '黄金点数',
    blurb: '纯金打造，纯属好看。',
    price: 5_000_000,
    swatch: '#CDAA3D',
    glyph: '♦',
  },
  // The streak's last milestone: a hundred days, earned, never sold.
  {
    id: 'souvenir-hundred',
    kind: 'souvenir',
    name: '百日纪念',
    blurb: '连续 100 天上桌。',
    price: 0,
    streakDay: 100,
    swatch: '#E2683C',
    glyph: '100',
  },
  {
    id: 'souvenir-year',
    kind: 'souvenir',
    name: '周年纪念',
    blurb: '一年 365 天，一天没落下。',
    price: 0,
    streakDay: 365,
    swatch: '#F0B44C',
    glyph: '365',
  },
]

// --- backgrounds ----------------------------------------------------------------
// Paintings to put behind a profile (config/backdrops). The game's own are
// free and are not shop items; the priced places are, and are held in `owned`
// as `backdrop-<id>` once bought. Streak ones are earned (lib/dailyReward).

export const SHOP_BACKDROPS: readonly ShopItem[] = BACKDROPS.filter(
  (b) => b.price !== undefined || b.streakDay !== undefined,
).map((b) => ({
  id: backdropOwnedId(b.id),
  kind: 'backdrop' as const,
  name: b.name,
  blurb: b.blurb ?? '',
  price: b.price ?? 0,
  streakDay: b.streakDay,
}))

/**
 * Souvenirs wear the award-chip template (docs/awards.md's "one chip, many
 * faces") — bought chips on the same shelf as the earned ones, visually
 * distinct only by their venue accents and motifs.
 */
export function souvenirAward(item: ShopItem): AwardDef {
  const venue = item.requiresVenueWin
    ? [...VENUES, ...SIDE_TABLES, KITCHEN_TABLE].find((v) => v.id === item.requiresVenueWin)
    : undefined
  return {
    id: item.id,
    kind: 'moment',
    name: item.name,
    how: item.streakDay
      ? `连续游玩 ${item.streakDay} 天`
      : venue
        ? `赢下${venue.name}，再到筹码商店购买`
        : '筹码商店有售，无需获胜',
    color: item.swatch ?? '#CDAA3D',
    glyph: item.glyph ?? '·',
  }
}

// --- shop backs (from the card-back set) --------------------------------------------

const BACK_BLURBS: Record<string, string> = {
  // The four that come with the membership. They are not *sold*, but they are
  // listed: every other category shows its included item on the members' shelf
  // reading "With the membership", and four card backs missing from that shelf
  // made the membership look smaller than it is (Will, 2026-09-22).
  'back-lockin': '关门后，谁也不想回家。',
  'back-backroom': '比隔壁安静。',
  'back-rematch': '再来一杯就睡，真的。',
  'back-lastorders': '二十分钟前就打烊了。',
  'back-oyster': '浅灰色，泛着微光。',
  'back-cask': '在暗处珍藏多年。',
  'back-eclipse': '一圈又一圈，价格不菲。',
  ocean: '温柔的深水区。',
  rose: '轻柔触感。',
  slate: '冷灰色，干练利落。',
  lilac: '宁静从容。',
  midnight: '灯光暗些，更能专注。',
  'back-penny': '第一次奢侈消费。',
  'back-terracotta': '刚出炉，还热着。',
  'back-lagoon': '静水微澜。',
  'back-plum': '熟透了。',
  'back-mustard': '就是要醒目。',
  'back-frost': '双手冰凉，头脑清醒。',
  'back-indigo': '漫长而美好的夜晚。',
  'back-coral': '隔着房间也看得见。',
  'back-powder': '像轻轻放下手里的牌。',
  'back-noir': '黑上加黑，无声胜有声。',
  'back-racing': '看着更快，仅此而已。',
  'back-goldleaf': '河牌赢来，岸上镀金。',
  'back-kindling': '连续 14 天，一吹就着。',
  'back-phoenix': '坚持 200 天，和你一样常来。',
  'back-millionaire': '除了值一百万，别无用途。',
}

const backItem = (design: CardBackDesign): ShopItem => ({
  id: design.id,
  kind: 'back',
  name: design.name,
  blurb: BACK_BLURBS[design.id] ?? '',
  price: design.unlock?.price ?? 0,
  requiresVenueWin: design.unlock?.venueWin,
  membersOnly: design.unlock?.membersOnly,
  streakDay: design.unlock?.streakDay,
  swatch: design.color,
})

// --- rings, buttons and packs ------------------------------------------------
//
// The three categories added on 2026-09-21 live in config/cosmetics.ts as their
// own registries and become shop rows here. The registry is the source of truth
// and this is a projection of it: a ring's price is written once, next to the
// ring, and the shop reads it. The alternative — a second list of the same
// items with their own prices — is the failure docs/membership.md already
// names about the price living in four files.

const cosmeticItem =
  (kind: ShopItemKind) =>
  (item: Cosmetic): ShopItem => ({
    id: item.id,
    kind,
    name: item.name,
    blurb: item.blurb,
    price: item.price,
    membersOnly: item.membersOnly,
    streakDay: item.streakDay,
  })

export const SHOP_ITEMS: readonly ShopItem[] = [
  ...SHOP_BACKS.map(backItem),
  // Included first, then the ones with a price: the members' shelf reads
  // "here is what comes with it" before "here is what it lets you buy", which
  // is the order somebody weighing the membership wants them in.
  ...MEMBER_BACKS.map(backItem),
  ...MEMBER_SHOP_BACKS.map(backItem),
  ...STREAK_BACKS.map(backItem),
  ...DECK_FACES,
  ...TABLE_FINISHES,
  ...AVATAR_RINGS.map(cosmeticItem('ring')),
  ...DEALER_BUTTONS.map(cosmeticItem('button')),
  ...SOUND_PACKS.map(cosmeticItem('sound')),
  ...FLAIRS.map(cosmeticItem('flair')),
  ...SOUVENIRS,
  ...SHOP_BACKDROPS,
]

// --- where an item stands ------------------------------------------------------

/**
 * Where one shop item stands for this player, as the one thing the shop says
 * about it. The refusals come in the order `lib/sitDown` refuses in: the
 * membership, then the win, then the money, so the first true thing is the one
 * shown.
 */
export type ShopStatus = 'usable' | 'buy' | 'short' | 'members' | 'win' | 'streak'

export interface ShopContext {
  owned: ReadonlySet<string>
  member: boolean
  wonVenues: ReadonlySet<string>
  roll: number
}

export function shopStatus(item: ShopItem, ctx: ShopContext): ShopStatus {
  // Streak items are earned by the daily reward and nothing else opens them.
  if (item.streakDay !== undefined) return ctx.owned.has(item.id) ? 'usable' : 'streak'
  // Free things are not bought, and a free thing is never in `owned`.
  const free = item.price === 0 && !item.membersOnly
  const included = item.price === 0 && item.membersOnly === true
  if (free || ctx.owned.has(item.id) || (included && ctx.member)) return 'usable'
  if (item.membersOnly && !ctx.member) return 'members'
  if (item.requiresVenueWin && !ctx.wonVenues.has(item.requiresVenueWin)) return 'win'
  return ctx.roll >= item.price ? 'buy' : 'short'
}

// --- the locked tap ------------------------------------------------------------
//
// "The members' shelf" on `/membership` covers sixteen things in six kinds, so
// a tap on one padlocked row names which, the same as a drill or a lesson
// (`membershipFor` in config/membership.ts), and says which of the two deals it
// is: it comes with the membership, or the membership lets you buy it with
// chips.

const SHOP_NOUNS: Record<ShopItemKind, string | null> = {
  back: '牌背',
  // "Minimal Deck" says what it is already.
  face: null,
  finish: '桌布',
  souvenir: null,
  ring: '头像框',
  button: '庄家按钮',
  sound: '音效包',
  backdrop: '个人背景',
  flair: '标识',
}

/** What kind of thing an item is, for a line that names it outside its shelf. */
export const SHOP_KIND_LABELS: Record<ShopItemKind, string> = {
  back: '牌背',
  face: '牌面',
  finish: '桌布',
  souvenir: '纪念品',
  ring: '头像框',
  button: '庄家按钮',
  sound: '音效包',
  backdrop: '个人背景',
  flair: '标识',
}

export function membershipForShopItem(id: string): string {
  return `${membershipFor('cosmetics')}&item=${encodeURIComponent(id)}`
}

/**
 * The members' shelf item a `/membership?for=cosmetics&item=<id>` names, or
 * null for anything else: an item anybody can buy, another feature, or a typed
 * URL.
 */
export function tappedShopItem(search: string): ShopItem | null {
  const params = new URLSearchParams(search)
  if (params.get('for') !== 'cosmetics') return null
  const item = SHOP_ITEMS.find((entry) => entry.id === params.get('item'))
  return item?.membersOnly ? item : null
}

/**
 * What the page says about a tapped item, after its name. Some blurbs end
 * "Comes with the membership." for the shop's own row; here that would be said
 * twice, so the deal is said once, at the end.
 */
export function tappedShopLine(item: ShopItem, money: (chips: number) => string): string {
  const noun = SHOP_NOUNS[item.kind]
  const blurb = item.blurb.replace(/，会员专享。$/, '。')
  const deal =
    item.price > 0
      ? `会员可用赢得的 ${money(item.price)} 筹码购买，会员到期也能保留。`
      : '会员专享。'
  return `${noun ?? ''}。${blurb}${deal}`
}

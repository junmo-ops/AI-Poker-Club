// The paintings a profile can sit in front of (docs/social.md → "Background").
//
// The game's own paintings, the venues and the rooms off the lobby, are free:
// choosing one says something about where you play. The places at the end are
// not venues (scripts/art/scenes/backdrops.ts) and are earned by a streak
// (`streakDay`, lib/dailyReward) or bought with chips (`price`, config/shop). A profile with none chosen keeps
// the old rule: the venue that matches its rank when the rank is shown, the
// multiplayer table when it is not.
//
// The id is what `player_profiles.backdrop` stores, so an id is never renamed
// or reused. A removed painting falls back to that old rule.

export interface Backdrop {
  id: string
  name: string
  /** The painting, a square JPEG under /public. */
  src: string
  /** Earned on this day of a streak by the daily reward. */
  streakDay?: number
  /** Chips, at Pearl's counter (config/shop). Neither this nor a streak day: free. */
  price?: number
  /** One dry line, for the reward that hands it over. */
  blurb?: string
}

const venue = (id: string, name: string): Backdrop => ({ id, name, src: `/venues/${id}.jpg` })
const room = (id: string, name: string): Backdrop => ({
  id: `room-${id}`,
  name,
  src: `/menu/${id}.jpg`,
})

const place = (id: string, name: string, streakDay: number, blurb: string): Backdrop => ({
  id,
  name,
  src: `/backdrops/${id}.jpg`,
  streakDay,
  blurb,
})

const sold = (id: string, name: string, price: number, blurb: string): Backdrop => ({
  id,
  name,
  src: `/backdrops/${id}.jpg`,
  price,
  blurb,
})

export const BACKDROPS: readonly Backdrop[] = [
  // The ladder, bottom to top.
  venue('garage', '好友车库'),
  venue('pub', '小酒馆'),
  venue('poolhall', '台球厅'),
  venue('cardroom', '棋牌室'),
  venue('casino', '市中心娱乐场'),
  venue('riverboat', '河上游轮'),
  venue('penthouse', '顶层公寓'),
  venue('montecarlo', '蒙特卡洛'),
  venue('vegas', '拉斯维加斯锦标赛'),
  venue('mainevent', '主赛事'),
  // The side tables.
  venue('redeye', '红眼航班'),
  venue('study', '书房'),
  venue('duel', '双人对决'),
  venue('docks', '码头'),
  venue('allnighter', '通宵局'),
  venue('chopshop', '拆车厂'),
  venue('vault', '金库'),
  venue('bigpot', '巨额底池'),
  venue('deepstack', '深筹码'),
  venue('shortdeck', '短牌'),
  venue('hilo', '高低分池'),
  venue('draw', '五张换牌'),
  venue('kitchen', '厨房小桌'),
  venue('regulars', '常客桌'),
  // The rooms off the lobby.
  room('multiplayer', '多人游戏'),
  room('rail', '特别牌局'),
  room('ring-micro', '微额桌'),
  room('ring-small', '小额桌'),
  room('ring-low', '低额桌'),
  room('ring-club', '俱乐部桌'),
  room('ring-mid', '中额桌'),
  room('ring-big', '大额桌'),
  room('ring-high', '高额桌'),
  room('venues', '晋级之路'),
  room('side', '特色牌桌'),
  room('daily', '每日挑战'),
  room('custom', '自建牌桌'),
  room('solitaire', '扑克接龙'),
  room('ten-hands', '十手挑战'),
  room('mystery', '神秘底牌'),
  // Places, earned by a streak. The first two are in the day 7 pick.
  place('campfire', '营火', 7, '一堆篝火，一顶帐篷，满天繁星。'),
  place('lighthouse', '灯塔', 7, '总得有人守夜。'),
  place('harbour', '海港', 18, '船归港，灯初上。'),
  place('night-train', '夜班列车', 40, '车窗全亮着，谁都没睡。'),
  place('observatory', '天文台', 75, '抬头看星星的第 75 个夜晚。'),
  place('aurora', '北极光', 90, '坚持了 90 天，连天空都注意到了。'),
  place('bridge', '跨海大桥', 120, '两岸灯火，一线相连。'),
  place('balloons', '热气球', 250, '暮色中，悄然升空。'),
  place('picture-house', '电影院', 300, '招牌上还没有你的名字。总有一天会有的。'),
  // Places, sold at Pearl's counter.
  sold('cabin', '林中小屋', 2_000, '大雪封门，正合我意。'),
  sold('motel', '汽车旅馆', 5_000, '有空房。一直都有。'),
  sold('pier', '游乐码头', 8_000, '夜深了，摩天轮还在转。'),
  sold('rooftop', '屋顶天台', 12_000, '两把椅子，一串灯，整座城。'),
  sold('glasshouse', '玻璃花房', 20_000, '里面暖洋洋的，有人为花草留了灯。'),
]

const byId = new Map(BACKDROPS.map((b) => [b.id, b]))

/** What `profile.owned` holds for an earned painting. */
export function backdropOwnedId(id: string): string {
  return `backdrop-${id}`
}

/** Can this player put it behind their profile? Free ones always; the rest once earned or bought. */
export function backdropUnlocked(b: Backdrop, owned: ReadonlySet<string>): boolean {
  return (b.streakDay === undefined && b.price === undefined) || owned.has(backdropOwnedId(b.id))
}

/** The painting behind an `owned` id (`backdrop-<id>`), for the shop's picture of it. */
export function backdropByOwnedId(ownedId: string): Backdrop | undefined {
  return byId.get(ownedId.replace(/^backdrop-/, ''))
}

/** The painting an id names, or undefined: none chosen, or one Pip no longer has. */
export function backdropById(id: string | null | undefined): Backdrop | undefined {
  return id ? byId.get(id) : undefined
}

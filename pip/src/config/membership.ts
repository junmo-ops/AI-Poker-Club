// The membership, in one file.
//
// **The price is written down once.** technology#52 asked for exactly this and
// the reason is the failure it prevents: a price that lives in the page, the
// settings row, the prompt, the Terms section and the Stripe config is five
// numbers that agree until the day one of them is edited. If £5.99 ever
// changes, it changes here and nowhere else.
//
// What this file is *not* is the entitlement check. Whether a given player is a
// member is `useEntitlement()` in src/store/entitlement.ts, which reads a row
// the client cannot write. This file only describes what a membership is and
// what comes with it. Keeping those apart is the point: a price list that could
// grant entitlement would be entitlement in a file anyone can edit.

/**
 * Carried by anything the membership gates: a drill kind, a venue, a cast
 * member, a cosmetic, a format.
 *
 * **Absent means free, and that is not a default anyone may change later.** A
 * new thing meant to be paid must carry this flag in the same commit that
 * registers it, or it is free by accident and the box the membership is priced
 * from empties itself on the way to being sold (technology#55).
 *
 * Rule 1 is what stops the flag travelling in the other direction, and on
 * 2026-09-20 it was narrowed: it now protects the **core game** — the ladder,
 * the Rail, the Daily, the freeroll — rather than everything that happened to
 * be free on a given day. The side tables moved behind the check in that same
 * change, before Stripe existed and before anybody could have relied on them.
 * `tests/sitDown.test.ts` holds the new line; docs/membership.md carries the
 * full account, including why this is the only time it happens.
 */
export interface MembersOnly {
  membersOnly?: boolean
}

/**
 * Does this player get this thing?
 *
 * One function for every gated surface in the app, so a venue, a drill and a
 * card back cannot come to different answers about the same player. `member`
 * comes from `useEntitlement()` and nothing here knows where that got it.
 *
 * Deliberately trivial. The interesting question — what counts as a member —
 * is decided once in lib/membership/entitlement.ts, and the reason this is one
 * line is that it must never become a second place where that is re-litigated.
 */
export function included(thing: MembersOnly, member: boolean): boolean {
  return member || !thing.membersOnly
}

/**
 * What a membership costs, in pounds — the base every other currency in
 * `MEMBERSHIP_PRICES` is set from.
 *
 * **Both prices are tax-inclusive** (`tax_behavior: 'inclusive'` on the Stripe
 * price), in every currency, so the number shown is the number that leaves the
 * customer's bank and the page never needs a "plus VAT". That is a deliberate
 * trade — our net varies by local rate instead — and at this price it is the
 * right one.
 *
 * **Adaptive Pricing is off** (CMO's call, cmo#71). With it on, Stripe converts
 * at checkout and builds a 2-4% fee into the rate, so the number on the page
 * stops being the number on the statement. Other currencies are fixed prices
 * of their own instead — see `MEMBERSHIP_PRICES`.
 */
export const MEMBERSHIP_PRICE = {
  /** Pence, so arithmetic never touches a float. */
  monthlyPence: 599,
  annualPence: 4900,
  /** One payment, a member for as long as Pip runs (cmo#252, 2026-11-19). */
  lifetimePence: 7900,
  currency: 'GBP',
  /** What the page and the settings row say. Derived nowhere — read them. */
  monthly: '£5.99',
  annual: '£49',
  lifetime: '£79',
} as const

/** The currencies the membership is sold in. GBP is the base every other one is set from. */
export type CurrencyCode = 'GBP' | 'USD' | 'EUR' | 'CNY'

/** What the membership costs in one currency. */
export interface LocalPrice {
  currency: CurrencyCode
  /** The symbol the page writes before a number. */
  symbol: string
  /** Minor units (pence, cents, fen), so arithmetic never touches a float. */
  monthlyMinor: number
  annualMinor: number
  /** The one lifetime payment, priced like the yearly: to the nearest whole unit. */
  lifetimeMinor: number
  /** What the page says. Pinned against the minor units by tests/membership.test.ts. */
  monthly: string
  annual: string
  lifetime: string
  /**
   * Units of this currency per pound when the price was set. **Not used to
   * charge anybody** — the prices above are fixed, and Stripe charges them as
   * written. It is here so the test can check a price was converted and rounded
   * rather than typed, and so the next person to reprice knows where they were.
   */
  ratePerGbp: number
}

/**
 * The membership in every currency we sell it in (Will, 2026-09-23: "convert to
 * nearest rounded currency for each region").
 *
 * **Fixed local prices, not conversion.** Each is its own number on the Stripe
 * price (`currency_options`), so an American pays exactly $7.99 and the page is
 * still telling the truth when it says the number shown is the number charged.
 * That is why Adaptive Pricing stays off (cmo#71): what it objected to was a
 * rate with a fee built into it, and there is no rate here at checkout at all.
 *
 * **The rounding rule is the pound's own shape**: the monthly price to the
 * nearest .99, the yearly to the nearest whole unit. Yuan are priced in whole
 * yuan both ways, which is how prices in China are written. Rates were set on
 * 2026-09-23; repricing is a deliberate act, never a live feed.
 *
 * Every price is tax-inclusive, like the pound's.
 */
export const MEMBERSHIP_PRICES: Record<CurrencyCode, LocalPrice> = {
  GBP: {
    currency: 'GBP',
    symbol: '£',
    monthlyMinor: MEMBERSHIP_PRICE.monthlyPence,
    annualMinor: MEMBERSHIP_PRICE.annualPence,
    lifetimeMinor: MEMBERSHIP_PRICE.lifetimePence,
    monthly: MEMBERSHIP_PRICE.monthly,
    annual: MEMBERSHIP_PRICE.annual,
    lifetime: MEMBERSHIP_PRICE.lifetime,
    ratePerGbp: 1,
  },
  USD: {
    currency: 'USD',
    symbol: '$',
    monthlyMinor: 799,
    annualMinor: 6600,
    lifetimeMinor: 10600,
    monthly: '$7.99',
    annual: '$66',
    lifetime: '$106',
    ratePerGbp: 1.34,
  },
  EUR: {
    currency: 'EUR',
    symbol: '€',
    monthlyMinor: 699,
    annualMinor: 5700,
    lifetimeMinor: 9200,
    monthly: '€6.99',
    annual: '€57',
    lifetime: '€92',
    ratePerGbp: 1.16,
  },
  CNY: {
    currency: 'CNY',
    symbol: '¥',
    monthlyMinor: 5800,
    annualMinor: 47000,
    lifetimeMinor: 75800,
    monthly: '¥58',
    annual: '¥470',
    lifetime: '¥758',
    ratePerGbp: 9.6,
  },
}

/** In the order the picker shows them. */
export const CURRENCIES: readonly CurrencyCode[] = ['GBP', 'USD', 'EUR', 'CNY']

/** Minor units as the page writes them: "£4.08", "$66", "¥39". */
export function formatPrice(minor: number, currency: CurrencyCode): string {
  const { symbol } = MEMBERSHIP_PRICES[currency]
  const whole = minor % 100 === 0
  return `${symbol}${(minor / 100).toFixed(whole ? 0 : 2)}`
}

/**
 * Stripe's price ids, from the environment.
 *
 * Not literals: the test-mode and live-mode ids differ, and a live id committed
 * to a public repo is a thing we would rather not explain. Undefined until the
 * Stripe account exists (technology#52 item C), and every caller has to cope
 * with that rather than assume — see `checkoutReady()`.
 */
export const MEMBERSHIP_PRICE_IDS = {
  monthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY,
  annual: process.env.NEXT_PUBLIC_STRIPE_PRICE_ANNUAL,
  lifetime: process.env.NEXT_PUBLIC_STRIPE_PRICE_LIFETIME,
} as const

/**
 * Is lifetime on sale on the web? (cmo#252, 2026-11-19.)
 *
 * **The switch is the price id.** Built and shipped before it is sold: until
 * `NEXT_PUBLIC_STRIPE_PRICE_LIFETIME` is set in the build, nothing shows it,
 * so the phase 1 read is not muddied by a third plan. Never in the store app,
 * which sells through the store and may not point at another way to pay.
 */
export function lifetimeOnSale(): boolean {
  return checkoutReady() && Boolean(MEMBERSHIP_PRICE_IDS.lifetime)
}

/**
 * What the lifetime plan card says (Will, 2026-11-19: "support an early games
 * startup, self funded, help us grow"; 2026-11-22: one line on the card, not a
 * panel of its own, and "over 250,000"). Here so the number is changed in one
 * place as it grows.
 *
 * The number is the homepage's own (hands played, `functions/index.ts`), written
 * as "over" a round figure so it stays true as the count climbs. No count of
 * players reaches 2,000 (291 accounts, 1,024 profiles made by 15 Nov), and
 * "just passed" goes stale. "For as long as Pip runs", never "for good": the
 * terms say lifetime is not forever.
 */
export const LIFETIME_PITCH = {
  badge: '支持 Pip',
  line: 'Pip 由团队自筹资金开发，已累计超过 25 万手。一次付费也能帮助项目成长。',
} as const

/**
 * Can anybody actually buy this yet?
 *
 * False in every build until the Stripe ids are configured, and the join button
 * reads this rather than rendering hopefully. **A button that starts a checkout
 * which cannot complete is worse than no button**, and until item C lands that
 * is the only checkout we have.
 */
export function checkoutReady(): boolean {
  return Boolean(MEMBERSHIP_PRICE_IDS.monthly && MEMBERSHIP_PRICE_IDS.annual)
}

/**
 * One thing the membership includes.
 *
 * `shipped` is the field that keeps this honest, and it is not bookkeeping.
 * The page built from this list is a sales page, and a sales page listing a
 * feature that does not exist is the exact thing the ROADMAP's "How Pip pays
 * for itself" section exists to catch us doing. So the page renders `shipped`
 * entries and nothing else, and `tests/membership.test.ts` fails the build if
 * an unshipped entry is ever marked as sellable.
 *
 * Flip `shipped` in the commit that ships the feature. Never before it, and
 * never "it's nearly done".
 */
export interface MembershipFeature {
  id: string
  /** The name a player would use for it. */
  title: string
  /** One line. What you get, in plain words, no adjectives doing work. */
  blurb: string
  /** Live in the app right now. Nothing else may be advertised. */
  shipped: boolean
  /**
   * Where it lives in the app, for the link a new member gets back from
   * checkout when this is what they tapped. Absent where there is no single
   * place to send them (it happens at a table, or in a dialog).
   */
  place?: { href: string; name: string }
  /**
   * Built, but only usable where something outside the static site is
   * switched on. `rooms`: the multiplayer server, which a build reaches through
   * NEXT_PUBLIC_ROOMS_URL. A build without it has no tables to sit at, so it
   * sells nothing that needs them. `rating`: the Pip Rating's server
   * (docs/rating.md), switched on with NEXT_PUBLIC_RATING once it is live.
   */
  needs?: 'rooms' | 'rating'
}

/**
 * Everything the membership includes, shipped or not.
 *
 * Kept in one list rather than split into shipped/coming so that the two cannot
 * drift apart, and so the honest question — "is this real yet?" — is a field on
 * the thing rather than which array it was filed in.
 */
export const MEMBERSHIP_FEATURES: readonly MembershipFeature[] = [
  {
    // Multiplayer (2026-10-11), first because it is the headline. The tables
    // run on a separate Worker (rooms/, docs/multiplayer.md), so it is only for
    // sale in a build that points at one: see `needs`.
    id: 'multiplayer',
    title: '多人游戏',
    blurb:
      '随时创建最多八人的牌桌，用房间码邀请好友。可以开摄像头和语音，也能慢慢玩，每步限时一小时至一天，休息时段暂停计时。好友可凭免费账号入座，公开桌也欢迎其他玩家。筹码余额和段位仅自己可见。',
    shipped: true,
    needs: 'rooms',
    place: { href: '/game/multiplayer', name: '多人游戏' },
  },
  {
    // Lessons with Webb (2026-09-23). The whole course is built as of
    // 2026-09-24: eight lessons across Levels 2–5, each ending in its practice
    // pack, and Level 1 (the tour) free. The blurb counts what exists, so a
    // lesson added later changes the number here in the same commit.
    id: 'lessons',
    title: '跟韦伯学牌',
    blurb: '韦伯在实战牌桌上发牌讲解，每个决定都由你来做。',
    shipped: true,
    place: { href: '/learn', name: '课程' },
  },
  {
    id: 'drills',
    title: '全部训练',
    blurb: '练习开池、选出最佳五张牌、计算补牌和底池赔率，随时检查答案。',
    shipped: true,
    place: { href: '/game/drills', name: '训练' },
  },
  {
    // The first practice pack (2026-09-23). A drill kind in the registry, but
    // listed on its own because it is the first one that teaches before it
    // asks, and the one the report's leak cards send you to.
    id: 'river',
    title: '河牌跟注',
    blurb: '面对河牌下注，判断对手的范围和跟注成本，再决定是否跟注。',
    shipped: true,
    place: { href: '/game/drills/calling-the-river', name: '河牌跟注' },
  },
  {
    id: 'rooms',
    // Was "Four member rooms", naming The Lock-In, The Back Room, The Rematch
    // and Last Orders — none of which have existed since they collapsed into
    // Deep Stack (2026-09-19). A sales page naming four rooms a buyer cannot
    // find is the exact failure this list's `shipped` flag exists to prevent,
    // arriving by a different door: the feature was real, the names went stale.
    title: '深筹码，五档买入',
    blurb: '三倍起始筹码，涨盲更慢，为翻牌后的对决留出空间。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'custom-tables',
    title: '自建牌桌',
    blurb: '自选人数、买入、筹码深度、涨盲速度和对手。',
    shipped: true,
    place: { href: '/game/custom', name: '自建牌桌' },
  },
  {
    id: 'omaha',
    title: '底池限注奥马哈',
    blurb: '每人四张底牌，必须用其中两张配合三张公共牌。下注上限为底池大小。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'shortdeck',
    title: '短牌',
    blurb: '去掉 2 到 5，只剩 36 张牌。同花大于葫芦，A 可接在 6 前。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'hilo',
    title: '奥马哈高低分池',
    blurb: '高牌与合格低牌各赢一半。没有合格低牌时，高牌赢得全部底池。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    // Shipped behind the check on the day The Parlour did and went unlisted
    // until 2026-09-22 — the `shipped` flag catches a page advertising what
    // does not exist, and nothing catches the reverse. A buyer reading this
    // list should find every game they are paying for in it.
    id: 'draw',
    title: '五张换牌',
    blurb: '每人五张底牌，没有公共牌。可以换牌一次，再下注摊牌。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'side-tables',
    title: '全部特色牌桌',
    blurb: '快速赛、单挑、赏金赛和深筹码，更换节奏和挑战方式。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    // Quick games (2026-11-04): short single-player rounds with a score, in
    // their own row at the top of the side tables (config/quickGames). One
    // free round of each a day for everybody else (lib/quick/rounds). The
    // blurb names every game in QUICK_GAMES; add one, name it here.
    id: 'quick-games',
    title: '快速游戏',
    blurb:
      '扑克接龙：在 5×5 的格子里摆放 25 张牌，按每行每列的牌型计分，也可在拼图中交换明牌达成目标，每日谜题人人相同。十手挑战：带 1,000 筹码与常客打十手。神秘底牌：一张底牌到河牌圈才揭晓。每天每种玩法免费一次，会员不限次数。成绩仅自己可见，不影响筹码余额。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'blackjack',
    title: '二十一点',
    blurb: '与庄家比谁更接近 21 点。每桌都会标明庄家优势。',
    shipped: true,
    place: { href: '/game/side', name: '特色牌桌' },
  },
  {
    id: 'coaching',
    title: '个人打法分析',
    blurb: '根据历次手牌统计，发现哪些决策会让你损失筹码，并结合实际牌局练习。',
    shipped: true,
    place: { href: '/game/report', name: '个人报告' },
  },
  {
    // The Pip Rating (Will, 2026-11-04): the number is free for everyone and
    // public on the leaderboard; members get the breakdown. Only for sale in
    // a build that has the rating switched on: see `needs`.
    id: 'rating',
    title: '完整 Pip 评分',
    blurb: '每个人都能按实际决策获得评分。会员还能查看每日变化和影响评分的因素。',
    shipped: true,
    needs: 'rating',
  },
  {
    id: 'progress',
    title: '训练独立评分',
    blurb: '八种会员训练分别计分，方便你找到最需要练习的环节。',
    shipped: true,
    place: { href: '/stats', name: '我的战绩' },
  },
  {
    id: 'review',
    title: '本局复盘',
    blurb: '逐手复盘你玩过的牌局，查看胜率、行动评分和盈亏。',
    shipped: true,
    place: { href: '/game/games', name: '牌局记录' },
  },
  {
    id: 'god-view',
    title: '出局后继续观战',
    blurb: '被淘汰后留在牌桌，看对手如何决出胜负。',
    shipped: true,
  },
  {
    // Avatars built part by part (pip-web#259, 2026-10-23). Its own entry, not
    // a clause in the shelf's blurb, so the page can show it and a locked
    // Customise tap lands on it. No `place`: it lives in Edit player, a dialog.
    id: 'avatar',
    title: '自定义头像',
    blurb: '所有人都能随机生成头像，会员可自由搭配五官、发型和配饰。',
    shipped: true,
  },
  {
    // Was "Member card backs", described as "one per member room, in that
    // room's colour" — which named rooms that stopped existing when they
    // collapsed into Deep Stack, the same way the `rooms` entry above did. The
    // backs outlived the rooms, and there are five categories now.
    id: 'cosmetics',
    title: '会员专柜',
    blurb: '专属牌背、头像框、桌布和音效。部分直接使用，部分可用赢得的筹码购买。',
    shipped: true,
  },
  {
    // The daily reward (Will, 2026-10-25): members get double the chips on
    // every claim. The streak items are the same for everybody.
    id: 'daily-reward',
    title: '每日双倍奖励',
    blurb: '每天领取筹码，连续游玩可提高奖励，会员领取双倍。',
    shipped: true,
  },
]

/** The ones a page may advertise. */
export function sellableFeatures(): readonly MembershipFeature[] {
  return MEMBERSHIP_FEATURES.filter(
    (feature) =>
      feature.shipped &&
      (feature.needs !== 'rooms' || Boolean(process.env.NEXT_PUBLIC_ROOMS_URL)) &&
      (feature.needs !== 'rating' || process.env.NEXT_PUBLIC_RATING === '1'),
  )
}

/**
 * What `/membership` leads with: the two things most people join for, each a
 * group of features from the list above (Will, 2026-11-02). Everything else on
 * the list is shown below them, smaller. A pillar shows the features in it that
 * are for sale, and none at all if none are.
 */
export const MEMBERSHIP_PILLARS = [
  {
    id: 'better',
    title: '提升牌技',
    lede: '个人报告、逐手复盘、训练和课程，帮你发现改进空间。',
    ids: ['coaching', 'review', 'drills', 'lessons'],
  },
  {
    id: 'multiplayer',
    title: '和朋友尽情玩',
    lede: '随时创建实时桌或慢速局，最多八人，好友免费加入。',
    ids: ['multiplayer'],
  },
] as const

/**
 * The two promises that bound what the membership may ever contain.
 *
 * Here as strings because they are said out loud on `/membership` rather than
 * only kept in docs. A rule the customer can read is a rule we can be held to,
 * which is the whole mechanism this product's positioning runs on.
 */
export const MEMBERSHIP_PROMISES = [
  '十场晋级赛、常规桌、每日挑战和免费赛永久免费，会员只增加额外内容。',
  '付费不会改变牌局。发牌、胜率、可见信息和重新买入规则都一样。',
] as const

/**
 * The daily free member game, said once (lib/membership/taste).
 *
 * The page, the README and the roadmap all say this, and they say it from here
 * or are pinned to it by `tests/membership.test.ts` and `tests/roadmapDrills.test.ts`.
 * Blackjack and the table builder are left out on purpose: neither is one game
 * you sit down to and finish.
 */
export const DAILY_FREE_GAME =
  '每天可免费体验一场会员牌局，任选一张特色扑克桌，包括奥马哈和短牌。每天 UTC 零点刷新。'

/**
 * Where the cancel button is, said plainly.
 *
 * On the page on purpose (technology#52 item 6). "cancel pip membership" is a
 * query typed by somebody who wants to cancel, and landing them on a sales page
 * serves the wrong intent. It is also the single best proof of the
 * "cancel any time" claim, sitting on the page that makes it.
 */
export const HOW_TO_CANCEL =
  '前往「设置 → 会员 → 管理」，在付款平台取消订阅。权益保留至当前付费周期结束，无需说明原因。'

/**
 * The version of `/terms` a player agrees to when they join.
 *
 * Sent to checkout with their consent to start straight away and recorded on
 * the Stripe session and subscription, so a dispute or a cancellation request
 * months later can be answered with which terms were on the page. Bump it when
 * the membership section of `/terms` changes in substance, not for typos.
 */
export const TERMS_VERSION = lifetimeOnSale() ? '2026-11-19' : '2026-11-02'

/**
 * Who actually sells the membership.
 *
 * Pip is sold through Ava Technologies' Stripe account, shared with its other
 * projects, so this name — not Pip's — is on the Checkout page, the receipt
 * and the card statement. A charge from a company the buyer has never heard of
 * is the commonest cause of a chargeback on a small subscription, so `/terms`
 * and the join box both say it before anybody pays. Same details as Probus's
 * `COMPANY` (probus/apps/web/src/content/legal.ts); keep them in step.
 */
export const SELLER = {
  name: 'Ava Technologies Global Ltd',
  number: '13299701',
  registeredIn: 'England and Wales',
  address: '8 Bridgeland Street, Bideford, EX39 2PZ, United Kingdom',
  /** The account's shortened descriptor plus the suffix set on the Pip product. */
  statement: 'AVA TECH* PIP',
} as const

/**
 * Where a locked tap goes: `/membership`, opened on the thing that was tapped.
 *
 * Somebody who taps a padlocked Omaha table has asked one question, and the
 * page used to answer it fourth, below a hero, four counts and a list of
 * tools. With `?for=<feature id>` the page puts that feature's own entry first
 * (`TappedFor` in components/membership). It is still the same page, still
 * only reached by a deliberate tap, so nothing here appears to anybody who
 * did not ask (docs/membership.md: invited, never uninvited).
 *
 * An id that is not a shipped feature falls back to the plain page rather than
 * an error, and `tests/membershipFor.test.ts` fails the build on any call site
 * naming one.
 */
export function membershipFor(featureId: string): string {
  return `/membership?for=${encodeURIComponent(featureId)}`
}

/** The shipped feature a `?for=` names, or null for anything else. */
export function tappedFeature(search: string): MembershipFeature | null {
  const id = new URLSearchParams(search).get('for')
  return sellableFeatures().find((feature) => feature.id === id) ?? null
}

/**
 * The feature a drill kind is sold as. Calling the river has an entry of its
 * own because it teaches before it asks; every other paid kind is "Every drill".
 */
export function featureForDrill(kindId: string): string {
  return kindId === 'calling-the-river' ? 'river' : 'drills'
}

/**
 * The feature a side-table family is sold as. The four games that are not
 * Hold'em each have an entry named by the family's id; the twists (Fast,
 * Heads-Up, Bounty, Deep) share "Every side table", whose blurb names all four.
 */
export function featureForFamily(family: { id: string; section: 'games' | 'twists' }): string {
  return family.section === 'games' ? family.id : 'side-tables'
}

import { BET_PACK_ID, OPEN_PACK_ID, RIVER_PACK_ID, SHOVE_PACK_ID } from '@/config/drills'
import { type MembersOnly, included, membershipFor } from '@/config/membership'
import { SET_OR_BETTER_ON_THE_FLOP } from '@/config/startingHands'
import type { Beat } from '@/lib/lessons/beats'
import { OPEN_TO, type SceneAction, foldsTo } from '@/lib/lessons/scene'
import type { DrillKindId } from '@/lib/drills/types'

// Lessons with Webb: the course, and the lessons in it.
//
// **A lesson is played on the table, not read** (Will, 2026-09-23, three times).
// Webb sits in a seat, deals a real hand through the engine, and teaches in
// beats: he sets the scene, stops and asks you something, you answer with a
// real button, and he answers with the cards still in front of you. The written
// guides under /learn are the reading half and stay free and unchanged; this is
// the doing half.
//
// **The lessons are the membership's, except Level 1.** Level 1 is the tour and
// the two free drills that already existed — composed onto the shelf, not
// rebuilt, and never gated (the drills are free forever by ruling, technology#38).
// Every lesson from Level 2 up carries `membersOnly` from the commit that
// registers it, like a drill kind (rule #8): absent means free forever.
//
// **Nothing unbuilt is sold.** The course names what it will teach at every
// level, and the parts that do not exist yet are on the shelf as exactly that:
// "Not built yet", no link, no padlock suggesting there is something behind it.
// The same rule `shipped` enforces on the membership page (config/membership.ts).

export type LessonId =
  | 'position'
  | 'starting-hands'
  | 'outs'
  | 'pot-odds'
  | 'stack-sizes'
  | 'ranges'
  | 'bluffing'
  | 'the-regulars'

export interface Lesson extends MembersOnly {
  /** Route segment under /game/lessons, and stable: links and the shelf use it. */
  id: LessonId
  title: string
  /** One line on the shelf. What you will be able to do. */
  blurb: string
  /**
   * The drill kind the last beat hands you into, or null for a lesson whose
   * practice is not built yet: its last beat goes back to the shelf instead.
   */
  practice: DrillKindId | null
  /** The seed for the cards no beat names, so the table is the same every visit. */
  seed: number
  beats: readonly Beat[]
}

/**
 * Level 2's first lesson: position.
 *
 * Built to the position guide's argument, in its order and never against it:
 * the seats, who acts last (and that it changes at the flop), why acting last
 * is worth money, the same hand being a fold early and a raise late, and
 * stealing the blinds. Every question's answer is computed (lib/lessons/beats),
 * and every hand is graded by the chart the guide prints.
 */
const POSITION: Lesson = {
  id: 'position',
  title: '位置',
  blurb: '为什么后行动有优势？同一手牌换个座位，弃牌就可能变成加注。',
  practice: OPEN_PACK_ID,
  seed: 20_260_923,
  membersOnly: true,
  beats: [
    {
      id: 'the-chair',
      voice: 'webb',
      say: '坐吧。这一课先讲座位。',
      scene: { heroSeat: 'btn', hero: ['Kc', 'Td'] },
      webb: 'bb',
    },
    {
      id: 'the-seats',
      voice: 'plain',
      say: '六人桌上，D 代表庄位。顺时针接下来的两人先下小盲注和大盲注，接着是枪口位、中间位、关煞位，再回到庄位。每手顺移一位。',
      scene: { heroSeat: 'btn', hero: ['Kc', 'Td'] },
      webb: 'bb',
      labels: true,
    },
    {
      id: 'last-after-the-flop',
      voice: 'plain',
      say: '翻牌后，从庄位左边仍在局中的第一位开始行动。',
      scene: { heroSeat: 'btn', hero: ['Kc', 'Td'] },
      webb: 'bb',
      labels: true,
      ask: { kind: 'acts-last', street: 'postflop', prompt: '翻牌后谁最后行动？' },
    },
    {
      id: 'last-before-the-flop',
      voice: 'plain',
      say: '翻牌前不同。盲注已经投入了筹码，所以从大盲位左手边开始行动。',
      scene: { heroSeat: 'btn', hero: ['Kc', 'Td'] },
      webb: 'bb',
      labels: true,
      ask: { kind: 'acts-last', street: 'preflop', prompt: '翻牌前谁最后行动？' },
    },
    {
      id: 'why-it-pays',
      voice: 'plain',
      say: '看看后行动的好处。你在庄位加注，我在大盲位跟注，现在发翻牌。',
      scene: {
        heroSeat: 'btn',
        hero: ['Kc', 'Td'],
        board: ['Qs', '7d', '2c'],
        actions: [
          ...foldsTo('btn'),
          { seat: 'btn', type: 'raise', to: OPEN_TO },
          { seat: 'sb', type: 'fold' },
          { seat: 'bb', type: 'call' },
        ],
      },
      webb: 'bb',
      ask: { kind: 'acts-first', prompt: '轮到谁了？' },
      playOn: [{ seat: 'bb', type: 'check' }],
      aside:
        '我过牌了。你已经多知道了一点我的牌力，我却还不知道你会怎么打。你可以下注，也可以免费看转牌。',
    },
    {
      id: 'early-with-j9',
      voice: 'plain',
      say: '你在枪口位拿着 J♥9♥，身后还有五人没行动。',
      scene: { heroSeat: 'utg', hero: ['Jh', '9h'] },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [{ seat: 'utg', type: 'fold' }],
    },
    {
      id: 'late-with-j9',
      voice: 'plain',
      say: '还是这两张牌。现在你坐庄，前面都弃牌了，只剩两个盲位。',
      scene: { heroSeat: 'btn', hero: ['Jh', '9h'], actions: foldsTo('btn') },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [
        { seat: 'btn', type: 'raise', to: OPEN_TO },
        { seat: 'sb', type: 'fold' },
        { seat: 'bb', type: 'fold' },
      ],
      aside: '我们都弃牌了，盲注归你。这就是偷盲，不用亮牌就能赢。',
    },
    {
      id: 'not-any-two',
      voice: 'plain',
      say: '又轮到你在庄位开池，这次是 Q♠8♦。有位置就什么牌都能玩吗？',
      scene: { heroSeat: 'btn', hero: ['Qs', '8d'], actions: foldsTo('btn') },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [{ seat: 'btn', type: 'fold' }],
    },
    {
      id: 'homework',
      voice: 'webb',
      say: '本章结束。十手小测，想练几次都行。',
      scene: { heroSeat: 'co', hero: ['As', 'Jd'], actions: foldsTo('co') },
      webb: 'bb',
    },
  ],
}

// --- the lessons after Position -------------------------------------------
//
// Same rules as Position, all of them: every hand is dealt and played by the
// engine, every question's answer is worked out (lib/lessons/beats.ts, by the
// same function the guide or the pack beside it grades with), Webb's own voice
// opens and closes, and the teaching in between is plain.

/** You raise on the button, the small blind folds, Webb calls in the big blind. */
const RAISED_AND_CALLED: SceneAction[] = [
  ...foldsTo('btn'),
  { seat: 'btn', type: 'raise', to: OPEN_TO },
  { seat: 'sb', type: 'fold' },
  { seat: 'bb', type: 'call' },
]

/** ...and both of you check the flop, so the turn is out. */
const CHECKED_TO_THE_TURN: SceneAction[] = [
  ...RAISED_AND_CALLED,
  { seat: 'bb', type: 'check' },
  { seat: 'btn', type: 'check' },
]

/**
 * Level 2: starting hands.
 *
 * The starting-hands guide's argument, at the table: high cards, pairs,
 * connected cards and suits, in that order, and the chart that puts them
 * together. Every verdict is the chart's (`opensHand`, the guide's own bands),
 * so the lesson cannot call a hand playable that the free guide folds.
 */
const STARTING_HANDS: Lesson = {
  id: 'starting-hands',
  title: '起手牌',
  blurb: '什么底牌值得玩？为什么多数时候应该弃牌？学会看起手牌表。',
  practice: OPEN_PACK_ID,
  seed: 20_260_924,
  membersOnly: true,
  beats: [
    {
      id: 'most-are-a-fold',
      voice: 'webb',
      say: '两张底牌有 1,326 种组合。这一章教你舍弃其中的大多数。',
      scene: { heroSeat: 'utg', hero: ['7c', '2d'] },
      webb: 'bb',
    },
    {
      id: 'high-cards',
      voice: 'plain',
      say: '先看大牌。很多时候只能凑成一对，所以对子的点数很重要。',
      scene: { heroSeat: 'utg', hero: ['As', 'Kd'] },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [{ seat: 'utg', type: 'raise', to: OPEN_TO }],
    },
    {
      id: 'a-pair-already',
      voice: 'plain',
      say: `再看口袋对子。4♣4♦ 本身不大，但平均每 ${(1 / SET_OR_BETTER_ON_THE_FLOP).toFixed(1)} 次翻牌就有一次能中三条或更强的牌。`,
      scene: { heroSeat: 'utg', hero: ['4c', '4d'] },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [{ seat: 'utg', type: 'raise', to: OPEN_TO }],
    },
    {
      id: 'connected-and-suited',
      voice: 'plain',
      say: '还要看能否连成顺子、是否同花色。7♥6♥ 既能听顺，也能听花。',
      scene: { heroSeat: 'utg', hero: ['7h', '6h'] },
      webb: 'bb',
      ask: { kind: 'first-seat', prompt: '按牌表，最早能在哪个位置加注？' },
      aside: '需要公共牌帮忙的起手牌，更适合身后对手较少的后位。',
    },
    {
      id: 'the-suits-are-small',
      voice: 'plain',
      say: '同花色有价值，但没你想的那么大。把 A♦10♦ 换成 A♦10♣，就少了同花的潜力。',
      scene: { heroSeat: 'utg', hero: ['Ad', 'Tc'] },
      webb: 'bb',
      ask: { kind: 'first-seat', prompt: 'A♦10♣ 从哪个位置开始加注？' },
      aside: '同花时各位置都能开池，不同花时要等到中间位。这就是差距。',
    },
    {
      id: 'any-ace',
      voice: 'plain',
      say: '别见到 A 就玩。你在中间位拿到 A♣5♦，身后还有四人。',
      scene: { heroSeat: 'mp', hero: ['Ac', '5d'], actions: foldsTo('mp') },
      webb: 'bb',
      ask: { kind: 'open-or-fold', prompt: '加注还是弃牌？' },
      playOn: [{ seat: 'mp', type: 'fold' }],
      aside: '即使配到 A，踢脚也只有 5，而愿意跟注的对手常有更大的踢脚。',
    },
    {
      id: 'the-hammer',
      voice: 'plain',
      say: '回到最初，7♣2♦ 是无法一起组成顺子的最小两张牌，还是不同花色。',
      scene: { heroSeat: 'btn', hero: ['7c', '2d'], actions: foldsTo('btn') },
      webb: 'bb',
      ask: { kind: 'first-seat', prompt: '按牌表，最早能在哪个位置加注？' },
      playOn: [{ seat: 'btn', type: 'fold' }],
    },
    {
      id: 'the-chart',
      voice: 'webb',
      say: '看牌表时，依次考虑高牌、对子、连牌、同花色。下面来练几手。',
      scene: { heroSeat: 'co', hero: ['Kh', 'Qh'], actions: foldsTo('co') },
      webb: 'bb',
    },
  ],
}

/**
 * Level 3: outs.
 *
 * Counted the way the count-your-outs drill counts them: Webb plays his hand
 * face up, every card left is dealt as the river in turn, and the showdown
 * decides. So an out is a card that wins, not a card that looks like it helps,
 * and the lesson's second count is the one where those are different.
 */
const OUTS: Lesson = {
  id: 'outs',
  title: '补牌',
  blurb: '数清能让你反超的牌，排除看起来有用的陷阱。',
  practice: 'count-your-outs',
  seed: 20_260_925,
  membersOnly: true,
  beats: [
    {
      id: 'face-up',
      voice: 'webb',
      say: '这手我亮牌打。虽然有损形象，但能让你练练算术。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: RAISED_AND_CALLED,
      },
      webb: 'bb',
      reveal: ['bb'],
    },
    {
      id: 'the-flush-draw',
      voice: 'plain',
      say: '转牌已发。我有一对 K，你有四张红桃。能让你反超的未知牌叫补牌。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: CHECKED_TO_THE_TURN,
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'count-outs', against: 'bb', prompt: '你有几张补牌？' },
      aside: '共 13 张红桃，你手中和桌上各两张。剩下的九张都能让你赢。',
    },
    {
      id: 'outs-that-are-not',
      voice: 'plain',
      say: '你的牌不变。这次我拿着一对 2，加上桌上的 2，已经是三条。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['2d', '2s'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: CHECKED_TO_THE_TURN,
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'count-outs', against: 'bb', prompt: '现在有几张补牌？' },
      aside: '红桃 J 让我成葫芦，红桃 2 让我成四条。只数真正能赢的牌。',
    },
    {
      id: 'the-straight-draw',
      voice: 'plain',
      say: '这次听顺子。公共牌是 8♥7♠2♦K♣，你拿着 10♣9♦，我又有一对 K。',
      scene: {
        heroSeat: 'btn',
        hero: ['Tc', '9d'],
        hands: { bb: ['Kd', 'Qs'] },
        board: ['8h', '7s', '2d', 'Kc'],
        actions: CHECKED_TO_THE_TURN,
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'count-outs', against: 'bb', prompt: '有几张补牌？' },
      aside: '两头听顺，来 J 或 6 都行。各四张，共八张。',
    },
    {
      id: 'what-it-is-for',
      voice: 'plain',
      say: '补牌是计算赔率的起点。只剩一张牌时，九张补牌大约有两成机会。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: CHECKED_TO_THE_TURN,
      },
      webb: 'bb',
      reveal: ['bb'],
    },
    {
      id: 'count-them',
      voice: 'webb',
      say: '下面双方亮牌，数一数补牌。小心有些牌也会帮到对手。',
      scene: {
        heroSeat: 'btn',
        hero: ['Tc', '9d'],
        hands: { bb: ['Kd', 'Qs'] },
        board: ['8h', '7s', '2d', 'Kc'],
        actions: CHECKED_TO_THE_TURN,
      },
      webb: 'bb',
      reveal: ['bb'],
    },
  ],
}

/**
 * Level 3: pot odds.
 *
 * The pot-odds guide's two numbers, on a hand: the price is `requiredEquity`
 * (the guide's table), the chance is every river dealt against Webb's face-up
 * hand (the pot odds drill's count), and the verdict is whichever is bigger.
 * The rule of two is offered as what it is, a close approximation.
 */
const POT_ODDS: Lesson = {
  id: 'pot-odds',
  title: '底池赔率',
  blurb: '比较跟注成本与获胜概率，判断是否值得跟注。',
  practice: 'pot-odds',
  seed: 20_260_926,
  membersOnly: true,
  beats: [
    {
      id: 'a-price',
      voice: 'webb',
      say: '每次跟注都有成本，底池里就写着答案。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 55 }],
      },
      webb: 'bb',
      reveal: ['bb'],
    },
    {
      id: 'the-price',
      voice: 'plain',
      say: '底池原有 110，我下注 55，现在有 165。你还要投入 55 才能继续。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 55 }],
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'price', prompt: '胜率至少多少才能回本？' },
    },
    {
      id: 'the-chance',
      voice: 'plain',
      say: '你有九张红桃补牌，未知牌共 44 张。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 55 }],
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'call-or-fold', against: 'bb', prompt: '跟注还是弃牌？' },
      playOn: [{ seat: 'btn', type: 'fold' }],
      aside: '只差一点，可每次都差一点，累积起来就不少了。',
    },
    {
      id: 'a-smaller-bet',
      voice: 'plain',
      say: '同样的牌，这次我向 110 的底池下注 20。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 20 }],
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'call-or-fold', against: 'bb', prompt: '跟注还是弃牌？' },
      playOn: [{ seat: 'btn', type: 'call' }],
      aside: '听牌和胜率都没变，改变决定的是跟注成本。',
    },
    {
      id: 'the-straight-draw-priced',
      voice: 'plain',
      say: '还记得那手八张补牌的顺子听牌吗？这次我向 110 的底池下注 60。',
      scene: {
        heroSeat: 'btn',
        hero: ['Tc', '9d'],
        hands: { bb: ['Kd', 'Qs'] },
        board: ['8h', '7s', '2d', 'Kc'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 60 }],
      },
      webb: 'bb',
      reveal: ['bb'],
      ask: { kind: 'call-or-fold', against: 'bb', prompt: '跟注还是弃牌？' },
      playOn: [{ seat: 'btn', type: 'fold' }],
      aside: '只剩一张牌时，面对超过半池的下注，仅靠单一听牌很难回本。',
    },
    {
      id: 'two-cards-to-come',
      voice: 'plain',
      say: '翻牌后还要发两张牌时，可用补牌数乘 4 粗估胜率。只剩一张时乘 2。',
      scene: {
        heroSeat: 'btn',
        hero: ['6h', '5h'],
        hands: { bb: ['Kc', 'Qd'] },
        board: ['Kh', '7h', '2c', 'Js'],
        actions: RAISED_AND_CALLED,
      },
      webb: 'bb',
      reveal: ['bb'],
    },
    {
      id: 'read-the-price',
      voice: 'webb',
      say: '底池赔率就是拿成本和胜算作比较。练习时双方都会亮牌。',
      scene: {
        heroSeat: 'btn',
        hero: ['Tc', '9d'],
        hands: { bb: ['Kd', 'Qs'] },
        board: ['8h', '7s', '2d', 'Kc'],
        actions: [...CHECKED_TO_THE_TURN, { seat: 'bb', type: 'bet', to: 60 }],
      },
      webb: 'bb',
      reveal: ['bb'],
    },
  ],
}

/**
 * Level 4: stack sizes.
 *
 * Big blinds as the unit that matters, the same chips shrinking when the blinds
 * go up, what a standard raise costs a short stack, and the effective stack.
 * Every number is read off the dealt table. It does not grade a shove: that is
 * a chart of its own, and the lesson hands into the pack that teaches it.
 */
const STACK_SIZES: Lesson = {
  id: 'stack-sizes',
  title: '筹码深度',
  blurb: '把筹码换算成大盲注，看看涨盲和短筹码如何限制选择。',
  // The shove-or-fold pack: the lesson counts the stack, the pack grades the shove.
  practice: SHOVE_PACK_ID,
  seed: 20_260_927,
  membersOnly: true,
  beats: [
    {
      id: 'chips-are-not-the-number',
      voice: 'webb',
      say: '知道自己有多少筹码还不够，先算它值多少个大盲注。',
      scene: { heroSeat: 'btn', hero: ['Ks', 'Jh'], actions: foldsTo('btn') },
      webb: 'bb',
    },
    {
      id: 'deep',
      voice: 'plain',
      say: '你有 2,000 筹码，盲注 10/20。这就是前面课程使用的深度。',
      scene: { heroSeat: 'btn', hero: ['Ks', 'Jh'], actions: foldsTo('btn') },
      webb: 'bb',
      ask: { kind: 'big-blinds', prompt: '你有多少个大盲注？' },
      aside: '100 个大盲注给你很多选择。可以加注、面对再加注、跟注，再看翻牌。',
    },
    {
      id: 'the-blinds-go-up',
      voice: 'plain',
      say: '锦标赛每隔几手就涨盲，筹码却不会自动增加。仍是 2,000，盲注升至 100/200。',
      scene: {
        heroSeat: 'btn',
        hero: ['Ks', 'Jh'],
        blinds: { small: 100, big: 200 },
        actions: foldsTo('btn'),
      },
      webb: 'bb',
      ask: { kind: 'big-blinds', prompt: '现在有多少个大盲注？' },
      aside: '筹码没变，可操作空间只剩原来的十分之一。',
    },
    {
      id: 'what-a-raise-costs',
      voice: 'plain',
      say: '常见的开池加注为 2.5 个大盲注。深筹码时不算多，现在呢？',
      scene: {
        heroSeat: 'btn',
        hero: ['Ks', 'Jh'],
        blinds: { small: 100, big: 200 },
        actions: foldsTo('btn'),
      },
      webb: 'bb',
      ask: { kind: 'raise-share', prompt: '加注到 500 占筹码的多少？' },
      aside: '要是我再加注，你要么放弃已投入的四分之一，要么再投入大半。',
    },
    {
      id: 'shove-or-fold',
      voice: 'plain',
      say: '你在庄位有 10 个大盲注，前面都弃牌了，手持 K♠J♥。考虑直接全下。',
      scene: {
        heroSeat: 'btn',
        hero: ['Ks', 'Jh'],
        blinds: { small: 100, big: 200 },
        actions: [
          ...foldsTo('btn'),
          { seat: 'btn', type: 'raise', to: 2_000 },
          { seat: 'sb', type: 'fold' },
          { seat: 'bb', type: 'fold' },
        ],
      },
      webb: 'bb',
    },
    {
      id: 'effective',
      voice: 'plain',
      say: '你有 3,000，我有 1,200，盲注 50/100。只剩我们两人。',
      scene: {
        heroSeat: 'btn',
        hero: ['Ks', 'Jh'],
        blinds: { small: 50, big: 100 },
        stacks: { btn: 3_000, bb: 1_200 },
        actions: foldsTo('btn'),
      },
      webb: 'bb',
      ask: {
        kind: 'big-blinds',
        against: 'bb',
        prompt: '这手的有效筹码是多少个大盲注？',
      },
      aside: '这叫有效筹码。两人对决只能赢到较短那一方的筹码。',
    },
    {
      id: 'count-in-blinds',
      voice: 'webb',
      say: '用大盲注衡量深度，以较小的一方为准。接下来练习短筹码决策。',
      scene: {
        heroSeat: 'btn',
        hero: ['Ks', 'Jh'],
        blinds: { small: 100, big: 200 },
        actions: foldsTo('btn'),
      },
      webb: 'bb',
    },
  ],
}

/**
 * Level 5: ranges.
 *
 * The calling-the-river pack's model, played forward: Webb calls, bets the
 * flop, bets the turn, bets the river, and each thing he does takes hands out
 * of the set he can have (`riverRange`: played before the flop, and something
 * to bet on every street he bet). The river decision is the pack's own grade.
 */
const RANGE_SCENE = {
  heroSeat: 'btn',
  hero: ['Kc', 'Qd'],
  board: ['Qh', '8d', '3c', '5s', '2h'],
} as const

const RANGES: Lesson = {
  id: 'ranges',
  title: '范围',
  blurb: '与其猜一手牌，不如列出所有可能，再逐步排除。',
  practice: RIVER_PACK_ID,
  seed: 20_260_928,
  membersOnly: true,
  beats: [
    {
      id: 'not-one-hand',
      voice: 'webb',
      say: '你不知道我的底牌，却能推断出很多我不可能拿的牌。',
      scene: { ...RANGE_SCENE, actions: foldsTo('btn') },
      webb: 'bb',
    },
    {
      id: 'he-called',
      voice: 'plain',
      say: '你用 K♣Q♦ 加注，我跟注。范围就是我可能拿到的所有牌。这个跟注已经排除了一部分。',
      scene: { ...RANGE_SCENE, actions: RAISED_AND_CALLED },
      webb: 'bb',
      ask: {
        kind: 'in-range',
        seat: 'bb',
        hands: [
          ['7c', '2d'],
          ['Ks', 'Js'],
          ['9d', '3h'],
        ],
        prompt: '我可能有哪一手？',
      },
    },
    {
      id: 'he-bet-the-flop',
      voice: 'plain',
      say: '翻牌圈我下注了。我可能中了对子，也可能在听牌。',
      scene: {
        ...RANGE_SCENE,
        actions: [...RAISED_AND_CALLED, { seat: 'bb', type: 'bet', to: 60 }],
      },
      webb: 'bb',
      ask: {
        kind: 'in-range',
        seat: 'bb',
        hands: [
          ['As', 'Ks'],
          ['Qc', 'Jc'],
          ['7s', '2s'],
        ],
        prompt: '我还有可能拿哪手牌？',
      },
      playOn: [{ seat: 'btn', type: 'call' }],
    },
    {
      id: 'he-bet-the-turn',
      voice: 'plain',
      say: '你跟注，转牌 5♠，我再次下注。',
      scene: {
        ...RANGE_SCENE,
        actions: [
          ...RAISED_AND_CALLED,
          { seat: 'bb', type: 'bet', to: 60 },
          { seat: 'btn', type: 'call' },
          { seat: 'bb', type: 'bet', to: 150 },
        ],
      },
      webb: 'bb',
      ask: {
        kind: 'in-range',
        seat: 'bb',
        hands: [
          ['Ah', 'Kh'],
          ['Qs', 'Ts'],
          ['6c', '4c'],
        ],
        prompt: '现在呢？',
      },
      playOn: [{ seat: 'btn', type: 'call' }],
      aside: '连续两次下注后，大多数没中的牌都能排除。剩下的是对子和有潜力的听牌。',
    },
    {
      id: 'the-river-bet',
      voice: 'plain',
      say: '河牌 2♥，我下注 330。现在只考虑会这样下注的牌。',
      scene: {
        ...RANGE_SCENE,
        actions: [
          ...RAISED_AND_CALLED,
          { seat: 'bb', type: 'bet', to: 60 },
          { seat: 'btn', type: 'call' },
          { seat: 'bb', type: 'bet', to: 150 },
          { seat: 'btn', type: 'call' },
          { seat: 'bb', type: 'bet', to: 330 },
        ],
      },
      webb: 'bb',
      ask: { kind: 'river-call', seat: 'bb', prompt: '跟注还是弃牌？' },
    },
    {
      id: 'the-habit',
      voice: 'webb',
      say: '先从宽范围开始，每次有人行动就排除一部分可能。',
      scene: { ...RANGE_SCENE, actions: RAISED_AND_CALLED },
      webb: 'bb',
    },
  ],
}

/**
 * Level 5: bluffing.
 *
 * Why a bluff works (they fold a better hand), what it has to achieve
 * (`breakevenFolds`, the bet-sizing guide's number) and which hand to do it
 * with (the one that cannot win a showdown against the range, counted through
 * the calling-the-river pack's model).
 */
const BLUFF_SCENE = {
  heroSeat: 'btn',
  hero: ['6h', '5h'],
  board: ['Kh', '7h', '2c', 'Js', '9c'],
} as const

/** Checked all the way to you on the river. */
const CHECKED_TO_THE_RIVER: SceneAction[] = [
  ...CHECKED_TO_THE_TURN,
  { seat: 'bb', type: 'check' },
  { seat: 'btn', type: 'check' },
  { seat: 'bb', type: 'check' },
]

const BLUFFING: Lesson = {
  id: 'bluffing',
  title: '诈唬',
  blurb: '弱牌怎样靠下注获胜？对手多久得弃一次？用什么牌最好？',
  practice: RIVER_PACK_ID,
  seed: 20_260_929,
  membersOnly: true,
  beats: [
    {
      id: 'nobody-is-fooled',
      voice: 'webb',
      say: '用弱牌下注，让更好的牌弃牌，这就是诈唬。',
      scene: { ...BLUFF_SCENE, actions: CHECKED_TO_THE_RIVER },
      webb: 'bb',
    },
    {
      id: 'the-missed-draw',
      voice: 'plain',
      say: '红桃没来。你只有 6 高，摊牌几乎赢不了。',
      scene: { ...BLUFF_SCENE, actions: CHECKED_TO_THE_RIVER },
      webb: 'bb',
      ask: { kind: 'bluff-price', bet: 55, prompt: '向 110 的底池下注 55，我至少要多常弃牌？' },
      playOn: [
        { seat: 'btn', type: 'bet', to: 55 },
        { seat: 'bb', type: 'fold' },
      ],
      aside: '我弃牌了。诈唬的价值来自对手弃牌的可能性，也就是弃牌率带来的收益。',
    },
    {
      id: 'bigger-bets',
      voice: 'plain',
      say: '下注越大，对手越可能弃牌，但失败也更贵。',
      scene: { ...BLUFF_SCENE, actions: CHECKED_TO_THE_RIVER },
      webb: 'bb',
      ask: { kind: 'bluff-price', bet: 110, prompt: '满池下注 110，我的弃牌率至少要多少？' },
      aside: '一半。同样的底池，每多投一枚筹码，都要能换来更高的弃牌率。',
    },
    {
      id: 'which-hand',
      voice: 'plain',
      say: '换成下面两手牌，哪手更适合诈唬？',
      scene: { ...BLUFF_SCENE, actions: CHECKED_TO_THE_RIVER },
      webb: 'bb',
      ask: {
        kind: 'better-bluff',
        seat: 'bb',
        hands: [
          ['6h', '5h'],
          ['8s', '8d'],
        ],
        prompt: '用哪手牌诈唬更好？',
      },
      aside: '拿一对 8 下注，弱牌会弃，强牌会跟。过牌还有机会赢，别浪费摊牌价值。',
    },
    {
      id: 'the-caller',
      voice: 'webb',
      say: '诈唬的另一面是抓诈唬。接下来面对十次河牌下注，试试你的判断。',
      scene: { ...BLUFF_SCENE, actions: CHECKED_TO_THE_RIVER },
      webb: 'bb',
    },
  ],
}

/**
 * Level 5: the regulars.
 *
 * What the cast at the low tables actually do, and only that. Every trait is a
 * dial on the character (config/cast.ts `delta`) that the AI reads
 * (lib/poker/ai/policy.ts), every answer is the dials compared at the Pub
 * (lib/lessons/regulars.ts), and tests/lessons.test.ts pins each claim to its
 * dial and re-measures the direction in simulated play. Measured over 5,000
 * simulated hands at the Pub (2026-09-24): Doris put chips in before the flop
 * 38% of the time and Marge 23%; with nothing, checked to, Frank bet 10% and
 * everyone else 4–6%. Ted's lower aggression moved nothing measurable, so the
 * lesson says nothing about Ted.
 */
const REGULARS_TABLE = { utg: 'doris', mp: 'frank', co: 'marge', sb: 'priya' } as const

const REGULARS_ROOM = 'pub'

const THE_REGULARS: Lesson = {
  id: 'the-regulars',
  title: '牌桌常客',
  blurb: '看看低额桌的熟面孔在打法上有哪些不同。',
  practice: RIVER_PACK_ID,
  seed: 20_260_930,
  membersOnly: true,
  beats: [
    {
      id: 'written-down',
      voice: 'webb',
      say: '人人都有习惯，常客的习惯恰好都写在了代码里。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
    },
    {
      id: 'the-dials',
      voice: 'plain',
      say: 'Pip 是开源的。每位常客在牌桌基础策略上都有自己的偏好。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
      labels: false,
    },
    {
      id: 'loosest',
      voice: 'plain',
      say: '从翻牌前开始。有人什么牌都爱玩，有人只等好牌。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
      ask: {
        kind: 'which-regular',
        trait: 'loose',
        among: ['doris', 'marge', 'priya'],
        room: REGULARS_ROOM,
        prompt: '谁入池最频繁？',
      },
      aside: '多丽丝的范围很宽。她一入池，你的强牌就能领先更多组合。',
    },
    {
      id: 'tightest',
      voice: 'plain',
      say: '再看另一个极端。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
      ask: {
        kind: 'which-regular',
        trait: 'tight',
        among: ['doris', 'frank', 'marge'],
        room: REGULARS_ROOM,
        prompt: '谁在翻牌前弃牌最多？',
      },
      aside: '玛吉入池的门槛比别人高，她愿意玩就值得警惕。',
    },
    {
      id: 'the-bluffer',
      voice: 'plain',
      say: '再看空气牌。前面都过牌了，轮到一个什么也没中的人。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
      ask: {
        kind: 'which-regular',
        trait: 'bluffs',
        among: ['frank', 'marge', 'priya'],
        room: REGULARS_ROOM,
        prompt: '谁最常在这里下注？',
      },
      aside: '弗兰克最爱诈唬，可他拿空气牌时多数时候也会过牌。爱诈唬不代表总在诈唬。',
    },
    {
      id: 'what-it-is-not',
      voice: 'plain',
      say: '这些只是倾向。多丽丝多数时候照样弃牌，弗兰克没中也常过牌。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
    },
    {
      id: 'read-the-table',
      voice: 'webb',
      say: '下次遇到河牌下注，记得看对手是谁。接下来练十手。',
      scene: { heroSeat: 'btn', hero: ['Qs', 'Jd'] },
      webb: 'bb',
      cast: REGULARS_TABLE,
    },
  ],
}

export const LESSONS: readonly Lesson[] = [
  STARTING_HANDS,
  POSITION,
  OUTS,
  POT_ODDS,
  STACK_SIZES,
  RANGES,
  BLUFFING,
  THE_REGULARS,
]

/** The Position lesson's id, and its route is `/game/lessons/${POSITION_LESSON_ID}`. */
export const POSITION_LESSON_ID = 'position' satisfies LessonId

/** A lesson by id, or a failure: an unknown id is a route that should not exist. */
export function lessonById(id: string): Lesson {
  const lesson = LESSONS.find((entry) => entry.id === id)
  if (!lesson) throw new Error(`No lesson "${id}". Add one to config/lessons.ts`)
  return lesson
}

/**
 * May this player take this lesson? One function for the shelf and the screen,
 * like `canPlayDrill`, so the two cannot disagree. `member` is `useEntitlement()`.
 */
export function canTakeLesson(lesson: Lesson, member: boolean): boolean {
  return included(lesson, member)
}

/**
 * Where a tap on a locked lesson goes: `/membership`, opened on "Lessons with
 * Webb" and naming the lesson, the way a drill's tap names its kind
 * (`membershipForDrill`). The feature's blurb covers eight lessons; this says
 * which one was tapped (`tappedLesson`).
 */
export function membershipForLesson(id: LessonId): string {
  return `${membershipFor('lessons')}&lesson=${encodeURIComponent(id)}`
}

/**
 * The paid lesson a `/membership?for=lessons&lesson=<id>` names, or null for
 * anything else: a free lesson, another feature, or a typed URL.
 */
export function tappedLesson(search: string): Lesson | null {
  const params = new URLSearchParams(search)
  if (params.get('for') !== 'lessons') return null
  const lesson = LESSONS.find((entry) => entry.id === params.get('lesson'))
  return lesson?.membersOnly ? lesson : null
}

/** How many times a lesson stops to ask you something: its beats with a question. */
export function lessonQuestions(lesson: Lesson): number {
  return lesson.beats.filter((beat) => beat.ask).length
}

// --- the course -------------------------------------------------------------

/**
 * One thing on the shelf.
 *
 * - `tour`: the free three-minute tour at /tutorial.
 * - `guide`: a written guide or quick answer under /learn — always free, on
 *   every level, because reading is never the membership (docs/membership.md).
 *   Every page in LEARN_GUIDES is on the course exactly once; with the guides
 *   grid gone from /learn, this is the only link to them from the site.
 * - `lesson`: a lesson in {@link LESSONS}; it carries its own flag.
 * - `drill`: a drill kind, practice for the level; it carries its own flag.
 * - `planned`: something the course will teach and that does not exist. It has
 *   no link and no flag, and the shelf says "Not built yet" — never "coming
 *   with the membership", which would be selling it.
 */
export type CourseItem =
  | { kind: 'tour' }
  | { kind: 'guide'; slug: string }
  | { kind: 'lesson'; id: LessonId }
  | { kind: 'drill'; id: DrillKindId }
  | { kind: 'planned'; title: string }

export interface CourseLevel {
  level: 1 | 2 | 3 | 4 | 5
  title: string
  /** One line: what the level teaches. */
  blurb: string
  items: readonly CourseItem[]
}

/**
 * The five levels. Level 1 is free and made entirely of things that already
 * existed free; the rest are the membership's, and hold what is built today
 * alongside what is not, honestly labelled.
 */
export const COURSE: readonly CourseLevel[] = [
  {
    level: 1,
    title: '初识扑克',
    blurb: '行动顺序、牌型大小与公共牌。',
    items: [
      { kind: 'tour' },
      { kind: 'guide', slug: 'hand-rankings' },
      { kind: 'guide', slug: 'how-to-play-texas-holdem' },
      { kind: 'guide', slug: 'three-pair-in-texas-holdem' },
      { kind: 'drill', id: 'whats-your-hand' },
      { kind: 'drill', id: 'which-hand-wins' },
    ],
  },
  {
    level: 2,
    title: '选择起手牌',
    blurb: '哪些底牌能玩，为什么位置和牌力同样重要。',
    items: [
      { kind: 'guide', slug: 'starting-hands' },
      { kind: 'guide', slug: 'position' },
      { kind: 'lesson', id: 'starting-hands' },
      { kind: 'lesson', id: 'position' },
      { kind: 'drill', id: OPEN_PACK_ID },
    ],
  },
  {
    level: 3,
    title: '计算赔率',
    blurb: '补牌、底池赔率、河牌跟注和价值下注。',
    items: [
      { kind: 'guide', slug: 'pot-odds' },
      { kind: 'guide', slug: 'bet-sizing' },
      { kind: 'guide', slug: 'how-often-do-you-flop-a-set' },
      { kind: 'lesson', id: 'outs' },
      { kind: 'lesson', id: 'pot-odds' },
      { kind: 'drill', id: 'which-five-play' },
      { kind: 'drill', id: 'count-your-outs' },
      { kind: 'drill', id: 'hand-strength' },
      { kind: 'drill', id: 'pot-odds' },
      { kind: 'drill', id: RIVER_PACK_ID },
      { kind: 'drill', id: BET_PACK_ID },
    ],
  },
  {
    level: 4,
    title: '锦标赛',
    blurb: '计算筹码深度，判断何时该全下或弃牌。',
    items: [
      { kind: 'lesson', id: 'stack-sizes' },
      { kind: 'drill', id: SHOVE_PACK_ID },
    ],
  },
  {
    level: 5,
    title: '读懂对手',
    blurb: '推断范围、选择诈唬时机、识别常客的习惯。',
    items: [
      { kind: 'lesson', id: 'ranges' },
      { kind: 'lesson', id: 'bluffing' },
      { kind: 'lesson', id: 'the-regulars' },
    ],
  },
]

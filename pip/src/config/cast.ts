// The cast — Pip's fixed troupe of opponents. Characters, not random names:
// each has a face (a fixed avatar spec), a one-line bio, a home range on the
// ladder, and a small personality nudge over the venue's AI profile. The venue
// sets the difficulty band (skill stays venue-owned — see docs/venues.md); the
// character sets the flavour. See docs/cast.md for the voice and how to add one.
//
// The one exception to "the venue owns difficulty" is a guest invited by name
// to a table the player built, who brings their home rung with them when it is
// the harder of the two. It is a one-way door — upward only — and `profileFor`
// below is where it happens.

import type { AvatarSpec } from '@/lib/avatar'
import type { AiProfile, Habit } from '@/lib/poker/ai/policy'
import { VENUES, type Venue } from './venues'

/** Where on the ladder a character plays, by buy-in. */
export type CastBand = 'low' | 'mid' | 'high'

export interface CharacterLines {
  /** Sitting down at the table. */
  seat: readonly string[]
  /** Winning a big pot. */
  win: readonly string[]
  /** Busting out of the tournament. */
  bust: readonly string[]
  /**
   * Waiting on the home screen with a standing challenge. One line, not an
   * array: the other three rotate because you sit at those tables over and
   * over, while a challenger appears once, so a second line would be seen by
   * almost nobody.
   *
   * Optional on the type and required by the gate: `tests/challenge.test.ts`
   * fails if any *challengeable* character lacks one. Making it required here
   * instead would mean inventing invitations for Ray, Pearl and Sable, who are
   * pinned to a venue and can never appear as a challenger: dead copy in the
   * one file that is pure voice.
   */
  challenge?: string
  /**
   * The table has noticed the player bets nearly every hand, and this
   * character just won a showdown off them. Optional, like `challenge`: only
   * some characters have something to say about it.
   */
  read?: readonly string[]
  /**
   * Sitting down on a quiet or a loud night (`Form`), in place of `seat`.
   * Optional and rare: a hint for whoever is paying attention, not a label.
   */
  quiet?: readonly string[]
  loud?: readonly string[]
}

export type Experience = 'new' | 'casual' | 'regular' | 'expert'
export type Motive = 'fun' | 'company' | 'curious' | 'compete'
export interface Character {
  leisure?: { level: Experience; motive: Motive }
  id: string
  name: string
  /** One line, venue-tagline register: short, dry, affectionate. */
  bio: string
  avatar: AvatarSpec
  /** Ladder bands they frequent (ignored when `only` pins them). */
  bands: readonly CastBand[]
  /** Pin a character to specific venues (the Kitchen host, the Vault boss). */
  only?: readonly string[]
  /** Personality nudges over the venue's AiProfile. Never touches skill. */
  delta?: Partial<Pick<AiProfile, 'tightness' | 'aggression' | 'bluff'>>
  /**
   * The habit their bio already describes, played at every table they sit at
   * (see `Habit` in lib/poker/ai/policy). The thing a regular would learn about
   * them and use against them.
   */
  habit?: Habit
  /** Rare table talk — one quiet line, heavily rationed (see store/game). */
  lines: CharacterLines
}

const av = (seed: string, backgroundColor: string): AvatarSpec => ({
  seed: `pip-cast-${seed}`,
  backgroundColor,
})

export const CAST: readonly Character[] = [
  // --- the low tables: the Garage, the Pub, the Pool Hall and friends -------
  {
    id: 'doris',
    leisure: { level: 'new', motive: 'company' },
    name: '多丽丝',
    bio: '自备饼干，发什么牌都要玩。',
    avatar: av('doris', 'ffd5dc'),
    bands: ['low'],
    delta: { tightness: -0.2, aggression: -0.1 },
    lines: {
      seat: ['多丽丝坐好，打开了饼干盒。', '多丽丝笑道：“亲爱的，算我一个。”'],
      win: ['“新手运气好。”多丽丝第九次这么说。', '多丽丝收筹码像拢饼干屑一样利索。'],
      bust: ['“得，回家的车费没了。”', '多丽丝回家喂猫去了。'],
      challenge: '多丽丝倒了两杯茶，给你留了一杯。',
      read: ['“亲爱的，你可真爱下注。”'],
    },
  },
  {
    id: 'frank',
    leisure: { level: 'new', motive: 'fun' },
    name: '弗兰克',
    bio: '发誓从没诈唬过。连这句也是诈唬。',
    avatar: av('frank', 'b6e3f4'),
    bands: ['low'],
    delta: { bluff: 0.12, aggression: 0.1 },
    lines: {
      seat: ['弗兰克迟到十分钟，又说堵车。'],
      quiet: ['弗兰克保证今晚老老实实打牌。'],
      loud: ['弗兰克连说两遍：“今晚手气不错。”'],
      win: ['“说了我有牌。”其实他什么都没有。', '弗兰克一脸诚恳地收走了筹码。'],
      bust: ['弗兰克嘟囔着牌有问题，走了。', '“就一张牌坏了事。”其实不止一张。'],
      challenge: '“单挑，别耍花样。”最爱耍花样的就是他。',
      read: ['“论诈唬，你比我还勤快。”他倒是懂行。'],
    },
  },
  {
    id: 'marge',
    leisure: { level: 'casual', motive: 'curious' },
    name: '玛吉',
    bio: '只等一对 A，有时还真能等到。',
    avatar: av('marge', 'd1f4d0'),
    bands: ['low'],
    delta: { tightness: 0.2, aggression: -0.1 },
    lines: {
      seat: ['玛吉点了杯柠檬水，准备动真格。', '玛吉叠好外套，接着连弃六手。'],
      win: ['玛吉敲了两下桌子。这是最高赞赏。', '“要有耐心。”玛吉慢悠悠地码着筹码。'],
      bust: ['玛吉敲敲桌子，回家了。', '玛吉走得和来时一样淡定。'],
      challenge: '玛吉等了一晚上，希望等来的是你。',
      read: ['玛吉一直在等。你还是下注了。她真有牌。'],
    },
  },
  {
    id: 'benny',
    leisure: { level: 'new', motive: 'curious' },
    name: '本尼',
    bio: '教学视频全看了，懂了一部分。',
    avatar: av('benny', 'f4e7b6'),
    bands: ['low'],
    delta: { aggression: 0.2, bluff: 0.04 },
    lines: {
      seat: ['本尼学着视频里的样子摆弄筹码。', '还没过一分钟，本尼就聊起了“范围”。'],
      win: ['“标准打法。”本尼说。其实一点也不标准。', '本尼赢了一手，立刻更新了表格。'],
      bust: ['本尼回家重看第四集去了。', '“这算冤家牌吧？”本尼不太确定。'],
      challenge: '本尼研究出了一套对付你的打法，想单挑试试。',
      read: ['“我看过专门讲你这种打法的视频。”'],
    },
  },
  {
    id: 'priya',
    leisure: { level: 'regular', motive: 'compete' },
    name: '普丽娅',
    bio: '一小时说三个字，字字当真。',
    avatar: av('priya', 'c0aede'),
    bands: ['low', 'mid'],
    delta: { tightness: 0.1, aggression: 0.1 },
    lines: {
      seat: ['普丽娅点头打了招呼，再没说话。', '普丽娅坐下，观察，等待。'],
      win: ['普丽娅没说话，筹码替她说了。', '普丽娅只说了一声：“谢谢。”'],
      bust: ['“好牌。”普丽娅是真心的。', '普丽娅一言不发地走了，倒也挺有礼貌。'],
      challenge: '普丽娅指了指空椅子。邀请就这么简单。',
      read: ['“太频繁了。”普丽娅说。'],
    },
  },
  {
    id: 'gus',
    leisure: { level: 'casual', motive: 'compete' },
    name: '格斯',
    bio: '这里是他的车库。他可不想输给你。',
    avatar: av('gus', 'ffdfbf'),
    bands: ['low'],
    delta: { tightness: -0.12 },
    lines: {
      seat: ['格斯又拖来一把折叠椅：“还能坐一个。”', '格斯扫掉桌布上的木屑。哪有什么桌布。'],
      win: ['“我的地盘我做主。”格斯笑着收走筹码。', '格斯一赢就开始帮大家重新码筹码。'],
      bust: ['格斯又去找折叠椅了。', '“走的时候记得锁门。”格斯说。'],
      challenge: '“我的车库，我的桌子，我的椅子。坐吧。”',
    },
  },
  {
    id: 'sofia',
    leisure: { level: 'regular', motive: 'fun' },
    name: '索菲娅',
    bio: '打台球的间隙来两手，两张桌上都很准。',
    avatar: av('sofia', 'b6e3f4'),
    bands: ['low', 'mid'],
    delta: { bluff: 0.08, aggression: 0.05 },
    lines: {
      seat: ['索菲娅给用不上的球杆擦了擦巧粉。', '索菲娅把球杆往椅子上一靠，占好了座。'],
      win: ['索菲娅两次反弹，稳稳收下底池。', '“我早说了。”她确实说过，就是声音小。'],
      bust: ['索菲娅耸耸肩，摆好下一局台球。', '索菲娅已在隔壁球桌瞄准远台。'],
      challenge: '索菲娅摆好了球，让你开球。',
    },
  },
  {
    id: 'ted',
    leisure: { level: 'casual', motive: 'company' },
    name: '泰德',
    bio: '吧台有他的专座，真刻着名字。',
    avatar: av('ted', 'd1f4d0'),
    bands: ['low'],
    delta: { aggression: -0.15 },
    lines: {
      seat: ['泰德端着啤酒过来了。这可不是第一杯。', '泰德又问了一遍盲注是多少。'],
      win: ['泰德举杯：“敬扑克！”', '泰德赢了，买包薯片犒劳自己。'],
      bust: ['泰德宣布飞镖更好玩，然后走了。', '“下周老时间。”泰德毫不在意。'],
      challenge: '泰德买了两杯啤酒，正缺个人。',
    },
  },
  {
    id: 'astrid',
    leisure: { level: 'casual', motive: 'fun' },
    name: '阿斯特丽德',
    bio: '第四杯咖啡了。管用吗？也许吧。',
    avatar: av('astrid', 'c0aede'),
    bands: ['low', 'mid'],
    delta: { aggression: 0.12, bluff: 0.03 },
    lines: {
      seat: ['阿斯特丽德带了个巨大的保温杯。', '她看了眼时间，皱皱眉，还是坐下了。'],
      win: ['阿斯特丽德又喝了杯咖啡庆祝。', '“睡觉就等于弃牌。”她边说边码筹码。'],
      bust: ['阿斯特丽德觉得，严格来说该睡了。', '咖啡劲儿一过，她就走了。'],
      challenge: '第五杯咖啡下肚，她决定找你过招。',
    },
  },

  // --- the mid tables: the Card Room up the Riverboat ------------------------
  {
    id: 'vivienne',
    leisure: { level: 'regular', motive: 'compete' },
    name: '薇薇安',
    bio: '打位置像下国际象棋，开局就有讲究。',
    avatar: av('vivienne', 'c0aede'),
    bands: ['mid'],
    delta: { tightness: 0.12, aggression: 0.1 },
    habit: 'positional',
    lines: {
      seat: ['薇薇安特意坐到了庄家左手边。', '薇薇安放好外套，定下了规矩。'],
      win: ['“位置。”薇薇安像在自言自语。', '薇薇安收底池像收房租一样自然。'],
      bust: ['薇薇安优雅地来，又优雅地走。', '“打得好。”薇薇安有几分真心。'],
      challenge: '“单挑有一半时间占位置优势。我喜欢。”',
      read: ['薇薇安悄悄记下了你的下注频率。'],
    },
  },
  {
    id: 'carlos',
    leisure: { level: 'regular', motive: 'company' },
    name: '卡洛斯',
    bio: '市中心每位荷官，他都叫得出名字。',
    avatar: av('carlos', 'ffdfbf'),
    bands: ['mid'],
    lines: {
      seat: ['卡洛斯一路挥手，跟全场打了招呼。', '卡洛斯问起荷官的孩子。这里没有荷官。'],
      win: ['卡洛斯给想象中的荷官留了小费。', '“市中心的好运气！”卡洛斯笑开了花。'],
      bust: ['卡洛斯已经在发消息约下一桌了。', '卡洛斯还是留了小费。习惯了。'],
      challenge: '卡洛斯跟全城说要和你单挑。别让他丢脸。',
    },
  },
  {
    id: 'jun',
    leisure: { level: 'regular', motive: 'compete' },
    name: '阿俊',
    bio: '在码头上班，桌上桌下都拿赏金。',
    avatar: av('jun', 'b6e3f4'),
    bands: ['mid'],
    delta: { aggression: 0.15 },
    lines: {
      seat: [
        '阿俊捏响了指关节。习惯而已，别紧张。',
        '阿俊先看出口，再看底牌。',
        '阿俊放下筹码，没一件是易碎品。',
        '阿俊挽起袖子，接着上班。',
      ],
      win: ['阿俊像装货一样，转眼就把筹码码好了。', '“货到付款。”阿俊说。'],
      bust: ['退潮了，阿俊提前下班。', '阿俊点了下头，开船走人。'],
      challenge: '阿俊的小本子上写着你的名字，名单很短。',
    },
  },
  {
    id: 'mo',
    leisure: { level: 'regular', motive: 'fun' },
    name: '老莫',
    bio: '翻牌跟，转牌打，输了怪河牌。',
    avatar: av('mo', 'd1f4d0'),
    bands: ['mid'],
    delta: { bluff: 0.12 },
    habit: 'barreler',
    lines: {
      seat: ['老莫照例最后一个上船。', '老莫舔舔手指试风向。这里是室内。'],
      win: ['“河牌自有安排。”老莫说。', '老莫一把接一把地往回捞筹码。'],
      bust: ['老莫嘟囔了句船上的行话，下船了。', '“走错河了。”老莫倒是想得开。'],
      challenge: '“来一手。河牌欠我的，正好你在。”',
      read: ['“每轮都打啊？咱俩还真像。”'],
    },
  },
  {
    id: 'elaine',
    leisure: { level: 'regular', motive: 'compete' },
    name: '伊莱恩',
    bio: '拆车厂老板，最拿手的是拆你的筹码。',
    avatar: av('elaine', 'ffd5dc'),
    bands: ['mid'],
    delta: { aggression: 0.12, tightness: -0.1 },
    lines: {
      seat: ['伊莱恩在桌上摆了个厨房计时器。', '还没发牌，伊莱恩就挽起了袖子。'],
      win: ['伊莱恩的计时器准点响了。', '“下一位。”伊莱恩飞快地码着筹码。'],
      bust: ['伊莱恩一走，远处响起了引擎声。', '伊莱恩收起计时器：“二十分钟后见。”'],
      challenge: '伊莱恩已经开始计时，留给你的时间不多。',
    },
  },
  {
    id: 'dmitri',
    leisure: { level: 'regular', motive: 'curious' },
    name: '德米特里',
    bio: '能算到四轮之后，偶尔算的是另一手牌。',
    avatar: av('dmitri', 'f4e7b6'),
    bands: ['mid'],
    delta: { tightness: 0.18 },
    habit: 'trapper',
    lines: {
      seat: ['德米特里把眼镜擦了两遍。', '德米特里先按面额码筹码，再按心情重排。'],
      win: ['“不出所料。”他明显松了口气。', '德米特里允许自己轻轻点了下头。'],
      bust: ['德米特里要了牌局记录，准备回去复盘。', '“有趣。”德米特里的意思是心痛。'],
      challenge: '德米特里算出了结局，想找你验算。',
      read: ['德米特里一直在数你下了多少次注，特意提醒你。'],
    },
  },
  {
    id: 'rosa',
    leisure: { level: 'casual', motive: 'curious' },
    name: '罗莎',
    bio: '翻牌跟，转牌跟，你诈唬她也跟。',
    avatar: av('rosa', 'ffd5dc'),
    bands: ['mid'],
    delta: { tightness: -0.15, aggression: -0.15 },
    habit: 'caller',
    lines: {
      seat: ['罗莎一坐下，就像从没离开过。', '罗莎不慌不忙地把筹码摞成了高塔。'],
      win: ['罗莎早知道你没牌。', '“嗯。”罗莎收下了筹码。'],
      bust: ['罗莎给全桌鼓了掌，起身告辞。', '罗莎留下那座筹码塔，权当纪念。'],
      challenge: '罗莎不信你有牌。她从来都不信。',
      read: ['罗莎早就不信你的下注了。'],
    },
  },

  // --- the high tables: the Penthouse to the Main Event ----------------------
  {
    id: 'laurent',
    leisure: { level: 'expert', motive: 'curious' },
    name: '洛朗',
    bio: '家底深厚，耐心更深。',
    avatar: av('laurent', 'b6e3f4'),
    bands: ['high'],
    delta: { tightness: 0.18, aggression: -0.02 },
    lines: {
      seat: ['洛朗的表比奖金还贵。', '洛朗什么都没点，他自带一身沉静。'],
      win: ['洛朗点点头，仿佛一切早已注定。', '洛朗收下底池，神色像在看天气。'],
      bust: ['洛朗不动声色地向你道贺。', '“倒也新鲜。”洛朗说完便走。'],
      challenge: '洛朗腾出了整个晚上，但他觉得用不了那么久。',
    },
  },
  {
    id: 'ingrid',
    leisure: { level: 'expert', motive: 'compete' },
    name: '英格丽',
    bio: '在蒙特卡洛赢过两次冠军，又输回去一次。',
    avatar: av('ingrid', 'ffdfbf'),
    bands: ['high'],
    lines: {
      seat: ['英格丽朝荷官方向送了个飞吻。', '英格丽坐下时就像在拍封面。'],
      win: ['英格丽优雅地收下了筹码。', '“再来。”英格丽对那副牌说。'],
      bust: ['“摩纳哥在等我。”英格丽毫不在意。', '她一走，整桌人的穿着都显得随便了。'],
      challenge: '“就咱俩。我以前也不是没输过。”',
    },
  },
  {
    id: 'webb',
    leisure: { level: 'expert', motive: 'curious' },
    name: '韦伯',
    bio: '他写了本扑克书，其他职业玩家负责写书评。',
    avatar: av('webb', 'd1f4d0'),
    bands: ['high'],
    delta: { tightness: 0.08, aggression: 0.05 },
    lines: {
      seat: ['韦伯打量牌桌，像在读一本初版书。', '韦伯翻过看不见的书页，交了盲注。'],
      win: ['韦伯在空气中写了条批注。', '“第六章。”韦伯边说边收下底池。'],
      bust: ['“波动而已。”韦伯说得颇有感情。', '韦伯合上了今晚这本书。'],
      challenge: '韦伯有一章没写完，他觉得你是主角。',
      read: ['“第九章，每轮都下注。值得一读。”'],
    },
  },
  {
    id: 'kenji',
    leisure: { level: 'expert', motive: 'compete' },
    name: '健二',
    bio: '三条金手链，第三条睡觉也戴着。',
    avatar: av('kenji', 'f4e7b6'),
    bands: ['high'],
    delta: { aggression: 0.12 },
    lines: {
      seat: ['健二把筹码码得整整齐齐。', '健二扶正了一枚没人注意到的筹码。'],
      win: ['健二的筹码塔又多了一座。', '健二赢了，原来的筹码一摞都没动。'],
      bust: ['健二微微鞠躬，消失在夜色里。', '健二离开时，每摞筹码一样高。讲究。'],
      challenge: '健二码好了两份筹码，其中一份是你的。',
      read: ['健二看够了你的下注，决定不再弃牌。'],
    },
  },
  {
    id: 'celeste',
    leisure: { level: 'expert', motive: 'compete' },
    name: '塞莱斯特',
    bio: '你在决赛桌见过她。她没见过你。',
    avatar: av('celeste', 'c0aede'),
    bands: ['high'],
    delta: { bluff: 0.06, aggression: 0.05 },
    lines: {
      seat: ['塞莱斯特戴着墨镜，头也没抬。', '她一坐下，灯光仿佛都暗了几分。'],
      win: ['塞莱斯特赢得像走了个过场。', '塞莱斯特目不转睛，伸手收走筹码。'],
      bust: ['塞莱斯特摘下墨镜，向你致意。', '她一走，镜头习惯性地跟了上去。'],
      challenge: '她终于抬眼看你了。别让她失望。',
    },
  },
  {
    id: 'sal',
    leisure: { level: 'expert', motive: 'fun' },
    name: '大萨尔',
    bio: '大底池全凭直觉，偏偏直觉很准。',
    avatar: av('sal', 'ffdfbf'),
    bands: ['high'],
    delta: { tightness: -0.18, aggression: 0.1 },
    lines: {
      seat: ['人还没到，萨尔的笑声先到了。', '大萨尔挤进椅子：“到家了。”'],
      win: ['大萨尔一笑，筹码也跟着响。', '“感觉对了。”他的感觉一向准。'],
      bust: ['大萨尔抬了抬帽檐：“小子，这才叫扑克。”', '没人讲笑话，大萨尔还是笑着走了。'],
      challenge: '这一手大萨尔有预感。他总有预感。',
      read: ['萨尔早料到你会这么打。'],
    },
  },
  // Four who travel with a style and nothing else (2026-12-07): the style is
  // the whole character, so the bio names it.
  {
    id: 'noor',
    leisure: { level: 'expert', motive: 'curious' },
    name: '半池努尔',
    bio: '下注从不超过半池，次数却比别人多一倍。',
    avatar: av('noor', 'd1f4d0'),
    bands: ['high'],
    habit: 'smallBall',
    lines: {
      seat: ['努尔把筹码分成小小的几摞。', '努尔点了半份餐，配一整壶茶。'],
      win: ['努尔一点点攒，最后全归她了。', '“小底池。”努尔说。其实一点也不小。'],
      bust: ['努尔的小注撞上了一记大注。', '努尔留下少许小费，没留地址。'],
      challenge: '努尔有个小提议。开始时总是小的。',
    },
  },
  {
    id: 'lucan',
    leisure: { level: 'expert', motive: 'fun' },
    name: '卢坎',
    bio: '别人加注他从不平跟，大概以为那样犯规。',
    avatar: av('lucan', 'b6e3f4'),
    bands: ['high'],
    habit: 'threeBettor',
    lines: {
      seat: ['卢坎一坐下，先把椅子调高了一寸。', '还没人加注，卢坎已备好再加注的筹码。'],
      win: ['卢坎又加了回去。这次他真有牌。', '“再来。”卢坎说着收下底池。'],
      bust: ['卢坎再加注，正中对手下怀。', '卢坎离场也和打牌一样，阵仗够大。'],
      challenge: '卢坎听说你加注了，他想接招。',
    },
  },
  {
    id: 'zofia',
    leisure: { level: 'expert', motive: 'compete' },
    name: '佐菲娅',
    bio: '你刚看透她，她已经知道了。',
    avatar: av('zofia', 'ffd5dc'),
    bands: ['high'],
    delta: { bluff: 0.06, aggression: 0.05 },
    habit: 'shifter',
    lines: {
      seat: ['佐菲娅在看谁盯着她。', '佐菲娅第一小时演给人看，第二小时才开始赢。'],
      win: ['这回她真有牌。妙就妙在这里。', '“你对我的判断很准。昨天的我。”'],
      bust: ['佐菲娅晚了一手才换打法。', '佐菲娅留给你一条线索。已经过时了。'],
      challenge: '佐菲娅知道你怎么看她，想当面聊聊。',
    },
  },
  {
    id: 'thabo',
    leisure: { level: 'expert', motive: 'compete' },
    name: '大筹码塔博',
    bio: '一出手就超过底池，人如其名。',
    avatar: av('thabo', 'f4e7b6'),
    bands: ['high'],
    delta: { tightness: -0.06, aggression: 0.05 },
    habit: 'overbettor',
    lines: {
      seat: ['塔博带来的筹码，架子都装不下。', '塔博把筹码全推到前面，看看效果。'],
      win: ['塔博下了超池注，没人想看底牌。', '“太多了吗？”塔博边问边收。'],
      bust: ['塔博下了大注，碰上了更大的。', '塔博最后一注最大。果然如此。'],
      challenge: '塔博准备了一记大注，正缺个对手。',
    },
  },

  // --- pinned characters ------------------------------------------------------
  {
    id: 'ray',
    name: '雷叔',
    bio: '厨房小桌的主人，多半时候都希望你赢。',
    avatar: av('ray', 'd1f4d0'),
    bands: ['low'],
    only: ['kitchen'],
    lines: {
      seat: ['雷叔烧上了水。', '雷叔发着牌：“还是老样子。”'],
      win: ['“再来一局？”雷叔已经在洗牌了。', '雷叔赢了，显得有点不好意思。'],
      bust: ['雷叔笑了：“去大显身手吧！”', '“我就知道你行。”雷叔说。'],
    },
  },
  {
    id: 'pearl',
    name: '珀尔',
    bio: '筹码商店的老板，什么都卖，唯独不卖胜算。',
    avatar: av('pearl', 'f4e7b6'),
    bands: ['low'],
    // Pinned to a non-venue: Pearl works the counter, never a table.
    only: ['shop'],
    lines: {
      seat: [
        '珀尔擦着一枚早就干净的筹码。',
        '“随便看看。换了外观，牌还是一样发。”',
        '珀尔把本来就很齐的货架又理了一遍。',
        '“要花钱，当然得花在品味上。”',
      ],
      win: ['“眼光不错。”珀尔替你包好了。'],
      bust: ['珀尔把招牌翻了个面，两面都是营业中。'],
    },
  },
  {
    id: 'vic',
    name: '维克',
    bio: '二十一点荷官，从不评价你的牌。',
    avatar: av('vic', 'b6e3f4'),
    // Pinned, so Vic never turns up as a challenger. That is not tidiness: a
    // challenge is a heads-up poker table and Vic does not play poker, deals
    // to a fixed rule and cannot be beaten by out-playing them. It also keeps
    // the scalp shelf at twenty-two (tests/challenge.test.ts) — a dealer you
    // cannot challenge must not enlarge the collection you are counting.
    bands: ['mid'],
    only: ['blackjack'],
    lines: {
      seat: ['维克理好牌靴，静静等着。', '维克头也不抬地发牌。'],
      win: ['维克付了筹码，一言不发。', '维克推来筹码，手里已在洗牌。'],
      bust: ['维克收走筹码。公事公办。'],
    },
  },
  {
    id: 'sable',
    name: '塞布尔',
    bio: '金库最后一道锁，没人能连续破解两次。',
    avatar: av('sable', 'c0aede'),
    bands: ['high'],
    only: ['vault'],
    delta: { tightness: 0.05, aggression: 0.05 },
    lines: {
      seat: ['塞布尔默默把牌推过来。', '门锁上了，塞布尔开始发牌。'],
      win: ['塞布尔把底池锁进金库。', '塞布尔面无表情。一向如此。'],
      bust: ['塞布尔差点笑了。金库打开了。', '塞布尔起身点头。密码破解成功。'],
    },
  },

  // --- the member tables: after hours, and nobody is going home --------------
  //
  // Pinned to the member tables, which has a consequence worth stating:
  // `rosterFor` returns pinned characters *instead of* the band's regulars, and
  // `draftCast` then tops up from the wider cast when a table seats more than
  // the pins can fill. Three pins at a six-seat table means you always meet one
  // or two of these and the rest are faces you know. That is the intended feel
  // — another room in the same building, not a different game — and it is why
  // there are three of them rather than five.
  //
  // No `challenge` lines: a pinned character can never be drawn as a challenger
  // (`lib/challenge` excludes them the same way it excludes Pearl and Sable),
  // so writing invitations for them would be dead copy in the one file that is
  // pure voice.
  {
    id: 'bev',
    name: '贝芙',
    bio: '打烊后的牌局归她管，从不催人走。',
    avatar: av('bev', 'ffe0b2'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: 0.06, aggression: 0.1 },
    lines: {
      seat: ['贝芙插上门闩，开始发牌。', '“不用急。”贝芙慢慢发牌。'],
      win: ['贝芙收走筹码，给自己续了杯。', '“店里的规矩。”贝芙刚定的。'],
      bust: ['贝芙终于喊停了。停的是她自己。', '贝芙站了起来，门还闩着。'],
    },
  },
  {
    id: 'dez',
    name: '德兹',
    bio: '一下班就上桌。',
    avatar: av('dez', 'b2dfdb'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: -0.1, aggression: 0.06 },
    lines: {
      seat: ['德兹穿着反光背心就坐下了。', '“就玩十分钟。”已经一点半了。'],
      win: ['德兹收起筹码，像领了加班费。', '“够交燃气费了。”可惜是虚拟筹码。'],
      bust: ['德兹看了眼时间，假装很惊讶。', '德兹准备回去睡一整个下午。'],
    },
  },
  {
    id: 'winnie',
    name: '温妮',
    bio: '手里织着毛衣，心里记着每张牌。',
    avatar: av('winnie', 'd7ccc8'),
    bands: ['mid'],
    only: [
      'deepstack-750',
      'deepstack-2000',
      'deepstack-5000',
      'deepstack-15000',
      'deepstack-40000',
      'bigpot',
    ],
    delta: { tightness: 0.15, aggression: -0.06 },
    lines: {
      seat: ['温妮放下织针。就一小会儿。', '这张牌桌还没来，温妮就在了。'],
      win: ['温妮又拿起了织针。', '“你想牌的工夫，我织完两行了。”'],
      bust: ['温妮淡定地收起毛线。', '温妮走时，袖子已经织好了。'],
    },
  },
  {
    // The streak's regular (Will, 2026-10-25): you meet her only at the
    // Regulars' Table, which a 21-day streak opens. Pinned, so she never
    // challenges and is never a scalp — she is the reward, not a target.
    id: 'maud',
    name: '莫德',
    bio: '四十年来每晚都在这桌，回头客她都记得。',
    avatar: av('maud', 'ffd5dc'),
    bands: ['mid'],
    only: ['regulars'],
    lines: {
      seat: ['“来啦，还是老位子。”莫德说。', '莫德已经替你点好了茶。'],
      win: ['“四十年啦，亲爱的。”莫德收起筹码。', '莫德赢了，轻轻拍拍桌面。'],
      bust: ['“明天见。”莫德说。', '莫德挥挥手：“记得常来。”'],
    },
  },
] as const

/** Band by buy-in, so new venues are covered automatically. */
export function bandFor(venue: Venue): CastBand {
  if (venue.buyIn <= 1_500) return 'low'
  if (venue.buyIn <= 25_000) return 'mid'
  return 'high'
}

/** Who plays this venue: pinned characters if any, else the band's regulars. */
export function rosterFor(venue: Venue): Character[] {
  const pinned = CAST.filter((ch) => ch.only?.includes(venue.id))
  if (pinned.length > 0) return pinned
  const band = bandFor(venue)
  return CAST.filter((ch) => !ch.only && ch.bands.includes(band))
}

/** Hardest first, so a character's band is read off the top of their list. */
const BAND_ORDER: readonly CastBand[] = ['high', 'mid', 'low']

/**
 * The rung a character brings with them: **the cheapest room they are a regular
 * in**, out of the hardest band they play.
 *
 * Not the dearest room in that band, which would make every high-band regular
 * the Main Event and flatten the cast into one profile. The entry price of the
 * hardest room somebody is a fixture at is the least the claim on their card
 * can mean, and it is a shipped rung — `tests/ai.test.ts` has already banded
 * it, so nothing here invents a profile or blends two.
 *
 * Only guests at a built table are read through this (`profileFor`). Everywhere
 * else the venue owns difficulty outright, exactly as before.
 */
export function homeRungFor(ch: Character): Venue {
  const band = BAND_ORDER.find((b) => ch.bands.includes(b)) ?? 'low'
  return VENUES.find((venue) => bandFor(venue) === band) ?? VENUES[0]
}

/**
 * Which of two profiles is the harder table to sit at.
 *
 * Returns one of them whole rather than the larger field of each, because a
 * profile assembled out of two is one nothing has ever measured — the same rule
 * `rungFor` follows when it refuses to interpolate between rungs.
 */
function harderOf(a: AiProfile, b: AiProfile): AiProfile {
  return (b.skill ?? 1) > (a.skill ?? 1) ? b : a
}

/**
 * Draw tonight's table: a shuffled slice of the venue's roster, topped up from
 * the wider (unpinned) cast if the roster ever runs short. Pass a seeded rng
 * for a reproducible draw (the Daily Deal does).
 *
 * **Guests get their chairs first and are never drawn for.** Somebody the
 * player named is not a candidate — the whole point of naming them is that they
 * turn up — so they are seated whole and only the chairs left over are dealt
 * from the roster. Their seat *order* is still shuffled, because five guests
 * always arriving in the order they were tapped would make the table read as a
 * list rather than a room.
 */
export function draftCast(
  venue: Venue,
  count: number,
  rng: () => number = Math.random,
): Character[] {
  const draw = (pool: Character[], n: number): Character[] => {
    const copy = [...pool]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy.slice(0, n)
  }
  const invited = (venue.guests ?? [])
    .map((id) => characterById(id))
    .filter((ch): ch is Character => Boolean(ch))
    .slice(0, count)
  const taken = new Set(invited.map((ch) => ch.id))
  const picked = [
    ...invited,
    ...draw(
      rosterFor(venue).filter((ch) => !taken.has(ch.id)),
      count - invited.length,
    ),
  ]
  if (picked.length < count) {
    const have = new Set(picked.map((ch) => ch.id))
    const rest = CAST.filter((ch) => !ch.only && !have.has(ch.id))
    picked.push(...draw(rest, count - picked.length))
  }
  return draw(picked, count)
}

/**
 * Tonight's form: how far a character leans into their own nudges, drawn once
 * per seating. It scales the `delta` and nothing else, so it changes how much,
 * never which way: a quiet Frank still bluffs more than the room, a loud Marge
 * is still the tightest chair at it. Skill, iterations and habit never move.
 */
export type Form = 'quiet' | 'usual' | 'loud'

/** How much of the delta each form plays. */
export const FORM_SCALE: Readonly<Record<Form, number>> = { quiet: 0.4, usual: 1, loud: 1.6 }

/**
 * How often each form turns up. The weighted scale is exactly 1, so every
 * rung's regulars average the same profile they always did
 * (`tests/castForm.test.ts` holds it, clamping included).
 */
export const FORM_WEIGHTS: Readonly<Record<Form, number>> = { quiet: 0.25, usual: 0.5, loud: 0.25 }

const FORMS: readonly Form[] = ['quiet', 'usual', 'loud']

/** Draw a form. Pass a seeded rng for a reproducible table (the Daily does). */
export function formFor(rng: () => number = Math.random): Form {
  let roll = rng()
  for (const form of FORMS) {
    roll -= FORM_WEIGHTS[form]
    if (roll < 0) return form
  }
  return 'usual'
}

/**
 * The seat's AiProfile: the table's, with the character's nudges applied,
 * scaled by tonight's form (`usual` plays the delta as written).
 *
 * **The venue still owns difficulty, with one named exception.** A character
 * invited by name to a built table (`venue.guests`) plays their home rung's
 * profile when that is the harder of the two — so you can sit the sharpest
 * regular in the cast down at a 100-chip table and they play like themselves.
 * It only ever moves upward: `harderOf` cannot return the softer profile, so
 * the old failure this guarded against — the Garage's opponents at the Main
 * Event's price — remains impossible. What a guest buys you is a harder game
 * for the same prize, which is the opposite of an edge.
 *
 * Everyone who was drafted rather than invited plays the venue's own profile,
 * so a table you built and invited nobody to is exactly the ladder rung its
 * price bought, to the object.
 */
export function profileFor(venue: Venue, ch: Character, form: Form = 'usual'): AiProfile {
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
  const base = venue.guests?.includes(ch.id) ? harderOf(venue.ai, homeRungFor(ch).ai) : venue.ai
  const scale = FORM_SCALE[form]
  return {
    ...base,
    tightness: clamp01(base.tightness + (ch.delta?.tightness ?? 0) * scale),
    aggression: clamp01(base.aggression + (ch.delta?.aggression ?? 0) * scale),
    bluff: clamp01(base.bluff + (ch.delta?.bluff ?? 0) * scale),
    habit: ch.habit,
  }
}

export function characterById(id: string): Character | undefined {
  return CAST.find((ch) => ch.id === id)
}

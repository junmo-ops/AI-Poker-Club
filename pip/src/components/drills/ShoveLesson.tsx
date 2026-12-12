'use client'

import { MotionConfig, motion } from 'framer-motion'
import { pct } from '@/config/potOdds'
import { seatById } from '@/config/positions'
import {
  BLINDS,
  SHOVE_SEATS,
  classIndex,
  nashFor,
  rangeShare,
  shoveEv,
} from '@/lib/drills/shoveRange'
import { CardLesson, type LessonCard, Prose } from './CardLesson'

/**
 * The lesson before the shove-or-fold pack: three cards, one idea.
 *
 * **Every number on these cards is the pack's own arithmetic**, run on the
 * worked example as the card draws: the fold chance, the equity when called,
 * the value of the shove, and the Nash ranges by seat. So the lesson cannot
 * quote a figure the pack would then grade differently.
 */

/** The worked example: ace-seven offsuit, on the button, eight big blinds. */
const EXAMPLE = { hand: 'A7o', spot: { seat: 'btn', stack: 8 } } as const

function example() {
  const spot = { ...EXAMPLE.spot }
  return shoveEv(classIndex(EXAMPLE.hand), spot, nashFor(spot).call)
}

const bb = (n: number) => n.toFixed(1).replace(/\.0$/, '')

/** Card one: short means one move. */
function OneMoveCard() {
  return (
    <>
      <div className="flex items-end justify-center gap-5 tabular-nums">
        <Figure label="你的筹码" value={`${EXAMPLE.spot.stack}`} unit="大盲注" />
        <span className="pb-6 text-muted-foreground">所需</span>
        <Figure label="当前底池" value={bb(BLINDS)} unit="大盲注" />
      </div>
      <Prose>
        <p>指南中的起手牌表以 100 个大盲注为基准，开池通常只要 2.5 个大盲注。</p>
        <p>
          只剩 15 个大盲注或更少时，小额加注也要投入很大一部分筹码，因此可以简化为{' '}
          <strong>全下或弃牌</strong>。全下后不会再被迫弃牌，想看牌的对手必须跟注。
        </p>
      </Prose>
    </>
  )
}

function Figure({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <span className="flex flex-col items-center">
      <span className="text-4xl font-semibold tracking-tight">{value}</span>
      <span className="text-2xs text-muted-foreground">{unit}</span>
      <span className="text-2xs text-muted-foreground/70">{label}</span>
    </span>
  )
}

/** Card two: the two ways a shove wins. */
function TwoWaysCard() {
  const value = example()
  const called = 1 - value.foldAll
  return (
    <>
      <div className="space-y-1.5">
        <div className="flex h-10 w-full overflow-hidden rounded-2xl">
          <motion.div
            className="flex items-center justify-center bg-emerald-500 text-xs font-medium text-background"
            initial={{ width: '0%' }}
            animate={{ width: `${value.foldAll * 100}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          >
            全部弃牌 {pct(value.foldAll)}%
          </motion.div>
          <motion.div
            className="flex items-center justify-center border-l-2 border-background bg-foreground/15 text-xs font-medium"
            initial={{ width: '0%' }}
            animate={{ width: `${called * 100}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.1 }}
          >
            被跟注 {pct(called)}%
          </motion.div>
        </div>
        <div className="flex justify-between text-2xs text-muted-foreground">
          <span>+{bb(BLINDS)} 个大盲注，每次都能拿到</span>
          <span>你的胜率 {pct(value.equityCalled)}% 的底池份额</span>
        </div>
      </div>
      <Prose>
        <p>
          全下有两种赢法。 <strong>其他人都弃牌</strong>，盲注归你。或者 <strong>有人跟注</strong>
          ，发完公共牌，按摊牌结果分配底池。
        </p>
        <p>
          {EXAMPLE.hand} ，你坐庄，手里有 {EXAMPLE.spot.stack} 个大盲注。身后两人都弃牌的概率为{' '}
          {pct(value.foldAll)}%，有人跟注时你的胜率还有 {pct(value.equityCalled)}
          %。综合起来，全下比弃牌多赚 <strong>{bb(value.ev)} 大盲注</strong>{' '}
          。此处弃牌收益为零，只要全下收益为正就值得。
        </p>
      </Prose>
    </>
  )
}

/** Card three: who calls, and why the seat matters. */
function WhoCallsCard() {
  const stack = 10
  const seats = SHOVE_SEATS.map((seat) => ({
    seat,
    share: rangeShare(nashFor({ seat, stack }).shove),
  }))
  return (
    <>
      <div className="space-y-1.5">
        <p className="text-2xs uppercase tracking-[0.18em] text-muted-foreground">
          适合全下的牌 {stack} 大盲注
        </p>
        {seats.map(({ seat, share }, i) => (
          <div key={seat} className="flex items-center gap-3">
            <span className="w-10 shrink-0 text-2xs font-semibold">{seatById(seat).short}</span>
            <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]">
              <motion.span
                className="absolute inset-y-0 left-0 rounded-full bg-emerald-500"
                initial={{ width: '0%' }}
                animate={{ width: `${share * 100}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.06 * i }}
              />
            </div>
            <span className="w-10 shrink-0 text-right text-2xs tabular-nums text-muted-foreground">
              {Math.round(share * 100)}%
            </span>
          </div>
        ))}
      </div>
      <Prose>
        <p>
          对手用足以对抗你范围的牌跟注，你也要按对手的跟注范围选择全下的牌。这就是{' '}
          <strong>纳什均衡</strong>，短筹码全下的常见参考，也是本组训练的判定依据。
        </p>
        <p>身后的对手越少，遇到强牌的概率越低，因此位置越靠后，全下范围越宽。</p>
      </Prose>
    </>
  )
}

const CARDS: readonly LessonCard[] = [
  { title: '短筹码的选择', body: OneMoveCard },
  { title: '两种赢法', body: TwoWaysCard },
  { title: '谁会跟注', body: WhoCallsCard },
]

export function ShoveLesson({ onDone }: { onDone: () => void }) {
  return (
    <MotionConfig reducedMotion="user">
      <CardLesson name="全下还是弃牌" cards={CARDS} onDone={onDone} />
    </MotionConfig>
  )
}

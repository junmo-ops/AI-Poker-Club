'use client'

import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { ChevronRight, Lock } from 'lucide-react'
import { Splash } from '@/components/Splash'
import { RING_TABLES, type Venue, tablePagePath } from '@/config/venues'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { sound } from '@/lib/sound'
import { SectionScreen } from './SectionScreen'
import { CategoryArt } from './CategoryArt'
import { useRequireProfile } from './useRequireProfile'

/**
 * The Rail — cash / ring tables. Each stake is a card in its own colour, the
 * chip-stack motif tinted to match, so the page reads like the rest of the
 * lobby rather than a plain list. Tapping a card opens the room's own page
 * (TableScreen); sitting down happens from there.
 */
export function RailBrowser() {
  const ready = useRequireProfile()
  const router = useRouter()
  const spendable = useSpendableRoll()

  if (!ready) return <Splash />

  return (
    <SectionScreen title="特别牌局" subtitle="常规桌可以随时入座和离开，离桌时带走桌上的筹码。">
      {/* Columns by the room in rem, so a bigger text size drops to one card
          a row rather than squeezing the names (see Home's tile row). */}
      <div className="@container">
        <div className="grid grid-cols-1 gap-3 @[19rem]:grid-cols-2 @[37rem]:grid-cols-3 @[59rem]:grid-cols-4 md:gap-4">
          {RING_TABLES.map((room, i) => (
            <RailCard
              key={room.id}
              room={room}
              index={i}
              playable={spendable >= room.buyIn}
              onOpen={() => {
                sound.play('tap')
                router.push(tablePagePath(room))
              }}
            />
          ))}
        </div>
      </div>

      <p className="mt-5 max-w-2xl px-1 text-sm leading-relaxed text-muted-foreground">
        级别越高，对手越强。各桌起始筹码为 100
        个大盲注，盲注固定，想玩多久都可以。输光后可重新买入或离桌。
      </p>
    </SectionScreen>
  )
}

function RailCard({
  room,
  index,
  playable,
  onOpen,
}: {
  room: Venue
  index: number
  playable: boolean
  onOpen: () => void
}) {
  const money = useMoney()

  return (
    // Animate a plain wrapper, not the card: animating opacity/transform on an
    // element that also clips (overflow-hidden + rounded) makes iOS WebKit
    // re-rasterise the rounded mask each frame and flicker. The clipped card
    // stays a static child — the same structure the venue tiles use.
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3) }}
      className="w-full"
    >
      <button
        onClick={onOpen}
        aria-label={`查看${room.name}的资料`}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.02] text-left transition hover:border-foreground/25 hover:bg-foreground/[0.05] active:scale-[0.99]"
      >
        <div className="relative aspect-[16/10] w-full">
          <CategoryArt id={room.id} accent={room.accent} className="absolute inset-0 size-full" />
          <span
            className="absolute left-2 top-2 rounded-md bg-black/45 px-2 py-1 text-2xs font-semibold tabular-nums backdrop-blur-sm"
            style={{ color: room.accent }}
          >
            {room.smallBlind.toLocaleString()}/{room.bigBlind.toLocaleString()}
          </span>
          <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-md bg-black/40 backdrop-blur-sm">
            {playable ? (
              <ChevronRight className="size-4 text-white/85 transition group-hover:translate-x-0.5" />
            ) : (
              <Lock className="size-3.5 text-white/85" />
            )}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-3">
          <h3 className="font-semibold">{room.name}</h3>
          <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
            {room.seats} 人桌 · 100 大盲注
          </p>
          <p className="mt-2 text-base font-semibold tabular-nums">
            {playable ? `入座 · ${money(room.buyIn)}` : `还需 ${money(room.buyIn)}`}
          </p>
        </div>
      </button>
    </motion.div>
  )
}

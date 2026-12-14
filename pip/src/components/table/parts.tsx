'use client'
import { pokerTerm } from '@/lib/pokerText'
import { createContext, useContext, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { DealtCard, type CardSize } from '@/components/PlayingCard'
import type { CardBackDesign } from '@/config/cardBacks'
import { MysteryCard } from './MysteryCard'
import { evaluateHand } from '@/lib/poker/handEval'
import type { HandState, Player } from '@/lib/poker/engine'
import { nicknameFor } from '@/config/handNames'
import { dealerButtonById, type AvatarRing, type DealerButton } from '@/config/cosmetics'
import type { AvatarSpec } from '@/lib/avatar'
import { useMoney } from '@/lib/useMoney'
import { cn, formatWinPct } from '@/lib/utils'

/**
 * The player's own furniture — the ring on their avatar and the dealer button
 * on the table.
 *
 * **A context rather than props, and rather than a store read.** The rule at
 * the top of this file is that nothing here reaches for state, which is what
 * lets the review render the real table instead of a drawing of it; a
 * `useProfile` call in `Seat` would falsify that sentence for a cosmetic.
 * Threading two props instead would have touched eight call sites across two
 * screens, and a ninth added later would silently draw the house's button.
 *
 * So it is one value, provided once per screen by whoever already knows the
 * profile (`Table` and `ReviewTable`), with a default that is exactly what a
 * player who has bought nothing sees. Anything that renders these parts without
 * a provider — a test, a future screen — gets the free furniture and is right.
 */
export interface TableStyle {
  /** The player's own avatar ring, or nothing. Never worn by the cast. */
  ring?: AvatarRing
  /** The dealer button in play. Always one; the house's is free. */
  button: DealerButton
}

export const TableStyleContext = createContext<TableStyle>({
  button: dealerButtonById(undefined),
})

export function HeroCards({
  hero,
  hand,
  size,
  fanned = false,
  tactile = false,
  discarding,
  marked,
  onToggle,
  back,
  flipMystery = true,
}: {
  hero: Player
  hand: HandState
  size: CardSize
  /** The player's card back, for a Mystery Card still face down. */
  back?: CardBackDesign
  /** Mystery Card: turn the card over as it arrives (false: just show it). */
  flipMystery?: boolean
  fanned?: boolean
  /**
   * The live table's: the cards lift under the pointer and give under a
   * press, like cards in a hand. Off for the review and the lessons, where
   * the cards are a record rather than something you are holding.
   */
  tactile?: boolean
  /** Five-Card Draw's discard round: the cards become buttons. */
  discarding?: boolean
  marked?: readonly number[]
  onToggle?: (index: number) => void
}) {
  const folded = hero.status === 'folded'
  const nickname = nicknameFor(hero.hole)
  // Mystery Card: before the river the second card is not on `hero` at all, so
  // it is drawn face down in its place; from the river it is `hole[1]`, and it
  // arrives turning over.
  const mysteryHidden = !!hand.mystery && hero.hole.length === 1
  const fan = (i: number) =>
    fanned && !discarding && (i === 0 ? '-rotate-3' : 'translate-y-1 rotate-2')
  // The wrapper stays when you fold; only the hover and press go. Dropping it
  // changed the element in the card's place, so React mounted the card afresh
  // and it played its deal animation a second time on every fold.
  const lift = (node: React.ReactNode, key: string) =>
    tactile ? (
      <motion.div
        key={key}
        className="relative"
        whileHover={folded ? undefined : { y: -8, zIndex: 1 }}
        whileTap={folded ? undefined : { scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
      >
        {node}
      </motion.div>
    ) : (
      node
    )
  return (
    <div className={cn('flex flex-col items-center gap-1.5', folded && 'opacity-40')}>
      {/* Not fanned while you are choosing: overlapping cards are lovely to
          look at and impossible to tap one of. */}
      <div
        data-hole-cards
        className={cn('flex items-end', fanned && !discarding ? '-space-x-6' : 'gap-2')}
      >
        {hero.hole.map((card, i) => {
          const isMarked = discarding && marked?.includes(i)
          if (hand.mystery && i === 1) {
            const key = `${card.rank}${card.suit}`
            return lift(
              <MysteryCard
                key={key}
                card={card}
                size={size}
                back={back}
                flip={flipMystery}
                className={cn(fan(i))}
              />,
              key,
            )
          }
          // Key by the card so a new deal re-mounts and replays the animation.
          const dealt = (
            <DealtCard
              key={`${card.rank}${card.suit}`}
              index={i}
              card={card}
              size={size}
              className={cn(
                fan(i),
                // A dimmed (opacity-40) rounded card with a drop shadow renders a
                // bright halo along its bottom edge on iOS Safari — the shadow
                // inverts under fractional opacity. Folded cards don't need a
                // shadow anyway, so drop it and the artifact goes with it.
                folded && 'shadow-none dark:shadow-none',
                // Marked cards drop and fade: the gesture is "push it away",
                // and it has to read at a glance across five of them.
                isMarked && 'translate-y-3 opacity-40 saturate-50',
              )}
            />
          )
          if (!discarding) return lift(dealt, `${card.rank}${card.suit}`)
          return (
            <button
              key={`${card.rank}${card.suit}`}
              type="button"
              onClick={() => onToggle?.(i)}
              aria-pressed={Boolean(isMarked)}
              aria-label={`${isMarked ? '保留' : '换掉'}${card.rank}${card.suit}`}
              className="rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50"
            >
              {dealt}
            </button>
          )
        })}
        {mysteryHidden &&
          lift(
            <MysteryCard
              key="mystery"
              size={size}
              back={back}
              className={cn(fan(1), folded && 'shadow-none')}
            />,
            'mystery',
          )}
        <span className="sr-only">{pokerTerm(hand.street)}</span>
      </div>
      {/* The nickname's line is always there, empty for a hand without one.
          Only some hands have a name, and a line that came and went moved the
          cards and changed the felt's height from one hand to the next. */}
      <span data-nickname className="h-4 text-2xs leading-4 text-muted-foreground/70">
        {nickname && (
          <motion.span
            key={nickname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {nickname}
          </motion.span>
        )}
      </span>
    </div>
  )
}

function useHandLabel(hero: Player, hand: HandState) {
  return useMemo(() => {
    if (hero.hole.length < 2) return null
    if (hero.hole.length + hand.community.length < 5) return nicknameFor(hero.hole) ?? '底牌'
    try {
      // **The variant is not optional here.** Without it an Omaha hand is read
      // free-form, so four hearts in your hand and one on the board would put
      // "Flush" under your cards — a wrong claim, at the table, that the player
      // would act on. `nicknameFor` needs no such care: it returns null for
      // anything that is not exactly two cards.
      return pokerTerm(evaluateHand(hero.hole, hand.community, hand.variant).name)
    } catch {
      return null
    }
  }, [hero.hole, hand.community, hand.variant])
}

/** Mobile hero panel — swipe or tap the dots to flip between profile and odds. Each page also shows the other's number, small. */
export function HeroPanel({
  club = false,
  hero,
  avatar,
  hand,
  equity,
  isButton,
  isActive,
  defaultPage = 0,
  oddsLabel = '胜率',
  hideOdds = false,
  result = null,
  corners,
  face,
}: {
  hero: Player
  avatar: AvatarSpec
  hand: HandState
  equity: number | null
  isButton: boolean
  isActive: boolean
  /** Review only: open on the odds instead of the profile. */
  defaultPage?: 0 | 1
  /** Review only: the words under the number. Carries the "≈", if there is one. */
  oddsLabel?: string
  /**
   * The player switched the win % off in Settings. The odds page keeps the
   * hand's name and the session, and drops the number and its label: an em
   * dash in its place would read as "still working it out".
   */
  hideOdds?: boolean
  /**
   * Chips up or down on the session, worked out the way the stand-up dialog
   * does (`cashOutValue` less what went in). Null where there is none to show:
   * a freeroll, and the review.
   */
  result?: number | null
  /**
   * Two small controls for the panel's top corners. The live table's phone
   * layout puts help and last hand here, because the bar has no room for them
   * and anywhere else on the felt they look dropped (Will, 2026-10-07).
   */
  corners?: { left?: React.ReactNode; right?: React.ReactNode; bottomLeft?: React.ReactNode }
  club?: boolean
  /** Drawn in place of your avatar: your own camera, at a multiplayer table. */
  face?: React.ReactNode
}) {
  const money = useMoney()
  const label = useHandLabel(hero, hand)
  const folded = hero.status === 'folded'
  // The one avatar in the app that is the player's own, so the one that wears
  // the ring. Every other face at the table belongs to somebody in the cast.
  const { ring, button } = useContext(TableStyleContext)
  const [page, setPage] = useState(defaultPage)

  return (
    <div
      data-hero-panel
      className="relative flex min-h-[90px] min-w-0 flex-1 basis-0 flex-col items-center justify-center overflow-hidden rounded-2xl bg-foreground/[0.04]"
    >
      <motion.div
        className="flex size-full items-center justify-center pb-3"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => {
          if (info.offset.x < -28) setPage(1)
          else if (info.offset.x > 28) setPage(0)
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {page === 0 ? (
            <motion.div
              key="profile"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.16 }}
              className="pointer-events-none flex flex-col items-center gap-0.5"
            >
              <div className="relative">
                <div className={cn('rounded-full', isActive && 'ring-2 ring-foreground/80')}>
                  {face ?? <PlayerAvatar spec={avatar} size={36} dimmed={folded} ring={ring} />}
                </div>
                {isButton && (
                  <span
                    className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full text-[0.5625rem] font-bold"
                    style={{
                      background: button.face,
                      color: button.ink,
                      boxShadow: button.edge ? `inset 0 0 0 1px ${button.edge}` : undefined,
                    }}
                  >
                    D
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold tabular-nums">
                {club && '你 · '}
                {money(hero.stack)}
              </span>
              {!club && hero.committedThisStreet > 0 && (
                <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-3xs font-medium tabular-nums">
                  {money(hero.committedThisStreet)}
                </span>
              )}
              {/* The other page's number, kept quiet, so a glance doesn't need
                  a swipe. */}
              {equity !== null && !hideOdds && (
                <span className="whitespace-nowrap text-3xs tabular-nums text-muted-foreground">
                  {oddsLabel} {formatWinPct(equity)}
                </span>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="odds"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.16 }}
              className="pointer-events-none flex flex-col items-center"
            >
              <span className="text-2xs text-muted-foreground">{label ?? '—'}</span>
              {/* **Nothing shares this line with the number.** The panel is a
                  third of a phone's width, and an "about" mark beside a
                  two-digit percentage squeezed both against the edges. The
                  qualifier lives in the label underneath instead, where there
                  is room for it. */}
              {!hideOdds && (
                <>
                  <span className="whitespace-nowrap text-2xl font-semibold tabular-nums">
                    {formatWinPct(equity)}
                  </span>
                  <span className="whitespace-nowrap px-1 text-3xs uppercase tracking-wider text-muted-foreground">
                    {oddsLabel}
                  </span>
                </>
              )}
              {/* **The session, not the stack.** The bare stack sat under
                  "win" and read as "win 5,779" to a player who was down 221
                  on the 6,000 they sat with (Will, 2026-10-03). */}
              {result !== null && (
                <span
                  className={cn(
                    'whitespace-nowrap text-3xs font-medium tabular-nums',
                    result >= 0 ? 'text-emerald-500' : 'text-suit-red',
                  )}
                >
                  {result >= 0 ? `+${money(result)}` : money(result)}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {corners && (
        <>
          <div className="absolute left-0.5 top-0.5 text-muted-foreground">{corners.left}</div>
          <div className="absolute right-0.5 top-0.5 text-muted-foreground">{corners.right}</div>
          {/* A multiplayer table's turn clock (components/room/TurnClock). */}
          <div className="absolute bottom-1.5 left-2">{corners.bottomLeft}</div>
        </>
      )}

      <div className="absolute bottom-1.5 flex gap-1.5">
        {([0, 1] as const).map((i) => (
          <button
            key={i}
            onClick={() => setPage(i)}
            aria-label={i === 0 ? '显示资料' : '显示胜率'}
            className={cn(
              'size-1.5 rounded-full transition',
              page === i ? 'bg-foreground/70' : 'bg-foreground/25',
            )}
          />
        ))}
      </div>
    </div>
  )
}

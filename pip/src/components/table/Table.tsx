'use client'

import {
  showCards,
  pace,
  afterFold,
  modelTalkEnabled,
  subscribeTalk,
} from '@/lib/llm/talkPreference'
import { useMemo, useState, useSyncExternalStore, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { HelpCircle, History } from 'lucide-react'
import { AppBar, AppBarAction } from '@/components/AppBar'
import { ActionBar } from './ActionBar'
import { TableKeysDialog, useTableKeyboard, useTableKeys } from './keys'
import { KeyBadge } from '@/components/KeyBadge'
import { handoverKeyFor, type KeyTarget } from '@/lib/tableKeys'
import { ActionRow } from './ActionRow'
import { HeroCards, HeroPanel, TableStyleContext } from './parts'

import { clubCenter, clubStations } from './clubLayout'
import { FeltSeat } from './seat'
import { TableFelt } from './surface'
import { FeltStage } from './stage'
import { useSeatActions } from './useSeatActions'
import { HandHistoryDialog } from './HandHistoryDialog'
import { HandsHelpDialog } from './HandsHelpDialog'
import { LeaveDialog } from './LeaveDialog'
import { PlayerDialog } from './PlayerDialog'
import { saveFree } from '@/lib/freeSave'
import { useGame } from '@/store/game'
import { useProfile } from '@/store/profile'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { resultText } from '@/lib/pokerText'
import { avatarRingById, dealerButtonById } from '@/config/cosmetics'
import { cardBackById } from '@/config/cardBacks'
import { tableFinishById } from '@/config/cosmetics'
import { aroundFrom, feltFor, feltSeatPositions, TALL_PHONE, towards } from '@/lib/tableSeats'

type Point = { left: string; top: string }

export function Table() {
  const router = useRouter()
  const rhythm = useSyncExternalStore(subscribeTalk, pace.read, pace.server)
  const foldedMode = useSyncExternalStore(subscribeTalk, afterFold.read, afterFold.server)
  const {
    hand,
    seats,
    venue,
    status,
    message,
    heroEquity,
    smallBlind,
    bigBlind,

    seatStats,
    talk: preset,
    spoken,
    freeNotice,
    pauseFree,
    fastForward,
    toggleFast,
    nextHand,
    leave,
  } = useGame()
  const masterTalk = useProfile((s) => s.tableTalk)
  const enabled = useSyncExternalStore(subscribeTalk, modelTalkEnabled, () => true)
  const live =
    masterTalk && enabled && (status === 'playing' || status === 'handover') ? spoken : null
  const talk = masterTalk ? (live ?? preset) : null
  useEffect(() => {
    if (!spoken) return
    const expire = () => {
      if (useGame.getState().spoken === spoken) useGame.setState({ spoken: null })
    }
    if (!live) {
      expire()
      return
    }
    const timer = setTimeout(expire, 3150)
    return () => clearTimeout(timer)
  }, [live, spoken])
  const cardBack = cardBackById(useProfile((s) => s.cardBack))
  const showOdds = useProfile((s) => s.showOdds)
  const ring = avatarRingById(useProfile((s) => s.avatarRing))
  const dealerButton = dealerButtonById(useProfile((s) => s.dealerButton))
  const tableStyle = useMemo(() => ({ ring, button: dealerButton }), [ring, dealerButton])
  const isMobile = useIsMobile()
  const portrait = useMediaQuery('(orientation: portrait)')
  const tallPhone = useMediaQuery(TALL_PHONE)
  const [helpOpen, setHelpOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [viewId, setViewId] = useState<string | null>(null)
  // The end card set aside to look at the hand that ended the run
  // (pip-web#198). Held as the hand it was set aside on, not a flag, so a rebuy
  // that busts again brings the card back without an effect to reset it.
  const [peekedAt, setPeekedAt] = useState<number | null>(null)
  const hasHistory = useGame((s) => s.lastHand !== null)
  const handIndex = useGame((s) => s.handIndex)
  const openCards = useSyncExternalStore(subscribeTalk, showCards.read, showCards.server) === 'on'
  const free = !!venue?.free
  useEffect(() => {
    if (!free) return
    sound.table(true)
    return () => sound.table(false)
  }, [free])
  // The table finish in play is the cloth. Absent, the plain table: graphite
  // lit in the venue's colour (see `TableFelt`).
  const finish = tableFinishById(useProfile((s) => s.tableFinish))
  const seatActions = useSeatActions(hand, handIndex)
  const metaById = useMemo(() => new Map(seats.map((s) => [s.id, s])), [seats])
  const [marked, setMarked] = useState<number[]>([])
  const toggleMark = (i: number) =>
    setMarked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
  const keyboard = useTableKeyboard()
  const [keysOpen, setKeysOpen] = useState(false)
  useTableKeys(keyboard && status === 'handover', (e) => {
    const intent = handoverKeyFor(e, e.target as KeyTarget | null, document)
    if (!intent) return
    e.preventDefault()
    if (intent === 'deal') return nextHand()
    sound.play('tap')
    setKeysOpen(true)
  })

  if (!hand || !venue) return <div className="min-h-dvh" />

  const buttonPlayerId = hand.players[hand.buttonIndex]?.id
  const activeId = hand.players[hand.toActIndex]?.id
  const hero = hand.players.find((p) => p.id === 'hero')
  const watchingFold = venue.free && hero?.status === 'folded'
  const fast = fastForward ?? foldedMode === 'fast'
  const speed = watchingFold && (fast || foldedMode === 'classic') ? 'quick' : rhythm
  const opponents = aroundFrom(hand.players, 'hero')
  const heroMeta = hero ? metaById.get(hero.id) : undefined
  const showdownReveal = hand.result?.showdown === true
  const revealAll = showdownReveal
  const peeking = status === 'busted' && peekedAt === handIndex
  const peek = () => {
    sound.play('tap')
    setPeekedAt(handIndex)
  }

  // Winners of the just-finished hand — for the pot → winner chip animation.
  const potWinners =
    status !== 'playing' && hand.result
      ? Array.from(new Set(hand.result.potsAwarded.flatMap((p) => p.winners)))
      : []

  const goHome = () => {
    leave()
    router.push('/game')
  }
  const selectSeat = (id: string) => {
    sound.play('tap')
    setViewId(id)
  }

  // Where everything sits on the cloth (lib/tableSeats → the live table's
  // geometry). Every point is a percentage of the stage, so the bets, the pot
  // and the chips in flight can slide between them with nothing measured.
  const club = free && isMobile && portrait
  const base = feltFor(isMobile, opponents.length, tallPhone)
  const g = club ? { ...base, ...clubCenter } : base
  const crowded = isMobile && opponents.length >= 6
  const stations = club ? clubStations(opponents.length) : null
  const positions = stations?.map((s) => s.seat) ?? feltSeatPositions(opponents.length, g)
  const seatAt = new Map<string, Point>(opponents.map((p, i) => [p.id, positions[i]]))
  const seatPoint = (id: string): Point => (id === 'hero' ? g.hero : (seatAt.get(id) ?? g.pot))
  const betPoint = (id: string): Point => {
    if (id === 'hero') return g.heroBet
    if (stations) return stations[opponents.findIndex((p) => p.id === id)]?.bet ?? g.pot
    const seat = seatPoint(id)
    const plate = { left: seat.left, top: `${Number.parseFloat(seat.top) + g.plateDrop}%` }
    return towards(plate, g.focus, g.betReach)
  }
  const settled = hand.result !== null

  const speaker =
    club && live
      ? opponents.find((p) => live.startsWith(`${metaById.get(p.id)?.name}：`))
      : undefined
  const speakerPoint = speaker && seatPoint(speaker.id)
  // An empty betting lane can host the top row's speech. Otherwise keep
  // the line in the clear strip below the pot, aligned to the speaker.
  const upperTalk =
    speakerPoint &&
    Number.parseFloat(speakerPoint.top) < 20 &&
    opponents.every((p) => !p.committedThisStreet)
  const speakerX = Number.parseFloat(speakerPoint?.left ?? '50')
  const seatsOnRail = opponents.map((p, i) => {
    const meta = metaById.get(p.id)
    if (!meta) return null
    const x = Number.parseFloat(positions[i].left)
    return (
      <div
        key={p.id}
        className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
        style={positions[i]}
      >
        <FeltSeat
          speaking={speaker?.id === p.id}
          club={club}
          player={p}
          name={meta.name}
          avatarSpec={meta.avatar}
          isDealer={p.id === buttonPlayerId}
          isActive={activeId === p.id && !settled}
          observe={free && openCards}
          reveal={revealAll && p.status !== 'folded' && p.status !== 'out'}
          action={seatActions[p.id]}
          back={cardBack}
          compact={isMobile}
          crowded={crowded}
          actionBeside={crowded && (i === 0 || i === opponents.length - 1)}
          side={x < 42 ? 'left' : x > 58 ? 'right' : 'top'}
          onSelect={() => selectSeat(p.id)}
        />
      </div>
    )
  })

  const drawing = hand.street === 'draw' && hand.players[hand.toActIndex]?.id === 'hero'

  const actionArea = peeking ? (
    // The final hand, face up where it was dealt, with the line that says who
    // took it. The way back is to the end card, which holds every way out.
    <div className="flex w-full items-center justify-between gap-3 self-stretch rounded-2xl bg-foreground/[0.03] px-4 py-2 ring-1 ring-foreground/10 ring-inset">
      <span className="text-sm text-muted-foreground">{message ?? 'The last hand.'}</span>
      <button
        onClick={() => setPeekedAt(null)}
        className="shrink-0 text-sm font-medium underline underline-offset-4 transition hover:text-foreground"
      >
        返回
      </button>
    </div>
  ) : status === 'handover' ? (
    // Entrance transform lives on the wrapper; the button keeps its own CSS
    // `transition` for hover/press. Animating `y` on the same element that
    // has `transition-property: transform` makes the two fight → jitter (iOS).
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <button
        onClick={nextHand}
        aria-keyshortcuts={keyboard ? 'Space' : undefined}
        className="relative w-full whitespace-nowrap rounded-2xl bg-primary py-4 text-base font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
      >
        下一手
        {keyboard && (
          <KeyBadge className="bg-primary-foreground/10 text-primary-foreground/60">Space</KeyBadge>
        )}
      </button>
      <TableKeysDialog open={keysOpen} onOpenChange={setKeysOpen} />
    </motion.div>
  ) : watchingFold && foldedMode !== 'classic' ? (
    <div className="flex items-center justify-between gap-2 rounded-2xl bg-foreground/[0.04] px-3 py-1.5">
      <span className="text-sm text-muted-foreground">{fast ? '正在快进' : '已弃牌 · 观战中'}</span>
      <button
        type="button"
        onClick={toggleFast}
        className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-95"
      >
        {fast ? '恢复原速' : '快进本手'}
      </button>
    </div>
  ) : (
    <ActionBar hand={hand} marked={marked} onDrawn={() => setMarked([])} />
  )

  // At showdown the result occupies the pot area. Keep talk in the same
  // flow as the result so wrapped text and awards cannot cover it.
  const showResult = status === 'handover' && !!message
  const talkLine = (
    <AnimatePresence mode="wait">
      {talk && (
        <motion.span
          key={talk}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={live ? { duration: 0.18 } : { delay: 0.6, duration: 0.4 }}
          data-model-talk={live ? 'true' : undefined}
          className={
            live
              ? 'inline-block rounded-2xl bg-background/85 px-3 py-1.5 text-xs font-medium leading-snug text-foreground ring-1 ring-foreground/10'
              : 'text-2xs italic leading-snug text-muted-foreground/80'
          }
        >
          {talk}
        </motion.span>
      )}
    </AnimatePresence>
  )

  // Help + last-hand controls. On desktop they sit in the AppBar; on mobile
  // they move down to just above the community cards (see below).
  const historyButton = hasHistory && (
    <AppBarAction
      label="上一手"
      onClick={() => {
        sound.play('tap')
        setHistoryOpen(true)
      }}
    >
      <History className="size-4" />
    </AppBarAction>
  )
  const helpButton = (
    <AppBarAction
      label="牌型大小"
      onClick={() => {
        sound.play('tap')
        setHelpOpen(true)
      }}
    >
      <HelpCircle className="size-4" />
    </AppBarAction>
  )
  // On a phone the bar has no room for these, so they sit in the corners of
  // your own panel: help on the left, where it never moves, last hand on the
  // right once there is one.
  const phoneCorners = { left: helpButton, right: historyButton || undefined }
  const phoneHero = hero && heroMeta && (
    <div
      className={club ? 'club-hero' : 'relative z-20 flex items-stretch gap-3 px-3'}
      data-turn={activeId === hero.id || undefined}
    >
      <div className="flex flex-1 basis-0 items-end justify-center pl-2">
        <HeroCards
          back={cardBack}
          hero={hero}
          hand={hand}
          size={club ? 'sm' : 'hero'}
          fanned
          tactile
          discarding={drawing}
          marked={marked}
          onToggle={toggleMark}
        />
      </div>
      <HeroPanel
        club={club}
        hero={hero}
        avatar={heroMeta.avatar}
        hand={hand}
        equity={heroEquity}
        hideOdds={!showOdds}
        isButton={hero.id === buttonPlayerId}
        isActive={activeId === hero.id}
        corners={phoneCorners}
      />
    </div>
  )
  const tableControls = (
    <>
      {historyButton}
      {helpButton}
    </>
  )

  return (
    <TableStyleContext.Provider value={tableStyle}>
      <MotionConfig reducedMotion={speed === 'quick' ? 'always' : 'user'}>
        <div
          data-portrait-club={club || undefined}
          data-felt
          data-club={free || undefined}
          className="relative isolate flex h-dvh w-full flex-col overflow-hidden"
        >
          {/* top bar — the shared AppBar; back confirms via the leave dialog */}
          <AppBar
            className="club-header z-20"
            backLabel="暂停"
            onBack={() => {
              pauseFree(true)
              setLeaveOpen(true)
            }}
            title={
              <>
                <span className="text-sm font-medium text-muted-foreground">{venue.name}</span>
                <span className="club-blinds text-2xs tabular-nums text-muted-foreground/60">
                  {`盲注 ${smallBlind.toLocaleString()}/${bigBlind.toLocaleString()}`}
                </span>
              </>
            }
            actions={isMobile ? undefined : tableControls}
          />

          {venue.free && freeNotice && (
            <p role="status" className="text-center text-xs text-muted-foreground">
              {freeNotice}
            </p>
          )}
          {/* the stage: the table, the seats on its rail, and what is on the cloth */}
          <div
            className={cn(
              'relative min-h-0 flex-1',
              club && 'club-stage',
              isMobile ? 'mx-0.5 mt-1' : 'mx-auto mt-2 w-full max-w-6xl',
            )}
          >
            {club ? (
              <>
                {finish && <div className="club-tint" style={{ backgroundColor: finish.swatch }} />}
                <div className="club-streets">
                  {['翻牌前', '翻牌', '转牌', '河牌'].map((name, i) => (
                    <span
                      key={name}
                      aria-current={
                        i === Math.max(0, hand.community.length - 2) ? 'step' : undefined
                      }
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <TableFelt
                geometry={g}
                swatch={finish?.swatch}
                accent={venue.accent}
                compact={isMobile}
              />
            )}

            <FeltStage
              speed={speed}
              hand={hand}
              handIndex={handIndex}
              geometry={g}
              seatPoint={seatPoint}
              betPoint={betPoint}
              back={cardBack}
              compact={isMobile}
              potWinners={potWinners}
            />
            {seatsOnRail}

            {/* Table talk, quietly, under the pot. */}
            <div
              className="club-talk absolute z-10 w-[min(26rem,80%)] -translate-x-1/2 text-center"
              data-speaker={
                speaker && (speakerX < 42 ? 'left' : speakerX > 58 ? 'right' : 'center')
              }
              style={
                club
                  ? { left: '50%', top: upperTalk ? '27%' : '64%', translate: '-50% -50%' }
                  : {
                      left: g.pot.left,
                      top: `calc(${g.pot.top} + 1.5rem)`,
                    }
              }
            >
              {!showResult && talkLine}
            </div>
            {club && phoneHero}
          </div>

          {/* the hero, at the near rail */}
          {!club &&
            hero &&
            heroMeta &&
            (isMobile ? (
              hand.variant === 'draw' ? (
                /* **Five cards do not fit beside the panel on a phone.** The row
               below splits the width in two, which works at two hole cards
               and just about at four; at five they run off the screen and
               under the panel. So a draw table stacks instead: the cards get
               the whole width on their own line — which they need anyway,
               because during the draw round they are buttons you have to be
               able to hit — and the panel sits under them. */
                <div className="relative z-20 flex flex-col gap-2 px-3 pt-1">
                  <div className="flex justify-center">
                    <HeroCards
                      back={cardBack}
                      hero={hero}
                      hand={hand}
                      size="drill"
                      discarding={drawing}
                      marked={marked}
                      onToggle={toggleMark}
                    />
                  </div>
                  <div className="flex items-stretch">
                    <HeroPanel
                      hero={hero}
                      avatar={heroMeta.avatar}
                      hand={hand}
                      equity={heroEquity}
                      hideOdds={!showOdds}
                      isButton={hero.id === buttonPlayerId}
                      isActive={activeId === hero.id}
                      corners={phoneCorners}
                    />
                  </div>
                </div>
              ) : (
                phoneHero
              )
            ) : (
              <div className="relative z-20 flex items-stretch justify-center gap-6 px-6">
                <HeroCards
                  back={cardBack}
                  hero={hero}
                  hand={hand}
                  size="board"
                  tactile
                  discarding={drawing}
                  marked={marked}
                  onToggle={toggleMark}
                />
                <div className="flex w-44">
                  <HeroPanel
                    hero={hero}
                    avatar={heroMeta.avatar}
                    hand={hand}
                    equity={heroEquity}
                    hideOdds={!showOdds}
                    isButton={hero.id === buttonPlayerId}
                    isActive={activeId === hero.id}
                  />
                </div>
              </div>
            ))}

          {/* actions, under the thumb */}
          <ActionRow compact={isMobile}>{actionArea}</ActionRow>
          <HandsHelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
          <HandHistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} />
          <LeaveDialog
            open={leaveOpen}
            onOpenChange={(open) => {
              pauseFree(open)
              setLeaveOpen(open)
            }}
            onSave={goHome}
            onConfirm={() => {
              if (venue.free && !saveFree({ spec: venue.free })) {
                window.alert('无法更新存档，请检查本机存储或其他标签页。')
                return
              }
              goHome()
            }}
          />
          <PlayerDialog
            free={venue.free}
            open={viewId !== null}
            onOpenChange={(o) => !o && setViewId(null)}
            seat={viewId ? (metaById.get(viewId) ?? null) : null}
            stack={hand.players.find((p) => p.id === viewId)?.stack ?? 0}
            stats={viewId ? seatStats[viewId] : undefined}
          />

          {/* overlays */}
          <AnimatePresence>
            {showResult && (
              <Banner key="ho" talk={talkLine}>
                <span>{resultText(message)}</span>
              </Banner>
            )}
            {status === 'busted' && !peeking && (
              <EndOverlay
                key="bust-cash"
                title="筹码用完了"
                subtitle="本桌已结束，可以再开一桌。"
                onPeek={peek}
                onHome={goHome}
                primaryLabel="重新开桌"
                onPrimary={() => {
                  leave()
                  router.replace('/game/free')
                }}
              />
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </TableStyleContext.Provider>
  )
}

// --- seat -------------------------------------------------------------------

// --- chrome -----------------------------------------------------------------

function Banner({ children, talk }: { children: React.ReactNode; talk: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      // Under the board, not over it: the board is the thing a showdown is
      // about, and the banner used to sit on it. Here it covers the pot (which
      // it states) and the top of your own cards, which you already know.
      className="pointer-events-none absolute inset-x-0 top-[54%] z-30 flex flex-col items-center gap-2 px-3"
    >
      {/* The gap is between *blocks*, not lines: with a read and a chip win on
          screen the banner is three separate statements and it has to look like
          it. Callers keep related lines in a nested span with their own tight
          gap. A one-line banner (most hands) is unaffected. */}
      <span className="flex flex-col items-center max-w-full gap-3 rounded-3xl bg-primary px-4 py-3 text-center text-sm break-words sm:px-6 font-semibold text-primary-foreground shadow-2xl">
        {children}
      </span>
      <div className="w-full max-w-[26rem] text-center wrap-anywhere">{talk}</div>
    </motion.div>
  )
}

function EndOverlay({
  title,
  subtitle,
  detail,
  onPeek,
  onHome,
  celebrate = false,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  title: string
  subtitle: string
  detail?: React.ReactNode
  /**
   * Set the card aside to see the hand that ended the run: who showed what,
   * and the board (pip-web#198). Under the subtitle, because it answers the
   * question the subtitle raises.
   */
  onPeek?: () => void
  /** "Back to venues". Absent on the Welcome Table, which only carries on. */
  onHome?: () => void
  celebrate?: boolean
  primaryLabel?: string
  onPrimary?: () => void
  /**
   * A third way out, under the primary and above "Home".
   *
   * Exists for "Watch it out", which must not compete with the freeroll offer:
   * a busted player who cannot afford the ladder needs the freeroll more than
   * they need to spectate, so the ranking is deliberate rather than visual.
   */
  secondaryLabel?: string
  onSecondary?: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-40 overflow-y-auto bg-black/85 backdrop-blur-sm"
    >
      {/* Centred while it fits, scrollable when it doesn't. The recap card put
          real content in here, and a centred box with no way to scroll runs
          off the top *and* the bottom at 200% text (docs/design.md). */}
      <div className="flex min-h-full flex-col items-center justify-center gap-6 px-6 py-10">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 20 }}
          className="w-full max-w-md text-center"
        >
          {/* The overlay is always dark, so text is white regardless of theme. */}
          <h2
            className={cn(
              'text-5xl font-semibold tracking-tight sm:text-6xl',
              celebrate ? 'text-pip' : 'text-white',
            )}
          >
            {title}
          </h2>
          <p className="mt-3 text-white/60">{subtitle}</p>
          {onPeek && (
            <button
              onClick={onPeek}
              className="mx-auto mt-2 block text-sm text-white/60 underline underline-offset-4 transition hover:text-white"
            >
              回看最后一手
            </button>
          )}
          {detail}
        </motion.div>
        <div className="flex flex-col items-center gap-3">
          {primaryLabel && onPrimary && (
            <button
              onClick={onPrimary}
              className="rounded-2xl bg-white px-8 py-3.5 font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]"
            >
              {primaryLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              onClick={onSecondary}
              className={cn(
                primaryLabel
                  ? 'text-sm text-white/75 underline underline-offset-4 transition hover:text-white'
                  : 'rounded-2xl bg-white px-8 py-3.5 font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]',
              )}
            >
              {secondaryLabel}
            </button>
          )}
          {onHome && (
            <button
              onClick={onHome}
              className={cn(
                primaryLabel || secondaryLabel
                  ? 'text-sm text-white/60 transition hover:text-white'
                  : 'rounded-2xl bg-white px-8 py-3.5 font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]',
              )}
            >
              返回俱乐部
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

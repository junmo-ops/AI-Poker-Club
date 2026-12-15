'use client'

import { BrandLogo } from '@/components/BrandLogo'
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
import { Eye, EyeOff, HelpCircle, History } from 'lucide-react'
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
import { saveFree, withTableLock } from '@/lib/freeSave'
import { useGame } from '@/store/game'
import { useProfile } from '@/store/profile'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useIsMobile, useMediaQuery } from '@/lib/useMediaQuery'
import { formatChips } from '@/lib/useMoney'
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
    saveIssue,
    retrySave,
    checkTable,
    pauseFree,
    fastForward,
    toggleFast,
    longThinking,
    localDecision,
    nextHand,
    leave,
  } = useGame()
  const masterTalk = useProfile((s) => s.tableTalk)
  const enabled = useSyncExternalStore(subscribeTalk, modelTalkEnabled, () => true)
  const live =
    masterTalk && enabled && (status === 'playing' || status === 'handover') ? spoken : null
  const talk = masterTalk ? (live ?? preset) : null
  useEffect(() => {
    if (saveIssue !== 'write') return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveIssue])
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key === 'pip.free.v1') checkTable()
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [checkTable])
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
  // The seat in a resumed hand may predate the local portrait selection.
  const profileAvatar = useProfile((s) => s.avatar)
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
  const watchingFold = hero?.status === 'folded'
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
  if (saveIssue === 'conflict')
    return (
      <main className="panel" role="alert">
        <p>其他页面已更新牌桌，本页已停止。</p>
        <button onClick={goHome}>返回查看最新桌</button>
      </main>
    )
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
  const dealerPoint =
    buttonPlayerId === 'hero'
      ? clubCenter.dealer
      : stations?.[opponents.findIndex((p) => p.id === buttonPlayerId)]?.dealer

  const speaker =
    club && live
      ? opponents.find((p) => live.startsWith(`${metaById.get(p.id)?.name}：`))
      : undefined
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
          longThinking={longThinking && activeId === p.id && !settled}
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

  const takeLocal = status === 'playing' && localDecision && (
    <button
      type="button"
      onClick={localDecision}
      className="mx-auto min-h-11 whitespace-nowrap rounded-full px-2 text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
    >
      本次用本地 AI
    </button>
  )
  const actionArea = peeking ? (
    // The final hand, face up where it was dealt, with the line that says who
    // took it. The way back is to the end card, which holds every way out.
    <div className="flex w-full items-center justify-between gap-3 self-stretch rounded-2xl bg-foreground/[0.03] px-4 py-2 ring-1 ring-foreground/10 ring-inset">
      <span className="text-sm text-muted-foreground">
        {club ? '最后一手' : (message ?? 'The last hand.')}
      </span>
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
      {!takeLocal && (
        <span className="text-sm text-muted-foreground">
          {fast ? '正在快进' : '已弃牌 · 观战中'}
        </span>
      )}
      {takeLocal}
      <button
        type="button"
        onClick={toggleFast}
        className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-95"
      >
        {fast ? '恢复原速' : '快进本手'}
      </button>
    </div>
  ) : (
    takeLocal || <ActionBar hand={hand} />
  )

  // Keep speech mounted in one place across bets, speaker changes and settlement.
  const showResult = (status === 'handover' || (club && peeking)) && !!message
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
      <div data-hero-hand className="flex flex-1 basis-0 items-end justify-center pl-2">
        <HeroCards hero={hero} hand={hand} size={club ? 'sm' : 'hero'} fanned tactile />
      </div>
      <HeroPanel
        club={club}
        hero={hero}
        avatar={profileAvatar ?? heroMeta.avatar}
        hand={hand}
        equity={heroEquity}
        hideOdds={!showOdds}
        isButton={!club && hero.id === buttonPlayerId}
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
                <span className="club-title text-sm font-medium text-muted-foreground">
                  {venue.name}
                </span>
                <span className="club-blinds text-2xs tabular-nums text-muted-foreground/60">
                  {`盲注 ${smallBlind.toLocaleString()}/${bigBlind.toLocaleString()}`}
                </span>
              </>
            }
            actions={
              <>
                {!isMobile && tableControls}
                {free && (
                  <button
                    type="button"
                    className="club-reveal grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5"
                    aria-label="显示 AI 底牌"
                    aria-pressed={openCards}
                    title={openCards ? '隐藏 AI 底牌' : '显示 AI 底牌'}
                    onClick={() => {
                      sound.play('tap')
                      showCards.pick(openCards ? 0 : 1)
                    }}
                  >
                    {openCards ? <Eye size={19} /> : <EyeOff size={19} />}
                  </button>
                )}
              </>
            }
          />

          {saveIssue && (
            <div role="alert">
              最新进度未保存。
              {saveIssue === 'write' && <button onClick={retrySave}>重试保存</button>}
              <button
                onClick={() => {
                  if (window.confirm('放弃尚未保存的进度并返回首页？')) goHome()
                }}
              >
                放弃未保存进度
              </button>
            </div>
          )}
          {freeNotice && (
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
                {!talk && !showResult && (
                  <div className="club-crest" aria-hidden>
                    <BrandLogo variant="mono" size="100%" decorative />
                  </div>
                )}
                {dealerPoint && (
                  <span
                    data-dealer={buttonPlayerId}
                    className="club-dealer"
                    style={{
                      ...dealerPoint,
                      ...(dealerButton.id === 'button-house'
                        ? {}
                        : {
                            backgroundColor: dealerButton.face,
                            color: dealerButton.ink,
                            outlineColor: dealerButton.edge,
                          }),
                    }}
                  >
                    <span className="sr-only">庄家</span>D
                  </span>
                )}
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
              club={club}
              handIndex={handIndex}
              geometry={g}
              seatPoint={seatPoint}
              betPoint={betPoint}
              back={cardBack}
              compact={isMobile}
              potWinners={potWinners}
            />
            {seatsOnRail}

            {club ? (
              <div className="club-talk">{talkLine}</div>
            ) : (
              !showResult && (
                <div
                  className="absolute z-10 w-[min(26rem,80%)] -translate-x-1/2 text-center"
                  style={{ left: g.pot.left, top: `calc(${g.pot.top} + 1.5rem)` }}
                >
                  {talkLine}
                </div>
              )
            )}
            {club && showResult && (
              <div className="club-settlement">
                <div className="club-result" role="status">
                  {hand.result && hand.result.potsAwarded.length > 1
                    ? hand.result.potsAwarded.map(({ amount, winners }, i) => (
                        <span key={i}>
                          {i === 0 ? '主池' : `边池${i}`} {formatChips(amount)} ·{' '}
                          {winners.map((id) => metaById.get(id)?.name).join('、')}
                        </span>
                      ))
                    : resultText(message)}
                </div>
              </div>
            )}
            {club && phoneHero}
          </div>

          {/* the hero, at the near rail */}
          {!club &&
            hero &&
            heroMeta &&
            (isMobile ? (
              phoneHero
            ) : (
              <div className="relative z-20 flex items-stretch justify-center gap-6 px-6">
                <HeroCards hero={hero} hand={hand} size="board" tactile />
                <div className="flex w-44">
                  <HeroPanel
                    hero={hero}
                    avatar={profileAvatar ?? heroMeta.avatar}
                    hand={hand}
                    equity={heroEquity}
                    hideOdds={!showOdds}
                    isButton={!club && hero.id === buttonPlayerId}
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
            onSave={() => {
              if (checkTable() && !useGame.getState().saveIssue) goHome()
              else {
                pauseFree(false)
                setLeaveOpen(false)
              }
            }}
            onConfirm={() =>
              void withTableLock(() => {
                if (!saveFree({ spec: venue.free })) {
                  window.alert('无法更新存档，请检查本机存储或其他标签页。')
                  return
                }
                goHome()
              })
            }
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
            {showResult && !club && (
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
  onPeek,
  onHome,
  primaryLabel,
  onPrimary,
}: {
  title: string
  subtitle: string
  onPeek?: () => void
  onHome?: () => void
  primaryLabel?: string
  onPrimary?: () => void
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
          <h2 className={cn('text-5xl font-semibold tracking-tight sm:text-6xl', 'text-white')}>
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
          {onHome && (
            <button
              onClick={onHome}
              className={cn('text-sm text-white/60 transition hover:text-white')}
            >
              返回俱乐部
            </button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

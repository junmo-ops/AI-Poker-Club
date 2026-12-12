'use client'

// `/game/room?code=…`: a multiplayer table, from the invite to the last hand.
//
// The code is in the query string because the site is a static export: there
// is no server to render `/room/ABC123`, so the page is one file and the code
// is read here. The share link opens straight onto it, in a browser or the app.
//
// **Sitting down is a tap.** Even with a code in the link, nobody is seated by
// opening a page: they see whose room it is and the buy-in, and press Join.
// That tap is also what lets a phone play the table's voices, which no browser
// allows without one.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, Spade, Users } from 'lucide-react'
import { PageShell } from '@/components/PageShell'
import { AvatarEditor } from '@/components/profile/AvatarEditor'
import { HeroTable, riseDelay } from '@/components/marketing/HeroTable'
import { PlayButton } from '@/components/marketing/PlayButton'
import { AccountDialog, type AccountMode } from '@/components/settings/AccountDialog'
import { venueById } from '@/config/venues'
import { trackOnce } from '@/lib/analytics'
import { AVATAR_BG_SWATCHES, freshSeed, type AvatarSpec } from '@/lib/avatar'
import { normaliseRoomCode } from '@/lib/multiplayer/code'
import {
  devMember,
  devSignedIn,
  peekRoom,
  roomsConfigured,
  type RoomPeek,
} from '@/lib/multiplayer/client'
import type { ServerError } from '@/lib/multiplayer/protocol'
import { hosted } from '@/lib/multiplayer/room'
import { appSupports, inApp } from '@/lib/nativeApp'
import { sound } from '@/lib/sound'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { mediaSupported, useMedia } from '@/store/media'
import { useProfile } from '@/store/profile'
import { useRoom } from '@/store/room'
import { useSlowGames } from '@/store/slowGames'
import { useSync } from '@/store/sync'
import { useEntitlement, useMembership } from '@/store/entitlement'
import { RoomLobby } from './RoomLobby'
import { RoomTable } from './RoomTable'

const ERROR_COPY: Partial<Record<ServerError, string>> = {
  auth: '请重新登录后入座。',
  'members-only': '此功能为会员专享。',
  'no-room': '房间不存在，可能已结束或房间码有误。',
  full: '牌桌已满。',
  started: '牌局已经开始，仅开局前入座的玩家可以重返。',
  'not-invited': '牌桌已匹配其他玩家。',
  closed: '房间已关闭。',
  kicked: 'The host removed you from this room.',
  'too-many': '你已参加十场慢速局，请先结束一场。',
}

export function RoomScreen() {
  const params = useSearchParams()
  const code = normaliseRoomCode(params.get('code') ?? '')
  const router = useRouter()
  const roomCode = useRoom((s) => s.code)
  const connection = useRoom((s) => s.connection)
  const view = useRoom((s) => s.view)
  const error = useRoom((s) => s.error)
  const leave = useRoom((s) => s.leave)
  const exit = useRoom((s) => s.exit)
  const member = useEntitlement() || devMember()
  // Known not to be a member, so the end screen's "host your own" never flashes
  // past a member while the row loads.
  const notMember = useMembership((s) => s.checked && !s.member) && !devMember()

  const sitting = code !== null && roomCode === code
  const slow = view?.kind === 'slow'

  // Set the moment Back is pressed. Clearing the room drops this screen to
  // the join gate for a frame before the route changes, and the gate puts you
  // straight back in a slow game you hold a seat at.
  const [leaving, setLeaving] = useState(false)

  // Counted so we know whether rooms fill up; once per tab, so a retry is one.
  useEffect(() => {
    if (error === 'full') trackOnce('room-full-seen')
  }, [error])

  const goBack = () => {
    setLeaving(true)
    useMedia.getState().stop()
    // A slow game's seat stays yours with the screen closed: back is only back.
    if (slow) {
      exit()
      void useSlowGames.getState().refresh()
      router.push('/game')
      return
    }
    leave()
    router.push('/game/multiplayer')
  }
  /** Out of a finished fast game to another page: the end screen's host card. */
  const leaveTo = (href: string) => {
    setLeaving(true)
    useMedia.getState().stop()
    leave()
    router.push(href)
  }
  /** A slow game, given up on purpose: the seat is freed, or folded out once dealt. */
  const leaveGame = () => {
    setLeaving(true)
    leave()
    void useSlowGames.getState().refresh()
    router.push('/game')
  }

  /**
   * To this game's session review. A slow game keeps your seat, as Back does; a
   * fast one is over for you by now, so the seat goes. The hands are already
   * kept on this device (lib/multiplayer/review).
   */
  const review = () => {
    if (!code) return
    sound.play('tap')
    setLeaving(true)
    useMedia.getState().stop()
    if (slow) exit()
    else leave()
    router.push(`/game/review?room=${code}`)
  }

  if (leaving) return <Waiting label="正在离桌" />
  if (!roomsConfigured()) return <Unavailable />
  if (!code) return <NoRoom message="链接中没有房间码。" />
  if (!sitting) return <JoinGate code={code} />

  if (connection === 'gone' || (!view && error)) {
    return <NoRoom message={(error && ERROR_COPY[error]) ?? 'The table closed.'} />
  }
  if (!view) return <Waiting label="正在入座" />

  // Camera and mic at the tables friends share by code: a private room or a
  // slow game. A room hosted without the membership has neither: its host
  // sees them locked in the lobby (a tap leads to the membership), and once
  // the cards are dealt nobody sees them, so the hands carry nothing about
  // buying. A view from a server older than the rule has no `media`.
  const canShow = hosted(view) && mediaSupported() && (!inApp() || appSupports('media'))
  const media = view.media !== false
  const live = canShow && media

  return (
    <>
      {live && <MeshLink />}
      {view.phase === 'lobby' ? (
        <RoomLobby
          view={view}
          live={live || (canShow && view.isHost)}
          onLeave={goBack}
          onLeaveGame={leaveGame}
        />
      ) : view.hand ? (
        <RoomTable
          view={view}
          live={live}
          onLeave={goBack}
          onLeaveGame={leaveGame}
          onReview={member ? review : undefined}
          onHostOwn={notMember && view.kind === 'private' && !view.isHost ? leaveTo : undefined}
        />
      ) : (
        <Waiting label="正在发牌" />
      )}
    </>
  )
}

/**
 * Keeps one camera-and-mic connection open to every other person in the room,
 * and closes them all when you leave. Renders nothing.
 */
function MeshLink() {
  const view = useRoom((s) => s.view)
  const media = useRoom((s) => s.media)
  const me = view?.you ?? null
  // The seats whose sockets are open, which is what `media` is keyed by.
  const peers = Object.keys(media)
    .filter((id) => id !== me)
    .sort()
    .join(',')
  const session = useRoom((s) => s.session)
  useEffect(() => {
    if (me) useMedia.getState().connect(me, peers ? peers.split(',') : [])
  }, [me, peers])
  // A new socket starts with your camera and mic marked off on the server.
  // If they are on here, say so again.
  useEffect(() => {
    const { camera, mic } = useMedia.getState()
    if (session > 0 && (camera || mic)) useRoom.getState().setMedia({ camera, mic })
  }, [session])
  useEffect(() => () => useMedia.getState().stop(), [])
  return null
}

/** Back from a room's own screens goes to multiplayer, not the lobby. */
function useToMultiplayer(): () => void {
  const router = useRouter()
  return () => router.push('/game/multiplayer')
}

function JoinGate({ code }: { code: string }) {
  const toMultiplayer = useToMultiplayer()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const signedIn = useSync((s) => s.status === 'signed-in') || devSignedIn()
  const ready = useSync((s) => s.ready)
  const hasPlayer = useProfile((s) => s.created && Boolean(s.avatar))
  const enter = useRoom((s) => s.enter)
  const [peek, setPeek] = useState<RoomPeek | null | 'loading'>('loading')
  const [account, setAccount] = useState<AccountMode | null>(null)
  // A slow game you are already in (a notification, an email, a bookmark):
  // straight back to your seat, no Join to press.
  const mine = useSlowGames((s) => s.games.some((g) => g.code === code && g.phase !== 'closed'))
  useEffect(() => {
    if (mine && signedIn) enter(code)
  }, [mine, signedIn, code, enter])

  useEffect(() => {
    let live = true
    void peekRoom(code).then((p) => {
      if (live) setPeek(p)
    })
    return () => {
      live = false
    }
  }, [code])

  if (peek === 'loading' || !ready) return <Waiting label="正在查找房间" />
  if (!peek || peek.phase === 'closed' || peek.phase === 'finished') {
    return signedIn ? <NoRoom message={ERROR_COPY['no-room']!} /> : <TableOver code={code} />
  }
  const venue = venueById(peek.venueId)
  // Coming back to a game already dealt is never refused for the Roll: the
  // buy-in went in on the deal.
  const short = peek.phase === 'lobby' && peek.forRoll !== false && spendable < peek.buyIn
  const full = peek.phase === 'lobby' && peek.seated >= peek.maxSeats
  // Signed out, nobody can be one of the players already dealt in.
  const shut = !signedIn && (full || peek.phase === 'playing')
  const openAccount = (mode: AccountMode) => {
    sound.play('tap')
    setAccount(mode)
  }

  return (
    <PageShell leading="back" backLabel="多人游戏" onBack={toMultiplayer}>
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
        {hasPlayer || shut ? (
          <div className="grid size-14 place-items-center rounded-full bg-foreground/[0.06]">
            <Users className="size-6" />
          </div>
        ) : null}
        <div>
          <p className="text-2xs uppercase tracking-[0.25em] text-muted-foreground">房间 {code}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {peek.kind === 'quick'
              ? '你的快速匹配'
              : peek.host
                ? peek.kind === 'slow'
                  ? `${peek.host}的慢速局`
                  : `${peek.host}的牌桌`
                : '牌桌'}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {venue?.name ?? 'Ladder'} 注额 ·{' '}
            {peek.kind === 'slow' && peek.moveHours ? `每步 ${peek.moveHours} 小时 · ` : ''}
            {peek.forRoll === false ? '休闲局' : `买入 ${money(peek.buyIn)}`} · {peek.seated} /{' '}
            {peek.maxSeats} 已入座
          </p>
        </div>

        {shut ? (
          <>
            <p className="text-sm text-muted-foreground">
              {full ? ERROR_COPY.full : ERROR_COPY.started}
            </p>
            <Link
              href="/game?account=new"
              onClick={() => sound.play('call')}
              className={primaryButton}
            >
              免费注册
            </Link>
            <button type="button" onClick={() => openAccount('signin')} className={quietButton}>
              已有账号？登录
            </button>
          </>
        ) : !hasPlayer ? (
          <MakePlayer onSignIn={signedIn ? null : () => openAccount('signin')} />
        ) : !signedIn ? (
          <>
            <p className="text-sm text-muted-foreground">免费账号即可加入好友桌。</p>
            <button type="button" onClick={() => openAccount('signup')} className={primaryButton}>
              免费注册并加入
            </button>
            <button type="button" onClick={() => openAccount('signin')} className={quietButton}>
              已有账号？登录
            </button>
          </>
        ) : full ? (
          <p className="text-sm text-muted-foreground">{ERROR_COPY.full}</p>
        ) : short ? (
          <>
            <p className="text-sm text-muted-foreground">
              买入需 {money(peek.buyIn)} ，你现有 {money(spendable)}。去晋级赛赢些筹码再回来吧。
            </p>
            <Link href="/game" className={secondaryButton}>
              参加晋级赛
            </Link>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              sound.play('call')
              enter(code)
            }}
            className={primaryButton}
          >
            {peek.phase === 'playing' ? '返回牌桌' : '加入'}
          </button>
        )}
      </div>
      <AccountDialog
        open={account !== null}
        mode={account ?? 'signin'}
        onOpenChange={(o) => {
          if (!o) setAccount(null)
        }}
      />
    </PageShell>
  )
}

/**
 * Somebody opening an invite with no player on this device makes one here, the
 * same face and name as the welcome flow's first step, and stays on the room.
 * The account comes next, on the same screen.
 */
function MakePlayer({ onSignIn }: { onSignIn: (() => void) | null }) {
  const createProfile = useProfile((s) => s.createProfile)
  const [spec, setSpec] = useState<AvatarSpec>(() => ({
    seed: freshSeed(),
    backgroundColor: AVATAR_BG_SWATCHES[1],
  }))
  const [name, setName] = useState('')

  const make = () => {
    if (!name.trim()) return
    sound.play('call')
    createProfile(name, spec)
  }

  return (
    <>
      <div className="w-full rounded-3xl border border-foreground/10 bg-foreground/[0.02] p-5">
        <p className="mb-4 font-semibold">创建角色</p>
        <AvatarEditor
          spec={spec}
          name={name}
          onSpecChange={setSpec}
          onNameChange={setName}
          onSubmit={make}
          avatarSize={96}
          compact
        />
      </div>
      <button type="button" onClick={make} disabled={!name.trim()} className={primaryButton}>
        下一步
      </button>
      {onSignIn && (
        <button type="button" onClick={onSignIn} className={quietButton}>
          已有账号？登录
        </button>
      )}
    </>
  )
}

/**
 * A finished table's link, opened by someone signed out: most likely a friend
 * of a friend who has never played. The game is gone, so the screen sells the
 * one that never closes: the homepage's recorded hand and its Play button,
 * which takes a newcomer through the welcome flow to their first table.
 */
function TableOver({ code }: { code: string }) {
  const toMultiplayer = useToMultiplayer()
  const created = useProfile((s) => s.created)
  return (
    <PageShell leading="back" backLabel="多人游戏" onBack={toMultiplayer}>
      <div className="grid flex-1 grid-cols-1 items-center gap-10 py-8 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:py-14">
        <div className="max-w-xl">
          <span
            style={riseDelay(0)}
            className="rise-in inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.03] px-3 py-1 text-xs font-medium text-muted-foreground"
          >
            <Spade className="size-3.5 fill-current text-pip" />
            房间 {code} 已关闭
          </span>
          <h1
            style={riseDelay(1)}
            className="rise-in mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-balance md:text-5xl"
          >
            牌局已结束。
            <br />
            下一局，来 Pip 玩。
          </h1>
          <p
            style={riseDelay(2)}
            className="rise-in mt-5 text-lg leading-relaxed text-muted-foreground text-pretty"
          >
            免费在浏览器中与 AI 常客玩德州扑克，入座就能开局，底牌旁显示胜率。
          </p>
          <div style={riseDelay(3)} className="rise-in mt-8">
            <PlayButton size="lg" />
          </div>
          {!created && (
            <p style={riseDelay(4)} className="rise-in mt-4 text-sm text-muted-foreground">
              已有账号？{' '}
              <Link
                href="/game?account=signin"
                className="font-medium text-foreground underline-offset-2 transition hover:text-pip hover:underline"
              >
                登录
              </Link>
            </p>
          )}
        </div>
        <HeroTable />
      </div>
    </PageShell>
  )
}

const primaryButton =
  'flex w-full items-center justify-center rounded-2xl bg-primary py-4 text-base font-semibold text-primary-foreground transition enabled:hover:bg-primary/90 enabled:active:scale-[0.98] disabled:opacity-30'
const secondaryButton =
  'rounded-2xl bg-foreground/[0.08] px-6 py-3 font-semibold transition hover:bg-foreground/[0.14]'
const quietButton =
  '-mt-3 flex min-h-11 w-full items-center justify-center text-sm text-muted-foreground transition hover:text-foreground'

function Waiting({ label }: { label: string }) {
  return (
    <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  )
}

function NoRoom({ message }: { message: string }) {
  const toMultiplayer = useToMultiplayer()
  return (
    <PageShell leading="back" backLabel="多人游戏" onBack={toMultiplayer}>
      <div className="mx-auto flex max-w-sm flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
        <p className="text-muted-foreground">{message}</p>
        <Link href="/game/multiplayer" className={secondaryButton}>
          多人游戏
        </Link>
      </div>
    </PageShell>
  )
}

function Unavailable() {
  return <NoRoom message="当前版本未开启多人游戏。" />
}

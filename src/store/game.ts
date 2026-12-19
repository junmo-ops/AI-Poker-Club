'use client'

import { freeOpponents, type FreeVenue as Venue } from '@/config/freeTable'
import { remember, token, hints, recall, onMemoryReset } from '@/lib/llm/longMemory'
import { recordFreeHand } from '@/lib/freeStats'
import { saveFree, tableOwnership, withTableLock } from '@/lib/freeSave'
import type { Observation } from '@/lib/llm/observation'
import {
  observeMoves,
  pace,
  afterFold,
  decisionMode,
  talkRate,
  modelTalkEnabled,
} from '@/lib/llm/talkPreference'
import { personaFor, freshTalk, type TalkMemory } from '@/lib/llm/persona'
import { thinkingMs } from '@/lib/llm/thinking'
import { PublicHistory } from '@/lib/llm/tableEvents'
import { publicChat, requestChat, describeEvent, chatPrompt } from '@/lib/llm/chat'
import { requestSeatMove, logMove, type Decision } from '@/lib/llm/bridge'
import { decisionHealth, decisionWindow } from '@/lib/llm/decisionWindow'
import { MAX_DECISION_MS } from '@/lib/llm/serverProfiles'
import { create } from 'zustand'
import type { AvatarSpec } from '@/lib/avatar'
import { sound } from '@/lib/sound'
import { characterById, type Form } from '@/config/cast'
import type { AiProfile } from '@/lib/poker/ai/policy'
import { emptySeatStats, type SeatStats } from '@/lib/reads'
import {
  startHand,
  applyAction,
  legalActions,
  isHandComplete,
  potSize,
  type Action,
  type HandState,
  type SeatConfig,
} from '@/lib/poker/engine'
import { decideAction } from '@/lib/poker/ai/policy'
import {
  createTableMemory,
  credibility,
  observeAction,
  observeHandEnd,
  type TableMemory,
} from '@/lib/poker/ai/memory'
import { tableAi } from '@/lib/poker/ai/tableAi'
import { heroEquity } from '@/lib/poker/heroEquity'
import { cryptoRng } from '@/lib/cryptoRng'
import { formatChips } from '@/lib/useMoney'
import { useProfile } from './profile'

export interface SeatMeta {
  social?: boolean
  id: string
  name: string
  avatar: AvatarSpec
  isHuman: boolean
  /** Chip stack carried across hands (mirrors the engine between hands). */
  stack: number
  /** Flavour for opponents (shown when you tap them). */
  style?: string
  bio?: string
  lastMove?: { source: 'classic' | 'llm' | 'fallback'; ms: number; backup?: string }
  /** Which cast character sits here (see config/cast.ts). */
  characterId?: string
  /** This seat's AI profile: the venue's, nudged by the character. */
  ai?: AiProfile
  /** Tonight's form (config/cast `Form`), already applied to `ai`. Absent reads as usual. */
  form?: Form
}
export type GameStatus = 'idle' | 'playing' | 'handover' | 'busted'
export type { HandActionEvent, HandBoardEvent, HandEvent, HandRecord } from '@/lib/handRecord'
import type { HandEvent, HandRecord } from '@/lib/handRecord'

const HUMAN_ID = 'hero'
interface GameState {
  venue: Venue | null
  seats: SeatMeta[]
  hand: HandState | null
  status: GameStatus
  buttonSeatId: string | null
  heroEquity: number | null
  aiThinkingId: string | null
  longThinking: boolean
  localDecision: (() => void) | null
  message: string | null
  smallBlind: number
  bigBlind: number
  /** Current hand number at this table. */
  handIndex: number
  /** Timeline of the previous completed hand (for the history dialog). */
  observations: Observation[]
  lastObservations: Observation[]
  lastHand: HandRecord | null
  seatStats: Record<string, SeatStats>
  talk: string | null
  spoken: string | null
  sitDown: (venue: Venue, human: { name: string; avatar: AvatarSpec }) => void
  resumeTable: (venue: Venue, snapshot: TableSnapshot) => void
  fastForward: boolean | null
  toggleFast: () => void
  freePaused: boolean
  saveIssue: 'write' | 'conflict' | null
  checkTable: () => boolean
  retrySave: () => void
  freeNotice: string | null
  pauseFree: (paused: boolean) => void
  pauseAI: (paused: boolean) => void
  act: (action: Action) => void
  nextHand: () => void
  leave: () => void
}
let wakeTurn: (() => void) | null = null
let activeTopic: {
  id: string
  controller: AbortController
  timer: ReturnType<typeof setTimeout> | null
} | null = null
function cancelChat(reason = '离桌或切桌') {
  const topic = activeTopic
  if (!topic) return
  activeTopic = null
  if (topic.timer) clearTimeout(topic.timer)
  topic.controller.abort()
  console.info('[pip-chat]', JSON.stringify({ id: topic.id, phase: 'end', reason }))
}
let pending: AbortController | null = null
let turnTimer: ReturnType<typeof setTimeout> | null = null
function clearTimers() {
  cancelChat()
  sound.stopFidget()
  if (turnTimer) clearTimeout(turnTimer)
  turnTimer = null
  pending?.abort()
  pending = null
}
export interface LiveHand {
  observations?: Observation[]
  hand: HandState
  /** Timeline so far, so hand history survives the refresh. */
  events: HandEvent[]
  /** Who has already been counted as voluntarily in. VPIP is once per hand. */
  vpip: string[]
  /** Session reads plus legacy fields kept for T09.1 rollback. */
  stats: Record<string, SeatStats>
  heroFlushed: SeatStats
  castFlushed: Record<string, SeatStats>
  /** Hand number on display. Free tables keep the blind level at zero. */
  handIndex: number
  blindLevel: number
  /** Zero for free tables. Still present so T09.1 can read this snapshot. */
  aiDraws: number
}

export interface TableSnapshot {
  memoryHand?: string
  venueId: string
  /** Stacks as of the coming (re-)deal. */
  seats: SeatMeta[]
  /** Button to use for the (re-)deal on resume. */
  buttonSeatId: string
  handIndex: number
  heroLow: number
  reads?: TableMemory
  dialogue?: TalkMemory
  live?: LiveHand
}
let currentEvents: HandEvent[] = []
let heroLowTide = Infinity
let tableReads: TableMemory = createTableMemory()
let seatStatsLive: Record<string, SeatStats> = {}
let heroTendencyFlushed: SeatStats = emptySeatStats()

let castFlushed: Record<string, SeatStats> = {}
const TALK_MIN_GAP_HANDS = 4
let lastTalkHand = -TALK_MIN_GAP_HANDS

function maybeTalk(
  kind: 'seat' | 'win' | 'read',
  seat: SeatMeta | undefined,
  handIndex: number,
  chance: number,
): string | null {
  if (!useProfile.getState().tableTalk) return null
  if (handIndex - lastTalkHand < TALK_MIN_GAP_HANDS) return null
  if (Math.random() > chance) return null
  const all = seat?.characterId ? characterById(seat.characterId)?.lines : undefined
  // A quiet or loud night opens with its own line, where the character has one.
  const tonight =
    kind === 'seat' && seat?.form && seat.form !== 'usual' ? all?.[seat.form] : undefined
  const lines = tonight ?? all?.[kind]
  if (!lines || lines.length === 0) return null
  lastTalkHand = handIndex
  return lines[Math.floor(Math.random() * lines.length)]
}
function heroCalledDown(hand: HandState): boolean {
  const hero = hand.players.find((p) => p.id === HUMAN_ID)
  const result = hand.result
  if (!hero || !result?.showdown || hero.status === 'folded') return false
  if (result.potsAwarded.some((pot) => pot.winners.includes(HUMAN_ID))) return false
  return credibility(tableReads, HUMAN_ID, false) < READ_TALK_BELOW
}

/** How little the player's bets must mean before the table says so. */
const READ_TALK_BELOW = 0.6

/** Who has voluntarily put chips in this hand already (VPIP counts once per hand). */
let vpipThisHand = new Set<string>()
const statsFor = (id: string): SeatStats => (seatStatsLive[id] ??= emptySeatStats())

function tableTempo(hand: HandState) {
  const folded = hand.players.some((p) => p.id === HUMAN_ID && p.status === 'folded')
  const fast =
    folded &&
    (afterFold.read() === 'classic' ||
      (useGame.getState().fastForward ?? afterFold.read() === 'fast'))
  return fast || pace.read() === 'quick' ? 0 : pace.read() === 'immersive' ? 1.5 : 1
}

/** Record one action (and any board cards it dealt) into the running timeline. */
function recordStep(prev: HandState, action: Action, next: HandState) {
  if (next.community.length > prev.community.length)
    sound.board(prev.community.length, next.community.length, tableTempo(next))
  const actor = prev.players[prev.toActIndex]
  if (actor) {
    observeAction(tableReads, prev, action)
    const legal = legalActions(prev)
    const amount =
      action.type === 'call'
        ? legal?.callAmount
        : action.type === 'bet' || action.type === 'raise'
          ? action.amount
          : undefined
    currentEvents.push({
      kind: 'action',
      playerId: actor.id,
      playerName: actor.name,
      type: action.type,
      amount,
    })

    // Tendencies (feeds the reads in the player dialog).
    const stats = statsFor(actor.id)
    const facingBet = (legal?.callAmount ?? 0) > 0
    if (facingBet) stats.betsFaced++
    if (action.type === 'fold' && facingBet) stats.foldsToBet++
    if (action.type === 'call') stats.calls++
    if (action.type === 'bet' || action.type === 'raise') stats.raises++
    const voluntary =
      prev.street === 'preflop' &&
      (action.type === 'bet' || action.type === 'raise' || (action.type === 'call' && facingBet))
    if (voluntary && !vpipThisHand.has(actor.id)) {
      vpipThisHand.add(actor.id)
      stats.vpipHands++
    }
  }
  const dealt = next.community.length - prev.community.length
  if (dealt > 0) {
    const label =
      dealt > 1 && next.community.length === 5 && prev.community.length < 4
        ? 'Runout'
        : next.community.length === 3
          ? 'Flop'
          : next.community.length === 4
            ? 'Turn'
            : 'River'
    currentEvents.push({ kind: 'board', label, cards: next.community.slice() })
  }
}

export const useGame = create<GameState>((set, get) => {
  const health = decisionHealth()
  let timingHand: HandState | null = null
  let turnStarted = 0
  let dialogue = freshTalk()
  const speechOn = () => useProfile.getState().tableTalk && modelTalkEnabled()
  let memoryHand = ''
  let informed: AbortController | undefined
  onMemoryReset(() => {
    if (!get().venue?.free) return
    cancelChat('记忆设置变化')
    if (informed && pending === informed) {
      informed = undefined
      sound.stopFidget()
      pending.abort()
      pending = null
      if (!get().freePaused && get().status === 'playing') progress()
    }
  })
  let history = new PublicHistory()
  let nextLine = 0
  const speakers = new Map<string, number>()
  function offerChat(before: HandState, hand: HandState, quiet = false) {
    const { venue, seats, handIndex, freePaused, status } = get()
    if (
      !venue ||
      freePaused ||
      !speechOn() ||
      hand.variant !== 'holdem' ||
      hand.mystery ||
      !['playing', 'handover'].includes(status)
    ) {
      cancelChat('当前牌桌不发言')
      return
    }
    const ref = (id: string) =>
      id === HUMAN_ID ? 'hero' : (seats.find((s) => s.id === id)?.characterId ?? null)
    const event = history.observe(before, hand, handIndex, ref)
    if (quiet) {
      cancelChat('加速结算')
      return
    }
    if (event) cancelChat('新事件接替')
    else if (hand.result || hand.street !== before.street)
      cancelChat(hand.result ? '本手结算' : '进入下一轮')
    if (!event) return
    const rate = talkRate.read()
    const important = [
      'shove',
      'reraise',
      'swing',
      'river',
      'caught',
      'heavy',
      'streak',
      'change',
    ].includes(event.type)
    const probability = {
      rare: important ? 0.5 : 0.16,
      normal: important ? 0.94 : 0.62,
      often: important ? 1 : 0.92,
    }[rate]
    if (Math.random() >= probability) return
    const candidates = seats.flatMap((seat) => {
      if (seat.isHuman || !seat.characterId || !hand.players.some((p) => p.id === seat.id))
        return []
      const profile = venue.free.profiles[Number(seat.id.slice(2))]
      const persona = personaFor(seat, true)
      return profile && persona ? [{ seat, persona, profile }] : []
    })
    if (!candidates.length) return
    const id = `${handIndex}-${hand.actions.length}`
    const controller = new AbortController()
    const start = Date.now()
    const topic = { id, controller, timer: null as ReturnType<typeof setTimeout> | null }
    activeTopic = topic
    const trace = (entry: object) => console.info('[pip-chat]', JSON.stringify({ id, ...entry }))
    trace({
      phase: 'start',
      event: describeEvent(event),
      street: hand.street,
      board: hand.community.map((c) => c.rank + c.suit),
      pot: potSize(hand),
    })
    const current = () => {
      const state = get()
      return (
        activeTopic === topic &&
        !controller.signal.aborted &&
        state.venue === venue &&
        state.handIndex === handIndex &&
        state.hand?.street === hand.street &&
        !state.saveIssue &&
        tableOwnership() === 'current' &&
        !state.freePaused &&
        speechOn() &&
        Date.now() - start < 10000
      )
    }
    const speak = (previous?: { id: string; line: string }) => {
      if (activeTopic !== topic) return
      if (!current()) return cancelChat('话题过期或已关闭')
      const now = Date.now()
      const snapshot = get().hand!
      const pool = candidates.filter(
        (c) => c.persona.id !== previous?.id && (speakers.get(c.seat.id) ?? 0) <= now,
      )
      if (!pool.length) return cancelChat('没有可接话的角色')
      const live = pool.filter((c) =>
        snapshot.players.some((p) => p.id === c.seat.id && p.status !== 'folded'),
      )
      const available = live.length ? live : pool
      const observers = available.filter((c) => c.persona.id !== event.actor)
      const pickFrom = observers.length ? observers : available
      const speaker =
        pool.find((c) => c.persona.id === (previous ? event.actor : event.other)) ??
        pickFrom[Math.floor(Math.random() * pickFrom.length)]
      const { seat, persona, profile } = speaker
      const data = publicChat(
        snapshot,
        seat.id,
        persona,
        event,
        history.related(handIndex, event, persona.id),
        previous ? [`${previous.id}：${previous.line}`] : [],
      )
      if (!data) return cancelChat('牌局已变化')
      if (!previous && !data.history.length) data.recollection = recall(persona.id, event)
      const name = characterById(persona.id)!.name
      trace({ phase: 'request', name, context: chatPrompt(data).data })
      topic.timer = setTimeout(() => cancelChat('对话超时'), 3500)
      void requestChat(data, profile, controller.signal)
        .then((line) => {
          if (activeTopic !== topic) return
          if (topic.timer) clearTimeout(topic.timer)
          if (!current() || get().hand!.actions.length > snapshot.actions.length + 1)
            return cancelChat('响应过期')
          if (!line) return cancelChat('沉默或内容未通过校验')
          const time = Date.now()
          nextLine = time + { rare: 4000, normal: 2800, often: 2150 }[rate]
          speakers.set(seat.id, time + (rate === 'often' ? 5500 : 9000))
          lastTalkHand = handIndex
          dialogue = { last: handIndex, offered: handIndex, recent: [] }
          set({ spoken: `${name}：${line}`, talk: null })
          trace({
            phase: 'line',
            name,
            line,
            replyTo: previous ? characterById(previous.id)?.name : null,
          })
          if (previous) return cancelChat('已回应一次')
          if (rate === 'rare' || Math.random() > (rate === 'often' ? 0.88 : 0.52))
            return cancelChat('单句收尾')
          topic.timer = setTimeout(() => speak({ id: persona.id, line }), nextLine - time)
        })
        .catch(() => {
          if (activeTopic === topic) cancelChat('请求失败')
        })
    }
    if (nextLine > Date.now()) topic.timer = setTimeout(() => speak(), nextLine - Date.now())
    else speak()
  }
  let retry: (() => void) | null = null
  function checkTable() {
    if (!get().venue) return false
    const owner = tableOwnership()
    if (owner === 'current') return true
    clearTimers()
    set({
      saveIssue: owner === 'conflict' ? 'conflict' : 'write',
      localDecision: null,
      longThinking: false,
    })
    return false
  }
  function persistHand(snapshot: TableSnapshot) {
    if (dialogue.offered) snapshot.dialogue = dialogue
    const spec = get().venue?.free
    if (!spec || !checkTable()) return false
    if (saveFree({ spec, snapshot: { ...snapshot, memoryHand } })) return true
    if (checkTable()) set({ saveIssue: 'write' })
    return false
  }

  /** Seat configs (id/name/stack) for players still holding chips, in seat order. */
  function liveSeatConfigs(): SeatConfig[] {
    return get()
      .seats.filter((s) => s.stack > 0)
      .map((s) => ({ id: s.id, name: s.name, stack: s.stack }))
  }

  /**
   * Snapshot the hand in progress. Called on the deal and after every action so
   * that whenever the tab dies, the hand can be picked up exactly where it was
   * rather than re-dealt (#22).
   *
   * `seats` stay at their start-of-hand stacks. `finishHand` is what writes
   * stacks back, so the chips still in front of players live on `hand` alone.
   */
  function saveLiveHand() {
    const { venue, hand, seats, buttonSeatId, handIndex } = get()
    if (!venue || !hand || !buttonSeatId) return
    return persistHand({
      venueId: venue.id,
      seats,
      buttonSeatId,
      // The between-hands fallback: `handIndex` counts the hand just dealt, so
      // deal it again if `live` is ever missing.
      handIndex: handIndex - 1,
      heroLow: heroLowTide,
      reads: tableReads,
      live: {
        observations: get().observations,
        hand,
        events: currentEvents.slice(),
        vpip: [...vpipThisHand],
        stats: { ...seatStatsLive },
        heroFlushed: { ...heroTendencyFlushed },
        castFlushed: { ...castFlushed },
        handIndex,
        blindLevel: 0,
        aiDraws: 0,
      },
    })
  }

  function dealHand(buttonSeatId: string) {
    cancelChat('开始下一手')
    const configs = liveSeatConfigs()
    const buttonIndex = Math.max(
      0,
      configs.findIndex((c) => c.id === buttonSeatId),
    )
    const { venue, handIndex } = get()
    if (!venue) return
    memoryHand = token()
    const { smallBlind, bigBlind } = venue
    const hand = startHand({
      seats: configs,
      buttonIndex,
      smallBlind,
      bigBlind,
      rng: cryptoRng,
      variant: 'holdem',
    })
    sound.play('deal', { fast: pace.read() === 'quick' })
    currentEvents = []
    vpipThisHand = new Set()
    for (const c of configs) statsFor(c.id).handsDealt++
    set({
      hand,
      observations: [],
      seats: get().seats.map((s) => ({ ...s, lastMove: undefined })),
      status: 'playing',
      talk: null,
      spoken: null,
      seatStats: { ...seatStatsLive },
      buttonSeatId: configs[buttonIndex].id,
      smallBlind,
      bigBlind,
      handIndex: handIndex + 1,
      fastForward: null,
      freeNotice: null,
    })
    // A refresh from here on resumes into this exact hand.
    saveLiveHand()
    progress()
  }

  /** Advance the turn loop: schedule AI, or hand control to the human. */
  function progress() {
    if (get().saveIssue || !checkTable()) return
    const { hand } = get()
    if (!hand) return
    if (isHandComplete(hand)) {
      finishHand()
      return
    }

    const toAct = hand.players[hand.toActIndex]
    if (!toAct) return

    if (toAct.id === HUMAN_ID) {
      set({ aiThinkingId: null, heroEquity: computeHeroEquity(hand) })
      sound.play('turn')
      return
    }

    // AI to act — pause for feel, then decide. Slower while the human is live.
    const hero = hand.players.find((p) => p.id === HUMAN_ID)
    const folded = hero?.status === 'folded'
    const accelerated = folded && afterFold.read() === 'classic'
    const fast = () => folded && (get().fastForward ?? afterFold.read() === 'fast')

    if (timingHand !== hand) {
      timingHand = hand
      turnStarted = performance.now()
    }
    const started = turnStarted

    set({ aiThinkingId: toAct.id, heroEquity: null, longThinking: false, localDecision: null })
    pending?.abort()
    if (turnTimer) clearTimeout(turnTimer)
    if (typeof document !== 'undefined' && document.hidden) {
      pending = null
      return
    }
    const turn = new AbortController()
    pending = turn
    const current = () => pending === turn && get().hand === hand && get().aiThinkingId === toAct.id
    turnTimer = setTimeout(async () => {
      if (!current()) return
      turnTimer = null
      const cur = hand
      const venue = get().venue!
      const actor = get().seats.find((s) => s.id === toAct.id)
      const seatAi = actor?.ai
      const rng = Math.random
      const model = venue.free.profiles[Number(toAct.id.slice(2))]
      const useModel =
        model && !accelerated && cur.variant === 'holdem' && get().status === 'playing'
      const index = get().handIndex
      const persona = useModel ? personaFor(actor, false) : undefined
      const longReads =
        persona && decisionMode.read() === 'assisted'
          ? hints(cur, get().seats, persona.id)
          : undefined
      informed = longReads ? turn : undefined
      const observe = observeMoves.read() === 'on'
      let waitingOn: string | undefined
      const wait = useModel
        ? await decisionWindow(
            started,
            turn.signal,
            (signal, deadline) =>
              requestSeatMove(
                cur,
                signal,
                current,
                model,
                persona,
                decisionMode.read() === 'assisted' ? tableReads : undefined,
                longReads,
                observe,
                {
                  deadline,
                  health,
                  attempting: (id) => {
                    waitingOn = id
                  },
                },
              ),
            (takeLocal) => {
              if (current())
                set({
                  localDecision: takeLocal
                    ? () => {
                        if (current() && checkTable()) takeLocal()
                      }
                    : null,
                })
            },
            () => {
              if (!current()) return
              if (!get().longThinking) set({ longThinking: true })
              if (!fast()) sound.fidget()
            },
          )
        : undefined
      if (current() && useModel) {
        sound.stopFidget()
        set({ localDecision: null, longThinking: false })
      }
      if (wait && 'end' in wait && wait.end === 'deadline' && waitingOn && current())
        health.note(waitingOn, 'timeout')
      const result: Decision | undefined =
        wait &&
        ('value' in wait
          ? wait.value
          : {
              source: wait.end === 'stale' ? ('cancelled' as const) : ('fallback' as const),
              reason: wait.end,
              profile: model!,
              action: null,
              ms: Math.round(performance.now() - started),
            })
      if (!current() || result?.source === 'cancelled') {
        if (result)
          logMove(toAct.id, index, cur.street, null, {
            ...result,
            source: 'cancelled',
            reason: 'stale',
          })
        return
      }
      const classicStart = performance.now()
      const action: Action =
        result?.action ?? decideAction(cur, tableAi(seatAi ?? venue.ai, venue), rng, tableReads)
      const elapsed = result?.ms ?? Math.round(performance.now() - classicStart)
      {
        const duration = thinkingMs(cur, action, actor, pace.read())
        const remaining = () =>
          Math.min(MAX_DECISION_MS, accelerated ? 100 : fast() ? 150 : duration) -
          (performance.now() - started)
        if (remaining() > 0)
          await new Promise<void>((resolve) => {
            const done = () => {
              if (turnTimer) clearTimeout(turnTimer)
              turnTimer = null
              wakeTurn = null
              turn.signal.removeEventListener('abort', done)
              resolve()
            }
            const schedule = () => {
              if (turnTimer) clearTimeout(turnTimer)
              turnTimer = setTimeout(done, Math.max(0, remaining()))
            }
            wakeTurn = schedule
            turn.signal.addEventListener('abort', done, { once: true })
            schedule()
          })
        if (!current()) {
          if (result)
            logMove(toAct.id, index, cur.street, null, {
              ...result,
              source: 'cancelled',
              reason: 'stale',
            })
          return
        }
      }
      await withTableLock(() => {
        if (result?.source === 'cancelled' || !current() || !checkTable() || get().saveIssue) return
        pending = null
        playActionSound(action, cur, accelerated || fast())
        const next = applyAction(cur, action)
        logMove(
          toAct.id,
          index,
          cur.street,
          action,
          result,
          accelerated,
          performance.now() - started,
        )
        recordStep(cur, action, next)
        const source = result?.source ?? 'classic'
        const cost = action.type === 'call' ? legalActions(cur)?.callAmount : action.amount
        const observation: Observation = {
          index: cur.actions.length,
          playerId: toAct.id,
          name: toAct.name,
          street: cur.street,
          type: action.type,
          amount: cost,
          allIn:
            !!cost &&
            (action.type === 'call'
              ? cost === toAct.stack
              : cost === toAct.stack + toAct.committedThisStreet),
          source,
          ms: elapsed,
          ...(result?.source === 'llm'
            ? {
                model: result.modelLabel || result.backup || result.profile,
                backup: !!result.backup,
                summary: result.summary,
              }
            : {}),
        }

        set({
          hand: next,
          observations: [...get().observations, observation],
          seats: get().seats.map((s) =>
            s.id === toAct.id
              ? { ...s, lastMove: { source, ms: result?.ms ?? 0, backup: result?.backup } }
              : s,
          ),
          freeNotice: accelerated
            ? '已弃牌 · 传统 AI 加速结算'
            : source === 'fallback'
              ? result?.reason === 'manual'
                ? null
                : result?.reason === 'quota'
                  ? '联网次数已用完，本次由传统 AI 接替'
                  : '联网暂不可用，本次由传统 AI 接替'
              : result?.backup
                ? '已切换至备用对手'
                : null,
        })
        saveLiveHand()
        progress()
        if (!get().saveIssue) offerChat(cur, next, accelerated || fast())
      })
    }, 0)
  }

  function finishHand() {
    const { hand, seats, venue } = get()
    if (!hand || !venue) return

    // Here rather than per action, so a hand the deal itself finished counts too.
    observeHandEnd(tableReads, hand)
    const stackById = new Map(hand.players.map((p) => [p.id, p.stack]))
    const nextSeats = seats.map((s) => ({ ...s, stack: stackById.get(s.id) ?? s.stack }))

    const result = hand.result
    if (result?.showdown) {
      for (const p of hand.players) {
        if (p.status !== 'folded' && p.status !== 'out') statsFor(p.id).showdowns++
      }
    }
    const heroStackBefore = seats.find((s) => s.id === HUMAN_ID)?.stack ?? 0
    const record = buildHandRecord(hand, { ...get(), heroStackBefore })
    set({
      lastHand: record,
      lastObservations: get().observations,
      seatStats: { ...seatStatsLive },
    })
    const won = (result?.payouts[HUMAN_ID] ?? 0) > 0
    if (result)
      sound.play(won ? 'win' : result.showdown ? 'lose' : 'tap', {
        settle: true,
        bb: potSize(hand) / hand.bigBlind,
        fast: tableTempo(hand) === 0,
      })
    const settle = () => {
      if (!checkTable()) return
      if (
        (result &&
          hand.players.some((p) => p.id === HUMAN_ID) &&
          !recordFreeHand(memoryHand, hand.bigBlind, record.heroDelta)) ||
        !remember(hand, seats, venue.free.profiles, memoryHand)
      ) {
        retry = settle
        set({ saveIssue: 'write' })
        return
      }
      finishFreeHand(hand, nextSeats, stackById, potSize(hand))
    }
    settle()
  }
  function finishFreeHand(
    hand: HandState,
    nextSeats: SeatMeta[],
    stackById: Map<string, number>,
    pot: number,
  ) {
    const venue = get().venue!
    const tableStack = venue.startingStack
    const humanAlive = (stackById.get(HUMAN_ID) ?? 0) > 0
    const rebought = nextSeats.map((s) =>
      !s.isHuman && s.stack <= 0 ? { ...s, stack: tableStack } : s,
    )
    if (!humanAlive) {
      clearTimers()
      // Keep the last configuration without a live hand.
      if (!saveFree({ spec: venue.free })) {
        retry = () => finishFreeHand(hand, nextSeats, stackById, pot)
        if (checkTable()) set({ saveIssue: 'write' })
        return
      }
      set({
        seats: rebought,
        hand,
        status: 'busted',
        aiThinkingId: null,
        message: describeResult(hand),
        talk: null,
      })
      return
    }
    const winnerId = hand.result?.potsAwarded[0]?.winners[0]
    const winnerSeat =
      winnerId && winnerId !== HUMAN_ID ? get().seats.find((s) => s.id === winnerId) : undefined
    const bigPot = pot >= get().bigBlind * 20
    const talk =
      (heroCalledDown(hand) ? maybeTalk('read', winnerSeat, get().handIndex, 0.6) : null) ??
      (bigPot ? maybeTalk('win', winnerSeat, get().handIndex, 0.5) : null)

    heroLowTide = Math.min(heroLowTide, stackById.get(HUMAN_ID) ?? 0)
    if (
      !persistHand({
        venueId: venue.id,
        seats: rebought,
        buttonSeatId: nextButtonSeatId(
          rebought,
          get().buttonSeatId,
          rebought.filter((s) => s.stack > 0),
        ),
        handIndex: get().handIndex,
        heroLow: heroLowTide,
        reads: tableReads,
      })
    ) {
      retry = () => finishFreeHand(hand, nextSeats, stackById, pot)
      return
    }
    set({
      seats: rebought,
      hand,
      status: 'handover',
      aiThinkingId: null,
      message: describeResult(hand),
      talk,
    })
  }
  function dealNextHand() {
    if (!checkTable() || get().saveIssue || get().freePaused || get().status !== 'handover') return
    const live = get().seats.filter((s) => s.stack > 0)
    const nextButton = nextButtonSeatId(get().seats, get().buttonSeatId, live)
    set({ message: null })
    dealHand(nextButton)
  }

  return {
    checkTable,
    retrySave: () =>
      void withTableLock(() => {
        if (!checkTable() || get().saveIssue !== 'write') return
        set({ saveIssue: null })
        const resume = retry
        retry = null
        if (resume) resume()
        else if (get().status === 'playing' && saveLiveHand()) progress()
      }),
    saveIssue: null,
    fastForward: null,
    freePaused: false,
    freeNotice: null,
    venue: null,
    seats: [],
    hand: null,
    status: 'idle',
    buttonSeatId: null,
    heroEquity: null,
    aiThinkingId: null,
    longThinking: false,
    localDecision: null,
    message: null,
    smallBlind: 0,
    bigBlind: 0,
    handIndex: 0,
    lastHand: null,
    observations: [],
    lastObservations: [],
    seatStats: {},
    talk: null,
    spoken: null,
    sitDown: (venue, human) => {
      sound.table(true)
      clearTimers()
      timingHand = null
      health.reset()
      const stack = venue.startingStack
      heroLowTide = stack
      seatStatsLive = {}
      tableReads = createTableMemory()
      heroTendencyFlushed = emptySeatStats()
      castFlushed = {}
      nextLine = 0
      history = new PublicHistory()
      speakers.clear()
      dialogue = freshTalk()
      lastTalkHand = -TALK_MIN_GAP_HANDS
      const aiSeats: SeatMeta[] = freeOpponents(venue).map(
        ({ ch, ai, form, style, social }, i) => ({
          id: `ai${i}`,
          name: ch.name,
          avatar: ch.avatar,
          isHuman: false,
          stack,
          style,
          bio: ch.bio,
          characterId: ch.id,
          ...(social ? { social: true } : {}),
          ai,
          form,
        }),
      )
      const humanSeat: SeatMeta = {
        id: HUMAN_ID,
        name: human.name,
        avatar: human.avatar,
        isHuman: true,
        stack,
      }
      // Human sits in the middle-ish of the table for a natural layout.
      const seats = [...aiSeats]
      seats.splice(Math.floor(aiSeats.length / 2), 0, humanSeat)
      retry = null
      set({
        saveIssue: null,
        fastForward: null,
        freePaused: false,
        freeNotice: null,
        venue,
        seats,
        status: 'playing',
        message: null,
        heroEquity: null,
        aiThinkingId: null,
        smallBlind: venue.smallBlind,
        bigBlind: venue.bigBlind,
        handIndex: 0,
        lastHand: null,
        observations: [],
        lastObservations: [],
        seatStats: {},
        talk: null,
        spoken: null,
      })
      dealHand(seats[0].id)
      // Someone might say hello — one line at most, often nobody.
      const speaker = aiSeats[Math.floor(Math.random() * aiSeats.length)]
      const seatTalk = maybeTalk('seat', speaker, 0, 0.22)
      if (seatTalk) set({ talk: seatTalk })
    },

    resumeTable: (venue, snapshot) => {
      sound.table(true)
      clearTimers()
      timingHand = null
      health.reset()
      const live = snapshot.live
      heroLowTide = snapshot.heroLow
      seatStatsLive = live ? { ...live.stats } : {}
      tableReads = snapshot.reads ?? createTableMemory()
      heroTendencyFlushed = live ? { ...live.heroFlushed } : emptySeatStats()
      castFlushed = live ? { ...live.castFlushed } : {}
      currentEvents = live ? live.events.slice() : []
      vpipThisHand = new Set(live?.vpip)
      nextLine = 0
      history = new PublicHistory()
      speakers.clear()
      const saved = snapshot.dialogue
      dialogue =
        saved &&
        Array.isArray(saved.recent) &&
        Number.isSafeInteger(saved.offered) &&
        Number.isSafeInteger(saved.last)
          ? { ...saved, recent: [] }
          : freshTalk()
      lastTalkHand = dialogue.last >= 0 ? dialogue.last : -TALK_MIN_GAP_HANDS
      retry = null
      set({
        saveIssue: null,
        fastForward: null,
        freePaused: false,
        freeNotice: null,
        venue,
        seats: snapshot.seats,
        status: 'playing',
        message: null,
        heroEquity: null,
        aiThinkingId: null,
        smallBlind: venue.smallBlind,
        bigBlind: venue.bigBlind,
        handIndex: snapshot.handIndex,
        lastHand: null,
        observations: [],
        lastObservations: [],
        talk: null,
        spoken: null,
      })
      memoryHand = snapshot.memoryHand ?? token()

      if (
        live &&
        !snapshot.memoryHand &&
        !saveFree({ spec: venue.free, snapshot: { ...snapshot, memoryHand } })
      )
        set({ saveIssue: checkTable() ? 'write' : get().saveIssue })
      if (!live) {
        dealHand(snapshot.buttonSeatId)
        return
      }
      set({
        hand: live.hand,
        observations: live.observations ?? [],
        buttonSeatId: snapshot.buttonSeatId,
        handIndex: live.handIndex,
        smallBlind: live.hand.smallBlind,
        bigBlind: live.hand.bigBlind,
        seatStats: { ...seatStatsLive },
      })
      progress()
    },

    toggleFast: () => {
      const { hand, venue, status, fastForward } = get()
      if (
        !venue?.free ||
        status !== 'playing' ||
        afterFold.read() === 'classic' ||
        hand?.players.find((p) => p.id === HUMAN_ID)?.status !== 'folded'
      )
        return
      const fast = !(fastForward ?? afterFold.read() === 'fast')
      if (fast) {
        cancelChat('主动快进')
        sound.stopFidget()
      }
      set({ fastForward: fast })
      wakeTurn?.()
    },
    pauseFree: (paused) => {
      if (!get().venue?.free) return
      sound.pause(paused)
      set({ freePaused: paused })
      get().pauseAI(paused)
    },
    pauseAI: (paused) => {
      if (paused) cancelChat('暂停或离开页面')
      if (get().freePaused && !paused) return
      if (get().status !== 'playing' || !get().aiThinkingId) return
      if (paused) {
        clearTimers()
        set({ localDecision: null, longThinking: false })
      } else if (!pending)
        void withTableLock(() => {
          if (!pending && !get().freePaused && get().status === 'playing') progress()
        })
    },

    act: (action) => {
      const { hand } = get()
      void withTableLock(() => {
        if (get().hand !== hand) return
        if (!checkTable() || get().saveIssue || get().freePaused || !hand || isHandComplete(hand))
          return
        const toAct = hand.players[hand.toActIndex]
        if (!toAct || toAct.id !== HUMAN_ID) return
        playActionSound(action, hand)
        const next = applyAction(hand, action)
        recordStep(hand, action, next)
        set({ hand: next, heroEquity: null })
        saveLiveHand()
        progress()
        if (!get().saveIssue)
          offerChat(hand, next, action.type === 'fold' && afterFold.read() !== 'watch')
      })
    },

    nextHand: () => void withTableLock(dealNextHand),
    leave: () => {
      timingHand = null
      health.reset()
      retry = null
      set({ saveIssue: null })
      sound.table(false)
      clearTimers()
      set({
        fastForward: null,
        freePaused: false,
        freeNotice: null,
        venue: null,
        localDecision: null,
        longThinking: false,
        seats: [],
        hand: null,
        status: 'idle',
        buttonSeatId: null,
        heroEquity: null,
        aiThinkingId: null,
        message: null,
        smallBlind: 0,
        bigBlind: 0,
        handIndex: 0,
        lastHand: null,
        observations: [],
        lastObservations: [],
        seatStats: {},
        talk: null,
        spoken: null,
      })
    },
  }
})
function computeHeroEquity(hand: HandState): number | null {
  return heroEquity(hand, HUMAN_ID)
}

function playActionSound(action: Action, hand: HandState, fast = false) {
  // Cards going away and coming back has its own cue; `action.type` is not a
  // sound name for this one because "draw" is the only action that is not
  // about chips.
  if (action.type === 'draw') {
    sound.play('draw')
    return
  }
  const legal = legalActions(hand)
  if (action.type === 'raise' || action.type === 'bet') {
    const allIn = legal && action.amount === legal.maxRaiseTo
    const added = (action.amount ?? 0) - hand.players[hand.toActIndex].committedThisStreet
    sound.play(allIn ? 'allin' : action.type === 'bet' ? 'bet' : 'raise', {
      bb: added / hand.bigBlind,
      fast,
    })
  } else {
    const cost = action.type === 'call' ? (legal?.callAmount ?? 0) : 0
    sound.play(action.type, {
      bb: cost / hand.bigBlind,
      allInCall: cost > 0 && cost === hand.players[hand.toActIndex].stack,
      fast,
    })
  }
}

function nextButtonSeatId(
  allSeats: SeatMeta[],
  currentButton: string | null,
  live: SeatMeta[],
): string {
  if (live.length === 0) return allSeats[0]?.id ?? ''
  const order = allSeats.map((s) => s.id)
  const start = currentButton ? order.indexOf(currentButton) : 0
  for (let i = 1; i <= order.length; i++) {
    const id = order[(start + i) % order.length]
    if (live.some((s) => s.id === id)) return id
  }
  return live[0].id
}

function buildHandRecord(
  hand: HandState,
  ctx: {
    handIndex: number
    smallBlind: number
    bigBlind: number
    heroStackBefore: number
  },
): HandRecord {
  const showdown = hand.result?.showdown === true
  const reveals = hand.players
    .filter(
      (p) =>
        p.hole.length >= 2 &&
        (p.id === HUMAN_ID || (showdown && p.status !== 'folded' && p.status !== 'out')),
    )
    .map((p) => ({
      playerId: p.id,
      playerName: p.name,
      cards: p.hole.slice(),
      handName: hand.result?.evaluations?.[p.id]?.name,
    }))
  return {
    handNo: ctx.handIndex, // already incremented at deal → 1-based
    smallBlind: ctx.smallBlind,
    bigBlind: ctx.bigBlind,
    events: currentEvents,
    community: hand.community.slice(),
    reveals,
    summary: describeResult(hand),
    heroDelta:
      (hand.players.find((p) => p.id === HUMAN_ID)?.stack ?? ctx.heroStackBefore) -
      ctx.heroStackBefore,
  }
}

function describeResult(hand: HandState): string {
  const r = hand.result
  if (!r) return ''
  const win = r.potsAwarded[0]
  if (!win) return ''
  const names = win.winners
    .map((id) => hand.players.find((p) => p.id === id)?.name ?? id)
    .join(' & ')
  if (r.showdown && r.evaluations) {
    const handName = r.evaluations[win.winners[0]]?.name
    return `${names} wins ${formatChips(win.amount)} with ${handName}`
  }
  return `${names} wins ${formatChips(win.amount)}`
}

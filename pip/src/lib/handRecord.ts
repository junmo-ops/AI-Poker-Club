import type { Card } from '@/lib/poker/cards'
import type { Action } from '@/lib/poker/engine'

// A lightweight timeline of the previous hand, recorded as it plays so the
// player can review "wait, what just happened?" between hands.

export interface HandActionEvent {
  kind: 'action'
  playerId: string
  playerName: string
  type: Action['type']
  /** A call records its cost, a raise records its target. */
  amount?: number
}

export interface HandBoardEvent {
  kind: 'board'
  label: string
  cards: Card[]
}

export type HandEvent = HandActionEvent | HandBoardEvent

export interface HandRecord {
  handNo: number
  smallBlind: number
  bigBlind: number
  events: HandEvent[]
  community: Card[]
  reveals: { playerId: string; playerName: string; cards: Card[]; handName?: string }[]
  summary: string
  heroDelta?: number
}

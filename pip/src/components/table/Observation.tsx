'use client'
import { useSyncExternalStore } from 'react'
import { useGame } from '@/store/game'
import { observeMoves, showCards, subscribeTalk } from '@/lib/llm/talkPreference'
import { pokerTerm } from '@/lib/pokerText'
import { PlayingCard } from '@/components/PlayingCard'
import { type Card, createDeck, cardToString } from '@/lib/poker/cards'
import { CATEGORY, categoryOf, rankHoldem } from '@/lib/poker/rank7'
import { evaluateHand } from '@/lib/poker/handEval'
import type { Observation } from '@/lib/llm/observation'

export function holding(hole: Card[], board: Card[]) {
  if (board.length < 3)
    return hole[0].rank === hole[1].rank
      ? '口袋对子'
      : hole[0].suit === hole[1].suit
        ? '同花色起手牌'
        : '非同花起手牌'
  const made = pokerTerm(evaluateHand(hole, board, 'holdem').name)
  if (board.length >= 5) return made
  // Enumerate unknown cards, not the actual remaining deck.
  const known = new Set([...hole, ...board].map(cardToString))
  const category = (cards: Card[]) => categoryOf(rankHoldem(hole, cards))
  const rank = category(board)
  const draws = new Set<string>()
  for (const c of createDeck()) {
    if (known.has(cardToString(c))) continue
    const next = category([...board, c])
    if (next <= rank) continue
    if (next === CATEGORY.straight) draws.add('听顺子')
    if (next === CATEGORY.flush) draws.add('听同花')
    if (next === CATEGORY.straightFlush) draws.add('听同花顺')
  }
  return `${made} · ${[...draws].join('、') || '无顺子或同花听牌'}`
}
function ActionRow({ move: m, showName = false }: { move: Observation; showName?: boolean }) {
  const label =
    m.source === 'classic'
      ? '传统 AI'
      : m.source === 'fallback'
        ? '模型失败 · 传统 AI 代打'
        : (m.backup ? '备用模型 · ' : '模型 · ') + m.model
  return (
    <div
      data-observation={m.index}
      className="space-y-1 border-t border-foreground/10 py-2 text-sm"
    >
      <div className="font-medium">
        {showName && `${m.name} · `}
        {pokerTerm(m.street)} · {m.type === 'raise' ? '加注至' : pokerTerm(m.type)}
        {m.amount ? ` ${m.amount.toLocaleString('zh-CN')}` : ''}
        {m.allIn ? '（全下）' : ''}
      </div>
      <div className="text-xs text-muted-foreground">
        {label} · {m.ms} 毫秒
      </div>
      {m.source === 'llm' && (
        <p className="text-sm leading-relaxed wrap-anywhere">{m.summary ?? '本次没有摘要'}</p>
      )}
    </div>
  )
}
export function ObservationPanel({ id }: { id: string }) {
  const cards = useSyncExternalStore(subscribeTalk, showCards.read, showCards.server) === 'on'
  const explain =
    useSyncExternalStore(subscribeTalk, observeMoves.read, observeMoves.server) === 'on'
  const hand = useGame((s) => s.hand)
  const moves = useGame((s) => s.observations)
  const player = hand?.players.find((p) => p.id === id)
  if (!hand || !player || (!cards && !explain)) return null
  const rows = moves.filter((m) => m.playerId === id).reverse()
  return (
    <section className="rounded-xl bg-foreground/[0.05] px-3 py-2 text-sm">
      {cards && player.hole.length === 2 && (
        <div className="flex items-center gap-3 py-1">
          <div className="flex gap-1">
            {player.hole.map((card) => (
              <PlayingCard key={cardToString(card)} card={card} size="xs" />
            ))}
          </div>
          <div>
            <div className="text-xs text-muted-foreground">
              {player.status === 'folded' ? '已弃牌 · 按当前公共牌' : '当前底牌'}
            </div>
            {holding(player.hole, hand.community)}
          </div>
        </div>
      )}
      {explain && (
        <>
          <h3 className="py-2 font-semibold">本手决策 · 最近优先</h3>
          {rows.length ? (
            rows.map((m) => <ActionRow key={m.index} move={m} />)
          ) : (
            <p className="text-xs text-muted-foreground">本手尚未行动</p>
          )}
        </>
      )}
    </section>
  )
}
export function ObservationReview() {
  const on = useSyncExternalStore(subscribeTalk, observeMoves.read, observeMoves.server)
  const moves = useGame((s) => s.lastObservations)
  if (on !== 'on' || !moves.length) return null
  return (
    <details>
      <summary className="cursor-pointer py-3 text-sm font-medium">
        AI 决策回看 · {moves.length} 次行动
      </summary>
      {moves.map((m) => (
        <ActionRow key={m.index} move={m} showName />
      ))}
    </details>
  )
}

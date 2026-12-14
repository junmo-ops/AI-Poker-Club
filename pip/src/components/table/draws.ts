import { type Card, cardToString, createDeck } from '@/lib/poker/cards'
import { CATEGORY, categoryOf, rankHoldem } from '@/lib/poker/rank7'
export function drawLabels(hole: Card[], board: Card[]) {
  if (hole.length !== 2 || board.length < 3 || board.length > 4) return []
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
  return [...draws]
}

// Pure card primitives for Texas Hold'em. Framework-free and deterministic
// when given a seeded RNG, so the whole engine is unit-testable.

export type Suit = 'c' | 'd' | 'h' | 's'
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'T' | 'J' | 'Q' | 'K' | 'A'

export interface Card {
  rank: Rank
  suit: Suit
}

export const RANKS: readonly Rank[] = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'T',
  'J',
  'Q',
  'K',
  'A',
]
export const SUITS: readonly Suit[] = ['c', 'd', 'h', 's']

const RED_SUITS: ReadonlySet<Suit> = new Set<Suit>(['d', 'h'])
export const isRed = (suit: Suit): boolean => RED_SUITS.has(suit)

/** A deterministic PRNG (mulberry32). Returns a function yielding [0, 1). */
export type Rng = () => number
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Short Deck (6+) uses thirty-six cards: the deuces through fives are thrown
 * away before the game starts.
 *
 * Here rather than in handEval because a deck is a deck — the *ranking* rules
 * that come with a short deck are that file's business, and this one has no
 * opinion about which hand beats which.
 */
export const SHORT_DECK_RANKS: readonly Rank[] = ['6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A']

/**
 * Fresh, ordered deck — fifty-two cards, or whichever ranks you ask for.
 *
 * The parameter defaults to the full set so every existing caller is unchanged.
 * Short Deck passes `SHORT_DECK_RANKS`; nothing else has ever needed to ask.
 */
export function createDeck(ranks: readonly Rank[] = RANKS): Card[] {
  const deck: Card[] = []
  for (const rank of ranks) {
    for (const suit of SUITS) {
      deck.push({ rank, suit })
    }
  }
  return deck
}

/** In-place Fisher–Yates shuffle using the supplied RNG. Returns the array. */
export function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

/** A shuffled deck. Pass a seeded RNG for reproducibility. */
export function shuffledDeck(rng: Rng, ranks: readonly Rank[] = RANKS): Card[] {
  return shuffle(createDeck(ranks), rng)
}

/** Encode a card as the two-char string pokersolver expects, e.g. "Ah", "Td". */
export function cardToString(card: Card): string {
  return `${card.rank}${card.suit}`
}

export function cardsToStrings(cards: readonly Card[]): string[] {
  return cards.map(cardToString)
}

/** Parse a "Ah"/"Td" style string back into a Card. */
export function cardFromString(s: string): Card {
  const rank = s[0] as Rank
  const suit = s[1] as Suit
  return { rank, suit }
}

export const SUIT_GLYPH: Record<Suit, string> = { c: '♣', d: '♦', h: '♥', s: '♠' }

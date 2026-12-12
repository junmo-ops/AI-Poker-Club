'use client'

import { useRouter } from 'next/navigation'
import { ChallengerFace } from './ChallengerFace'
import { VenueArt } from './VenueArt'
import { WideTableCard } from './wideTableCard'
import { tablePagePath } from '@/config/venues'
import type { NextUp } from '@/lib/nextUp'
import { useMoney } from '@/lib/useMoney'
import { sound } from '@/lib/sound'

/**
 * **Next up** — the lobby's answer to "what do I play?", as one wide card.
 *
 * The home screen's whole hierarchy turns on this being *one* table rather than
 * a row of them. The app already knows the answer: it knows the Roll, which
 * rungs have been won, whether a challenger is waiting. Until this card existed
 * none of that reached the layout, so the player did the sorting every session.
 *
 * It is the **ladder**, all but always — see `lib/nextUp.ts` for what else can
 * take the slot and why the Daily never does.
 *
 * It is wide rather than a fifth tile on purpose: a recommendation that looks
 * like the things it is recommending between is not a recommendation.
 *
 * `QuickPlayCard` sits beside it and is the one thing allowed to, because it
 * answers a different question — how long you have, not how far you have got.
 * Nothing else may join that row: a third card and the row is a tile grid again.
 *
 * Tapping opens the table's own page, the way every other table does.
 * Including the freeroll, which used to be a one-tap button under the Roll —
 * one path in beats a special case, and the buy-in being confirmed on the
 * table's page is the rule everywhere else.
 */
export function NextUpCard({ pick, delay = 0 }: { pick: NextUp; delay?: number }) {
  const router = useRouter()
  const money = useMoney()
  const { venue, challenge } = pick

  const line =
    pick.kind === 'freeroll'
      ? `筹码用完了，赢下 ${money(venue.prize)} 就能重返牌桌。`
      : challenge
        ? `单挑 · 买入 ${money(venue.buyIn)} · 奖金 ${money(venue.prize)}`
        : `第 ${pick.rung} 关 · 买入 ${money(venue.buyIn)} · 奖金 ${money(venue.prize)}`

  return (
    <WideTableCard
      eyebrow="下一场"
      title={challenge ? challenge.character.name : venue.name}
      badge={challenge?.rematch ? '再来一局' : pick.repeat ? '曾经获胜' : undefined}
      line={line}
      cover={<Cover pick={pick} />}
      cta="入座"
      onOpen={() => {
        sound.play('tap')
        router.push(tablePagePath(venue, 'home'))
      }}
      delay={delay}
    />
  )
}

/** The cover: a face when a challenger is waiting, the room itself otherwise. */
function Cover({ pick }: { pick: NextUp }) {
  const { venue, challenge } = pick
  if (challenge) {
    return (
      <ChallengerFace
        character={challenge.character}
        accent={venue.accent}
        className="absolute inset-0 size-full"
      />
    )
  }
  return <VenueArt id={venue.id} accent={venue.accent} className="absolute inset-0 size-full" />
}

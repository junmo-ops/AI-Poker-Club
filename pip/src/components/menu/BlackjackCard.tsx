'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, Lock, XIcon } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { ExpandableNote } from './ExpandableNote'
import { VenueArt } from './VenueArt'
import { ShelfCard, type ShelfCardVM } from './ShelfCard'
import { HOUSE_RULES, BLACKJACK_STACKS, type HouseRules } from '@/lib/blackjack/rules'
import { useMoney } from '@/lib/useMoney'
import { useSpendableRoll } from '@/lib/useSpendableRoll'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { membershipFor } from '@/config/membership'

const ACCENT = '#C9873D'
/** Borrowed from the Downtown Casino, which is exactly the right room for it. */
const ART = 'casino'

/**
 * Blackjack, on the shelf.
 *
 * **Its own card rather than a family**, because a family is rooms priced in
 * one list and blackjack is two lists: what you sit down with, and which house
 * you sit down against. On a poker table those are the same axis — the price
 * picks the company — and here they are not, because the dealer has no
 * personality to scale. It draws to seventeen whether you brought 500 or
 * 50,000.
 *
 * **The copy is dry about it not being poker and never about the player.** The
 * house edge is on the card before you tap it, which is the whole difference
 * between putting a casino game in here and being one.
 */
export function BlackjackCard({ member, index }: { member: boolean; index: number }) {
  const router = useRouter()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const [open, setOpen] = useState(false)

  const cheapest = BLACKJACK_STACKS[0]
  const affordable = spendable >= cheapest
  const model: ShelfCardVM = {
    art: <VenueArt id={ART} accent={ACCENT} className="size-full" />,
    accent: ACCENT,
    title: '二十一点',
    house: '休闲玩法',
    short: '比庄家更接近 21 点，别爆牌。',
    price: `${money(cheapest)} 起`,
    // Not part of the free table a day: that is one poker table
    // (lib/membership/taste), so a non-member sees the plain lock here.
    state: !member
      ? { kind: 'members' }
      : affordable
        ? { kind: 'play' }
        : { kind: 'need', amount: money(cheapest) },
    index,
    onOpen: () => {
      sound.play('tap')
      // Same rule as the family cards: a locked tap goes to the page that
      // explains it rather than to a dialog that ends in a padlock.
      if (!member) {
        router.push(membershipFor('blackjack'))
        return
      }
      setOpen(true)
    },
  }

  return (
    <>
      <ShelfCard model={model} />
      <BlackjackDialog open={open} onOpenChange={setOpen} member={member} />
    </>
  )
}

/**
 * Describe it, then price it — the shape every other card on this shelf has.
 *
 * It briefly put both pickers on the first screen, on the reasoning that the
 * two axes change what each other is worth and splitting them would hide half
 * the decision. Will read it beside the venue dialogs and wanted the same two
 * steps (2026-09-20), and he is right for a reason the original argument
 * missed: the first screen's job is to tell you what blackjack *is* and what it
 * costs you, and a player who reads that and leaves should not have to scroll
 * past two pickers to do it. The pickers still sit together on the second
 * screen, so the part of the argument that was true is kept.
 */
function BlackjackDialog({
  open,
  onOpenChange,
  member,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: boolean
}) {
  const router = useRouter()
  const money = useMoney()
  const spendable = useSpendableRoll()
  const [picking, setPicking] = useState(false)
  const [stack, setStack] = useState(BLACKJACK_STACKS[0])
  const [house, setHouse] = useState<HouseRules>(HOUSE_RULES[1])

  const affordable = spendable >= stack
  const cheapest = BLACKJACK_STACKS[0]
  const canSitAtAll = spendable >= cheapest

  const close = (next: boolean) => {
    // Reset on close, or reopening drops you straight back on the picker.
    if (!next) setPicking(false)
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm" showCloseButton={false}>
        <header className="relative shrink-0 overflow-hidden">
          <VenueArt id={ART} accent={ACCENT} className="h-40 w-full scale-110 blur-[3px]" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
          <DialogClose
            aria-label="关闭"
            className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/55 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          >
            <XIcon className="size-4" />
          </DialogClose>
          {picking && (
            <button
              type="button"
              aria-label="返回"
              onClick={() => setPicking(false)}
              className="absolute top-2.5 left-2.5 grid size-7 place-items-center rounded-full bg-black/35 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/55 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-4">
            <DialogTitle className="flex items-center gap-2 text-lg text-white">
              {picking ? '选择牌桌' : '二十一点'}
              {!picking && (
                <span
                  className="rounded bg-white/15 px-1.5 py-0.5 text-2xs font-semibold"
                  style={{ color: ACCENT }}
                >
                  休闲玩法
                </span>
              )}
            </DialogTitle>
            <DialogDescription className="leading-snug text-white/75">
              {picking
                ? '选好带入的筹码和庄家。只有庄家会影响胜率。'
                : '没有其他对手，不讲位置，也没法诈唬庄家。'}
            </DialogDescription>
          </div>
        </header>

        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto p-4">
          {picking ? (
            <>
              <section>
                <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  带入筹码
                </p>
                <div className="flex flex-wrap gap-2">
                  {BLACKJACK_STACKS.map((amount) => (
                    <button
                      key={amount}
                      onClick={() => setStack(amount)}
                      disabled={spendable < amount}
                      className={cn(
                        'rounded-xl border px-3 py-1.5 text-sm tabular-nums transition disabled:opacity-40',
                        amount === stack
                          ? 'border-foreground/40 bg-foreground/[0.06] font-semibold'
                          : 'border-foreground/10 hover:border-foreground/25',
                      )}
                    >
                      {money(amount)}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  入桌时扣除，离桌时按原值带回。最低下注额为带入的百分之一。
                </p>
              </section>

              <section>
                <p className="mb-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  选择庄家
                </p>
                <div className="flex flex-col gap-2">
                  {HOUSE_RULES.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setHouse(option)}
                      className={cn(
                        'rounded-2xl border px-4 py-3 text-left transition',
                        option.id === house.id
                          ? 'border-foreground/40 bg-foreground/[0.06]'
                          : 'border-foreground/10 hover:border-foreground/25',
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{option.name}</span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {option.edgePercent}% 庄家优势
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {option.blurb}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {affordable ? (
                <button
                  onClick={() => {
                    sound.play('call')
                    router.push(`/game/blackjack?table=${house.id}&stack=${stack}`)
                  }}
                  className="w-full rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
                >
                  入座 — {money(stack)}
                </button>
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-foreground/10 py-3 text-sm text-muted-foreground">
                  <Lock className="size-4" /> 还需 {money(stack)} 才能入座
                </div>
              )}
            </>
          ) : (
            <>
              <section>
                <p className="mb-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  玩法
                </p>
                <ExpandableNote text={WHAT_IT_IS} />
              </section>

              <section>
                <p className="mb-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  牌桌
                </p>
                <div className="flex flex-col">
                  <Row
                    label="带入筹码"
                    value={`${money(cheapest)} – ${money(BLACKJACK_STACKS[BLACKJACK_STACKS.length - 1])}`}
                  />
                  <Row label="庄家" value={`共 ${HOUSE_RULES.length} 家，列明各自优势`} />
                  <Row
                    label="庄家优势"
                    value={`${HOUSE_RULES[0].edgePercent}% – ${HOUSE_RULES[HOUSE_RULES.length - 1].edgePercent}%`}
                  />
                  <Row label="兑现离桌" value="Whenever. Chip for chip." />
                </div>
              </section>

              {!member ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-foreground/10 py-3 text-sm text-muted-foreground">
                  <Lock className="size-4" />
                  <span>
                    会员专享。{' '}
                    <Link
                      href={membershipFor('blackjack')}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      了解详情
                    </Link>
                  </span>
                </div>
              ) : canSitAtAll ? (
                <button
                  onClick={() => {
                    sound.play('tap')
                    setPicking(true)
                  }}
                  className="w-full rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
                >
                  开始游戏
                </button>
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-foreground/10 py-3 text-sm text-muted-foreground">
                  <Lock className="size-4" /> 还需 {money(cheapest)} 才能入座
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * The pitch, such as it is.
 *
 * Long enough to fold, which is the point: somebody who already knows what
 * blackjack is gets four lines and a button, and somebody who does not can open
 * it. The house edge is in here *and* in the table below it, because it is the
 * one fact that decides whether to play at all.
 */
const WHAT_IT_IS =
  '在不超过 21 点的前提下，尽量比庄家更接近 21 点。选择要牌或停牌，庄家未满 17 点必须要牌。不能加倍或分牌，因此庄家优势比常规规则更高。下方列出了按最佳策略长期游玩时，庄家平均能留住的下注比例。'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-foreground/[0.06] py-1.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value}</span>
    </div>
  )
}

'use client'

// Settings → Membership. The row `HOW_TO_CANCEL` names on /membership, so it has
// to exist wherever that sentence is true: Manage, then Stripe's portal, then
// cancel.
//
// A member gets the portal. A payment that failed gets the portal with the
// reason said plainly. Anybody else gets one quiet link to the page that
// explains the membership — and not even that at a table, because Settings
// opens over a hand in progress and a line about money there is the thing
// docs/membership.md promises never happens.

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Loader2, Star } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { SettingsGroup, SettingsRow } from '@/components/settings/group'
import { checkoutReady } from '@/config/membership'
import { type BillingError, openPortal } from '@/lib/membership/billing'
import { isTableRoute } from '@/lib/textScale'
import { useMembership } from '@/store/entitlement'
import { MANAGE_IN_STORE, useMembershipSource } from '@/lib/membership/store'
import { useInApp } from '@/lib/useInApp'
import { useSync } from '@/store/sync'
import { sound } from '@/lib/sound'

const rowButton =
  'block w-full text-left transition hover:bg-foreground/[0.04] active:bg-foreground/[0.06] disabled:opacity-60'

function endsOn(periodEnd: number | null): string {
  if (!periodEnd) return '本期结束'
  return new Date(periodEnd).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function MembershipSection() {
  const pathname = usePathname()
  const signedIn = useSync((s) => s.status === 'signed-in')
  const syncOff = useSync((s) => s.status === 'off')
  const { member, status, periodEnd, cancelAtPeriodEnd, lifetime } = useMembership()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<BillingError | null>(null)
  const app = useInApp()
  const source = useMembershipSource()
  const storeManage = source ? MANAGE_IN_STORE[source] : undefined

  if (!checkoutReady() || syncOff) return null
  const failed = status === 'past_due' || status === 'unpaid'
  const hasBilling = signedIn && (member || failed)
  if (!hasBilling && isTableRoute(pathname)) return null

  const manage = async () => {
    sound.play('tap')
    setBusy(true)
    setError(null)
    const result = await openPortal()
    if (!result.ok) {
      setBusy(false)
      setError(result.error)
    }
  }

  const summary = member
    ? lifetime
      ? '你已是终身会员，感谢支持 Pip。'
      : cancelAtPeriodEnd
        ? `已取消续订，会员有效至 ${endsOn(periodEnd)}，之后不会再扣费。`
        : `你已是会员，下次续费日期为 ${endsOn(periodEnd)}。`
    : failed
      ? '上次付款失败，会员已暂停，付款成功后恢复。'
      : '解锁特色牌桌、其他玩法、赔率训练和进阶课程。'
  const chevron = <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
  const row = (label: string) => (
    <SettingsRow
      icon={Star}
      tint="streak"
      label={label}
      hint={summary}
      control={busy ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : chevron}
    />
  )

  return (
    <SettingsGroup label="会员">
      {/* In the store app, a membership bought there is managed in the store.
          One bought on the web gets no button: the portal is Stripe's, and the
          stores reject a link out to other billing. */}
      {hasBilling && app ? (
        storeManage ? (
          <a href={storeManage.href} className={rowButton}>
            {row(storeManage.label)}
          </a>
        ) : (
          <SettingsRow icon={Star} tint="streak" label="会员" hint={summary} />
        )
      ) : hasBilling ? (
        <button type="button" disabled={busy} onClick={() => void manage()} className={rowButton}>
          {row(failed ? '更新付款信息' : '管理')}
        </button>
      ) : (
        <Link href="/membership" onClick={() => sound.play('tap')} className={rowButton}>
          {row('会员介绍')}
        </Link>
      )}

      {error && (
        <p className="px-4 py-3 text-xs leading-relaxed text-suit-red">
          {error === 'unavailable'
            ? '暂时无法连接 Stripe，请稍后再试。'
            : '无法进入管理页面，请重新登录后再试。'}
        </p>
      )}
    </SettingsGroup>
  )
}

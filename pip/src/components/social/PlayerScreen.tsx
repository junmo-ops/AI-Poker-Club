'use client'

// `/game/player?h=handle`: one player's public profile (docs/social.md). The
// card itself is `PlayerView`, shared with the Friends page on a wide screen.

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { socialEnabled } from '@/lib/social/api'
import { useHydrated } from '@/lib/useHydrated'
import { useSync } from '@/store/sync'
import { PlayerView } from './PlayerView'

export function PlayerScreen() {
  const router = useRouter()
  const handle = useSearchParams().get('h') ?? ''
  const hydrated = useHydrated()
  const signedIn = useSync((s) => s.status === 'signed-in')
  const ready = useSync((s) => s.ready)

  const body = () => {
    if (!socialEnabled()) {
      return <p className="text-sm text-muted-foreground">个人主页暂未开放。</p>
    }
    if (!hydrated || !ready) {
      return (
        <div className="h-[28rem] animate-pulse rounded-[2rem] bg-foreground/[0.04]" aria-busy />
      )
    }
    if (!signedIn) {
      return (
        <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
          <p className="text-sm">注册账号即可查看玩家主页。</p>
          <Link
            href="/game?account=new"
            className="rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground"
          >
            注册账号
          </Link>
        </div>
      )
    }
    if (!handle) return <p className="text-sm text-muted-foreground">未找到该玩家。</p>
    return <PlayerView key={handle} handle={handle} />
  }

  return (
    <PageShell leading="back" backLabel="返回" onBack={() => router.back()}>
      <div className="flex w-full flex-col gap-5">{body()}</div>
    </PageShell>
  )
}

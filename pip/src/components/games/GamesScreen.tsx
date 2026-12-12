'use client'

// `/game/games`: every game you have played on this account, or (`?h=`) every
// game a player shows on their profile (docs/games.md).

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { useHydrated } from '@/lib/useHydrated'
import { useSync } from '@/store/sync'
import { GameList } from './GameList'

export function GamesScreen() {
  const router = useRouter()
  const handle = useSearchParams().get('h')
  const hydrated = useHydrated()
  const signedIn = useSync((s) => s.status === 'signed-in')
  const ready = useSync((s) => s.ready)

  const body = () => {
    if (!hydrated || !ready) {
      return <div className="h-64 animate-pulse rounded-2xl bg-foreground/[0.04]" aria-busy />
    }
    if (!signedIn) {
      return (
        <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-4">
          <p className="text-sm">注册账号即可保存牌局。</p>
          <Link
            href="/game?account=new"
            className="rounded-xl bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground"
          >
            注册账号
          </Link>
        </div>
      )
    }
    return (
      <GameList
        key={handle ?? ''}
        handle={handle}
        empty={handle ? '暂无牌局。' : '上桌玩一局，记录就会出现在这里。'}
        hidden="This player doesn’t show their games."
      />
    )
  }

  return (
    <PageShell leading="back" backLabel="返回" onBack={() => router.back()}>
      <div className="flex w-full flex-col gap-6">
        <div className="px-1">
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {handle ? '牌局' : '牌局记录'}
          </h1>
          {handle && <p className="mt-1 text-muted-foreground">@{handle}</p>}
        </div>
        {body()}
      </div>
    </PageShell>
  )
}

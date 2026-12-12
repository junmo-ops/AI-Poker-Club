'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Calculator, Target } from 'lucide-react'
import { CourseShelf } from '@/components/learn/CourseShelf'
import { PageShell } from '@/components/PageShell'
import { InApp } from '@/components/learn/place'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { characterById } from '@/config/cast'
import { sound } from '@/lib/sound'

// `/game/learn`: Webb's shelf inside the app, with the sidebar. The same
// course as /learn, which stays the public page a search lands on; this one
// keeps a player in the app rather than walking them out to the website.

function DoCard({
  href,
  icon: Icon,
  title,
  children,
}: {
  href: string
  icon: typeof Calculator
  title: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      onClick={() => sound.play('tap')}
      className="group block rounded-2xl border border-foreground/10 p-5 transition hover:border-foreground/20 hover:bg-foreground/[0.02]"
    >
      <Icon className="size-5 text-muted-foreground transition group-hover:text-foreground" />
      <h3 className="mt-3 flex items-center gap-1.5 font-semibold tracking-tight">
        {title}
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
      </h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </Link>
  )
}

export default function Page() {
  const router = useRouter()
  const webb = characterById('webb')
  return (
    <PageShell leading="back" backLabel="返回" onBack={() => router.push('/game')}>
      {/* The shelf on the left; the two things to do beside it once the
          column has room (measured in rem, so the sidebar counts). */}
      <div className="@container flex w-full flex-col gap-8">
        <header className="flex items-center gap-4 px-1">
          {webb && <PlayerAvatar spec={webb.avatar} size={56} />}
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">跟韦伯学牌</h1>
            <p className="mt-1 text-muted-foreground">韦伯的扑克课，从这里开始。</p>
          </div>
        </header>
        <div className="grid grid-cols-1 items-start gap-8 @5xl:grid-cols-[minmax(0,1fr)_19rem]">
          <InApp>
            <CourseShelf />
          </InApp>
          <section className="grid gap-4 @2xl:grid-cols-2 @5xl:sticky @5xl:top-6 @5xl:grid-cols-1">
            <DoCard href="/game/drills" icon={Target} title="训练">
              每次一道新题，由游戏引擎判定。
            </DoCard>
            <DoCard
              href="/game/learn/poker-odds-calculator"
              icon={Calculator}
              title="扑克胜率计算器"
            >
              输入两张底牌、已知公共牌和对手人数。
            </DoCard>
          </section>
        </div>
      </div>
    </PageShell>
  )
}

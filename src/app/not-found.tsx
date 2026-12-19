import { BrandLogo } from '@/components/BrandLogo'
import Link from 'next/link'

// Any address that is not a page. Next's default was the one screen on the
// site that did not look like Pip.
export default function NotFound() {
  return (
    <main
      data-safe-top
      data-plain
      className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_60%_at_50%_-10%,color-mix(in_oklch,var(--color-pip)_16%,transparent),transparent_70%)]"
      />
      <div className="flex max-w-sm flex-col items-center text-center">
        <BrandLogo size="min(72vw, 280px)" />
        <h1 className="mt-8 text-2xl font-semibold tracking-tight">找不到这个页面</h1>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/game"
            className="inline-flex min-h-11 items-center rounded-2xl bg-primary px-6 py-3 text-base font-semibold text-primary-foreground transition active:scale-[0.98]"
          >
            返回俱乐部
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-2xl bg-foreground/[0.06] px-6 py-3 text-base font-semibold transition hover:bg-foreground/10 active:scale-[0.98]"
          >
            回到首页
          </Link>
        </div>
      </div>
    </main>
  )
}

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'ava'
import { installBannerDue, installBannerRoute } from '@/lib/installBanner'

const DAY = 24 * 60 * 60 * 1000

test('the banner shows on the club and stats pages', (t) => {
  for (const p of ['/', '/game', '/stats']) t.true(installBannerRoute(p), p)
})

test('the banner never shows at a table, a drill, a lesson or the welcome steps', (t) => {
  for (const p of [
    '/play/free',
    '/membership',
    '/blog',
    '/learn',
    '/play/pub',
    '/game/room',
    '/game/side',
    '/game/rail',
    '/game/table/pub',
    '/game/rail/ring-micro',
    '/game/side/deep',
    '/game/blackjack',
    '/game/drills/outs',
    '/game/lessons/one',
    '/welcome',
    '/tutorial',
    '/hand',
  ])
    t.false(installBannerRoute(p), p)
})

test('a first visit never sees it', (t) => {
  t.false(installBannerDue(1, null))
  t.true(installBannerDue(2, null))
})

// "No nagging. Ever." (Landing.tsx): nothing comes back after its close button.
test('once closed it never comes back, however long ago', (t) => {
  for (const at of [0, 1, 30 * DAY, 365 * DAY]) t.false(installBannerDue(5, at), String(at))
})

// This Web/PWA build has no native App Store target.
test('no page advertises a native app through Safari metadata', (t) => {
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (/^(page|layout)\.tsx$/.test(name)) {
        t.notRegex(
          readFileSync(full, 'utf8'),
          /\bitunes\s*:|\.\.\.APP_BANNER|apple-itunes-app/,
          full,
        )
      }
    }
  }
  walk('src/app')
})

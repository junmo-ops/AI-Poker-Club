'use client'

import { useEffect } from 'react'
import { CalendarDays, Flame } from 'lucide-react'
import { SwitchRow } from '@/components/settings/group'
import { emailReady } from '@/lib/email/prefs'
import { sound } from '@/lib/sound'
import { useEmailPrefs } from '@/store/emailPrefs'
import { useSync } from '@/store/sync'

/** Whether the two opt-in emails can be offered at all. */
export function useEmailRows(): boolean {
  const signedIn = useSync((s) => s.status === 'signed-in')
  return signedIn && emailReady()
}

/**
 * The two opt-in emails (docs/email.md), as rows in Settings → Notifications.
 * Signed in only, and only in a build where email is switched on: there is no
 * address to send to without an account, and no switch before the sending is
 * set up. The caller checks `useEmailRows` first.
 *
 * Both start off. Nothing in the app turns either on except the player, here
 * or with the box at sign-up.
 */
export function EmailRows() {
  const address = useSync((s) => s.email)
  const { prefs, status, error, load, toggle } = useEmailPrefs()

  // Read fresh every time Settings opens: another device may have changed them,
  // or an unsubscribe link may have turned them off.
  useEffect(() => {
    void load()
  }, [load])

  const flip = (key: 'dailyReminder' | 'weeklyDigest') => {
    sound.play('tap')
    void toggle(key)
  }

  return (
    <>
      <SwitchRow
        icon={Flame}
        tint="streak"
        label="连玩提醒邮件"
        hint="昨天玩过但今天还没玩时，于协调世界时 18:00 提醒。"
        checked={prefs?.dailyReminder ?? false}
        disabled={status !== 'ready'}
        onChange={() => flip('dailyReminder')}
      />
      <SwitchRow
        icon={CalendarDays}
        tint="blue"
        label="每周摘要"
        hint="每周一发送筹码、牌局和连玩记录。"
        checked={prefs?.weeklyDigest ?? false}
        disabled={status !== 'ready'}
        onChange={() => flip('weeklyDigest')}
      />
      <p className="px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        {status === 'unavailable'
          ? '无法加载邮件设置，请联网后重试。'
          : `邮件将发送至 ${address ?? '账号邮箱'}，每封邮件都可退订。`}
      </p>
      {error && <p className="px-4 py-3 text-xs leading-relaxed text-suit-red">{error}</p>}
    </>
  )
}

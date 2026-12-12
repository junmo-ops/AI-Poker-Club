'use client'

// Settings → Notifications: what Pip pushes (friends, your move in a slow
// game, somebody passing you on the board, your streak ending), what it emails, and
// the hours it leaves you alone. Kept on the room server with your account
// (`rooms/src/player.ts`), so the same on every device, and a game's clock
// follows a change straight away.

import { useEffect, useState } from 'react'
import { Bell, Mail, Moon } from 'lucide-react'
import { EmailRows, useEmailRows } from '@/components/settings/EmailSection'
import { SettingsGroup, SettingsRow, SwitchRow } from '@/components/settings/group'
import {
  devSignedIn,
  fetchNotifySettings,
  roomsConfigured,
  saveNotifyPrefs,
} from '@/lib/multiplayer/client'
import { DEFAULT_PREFS, type PlayPrefs } from '@/lib/multiplayer/notices'
import { enablePush, pushSupport } from '@/lib/push'
import { sound } from '@/lib/sound'
import { useSync } from '@/store/sync'

/** This device's timezone, which is the one quiet hours are kept in. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const fromClock = (value: string): number | null => {
  const m = /^(\d{2}):(\d{2})$/.exec(value)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/**
 * Everything Pip sends you, in one group: the pushes and slow-game emails the
 * room server keeps, and the streak and weekly emails (EmailRows), which used
 * to sit apart in a Manage account dialog.
 */
export function NotificationsGroup() {
  const signedIn = useSync((s) => s.status === 'signed-in') || devSignedIn()
  const rooms = roomsConfigured()
  const emails = useEmailRows()
  if (!signedIn || (!rooms && !emails)) return null
  return (
    <SettingsGroup label="通知">
      {rooms ? <RoomSwitches emails={emails} /> : <EmailRows />}
    </SettingsGroup>
  )
}

/** The room server's switches, with the account's emails beside its own email. */
function RoomSwitches({ emails }: { emails: boolean }) {
  const [prefs, setPrefs] = useState<PlayPrefs | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const support = pushSupport()

  useEffect(() => {
    let live = true
    void fetchNotifySettings().then((got) => {
      if (!live) return
      if (!got) return setProblem('无法加载，请联网后重试。')
      setPrefs({ ...got.prefs, tz: deviceTimeZone() })
    })
    return () => {
      live = false
    }
  }, [])

  const save = async (patch: Partial<PlayPrefs>) => {
    const next = { ...(prefs ?? { ...DEFAULT_PREFS, tz: deviceTimeZone() }), ...patch }
    setPrefs(next)
    setProblem(null)
    if (!(await saveNotifyPrefs(next))) setProblem('保存失败，请重试。')
  }

  const flipPush = async () => {
    sound.play('tap')
    if (prefs?.push) return save({ push: false })
    // Turning it on asks this device too: it is the tap a browser needs.
    const result = await enablePush()
    if (result === 'denied') setProblem('浏览器已禁止 Pip 发送通知。')
    await save({ push: true })
  }

  const clock =
    'rounded-lg bg-foreground/[0.06] px-2 py-1.5 text-sm tabular-nums [color-scheme:dark] disabled:opacity-40'

  return (
    <>
      <SwitchRow
        icon={Bell}
        tint="coral"
        label="推送通知"
        hint={
          support === 'install'
            ? '在 iPhone 上请先将 Pip 添加到主屏幕。'
            : '在所有已授权设备上接收。'
        }
        checked={prefs?.push ?? false}
        disabled={!prefs || support === 'none' || support === 'install'}
        onChange={() => void flipPush()}
      />
      {/* What is pushed, each under the main switch, set in under its label. */}
      {(
        [
          ['friends', '好友', '好友申请、挑战、邀请和好友开桌。'],
          ['tables', '公开桌', '有人开桌时提醒，每 3 小时最多一次。'],
          ['slow', '慢速对局', '轮到你时提醒。'],
          ['rating', '排行榜', '有人在 Pip 评分上超过你时提醒。'],
          ['streak', '连玩', '连玩即将中断时提醒。'],
        ] as const
      ).map(([key, label, hint]) => (
        <div key={key} className="@[16rem]:pl-11">
          <SwitchRow
            label={label}
            hint={hint}
            checked={(prefs?.push && prefs[key]) ?? false}
            disabled={!prefs?.push}
            onChange={() => {
              sound.play('tap')
              void save({ [key]: !prefs?.[key] })
            }}
          />
        </div>
      ))}
      <SwitchRow
        icon={Mail}
        tint="blue"
        label="慢速对局邮件"
        hint="尚未行动时提醒，每 12 小时最多一次。"
        checked={prefs?.email ?? false}
        disabled={!prefs}
        onChange={() => {
          sound.play('tap')
          void save({ email: !prefs?.email })
        }}
      />
      {emails && <EmailRows />}
      <SettingsRow icon={Moon} tint="pip" label="免打扰时段" hint="暂停慢速对局计时，不发送通知。">
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm @[16rem]:pl-11">
          <input
            type="time"
            aria-label="开始时间"
            value={toClock(prefs?.quietFrom ?? DEFAULT_PREFS.quietFrom)}
            disabled={!prefs}
            onChange={(e) => {
              const v = fromClock(e.target.value)
              if (v !== null) void save({ quietFrom: v })
            }}
            className={clock}
          />
          <span className="text-muted-foreground">至</span>
          <input
            type="time"
            aria-label="结束时间"
            value={toClock(prefs?.quietTo ?? DEFAULT_PREFS.quietTo)}
            disabled={!prefs}
            onChange={(e) => {
              const v = fromClock(e.target.value)
              if (v !== null) void save({ quietTo: v })
            }}
            className={clock}
          />
        </div>
      </SettingsRow>
      {problem && <p className="px-4 py-3 text-xs leading-relaxed text-suit-red">{problem}</p>}
    </>
  )
}

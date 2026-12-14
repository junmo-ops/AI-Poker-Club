'use client'

// The settings themselves, as grouped rows. The page (/settings) and the sheet
// that opens over a table both draw these, so there is one of each switch.
import { MemorySettings } from './Memory'

import { ClubSound } from './ClubSound'
import { Segmented } from '@/components/ui/segmented'
import {
  pace,
  afterFold,
  decisionMode,
  showCards,
  observeMoves,
  talkRate,
  modelTalkEnabled,
  setModelTalk,
  subscribeTalk,
} from '@/lib/llm/talkPreference'
import { useId, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeftRight,
  Lightbulb,
  MessageCircle,
  Percent,
  RotateCcw,
  Type,
  Vibrate,
  Volume2,
} from 'lucide-react'
import { SettingsGroup, SettingsRow, SwitchRow } from '@/components/settings/group'
import { TransferDialog } from '@/components/settings/TransferDialog'
import { useTextScale } from '@/components/text-scale-provider'
import { isTableRoute, TABLE_MAX_TEXT_SCALE, TEXT_SCALES, textScaleLabel } from '@/lib/textScale'
import { useProfile } from '@/store/profile'
import { useSync } from '@/store/sync'
import { sound } from '@/lib/sound'
import { haptics } from '@/lib/haptics'
import { useHydrated } from '@/lib/useHydrated'
import { cn } from '@/lib/utils'

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID

/** Text size and the win odds: what is on the screen. */
export function DisplayGroup() {
  return (
    <SettingsGroup label="显示">
      <TextSizeRow />
      <OddsRow />
    </SettingsGroup>
  )
}

/** What you hear and feel. */
export function SoundGroup() {
  return useHydrated() ? <SoundControls /> : null
}
function SoundControls() {
  const [muted, setMuted] = useState(sound.isMuted())
  return (
    <SettingsGroup label="声音与振动">
      <SoundRow muted={muted} setMuted={setMuted} />
      <ClubSound muted={muted} />
      <HapticsRow />
    </SettingsGroup>
  )
}

/** The cast and the coach. */
export function TableGroup() {
  return (
    <SettingsGroup label="牌桌设置">
      <PreferenceRow title="游戏节奏" pref={pace} labels={['快速', '标准', '沉浸']} />
      <PreferenceRow
        title="对手决策方式"
        pref={decisionMode}
        labels={['新版', '原版']}
        hint={['翻牌后参考牌力估算，牌风随局面调整', '沿用原有角色描述，不提供牌力估算']}
      />
      <PreferenceRow
        title="自由桌弃牌后"
        pref={afterFold}
        labels={['观战', '快放', '传统 AI']}
        hint={[
          '完整观看后续行动',
          '缩短动画和停顿，保留原对手决策',
          '本手剩余行动由传统 AI 加速完成',
        ]}
      />
      <ObserverSwitches />
      <TableTalkRow />
      <ModelTalkRow />
      <PreferenceRow
        title="动态对话频率"
        pref={talkRate}
        labels={['偶尔', '适中', '频繁']}
        hint={['偶尔搭句话，约一两手一次', '完整一手约聊两到四句', '更爱接话，完整一手约四到八句']}
      />
      <MemorySettings />
      <HandCoachingRow />
    </SettingsGroup>
  )
}

/**
 * Text size: four steps up to 200%, which is what WCAG 1.4.4 asks for.
 *
 * Pinch-zoom is off by ruling (technology#6), so this is the route to a reader
 * who needs bigger text, and it is the better one anyway: a setting rather than
 * a gesture that pans you off the table mid-hand.
 *
 * Percentages rather than "Large / Larger": they are honest, they say what the
 * step actually does, and 200% is a number some readers already know to look
 * for. The labels are all one size on purpose. Drawing each button at its own
 * scale previews the choice nicely and makes the row four times wider than the
 * dialog at the top step, which is the wrong trade in a 384px sheet.
 *
 * The table stops at 150% (technology#57, and lib/textScale.ts says why), so
 * the copy says so. The sheet opens from the table's own bar, which means a
 * reader can pick 200% mid-hand and watch nothing happen; the second line only
 * shows up in exactly that moment, rather than nagging everyone else about it.
 */
function TextSizeRow() {
  const { scale, setScale } = useTextScale()
  const hydrated = useHydrated()
  const pathname = usePathname()
  const thumb = useId()
  // Hydration: `scale` is read from localStorage, so the server render always
  // thinks it is 100 and this line would mismatch without the gate.
  const cappedHere = hydrated && isTableRoute(pathname) && scale > TABLE_MAX_TEXT_SCALE
  return (
    <SettingsRow
      icon={Type}
      tint="pip"
      label="文字大小"
      hint={
        cappedHere
          ? `当前在牌桌上，实际显示为 ${textScaleLabel(TABLE_MAX_TEXT_SCALE)}。`
          : `牌桌字号上限为 ${textScaleLabel(TABLE_MAX_TEXT_SCALE)}。`
      }
    >
      {/* Real radios, visually hidden. A segmented control built from buttons
          would need role="radio" and hand-rolled arrow-key handling; this gets
          both from the browser, and it is the one control on the page a reader
          who needs it may be driving with the keyboard. Two by two once the
          card is narrow in rem, which is a phone at 200%: four across does
          not fit there. */}
      <fieldset className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-foreground/[0.06] p-1 @[14rem]:grid-cols-4">
        <legend className="sr-only">文字大小</legend>
        {TEXT_SCALES.map((step) => {
          // Before hydration nothing is selected, for the same reason dark mode
          // waits: the stored value is not readable during the server render.
          const active = hydrated && scale === step
          return (
            <label
              key={step}
              className={cn(
                'relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-sm font-medium tabular-nums transition active:scale-[0.97]',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId={thumb}
                  className="absolute inset-0 rounded-lg bg-foreground/15 shadow-sm ring-1 ring-foreground/5"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                />
              )}
              <input
                type="radio"
                name="text-size"
                value={step}
                checked={active}
                onChange={() => {
                  sound.play('tap')
                  setScale(step)
                }}
                className="sr-only"
              />
              <span className="relative">{textScaleLabel(step)}</span>
            </label>
          )
        })}
      </fieldset>
    </SettingsRow>
  )
}

/** The card snaps, chip clinks and taps — global mute, was a top-bar button. */
function SoundRow({ muted, setMuted }: { muted: boolean; setMuted: (value: boolean) => void }) {
  return (
    <SwitchRow
      icon={Volume2}
      tint="coral"
      label="音效"
      hint="发牌、筹码碰撞和点按音效。"
      checked={!muted}
      onChange={() => {
        const next = !muted
        sound.setMuted(next)
        setMuted(next)
        if (!next) sound.play('tap')
      }}
    />
  )
}

/**
 * Vibration with every sound (lib/haptics). Off by default, because a
 * buzz nobody asked for is exactly the casino tell the app is built against.
 *
 * The row hides itself where the browser cannot vibrate at all, which is every
 * Safari and every iPhone outside the store app. A toggle that provably does nothing is worse than no
 * toggle: it reads as a broken feature rather than an absent one. It is gated
 * on `useHydrated` because the server cannot know, and rendering the row and
 * then removing it is a hydration mismatch.
 *
 * Turning it on fires one buzz, deliberately. You should feel the thing you
 * just switched on, and it is the only way to check it works on your device.
 */
function HapticsRow() {
  const hydrated = useHydrated()
  const enabled = useProfile((s) => s.haptics)
  const setHaptics = useProfile((s) => s.setHaptics)
  if (!hydrated || !haptics.supported()) return null
  return (
    <SwitchRow
      icon={Vibrate}
      tint="coral"
      label="振动"
      hint="配合音效提供轻微振动反馈。"
      checked={enabled}
      onChange={() => {
        const next = !enabled
        sound.play('tap')
        setHaptics(next)
        if (next) haptics.fire('bet')
      }}
    />
  )
}

function PreferenceRow({
  title,
  pref,
  labels,
  hint,
}: {
  title: string
  pref: {
    read: () => string
    server: () => string
    pick: (i: number) => void
    choices: readonly string[]
  }
  labels: string[]
  hint?: string[]
}) {
  const selected = useSyncExternalStore(subscribeTalk, pref.read, pref.server)
  const index = pref.choices.indexOf(selected)
  return (
    <fieldset className="min-w-0 px-4 py-3">
      <legend className="float-left mb-2 w-full text-sm font-medium">{title}</legend>
      <div className="clear-both">
        <Segmented
          value={index}
          options={labels.map((label, value) => ({ label, value }))}
          onPick={pref.pick}
        />
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint[index]}</p>}
    </fieldset>
  )
}
function ModelTalkRow() {
  const master = useProfile((s) => s.tableTalk)
  const enabled = useSyncExternalStore(subscribeTalk, modelTalkEnabled, () => true)
  return (
    <SwitchRow
      icon={MessageCircle}
      tint="green"
      label="AI 动态对话"
      hint={master ? '牌友会聊几句，需要联网。关闭后保留预设台词。' : '开启牌桌闲聊后可用。'}
      checked={master && enabled}
      disabled={!master}
      onChange={() => {
        sound.play('tap')
        setModelTalk(!enabled)
      }}
    />
  )
}
function TableTalkRow() {
  const tableTalk = useProfile((s) => s.tableTalk)
  const setTableTalk = useProfile((s) => s.setTableTalk)
  return (
    <SwitchRow
      icon={MessageCircle}
      tint="green"
      label="牌桌闲聊"
      hint="偶尔听听常客们的趣话。"
      checked={tableTalk}
      onChange={() => {
        sound.play('tap')
        setTableTalk(!tableTalk)
      }}
    />
  )
}

/**
 * The post-hand read (lib/coach). On by default, and quiet even then.
 *
 * **The label is "Second opinion" and the store field is `handCoaching`.** They
 * disagree on purpose. The rename was worth doing while `PERSIST_VERSION` 13
 * was unshipped; it shipped on 14 Aug in v1.11.0, so renaming the field now
 * costs a migration, and a v13 profile that came through the shallow persist
 * merge without one would quietly get the setting switched back on. An
 * internal name is not worth flipping a preference somebody chose.
 *
 * The hint's second sentence is load-bearing: it puts "most hands do not get
 * one" on the surface where a player meets the feature, so silence reads as
 * normal rather than as a bug.
 */
function HandCoachingRow() {
  const handCoaching = useProfile((s) => s.handCoaching)
  const setHandCoaching = useProfile((s) => s.setHandCoaching)
  return (
    <SwitchRow
      icon={Lightbulb}
      tint="green"
      label="牌后点评"
      hint="偶尔点评关键决策。多数手牌没有点评。"
      checked={handCoaching}
      onChange={() => {
        sound.play('tap')
        setHandCoaching(!handCoaching)
      }}
    />
  )
}

/**
 * The win % beside your cards at a single-player table (HeroPanel). On by
 * default, because brand.md puts it among the calm, ambient stats; off is for
 * a player who wants to practise reading a hand without it.
 *
 * Display only. Free for everybody, like every setting: nothing you can buy
 * changes the information on screen. The hand review keeps its numbers either
 * way, because that is where you go to look.
 */
function OddsRow() {
  const showOdds = useProfile((s) => s.showOdds)
  const setShowOdds = useProfile((s) => s.setShowOdds)
  return (
    <SwitchRow
      icon={Percent}
      tint="pip"
      label="显示胜率"
      hint="在底牌旁显示预计胜率。"
      checked={showOdds}
      onChange={() => {
        sound.play('tap')
        setShowOdds(!showOdds)
      }}
    />
  )
}

/**
 * The by-hand route: a code, a QR or a file, no account needed. In builds with
 * no Supabase project it is the only route there is, so it gets the words.
 */
export function TransferRow() {
  const [open, setOpen] = useState(false)
  const syncOff = useSync((s) => s.status === 'off')
  return (
    <>
      <button
        type="button"
        onClick={() => {
          sound.play('tap')
          setOpen(true)
        }}
        className="w-full text-left transition hover:bg-foreground/[0.04] active:bg-foreground/[0.06]"
      >
        <SettingsRow
          icon={ArrowLeftRight}
          tint="blue"
          label="手动迁移"
          hint={syncOff ? '通过迁移码、二维码或文件迁移进度。' : '迁移码、二维码或文件。'}
        />
      </button>
      <TransferDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/**
 * Wipe the profile and Roll back to a clean start — guarded by a confirm.
 *
 * Resetting clears the account's copy too, so the confirm has to say so while
 * signed in. This is the one button that can cost someone their progress on
 * every device at once, and it must not read like a local-only tidy-up.
 */
export function ResetButton() {
  const resetEverywhere = useSync((s) => s.resetEverywhere)
  const signedIn = useSync((s) => s.status === 'signed-in')
  return (
    <button
      type="button"
      onClick={() => {
        const message = signedIn
          ? '重置资料和筹码？所有设备上的云端副本也会清除。'
          : '重置个人资料和筹码？'
        if (confirm(message)) void resetEverywhere()
      }}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-foreground/10 bg-foreground/[0.03] py-3 text-sm font-medium text-suit-red transition hover:bg-foreground/[0.07] active:scale-[0.99]"
    >
      <RotateCcw className="size-4" /> 重置资料
    </button>
  )
}

/** Credits and the build, at the foot. */
export function AboutLine() {
  return (
    <div className="flex flex-col items-center gap-1 text-2xs tracking-wide text-muted-foreground/70">
      <a
        href="/credits"
        className="underline-offset-2 transition hover:text-foreground hover:underline"
      >
        制作人员
      </a>
      {APP_VERSION && (
        <p className="text-center">
          Pip v{APP_VERSION}
          {BUILD_ID ? ` · ${BUILD_ID}` : ''}
        </p>
      )}
    </div>
  )
}

export function ObserverSwitches() {
  const cards = useSyncExternalStore(subscribeTalk, showCards.read, showCards.server) === 'on'
  const moves = useSyncExternalStore(subscribeTalk, observeMoves.read, observeMoves.server) === 'on'
  return (
    <>
      <SwitchRow
        label="显示 AI 底牌"
        hint="自由桌即时生效，弃牌后仍可查看。"
        checked={cards}
        onChange={() => showCards.pick(cards ? 0 : 1)}
      />
      <SwitchRow
        label="观察 AI 决策"
        hint="从下次联网行动起提供说明，可能透露底牌。点头像或上一手查看。"
        checked={moves}
        onChange={() => observeMoves.pick(moves ? 0 : 1)}
      />
      {(cards || moves) && (
        <button
          className="w-full py-3 text-sm"
          onClick={() => {
            showCards.pick(0)
            observeMoves.pick(0)
          }}
        >
          恢复正常视角
        </button>
      )}
    </>
  )
}

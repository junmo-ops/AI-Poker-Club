'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, Palette, Settings } from 'lucide-react'
import { SettingsDialog } from '@/components/settings/SettingsDialog'
import { Appearance } from '@/components/club/Appearance'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'

export function AppBar({
  backLabel = '菜单',
  onBack,
  title,
  actions,
  className,
}: {
  className?: string
  backLabel?: string
  onBack?: () => void
  title?: React.ReactNode
  actions?: React.ReactNode
}) {
  const centred = Boolean(title)
  const [styleOpen, setStyleOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  const stacked = useStackedTitle(row, centred)
  const back = () => {
    sound.play('tap')
    if (onBack) onBack()
  }

  return (
    // A container, so the bar can fit itself to the room it has in rem: at 200%
    // text on a phone (Settings → Text size) the row is under 11rem wide, and
    // the wordmark, the back label and the buttons' padding give way in turn
    // rather than pushing the last button off the screen.
    <header className={cn('@container w-full px-6 pt-6 md:px-10 md:pt-8', className)}>
      <div
        ref={row}
        className={cn(
          'mx-auto max-w-6xl items-center',
          // With a centred title: three columns, the sides equal while there
          // is room so the title sits dead centre. When the buttons leave it
          // no room (a phone, a bigger text size), it drops to its own line.
          centred
            ? 'grid grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] gap-x-3 gap-y-1'
            : 'flex justify-between gap-3',
        )}
      >
        {/* leading */}
        <button
          onClick={back}
          className="-ml-2 flex items-center gap-1 justify-self-start whitespace-nowrap rounded-full py-1.5 pl-2 pr-2 @[14rem]:pr-4 text-sm font-medium text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground active:scale-[0.98]"
        >
          <ChevronLeft className="size-4 shrink-0" />
          {/* Below 14rem the chevron alone is the button; the label stays for screen readers. */}
          <span className="sr-only @[14rem]:not-sr-only">{backLabel}</span>
        </button>
        {/* centred title, in its own column so it can never overlap the sides */}
        {centred && (
          <div
            className={cn(
              'flex min-w-0 flex-col items-center leading-tight [&>*]:max-w-full [&>*]:truncate',
              stacked && 'col-span-full row-start-2',
            )}
          >
            {title}
          </div>
        )}

        <div
          className={cn(
            'flex items-center gap-0.5 md:gap-1',
            // Stays right when the leading side is hidden (the sidebar's desktop).
            centred ? 'col-start-3 row-start-1 justify-self-end' : 'ml-auto',
          )}
        >
          {actions}
          <button
            onClick={() => {
              sound.play('tap')
              setStyleOpen(true)
            }}
            className="rounded-full p-1.5 text-muted-foreground transition @[20rem]:p-2 hover:bg-foreground/5 hover:text-foreground"
            aria-label="外观"
          >
            <Palette className="size-4" />
          </button>
          <button
            onClick={() => {
              sound.play('tap')
              setSettingsOpen(true)
            }}
            className="rounded-full p-1.5 text-muted-foreground transition @[20rem]:p-2 hover:bg-foreground/5 hover:text-foreground"
            aria-label="设置"
          >
            <Settings className="size-4" />
          </button>
        </div>
      </div>
      <Appearance open={styleOpen} onOpenChange={setStyleOpen} />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </header>
  )
}

/**
 * Whether a centred title has to drop below the bar's buttons: true when the
 * back button, the title and the right cluster can't share one row. Measured,
 * not guessed, because the text size, the label and the buttons all vary.
 * The row's children are always [leading, title, actions].
 */
function useStackedTitle(row: React.RefObject<HTMLDivElement | null>, enabled: boolean): boolean {
  const [stacked, setStacked] = useState(false)
  useEffect(() => {
    const el = row.current
    if (!enabled || !el) return
    const measure = () => {
      const [lead, title, actions] = Array.from(el.children) as HTMLElement[]
      if (!lead || !title || !actions) return
      // The title's own width, untruncated: its lines' full text widths.
      const need = Math.max(0, ...Array.from(title.children).map((c) => c.scrollWidth))
      const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0
      setStacked(lead.offsetWidth + need + actions.offsetWidth + gap * 2 > el.clientWidth)
    }
    // Resize callbacks land after layout and before paint, so the first
    // measurement never shows a frame of overlap.
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    for (const child of Array.from(el.children)) observer.observe(child)
    return () => observer.disconnect()
  }, [row, enabled])
  return enabled && stacked
}

/** A single icon button styled for the AppBar's `actions` slot. */
export function AppBarAction({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="rounded-full p-1.5 text-muted-foreground transition @[20rem]:p-2 hover:bg-foreground/5 hover:text-foreground"
    >
      {children}
    </button>
  )
}

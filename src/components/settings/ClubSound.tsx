'use client'

import { useState } from 'react'
import { Segmented } from '@/components/ui/segmented'
import { sound } from '@/lib/sound'
import type { Preview } from '@/lib/clubAudio'
const choices: [Preview, string][] = [
  ['check', '过牌 · 双敲'],
  ['call', '跟注'],
  ['bet', '下注'],
  ['raise', '加注'],
  ['allin', '全下'],
  ['fold', '弃牌'],
  ['shuffle', '洗牌'],
  ['deal', '发牌'],
  ['flip', '翻牌'],
  ['settle', '结算'],
]
export function ClubSound({ muted }: { muted: boolean }) {
  const [prefs, set] = useState(() => sound.settings())
  return (
    <div className="px-4 py-3 text-sm">
      <fieldset>
        <legend className="mb-2 font-medium">自由桌音效</legend>
        <Segmented
          options={[
            { label: '真实牌桌', value: 0 },
            { label: '电子音效', value: 1 },
          ]}
          value={prefs.real ? 0 : 1}
          onPick={(i) => {
            sound.setReal(i === 0)
            set(sound.settings())
          }}
        />
      </fieldset>
      {(['volume', 'room'] as const).map((key) =>
        key === 'room' && !prefs.real ? null : (
          <label key={key} className="mt-3 flex items-center gap-3 text-xs">
            {key === 'volume' ? '操作音' : '环境音'}
            <input
              type="range"
              className="h-8 min-w-0 flex-1 accent-primary"
              min="0"
              max="100"
              value={Math.round(prefs[key] * 100)}
              onChange={(e) => {
                const value = e.target.valueAsNumber / 100
                if (key === 'volume') sound.setVolume(value)
                else sound.setRoom(value)
                set(sound.settings())
              }}
            />
            <span className="w-9 text-right tabular-nums text-muted-foreground">
              {Math.round(prefs[key] * 100)}%
            </span>
          </label>
        ),
      )}
      {prefs.real && (
        <details className="mt-2">
          <summary className="cursor-pointer py-2 font-medium">试听牌桌音效</summary>
          {muted || !prefs.volume ? (
            <p className="text-xs text-muted-foreground">
              {muted ? '请先打开音效。' : '请先调高操作音量。'}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2 py-1">
            {choices.map(([cue, title]) => (
              <button
                key={cue}
                type="button"
                disabled={muted || !prefs.volume}
                data-preview={cue}
                onClick={() => sound.preview(cue)}
                className="min-h-11 rounded-xl bg-foreground/[0.06] text-sm active:bg-foreground/15 disabled:opacity-40"
              >
                {title}
              </button>
            ))}
          </div>
          <p className="pt-2 text-xs text-muted-foreground">环境音仅在自由桌内播放。</p>
        </details>
      )}
    </div>
  )
}

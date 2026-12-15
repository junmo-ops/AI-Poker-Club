'use client'

import { useState } from 'react'
import { Shell, StorageWarning, useModels } from '@/components/club/Shell'
import { ChevronDown } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'

import { Segmented } from '@/components/ui/segmented'
import {
  tables,
  levels,
  motives,
  freeVenue,
  freeOpponents,
  drawGuests,
  type Atmosphere,
  sizes,
  blinds,
  depths,
  defaultSpec,
  type FreeSpec,
  type PublicModel,
} from '@/config/freeTable'
import { beginFree, readSlot, withTableLock } from '@/lib/freeSave'

export default function Page() {
  return (
    <Shell title="创建牌桌" back="/game">
      <Create />
    </Shell>
  )
}
function Create() {
  const [refresh, setRefresh] = useState(0)
  const models = useModels(refresh)
  const [slot] = useState(readSlot)
  if (slot.state !== 'ok') return <StorageWarning state={slot.state} />
  return models ? (
    <Builder models={models} slot={slot} refreshModels={() => setRefresh((n) => n + 1)} />
  ) : (
    <p role="status">正在准备牌桌…</p>
  )
}

const modes = ['联网', '本地', '逐座设置']
function Builder({
  models,
  slot,
  refreshModels,
}: {
  models: PublicModel[]
  slot: ReturnType<typeof readSlot>
  refreshModels: () => void
}) {
  const saved = slot.value
  const [draft, set] = useState<FreeSpec>(() => {
    const previous = saved?.spec ?? defaultSpec(models)
    // Leave the previous table intact. Only substitute missing seats in the new preview.
    const profiles = previous.profiles.map((id) => (models.some((m) => m.id === id) ? id : null))
    const base = {
      ...previous,
      profiles,
      mode: profiles.some(Boolean) ? previous.mode : ('classic' as const),
    }
    const atmosphere = base.atmosphere ?? 'club'
    return { ...base, atmosphere, lineup: drawGuests(atmosphere, base.seats - 1) }
  })
  const [error, setError] = useState('')
  const profiles = draft.profiles.map((id) => (models.some((m) => m.id === id) ? id : null))
  const mode = !models.length || (draft.mode === 'all' && !profiles[0]) ? 'classic' : draft.mode
  const spec: FreeSpec = { ...draft, mode, profiles }
  const { seats, bb, depth } = spec
  const local = !profiles.some(Boolean)
  const atmosphere = spec.atmosphere ?? 'club'
  // A temporarily empty model picker is valid while editing the lineup.
  const guests = freeOpponents(freeVenue({ ...spec, mode: 'custom' }))
  function choose(value: Atmosphere) {
    set({ ...spec, atmosphere: value, lineup: drawGuests(value, seats - 1) })
  }
  const first = models[0]?.id ?? null
  const current = mode === 'all' ? 0 : mode === 'classic' ? 1 : 2
  function select(i: number) {
    const next = i === 0 ? 'all' : i === 1 ? 'classic' : 'custom'
    set({
      ...spec,
      mode: next,
      profiles: i === 2 ? profiles : Array(seats - 1).fill(i === 0 ? first : null),
    })
  }
  function modelPicker(index: number) {
    const id = profiles[index]
    return (
      <label className="flex min-w-0 items-center justify-between gap-3 py-1.5 text-sm">
        {mode === 'all' ? '对手模型' : `座位 ${index + 1}`}
        <select
          className="w-3/5 truncate rounded-xl border border-foreground/10 bg-background p-2.5"
          value={id ?? ''}
          onChange={(e) =>
            set({
              ...spec,
              profiles: profiles.map((old, j) =>
                mode === 'all' || j === index ? e.target.value || null : old,
              ),
            })
          }
        >
          {mode === 'custom' && <option value="">本地 AI</option>}
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {m.id}
            </option>
          ))}
        </select>
      </label>
    )
  }
  async function start() {
    setError(await withTableLock(() => beginFree(spec, slot)))
  }
  return (
    <div className="club-builder mx-auto flex w-full max-w-lg flex-col gap-3 pb-6">
      {(saved?.snapshot || saved?.pending) && (
        <a
          className="rounded-2xl border border-foreground/15 p-4 text-center font-medium"
          href="/play/free"
        >
          继续游戏 · {saved.spec.seats} 人桌
        </a>
      )}
      <div className="space-y-4 rounded-3xl border border-foreground/10 bg-foreground/[0.03] p-4">
        <Row title="人数" hint="含你在内">
          <Segmented
            options={sizes.map((value) => ({ value, label: `${value} 人` }))}
            value={seats}
            onPick={(n) =>
              set({
                ...spec,
                seats: n,
                lineup: drawGuests(atmosphere, n - 1),
                profiles: Array.from({ length: n - 1 }, (_, i) =>
                  i < profiles.length
                    ? profiles[i]
                    : mode === 'classic'
                      ? null
                      : mode === 'all'
                        ? profiles[0]
                        : first,
                ),
              })
            }
          />
        </Row>
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between text-sm font-medium">
          牌桌风格
          <button
            type="button"
            className="min-h-9 rounded-xl bg-foreground/[0.06] px-3 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            aria-pressed={atmosphere === 'legacy'}
            onClick={() => choose('legacy')}
          >
            经典风格
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['friends', 'club', 'competitive', 'masters'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === atmosphere}
              onClick={() => choose(value)}
              className="min-h-11 rounded-xl bg-foreground/[0.06] text-sm font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {tables[value]}
            </button>
          ))}
        </div>
        <div className="rounded-2xl border border-foreground/10 px-3 py-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>本桌对手 · {seats - 1} 人</span>
            <button
              className="min-h-10 px-1 font-medium text-foreground"
              type="button"
              onClick={() => choose(atmosphere)}
            >
              换一批
            </button>
          </div>
          <ol className="preview-row">
            {guests.map(({ ch, style, social }, i) => (
              <li key={ch.id} className="preview-seat" aria-label={`座位 ${i + 1}`}>
                <PlayerAvatar spec={ch.avatar} size={38} />
                <strong>{ch.name}</strong>
                <small>{social && ch.leisure ? levels[ch.leisure.level] : '经典'}</small>
                <small>{style}</small>
              </li>
            ))}
          </ol>
          {guests.some((g) => g.social) && (
            <details className="guest-motives">
              <summary>查看牌友动机</summary>
              {guests.map(
                ({ ch, social }) =>
                  social &&
                  ch.leisure && (
                    <p key={ch.id} className="split">
                      {ch.name}
                      <span>{motives[ch.leisure.motive]}</span>
                    </p>
                  ),
              )}
            </details>
          )}
        </div>
      </section>
      <details className="panel">
        <summary>
          高级设置 · 盲注 {bb / 2}/{bb} · {bb * depth} 筹码 · {local ? '本地对手' : '含联网对手'}
        </summary>
        <div className="grid grid-cols-1 gap-4 pt-4">
          <Row title="小盲 / 大盲">
            <Segmented
              options={blinds.map((value) => ({ value, label: `${value / 2}/${value}` }))}
              value={bb}
              onPick={(bb) => set({ ...spec, bb })}
            />
          </Row>
          <Row title="初始筹码" hint={`${(bb * depth).toLocaleString('zh-CN')} 筹码`}>
            <Segmented
              options={depths.map((value) => ({ value, label: `${value} BB` }))}
              value={depth}
              onPick={(depth) => set({ ...spec, depth })}
            />
          </Row>
          <Row
            title="AI 对手"
            hint={
              mode === 'all' ? '全部使用大模型' : mode === 'classic' ? '本地决策' : '逐座位设置'
            }
          >
            <Segmented
              options={modes.flatMap((label, value) =>
                models.length || value === 1 ? [{ label, value }] : [],
              )}
              value={current}
              onPick={select}
            />
          </Row>
          {mode === 'custom' && (
            <div className="divide-y divide-foreground/10">
              {profiles.map((_, i) => (
                <div key={`ai${i}`}>{modelPicker(i)}</div>
              ))}
            </div>
          )}
          {mode === 'all' && (
            <details className="group rounded-2xl border border-foreground/10 px-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-sm">
                联网对手
                <span className="ml-auto truncate text-muted-foreground">
                  {models.find((m) => m.id === profiles[0])?.name ?? '暂无联网对手'}
                </span>
                <ChevronDown className="size-4 shrink-0 group-open:rotate-180" />
              </summary>
              {modelPicker(0)}
            </details>
          )}
        </div>
      </details>
      {saved?.spec.profiles.some((id) => id && !models.some((m) => m.id === id)) && (
        <p className="muted">
          上次部分联网对手不可用，新桌预览已改由本地对手接替。原桌设置不会改变。
        </p>
      )}
      <p className="connection">
        {!local
          ? '联网对手会收到自己的底牌和公开牌局信息。'
          : models.length
            ? '仅使用本地对手。'
            : '联网暂不可用，可直接使用本地对手。'}
      </p>
      {!models.length && (
        <button type="button" onClick={refreshModels} className="quiet min-h-11">
          刷新联网对手
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      <button onClick={start} className="gold">
        {local ? '使用本地对手开始' : saved?.snapshot || saved?.pending ? '重新开桌' : '开始游戏'} ·{' '}
        {seats} 人桌
      </button>
    </div>
  )
}

function Row({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm font-medium">
        {title}
        <span className="text-xs font-normal text-muted-foreground">{hint}</span>
      </div>
      {children}
    </div>
  )
}

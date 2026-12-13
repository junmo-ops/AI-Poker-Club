'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import { SectionScreen } from '@/components/menu/SectionScreen'
import { useRequireProfile } from '@/components/menu/useRequireProfile'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Splash } from '@/components/Splash'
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
import { loadFree, saveFree } from '@/lib/freeSave'

export default function Page() {
  const ready = useRequireProfile()
  const [models, setModels] = useState<PublicModel[] | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    let active = true
    fetch('/api/models', { cache: 'no-store', signal: controller.signal })
      .then(async (r) => (r.ok ? (await r.json()).models : []))
      .then((list) => {
        if (active) setModels(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) setModels([])
      })
      .finally(() => clearTimeout(timer))
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [])
  if (!ready) return <Splash />
  return (
    <SectionScreen title="自由牌桌" subtitle="无限注德州扑克 · 固定盲注，不限手数">
      {models ? <Builder models={models} /> : <p role="status">正在获取可用模型…</p>}
    </SectionScreen>
  )
}

const modes = ['全部模型', '传统 AI', '自定义']
function Builder({ models }: { models: PublicModel[] }) {
  const router = useRouter()
  const [saved] = useState(loadFree)
  const [spec, set] = useState<FreeSpec>(() => {
    const base = saved?.spec ?? defaultSpec(models)
    const atmosphere = base.atmosphere ?? 'club'
    return { ...base, atmosphere, lineup: drawGuests(atmosphere, base.seats - 1) }
  })
  const [error, setError] = useState('')
  const { seats, bb, depth, mode, profiles } = spec
  const atmosphere = spec.atmosphere ?? 'club'
  // A temporarily empty model picker is valid while editing the lineup.
  const guests = freeOpponents(freeVenue({ ...spec, mode: 'custom' }))
  function choose(value: Atmosphere) {
    set({ ...spec, atmosphere: value, lineup: drawGuests(value, seats - 1) })
  }
  const first = models[0]?.id ?? null
  const current = mode === 'all' ? 0 : mode === 'classic' ? 1 : 2
  const missing = profiles.some((id) => id !== null && !models.some((m) => m.id === id))
  const canStart = !missing && (mode !== 'all' || !!profiles[0])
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
          {mode === 'custom' ? (
            <option value="">传统 AI</option>
          ) : (
            !id && <option value="">暂无模型</option>
          )}
          {id && !models.some((m) => m.id === id) && (
            <option disabled value={id}>
              模型已下线
            </option>
          )}
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {m.id}
            </option>
          ))}
        </select>
      </label>
    )
  }
  function start() {
    if (!canStart) return
    if (saved?.snapshot && !window.confirm('新牌桌将替换未结束的自由牌桌，确认重新开桌？')) return
    if (!saveFree({ spec, pending: true })) {
      setError('无法保存牌桌，请检查本机存储空间。')
      return
    }
    router.replace('/play/free')
  }
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 pb-6">
      {saved?.snapshot && (
        <Link
          className="rounded-2xl border border-foreground/15 p-4 text-center font-medium"
          href="/play/free"
        >
          继续游戏 · {saved.spec.seats} 人桌
        </Link>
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
            原有策略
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
          {guests.map(({ ch, style, social }, i) => (
            <div
              key={ch.id}
              className="flex items-center gap-x-2 border-t border-foreground/5 py-2 text-xs"
            >
              <span className="text-muted-foreground">{i + 1}</span>
              <PlayerAvatar spec={ch.avatar} size={26} />
              <span className="mr-auto text-sm font-medium">{ch.name}</span>
              <div className="flex shrink-0 items-center gap-x-2 max-[370px]:flex-col max-[370px]:items-end">
                <span>
                  {social && ch.leisure ? levels[ch.leisure.level] : '原版'} · {style}
                </span>
                {social && ch.leisure && (
                  <span className="text-muted-foreground">{motives[ch.leisure.motive]}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      <Row
        title="AI 对手"
        hint={mode === 'all' ? '全部使用大模型' : mode === 'classic' ? '本地决策' : '逐座位设置'}
      >
        <Segmented
          options={modes.map((label, value) => ({ label, value }))}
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
            高级配置
            <span className="ml-auto truncate text-muted-foreground">
              {models.find((m) => m.id === profiles[0])?.name ?? '暂无模型'}
            </span>
            <ChevronDown className="size-4 shrink-0 group-open:rotate-180" />
          </summary>
          {modelPicker(0)}
        </details>
      )}
      {(!models.length || missing) && (
        <p role="status" className="text-sm">
          {!models.length
            ? '暂无可用模型，请检查服务端配置。可使用传统 AI 开桌。'
            : '已保存的模型不可用，请重新选择。'}
          {saved?.snapshot && '继续原桌时，不可用的模型将降级为传统 AI。'}
        </p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        独立虚拟筹码，不影响大厅筹码或战绩。
        {profiles.some(Boolean) && '模型按行动调用，可能产生 API 费用。'}
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        disabled={!canStart}
        onClick={start}
        className="rounded-2xl bg-primary p-3.5 font-semibold text-primary-foreground disabled:opacity-40"
      >
        {saved?.snapshot ? '重新开桌' : '开始游戏'} · {seats} 人桌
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

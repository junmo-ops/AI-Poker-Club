'use client'
import { useState, useSyncExternalStore } from 'react'
import { BookOpen } from 'lucide-react'
import { SwitchRow } from './group'
import { enabled, subscribeMemory, version, dossier, manageMemory } from '@/lib/llm/longMemory'
import { reactions, memories } from '@/lib/llm/impression'

function Clear({ id, name }: { id?: string; name?: string }) {
  const [message, set] = useState('')
  const title = id ? '清除此角色的记忆' : '清除全部长期记忆'
  return (
    <div className="px-4">
      <button
        type="button"
        className="min-h-11 text-sm text-destructive"
        onClick={() => {
          const scope = id
            ? `将清除${name}与所有牌友之间的双向记忆。`
            : '将清除本浏览器全部自由桌交手记录和角色印象。'
          if (window.confirm(`${scope}不会删除当前牌局。清除后无法恢复，确定继续吗？`))
            set(manageMemory('clear', id) ? '已清除' : '清除失败，请检查浏览器存储。')
        }}
      >
        {title}
      </button>
      <span role="status" className="ml-2 text-xs text-muted-foreground">
        {message}
      </span>
    </div>
  )
}
export function MemorySettings() {
  const on = useSyncExternalStore(subscribeMemory, enabled, () => true)
  const [error, setError] = useState(false)
  return (
    <>
      <SwitchRow
        icon={BookOpen}
        label="长期记忆"
        hint="自由桌按角色在本机记录公开交手。满十手后，联网对手会偶尔总结印象。关闭后保留记录，暂停读写。"
        checked={on}
        onChange={() => setError(!manageMemory(on ? 'off' : 'on'))}
      />
      {error && (
        <p role="alert" className="px-4 text-xs">
          无法保存，请检查浏览器存储。
        </p>
      )}
      <Clear />
    </>
  )
}
const date = (time: number) =>
  new Date(time).toLocaleString('zh-CN', {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
export function MemoryCard({ id, name }: { id: string; name: string }) {
  useSyncExternalStore(subscribeMemory, version, () => 0)
  if (!enabled()) return <p className="text-center text-xs text-muted-foreground">长期记忆已关闭</p>
  const p = dossier(id),
    latest = p?.changes[0]
  if (p === null)
    return (
      <div role="alert">
        此角色记忆无法读取，原文已保留。
        <Clear id={id} name={name} />
      </div>
    )
  return (
    <section className="rounded-xl bg-foreground/[0.04] px-3 pt-3 text-sm leading-relaxed">
      <h3 className="font-semibold">与你的交手</h3>
      <div className="mt-1 flex justify-between tabular-nums">
        <span>同桌 {p?.stats.hands ?? 0} 手</span>
        <span>直接交锋 {p?.stats.duels ?? 0} 手</span>
      </div>
      {p && (
        <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
          <div>首次交手　{date(p.first)}</div>
          <div>最近交手　{date(p.last)}</div>
        </div>
      )}
      <h3 className="mt-3 font-semibold">对你的印象</h3>
      {latest ? (
        <>
          <p className="mt-1">“{latest.thought ?? reactions[latest.reaction]}。”</p>
          <p className="text-xs text-muted-foreground">
            当时的观察 · {latest.label} · 第 {latest.at} 手
          </p>
        </>
      ) : (
        <p className="text-muted-foreground">尚未形成明确印象</p>
      )}
      {!!p?.events.length && (
        <div className="mt-3">
          <h3 className="font-semibold">共同经历</h3>
          {p.events.slice(0, 3).map((e) => (
            <p key={e.hand} className="mt-1 text-xs leading-relaxed">
              {memories[e.kind].replace('对方', '你')} · 底池 {e.bb} BB
              <br />
              <span className="text-muted-foreground">{date(e.time)}</span>
            </p>
          ))}
        </div>
      )}
      {p && p.changes.length > 1 && (
        <details className="mt-2">
          <summary className="cursor-pointer py-2 font-medium">印象变化</summary>
          {p.changes.map((c) => (
            <p key={c.at} className="mb-2 text-xs leading-relaxed">
              <span className="text-muted-foreground">
                第 {c.at} 手 · {c.label}
              </span>
              <br />
              {c.thought ?? reactions[c.reaction]}
            </p>
          ))}
        </details>
      )}
      <div className="-mx-4">
        <Clear id={id} name={name} />
      </div>
    </section>
  )
}

'use client'
import { results } from '@/lib/freeStats'
import { useState } from 'react'

const signed = (n: number) => n.toLocaleString('zh-CN', { signDisplay: 'exceptZero' })
export function Results({ full = false }: { full?: boolean }) {
  const [report] = useState(results)
  if (!report) return <p role="alert">战绩暂时无法读取，原数据已保留。</p>
  const { rows, invalid } = report
  const warning = invalid.length ? (
    <div>
      <p role="alert">战绩不完整：{invalid.length} 条异常记录已保留，统计仅含有效记录。</p>
      <details>
        <summary>查看异常记录</summary>
        {invalid.map(({ key, raw }, i) => (
          <button
            key={key}
            onClick={() => {
              const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain;charset=utf-8' }))
              const link = document.createElement('a')
              link.href = url
              link.download = `${key}.txt`
              link.click()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
            }}
          >
            导出异常记录 {i + 1}
          </button>
        ))}
      </details>
    </div>
  ) : null
  if (!rows.length && warning) return warning
  if (!rows.length) return <p className="muted">还没打完第一手。仅统计本机启用战绩后的自由牌局。</p>
  const total = rows.reduce((a, r) => a + r.delta, 0)
  const profit = rows.filter((r) => r.delta > 0).length
  const flat = rows.filter((r) => r.delta === 0).length
  const days = new Map<string, { count: number; sum: number }>()
  const blinds = new Map<number, number>()
  for (const r of rows) {
    const d = days.get(r.day) ?? { count: 0, sum: 0 }
    days.set(r.day, { count: d.count + 1, sum: d.sum + r.delta })
    blinds.set(r.bb, (blinds.get(r.bb) ?? 0) + r.delta)
  }
  return (
    <>
      {warning}
      <div className="numbers">
        <span>
          {rows.length}
          <small>完成手数</small>
        </span>
        <span>
          {signed(total)}
          <small>净筹码</small>
        </span>
        <span>
          {((100 * profit) / rows.length).toFixed(1)}%<small>盈利手占比</small>
        </span>
      </div>
      {full && (
        <>
          <p className="muted">
            盈利 {profit} 手 · 持平 {flat} 手 · 亏损 {rows.length - flat - profit} 手
          </p>
          <h2>按盲注查看</h2>
          {[...blinds]
            .sort(([a], [b]) => a - b)
            .map(([bb, sum]) => (
              <div className="split" key={bb}>
                <span>
                  {bb / 2}/{bb}
                </span>
                <b>{signed(sum)}</b>
              </div>
            ))}
          <h2>近期战绩</h2>
          {[...days]
            .sort(([a], [b]) => b.localeCompare(a))
            .slice(0, 14)
            .map(([day, d]) => (
              <div key={day} className="split">
                <span>
                  {day} · {d.count} 手
                </span>
                <b>{signed(d.sum)}</b>
              </div>
            ))}
          <p className="muted">
            按本机日期展示最近 14
            个游戏日。每手按结算后的筹码减去发牌前筹码计算，净增加才算盈利。仅包含启用统计后打完的牌局。
          </p>
        </>
      )}
    </>
  )
}

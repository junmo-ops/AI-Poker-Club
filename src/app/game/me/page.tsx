'use client'
import { brandTitle } from '@/config/brand'
import { useState } from 'react'
import { ChevronRight, Settings, Eye, Database, Info, Pencil, Check } from 'lucide-react'
import { Shell } from '@/components/club/Shell'
import { Results } from '@/components/club/Results'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PlayerAvatar, playerPortraits, portraitId } from '@/components/PlayerAvatar'
import { ObserverSwitches } from '@/components/settings/sections'
import { useProfile } from '@/store/profile'
import { clearResults } from '@/lib/freeStats'
import { removeTable, withTableLock } from '@/lib/freeSave'
import { manageMemory } from '@/lib/llm/longMemory'

function Identity() {
  const p = useProfile()
  const [name, edit] = useState(p.name)
  const avatar = p.avatar
  const [choosing, setChoosing] = useState(false)
  const [note, set] = useState('')
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || !avatar) return
        try {
          p.setName(name.trim())
          set('已保存')
        } catch {
          set('未保存，请检查本机存储后重试')
        }
      }}
    >
      <div className="identity">
        <button
          type="button"
          aria-label="更换头像"
          aria-haspopup="dialog"
          onClick={() => setChoosing(true)}
        >
          {avatar && <PlayerAvatar size={64} spec={avatar} />}
          <Pencil size={15} />
        </button>
        {avatar && (
          <Dialog open={choosing} onOpenChange={setChoosing}>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle>选择头像</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-4 gap-3">
                {playerPortraits.map((seed, index) => {
                  const selected = portraitId(avatar.seed) === seed
                  const spec = { ...avatar, seed }
                  return (
                    <button
                      type="button"
                      key={seed}
                      className="relative rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 aria-pressed:ring-2 aria-pressed:ring-[var(--brand-gold)] aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover"
                      aria-label={`头像 ${index + 1}`}
                      aria-pressed={selected}
                      onClick={() => {
                        try {
                          if (!selected) p.setAvatar(spec)
                          set('头像已保存')
                        } catch {
                          set('未保存，请检查本机存储后重试')
                        }
                        setChoosing(false)
                      }}
                    >
                      <PlayerAvatar spec={spec} size={80} className="aspect-square h-auto w-full" />
                      {selected && (
                        <Check
                          aria-hidden
                          size={17}
                          className="absolute bottom-0 right-0 rounded-full bg-[var(--brand-gold)] p-0.5 text-background"
                        />
                      )}
                    </button>
                  )
                })}
              </div>
              <p className="text-center text-xs text-muted-foreground">点选后自动保存到本机</p>
            </DialogContent>
          </Dialog>
        )}
        <label>
          <small>本机昵称</small>
          <input
            value={name}
            maxLength={18}
            required
            onChange={(e) => {
              edit(e.target.value)
              set('')
            }}
          />
        </label>
        <button disabled={!name.trim()}>保存</button>
      </div>
      {note && <p role="status">{note}</p>}
    </form>
  )
}
function Data() {
  const [notice, set] = useState('')
  async function clear(label: string, run: () => boolean) {
    if (!confirm(`${label}？此操作无法撤销，其他数据会保留。`)) return
    if (await withTableLock(run)) location.reload()
    else set('清除失败，请检查浏览器存储。')
  }
  function backup() {
    try {
      const raw = localStorage.getItem('pip.free.v1')
      if (raw === null) {
        set('本机没有牌桌存档。')
        return
      }
      const a = document.createElement('a')
      a.download = 'club-table.json'
      a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch {
      set('浏览器不允许读取存档。')
    }
  }
  return (
    <details className="panel">
      <summary>
        <Database size={18} />
        数据管理
      </summary>
      <p className="muted">
        数据保存在当前浏览器。备份仅含牌桌原始存档，可能包含未公开的底牌及牌序，请勿分享。当前版本不提供自动导入。
      </p>
      <div className="data-actions">
        <button onClick={backup}>下载牌桌备份</button>
        <button onClick={() => clear('结束牌桌并清除当前存档', removeTable)}>清除牌桌存档</button>
        <button onClick={() => clear('清除全部自由桌战绩', clearResults)}>清除战绩</button>
        <button onClick={() => clear('清除全部角色经历和印象', () => manageMemory('clear'))}>
          清除长期记忆
        </button>
      </div>
      <p role="status">{notice}</p>
    </details>
  )
}
export default function Me() {
  return (
    <Shell title="我的">
      <Identity />
      <section className="panel">
        <a className="split" href="/stats">
          自由桌战绩
          <ChevronRight size={17} />
        </a>
        <Results />
      </section>
      <a className="panel split" href="/settings">
        <Settings size={18} />
        游戏设置
        <ChevronRight size={17} />
      </a>
      <details className="panel">
        <summary>
          <Eye size={18} />
          高级观察
        </summary>
        <ObserverSwitches />
      </details>
      <Data />
      <details className="panel">
        <summary>
          <Info size={18} />
          关于、隐私与许可
        </summary>
        <p>{brandTitle} · 虚拟筹码德州扑克，仅供娱乐，筹码不可兑换。</p>
        <p>
          昵称、头像、偏好、战绩、角色记忆和牌桌存在本机。清除浏览器数据或更换设备可能丢失进度。私测访问由
          Cloudflare 验证，服务端记录共享调用次数。
        </p>
        <p>
          联网对手会通过本站服务把该角色底牌、公开行动、角色设定和可用的交手印象发给所选 AI
          服务商。动态对话和长期印象也可能发起请求。仅使用本地对手可避免牌局推理请求。观察说明可能存在误判。
        </p>
        <a className="quiet" href="/club-notices.txt">
          开源许可与素材来源 ↗
        </a>
      </details>
    </Shell>
  )
}

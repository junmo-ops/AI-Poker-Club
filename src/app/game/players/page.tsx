'use client'
import { useState, useSyncExternalStore } from 'react'
import { ChevronRight } from 'lucide-react'
import { Shell } from '@/components/club/Shell'
import { MemoryCard } from '@/components/settings/Memory'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogDescription,
} from '@/components/ui/dialog'
import { CAST, type Character } from '@/config/cast'
import { levels, motives } from '@/config/freeTable'
import { dossier, enabled, subscribeMemory, version } from '@/lib/llm/longMemory'

function style(ch: Character) {
  const d = ch.delta
  const traits = [
    d?.tightness && (d.tightness > 0 ? '谨慎入池' : '喜欢入池'),
    d?.aggression && (d.aggression > 0 ? '主动进攻' : '偏爱跟注'),
    d?.bluff && (d.bluff > 0 ? '喜欢诈唬' : '很少诈唬'),
  ].filter(Boolean)
  return traits.join(' · ') || '均衡型'
}

function Directory() {
  useSyncExternalStore(subscribeMemory, version, () => 0)
  const [selected, open] = useState<Character | null>(null)
  const people = CAST.map((ch) => ({ ch, p: dossier(ch.id) }))
  const recent = people
    .filter((x) => x.p?.stats.hands)
    .sort((a, b) => (b.p?.last ?? 0) - (a.p?.last ?? 0))
    .slice(0, 5)
  return (
    <>
      <h2>最近同桌</h2>
      {recent.length ? (
        <div className="regulars">
          {recent.map(({ ch, p }) => (
            <button key={ch.id} onClick={() => open(ch)}>
              <PlayerAvatar size={48} spec={ch.avatar} />
              <strong>{ch.name}</strong>
              <small>{p?.stats.hands} 手</small>
            </button>
          ))}
        </div>
      ) : (
        <p className="panel muted">
          {!enabled()
            ? '长期记忆已关闭，开启后可查看已有记录。'
            : people.some(({ p }) => p === null)
              ? '暂无可读取的最近同桌记录，请在下方查看异常牌友。'
              : '打完第一手后，最近同桌的牌友会出现在这里。'}
        </p>
      )}
      <h2>
        全部牌友 <small>{people.length}</small>
      </h2>
      <div className="panel list">
        {people.map(({ ch, p }) => (
          <button key={ch.id} onClick={() => open(ch)}>
            <PlayerAvatar size={44} spec={ch.avatar} />
            <span>
              <strong>{ch.name}</strong>
              <small>{style(ch)}</small>
            </span>
            <small>
              {p === null
                ? '记忆异常'
                : p
                  ? `${p.stats.hands} 手`
                  : ch.leisure
                    ? levels[ch.leisure.level]
                    : ''}
            </small>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) open(null)
        }}
      >
        {selected && (
          <DialogContent className="sm:max-w-sm">
            <DialogHeader className="items-center text-center">
              <PlayerAvatar size={78} spec={selected.avatar} />
              <DialogTitle>{selected.name}</DialogTitle>
              <DialogDescription>
                {selected.leisure &&
                  `${levels[selected.leisure.level]} · ${motives[selected.leisure.motive]} · `}
                {style(selected)}
              </DialogDescription>
            </DialogHeader>
            <p className="text-center text-sm">{selected.bio}</p>
            {dossier(selected.id) !== undefined ? (
              <MemoryCard id={selected.id} name={selected.name} />
            ) : (
              <p className="text-center text-sm text-muted-foreground">
                {enabled() ? '暂无共同交手记录' : '长期记忆已关闭'}
              </p>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
export default function Players() {
  return (
    <Shell title="牌友">
      <Directory />
    </Shell>
  )
}

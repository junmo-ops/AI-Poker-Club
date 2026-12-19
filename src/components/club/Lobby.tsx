'use client'
import { useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { useProfile } from '@/store/profile'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { beginFree, readSlot, withTableLock } from '@/lib/freeSave'
import { defaultSpec, drawGuests, tables } from '@/config/freeTable'
import { characterById } from '@/config/cast'
import { BrandLogo } from '@/components/BrandLogo'
import { Shell, StorageWarning, useModels } from './Shell'

export function Lobby() {
  return (
    <Shell title="俱乐部">
      <Lounge />
    </Shell>
  )
}
function Lounge() {
  const [slot] = useState(readSlot)
  const [error, report] = useState('')
  const models = useModels()
  const profile = useProfile()
  const saved = slot.value
  const snapshot = saved?.snapshot
  const resume = !!(snapshot || saved?.pending)
  const spec = saved?.spec ?? defaultSpec(models ?? [])
  const chips =
    snapshot?.live?.hand.players.find((p) => p.id === 'hero')?.stack ??
    snapshot?.seats.find((p) => p.isHuman)?.stack ??
    spec.depth * spec.bb
  const guests =
    snapshot?.seats.filter((s) => !s.isHuman) ?? spec.lineup?.map((g) => characterById(g.id)!)
  const local = spec.profiles.every((p) => !p)
  const offline =
    models && (!models.length || spec.profiles.some((id) => id && !models.some((m) => m.id === id)))
  async function start(onlyLocal = false) {
    const base = onlyLocal
      ? { ...spec, mode: 'classic' as const, profiles: spec.profiles.map(() => null) }
      : spec
    report(
      await withTableLock(() =>
        beginFree(
          {
            ...base,
            lineup: base.lineup ?? drawGuests(base.atmosphere ?? 'legacy', base.seats - 1),
          },
          slot,
        ),
      ),
    )
  }
  return (
    <>
      <section className="lounge">
        <div className="lounge-felt">
          <div className="club-mark">
            <BrandLogo variant="mono" size={31} decorative />
          </div>
          <p>{resume ? '为你留座' : saved ? '上次的牌桌' : '无限注德州扑克'}</p>
          <h2>{tables[spec.atmosphere ?? 'legacy']}</h2>
          <div className="facts">
            <span>{spec.seats} 人桌</span>
            <span>
              盲注 {spec.bb / 2}/{spec.bb}
            </span>
          </div>
          {resume && guests?.length ? (
            <div className="lineup">
              {guests.map((g) => (
                <div key={g.id}>
                  <PlayerAvatar size={34} spec={g.avatar} />
                  <span>{g.name}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="lounge-cards" aria-hidden>
              <i>
                A<br />♠
              </i>
              <i>
                K<br />♥
              </i>
            </div>
          )}
        </div>
        <div className="profile-line">
          {profile.avatar && <PlayerAvatar size={42} spec={profile.avatar} />}
          <strong>{profile.name}</strong>
          <div>
            <small>{resume ? '当前筹码' : '起始筹码'}</small>
            <b>{chips.toLocaleString()}</b>
          </div>
        </div>
      </section>
      {slot.state !== 'ok' ? (
        <StorageWarning state={slot.state} />
      ) : (
        <>
          <p className="connection">
            {!models
              ? '正在查看牌友状态…'
              : offline
                ? models.length
                  ? '部分联网牌友暂不可用，可由本地对手接替。'
                  : '联网暂不可用 · 可使用本地对手'
                : local
                  ? models.length
                    ? '本地对手 · 无需联网'
                    : '联网暂不可用 · 可直接与本地对手游戏'
                  : '联网对手会收到自己的底牌和公开牌局信息。'}
          </p>
          {resume ? (
            <a className="gold" href="/play/free">
              {snapshot ? '继续游戏' : '继续入座'}
            </a>
          ) : (
            <button className="gold" disabled={!models} onClick={() => start(!!offline)}>
              {offline ? '使用本地对手开始' : saved ? '按上次设置开始' : '快速开始'}
              <ChevronRight size={19} />
            </button>
          )}
          {error && <p role="alert">{error}</p>}
          <a className="secondary" href="/game/free">
            <Plus size={17} />
            {resume ? '另开一桌' : '创建牌桌'}
          </a>
          {!resume && !local && !offline && (
            <button className="quiet" onClick={() => start(true)}>
              仅用本地对手
            </button>
          )}
        </>
      )}
    </>
  )
}

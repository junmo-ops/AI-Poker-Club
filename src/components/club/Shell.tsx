'use client'
import { brand } from '@/config/brand'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { ChevronLeft, Club, UsersRound, UserRound } from 'lucide-react'
import { useProfile, PERSIST_VERSION, migrateProfile } from '@/store/profile'
import { ensurePlayer } from '@/components/onboarding/firstSeat'
import { suggestName } from '@/lib/newPlayer'
import { BrandLogo } from '@/components/BrandLogo'
import { InstallBanner } from '@/components/InstallBanner'
import { Splash } from '@/components/Splash'

const links = [
  { name: '俱乐部', url: '/game', icon: Club },
  { name: '牌友', url: '/game/players', icon: UsersRound },
  { name: '我的', url: '/game/me', icon: UserRound },
]

function IdentityRecovery() {
  const [note, setNote] = useState('')
  let raw: string | null
  let key = 'club.profile.v1'
  let problem = '本机身份暂时无法保存。'
  try {
    raw = localStorage.getItem(key)
    if (raw === null) {
      key = 'pip.profile'
      raw = localStorage.getItem(key)
    }
    if (raw !== null) {
      try {
        const saved = JSON.parse(raw)
        if (saved?.version > PERSIST_VERSION) problem = '身份资料由较新版本创建。'
        else {
          if (!Number.isInteger(saved?.version ?? 0)) throw Error()
          migrateProfile(saved.state, saved.version ?? 0)
        }
      } catch {
        problem = '身份资料格式损坏。'
      }
    }
  } catch {
    raw = null
    problem = '浏览器拒绝读取本机身份。'
  }
  return (
    <section role="alert">
      <p>{problem}</p>
      <button onClick={() => location.reload()}>重新读取</button>
      {raw !== null && (
        <>
          <button
            onClick={() => {
              const url = URL.createObjectURL(new Blob([raw], { type: 'text/plain;charset=utf-8' }))
              const link = document.createElement('a')
              link.href = url
              link.download = 'club-profile-backup.txt'
              link.click()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
            }}
          >
            导出身份原文
          </button>
          <button
            onClick={() => {
              if (!window.confirm('备份原始身份后重新创建身份？牌桌、战绩和角色记忆将保留。'))
                return
              try {
                if (
                  localStorage.getItem(key) !== raw ||
                  (key === 'pip.profile' && localStorage.getItem('club.profile.v1') !== null)
                )
                  throw Error()
                localStorage.setItem(`club.profile.backup.${crypto.randomUUID()}`, raw)
                localStorage.setItem(
                  'club.profile.v1',
                  JSON.stringify({ state: {}, version: PERSIST_VERSION }),
                )
                location.reload()
              } catch {
                setNote('修复未完成，请重新读取并检查存储权限。')
              }
            }}
          >
            仅修复身份
          </button>
        </>
      )}
      <p>{note}</p>
    </section>
  )
}

export function Shell({
  children,
  title,
  back,
}: {
  children: React.ReactNode
  title: string
  back?: string
}) {
  const path = usePathname()
  const [state, setState] = useState('loading')
  useEffect(() => {
    const init = () => {
      try {
        if (!useProfile.persist?.hasHydrated()) throw Error()
        ensurePlayer(suggestName())
        setState('ready')
      } catch {
        setState('blocked')
      }
    }
    init()
    // Restore a fresh view of the local slot on a browser back navigation.
    const show = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', show)
    return () => window.removeEventListener('pageshow', show)
  }, [])
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    // Mobile keyboards can pan and shrink only the visual viewport. Share
    // its bounds with portalled dialogs without resizing the poker table.
    const style = document.documentElement.style
    const sync = () => {
      if (viewport.scale !== 1) return
      style.setProperty('--club-height', `${viewport.height}px`)
      style.setProperty('--club-top', `${viewport.offsetTop}px`)
      const field = document.activeElement
      if (field?.matches('input:not([type]), input[type="text"], textarea')) {
        field.scrollIntoView({ block: 'nearest' })
      }
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      style.removeProperty('--club-height')
      style.removeProperty('--club-top')
    }
  }, [])
  if (state === 'loading') return <Splash />
  const active =
    path === '/game/free' ? '/game' : path === '/settings' || path === '/stats' ? '/game/me' : path
  return (
    <div className="club-shell">
      <InstallBanner />
      <main
        onScroll={({ currentTarget }) => {
          currentTarget.toggleAttribute('data-scrolled', currentTarget.scrollTop > 0)
        }}
      >
        {path === '/game' ? (
          <header className="club-brand">
            <h1>
              <BrandLogo size="100%" />
            </h1>
            <p>{brand.slogan}</p>
          </header>
        ) : (
          <header>
            {back ? (
              <a href={back} aria-label="返回">
                <ChevronLeft />
              </a>
            ) : (
              <BrandLogo variant="mark" size={33} decorative />
            )}
            <h1>{title}</h1>
            <small>{brand.english}</small>
          </header>
        )}
        {state === 'blocked' ? <IdentityRecovery /> : children}
      </main>
      <nav aria-label="主导航">
        {links.map(({ name, url, icon: Icon }) => (
          <a key={url} aria-current={active === url ? 'page' : undefined} href={url}>
            <Icon size={21} strokeWidth={1.6} />
            {name}
          </a>
        ))}
      </nav>
    </div>
  )
}

export function useModels(refresh = 0) {
  const [models, set] = useState<import('@/config/freeTable').PublicModel[] | null>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh explicitly rechecks provider availability even at the same URL.
  useEffect(() => {
    let active = true
    const control = new AbortController()
    const timeout = setTimeout(() => control.abort(), 4000)
    fetch('/api/models', { signal: control.signal, cache: 'no-store' })
      .then(async (r) => (r.ok ? (await r.json()).models : []))
      .then((list) => {
        if (active) set(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) set([])
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      clearTimeout(timeout)
      control.abort()
    }
  }, [refresh])
  return models
}

export function StorageWarning({ state }: { state: string }) {
  return (
    <p role="alert">
      {state === 'blocked'
        ? '无法读取本机存储，请允许浏览器存储后刷新。'
        : '牌桌存档无法识别，已保留原数据。可在「我的」中备份后再清除。'}
    </p>
  )
}

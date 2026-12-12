'use client'

// Where the password-reset email lands. Supabase puts a recovery token in the
// URL fragment and the client swaps it for a session automatically
// (detectSessionInUrl), so by the time this renders the user is briefly signed
// in and allowed to set a new password.
//
// Static export means this is a plain client page with no server involved. If
// someone opens it without a valid link there is no session, and it says so
// rather than pretending to work.

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabase } from '@/lib/sync/client'
import { useSync } from '@/store/sync'

export default function ResetPasswordPage() {
  const router = useRouter()
  const [ready, setReady] = useState<'checking' | 'ok' | 'no-session'>('checking')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const { busy, error, updatePassword } = useSync()

  useEffect(() => {
    let unsubscribe: (() => void) | undefined
    let cancelled = false

    void getSupabase().then((sb) => {
      if (cancelled) return
      if (!sb) {
        setReady('no-session')
        return
      }
      // The fragment is consumed asynchronously, so wait for the auth event
      // rather than reading the session immediately.
      const { data } = sb.auth.onAuthStateChange((_event, session) => {
        setReady(session ? 'ok' : 'no-session')
      })
      unsubscribe = () => data.subscription.unsubscribe()

      void sb.auth.getSession().then(({ data: s }) => {
        if (cancelled) return
        if (s.session) setReady('ok')
        else setTimeout(() => setReady((r) => (r === 'checking' ? 'no-session' : r)), 2_000)
      })
    })

    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [])

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-xl font-semibold">设置新密码</h1>

      {ready === 'checking' && <p className="text-sm text-muted-foreground">请稍候…</p>}

      {ready === 'no-session' && (
        <p className="text-sm leading-relaxed text-muted-foreground">
          链接已过期或已使用。请在设置的账号选项中重新申请。本机进度不会丢失。
        </p>
      )}

      {ready === 'ok' && !done && (
        <>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="新密码"
            autoComplete="new-password"
            aria-label="新密码"
            className="w-full rounded-xl bg-foreground/[0.04] px-3 py-2.5 text-sm outline-none ring-primary/40 focus:ring-2"
          />
          <button
            onClick={async () => setDone(await updatePassword(password))}
            disabled={busy || password.length < 8}
            className="rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
          >
            保存
          </button>
          <p className="text-xs text-muted-foreground">至少 8 个字符。</p>
          {error && <p className="text-xs text-suit-red">{error}</p>}
        </>
      )}

      {done && (
        <>
          <p className="text-sm text-muted-foreground">密码已更新，你已登录。</p>
          <button
            onClick={() => router.push('/game')}
            className="rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            返回大厅
          </button>
        </>
      )}
    </main>
  )
}

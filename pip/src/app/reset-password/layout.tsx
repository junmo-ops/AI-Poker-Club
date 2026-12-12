import type { Metadata } from 'next'

// Where the password-reset email lands. A step in a flow, reachable only with a
// token, and it was indexable under the home page's title.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: '重置密码 · Pip',
  description: '设置 Pip 账号的新密码。',
}

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}

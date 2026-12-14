import { FREE_ID } from '@/config/freeTable'
import { PlayClient } from './PlayClient'

// Every venue is known config, so all play routes prerender for the static
// export (Cloudflare Pages serves them as plain HTML). The client component
// owns the actual sit-down logic; this server shell only enumerates the paths.
export const dynamicParams = false

export function generateStaticParams() {
  return [{ venue: FREE_ID }]
}

export default function PlayPage() {
  return <PlayClient />
}

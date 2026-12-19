import { FREE_ID } from '@/config/freeTable'
import { PlayClient } from './PlayClient'

export const dynamicParams = false

export function generateStaticParams() {
  return [{ venue: FREE_ID }]
}

export default function PlayPage() {
  return <PlayClient />
}

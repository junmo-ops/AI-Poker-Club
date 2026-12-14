import { Shell } from '@/components/club/Shell'
import { Results } from '@/components/club/Results'
export default function Stats() {
  return (
    <Shell title="自由桌战绩" back="/game/me">
      <section className="panel">
        <Results full />
      </section>
    </Shell>
  )
}

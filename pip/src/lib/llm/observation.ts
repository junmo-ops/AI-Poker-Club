import type { Action, Street } from '../poker/engine'

// Display-only. Never attach to the public action list or shareable HandRecord.
export type Observation = {
  index: number
  playerId: string
  name: string
  street: Street
  type: Action['type']
  amount?: number
  allIn: boolean
  source: 'classic' | 'fallback' | 'llm'
  ms: number
  model?: string
  backup?: boolean
  summary?: string
}
export function shortSummary(value: unknown) {
  if (typeof value !== 'string') return
  const s = value.trim()
  if (
    s.length < 3 ||
    s.length > 64 ||
    !/[\u4e00-\u9fff]/u.test(s) ||
    /[\p{C}<>[\]{}]|提示词|系统指令|推理过程|https?:/u.test(s)
  )
    return
  return s
}

export const MAX_DECISION_MS = 30_000

export interface Env {
  ACCESS_ISSUER?: string
  ACCESS_AUD?: string
  MODEL_PER_MINUTE?: string
  MODEL_PER_DAY?: string
  MODEL_BUDGET?: {
    prepare(sql: string): { bind(...values: number[]): { first(): Promise<unknown> } }
  }
  [binding: `LLM_PROFILE_${string}`]: string | undefined
  LLM_TIMEOUT_MS?: string
  LLM_API_ENDPOINT?: string
  LLM_MODEL?: string
  LLM_API_KEY?: string
  LLM_FORMAT?: string
  LLM_LABEL?: string
  LLM_ORIGIN?: string
}
// Only server-defined bindings may supply credentials, endpoints and model IDs.
// Never inherit DEFAULT credentials for partially configured named profiles.
export function resolveProfile(name: string, env: Env): Env | null {
  if (name === 'DEFAULT') return env
  if (!/^[A-Z][A-Z0-9_]{0,31}$/.test(name)) return null
  const read = (field: string) => env[`LLM_PROFILE_${name}_${field}`]
  return {
    LLM_API_ENDPOINT: read('API_ENDPOINT'),
    LLM_LABEL: read('LABEL'),
    LLM_MODEL: read('MODEL'),
    LLM_API_KEY: read('API_KEY'),
    LLM_FORMAT: read('FORMAT'),
    LLM_TIMEOUT_MS: read('TIMEOUT_MS'),
  }
}

export function configured(p: Env) {
  const url = p.LLM_API_ENDPOINT
  const timeout = Number(p.LLM_TIMEOUT_MS ?? MAX_DECISION_MS)
  return !!(
    p.LLM_MODEL?.trim() &&
    p.LLM_API_KEY?.trim() &&
    url &&
    URL.canParse(url) &&
    new URL(url).protocol === 'https:' &&
    ['json_schema', 'json_object'].includes(p.LLM_FORMAT ?? 'json_schema') &&
    Number.isInteger(timeout) &&
    timeout >= 100 &&
    timeout <= MAX_DECISION_MS
  )
}

// Only the local Pages process (including the existing same-subnet relay).
export function localDevelopment(request: Request, env: Env) {
  const origin = new URL(request.url).origin
  return (
    !env.ACCESS_AUD &&
    !env.ACCESS_ISSUER &&
    /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin) &&
    (!env.LLM_ORIGIN || env.LLM_ORIGIN === origin)
  )
}

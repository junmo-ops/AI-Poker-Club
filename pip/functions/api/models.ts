import { type Env, configured, resolveProfile } from '../../src/lib/llm/serverProfiles'

// Public labels are explicit. Never echo provider model IDs, URLs, or credential fields.
export function onRequestGet({ env }: { env: Env }) {
  const ids = new Set(['DEFAULT'])
  for (const key of Object.keys(env).sort()) {
    const match = /^LLM_PROFILE_([A-Z][A-Z0-9_]{0,31})_MODEL$/.exec(key)
    if (match) ids.add(match[1])
  }
  const models = []
  for (const id of ids) {
    const p = resolveProfile(id, env)
    if (!p || !configured(p)) continue
    const deepseek =
      new URL(p.LLM_API_ENDPOINT!).hostname === 'api.deepseek.com' ||
      /^deepseek/i.test(p.LLM_MODEL!)
    const name = p.LLM_LABEL?.trim().slice(0, 32) || (deepseek ? 'DeepSeek' : `模型 ${id}`)
    const model = { id, name }
    if (deepseek) models.unshift(model)
    else models.push(model)
  }
  return Response.json({ models }, { headers: { 'Cache-Control': 'no-store' } })
}

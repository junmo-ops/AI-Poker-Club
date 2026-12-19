import { shortSummary } from '../../src/lib/llm/observation'
import {
  type Summary,
  validSummary,
  summaryPrompt,
  summarySchema,
  accepted,
  type ReadHint,
  validHints,
  describeHint,
} from '../../src/lib/llm/impression'
import { type Chat, validChat, chatPrompt, cleanLine } from '../../src/lib/llm/chat'
import { takeQuota } from '../../src/lib/llm/quota'
import { type Persona, rolePrompt, validPersona } from '../../src/lib/llm/persona'
import type { Assist } from '../../src/lib/llm/analysis'
import type { DecisionView } from '../../src/lib/llm/bridge'

import {
  type Env,
  resolveProfile,
  MAX_DECISION_MS,
  configured,
  localDevelopment,
} from '../../src/lib/llm/serverProfiles'
const prompt =
  '你在玩无限注德州扑克，目标是提高虚拟筹码期望。根据自己的底牌与公开信息，从 options 选择一项。To 表示本街投入总额。'
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const fail = (error: string, status = 502) => json({ error }, status)
const exact = (value: unknown, fields: string) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).sort().join(' ') === fields
const chips = (n: number) => Number.isSafeInteger(n) && n >= 0
const street = (s: string) => ['preflop', 'flop', 'turn', 'river'].includes(s)

// Accept only typed public fields. No player names, arbitrary text, deck, or opponent cards.
function valid(v: DecisionView) {
  if (!exact(v, 'actor bigBlind board button callCost history hole options players pot street'))
    return false
  const { players, options, hole, board, history } = v
  if (!Array.isArray(players) || players.length < 2 || players.length > 10) return false
  const seat = (n: number) => chips(n) && n < players.length
  return (
    seat(v.actor) &&
    seat(v.button) &&
    street(v.street) &&
    [v.bigBlind, v.pot, v.callCost].every(chips) &&
    Array.isArray(hole) &&
    hole.length === 2 &&
    Array.isArray(board) &&
    board.length <= 5 &&
    [...hole, ...board].every(
      (c) =>
        exact(c, 'rank suit') &&
        typeof c.rank === 'string' &&
        /^[2-9TJQKA]$/.test(c.rank) &&
        typeof c.suit === 'string' &&
        /^[cdhs]$/.test(c.suit),
    ) &&
    players.every(
      (p) =>
        exact(p, 'committedThisStreet stack status') &&
        chips(p.stack) &&
        chips(p.committedThisStreet) &&
        ['active', 'folded', 'allin', 'out'].includes(p.status),
    ) &&
    Array.isArray(history) &&
    history.length <= 16 &&
    history.every(
      (a) =>
        exact(a, 'seat street to type') &&
        seat(a.seat) &&
        street(a.street) &&
        chips(a.to) &&
        ['check', 'fold', 'call', 'raise', 'bet'].includes(a.type),
    ) &&
    Array.isArray(options) &&
    options.length > 0 &&
    options.length <= 6 &&
    options.every(
      (o) => typeof o === 'string' && /^(fold|call|check|(raise|bet)To[1-9]\d{0,14})$/.test(o),
    )
  )
}

async function infer(
  v: DecisionView | Chat | Summary,
  env: Env,
  signal: AbortSignal,
  persona?: Persona,
  assist?: Assist,
  hints?: ReadHint[],
  observe = false,
) {
  const {
    LLM_MODEL: model,
    LLM_API_KEY: key,
    LLM_API_ENDPOINT: url,
    LLM_FORMAT: format = 'json_schema',
  } = env
  if (!configured(env) || !key || !model || !url) return fail('unconfigured', 503)
  const options = 'options' in v ? v.options : []
  const summary = 'kind' in v && v.kind === 'impression'
  const chat = 'kind' in v && v.kind === 'chat'
  const { system, data } = summary
    ? summaryPrompt(v)
    : chat
      ? chatPrompt(v)
      : {
          system:
            (persona?.social
              ? '无限注德州扑克，虚拟筹码。按角色自身经验与动机玩。只根据自己的底牌与公开信息从 options 选一项。To 表示本街投入总额。'
              : prompt) +
            (hints
              ? '同桌记录按座位编号。以本手和客观次数为先，感受仅为猜测，避免按旧印象机械行动。'
              : '') +
            (persona ? rolePrompt(persona, !!assist) : '') +
            (observe
              ? '只返回 JSON 对象 {"choice":"选项","summary":"一句简体中文"}。先独立选定行动。为真人写一句不超过四十字的简短说明，用角色的口吻概括影响此次选择的主要因素，符合其经验、牌风和来意。无需逐步推理，不猜他人底牌，无法说明可留空。'
              : '只返回 JSON 对象 {"choice":"选项"}。'),
          data:
            assist?.share == null ? v : { ...v, 假设无人再弃牌的预计底池份额百分比: assist.share },
        }
  const schema = summary
    ? summarySchema
    : {
        type: 'object',
        required: observe ? ['choice', 'summary'] : [chat ? 'say' : 'choice'],
        additionalProperties: false,
        properties: chat
          ? { say: { type: 'string' } }
          : {
              choice: { type: 'string', enum: options },
              ...(observe ? { summary: { type: 'string' } } : {}),
            },
      }
  const response = await fetch(url, {
    method: 'POST',
    // Workers supports manual redirects. Reject 3xx below without forwarding the key.
    redirect: 'manual',
    signal,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      // DeepSeek defaults to extended thinking, which can exceed the turn deadline.
      ...(new URL(url).origin === 'https://api.deepseek.com' && model === 'deepseek-flash'
        ? { thinking: { type: 'disabled' } }
        : {}),
      ...(url === 'https://api.openai.com/v1/chat/completions' &&
      (model === 'gpt-6.2-sol' || model === 'gpt-6.3-astra')
        ? { reasoning_effort: 'low', store: false }
        : {}),
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: JSON.stringify(hints ? { ...data, 同桌记录: hints.map(describeHint) } : data),
        },
      ],
      response_format:
        format === 'json_object'
          ? { type: format }
          : { type: format, json_schema: { name: 'move', strict: true, schema } },
    }),
  })
  if (!response.ok) return fail(`http_${response.status}`)
  const provider = await response.json()
  const content = provider?.choices?.[0]?.message?.content
  if (provider?.error || typeof content !== 'string') return fail('provider_error')
  const reply = JSON.parse(content)
  if (summary) return accepted(v, reply) ? json(reply) : fail('invalid_summary')
  if (chat) return json({ say: exact(reply, 'say') ? (cleanLine(reply.say) ?? '') : '' })
  if (
    (!exact(reply, 'choice') &&
      !exact(reply, 'choice say') &&
      !(observe && (exact(reply, 'choice summary') || exact(reply, 'choice say summary')))) ||
    !options.includes(reply.choice)
  )
    return fail('illegal_choice')
  const result = json({
    choice: reply.choice,
    ...(observe
      ? {
          summary: shortSummary(reply.summary),
          modelLabel:
            env.LLM_LABEL?.trim().slice(0, 32) ||
            (/^deepseek/i.test(model) ? 'DeepSeek' : undefined),
        }
      : {}),
  })
  // Only numeric billing counters, never the provider payload.
  for (const key of ['prompt', 'completion']) {
    const count = provider.usage?.[`${key}_tokens`]
    if (Number.isSafeInteger(count) && count >= 0)
      result.headers.set(`X-Pip-${key}-Tokens`, String(count))
  }
  return result
}

// Exact browser origin. Public traffic also passes the Access middleware.
let active = 0
export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== (env.LLM_ORIGIN ?? 'http://127.0.0.1:8788')) return fail('origin', 403)
  if (
    request.headers.get('content-type') !== 'application/json' ||
    Number(request.headers.get('content-length')) > 8192
  )
    return fail('invalid_request', 400)
  const text = await request.text()
  if (text.length > 8192) return fail('invalid_request', 400)
  let payload:
    | (DecisionView & { persona?: Persona; assist?: Assist; hints?: ReadHint[]; observe?: true })
    | Chat
    | Summary
  try {
    payload = JSON.parse(text)
  } catch {
    return fail('invalid_request', 400)
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return fail('invalid_request', 400)
  const { persona } = payload
  let assist: Assist | undefined
  let observe = false
  let hints: ReadHint[] | undefined
  let input: DecisionView | Chat | Summary
  if ('kind' in payload) {
    if (payload.kind === 'impression' ? !validSummary(payload) : !validChat(payload))
      return fail('invalid_request', 400)
    input = payload
  } else {
    const { persona: role, assist: estimate, hints: extra, observe: requested, ...v } = payload
    if (requested !== undefined && requested !== true) return fail('invalid_request', 400)
    observe = requested === true
    if (estimate !== undefined) {
      if (
        !exact(estimate, 'share') ||
        (estimate.share !== null &&
          (v.street === 'preflop' ||
            !Number.isInteger(estimate.share) ||
            estimate.share < 0 ||
            estimate.share > 100))
      )
        return fail('invalid_request', 400)
      assist = estimate
    }
    if ((role !== undefined && !validPersona(role)) || !valid(v))
      return fail('invalid_request', 400)
    if (extra !== undefined) {
      if (
        !assist ||
        !role ||
        !validHints(extra, v.actor, v.players.length) ||
        extra.some(
          (x) => v.players[x.seat].status === 'folded' || v.players[x.seat].status === 'out',
        )
      )
        return fail('invalid_request', 400)
      hints = extra
    }
    input = v
  }
  const profile = resolveProfile(request.headers.get('X-Pip-Profile') ?? 'DEFAULT', env)
  if (!profile) return fail('invalid_request', 400)
  if (!configured(profile)) return fail('unconfigured', 503)
  const limit = Number(profile.LLM_TIMEOUT_MS ?? MAX_DECISION_MS)
  const deadline =
    'kind' in input ? Math.min(limit, input.kind === 'impression' ? 11500 : 5000) : limit
  if (active >= ('kind' in input ? 1 : 2)) return fail('busy', 429)
  const controller = new AbortController()
  const stop = () => controller.abort()
  request.signal.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(stop, deadline)
  active++
  try {
    if (request.signal.aborted) return fail('network')
    if (!localDevelopment(request, env) || env.MODEL_BUDGET) {
      const status = await takeQuota(env)
      if (status !== 'ok') return fail(status, status === 'quota' ? 429 : 503)
      if (controller.signal.aborted) return fail('timeout')
    }
    // Local opt-in only. Forward game data, never credentials or arbitrary headers.
    if (
      localDevelopment(request, env) &&
      env.LLM_PROFILE_B_LOCAL_PROXY === '1' &&
      request.headers.get('X-Pip-Profile') === 'B' &&
      profile.LLM_API_ENDPOINT === 'https://api.openai.com/v1/chat/completions'
    ) {
      const reply = await fetch('http://127.0.0.1:8791/api/decision', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: text,
        signal: controller.signal,
        redirect: 'manual',
      })
      if (controller.signal.aborted) return fail('timeout')
      if (reply.status >= 300 && reply.status < 400) return fail('network')
      return reply
    }
    const result = await infer(input, profile, controller.signal, persona, assist, hints, observe)
    return controller.signal.aborted ? fail('timeout') : result
  } catch (e) {
    return fail(
      controller.signal.aborted ? 'timeout' : e instanceof SyntaxError ? 'invalid_json' : 'network',
    )
  } finally {
    active--
    clearTimeout(timer)
    request.signal.removeEventListener('abort', stop)
  }
}

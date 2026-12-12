import test from 'ava'
import { readFileSync } from 'node:fs'
// @ts-expect-error Node 24 test runner supplies SQLite. Pip targets Node 20 declarations.
import { DatabaseSync } from 'node:sqlite'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { onRequest } from '../functions/_middleware'
import { takeQuota } from '@/lib/llm/quota'
import { pace, afterFold, talkRate, turnTiming } from '@/lib/llm/talkPreference'
import { maySpeak } from '@/lib/llm/persona'
import type { Env } from '@/lib/llm/serverProfiles'

test.serial(
  'only loopback development or a signed Access token on the configured origin passes',
  async (t) => {
    const issuer = 'https://test.cloudflareaccess.com'
    const origin = 'https://club.example'
    const env = { ACCESS_ISSUER: issuer, ACCESS_AUD: 'app', LLM_ORIGIN: origin }
    const status = async (url: string, config: Env, token = '') =>
      (
        await onRequest({
          request: new Request(url, { headers: { 'Cf-Access-Jwt-Assertion': token } }),
          env: config,
          next: async () => new Response(null, { status: 204 }),
        })
      ).status
    t.is(await status('http://127.0.0.1:8788', {}), 204)
    t.is(await status(origin, {}), 403)
    t.is(await status(origin, env), 403)
    t.is(await status(origin, env, 'invalid'), 403)
    const { privateKey, publicKey } = await generateKeyPair('RS256')
    const jwk = await exportJWK(publicKey)
    const original = globalThis.fetch
    globalThis.fetch = async () => Response.json({ keys: [{ ...jwk, kid: 'test' }] })
    try {
      const issue = (aud: string, exp: string) =>
        new SignJWT({ sub: 'user' })
          .setProtectedHeader({ alg: 'RS256', kid: 'test' })
          .setIssuer(issuer)
          .setAudience(aud)
          .setExpirationTime(exp)
          .sign(privateKey)
      const good = await issue('app', '5m')
      t.is(await status(origin, env, good), 204)
      t.is(await status('https://preview.pages.dev', env, good), 403)
      t.is(await status(origin, env, await issue('other', '5m')), 403)
      t.is(await status(origin, env, await issue('app', '-1h')), 403)
    } finally {
      globalThis.fetch = original
    }
  },
)
test('D1 reservation enforces both UTC windows, including rollover and missing storage', async (t) => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../../t05/quota.sql', import.meta.url), 'utf8'))
  let now = 90000
  db.function('unixepoch', () => BigInt(now))
  const env = {
    MODEL_PER_MINUTE: '2',
    MODEL_PER_DAY: '3',
    MODEL_BUDGET: {
      prepare: (sql: string) => ({
        bind: (...values: number[]) => ({
          first: async () => db.prepare(sql).get(...values.map(BigInt)),
        }),
      }),
    },
  }
  t.is(await takeQuota({}), 'unconfigured')
  t.is(await takeQuota({ ...env, MODEL_PER_DAY: '0' }), 'unconfigured')
  t.deepEqual(await Promise.all([takeQuota(env), takeQuota(env), takeQuota(env)]), [
    'ok',
    'ok',
    'quota',
  ])
  now += 60
  t.is(await takeQuota(env), 'ok')
  now += 60
  t.is(await takeQuota(env), 'quota')
  now += 86400
  t.is(await takeQuota(env), 'ok')
  db.close()
  t.is(await takeQuota(env), 'unconfigured')
})
test('pace and folded shortcuts are independent, speech still requires a public moment', (t) => {
  const memory = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k),
      setItem: (k: string, v: string) => memory.set(k, v),
    },
  })
  t.is(turnTiming(false).delay, 1050)
  pace.pick(0)
  t.is(turnTiming(false).delay, 420)
  pace.pick(2)
  t.deepEqual(turnTiming(true), { delay: 160, accelerated: false })
  afterFold.pick(0)
  t.is(turnTiming(true).delay, 1650)
  afterFold.pick(2)
  t.true(turnTiming(true).accelerated)
  t.false(turnTiming(false).accelerated)
  memory.set('pip.afterFold', 'unknown')
  t.is(afterFold.read(), 'fast')
  talkRate.pick(2)
  t.is(talkRate.read(), 'often')
  const spot = { street: 'flop' as const, pot: 240, bigBlind: 20, callCost: 0, history: [] }
  const m = { last: 1, offered: 1, recent: [] }
  t.false(maySpeak(spot, 2, m))
  t.true(maySpeak(spot, 2, m, 1))
  t.false(maySpeak(spot, 4, m, 4))
  t.false(maySpeak({ ...spot, pot: 0 }, 2, m, 1))
  t.false(maySpeak(spot, 2, { ...m, offered: 2 }, 1))
})

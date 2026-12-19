// Load the Pages bundle produced by Wrangler. No external network or credentials.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
const { generateKeyPair, exportJWK, SignJWT } = createRequire(
  new URL('../../package.json', import.meta.url),
)('jose')
const { default: worker } = await import(pathToFileURL(process.argv[2]).href)
const db = new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('../../migrations/quota.sql', import.meta.url), 'utf8'))
const issuer = 'https://test.cloudflareaccess.com'
const origin = 'https://poker.example'
const env = {
  ACCESS_ISSUER: issuer,
  ACCESS_AUD: 'club',
  LLM_ORIGIN: origin,
  LLM_PROFILE_A_API_ENDPOINT: 'https://model.invalid/chat',
  LLM_PROFILE_A_API_KEY: 'private-fixture',
  LLM_PROFILE_A_MODEL: 'model-fixture',
  LLM_PROFILE_A_LABEL: '测试模型',
  MODEL_PER_DAY: '1',
  ASSETS: { fetch: async () => new Response('asset') },
  MODEL_BUDGET: {
    prepare: (sql) => ({
      bind: (...args) => ({ first: async () => db.prepare(sql).get(...args.map(BigInt)) }),
    }),
  },
}
const { privateKey, publicKey } = await generateKeyPair('RS256')
const token = await new SignJWT({ sub: 'club-member' })
  .setProtectedHeader({ alg: 'RS256', kid: 'local' })
  .setIssuer(issuer)
  .setAudience('club')
  .setExpirationTime('5m')
  .sign(privateKey)
let requests = 0
globalThis.fetch = async (input) => {
  const url = String(input)
  if (url === issuer + '/cdn-cgi/access/certs')
    return Response.json({ keys: [{ ...(await exportJWK(publicKey)), kid: 'local' }] })
  assert.equal(url, env.LLM_PROFILE_A_API_ENDPOINT)
  requests++
  return Response.json({ choices: [{ message: { content: '{"choice":"call"}' } }] })
}
const player = { stack: 100, status: 'active', committedThisStreet: 0 }
const body = {
  actor: 0,
  button: 0,
  bigBlind: 10,
  board: [],
  callCost: 10,
  history: [],
  hole: [
    { rank: 'K', suit: 'c' },
    { rank: 'J', suit: 's' },
  ],
  options: ['call', 'fold'],
  players: [player, player],
  pot: 15,
  street: 'preflop',
}
const run = (route, jwt = '', host = origin, from = origin) =>
  worker.fetch(
    new Request(host + route, {
      headers: {
        'Cf-Access-Jwt-Assertion': jwt,
        'X-Pip-Profile': 'A',
        origin: from,
        'Content-Type': 'application/json',
      },
      ...(route === '/api/decision' ? { method: 'POST', body: JSON.stringify(body) } : {}),
    }),
    env,
    { waitUntil() {} },
  )
for (const path of ['/game', '/sw.js', '/api/models', '/api/decision']) {
  assert.equal((await run(path)).status, 403)
  assert.equal((await run(path, token, 'https://preview.pages.dev')).status, 403)
}
assert.equal((await run('/game', token)).status, 200)
assert.deepEqual(await (await run('/api/models', token)).json(), {
  models: [{ id: 'A', name: '测试模型' }],
})
assert.equal((await run('/api/decision', token, origin, 'https://other.example')).status, 403)
assert.equal(requests, 0)
assert.deepEqual(await (await run('/api/decision', token)).json(), { choice: 'call' })
const limited = await run('/api/decision', token)
assert.equal(limited.status, 429)
assert.deepEqual(await limited.json(), { error: 'quota' })
delete env.MODEL_BUDGET
assert.equal((await run('/api/decision', token)).status, 503)
assert.equal(requests, 1)
db.close()
console.log(
  'PASS compiled Pages middleware, authenticated catalog, cross-origin rejection, 1 allowed fixture, 429 quota, 503 no D1',
)

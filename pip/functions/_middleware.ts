import { createRemoteJWKSet, jwtVerify } from 'jose'
import { localDevelopment, type Env } from '../src/lib/llm/serverProfiles'

let keys: ReturnType<typeof createRemoteJWKSet> | undefined
let cachedIssuer = ''

// A custom-domain Access policy protects the app. Fail closed on preview and
// pages.dev aliases too, even if a deployment has no Access bindings.
export async function onRequest({
  request,
  env,
  next,
}: {
  request: Request
  env: Env
  next: () => Promise<Response>
}) {
  if (localDevelopment(request, env)) return next()
  const deny = () =>
    new Response('请通过已授权的域名登录 AI 扑克俱乐部。', {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    })
  const issuer = env.ACCESS_ISSUER
  const audience = env.ACCESS_AUD
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  const url = new URL(request.url)
  if (
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !audience ||
    !token ||
    url.protocol !== 'https:' ||
    url.origin !== env.LLM_ORIGIN
  )
    return deny()
  try {
    if (!keys || cachedIssuer !== issuer) {
      keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer))
      cachedIssuer = issuer
    }
    await jwtVerify(token, keys, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub'],
    })
  } catch {
    return deny()
  }
  return next()
}

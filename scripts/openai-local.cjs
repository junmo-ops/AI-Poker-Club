// Local Pages doesn't use macOS HTTPS proxy settings. Run the same validated
// handler under Node with --use-env-proxy, exclusively for the OpenAI seat.
const http = require('node:http')
const { onRequestPost } = require('../functions/api/decision.ts')
const env = { ...process.env, LLM_PROFILE_B_LOCAL_PROXY: '0' }
const origin = 'http://127.0.0.1:8788'
if (
  env.LLM_ORIGIN !== origin ||
  env.ACCESS_ISSUER ||
  env.ACCESS_AUD ||
  env.LLM_PROFILE_B_API_ENDPOINT !== 'https://api.openai.com/v1/chat/completions'
)
  throw Error('仅限本机开发环境的 OpenAI B 档')

http
  .createServer(async (req, res) => {
    if (
      req.method !== 'POST' ||
      req.url !== '/api/decision' ||
      req.headers.host !== '127.0.0.1:8791' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.writeHead(403).end()
      return
    }
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    try {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 8192) return res.writeHead(413).end()
        chunks.push(chunk)
      }
      const request = new Request(`${origin}/api/decision`, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json', 'x-pip-profile': 'B' },
        body: Buffer.concat(chunks),
        signal: controller.signal,
      })
      const reply = await onRequestPost({ request, env })
      res.writeHead(reply.status, Object.fromEntries(reply.headers))
      res.end(await reply.text())
    } catch {
      if (!res.headersSent) res.writeHead(502)
      res.end()
    }
  })
  .listen(8791, '127.0.0.1')

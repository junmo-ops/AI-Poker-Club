// Local-only simulation. Serve the static export twice with distinct worker IDs.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const root = path.resolve(__dirname, '../pip/out')
let version = '1111111111111111'
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const send = (type, body) => {
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    res.end(body)
  }
  if (url.pathname === '/api/models') return send('application/json', '{"models":[]}')
  let file = path.resolve(root, '.' + decodeURIComponent(url.pathname))
  if (!file.startsWith(root + '/')) {
    res.writeHead(404)
    return res.end()
  }
  if (fs.existsSync(file + '.html')) file += '.html'
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404)
    return res.end()
  }
  if (url.pathname === '/sw.js')
    return send(
      'text/javascript',
      fs.readFileSync(file, 'utf8').replace(/pip-[a-f0-9]{16}/g, 'pip-' + version),
    )
  send(
    {
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.html': 'text/html; charset=utf-8',
      '.txt': 'text/plain',
      '.webmanifest': 'application/manifest+json',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.woff2': 'font/woff2',
    }[path.extname(file)] || 'application/octet-stream',
    fs.readFileSync(file),
  )
})
async function main() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const origin = 'http://127.0.0.1:' + server.address().port
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const btn = (name) => page.getByRole('button', { name, exact: true }).first()
    const state = () => page.evaluate(() => localStorage.getItem('pip.free.v1'))
    const keys = () => page.evaluate(() => caches.keys())
    page.setDefaultTimeout(20000)
    await page.goto(origin + '/welcome')
    await btn('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const manifest = await page.evaluate(async () =>
      (await fetch(document.querySelector('link[rel=manifest]').href)).json(),
    )
    assert.equal(manifest.start_url, '/game')
    assert.equal(manifest.display, 'standalone')
    assert.equal(
      await page.evaluate(async () => {
        const img = new Image()
        img.src = document.querySelector('link[rel=apple-touch-icon]').href
        await img.decode()
        return img.naturalWidth
      }),
      180,
    )
    await page.evaluate(async () => {
      await caches.open('other-app')
      localStorage.setItem('pip.pace', 'quick')
    })
    await page.goto(origin + '/game/free')
    await btn('2 人').click()
    await btn(/开始游戏/).click()
    const hero = btn(/^(跟注|过牌)/)
    await hero.waitFor()
    await page.waitForTimeout(900)
    const first = await state()
    assert.ok(JSON.parse(first).snapshot.live)
    console.log('installed', await keys())
    await page.reload()
    await hero.waitFor()
    assert.ok(first === (await state()))
    version = '2222222222222222'
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update()
    })
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting)
    assert.ok(first === (await state()))
    console.log('waiting', await keys())
    const loaded = page.waitForEvent('load')
    await page.evaluate(async () => {
      ;(await navigator.serviceWorker.ready).waiting.postMessage({ type: 'SKIP_WAITING' })
    })
    await loaded
    await hero.waitFor()
    assert.ok(first === (await state()))
    assert.deepEqual((await keys()).sort(), ['other-app', 'pip-' + version])
    assert.equal(await page.evaluate(() => localStorage.getItem('pip.pace')), 'quick')
    await page.waitForTimeout(1200)
    const urls = await page.evaluate(
      async (name) => (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname),
      'pip-' + version,
    )
    assert.ok(!urls.some((url) => url.startsWith('/api/')))
    console.log('activated', urls.length, 'cached resources')
    await page.context().setOffline(true)
    await page.reload()
    await hero.waitFor()
    assert.ok(first === (await state()))
    await page.context().setOffline(false)
    await page.goto(origin + '/game')
    await page.getByRole('link', { name: '继续游戏', exact: true }).waitFor()
    await page.context().setOffline(true)
    await page.reload()
    await page.getByRole('link', { name: '继续游戏', exact: true }).waitFor()
    assert.ok(first === (await state()))
    console.log(
      'PASS offline /play/free and /game, identical save after activation, unrelated cache retained',
    )
  } finally {
    await browser.close()
  }
}
main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => server.close())

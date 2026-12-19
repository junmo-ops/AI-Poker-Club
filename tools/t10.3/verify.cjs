const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t10.3')
// Use an isolated browser and the actual exported site, with local AI only.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { cast } = require('../../src/config/portraits.json')
const ids = ['frank', 'marge', 'doris', 'ted', 'astrid', 'benny']
const file = (name) => path.join(process.env.PIP_OUTPUT || path.join(stageDir, 'screens'), name + '.png')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const origin = 'http://localhost:8788'
    let missing = false
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url())
      if (url.origin !== origin) return r.abort()
      if (url.pathname === '/api/models') return r.fulfill({ json: { models: [] } })
      if (missing && url.pathname === '/portraits/frank.webp') return r.abort()
      const base = path.resolve(__dirname, '../../out')
      const asset = path.join(base, url.pathname)
      if (!asset.startsWith(base + '/')) return r.abort()
      if (fs.existsSync(asset + '.html')) return r.fulfill({ path: asset + '.html' })
      if (fs.existsSync(asset) && fs.statSync(asset).isFile()) return r.fulfill({ path: asset })
      return r.abort()
    })
    const wait = (ms) => page.waitForTimeout(ms)
    const ready = async () => {
      await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
      await wait(480)
    }
    const roster = () => page.locator('.list img[src^="/portraits/"]')
    await page.goto(origin + '/game/players')
    await roster().first().waitFor()
    await ready()
    assert.equal(await roster().count(), cast.length)
    await page.screenshot({ path: file('players'), scale: 'css' })
    for (const id of ids) {
      await page.locator('.list img[src="/portraits/' + id + '.webp"]').click()
      await page.locator('[role=dialog] img[src="/portraits/' + id + '.webp"]').waitFor()
      await ready()
      await page.screenshot({ path: file(id), scale: 'css' })
      await page.keyboard.press('Escape')
      await page.locator('[role=dialog]').waitFor({ state: 'hidden' })
    }
    for (const [index, order] of [ids.slice(0, 5), ids.slice(1)].entries()) {
      await page.evaluate((order) => {
        const spec = {
          seats: 6,
          depth: 100,
          bb: 20,
          mode: 'classic',
          atmosphere: 'legacy',
          profiles: Array(5).fill(null),
          lineup: order.map((id) => ({ id, form: 'usual' })),
        }
        localStorage.setItem('pip.free.v1', JSON.stringify({ spec, pending: true }))
      }, order)
      await page.goto(origin + '/play/free')
      const seats = page.locator('.club-seat img[src^="/portraits/"]')
      await seats.first().waitFor()
      await ready()
      const seated = () =>
        seats.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('src')).sort())
      const expected = order.map((id) => '/portraits/' + id + '.webp').sort()
      assert.deepEqual(await seated(), expected)
      await page.screenshot({ path: file('table-' + (index + 1)), scale: 'css' })
      await page.reload()
      await seats.first().waitFor()
      assert.deepEqual(await seated(), expected)
    }
    missing = true
    await page.goto(origin + '/game/players')
    await page.locator('.list img').first().waitFor()
    await ready()
    assert.equal(await roster().count(), cast.length - 1)
    assert.equal(await page.locator('.list img[src^="data:"]').count(), 1)
    assert.deepEqual(errors, [])
    console.log(
      'Verified six profiles, cast list avatars, two lineups, reload and missing-image fallback',
    )
  } finally {
    await browser.close()
  }
})()

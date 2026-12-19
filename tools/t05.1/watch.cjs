const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.1')
// Deterministic mobile UI regression. All model calls are intercepted.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 640 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(25000)
    const btn = (name) => page.getByRole('button', { name, exact: true }).first()
    const errors = [],
      rows = []
    let calls = 0,
      release,
      waiting
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.text().startsWith('[pip-ai] ')) rows.push(JSON.parse(m.text().slice(9)))
    })
    await page.route('**/api/models', (r) =>
      r.fulfill({ json: { models: [{ id: 'A', name: '测试' }] } }),
    )
    await page.route('**/api/decision', async (r) => {
      const v = r.request().postDataJSON()
      if (v.kind === 'chat') {
        if (!waiting)
          waiting = new Promise((resolve) => {
            release = resolve
          })
        await waiting
        return r.fulfill({ json: { say: '旧桌测试内容' } }).catch(() => {})
      }
      calls++
      const choice =
        (v.street === 'preflop' &&
          !v.history.some((x) => x.type === 'raise') &&
          v.options.find((x) => x.startsWith('raiseTo'))) ||
        (v.options.includes('check') ? 'check' : 'call')
      await r.fulfill({ json: { choice } }).catch(() => {})
    })
    await page.goto(origin + '/welcome')
    await btn('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/game/free')
    await btn(/开始游戏/).click()
    await btn('弃牌').click()
    await btn('快进本手').waitFor()
    await page.waitForTimeout(650)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
    await page.screenshot({ path: stageDir + '/watch-320.png' })
    await btn('快进本手').click()
    await btn('恢复原速').click()
    await btn('快进本手').click()
    await btn(/下一手/).waitFor()
    assert.equal(calls, 20)
    assert.equal(rows.length, 20)
    assert.ok(rows.every((r) => r.source === 'llm' && !r.accelerated))
    await btn(/下一手/).click()
    release()
    await btn('弃牌').click()
    await btn('快进本手').waitFor()
    assert.ok(!(await page.getByText(/旧桌测试内容/).isVisible()))
    assert.deepEqual(errors, [])
    console.log('PASS 320x640, watch > fast > watch > fast, 20 actions, next hand back to watch')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

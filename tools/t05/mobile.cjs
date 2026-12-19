const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05')
// Isolated browser contexts. Scripted replies for timing/failure injection only.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
async function run(browser, width, height, mode) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(18000)
  const btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const link = (name) => page.getByRole('link', { name, exact: true }).first()
  const state = () => page.evaluate(() => localStorage.getItem('pip.free.v1'))
  const errors = [],
    rows = [],
    calls = []
  const same = async (before) => {
    const now = await state()
    if (now !== before) {
      const a = JSON.parse(before).snapshot,
        b = JSON.parse(now).snapshot
      console.log(
        'changed',
        b.seats.map((x) => x.lastMove),
        Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])),
        calls,
        rows.map((r) => [r.source, r.reason]),
      )
      throw Error('save changed')
    }
  }
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().startsWith('[pip-ai] ')) rows.push(JSON.parse(m.text().slice(9)))
  })
  async function shot(name) {
    await page.waitForTimeout(1050)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    if (width === 390 || name === 'table')
      await page.screenshot({ path: stageDir + '/' + name + '-' + width + '.png' })
  }
  const wait = async (fn) => {
    for (let i = 0; i < 300; i++) {
      if (fn()) return
      await page.waitForTimeout(70)
    }
    throw Error('timed out, requests=' + calls.length + ' moves=' + rows.length)
  }
  await page.route('**/api/models', (r) =>
    r.fulfill({ json: { models: [{ id: 'A', name: '测试对手' }] } }),
  )
  let hold = width === 390
  const held = []
  await page.route('**/api/decision', async (r) => {
    const v = r.request().postDataJSON()
    calls.push(v.actor)
    if (hold) await new Promise((resolve) => held.push(resolve))
    const choice =
      (v.street === 'preflop' &&
        !v.history.some((a) => a.type === 'raise') &&
        v.options.find((a) => a.startsWith('raiseTo'))) ||
      (v.options.includes('check') ? 'check' : 'call')
    await r.fulfill({ json: { choice } }).catch(() => {})
  })
  await page.goto(origin + '/welcome')
  await btn('下一步').click()
  await page.waitForURL('**/welcome?step=ready')
  await page.goto(origin + '/settings')
  for (const label of ['快速', '频繁', mode]) await btn(label).click()
  await page.reload()
  for (const label of ['快速', '频繁', mode]) {
    await btn(label).waitFor()
    assert.equal(await btn(label).getAttribute('aria-pressed'), 'true')
  }
  await btn('快速').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot('settings')
  await page.goto(origin + '/game')
  await link('创建牌桌').waitFor()
  await shot('lobby')
  await link('创建牌桌').click()
  await btn(/开始游戏/).click()
  await btn('暂停').waitFor()
  if (hold) {
    await wait(() => held.length === 1)
    const before = await state()
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
      document.dispatchEvent(new Event('freeze'))
    })
    held.shift()()
    await page.waitForTimeout(900)
    await same(before)
    await page.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('resume'))
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('pageshow'))
    })
    await wait(() => held.length === 1)
    await page.waitForTimeout(750)
    assert.equal(calls.length, 2)
    await page.reload({ waitUntil: 'commit' })
    await wait(() => held.length === 2)
    await same(before)
    await btn('暂停').click()
    await btn('保存离桌').click()
    await link('继续游戏').waitFor()
    held.splice(0).forEach((resolve) => resolve())
    await shot('resume')
    await same(before)
    hold = false
    await link('继续游戏').click()
    await wait(() => rows.some((x) => x.source === 'llm'))
    assert.equal(new Set(calls.slice(0, 4)).size, 1)
    assert.equal(
      rows.filter((x) => x.source === 'llm' && x.seat === rows.find((r) => r.source === 'llm').seat)
        .length,
      1,
    )
  }
  await btn('弃牌').waitFor()
  await shot('table')
  const n = calls.length
  await btn('弃牌').click()
  if (mode === '传统 AI') {
    await page
      .getByText(/传统 AI 加速结算/)
      .first()
      .waitFor()
    await btn(/下一手/).waitFor()
    await shot('classic')
    assert.equal(calls.length, n)
    assert.ok(rows.some((r) => r.accelerated && r.source === 'classic'))
  } else {
    await wait(() => calls.length > n)
    if (width === 320) {
      await page.unroute('**/api/decision')
      await page.context().setOffline(true)
      await wait(() => rows.some((x) => x.source === 'fallback' && x.reason === 'network'))
      await page.route('**/api/decision', (r) =>
        r.fulfill({
          json: { choice: r.request().postDataJSON().options.includes('check') ? 'check' : 'call' },
        }),
      )
      await page.context().setOffline(false)
      await wait(() => rows.at(-1)?.source === 'llm')
    }
    await btn(/下一手/).waitFor()
    assert.ok(!rows.some((r) => r.accelerated))
  }
  const settled = JSON.parse(await state()).snapshot
  assert.equal(settled.handIndex, 1)
  assert.ok(!settled.live)
  assert.equal(settled.seats.find((s) => s.isHuman).stack, 1980)
  // A scripted check-down has no eliminated seats or automatic rebuys.
  if (width === 430) {
    assert.equal(
      settled.seats.reduce((sum, s) => sum + s.stack, 0),
      12000,
    )
    assert.equal(rows.length, 20)
    assert.ok(rows.every((r) => r.source === 'llm'))
  }
  const saved = await state()
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await page.waitForTimeout(400)
  await same(saved)
  assert.deepEqual(errors, [])
  console.log(
    width,
    mode,
    'PASS',
    rows.length,
    'events',
    rows.filter((x) => x.source === 'fallback').length,
    'fallback',
  )
  await page.close()
}
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    for (const args of [
      [390, 844, '传统 AI'],
      [320, 640, '观战'],
      [430, 932, '快放'],
    ])
      await run(b, ...args)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

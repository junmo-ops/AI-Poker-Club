const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t02')
// Run with Playwright and installed Chrome against the local Pages build.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const fs = require('node:fs')
const output = process.env.PIP_OUTPUT || stageDir
fs.mkdirSync(output, { recursive: true })
const width = Number(process.env.WIDTH || 390)
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 720 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(9000)
    const errors = [],
      rows = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (msg) => {
      if (msg.text().startsWith('[pip-ai] ')) rows.push(JSON.parse(msg.text().slice(9)))
    })
    page.on('request', (req) => {
      if (req.url() !== origin + '/api/decision') return
      const v = req.postDataJSON()
      if ('deck' in v || v.players.some((p) => 'hole' in p || 'name' in p) || v.hole.length !== 2)
        errors.push('unexpected private state')
    })
    async function shot(name) {
      await page.waitForTimeout(1200)
      console.log(name, await page.locator('body').innerText())
      const overflow = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        ...[...document.querySelectorAll('button,h1,h2')]
          .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.innerText),
      ])
      console.log('width', overflow)
      assert.ok(overflow[0] <= width)
      await page.screenshot({
        path: output + '/' + name + (width === 390 ? '' : '-' + width) + '.png',
      })
    }
    await page.goto(origin + '/')
    await shot('home')
    await page.goto(origin + '/welcome')
    await shot('welcome')
    await page.getByRole('button', { name: '下一步', exact: true }).click()
    await page.waitForURL('**/welcome?step=ready')
    for (const [route, label] of [
      ['game', 'lobby'],
      ['settings', 'settings'],
      ['stats', 'stats'],
      ['game/table/garage', 'entry'],
      ['game/ladder', 'ladder'],
      ['game/learn', 'learn'],
      ['game/learn/tour', 'tutorial'],
      ['game/drills', 'drills'],
      ['game/side', 'side'],
      ['game/rail', 'rail'],
    ]) {
      await page.goto(origin + '/' + route)
      await shot(label)
    }
    if (process.env.SKIP_GAME) {
      assert.deepEqual(errors, [])
      return
    }
    await page.goto(origin + '/play/garage')
    let hand = 0,
      captured = false
    const end = Date.now() + 95000
    while (Date.now() < end && hand < 2) {
      await page.waitForTimeout(450)
      const next = page.getByRole('button', { name: /^下一手/ }).first()
      if ((await next.isVisible()) && (await next.isEnabled())) {
        hand++
        await shot('settlement')
        const history = page.getByRole('button', { name: '上一手', exact: true }).first()
        if (await history.isVisible()) {
          await history.click()
          await shot('history')
          await page.keyboard.press('Escape')
          await page.waitForTimeout(450)
        }
        if (hand === 2) break
        await next.click()
        await page.waitForTimeout(700)
        continue
      }
      const move = page.getByRole('button', { name: /^(过牌|跟注)/ }).first()
      if ((await move.isVisible()) && (await move.isEnabled())) {
        if (!captured) {
          const raise = page.getByRole('button', { name: /^(加注|下注)$/ }).first()
          if (await raise.isVisible()) {
            await raise.click()
            await shot('sizing')
            await page.keyboard.press('Escape')
            await page.waitForTimeout(450)
          }
        }
        if (!captured || /翻牌圈/.test(await page.locator('body').textContent())) {
          await shot('table')
          captured = true
        }
        await move.click()
        await page.waitForTimeout(650)
      }
    }
    console.log({ hand, errors, rows })
    fs.writeFileSync(
      output + '/decisions-' + width + '.json',
      JSON.stringify({ width, hand, errors, rows }, null, 2) + '\n',
    )
    if (process.env.REQUIRE_LLM) assert.ok(rows.some((r) => r.source === 'llm' && !r.degraded))
    assert.ok(captured && hand === 2)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

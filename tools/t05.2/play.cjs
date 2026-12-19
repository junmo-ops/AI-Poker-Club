const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.2')
// Actual Pages service, no mocks. Never persist the decision payload.
const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const dir = process.env.PIP_OUTPUT || stageDir
const hands = Number(process.env.HANDS || 5)
fs.mkdirSync(dir, { recursive: true })
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const game = { done: 0, actions: [], topics: [], requests: 0, errors: [] }
  const save = () => fs.writeFileSync(dir + '/session.json', JSON.stringify(game, null, 2) + '\n')
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    const btn = (name) => page.getByRole('button', { name, exact: true }).first()
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => game.errors.push(e.message))
    page.on('console', (m) => {
      if (m.text().startsWith('[pip-ai] ')) game.actions.push(JSON.parse(m.text().slice(9)))
      if (!m.text().startsWith('[pip-chat] ')) return
      const ev = JSON.parse(m.text().slice(11))
      game.topics.push(ev)
      if (ev.phase === 'line') console.log(ev.id, ev.name, ev.line)
      save()
    })
    page.on('request', (r) => {
      if (r.url() !== origin + '/api/decision') return
      const v = r.postDataJSON()
      if (v.kind === 'chat') {
        game.requests++
        if (
          Object.keys(v).sort().join(' ') !==
            'board event history kind persona potBB recent remaining result street' ||
          v.recent.length > 1 ||
          v.history.length > 2 ||
          /"(deck|hole|options|evaluations|players)"/.test(JSON.stringify(v))
        )
          game.errors.push('chat boundary')
      } else if (v.deck || v.players.some((p) => p.hole || p.name) || v.recent || v.persona?.speak)
        game.errors.push('decision boundary')
    })
    await page.goto(origin + '/welcome')
    await btn('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/settings')
    await btn('频繁').click()
    await page.goto(origin + '/game/free')
    await btn(/开始游戏/).click()
    await btn('暂停').waitFor()
    const end = Date.now() + 420000
    let raised = false,
      shot = false
    while (game.done < hands && Date.now() < end) {
      if (!shot && (await page.locator('[data-model-talk]').first().isVisible())) {
        await page.waitForTimeout(320)
        if (await page.locator('[data-model-talk]').first().isVisible()) {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
          await page.screenshot({ path: dir + '/table.png' })
          shot = true
        }
      }
      const next = btn(/^(下一手|重新开桌)/)
      if ((await next.isVisible()) && (await next.isEnabled())) {
        await page.waitForTimeout(5200)
        game.done++
        save()
        console.log('settled', game.done, game.actions.length, game.requests)
        if (game.done >= hands || (await btn(/重新开桌/).isVisible())) break
        await next.click()
        raised = false
        await page.waitForTimeout(460)
        continue
      }
      const action = btn(/^(跟注|过牌)/)
      if ((await action.isVisible()) && (await action.isEnabled())) {
        await page.waitForTimeout(950)
        if (
          !raised &&
          game.done % 2 === 0 &&
          (await btn('加注').isVisible()) &&
          (await btn('加注').isEnabled())
        ) {
          await btn('加注').click()
          await page.locator('[data-sizer-confirm]').click()
          raised = true
        } else await action.click()
      }
      await page.waitForTimeout(140)
    }
    if (game.topics.at(-1)?.phase !== 'end') await page.waitForTimeout(6500)
    save()
    assert.equal(game.done, hands)
    assert.deepEqual(game.errors, [])
    assert.ok(game.topics.some((e) => e.phase === 'line'))
  } finally {
    save()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

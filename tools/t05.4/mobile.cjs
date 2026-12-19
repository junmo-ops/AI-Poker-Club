const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.4')
// Layout and wiring only. Fixed local replies avoid calling any model from the browser.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    await Promise.all(
      [
        [320, 568],
        [390, 844],
      ].map(async ([width, height]) => {
        const p = await browser.newPage({
          viewport: { width, height },
          isMobile: true,
          hasTouch: true,
          serviceWorkers: 'block',
        })
        p.setDefaultTimeout(12000)
        const origin = 'http://127.0.0.1:8788'
        const btn = (name) => p.getByRole('button', { name, exact: true }).first()
        const seen = []
        await p.route('**/api/decision', (route) => {
          const v = route.request().postDataJSON()
          if (!v.kind) seen.push(v)
          return route.fulfill({
            json: v.kind ? { say: '' } : { choice: v.options.includes('check') ? 'check' : 'call' },
          })
        })
        await p.goto(origin + '/welcome')
        await btn('下一步').click()
        await p.waitForURL('**/welcome?step=ready')
        await p.goto(origin + '/settings')
        await btn('新版').waitFor()
        assert.equal(await btn('新版').getAttribute('aria-pressed'), 'true')
        await btn('快速').click()
        await btn('原版').click()
        await p.reload()
        await p.waitForFunction(
          () =>
            document.querySelector('button[aria-pressed="true"]') &&
            Array.from(document.querySelectorAll('button[aria-pressed="true"]')).some(
              (b) => b.textContent === '原版',
            ),
        )
        await p.goto(origin + '/game/free')
        await btn(/开始游戏/).click()
        await btn('暂停').waitFor()
        await btn(/^(跟注|过牌)/).waitFor()
        assert(seen.length > 0 && seen.every((v) => !('assist' in v)))
        await btn('设置').click()
        await btn('新版').click()
        await btn('新版').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await p.waitForTimeout(500)
        assert.equal(await btn('新版').getAttribute('aria-pressed'), 'true')
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
        if (width === 390) await p.screenshot({ path: stageDir + '/settings.png' })
        await btn('关闭').click()
        const mark = seen.length
        for (let i = 0; i < 100; i++) {
          if (seen.slice(mark).some((v) => Number.isInteger(v.assist?.share))) break
          if (await btn(/^(跟注|过牌)/).isVisible())
            await btn(/^(跟注|过牌)/)
              .click({ timeout: 500 })
              .catch(() => {})
          await p.waitForTimeout(120)
        }
        assert(seen.slice(mark).some((v) => Number.isInteger(v.assist?.share)))
        console.log(width, 'old', mark, 'new', seen.length - mark)
      }),
    )
  } finally {
    await browser.close()
  }
})()

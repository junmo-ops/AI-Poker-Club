const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t07')
// Exercise the built app in disposable profiles. No remote model calls.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:8788'
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const width of [390, 320]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 568 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        serviceWorkers: 'block',
      })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(6000)
      const btn = (name) => p.getByRole('button', { name, exact: true }).first()
      const preview = (name) => p.locator('[data-preview="' + name + '"]')
      const mute = p.getByRole('switch', { name: '音效', exact: true })
      await p.route('**/api/decision', (r) => r.fulfill({ json: { choice: 'fold' } }))
      if (width === 320) await p.route('**/audio/club/chips.wav', (r) => r.abort())
      await p.addInitScript(() => {
        window.cues = []
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (at, offset) {
          window.ac = this.context
          cues.push(offset)
          return start.apply(this, arguments)
        }
        window.visibility = (value) => {
          Object.defineProperty(document, 'visibilityState', { configurable: true, value })
          document.dispatchEvent(new Event('visibilitychange'))
        }
      })
      await p.goto(origin + '/welcome')
      await btn('下一步').click()
      await p.waitForURL('**/welcome?step=ready')
      await p.goto(origin + '/settings')
      const panel = p.getByText('试听牌桌音效', { exact: true })
      await panel.click()
      await panel.evaluate((el) => el.scrollIntoView({ block: 'center' }))
      await p.waitForTimeout(700)
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      if (width === 390) await p.screenshot({ path: stageDir + '/settings.png' })
      const count = () => p.evaluate(() => cues.length)
      for (const name of [
        'check',
        'call',
        'bet',
        'raise',
        'allin',
        'fold',
        'shuffle',
        'deal',
        'flip',
        'settle',
      ]) {
        const old = await count()
        await preview(name).click()
        await p.waitForTimeout(180)
        const card = ['deal', 'flip', 'shuffle', 'fold'].includes(name)
        assert.equal(
          (await count()) - old,
          width === 320 && !card ? 0 : name === 'settle' ? 2 : 1,
          name,
        )
      }
      console.log(width, 'preview starts', await count())
      if (width === 390) {
        await p.evaluate(() => visibility('hidden'))
        const n = await count()
        await preview('call').click()
        assert.equal(await count(), n)
        await p.evaluate(() => visibility('visible'))
        await preview('check').click()
        assert.equal(await count(), n + 1)
        await p.evaluate(() => ac.suspend())
        await preview('check').tap()
        assert.equal(await p.evaluate(() => ac.state), 'running')
        assert.equal(await count(), n + 2)
        await preview('check').click()
        assert(await p.evaluate(() => cues.at(-1) !== cues.at(-2)))
      }
      await mute.click()
      assert(await preview('deal').isDisabled())
      await p.getByRole('slider', { name: /环境音/ }).press('Home')
      await p.getByRole('slider', { name: /操作音/ }).press('End')
      await p.reload()
      await panel.click()
      assert(await preview('deal').isDisabled())
      assert.equal(await p.getByRole('slider', { name: /环境音/ }).inputValue(), '0')
      assert.equal(await p.getByRole('slider', { name: /操作音/ }).inputValue(), '100')
      await mute.click()
      await btn('电子音效').click()
      await p.reload()
      await btn('电子音效').waitFor()
      assert.equal(await btn('电子音效').getAttribute('aria-pressed'), 'true')
      await btn('真实牌桌').click()
      if (width === 320) {
        await p.goto(origin + '/game/free')
        await btn(/开始游戏/).click()
        await btn('暂停').waitFor()
        await btn(/^(跟注|过牌|下一手)/).waitFor({ timeout: 16000 })
      }
      assert.deepEqual(errors, [])
      console.log(width, 'ok')
      await p.close()
    }
  } finally {
    await browser.close()
  }
})()

const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t06')
// Isolated browser, deterministic model responses for UI and timing checks.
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
      p.setDefaultTimeout(8000)
      const btn = (name) => p.getByRole('button', { name, exact: true }).first()
      const toggle = p.getByRole('switch', { name: '长期记忆', exact: true })
      const preview = btn(/查看.+的资料/)
      let count = 0,
        hinted = 0
      await p.route('**/api/decision', (r) => {
        const v = r.request().postDataJSON()
        if (v.kind === 'chat') return r.fulfill({ json: { say: '' } })
        if (v.kind === 'impression') {
          count++
          assert.equal(v.opponents[0].counts.hands, 10)
          return r.fulfill({
            json: { opinions: [{ focus: 0, reaction: 2, thought: '我有点想跟你比比耐心' }] },
          })
        }
        if (v.hints) hinted++
        return r.fulfill({ json: { choice: 'fold' } })
      })
      try {
        await p.goto(origin + '/welcome')
        await btn('下一步').click()
        await p.waitForURL('**/welcome?step=ready')
        await p.goto(origin + '/settings')
        await btn('快速').click()
        await toggle.click()
        await p.reload()
        await toggle.waitFor()
        assert.equal(await toggle.getAttribute('aria-checked'), 'false')
        await toggle.click()
        await toggle.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await p.waitForTimeout(350)
        if (width === 390) await p.screenshot({ path: stageDir + '/settings.png' })
        await p.goto(origin + '/game/free')
        await btn('2 人').click()
        await btn(/开始游戏/).click()
        await btn('暂停').waitFor()
        const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('pip.free.v1')))
        for (let i = 1; i <= 11; i++) {
          const human = btn(/^(跟注|过牌)/)
          await human
            .or(btn(/下一手/))
            .first()
            .waitFor()
          if (await human.isVisible()) await human.click()
          await btn(/下一手/).waitFor()
          if (i === 10) await p.waitForTimeout(950)
          if (i < 11) await btn(/下一手/).click()
        }
        assert.equal(count, 1)
        assert(hinted >= 1)
        const id = (await saved()).snapshot.seats.find((s) => !s.isHuman).characterId
        console.log(width, id, count, hinted)
        await preview.click()
        await p.getByText(/我有点想跟你/).waitFor()
        await p.getByText(/同桌 11 手/).waitFor()
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
        await p.waitForTimeout(450)
        if (width === 390) await p.screenshot({ path: stageDir + '/profile.png' })
        const clear = btn('清除此角色的记忆')
        p.once('dialog', (d) => d.dismiss())
        await clear.click()
        await p.getByText(/同桌 11 手/).waitFor()
        p.once('dialog', (d) => d.accept())
        await clear.click()
        await p.getByText(/同桌 0 手/).waitFor()
        assert((await saved()).snapshot)
        await p.goto(origin + '/settings')
        p.once('dialog', (d) => d.accept())
        await btn('清除全部长期记忆').click()
        await p.getByText('已清除', { exact: true }).waitFor()
        assert.deepEqual(errors, [])
        await p.close()
      } catch (e) {
        console.error(errors, (await p.locator('body').innerText()).slice(-260))
        throw e
      }
    }
  } finally {
    await browser.close()
  }
})()

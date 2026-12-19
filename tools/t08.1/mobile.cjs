const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t08.1')
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:8788'
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    for (const width of [320, 390]) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 568 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
      })
      p.setDefaultTimeout(30000)
      const errors = [],
        roles = []
      p.on('pageerror', (e) => errors.push(e.message))
      const btn = (name) => p.getByRole('button', { name, exact: true }).first()
      const wait = (ms) => p.waitForTimeout(ms)
      const sw = (name) => p.getByRole('switch', { name, exact: true })
      const cards = p.locator('[data-observed-seat]')
      const save = () =>
        p.evaluate(() => JSON.parse(localStorage.getItem('pip.free.v1')).snapshot.live)
      await p.route('**/api/decision', (r) => {
        const v = r.request().postDataJSON()
        assert(!JSON.stringify(v).includes('测试摘要'))
        if (v.kind) return r.fulfill({ json: { say: '' } })
        assert(v.observe && !v.deck && v.players.every((x) => !x.hole))
        const choice = roles.length === 0 ? 'fold' : v.options.includes('check') ? 'check' : 'call'
        roles.push(choice)
        return r.fulfill({
          json: { choice, summary: '测试摘要第' + roles.length + '次', modelLabel: '测试模型' },
        })
      })
      try {
        await p.goto(origin + '/welcome')
        await btn('下一步').click()
        await p.waitForURL('**/welcome?step=ready')
        await p.goto(origin + '/settings')
        await btn('快速').click()
        for (const name of ['显示 AI 底牌', '观察 AI 决策']) {
          await sw(name).waitFor()
          assert.equal(await sw(name).getAttribute('aria-checked'), 'false')
          await sw(name).click()
        }
        await p.goto(origin + '/game/free')
        await btn(/开始游戏/).click()
        await btn(/^(跟注|过牌)/).waitFor()
        await wait(500)
        assert.equal(await cards.count(), 5)
        const { observations, hand } = await save()
        for (const player of hand.players.filter((p) => p.id !== 'hero')) {
          const glyph = { d: '♦', h: '♥', c: '♣', s: '♠' }
          const content = await p.locator('[data-observed-seat="' + player.id + '"]').textContent()
          assert.equal(
            content,
            player.hole.map((c) => (c.rank === 'T' ? '10' : c.rank) + glyph[c.suit]).join(''),
          )
        }
        const first = observations[0]
        assert.equal(first.type, 'fold')
        for (const m of observations) {
          assert.equal(m.type, hand.actions[m.index].type)
          assert.equal(m.playerId, hand.actions[m.index].playerId)
        }
        const seat = p.locator('[data-observed-seat="' + first.playerId + '"]')
        assert((await seat.getAttribute('class')).includes('grayscale'))
        await p.screenshot({ path: stageDir + '/' + width + '.png' })
        await btn('设置').click()
        await sw('显示 AI 底牌').click()
        assert.equal(await cards.count(), 0)
        await sw('显示 AI 底牌').click()
        await btn('关闭').click()
        await p.reload()
        await btn('暂停').waitFor()
        assert.deepEqual((await save()).observations, observations)
        await seat.locator('..').getByRole('button').click()
        await p.getByText(first.summary, { exact: true }).waitFor()
        await wait(400)
        if (width === 390) await p.screenshot({ path: stageDir + '/details.png' })
        await btn('关闭').click()
        await btn('弃牌').click()
        assert.equal(await cards.count(), 5)
        await btn(/下一手/).waitFor({ timeout: 30000 })
        await btn('上一手').click()
        await p.getByText(/AI 决策回看/).click()
        assert.equal(await p.locator('[data-observation]').count(), roles.length)
        if (width === 390) {
          await wait(400)
          await p.screenshot({ path: stageDir + '/review.png' })
        }
        assert.deepEqual(errors, [])
        console.log(width, 'OK', roles.length)
        await p.close()
      } catch (e) {
        console.log(errors, (await p.locator('body').innerText()).slice(-200))
        throw e
      }
    }
  } finally {
    await b.close()
  }
})()

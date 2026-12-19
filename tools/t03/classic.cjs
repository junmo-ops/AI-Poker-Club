const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t03')
// Offline catalog, original save isolation and non-default stakes. No model traffic is sent.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const output = process.env.PIP_OUTPUT || stageDir
fs.mkdirSync(output, { recursive: true })
async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 720 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(15000)
    const errors = [],
      checks = []
    page.on('pageerror', (e) => errors.push(e.message))
    let attempts = 0
    await page.route('**/api/models', (route) => route.abort())
    await page.route('**/api/decision', (route) => {
      attempts++
      return route.abort()
    })
    const button = (name) => page.getByRole('button', { name, exact: true }).first()
    const free = () => page.evaluate(() => JSON.parse(localStorage.getItem('pip.free.v1')))
    const normal = () =>
      page.evaluate(() => [
        localStorage.getItem('pip.table'),
        localStorage.getItem('pip.review'),
        localStorage.getItem('pip.profile'),
      ])
    await page.goto(origin + '/welcome')
    await button('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/play/garage')
    await page.waitForFunction(() => localStorage.getItem('pip.table'))
    await page.goto(origin + '/game/free')
    await page
      .getByText(/暂无可用模型/)
      .first()
      .waitFor()
    const base = await normal()
    const initial = attempts
    assert.equal(JSON.parse(base[0]).venueId, 'garage')
    await button('全部模型').click()
    assert.ok(await button(/开始游戏/).isDisabled())
    await button('传统 AI').click()
    await page.waitForTimeout(600)
    await page.screenshot({ path: output + '/unavailable.png', fullPage: true })
    for (const [seats, bb, depth] of [
      [2, 10, 50],
      [3, 50, 200],
      [4, 20, 100],
    ]) {
      await button(seats + ' 人').click()
      await button(bb / 2 + '/' + bb).click()
      await button(depth + ' BB').click()
      await button(/开始游戏/).click()
      await button('暂停').click()
      await page.getByText('自由牌桌已暂停').waitFor()
      const { snapshot: s, spec } = await free()
      assert.equal(s.seats.length, seats)
      assert.equal(s.live.hand.bigBlind, bb)
      assert.equal(s.live.hand.smallBlind, bb / 2)
      assert.ok(s.seats.every((p) => p.stack === bb * depth))
      assert.ok(spec.profiles.every((p) => p === null))
      await button('继续游戏').click()
      if (seats === 3) {
        await page.waitForFunction(
          () => JSON.parse(localStorage.getItem('pip.free.v1')).snapshot.seats[0].lastMove,
        )
        const p = (await free()).snapshot.seats[0]
        assert.equal(p.lastMove.source, 'classic')
        await button('查看' + p.name + '的资料').click()
        await page.getByText(/上次行动/).waitFor()
        await page.waitForTimeout(450)
        await page.screenshot({ path: output + '/seat.png' })
        await page.keyboard.press('Escape')
      }
      await button('暂停').click()
      await button('结束牌局').click()
      await page.waitForURL('**/game')
      await page.getByRole('link', { name: '创建牌桌' }).click()
      await button('传统 AI').waitFor()
      assert.equal(await button(seats + ' 人').getAttribute('aria-pressed'), 'true')
      assert.deepEqual(await free(), { spec })
      const now = await normal()
      assert.ok(base[0] === now[0] && base[1] === now[1], 'original table and review')
      for (const key of [
        'roll',
        'stats',
        'awards',
        'rating',
        'escrow',
        'venueRecords',
        'castRecords',
      ]) {
        assert.ok(
          JSON.stringify(JSON.parse(base[2]).state[key]) ===
            JSON.stringify(JSON.parse(now[2]).state[key]),
          key,
        )
      }
      checks.push({ seats, bb, depth, stack: bb * depth })
      console.log(seats, 'OK')
    }
    assert.equal(attempts, initial)
    assert.deepEqual(errors, [])
    await page.goto(origin + '/play/garage')
    await page.waitForFunction(() => document.body.innerText.includes('好友车库'))
    assert.ok((await normal())[0] === base[0], 'original hand resumed')
    fs.writeFileSync(
      output + '/classic.json',
      JSON.stringify(
        { checks, freeModelRequests: attempts - initial, originalRestored: true, errors },
        null,
        2,
      ) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t08')
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin = 'http://127.0.0.1:8788'
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  try {
    for (const width of [390, 320]) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 568 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
      })
      p.setDefaultTimeout(8000)
      const errors = [],
        roles = []
      p.on('pageerror', (e) => errors.push(e.message))
      const btn = (name) => p.getByRole('button', { name, exact: true }).first()
      await p.route('**/api/decision', (r) => {
        const v = r.request().postDataJSON()
        if (!v.kind) roles.push(v.persona)
        return r.fulfill({ json: v.kind ? { say: '' } : { choice: 'fold' } })
      })
      await p.goto(origin + '/welcome')
      await btn('下一步').click()
      await p.waitForURL('**/welcome?step=ready')
      await p.goto(origin + '/game/free')
      await btn('休闲俱乐部').waitFor()
      assert.equal(await btn('休闲俱乐部').getAttribute('aria-pressed'), 'true')
      for (const name of ['朋友聚会', '竞技牌桌', '高手对决', '原有策略', '休闲俱乐部', '换一批'])
        await btn(name).click()
      await btn('休闲俱乐部').evaluate((el) =>
        el.closest('section').scrollIntoView({ block: 'center' }),
      )
      await p.waitForTimeout(450)
      const preview = await p
        .locator('section')
        .filter({ has: btn('换一批') })
        .last()
        .innerText()
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
      await p.screenshot({ path: stageDir + '/' + width + '.png' })
      await btn(/开始游戏/).click()
      await btn('暂停').waitFor()
      const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('pip.free.v1')))
      const { spec, snapshot } = await saved()
      const cast = snapshot.seats.filter((s) => !s.isHuman)
      assert(
        cast.every(
          (s, i) =>
            s.social &&
            s.characterId === spec.lineup[i].id &&
            s.form === spec.lineup[i].form &&
            preview.includes(s.name) &&
            preview.includes(s.style),
        ),
      )
      await p.waitForTimeout(1000)
      assert(roles.length && roles.every((v) => v.social))
      await p.reload()
      await btn('暂停').waitFor()
      assert.deepEqual((await saved()).spec, spec)
      assert.deepEqual(errors, [])
      console.log(width, 'OK')
      await p.close()
    }
  } finally {
    await b.close()
  }
})()

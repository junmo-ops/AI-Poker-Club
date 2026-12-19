const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t05.1')
// Fresh mobile browser, real Pages endpoints. Keep only public dialogue and timings.
const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const dir = process.env.PIP_OUTPUT || stageDir + '/final'
fs.mkdirSync(dir, { recursive: true })
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    const btn = (name) => page.getByRole('button', { name, exact: true }).first()
    const rows = [],
      lines = [],
      chats = [],
      errors = []
    const snap = async (name) => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
      await page.screenshot({ path: dir + '/' + name + '.png' })
    }
    let hand = 1,
      done = 0,
      fast = false,
      folded = false
    const save = () =>
      fs.writeFileSync(
        dir + '/play.json',
        JSON.stringify({ done, rows, lines, chats, errors }, null, 2) + '\n',
      )
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (req) => {
      if (req.url() !== origin + '/api/decision') return
      const v = req.postDataJSON()
      if (v.kind === 'chat') {
        if (
          Object.keys(v).sort().join(' ') !==
            'action allIn kind own persona recent remaining result street' ||
          v.recent.length > 8
        )
          errors.push('chat projection')
        const record = {
          hand,
          speaker: v.persona.id,
          context: v.recent.length,
          street: v.street,
          result: v.result,
        }
        chats.push(record)
        req
          .response()
          .then(async (res) => {
            record.status = res?.status()
            if (res) record.line = (await res.json()).say
          })
          .catch(() => {})
      } else {
        if (v.deck || v.players.some((x) => x.hole || x.name) || v.recent || v.persona?.speak)
          errors.push('decision projection')
        starts.push(Date.now())
      }
    })
    const starts = []
    page.on('console', (msg) => {
      if (!msg.text().startsWith('[pip-ai] ')) return
      const row = JSON.parse(msg.text().slice(9))
      rows.push({ ...row, elapsed: Date.now() - starts.shift(), folded, fast })
    })
    await page.goto(origin + '/welcome')
    await btn('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/settings')
    await btn('频繁').click()
    await btn('观战').waitFor()
    assert.equal(await btn('观战').getAttribute('aria-pressed'), 'true')
    await page.goto(origin + '/game/free')
    await btn(/开始游戏/).click()
    await btn('暂停').waitFor()
    const bubble = page.locator('[data-model-talk]').first()
    let previous = '',
      since = 0,
      shot = false
    const until = Date.now() + 230000
    while (done < 3 && Date.now() < until) {
      const line = await bubble.textContent({ timeout: 120 }).catch(() => null)
      if (line && line !== previous) {
        previous = line
        lines.push({ hand, line })
        console.log(hand, line)
        save()
        if (lines.length === 3) await snap('reply')
        if (!shot) {
          await page.waitForTimeout(360)
          await snap('chat')
          shot = true
        }
      }
      if (await btn(/下一手|重新开桌/).isVisible()) {
        await page.waitForTimeout(1400)
        const last = await bubble.textContent({ timeout: 120 }).catch(() => null)
        if (last && last !== previous) {
          previous = last
          lines.push({ hand, line: last })
          console.log(hand, last)
        }
        done++
        save()
        console.log('settled', done, rows.length, chats.length)
        if (done === 3 || (await btn(/重新开桌/).isVisible())) break
        hand++
        fast = false
        folded = false
        await btn(/下一手/).click()
        await page.waitForTimeout(360)
        continue
      }
      if (folded && (await btn('快进本手').isVisible()) && !since) {
        since = Date.now()
        await snap('watch')
      }
      if (
        since &&
        folded &&
        !fast &&
        Date.now() - since > 1450 &&
        (await btn('快进本手').isVisible())
      ) {
        await btn('快进本手')
          .click({ timeout: 800 })
          .catch(() => {})
        if (await btn('恢复原速').isVisible()) {
          fast = true
          await snap('fast')
        }
      }
      const act = btn(/^(过牌|跟注)/)
      if ((await act.isVisible()) && (await act.isEnabled())) {
        if (
          hand === 3 &&
          !folded &&
          (await btn('弃牌').isEnabled()) &&
          (await btn(/^跟注/).isVisible())
        ) {
          await btn('弃牌').click()
          folded = true
        } else {
          await page.waitForTimeout(700)
          await act.click()
        }
        await page.waitForTimeout(550)
      }
    }
    save()
    assert.equal(done, 3)
    assert.ok(lines.length > 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

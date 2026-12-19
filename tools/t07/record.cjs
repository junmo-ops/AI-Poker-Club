const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t07')
// Production UI, isolated browser storage. Stub only the model endpoint.
const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const tmp = fs.mkdtempSync(require('node:os').tmpdir() + '/table-')
const origin = 'http://127.0.0.1:8788'
console.log(tmp)
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const btn = (name) => p.getByRole('button', { name, exact: true }).first()
  const wait = (ms) => p.waitForTimeout(ms)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(10000)
  let i = 0
  try {
    await p.route('**/api/decision', (r) => {
      const v = r.request().postDataJSON()
      if (v.kind) return r.fulfill({ json: { say: '' } })
      const options = v.options
      const bets = options.filter((a) => /^(raiseTo|betTo)/.test(a))
      const candidate = [
        'small',
        'fold',
        'call',
        'fold',
        'fold',
        'check',
        'small',
        'call',
        'check',
        'check',
        'big',
        'call',
      ][i++]
      const choice =
        (candidate === 'small'
          ? bets[1] || bets[0]
          : candidate === 'big'
            ? bets.at(-1)
            : options.includes(candidate)
              ? candidate
              : null) || ['check', 'call', 'fold'].find((a) => options.includes(a))
      console.log(i, choice, options.join(','))
      return r.fulfill({ json: { choice } })
    })
    await p.addInitScript(() => {
      window.log = []
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (dest, ...rest) {
        if (dest instanceof AudioDestinationNode) {
          if (!window.mix) {
            window.ctx = this.context
            window.mix = ctx.createMediaStreamDestination()
            window.parts = []
            window.rec = new MediaRecorder(mix.stream, { mimeType: 'audio/webm;codecs=opus' })
            rec.ondataavailable = (e) => parts.push(e.data)
          }
          connect.call(this, mix)
        }
        return connect.call(this, dest, ...rest)
      }
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (at = 0, offset = 0, length) {
        log.push([
          Date.now(),
          Math.round(offset * 24000),
          Math.round((at - this.context.currentTime) * 1000),
          length,
        ])
        return start.apply(this, arguments)
      }
    })
    await p.goto(origin + '/welcome')
    await btn('下一步').click()
    await p.waitForURL('**/welcome?step=ready')
    await p.goto(origin + '/game/free')
    await btn(/开始游戏/).waitFor()
    await p.touchscreen.tap(36, 185)
    await p.waitForFunction(() => window.ctx?.state === 'running')
    await wait(600)
    const session = await p.context().newCDPSession(p)
    const frames = []
    session.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
      session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
      fs.writeFileSync(tmp + '/' + frames.length + '.jpg', Buffer.from(data, 'base64'))
      frames.push(metadata.timestamp)
    })
    await session.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 88,
      maxWidth: 780,
      maxHeight: 1688,
      everyNthFrame: 1,
    })
    const zero = await p.evaluate(() => {
      rec.start()
      return Date.now() / 1000
    })
    await wait(300)
    await btn(/开始游戏/).click()
    await btn('暂停').waitFor()
    let human = 0
    for (let tick = 0; tick < 380; tick++) {
      await wait(150)
      if (await btn(/下一手/).isVisible()) break
      const action = btn(/^(跟注|过牌)/)
      if (await action.isVisible()) {
        await wait(780)
        if (++human === 2) await p.screenshot({ path: stageDir + '/table.png' })
        if (await action.isVisible()) await action.click()
      }
      if (tick % 50 === 0) console.log((await p.locator('body').innerText()).slice(-140))
    }
    await wait(2100)
    await session.send('Page.stopScreencast')
    const [data, events] = await p.evaluate(async () => {
      const done = new Promise((resolve) => (rec.onstop = resolve))
      rec.stop()
      await done
      const reader = new FileReader()
      const loaded = new Promise((resolve) => (reader.onload = () => resolve(reader.result)))
      reader.readAsDataURL(new Blob(parts))
      return [(await loaded).split(',')[1], log]
    })
    fs.writeFileSync(tmp + '/mix.webm', Buffer.from(data, 'base64'))
    fs.writeFileSync(tmp + '/events.json', JSON.stringify({ frames, zero, events }))
    let index = 0
    for (let n = 0; zero + n / 30 <= frames.at(-1) + 1; n++) {
      while (index + 1 < frames.length && frames[index + 1] <= zero + n / 30) index++
      fs.linkSync(tmp + '/' + index + '.jpg', tmp + '/f' + n + '.jpg')
    }
    console.log(
      human,
      frames.length,
      events.length,
      errors,
      await p
        .locator('body')
        .innerText()
        .then((s) => s.slice(-130)),
    )
    assert(human >= 4 && events.length > 15 && !errors.length)
  } catch (e) {
    console.log((await p.locator('body').innerText()).slice(-300), errors)
    throw e
  } finally {
    await browser.close()
  }
})()

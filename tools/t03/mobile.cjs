const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t03')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const width = Number(process.env.WIDTH || 390)
const dir = process.env.PIP_OUTPUT || stageDir
fs.mkdirSync(dir, { recursive: true })
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 720 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const rows = [],
    errors = [],
    requests = []
  const tag = width === 390 ? '' : '-' + width
  const btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const link = (name) => page.getByRole('link', { name, exact: true }).first()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().startsWith('[pip-ai] ')) rows.push(JSON.parse(m.text().slice(9)))
  })
  page.on('request', (req) => {
    if (req.url() !== origin + '/api/decision') return
    const v = req.postDataJSON()
    requests.push(req.headers()['x-pip-profile'])
    if ('deck' in v || v.players.some((p) => 'hole' in p || 'name' in p) || v.hole.length !== 2)
      errors.push('private state')
  })
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('pip.free.v1')))
  const original = () =>
    page.evaluate(() => {
      const { roll, escrow, stats, rating, venueRecords, awards, tendencies } = JSON.parse(
        localStorage.getItem('pip.profile'),
      ).state
      return JSON.stringify([
        localStorage.getItem('pip.table'),
        roll,
        escrow,
        stats,
        rating,
        venueRecords,
        awards,
        tendencies,
      ])
    })
  async function shot(name, fullPage = false) {
    await page.waitForTimeout(700)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    await page.screenshot({ path: dir + '/' + name + tag + '.png', fullPage })
    console.log(name)
  }
  try {
    await page.goto(origin + '/welcome')
    await btn('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/game')
    await link('创建牌桌').waitFor()
    await shot('lobby')
    await link('创建牌桌').click()
    await btn('自定义').waitFor()
    await shot('create', true)
    await btn('自定义').click()
    await page.locator('select').nth(1).selectOption('')
    await page.locator('select').nth(3).selectOption('')
    await page.evaluate(() => window.scrollTo(0, 0))
    await shot('models', true)
    if (width === 390) await btn('全部模型').click()
    const before = await original()
    await btn(/开始游戏/).click()
    await page.waitForURL('**/play/free')
    await btn('暂停').waitFor()
    await shot('table')
    const move = btn(/^(跟注|过牌)/)
    let checked = false
    async function play() {
      const deadline = Date.now() + 140000
      while (Date.now() < deadline) {
        if (await btn(/下一手|重新开桌/).isVisible()) return
        if ((await move.isVisible()) && (await move.isEnabled())) {
          if (!checked) {
            checked = true
            const prior = await state()
            assert.equal(prior.spec.seats, 6)
            await page.reload()
            await move.waitFor()
            assert.deepEqual(await state(), prior)
            await btn('暂停').click()
            await shot('pause')
            await btn('保存离桌').click()
            await link('继续游戏').waitFor()
            await link('继续游戏').click()
            await move.waitFor()
            assert.deepEqual(await state(), prior)
            console.log('restored')
            const seat = prior.snapshot.seats.find((s) => s.lastMove?.source === 'llm')
            if (seat) {
              await btn('查看' + seat.name + '的资料').click()
              await page.getByText(/模型决策/).waitFor()
              await shot('model-seat')
              await page.keyboard.press('Escape')
            }
          }
          await move.click()
        }
        await page.waitForTimeout(350)
      }
      throw Error('hand timeout')
    }
    await play()
    if (process.env.SECOND_HAND && (await btn(/下一手/).isVisible())) {
      await btn(/下一手/).click()
      await page.waitForTimeout(850)
      await play()
    }
    await shot('settled')
    assert.equal(await original(), before)
    assert.deepEqual(errors, [])
    const result = { width, requests, rows, errors }
    fs.writeFileSync(dir + '/decisions-' + width + '.json', JSON.stringify(result, null, 2) + '\n')
    console.log('requests', requests.length, 'rows', rows.length, 'seats', [
      ...new Set(rows.filter((x) => x.source === 'llm').map((x) => x.seat)),
    ])
    assert.equal(requests.length, rows.filter((x) => x.source !== 'classic').length)
    assert.equal(
      new Set(rows.filter((x) => x.source === 'llm').map((x) => x.seat)).size,
      width === 390 ? 5 : 3,
    )
    if (width === 320) assert.ok(rows.some((x) => x.source === 'classic'))
  } catch (e) {
    console.log(errors, (await page.locator('body').innerText()).slice(0, 420))
    throw e
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

const stageDir = require('node:path').resolve(__dirname, '../../docs/stages/t04')
// Real local Pages API only. Never save the decision input, a player name or private cards.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const output = process.env.PIP_OUTPUT || stageDir
const width = Number(process.env.WIDTH || 390)
const hands = Number(process.env.HANDS || 3)
fs.mkdirSync(output, { recursive: true })
async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 720 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const rows = [],
    entries = [],
    errors = [],
    bubbles = [],
    pending = []
  let count = 0
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const save = () =>
    fs.writeFileSync(
      output + '/play-' + width + '.json',
      JSON.stringify({ width, count, entries, rows, bubbles, errors }, null, 2) + '\n',
    )
  const snap = async (name) => {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    await page.screenshot({ path: output + '/' + name + '-' + width + '.png' })
  }
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.text().startsWith('[pip-ai] ')) rows.push(JSON.parse(m.text().slice(9)))
  })
  page.on('request', (req) => {
    if (req.url() !== origin + '/api/decision') return
    const v = req.postDataJSON()
    if (
      'deck' in v ||
      v.players.some((p) => 'hole' in p || 'name' in p) ||
      v.hole.length !== 2 ||
      !v.persona
    )
      errors.push('invalid context')
    const entry = {
      hand: count + 1,
      actor: v.actor,
      persona: v.persona,
      street: v.street,
      pot: v.pot,
      cost: v.callCost,
      publicActions: v.history.filter((a) => a.street === v.street).map((a) => a.type),
    }
    entries.push(entry)
    pending.push(
      (async () => {
        const res = await req.response()
        if (!res) return
        const reply = await res.json()
        Object.assign(entry, {
          choice: reply.choice,
          say: reply.say,
          prompt: res.headers()['x-pip-prompt-tokens'],
          completion: res.headers()['x-pip-completion-tokens'],
        })
        if (reply.choice && !v.options.includes(reply.choice)) errors.push('illegal')
      })().catch(() => errors.push('response')),
    )
  })
  try {
    page.setDefaultTimeout(10000)
    await page.goto(origin + '/welcome')
    await button('下一步').click()
    await page.waitForURL('**/welcome?step=ready')
    await page.goto(origin + '/settings')
    const toggle = page.getByRole('switch', { name: 'AI 动态对话' })
    await toggle.click()
    await page.reload()
    await toggle.waitFor()
    assert.equal(await toggle.getAttribute('aria-checked'), 'false')
    await toggle.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await snap('settings')
    await toggle.click()
    await page.goto(origin + '/game/free')
    await button(/开始游戏/).click()
    await button('暂停').waitFor()
    const timer = Date.now() + 240000
    const bubble = page.locator('[data-model-talk]').first()
    let raised = false
    while (count < hands && Date.now() < timer) {
      if (await bubble.isVisible()) {
        const text = await bubble.innerText()
        if (!bubbles.includes(text)) {
          await page.waitForTimeout(850)
          if (await bubble.isVisible()) {
            await snap('dialogue' + (count + 1))
            bubbles.push(text)
            console.log('talk', text)
          }
        }
      }
      const next = button(/^(下一手|重新开桌)/)
      if ((await next.isVisible()) && (await next.isEnabled())) {
        count++
        await Promise.all(pending)
        save()
        console.log('hands', count, 'requests', entries.length)
        if (count >= hands || (await button('重新开桌').isVisible())) break
        await next.click()
        raised = false
        await page.waitForTimeout(650)
        continue
      }
      const move = button(/^(过牌|跟注)/)
      if ((await move.isVisible()) && (await move.isEnabled())) {
        const raise = button('加注')
        if (
          !raised &&
          (await raise.isVisible()) &&
          !entries.some((r) => r.hand === count + 1 && r.persona?.speak)
        ) {
          raised = true
          await raise.click()
          await page.locator('[data-sizer-confirm]').click()
        } else await move.click()
        await page.waitForTimeout(380)
      }
      await page.waitForTimeout(120)
    }
    await Promise.all(pending)
    save()
    assert.equal(count, hands)
    assert.deepEqual(errors, [])
    assert.equal(rows.length, entries.length)
    assert.equal(new Set(rows.filter((r) => r.source === 'llm').map((r) => r.seat)).size, 5)
    assert.ok(bubbles.length)
    assert.ok(bubbles.every((s) => entries.some((r) => r.say && s.endsWith('：' + r.say))))
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})

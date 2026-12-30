import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const root = new URL('../art/moonwell/', import.meta.url)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  headless: true,
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  // Serve just the static study in memory. Any game bundle or network
  // access outside the two art folders is a test failure.
  await page.route('**/*', route => {
    const file = new URL(route.request().url()).pathname.substring(1)
    if (file === 'favicon.ico') return route.fulfill({ status: 204 })
    const motion = new URL('../motion/', root)
    const path = file.startsWith('motion/') ? new URL('../' + file, root) : new URL(file, root)
    assert.ok(path.href.startsWith(root.href) || path.href.startsWith(motion.href))
    return route.fulfill({ path: fileURLToPath(path) })
  })
  await page.addInitScript(() => {
    localStorage.campaign = 'sentinel'
    localStorage.sandbox = 'sentinel'
  })
  await page.goto('http://localhost/rehearsal.html')
  await page.waitForSelector('#targets button')
  await page.evaluate(() => document.querySelector('#jump button:nth-child(2)').click())
  await page.waitForFunction(() => document.getElementById('readout').textContent.startsWith('Active'))
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
  if (process.env.ART_SNAPSHOTS) await page.screenshot({ path:'/tmp/rehearsal-phone.png', fullPage:true })
  for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 900 }]) {
    await page.setViewportSize(size)
    for (let index = 0; index < 4; index++) {
      await page.selectOption('#subject', String(index))
      await page.selectOption('#corner', String(index + 1))
      for (const choice of ['first','second']) {
        const states = await page.evaluate(async id => {
          document.getElementById(id).click()
          const results = []
          for (const b of document.querySelectorAll('#jump button')) {
            b.click()
            await new Promise(requestAnimationFrame)
            results.push(document.getElementById('readout').textContent)
          }
          return results
        }, choice)
        assert.deepEqual(states, ['Warning · 719 ms', 'Active · 720 ms', 'Active · 899 ms', 'Recovery · 900 ms'])
      }
    }
  }
  // Inspect the centerline and both boundaries with the actual painted
  // transform, expanded by 13 world units. H03 rotates through a right turn.
  await page.selectOption('#subject', '1')
  await page.selectOption('#corner', '0')
  const sample = async (id, angle, positions) => page.evaluate(async ({id, angle, positions}) => {
    document.getElementById(id).click()
    document.getElementById('direction').value = String(angle)
    document.getElementById('jump').children[1].click()
    const result = []
    for (const [x, y] of positions) {
      const stage = document.querySelector('canvas')
      const rect = stage.getBoundingClientRect()
      stage.dispatchEvent(new PointerEvent('pointermove', {
        clientX: rect.x + x*rect.width/320, clientY: rect.y + y*rect.height/256, buttons: 1,
      }))
      await new Promise(requestAnimationFrame)
      result.push(document.getElementById('contact').textContent)
    }
    return result
  }, {id, angle, positions})
  const edges = ['Clear', 'Contact', 'Contact']
  assert.deepEqual(await sample('first', 0, [[160,162],[150,162],[170,162]]), edges)
  assert.deepEqual(await sample('first', 90, [[126,128],[126,118],[126,138]]), edges)
  assert.deepEqual(await sample('second', 0, [[117,171],[100,110],[180,188]]), edges)
  await page.selectOption('#subject', '2')
  assert.deepEqual(await sample('first', 0, [[160,145],[160,116],[160,140]]), edges)
  assert.deepEqual(await sample('second', 0, [[160,157],[115,157],[205,157]]), edges)
  await page.click('#calm')
  assert.deepEqual(await sample('second', 0, [[160,157],[115,157],[205,157]]), edges)
  await page.selectOption('#corner', '0')
  await page.click('#second')
  await page.click('#jump button:nth-child(2)')
  await page.waitForTimeout(100)
  if (process.env.ART_SNAPSHOTS) await page.screenshot({ path:'/tmp/rehearsal-desk.png' })
  for (let i = 4; i < 25; i++) await page.selectOption('#subject', String(i))
  assert.deepEqual(errors, [])
  assert.deepEqual(await page.evaluate(() => ({...localStorage})), { campaign:'sentinel', sandbox:'sentinel' })
  console.log('Encounter rehearsal passed on portrait, landscape and desktop')
} finally {
  await browser.close()
}

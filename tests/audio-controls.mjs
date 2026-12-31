// PREVIEW=http://127.0.0.1:3000/ node tests/audio-controls.mjs
// Drive real menus and combat. Only the hardware vibration request is simulated.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
const errors = []
const button = (page, id) => page.locator(`[data-do="${id}"]:visible:not([inert] *)`).first()
const pressed = (page, id) => button(page, id).getAttribute('aria-pressed')
async function inspect(page, bank) {
  const issues = await page.evaluate(async () => {
    await document.fonts.ready
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    const result = []
    for (const el of document.querySelectorAll('#over button,#over input')) {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      if (
        !el.contains(target) ||
        r.left < 0 ||
        r.top < 0 ||
        r.right > innerWidth ||
        r.bottom > innerHeight
      )
        result.push(el.dataset.do || el.dataset.set)
      for (const label of el.querySelectorAll('.test-caption, small')) {
        const box = label.getBoundingClientRect()
        if (
          box.width &&
          (box.left < r.left || box.right > r.right || box.top < r.top || box.bottom > r.bottom)
        )
          result.push(label.textContent)
      }
    }
    return result
  })
  assert.deepEqual(issues, [], bank + ' at width ' + page.viewportSize().width)
}

async function open(touch, vibration) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    isMobile: touch,
    hasTouch: touch,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(45000)
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.addInitScript((vibration) => {
    window.pulses = []
    Object.defineProperty(navigator, 'vibrate', {
      // Phaser's feature detection assigns the browser's vendor fallback here.
      writable: true,
      configurable: true,
      value: vibration
        ? (ms) => {
            window.pulses.push(ms)
            return true
          }
        : undefined,
    })
  }, vibration)
  await page.goto(previewUrl)
  assert.deepEqual(errors, [])
  await button(page, 'settings').click()
  await button(page, 'soundtest').click()
  return page
}

try {
  const phone = await open(true, true)
  const tap = (id) => button(phone, id).tap()
  const read = (key) =>
    phone.evaluate((key) => JSON.parse(localStorage.getItem('speng1.' + key)), key)
  const pulses = () => phone.evaluate(() => window.pulses)
  assert.equal(await pressed(phone, 'mix-mobile'), 'true')
  assert.equal(await pressed(phone, 'haptics'), 'false')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await phone.setViewportSize({ width, height })
    for (const bank of ['weapons', 'spells', 'skills', 'warnings']) {
      await tap('samplebank-' + bank)
      await inspect(phone, bank)
      if (bank === 'weapons' || bank === 'skills') {
        const samples = await phone
          .locator('.test-sample:visible')
          .evaluateAll((nodes) => nodes.map((el) => el.dataset.sample))
        assert.deepEqual(
          samples,
          bank === 'weapons'
            ? [
                'weapon_astrolabe',
                'starcaller',
                'stormweaver',
                'voidbinder',
                'pyromancer',
                'frostkeeper',
              ]
            : ['hero', 'nova'],
        )
      }
      assert.equal(await pressed(phone, 'samplebank-' + bank), 'true')
    }
  }
  await tap('preview-warn_circle')
  await tap('mix-cinematic')
  assert.equal(
    await phone.locator('.test-sample[aria-current]').getAttribute('data-sample'),
    'warn_circle',
  )
  assert.match(await phone.locator('#test-feedback').textContent(), /Cinematic/)
  await tap('mute')
  assert.equal(await phone.locator('.test-sample[aria-current]').count(), 0)
  await tap('mute')
  await phone.locator('input[data-set=sfx]').fill('0')
  await tap('preview-warn_arrow')
  assert.match(await phone.locator('#test-feedback').textContent(), /volume/)
  await phone.locator('input[data-set=sfx]').fill('45')
  assert.deepEqual(await pulses(), [])
  await tap('haptics')
  assert.deepEqual(await pulses(), [15])
  await phone.reload()
  await tap('settings')
  await tap('soundtest')
  assert.equal(await pressed(phone, 'mix-cinematic'), 'true')
  assert.equal(await pressed(phone, 'haptics'), 'true')
  assert.equal((await read('settings')).sfx, 45)
  assert.deepEqual(await pulses(), [])
  await tap('back')
  await tap('back')
  await tap('start')
  await phone.waitForSelector('body[data-screen=ready]')
  await tap('dash')
  await phone.waitForFunction(() => window.pulses.includes(10))
  await tap('pause')
  const checkpoint = await read('save')
  const paused = await pulses()
  assert.ok(checkpoint)
  await tap('settings')
  await tap('soundtest')
  await inspect(phone, 'paused')
  await tap('preview-weapon_astrolabe')
  await tap('mix-balanced')
  await tap('haptics')
  await tap('back')
  await tap('back')
  assert.equal(await phone.locator('body').getAttribute('data-screen'), 'pause')
  assert.deepEqual(await read('save'), checkpoint)
  assert.deepEqual(await pulses(), paused)
  await tap('back')
  await tap('skill')
  await phone.waitForTimeout(250)
  assert.deepEqual(await pulses(), paused)
  await phone.close()
  for (const touch of [false, true]) {
    const page = await open(touch, false)
    assert.equal(await pressed(page, touch ? 'mix-mobile' : 'mix-balanced'), 'true')
    assert.equal(await page.locator('#test-haptics').count(), 0)
    await inspect(page, 'unsupported')
    await button(page, 'samplebank-warnings').click()
    await button(page, 'samplebank-warnings').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.sample), 'warn_charge')
    await button(page, 'mix-cinematic').focus()
    await page.keyboard.press('Enter')
    assert.equal(await pressed(page, 'mix-cinematic'), 'true')
    assert.ok(await button(page, 'mix-cinematic').evaluate((el) => document.activeElement === el))
    await page.close()
  }
  assert.deepEqual(errors, [])
  console.log(
    'Audio profiles, sound groups, touch controls, vibration, reload and paused saves passed.',
  )
} finally {
  await browser.close()
}

// Drive the production UI with touch input. Only localStorage is read to check the saves.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  const read = (key) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem('speng1.' + key)), key)
  const tap = (key) => page.locator(`[data-do="${key}"]:visible:not([inert] *)`).first().tap()
  const screen = (key) => page.waitForSelector(`body[data-screen="${key}"]`, { state: 'attached' })
  async function inspect(name) {
    for (const [width, height] of [
      [1280, 720],
      [844, 390],
      [320, 568],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      const issues = await page.evaluate(async () => {
        await document.fonts.ready
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        const root =
          document.querySelector('#over:not([hidden]) .panel') || document.getElementById('home')
        const result = []
        for (const b of root.querySelectorAll('button')) {
          const r = b.getBoundingClientRect()
          if (!r.width || !r.height) continue
          if (
            !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ||
            r.left < -1 ||
            r.top < -1 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1
          )
            result.push(b.dataset.do)
        }
        return result
      })
      if (issues.length) errors.push({ name, width, issues })
      if (process.env.CAPTURE_DIR)
        await page.screenshot({ path: `${process.env.CAPTURE_DIR}/${name}-${width}.png` })
    }
  }
  await page.goto(previewUrl)
  await page.waitForSelector('[data-do=heroes]')
  await inspect('home')
  await tap('heroes')
  await tap('choose-ranger')
  await inspect('roster')
  await tap('armory')
  await tap('weapon-briartrap')
  await inspect('weapons')
  await tap('gearpage-spells')
  await tap('spellslot-0')
  await tap('sidespell-twin')
  await tap('spellslot-1')
  await tap('sidespell-halo')
  await inspect('spells')
  await tap('gearpage-pacts')
  await tap('pact-crosswind')
  await tap('pact-iron')
  await inspect('pacts')
  await tap('equip')
  await screen('home')
  const chosen = await read('armory')
  assert.deepEqual(chosen.heroes.ranger, { weapon: 'briartrap', sideSpells: ['twin', 'halo'] })
  assert.deepEqual(chosen.pacts, ['crosswind', 'iron'])
  await page.reload()
  await tap('start')
  await screen('ready')
  const save = await read('save')
  assert.equal(save.spellbook.gear.weapon, 'briartrap')
  assert.deepEqual(save.pacts, chosen.pacts)
  await tap('build')
  await inspect('build')
  await tap('equipment')
  await inspect('equipment')
  await tap('back')
  await tap('back')
  await tap('pause')
  await tap('menu')
  await tap('sandbox')
  await screen('play')
  await tap('workshop')
  await tap('castas-kitsune')
  await inspect('presets')
  await tap('armory')
  await tap('weapon-lantern')
  await tap('awakening')
  await inspect('laboratory')
  await tap('equip')
  await tap('apply')
  await screen('play')
  const lab = await read('sandbox')
  assert.equal(lab.spellbook.gear.weapon, 'lantern')
  assert.equal(lab.spellbook.gear.awakened, false)
  await tap('workshop')
  await tap('armory')
  await tap('weapon-bell')
  await tap('back')
  await tap('apply')
  await tap('pause')
  assert.equal((await read('sandbox')).spellbook.gear.weapon, 'lantern')
  await tap('workshop')
  await tap('armory')
  await tap('weapon-bell')
  await tap('showcase')
  await tap('apply')
  await tap('pause')
  const demo = (await read('sandbox')).spellbook
  assert.equal(demo.gear.weapon, 'bell')
  assert.equal(demo.gear.awakened, true)
  assert.deepEqual(demo.gear.spells, ['halo', 'bloom'])
  assert.equal(demo.mods.absolute, 1)
  assert.deepEqual(await read('armory'), chosen)
  assert.equal((await read('save')).spellbook.gear.weapon, 'briartrap')
  assert.deepEqual(errors, [])
  console.log(
    'Armory, spells, pacts, four viewports, gear feedback, persistence and Sandbox isolation passed.',
  )
} finally {
  await browser.close()
}

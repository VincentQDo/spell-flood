// Exercise the actual scaled panel and touch hit testing, including clip paths.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { Campaign } from '../src/campaign.js'
import { maxRanks } from '../src/modifiers.js'
import { setModifiers } from '../src/progression.js'
import { equipBlessing } from '../src/sites.js'
import { previewUrl } from './preview-url.mjs'

const captures = process.env.CAPTURE_DIR
if (captures) mkdirSync(captures, { recursive: true })
const sizes = [
  [568, 320],
  [320, 568],
  [390, 844],
  [844, 390],
  [568, 320, 16],
]
const issues = []

function checkpoint(full) {
  const run = new Campaign(777)
  if (full) {
    run.wave = 9
    run.startWave()
    run.sites[0].active = true
    run.litSites = 1
    equipBlessing(run, 0)
    Object.assign(run.rewards, {
      bounties: 3,
      relics: ['comet', 'path', 'crown'],
      ranks: { comet: 1, path: 1, crown: 1 },
    })
    setModifiers(run, maxRanks)
  }
  const save = JSON.stringify(run.saveCampaign())
  const copy = Campaign.loadCampaign(JSON.parse(save))
  if (full) assert.equal(copy.route, 'stampede')
  if (full && captures) writeFileSync(captures + '/full.json', save)
  return save
}

function measure(els) {
  return els.map((el) => {
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect()
    const cx = x + width / 2
    const cy = y + height / 2
    const hit = (x, y) => el.contains(document.elementFromPoint(x, y))
    const reachable =
      hit(cx, cy) && hit(x + 2, cy) && hit(right - 2, cy) && hit(cx, y + 2) && hit(cx, bottom - 2)
    return { id: el.dataset.do, x, y, width, height, right, bottom, reachable }
  })
}

const minimum = (group) =>
  ['width', 'height'].map((k) => Math.min(...group.map((b) => b[k])).toFixed(2)).join(' × ')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
async function exercise(full) {
  const page = await browser.newPage({
    viewport: { width: 568, height: 320 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  page.on('pageerror', (error) => issues.push(error.message))
  const tap = (id) => page.locator('[data-do="' + id + '"]:visible:not([inert] *)').first().tap()
  const screen = (id) => page.locator('body[data-screen="' + id + '"]').waitFor({ state: 'attached' })
  const saved = () => page.evaluate(() => localStorage.getItem('speng1.save'))
  await page.addInitScript((save) => {
    localStorage.setItem('speng1.save', save)
    const settings = { graphics: 'fast', reduced: true, mute: true }
    localStorage.setItem('speng1.settings', JSON.stringify(settings))
  }, checkpoint(full))
  await page.goto(previewUrl)
  await tap('start')
  await screen('ready')
  await tap('build')
  await screen('build')
  const before = await saved()
  const loot = page.locator('.owned-rewards button')
  const detail = () => page.locator('.build-detail:visible').getAttribute('data-effect')
  assert.equal(await loot.count(), full ? 6 : 0)
  if (full) assert.equal(await loot.filter({ hasText: 'Stampede' }).count(), 1)
  assert.equal(await page.locator('.mod-rare .build-slot').count(), full ? 13 : 1)
  for (const [width, height, inset = 0] of sizes) {
    const name = (full ? 'full-' : 'starter-') + width + (inset ? '-inset' : '')
    if (inset) {
      await page.evaluate((side) => {
        const style = document.documentElement.style
        style.setProperty('--safe-left', side + 'px')
        style.setProperty('--safe-right', side + 'px')
        style.setProperty('--safe-bottom', '20px')
        style.setProperty('text-size-adjust', '115%')
      }, inset)
    }
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(170)
    const buttons = await page.locator('.build-panel button').evaluateAll(measure)
    const rewards = buttons.filter((b) => b.id.startsWith('inspect-loot'))
    console.log(name, 'loot', full ? minimum(rewards) : 'none', 'all buttons', minimum(buttons))
    if (captures) await page.screenshot({ path: captures + '/' + name + '.png' })
    for (const [i, b] of buttons.entries()) {
      const overlap = buttons
        .slice(0, i)
        .find((a) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y)
      const clipped =
        b.x < inset || b.y < 0 || b.right > width - inset || b.bottom > height - (inset ? 20 : 0)
      const small = rewards.includes(b) && Math.min(b.width, b.height) < 43.99
      if (!b.reachable || overlap || clipped || small)
        issues.push({ name, ...b, overlap: overlap?.id })
    }
    await tap('inspect-fork')
    assert.equal(await detail(), 'fork')
    for (const edge of [false, true]) {
      for (const item of await loot.all()) {
        const { x, y, width: w, height: h } = await item.boundingBox()
        const id = (await item.getAttribute('data-do')).slice('inspect-'.length)
        await page.touchscreen.tap(x + (edge ? 3 : w / 2), y + h / 2)
        assert.equal(await detail(), id, name + ' ' + id)
        assert.equal(await item.getAttribute('aria-pressed'), 'true')
      }
    }
    const selected = await detail()
    const scroll = () => page.locator('.build-tiers').evaluate((el) => el.scrollTop)
    const top = await scroll()
    await tap('preview-spell')
    await screen('spellpreview')
    await tap('back')
    await screen('build')
    assert.equal(await detail(), selected)
    assert.equal(await scroll(), top)
    assert.equal(await page.evaluate(() => document.activeElement.dataset.do), 'preview-spell')
  }
  await tap('back')
  await screen('ready')
  assert.equal(await saved(), before)
  await page.close()
}
try {
  await exercise(true)
  await exercise(false)
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
}

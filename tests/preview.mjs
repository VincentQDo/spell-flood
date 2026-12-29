import { chromium } from 'playwright'
import { exerciseSandbox } from './workshop.mjs'
import assert from 'node:assert/strict'

const origin = process.env.PREVIEW || 'http://127.0.0.1:3000/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const errors = []
const seen = new Set()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
    else seen.add(new URL(response.url()).pathname.split('/').pop())
  })
  await page.goto(origin)
  await page.waitForLoadState('networkidle')
  if (process.env.CAPTURE) await page.screenshot({ path: process.env.CAPTURE })
  await page.locator('[data-do=guide]').click()
  await page.locator('[data-do=tab-2]').click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.prompt')
  await page.keyboard.press('a')
  await page.waitForFunction(() => document.getElementById('score').innerText !== '0')
  await page.keyboard.press('Escape')
  await page.locator('[data-do=menu]').click()
  const checkpoint = await page.evaluate(() => localStorage.getItem('speng1.save'))
  assert.ok(checkpoint)
  await exerciseSandbox(page)
  await page.evaluate(async () => {
    const img = new Image()
    img.src = 'dawn.png'
    await img.decode()
  })
  assert.deepEqual(errors, [])
  for (const file of [
    'night.png',
    'dawn.png',
    'hero.png',
    'warder.png',
    'burrower.png',
    'gunner.png',
    'summoner.png',
    'king.png',
    'moth.png',
    'bolts.png',
    'eclipse.mp3',
    'moon.mp3',
    'fight.mp3',
  ]) {
    assert.ok(seen.has(file), file + ' missing')
  }
  console.log('Production preview loaded Campaign, Sandbox and music.')
} finally {
  await browser.close()
  if (errors.length) console.error(errors)
}

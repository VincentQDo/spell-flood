// Linux-only smoke test of the exact resources/app directory extracted from the ZIP.
// Playwright supplies the test harness. Nothing here runs inside the distributed game.
import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

if (process.platform !== 'linux' || process.argv.length !== 4)
  throw new Error('Usage on Linux: node desktop/check.mjs <electron> <resources/app>')
const [, , binary, appPath] = process.argv
const profile = await mkdtemp(join(tmpdir(), 'spell-desktop-test-'))
const relocated = join(profile, 'relocated', 'app')

async function launch(path, expectedSave) {
  const app = await electron.launch({
    executablePath: resolve(binary),
    args: ['--ozone-platform=headless', '--headless', '--disable-gpu', resolve(path)],
    env: { ...process.env, XDG_CONFIG_HOME: profile, HOME: profile },
    timeout: 15000,
  })
  try {
    const page = await app.firstWindow({ timeout: 10000 })
    const errors = []
    page.setDefaultTimeout(10000)
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 180))
    })
    page.on('request', (request) => {
      if (!/^(spell:|data:|blob:)/.test(request.url())) errors.push(request.url().slice(0, 180))
    })
    const click = (action) =>
      page
        .locator('[data-do="' + action + '"]:visible:not([inert] *)')
        .first()
        .click()
    const getSave = () => page.evaluate(() => localStorage.getItem('speng1.save'))
    await page.waitForSelector('#navigation [data-do=settings]')
    assert.equal(page.url(), 'spell://game/index.html')
    assert.equal(await page.title(), 'Spell Flood')
    assert.ok(
      await page.evaluate(() => window.isSecureContext && typeof window.require === 'undefined'),
    )
    const prefs = await app.evaluate(({ app, BrowserWindow }) => {
      const wc = BrowserWindow.getAllWindows()[0].webContents
      const { sandbox, contextIsolation, nodeIntegration, webSecurity } = wc.getLastWebPreferences()
      return {
        sandbox,
        contextIsolation,
        nodeIntegration,
        webSecurity,
        data: app.getPath('userData'),
      }
    })
    assert.ok(
      prefs.sandbox && prefs.contextIsolation && prefs.webSecurity && !prefs.nodeIntegration,
    )
    assert.equal(prefs.data, join(profile, 'Spell Engineer'))
    console.log('Opened', await page.locator('#version').textContent())
    if (expectedSave) {
      assert.equal(await getSave(), expectedSave)
      await click('settings')
      assert.equal(
        await page.locator('[data-do=graphics-fast]').getAttribute('aria-pressed'),
        'true',
      )
      assert.deepEqual(errors, [])
      console.log('Relocated app retained campaign save and settings after restart.')
      return
    }

    await click('settings')
    await click('graphics-fast')
    await click('back')
    await click('start')
    await page.waitForSelector('.prompt')
    await page.keyboard.press('q')
    await page.waitForSelector('.build-panel')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    await page.waitForSelector('#dash.waiting')
    await page.keyboard.press('Escape')
    await click('menu')
    const save = await getSave()
    assert.ok(save)
    const audio = await page.evaluate(async () => {
      const song = new Audio('./moon.mp3')
      song.volume = 0
      await song.play()
      await new Promise((done) => setTimeout(done, 350))
      song.pause()
      const buffer = await (await fetch('./sfx/arsenal.mp3')).arrayBuffer()
      const sample = await new AudioContext().decodeAudioData(buffer)
      return (
        song.duration > 1 &&
        song.currentTime > 0 &&
        sample.duration > 40 &&
        sample.numberOfChannels === 2
      )
    })
    assert.ok(audio)
    await click('sandbox')
    await page.waitForFunction(
      () =>
        parseInt(document.querySelector('#visibleFoes')?.textContent.replaceAll(',', ''), 10) > 0,
    )
    await page.keyboard.press('Minus')
    await page.waitForFunction(() => document.querySelector('#zoomLevel').textContent === '63%')
    const colors = await page.locator('#world canvas').evaluate((canvas) => {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      return new Set(new Uint32Array(pixels.data.buffer)).size
    })
    assert.ok(colors > 500, 'Expected rendered combat artwork')
    assert.deepEqual(errors, [])
    console.log('Battle, build, dash, pause, audio, Sandbox and zoom passed.')
    return save
  } finally {
    await app.close()
  }
}

try {
  const save = await launch(appPath)
  await cp(appPath, relocated, { recursive: true })
  await launch(relocated, save)
} finally {
  await rm(profile, { recursive: true, force: true })
}

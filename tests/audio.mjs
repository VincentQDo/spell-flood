// PREVIEW=http://127.0.0.1:3000/ node tests/audio.mjs
// node tests/audio.mjs --portable
import assert from 'node:assert/strict'
import { createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import { previewUrl } from './preview-url.mjs'

const portable = process.argv.includes('--portable')
// Serve just the standalone file, as in tests/browser.mjs. Streaming avoids
// transferring 52 MiB over the automation protocol in one message.
const documentServer = createServer((req, res) => {
  if (req.url !== '/') return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  createReadStream(new URL('../release/Spell-Flood.html', import.meta.url)).pipe(res)
})
if (portable) await new Promise((ready) => documentServer.listen(0, '127.0.0.1', ready))
const base = portable ? 'http://127.0.0.1:' + documentServer.address().port + '/' : previewUrl
const errors = []

function attachMeter() {
  // Tap the final mix in parallel. The game's original destination connection
  // stays intact. No test tone, additional audible output or game hooks.
  const meters = new Map()
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (target, output, ...args) {
    const result = connect.call(this, target, output, ...args)
    if (target === this.context.destination) {
      let meter = meters.get(target)
      if (!meter) {
        meter = this.context.createAnalyser()
        meter.fftSize = 4096
        meters.set(target, meter)
      }
      connect.call(this, meter, output)
    }
    return result
  }

  // Fail for missing samples even when another layer is still audible.
  const files = { pending: 0, decoded: 0, failed: [] }
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = function (...args) {
    const decoding = decode.apply(this, args)
    files.pending++
    decoding
      .then(
        () => files.decoded++,
        (err) => files.failed.push(err.message),
      )
      .finally(() => files.pending--)
    return decoding
  }

  async function measure(ms, size = 4096) {
    const samples = new Float32Array(size)
    for (const meter of meters.values()) meter.fftSize = size
    let peak = 0,
      power = 0,
      count = 0,
      audible = 0
    const end = performance.now() + ms
    do {
      for (const meter of meters.values()) {
        meter.getFloatTimeDomainData(samples)
        let sum = 0
        for (const value of samples) {
          peak = Math.max(peak, Math.abs(value))
          sum += value * value
        }
        const energy = sum / samples.length
        if (energy > 1e-8) audible++
        power += energy
        count++
      }
      await new Promise((resolve) => setTimeout(resolve, 16))
      // Keep the minimum reading count even if a frame stalls.
    } while (performance.now() < end || (count < 4 && performance.now() < end + 6000))
    return { peak, rms: Math.sqrt(power / count), count, audible }
  }
  window.audioTest = { measure, files }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().slice(0, 160))
  })
  page.on('requestfailed', (r) => {
    errors.push(r.failure()?.errorText + ' ' + r.url().slice(0, 160))
  })
  if (portable) {
    await page.route('**/*', (route) => {
      if (route.request().url() === base) return route.continue()
      errors.push('Unexpected portable dependency ' + route.request().url().slice(0, 160))
      return route.abort()
    })
  }
  await page.addInitScript(attachMeter)
  await page.addInitScript(() => {
    window.spellFloodFrameProbe = (visible, time, run) => {
      if (run.legion)
        window.legion = { visible, simulated: run.enemies.length, zoom: run.view.zoom }
    }
  })
  await page.goto(base)
  const click = (action) =>
    page
      .locator('[data-do="' + action + '"]:visible:not([inert] *)')
      .first()
      .click()
  const key = (name) => page.keyboard.press(name)
  const effects = page.locator('input[data-set=sfx]')
  async function listen(label, duration, silent = false, settle = 450, size = 4096) {
    // Discard button tones, audio ramps and samples left over in the FFT window.
    if (settle) await page.waitForTimeout(settle)
    const { peak, rms, count, audible } = await page.evaluate(
      ([ms, size]) => window.audioTest.measure(ms, size),
      [duration, size],
    )
    console.log(
      label,
      'peak',
      peak.toFixed(5),
      'RMS',
      rms.toFixed(5),
      'active',
      audible + '/' + count,
    )
    assert.ok(count > 1 && Number.isFinite(rms), label + ' has no usable analyser data')
    if (silent) assert.ok(peak < 1e-5, label + ' leaked audio')
    else assert.ok(rms > 1e-4 && audible >= 2, label + ' was silent')
    return peak
  }

  await click('settings')
  console.log(portable ? 'Portable' : 'Web', await page.locator('#version').textContent())
  // Music is a separate HTML media stream. Isolate the effects mix.
  await page.locator('input[data-set=music]').fill('0')
  await page.waitForFunction(() => window.audioTest.files.decoded === 4)
  await page.waitForTimeout(400)
  // Moving Effects plays the same preview click at both settings.
  await effects.fill('20')
  const quiet = await listen('Effects 20%', 350, false, 0)
  await effects.fill('80')
  const loud = await listen('Effects 80%', 350, false, 0)
  assert.ok(loud > quiet * 1.5, 'Effects slider did not increase the preview level')
  await click('soundtest')
  await effects.fill('100')
  for (const [group, count] of Object.entries({ weapons: 6, spells: 12, warnings: 3, skills: 2 })) {
    await click('samplebank-' + group)
    const pads = await page
      .locator('.test-sample:visible')
      .evaluateAll((all) => all.map((b) => b.dataset.do))
    assert.equal(pads.length, count)
    for (const id of pads) {
      await click(id)
      const meter = await page.evaluate(() => window.audioTest.measure(235))
      assert.ok(meter.peak > 0.025 && meter.peak < 0.72, id + ' peak ' + meter.peak)
      assert.equal(await page.locator('.test-sample[aria-current]').getAttribute('data-do'), id)
    }
  }
  await key('m')
  await listen('Muted preview', 320, true)
  await key('m')
  await click('preview-hero')
  await key('Escape')
  await listen('Leaving Sound test cancels follow-up pulses', 700, true)
  await effects.fill('0')
  await click('back')
  await click('start')
  await page.waitForSelector('.prompt')
  await key('Space')
  await page.waitForSelector('#dash.waiting')
  await listen('Campaign at 0%', 900, true)
  await key('Escape')
  await click('settings')
  await effects.fill('80')
  await click('back')
  await click('back')
  await page.waitForFunction(() => Number(document.querySelector('#score')?.innerText) > 0)
  await listen('Campaign combat', 2000)
  await key('Escape')
  await click('menu')

  await click('sandbox')
  await click('workshop')
  await click('crowd')
  await click('apply')
  await page.waitForFunction(
    () =>
      window.legion?.zoom === 0.75 &&
      window.legion.simulated >= 2000 &&
      window.legion.visible >= 100,
  )
  // The 2,000+ simulated enemy fixture can leave hundreds of milliseconds between
  // analyser polls on software Canvas. Look back ~340 ms per poll and
  // leave room to drain that history before measuring silence.
  await listen('Sandbox crowd combat', 4000, false, 800, 16384)
  await key('m')
  await listen('Sandbox crowd muted', 2000, true, 800, 16384)
  await key('m')
  await listen('Sandbox crowd unmuted', 4000, false, 800, 16384)
  await page.waitForFunction(() => !window.audioTest.files.pending)
  const { decoded, failed } = await page.evaluate(() => window.audioTest.files)
  assert.deepEqual(errors, [])
  assert.deepEqual(failed, [])
  assert.equal(decoded, 4)
  console.log(decoded, 'samples decoded without errors.')
} finally {
  if (portable) documentServer.close()
  await browser.close()
  if (errors.length) console.error(errors)
}

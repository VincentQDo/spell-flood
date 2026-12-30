// Offline artwork exporter, independent of the game renderer and service worker.
// Run after scripts/motion-gallery.mjs. Use --reel for the optional silent film.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
})
const root = new URL('../art/', import.meta.url)
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error(e))
  await page.route('**/*', (r) => {
    const file = new URL('.' + new URL(r.request().url()).pathname, root)
    if (!file.href.startsWith(root.href)) return r.abort()
    return r.fulfill({ path: fileURLToPath(file) })
  })
  await page.goto('http://art.test/motion/index.html?export')
  await page.evaluate(() => document.fonts.ready)
  if (process.argv.includes('--reel')) {
    await page.addScriptTag({ path: 'art/motion/sources/reel.js' })
    const frames = await page.evaluate(() => setupReel())
    mkdirSync('release', { recursive: true })
    const ffmpeg = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        '-framerate',
        '60',
        '-i',
        'pipe:0',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-threads',
        '3',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '16',
        '-movflags',
        '+faststart',
        'release/Afterglow.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const ended = once(ffmpeg, 'close')
    for (let i = 0; i < frames; i++) {
      const png = await page.evaluate((frame) => drawReel(frame).toDataURL().split(',')[1], i)
      if (!ffmpeg.stdin.write(Buffer.from(png, 'base64'))) await once(ffmpeg.stdin, 'drain')
      if (i % 240 === 0) console.log(i, '/', frames)
    }
    ffmpeg.stdin.end()
    const [code] = await ended
    if (code !== 0) throw Error('Video export failed')
    console.log('Exported', frames, 'frames')
  } else {
    const files = await page.evaluate(() => items.map((i) => i.id))
    mkdirSync('art/motion/boards', { recursive: true })
    if (new Set(files).size !== files.length) throw Error('Non-unique sheet names')
    for (const [i, name] of files.entries()) {
      if (process.env.BOARDS && !name.startsWith(process.env.BOARDS)) continue
      const encoded = await page.evaluate(
        async (i) => (await makeSheet(i)).toDataURL().split(',')[1],
        i,
      )
      writeFileSync('art/motion/boards/' + name + '.png', Buffer.from(encoded, 'base64'))
      if (i % 40 === 0) console.log(i, '/', files.length)
    }
    console.log('Exported', files.length, 'boards')
  }
} finally {
  await browser.close()
}

// Run node scripts/spell-guide.mjs [destination.png] after npm ci.
// This renders the exact reduced-motion pose used by both combat renderers.
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { chromium } from 'playwright'
import { describeSpell } from '../src/spellFusion.js'
import { spellPixels } from '../src/spellPixels.js'
import { WEAPONS } from '../src/weapons.js'

const destination = process.argv[2] ?? 'docs/spell-fusions.png'
const executablePath =
  process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1360, height: 768 } })
const sheets = []
const font = (name, file) => {
  const src = readFileSync(
    new URL('../node_modules/@fontsource/' + file + '.woff2', import.meta.url),
  ).toString('base64')
  return `@font-face{font-family:${name};src:url(data:font/woff2;base64,${src})}`
}
const ingredients = ['Ember', 'Frost', 'Chain', 'Poison']
const ids = ['ember', 'frost', 'chain', 'toxin']
function tile(weapon, mods = {}, awakened = false, surge = false) {
  const style = describeSpell({
    hero: weapon.hero,
    weapon: weapon.id,
    mods,
    awakened,
    wave: 1,
    surgeWave: surge ? 1 : 0,
  })
  sheets.push(Buffer.from(spellPixels(style)).toString('base64'))
  return '<canvas width="32" height="32"></canvas>'
}
const bodies = Object.values(WEAPONS)
  .map(
    (weapon) => `
  <article><div>${tile(weapon)}<span>›</span>${tile(weapon, {}, true)}</div>
  <strong style="color:${weapon.color}">${weapon.name}</strong></article>`,
  )
  .join('')
const recipes = Array.from({ length: 16 }, (_, mask) => {
  const mods = Object.fromEntries(ids.map((id, i) => [id, Number(!!(mask & (1 << i)))]))
  const details = ingredients.filter((_, i) => mask & (1 << i)).join(' + ')
  const name = describeSpell({ mods }).name
  return `<article>${tile(WEAPONS.longbow, mods)}<strong>${name || 'Bare arrow'}</strong><small>${details || 'No elements'}</small></article>`
}).join('')
const ranks = { ember: 1, frost: 1, chain: 1 }
const evolution = [
  ['Bare', {}],
  ['Cataclysm', ranks],
  ['Power VII', { ...ranks, power: 7 }],
  ['Pierce', { ...ranks, pierce: 1 }],
  ['Awakened', { ...ranks, pierce: 1 }, true],
  ['Unique', { ...ranks, pierce: 1, echo: 1 }, true],
  ['Surge', { ...ranks, pierce: 1, echo: 1 }, true, true],
]
  .map(
    ([name, ...options]) =>
      `<article>${tile(WEAPONS.astrolabe, ...options)}<strong>${name}</strong></article>`,
  )
  .join('')
try {
  await page.setContent(`<style>
    ${font('block', 'jersey-10/files/jersey-10-latin-400-normal')}
    ${font('body', 'space-grotesk/files/space-grotesk-latin-500-normal')}
    body{margin:0;padding:32px 48px 48px;color:#fff4cd;background:#0a1032;font:24px body}
    header{display:flex;align-items:center;justify-content:space-between;border-bottom:4px solid #474d84}
    h1,h2,strong{font:normal 46px/1 block}
    h1{font-size:78px;margin:10px 0 19px}
    h2{margin:35px 0 12px;color:#ffcf66}
    section{display:grid;gap:10px;grid-template-columns:repeat(5,1fr)}
    article{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 0;background:#181e49;border:2px solid #303969}
    article div{display:flex;align-items:center;gap:8px}
    strong{font-size:32px}
    header span,article span{color:#83f6ff}
    canvas{image-rendering:pixelated;width:88px;height:88px}
    small{font-size:17px;color:#bdcaed}
    .recipes{grid-template-columns:repeat(4,1fr)}
    .recipes canvas{width:108px;height:108px}
    .evolution{grid-template-columns:repeat(7,1fr)}
  </style>
  <header><h1>Spell Flood</h1><span>Field guide &nbsp; / &nbsp; Projectiles</span></header>
  <h2>Weapon silhouettes &nbsp; · &nbsp; Base to awakened</h2><section>${bodies}</section>
  <h2>Elemental fusions &nbsp; · &nbsp; Thistle Bow</h2><section class="recipes">${recipes}</section>
  <h2>Spell evolution &nbsp; · &nbsp; Moonwell Rod</h2><section class="evolution">${evolution}</section>`)
  await page.evaluate(async (sheets) => {
    await document.fonts.ready
    document.querySelectorAll('canvas').forEach((canvas, index) => {
      const data = Uint8ClampedArray.from(atob(sheets[index]), (c) => c.charCodeAt(0))
      canvas.getContext('2d').putImageData(new ImageData(data, 128, 32), 0, 0)
    })
  }, sheets)
  mkdirSync(dirname(destination), { recursive: true })
  await page.screenshot({ path: destination, fullPage: true })
  console.log('Saved', destination)
} finally {
  await browser.close()
}

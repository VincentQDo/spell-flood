// Run node scripts/armory-guide.mjs after npm ci. Set CHROMIUM to a local
// Chromium executable, or use Playwright's own Chromium on other platforms.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { awakeningLevels, trials } from '../src/armory.js'
import { HEROES } from '../src/heroes.js'
import { icon } from '../src/icons.js'
import { weaponIcon } from '../src/weaponArt.js'
import { WEAPONS, weaponsFor } from '../src/weapons.js'

const root = new URL('../', import.meta.url)
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
const filename = `Spell-Flood-${version}-Armory.png`
const output = fileURLToPath(new URL('release/' + filename, root))
const width = 1350

// Render entirely from local game assets without running a development server.
function dataUrl(type, file) {
  return `data:${type};base64,${readFileSync(new URL(file, root)).toString('base64')}`
}

function font(name, family, weight) {
  const folder = `node_modules/@fontsource/${family}/files`
  const src = dataUrl('font/woff2', `${folder}/${family}-latin-${weight}-normal.woff2`)
  return `@font-face { font-family: ${name}; src: url('${src}'); }`
}

const image = (name) => dataUrl('image/png', 'public/' + name + '.png')
const backgrounds = { hero: 1, ranger: 5, knightess: 3, kitsune: 5, tempest: 6 }

function card(weapon) {
  return `<article style="--weapon:${weapon.color}">
    <div class="heading">
      ${weaponIcon(weapon.id)}
      <div>
        <h3>${weapon.name}</h3>
        <small>${weapon.power} power · ×${weapon.speed} bolt speed</small>
      </div>
    </div>
    <p>${weapon.description}</p>
    <b>Awakened</b>
    <p>${weapon.surge}</p>
  </article>`
}

function row([id, hero]) {
  const backdrop = image('arena/zone' + backgrounds[id])
  const portrait = image('sprites/' + id)
  return `<section>
    <aside style="--hero:${hero.color};--place:url('${backdrop}');--portrait:url('${portrait}')">
      <div class="avatar"></div>
      <h2>${hero.name}</h2>
      <p>${hero.title}</p>
    </aside>
    ${weaponsFor(id).map(card).join('')}
  </section>`
}

function trial({ wave, pacts }, index) {
  const condition = pacts ? ` with ${pacts} ${pacts === 1 ? 'pact' : 'pacts'}` : ''
  return `<div>
    <h4>${icon('star').repeat(index + 1)}Awaken at level ${awakeningLevels[index + 1]}</h4>
    <p>Clear wave ${wave}${condition}.</p>
  </div>`
}

const sheet = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Spell Flood · The Armory · v${version}</title>
<style>
  ${font('Display', 'jersey-10', 400)}
  ${font('Body', 'space-grotesk', 500)}
  ${font('Small', 'silkscreen', 400)}
  * { box-sizing: border-box; margin: 0 }
  body { background: #0c0d21; color: #f8f5ff; font: 21px/26px Body }
  p { color: #e4e8ff }
  header {
    display: flex; align-items: center; gap: 40px; padding: 28px 39px 30px;
    background: linear-gradient(90deg, #08071a30, #080916aa 31%, #040417bb),
      url('${image('night')}') center 31%/cover;
    border-bottom: 3px solid #65568e;
  }
  canvas { width: 300px; height: auto; image-rendering: pixelated }
  h1 { font: 78px/.9 Display; color: #ffebba; text-shadow: 2px 4px 0 #301d4a }
  header span { font: 18px/1 Small; color: #a4ffef; margin-left: 22px; vertical-align: middle }
  header p { text-shadow: 1px 2px 0 #080a1b; margin-top: 6px; color: #d9e1ff }
  main { padding: 10px 32px 0 }
  section, footer {
    display: grid; grid-template-columns: 194px repeat(3, minmax(0, 1fr));
    border-top: 2px solid #373768; margin: 13px 0;
  }
  section { background: linear-gradient(90deg, #141730, #191d40) }
  aside, article { grid-row: span 4 }
  aside {
    position: relative; isolation: isolate; overflow: hidden;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
  }
  aside::before {
    content: ''; position: absolute; inset: 0; z-index: -1; image-rendering: pixelated;
    background: linear-gradient(#0b093440, transparent 36%, #100e30ec 79%, #0b0e2a),
      var(--place) 30% center/cover;
  }
  .avatar {
    width: 144px; height: 144px; background: var(--portrait) left center/800% 100%;
    image-rendering: pixelated; filter: drop-shadow(0 3px 0 #000a);
  }
  h2 { font: 48px/.93 Display; color: var(--hero); text-shadow: 2px 3px 0 #060820; margin-bottom: 4px }
  aside p { font-size: 18px; text-shadow: 1px 2px 0 #060820 }
  article {
    display: grid; grid-template-rows: subgrid; padding: 16px 20px; border-left: 2px solid #353865;
    background: linear-gradient(color-mix(in srgb, var(--weapon) 7%, transparent), transparent 72%);
  }
  .heading { display: flex; align-items: center; gap: 14px; padding-bottom: 10px }
  h3 { color: var(--weapon); font: 38px/.95 Display; text-shadow: 1px 2px 0 #0a1034 }
  .weapon-icon { width: 64px; height: 64px; filter: drop-shadow(0 3px 0 #03092580) }
  small { font: 17px/1 Body; color: #bfc9f1 }
  b {
    color: var(--weapon); font: 16px/1 Small; padding: 14px 0 7px;
    display: flex; align-items: center; gap: 11px;
  }
  b::after { content: ''; flex: 1; height: 1px; background: var(--weapon); opacity: .36 }
  footer { color: #ffce69; padding: 16px 0 10px; border-color: #6b5d65 }
  footer div { padding-left: 20px }
  footer p { font-size: 18px }
  footer h4 { font: 30px/1 Display; display: flex; align-items: center }
  footer > h4 { justify-content: center; color: #ffebbb }
  .icon { width: 16px; height: 16px; margin-right: 3px }
  .icon:last-of-type { margin-right: 10px }
</style>
<header>
  <canvas width="562" height="242"></canvas>
  <div>
    <h1>The Armory <span>Field guide · v${version}</span></h1>
    <p>Choose one weapon per hero. In Campaign, each weapon awakens at level ${awakeningLevels[0]}.<br>
       Clear a trial with that weapon to awaken it earlier on future runs.</p>
  </div>
</header>
<main>
  ${Object.entries(HEROES).map(row).join('')}
  <footer><h4>Temper trials</h4>${trials.map(trial).join('')}</footer>
</main>
</html>`

const systemChromium = '/usr/bin/chromium'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync(systemChromium) ? systemChromium : undefined),
})
try {
  const page = await browser.newPage({ viewport: { width, height: 640 } })
  await page.setContent(sheet)
  const overflow = await page.evaluate(async (url) => {
    const { logo } = await import(url)
    logo(document.querySelector('canvas'))
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (img) => img.decode()))
    return Array.from(document.querySelectorAll('section, article, .heading, p, h4'))
      .filter((el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)
      .map((el) => el.innerText)
  }, dataUrl('text/javascript', 'src/logo.js'))
  assert.deepEqual(overflow, [], 'Some field guide content exceeds its allotted space')
  assert.equal(await page.locator('.weapon-icon').count(), Object.keys(WEAPONS).length)
  mkdirSync(new URL('release/', root), { recursive: true })
  await page.screenshot({ path: output, fullPage: true })
  console.log('Wrote release/' + filename)
} finally {
  await browser.close()
}

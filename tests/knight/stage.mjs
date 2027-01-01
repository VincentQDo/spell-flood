// Create an isolated practice copy. A normal build never imports this module.
// From the repository root, run npm run build, then node tests/knight/stage.mjs.
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { Campaign } from '../../src/campaign.js'
import { verifyDeployment } from '../../scripts/verify-deployment.mjs'
import { hunt, step } from './run.mjs'

const base = resolve(process.argv[2] || 'release/knight-practice')
const replay = {}
const { row } = hunt(2104, 430, 932, replay)
const run = Campaign.loadCampaign(replay.start)
while (!run.boss && run.time < 30 && run.status === 'playing') step(run)
assert(run.boss?.approaching && Math.round(run.time * 60) === row.spawn)
const checkpoint = run.saveCampaign()
assert.equal(Campaign.loadCampaign(structuredClone(checkpoint)).wave, 3)

// Only the isolated test page gets a transient storage object. Reload always
// restores the same summon. Never replace an existing Campaign or PWA cache.
const setup = `<script>
{
  const state=new Map()
  Object.defineProperty(window,'localStorage',{value:{
    getItem:key=>state.get(key)??null,
    setItem:(key,value)=>state.set(key,String(value)),
    removeItem:key=>state.delete(key)
  }})
  localStorage.setItem('speng1.save',${JSON.stringify(JSON.stringify(checkpoint)).replaceAll('<', '\\u003c')})
  localStorage.setItem('speng1.settings','{"autoSkill":true}')
  window.offline={}
  window.addEventListener('load',()=>document.querySelector('[data-do="start"]')?.click())
}
</script>`
await verifyDeployment()
mkdirSync(base)
cpSync('dist', base + '/dist', { recursive: true })
const file = base + '/dist/index.html'
const html = readFileSync(file, 'utf8')
assert(html.includes('</head>'))
writeFileSync(
  file,
  html.replace('</head>', () => setup + '</head>'),
)
cpSync('scripts/worker.js', base + '/scripts/worker.js')
execFileSync(process.execPath, [resolve('scripts/offline.mjs')], { cwd: base })
console.log('Wave 3 practice copy', base, await verifyDeployment({ root: base + '/dist' }))

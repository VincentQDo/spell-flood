import { FINAL_WAVE } from './campaignPacing.js'

// Each route uses two lanes within the same wall-aware arc as the base
// formation. Keep route IDs separate from the one-wave formation rotation.
export const routes = {
  siege: {
    name: 'Siege',
    icon: 'rampart',
    color: '#ffa782',
    enemies: ['archer', 'gunner'],
    hint: 'Strafe across firing lines or break sight behind stone.',
    favors: ['magnify', 'velocity'],
  },
  stampede: {
    name: 'Stampede',
    icon: 'horns',
    color: '#ffda77',
    enemies: ['brute', 'bat'],
    hint: 'Sidestep the charge. Turn through the gap between flanks.',
    favors: ['agility', 'quickstep'],
  },
  corruption: {
    name: 'Corruption',
    icon: 'venom',
    color: '#d2a3ff',
    enemies: ['burrower', 'summoner'],
    hint: 'Leave purple rings. Kill the caster before they close.',
    favors: ['haste', 'power'],
  },
}

const conditions = [
  {
    id: 'crossfire',
    name: 'Crossfire',
    icon: 'rampart',
    color: '#ffa782',
    hint: 'Bows switch sides. Weave between firing lines.',
  },
  {
    id: 'breakers',
    name: 'Breakers',
    icon: 'horns',
    color: '#ffda77',
    hint: 'Ironhorns alternate flanks. Sidestep each charge.',
  },
  {
    id: 'blight',
    name: 'Blight',
    icon: 'venom',
    color: '#d2a3ff',
    hint: 'Leave purple rings or interrupt the caster.',
  },
]

const names = Object.keys(routes)
export const routeWave = (run, wave = run.wave) =>
  run.rules === 211 && wave >= 3 && wave < FINAL_WAVE && wave % 3 === 0
export const landmark = (run, wave = run.wave) =>
  run.rules === 211 && wave > FINAL_WAVE && wave % 5 === 0

// Use a local hash. No combat, loot or level RNG state enters these draws.
function roll(seed, index) {
  let n = seed ^ Math.imul(index, 0x9e3779b1)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

export function routeChoices(seed, wave) {
  // Choose an omitted route, then a different omission on each subsequent
  // draw. Even if the previous pick returns, its alternative always changes.
  let omitted = roll(seed, 1) % 3
  for (let i = 2; i <= wave / 3; i++) omitted = (omitted + 1 + (roll(seed, i) % 2)) % 3
  const pair = names.filter((_, i) => i !== omitted)
  return roll(seed, wave + 9) & 1 ? pair : pair.reverse()
}

const priorActs = (wave) => Math.min(4, Math.floor((wave - 1) / 3))

export function restoreRoutes(run, data) {
  if (data.rules !== undefined && data.rules !== 211) throw Error('Unknown campaign rules')
  if (data.rules !== 211) return
  if (!run.objectives || data.version !== 7) throw Error('Invalid campaign rules')
  const path = data.routes
  if (
    !Array.isArray(path) ||
    path.length !== priorActs(data.wave) ||
    !Array.from(path).every((id, i) => routeChoices(run.seed, 3 * (i + 1)).includes(id))
  )
    throw Error('Invalid route history')
  run.rules = data.rules
  run.routes = [...path]
}

// Direct wave starts in the balance tools skip the chest. Pick the first
// card for those skipped acts only. Loaded histories are validated first.
export function completeSkippedActs(run) {
  if (run.rules !== 211) return
  while (run.routes.length < priorActs(run.wave))
    run.routes.push(routeChoices(run.seed, (run.routes.length + 1) * 3)[0])
}

export function routeAt(run, wave = run.wave) {
  if (run.rules !== 211 || wave < 4) return null
  if (wave <= FINAL_WAVE) return run.routes[priorActs(wave) - 1] ?? null
  // Cycle a seeded permutation of all three challenges in five-wave blocks.
  const block = Math.floor((wave - FINAL_WAVE - 1) / 5)
  const order = roll(run.seed, 33)
  return conditions[((order % 3) + block * (1 + (order & 1))) % 3].id
}

export function routeDetails(id) {
  return routes[id] ?? conditions.find((item) => item.id === id)
}

function siege(plan, hunt) {
  const gun = plan.find((entry) => entry.type === 'gunner')
  const bats = plan.filter((entry) => entry.type === 'bat')
  // Keep every other bat in its original pack. On a hunt take the very
  // first slot, since reaching the kill gate never waits for the schedule.
  const first = hunt || !gun ? bats[0] : (bats.find((e) => e.time >= gun.time - 2) ?? bats[0])
  if (gun) gun.lane = -0.84
  first.type = 'archer'
  first.lane = -1.13
  if (hunt) return
  const next = bats.find((e) => e.time >= first.time + 2)
  next.type = 'archer'
  next.lane = 1.13
}

// Retiming by exchanging a pair of slots preserves the spawn cursor. Only
// the second Ironhorn can move and it cannot cross another pact trigger.
function stampede(plan, wave, hunt) {
  const side = wave % 3 === 2 ? -1 : 1
  const bows = plan.filter((e) => e.type === 'archer')
  const [first, second, third] = plan.filter((e) => e.type === 'brute')
  const lead = bows[0]
  lead.type = 'bat'
  lead.lane = side * 1.3
  if (hunt) return
  const follow = bows.find((e) => e.time >= lead.time + 2)
  follow.type = 'bat'
  follow.lane = -lead.lane
  first.lane = side * 0.62
  second.lane = -first.lane
  const imps = plan.filter((e) => e.type === 'wisp')
  const front = imps.find((e) => e.time >= first.time) ?? imps[0]
  for (const imp of imps) if (Math.abs(imp.time - front.time) < 0.45) imp.lane = first.lane
  if (side > 0) return
  const middle = imps
    .filter(
      (e, i) =>
        e.time > first.time + 1.6 &&
        e.time < third.time - 1.6 &&
        e.time - imps[i - 1]?.time < 0.2 &&
        imps[i + 1]?.time - e.time < 0.2,
    )
    .sort((a, b) => Math.abs(a.time - second.time) - Math.abs(b.time - second.time))[0]
  if (!middle) return
  for (const imp of imps) if (Math.abs(imp.time - middle.time) < 0.45) imp.lane = second.lane
  const time = middle.time
  middle.time = second.time
  second.time = time
  plan.sort((a, b) => a.time - b.time)
}

// Called once per schedule or forecast, on an unshared base plan.
export function shapePlan(plan, wave, id) {
  const hunt = wave % 3 === 0
  if (id === 'siege') siege(plan, hunt)
  else if (id === 'stampede') stampede(plan, wave, hunt)
  else if (id === 'corruption') {
    const first = plan.find((e) => e.type === (hunt ? 'bat' : 'archer'))
    first.type = hunt || wave < 8 ? 'burrower' : 'summoner'
  } else if (id === 'crossfire' || id === 'breakers') {
    let side = wave % 2 ? -1 : 1
    for (const entry of plan) {
      if (
        id === 'crossfire'
          ? entry.type === 'archer' || entry.type === 'gunner'
          : entry.type === 'brute'
      ) {
        entry.lane = side * 1.22
        side *= -1
      }
    }
  }
  return plan
}

import { encounterView } from './arrivals.js'

// A formation changes bearings only. The wave schedule still owns timing,
// enemy counts, pact triggers and the save cursor. No shared RNG draws.
export const formations = [
  { id: 'flood', name: 'The Flood', hint: 'Circle the ends of one broad front.' },
  { id: 'ring', name: 'Encirclement', hint: 'Escape through the open fourth side.' },
  { id: 'pincer', name: 'Pincer', hint: 'Slip between two closing flanks.' },
  { id: 'stampede', name: 'Stampede', hint: 'Step sideways as the Ironhorns charge.' },
  { id: 'hunt', name: 'Hunting Party', hint: 'Turn away from the Duskwings on your flank.' },
  { id: 'arrows', name: 'Arrow Rain', hint: 'Strafe across the archers’ firing lines.' },
  { id: 'swarm', name: 'The Swarm', hint: 'Kite tight groups toward open ground.' },
]

export function formationFor(seed, wave) {
  let choice = 0
  // Skip the previous pattern while new units unlock. From wave six on,
  // rotate through the entire roster with a seed-specific stride.
  for (let n = 2; n <= Math.min(wave, 5); n++) {
    const count = n === 2 ? 4 : n === 3 ? 5 : 6
    choice = (choice + 1 + ((Math.imul(seed ^ n, 2654435761) >>> 8) % (count - 1))) % count
  }
  if (wave >= 6) choice = (choice + (wave - 5) * (1 + ((seed >>> 0) % 6))) % formations.length
  return formations[choice]
}

export function bearing(run, entry) {
  const { type, x, y, time } = entry
  const original = Math.atan2((y - 360) / 322, (x - 640) / 616)
  // Spawn bosses ahead of a moving hero. Their direction is decided
  // once and the edge marker stays with them if Orin turns away.
  if (type === 'knight' || type === 'king') {
    return run.player.moving ? Math.atan2(run.player.dy, run.player.dx) : original
  }
  if (run.rewards?.legacy) return original
  // The opening Flood can be entirely behind a moving player. Send one
  // scout per group from ahead, without turning or boosting existing foes.
  // The first scheduled spawn precedes the first movement input.
  if (run.wave === 1 && run.formation.id === 'flood' && run.player.moving && type === 'wisp') {
    const previous = run.schedule[run.spawnIndex - 2]
    if (run.spawnIndex === 2 || (previous && time - previous.time > 0.5))
      return Math.atan2(run.player.dy, run.player.dx)
  }
  // A pair of opposing lanes cannot use the axis perpendicular to a
  // blocked wall. Rotate them together, then fan them along adjacent edges
  // if the player has reached a corner.
  const v = encounterView(run)
  const wallX = v.x < 480 ? 1 : v.x + v.w > run.world.width - 480 ? -1 : 0
  const wallY = v.y < 480 ? 1 : v.y + v.h > run.world.height - 480 ? -1 : 0
  const axis =
    wallX || wallY ? Math.atan2(wallY, wallX) : (((run.seed + 3 * run.wave) % 8) * Math.PI) / 4
  const arc = wallX && wallY ? 0.34 : wallX || wallY ? 0.73 : 1
  const pack = Math.floor(time / 2)
  const side = run.spawnIndex % 2 ? 1 : -1
  const spread = arc * Math.sin(original * 3 + run.spawnIndex * 1.8)
  if (entry.lane !== undefined) return axis + entry.lane * arc + 0.11 * spread
  switch (run.formation.id) {
    case 'ring':
      return axis + (((pack % 3) - 1) * arc * Math.PI) / 2 + 0.4 * spread
    case 'pincer':
      return axis + (side * arc * Math.PI) / 2 + 0.25 * spread
    case 'stampede':
      return axis + (type === 'brute' ? 0 : 0.36 * spread)
    case 'hunt':
      return axis + (type === 'bat' ? 1.4 * arc : 0) + 0.45 * spread
    case 'arrows':
      return axis + (type === 'archer' || type === 'gunner' ? 0.19 : 0.85) * spread
    case 'swarm':
      return axis + arc * (pack % 2 ? 0.79 : -0.79) + 0.21 * spread
    default:
      return axis + 1.13 * spread
  }
}

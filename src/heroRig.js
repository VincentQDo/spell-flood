// Assembled from the original pixel art at its native density. All moving
// joints use the same ground pivot, even when a character is levitating.
import { piece } from './heroPieces.js'
import { FOOT_X, FOOT_Y, panel } from './heroPixels.js'
import { wield } from './heroEquipment.js'

const { sin, cos, abs, round, PI, max, min } = Math
const tau = 2 * PI
const clamp = (x, a, b) => min(b, max(a, x))
const ease = (t) => t * t * (3 - 2 * t)
const rise = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1))
const hump = (t, a, b, c) => rise(t, a, b) * (1 - rise(t, b, c))
const floating = (hero) => hero === 'hero' || hero === 'kitsune'

function ribbon(d, x, y, width, height, phase, breeze, palette) {
  for (let i = 0; i < width; i++) {
    const t = i / width
    const yy = round(y + t * (2 - breeze * 6) + t * 2.2 * sin(phase - i * 0.44))
    const h = round(height * (1 - t * 0.48))
    const xx = x - i
    d.line(xx, yy, xx, yy + h, palette[0])
    d.line(xx, yy, xx, yy + h - 1, palette[1])
    d.dot(xx, yy, palette[2])
    if (i > width - 4) d.dot(xx, yy + 1, palette[3])
  }
}

function cape(d, x, y, hero, b, wind, back) {
  const { line, dot } = d
  const color = hero === 'knightess' ? '01234' : '00123'
  const trail = round(9 + wind * 5)
  for (let i = -trail; i <= 8; i++) {
    const width = (8 - i) / (trail + 8)
    const top = y + 3 + width * 4
    const bottom = y + 12 - round(width * wind * 5 + sin(b + i * 0.68) * 1.2)
    const u = round(x + i - (back ? 0 : 5))
    line(u, top, u, bottom, color[0])
    line(u, top, u, bottom - 2, color[1 + Math.floor(((i + 20) % 6) / 2)])
    dot(u, bottom - 1, hero === 'knightess' ? 'c' : '4')
  }
}

// At heel strike the boot is out in front. Scroll it backward at constant speed
// until toe-off. Hermite return matches that same velocity at BOTH ends, so a
// running foot doesn't reverse direction in one sample around a contact.
export function stride(t, run) {
  const stance = run ? 0.34 : 0.54
  const phase = t - Math.floor(t)
  const step = run ? 9.5 : 5.5
  if (phase < stance) {
    const f = phase / stance
    return {
      reach: step * (1 - 2 * f),
      lift: 0,
      toe: 1.55 * (1 - rise(f, 0, 0.24)) - 1.2 * rise(f, 0.75, 1),
      heel: 2.4 * rise(f, 0.66, 1),
    }
  }
  const u = (phase - stance) / (1 - stance)
  const l = (1 - stance) / stance
  const extension = ease(u) + l * u * (1 - u) * (2 * u - 1)
  const flex = sin(PI * u) ** 2
  return {
    reach: step * (2 * extension - 1),
    lift: (run ? 9 : 5.7) * flex * (1.05 + 0.35 * cos(PI * u)),
    toe: -1.2 + 2.75 * rise(u, 0.16, 0.92),
    heel: 2.4 * (1 - rise(u, 0.1, 0.6)),
  }
}

function boots(d, x, y, hero, phase, travel, run, dash, side, depth, fallen) {
  const armored = hero === 'knightess'
  const steel = armored ? 'I' : 'h',
    trim = armored ? 'M' : 'k'
  for (const s of [-1, 1]) {
    const foot = travel ? stride(phase / tau + (s === -1 ? 0.5 : 0), run) : null
    const step = foot ? foot.reach / 2 : 0
    const raised = foot ? foot.lift / 2 : 0
    const tx = round(FOOT_X + s * (side > 0.95 ? 2 : 4) + step * side + dash * s * 3)
    const ty = round(FOOT_Y - raised + depth * step * 0.48 - dash * (s === 1 ? 2 : 5))
    const ankle = ty - 3
    d.line(x + 4 * s, y + 9 - fallen, tx, ankle, armored ? 'J' : '1', 2)
    d.line(tx - 2, ankle - 1, tx + 1, ankle - 1, steel, 1)
    d.line(tx - 2, ankle, tx + 1, ankle, trim)
    d.line(tx - 2, ty - 1, tx + 2, ty - 1, steel, 1)
    d.line(
      tx - 2,
      ty - round((foot?.heel || 0) / 2),
      tx + 3,
      ty - round((foot?.toe || 0) / 2),
      armored ? 'H' : 'g',
    )
    d.dot(tx, ty - 2, armored ? 'e' : 'j')
    d.dot(tx + 1, ty - 2, armored ? 'f' : 'k')
    if (hero === 'tempest') d.line(tx - 2, ankle, tx + 1, ankle, 'q')
  }
}

// Each piece remains recognizable when the held weapon crosses the body.
function insignia(d, x, y, weapon, phase) {
  const { line, oval, dot, star } = d
  switch (weapon) {
    case 'astrolabe':
      star(x, y, 'D', 2)
      break
    case 'sundial':
      oval(x, y, 4, 4, 'c')
      oval(x, y, 3, 3, 'e')
      oval(x + 1, y - 1, 3, 3, '2')
      dot(x - 1, y + 2, 'f')
      break
    case 'rift':
      for (let i = 0; i < 3; i++) line(x + i * 2, y, x - 3 + i * 2, y - 5 + i, 'p', 1)
      line(x - 3, y - 5, x + 1, y, 's')
      break
    case 'longbow':
      d.stamp(x - 5, y - 6, piece.feathers)
      break
    case 'briartrap':
      for (let i = 0; i < 5; i++) oval(x + 3 * sin(i * 1.257), y + 3 * cos(i * 1.257), 2, 2, '4')
      oval(x, y, 2, 2, 'p')
      dot(x - 1, y - 1, 's')
      break
    case 'hawk':
      for (let i = 0; i < 3; i++) {
        line(x, y + i, x - 7 + i, y - 6 + i * 3, 'c', 1)
        line(x, y + i, x - 7 + i, y - 6 + i * 3, 'e')
      }
      break
    case 'maul':
      d.stamp(x - 7, y - 6, piece.wing)
      break
    case 'bulwark':
      line(x - 5, y - 4, x, y + 2, 'e', 1)
      line(x, y + 2, x + 4, y - 4, 'd', 1)
      oval(x, y, 2, 2, 'M')
      dot(x - 1, y - 1, 'f')
      break
    case 'glaive':
      for (let i = 0; i < 2; i++) {
        line(x - 6 + i * 2, y - 6 - i, x - 5 + i * 2, y + i, 'e', 1)
        line(x - 5 + i * 2, y + i, x + 1, y + i, 'd')
      }
      break
    case 'fan':
      d.stamp(x - 3, y - 3, piece.flower)
      break
    case 'lantern':
      oval(x, y, 3, 3, 'B')
      oval(x, y, 2, 2, 'D')
      line(x, y + 2, x + sin(phase) * 2, y + 6, 'e')
      star(x, y, 'F')
      break
    case 'bell':
      for (let i = 0; i < 3; i++) {
        line(x - 2 * i, y, x - 2 * i, y + 1 + i, 'p')
        oval(x - 2 * i, y + 3 + i, 1, 1, 'e')
      }
      break
    case 'tonfa':
      d.stamp(x - 2, y - 2, piece.knot)
      break
    case 'drum':
      oval(x, y, 4, 4, 'c')
      oval(x, y, 3, 3, 'e')
      oval(x, y, 2, 2, '2')
      star(x, y, 'r', 1)
      break
    case 'needle':
      for (let i = 0; i < 3; i++) line(x, y + i, x - 6 - i, y - 4 + i * 2, 'r')
      star(x - 4, y - 3, 's')
      break
  }
}

function head(d, actor, x, y, id, phase, wind, back, side) {
  const { line, dot, stamp, oval } = d
  switch (actor) {
    case 'hero':
      if (!back) stamp(x - 8, y - 3, piece.face)
      else oval(x, y + 1, 9, 6, '1')
      stamp(x - 9, y + 3, piece.scarf)
      stamp(x - 12, y - 16, piece.hat)
      stamp(x - 7, y + 5, piece.pin)
      insignia(d, x - 7, y - 6, id, phase)
      break
    case 'ranger':
      stamp(x - 10, y - 14, piece.hood)
      if (back) {
        oval(x + 1, y - 4, 9, 8, '1')
        oval(x, y - 5, 8, 7, '2')
        oval(x - 1, y - 6, 7, 5, '3')
        line(x - 5, y - 9, x - 1, y - 7, '4')
        line(x - 5, y - 2, x + 2, y + 1, '1')
        line(x - 2, y - 1, x + 4, y - 2, '4')
      } else stamp(x - 13, y - 6, piece.ear)
      insignia(d, x - 10, y - 10, id, phase)
      stamp(x - 10, y - 9, piece.gem)
      break
    case 'knightess':
      ribbon(d, x, y - 18, 19, 7, phase, wind - 0.5, '1235')
      oval(x, y - 15, 3, 3, 'd')
      stamp(x - 10, y - 14, piece.helm)
      if (back) {
        oval(x + 1, y - 1, 8, 6, 'J')
        oval(x, y - 3, 7, 5, 'K')
        line(x - 6, y - 5, x + 3, y - 6, 'M')
        line(x - 7, y + 1, x + 7, y + 1, 'd')
        line(x - 6, y + 2, x + 6, y + 2, 'b')
      }
      insignia(d, x - 7, y - 6, id, phase)
      break
    case 'kitsune':
      stamp(x - 10, y - 18, piece.mask)
      if (back) {
        oval(x + 2, y - 3, 8, 8, '3')
        oval(x + 2, y - 5, 8, 6, '4')
        line(x - 3, y - 7, x - 1, y - 8, '5')
        line(x + 1, y - 8, x + 4, y - 7, '6')
        line(x - 4, y - 4, x + 1, y - 2, '5')
        line(x, y + 1, x + 4, y - 2, '4')
      }
      insignia(d, x - 8, y - 6, id, phase)
      break
    case 'tempest':
      stamp(x - 10, y - 12, piece.band)
      if (back) {
        oval(x, y - 2, 9, 6, '1')
        line(x - 7, y - 6, x + 8, y - 6, 'd', 1)
        line(x - 7, y - 5, x + 7, y - 5, 'c')
        line(x - 6, y + 1, x + 2, y + 2, '2')
      }
      stamp(x - 15, y - 19 + round(sin(phase) * 0.8), piece.hair)
      insignia(d, x - 7, y - 5, id, phase)
      break
  }
  // Turn the mask as well as the silhouette. The three-quarter view keeps
  // each original sprite's painted face.
  if (!back && (side > 0.95 || side < 0.05)) {
    const center = side > 0.95 ? 5 : 0
    const v =
      actor === 'hero'
        ? y + 1
        : actor === 'kitsune' || actor === 'ranger'
          ? y - 3
          : actor === 'tempest'
            ? y - 2
            : y - 1
    const shine =
      actor === 'ranger' ? '56' : actor === 'kitsune' ? 'qr' : actor === 'tempest' ? 'qs' : 'ef'
    for (let i = -1; i <= 1; i++) line(x - 4, v + i, x + 8, v + i, '@')
    for (const sign of [-1, 1]) {
      const eye = x + center + sign * (center ? 2 : 3)
      line(eye, v - 1, eye, v + 1, shine[0])
      line(eye + 1, v - 1, eye + 1, v + 1, shine[0])
      line(eye, v, eye + 1, v, shine[1])
    }
    if (center) dot(x + 9, v + 1, 'd')
    else line(x - 7, v - 1, x - 7, v + 1, actor === 'kitsune' ? '4' : '1')
  }
  if (back) {
    if (actor === 'hero') line(x - 5, y + 2, x + 6, y + 1, '2')
    if (actor === 'kitsune') {
      line(x - 2, y - 4, x + 3, y - 5, '5')
      line(x + 3, y - 5, x + 3, y - 1, '5')
      d.star(x + 1, y - 2, 'p', 1)
    }
    if (actor === 'tempest') {
      line(x - 5, y - 1, x + 4, y - 1, '2')
      line(x - 5, y - 3, x + 1, y - 3, '3')
    }
    if (actor === 'knightess') line(x - 1, y - 7, x + 1, y, 'e')
  }
}

function robes(d, actor, x, y, phase, wind, back, dash) {
  const { stamp, line } = d
  switch (actor) {
    case 'hero':
      ribbon(d, x - 4, y + 5, 17, 4, phase, wind, 'uvwy')
      ribbon(d, x - 6, y + 8, 13, 3, phase + 2.3, wind * 0.8, 'uvwx')
      stamp(x - 10, y + 3, piece.robe)
      if (back) {
        line(x - 6, y + 4, x - 4, y + 12, '2', 2)
        line(x - 4, y + 11, x + 5, y + 11, '3', 1)
      }
      break
    case 'ranger':
      if (!back) cape(d, x, y, actor, phase, wind, back)
      stamp(x - 16, y - 8, piece.quiver)
      stamp(x - 9, y - 2, piece.jerkin)
      if (back) cape(d, x, y, actor, phase, wind, back)
      break
    case 'knightess':
      if (!back) cape(d, x, y, actor, phase, wind, back)
      stamp(x - 9, y - 2, piece.plate)
      if (back) cape(d, x, y, actor, phase, wind, back)
      break
    case 'kitsune':
      stamp(x - 17 + round(sin(phase)), y - 13 + round(2 * cos(phase)) + dash * 5, piece.tailUp)
      stamp(x - 21, y - 7 + round(2 * cos(phase + 0.9)) - wind * 2, piece.tailMid)
      stamp(x - 22, y + 1 + round(1.6 * cos(phase + 1.8)) - wind * 4, piece.tailLow)
      stamp(x - 9, y - 1, piece.kimono)
      break
    case 'tempest':
      ribbon(d, x - 5, y - 5, 16, 4, phase, wind, '1235')
      ribbon(d, x - 7, y + 4, 13, 3, phase + 2, wind, '1235')
      stamp(x - 9, y - 2, piece.gi)
      break
  }
}

// Two short accents trail the contact point, painted into the same cell.
// Their lifetime is tied to the stride. There are no extra emitters to pool.
function trail(d, actor, side, depth, t) {
  for (let i = 0; i < 2; i++) {
    const age = (t + 0.5 * i) % 1
    const spread = 6 + 21 * age
    const x = FOOT_X - round(side * spread + (i ? 1 : -1) * (1 - side) * 10)
    const y = FOOT_Y - round(depth * spread * 0.5 + 2 * age + (floating(actor) ? 4 : 0))
    const mid = age > 0.17 && age < 0.65
    if (actor === 'hero') d.star(x, y, mid ? 'D' : '5', mid ? 2 : 0)
    if (actor === 'kitsune') {
      d.dot(x, y, 'p')
      if (mid) {
        d.line(x, y - 1, x + 1, y - 1, 'q')
        d.dot(x + 1, y - 2, '6')
      }
    }
    if (actor === 'tempest') {
      d.dot(x, y, 'p')
      if (mid) {
        d.line(x, y, x + 3, y - 2, 'q')
        d.line(x + 1, y - 2, x + 5, y - 4, 's')
      }
    }
    if (actor === 'ranger') {
      d.dot(x, y, '4')
      if (mid) {
        d.line(x, y - 1, x + 2, y - 2, '5')
        d.dot(x + 1, y, '3')
      }
    }
    if (actor === 'knightess') {
      d.dot(x, y, 'c')
      if (mid) {
        d.dot(x + 1, y, 'e')
        d.dot(x - 1, y - 2, 'k')
      }
    }
  }
}

function pose(actor, weapon, action, face, t, release, beat, calm) {
  const direction = (PI * face) / 4
  const side = abs(cos(direction)),
    depth = sin(direction),
    back = depth < -0.25
  const run = action === 'Run',
    travel = run || action === 'Walk'
  const phase = calm && floating(actor) && travel ? 0 : t * tau
  const dash = action === 'Dash' ? hump(t, -0.05, 0.35, 1.1) : 0
  const hurt = action === 'Hurt' ? hump(t, -0.08, 0.27, 0.88) : 0
  const raised = action === 'Victory' ? rise(t, 0.06, 0.6) : 0
  const fallen = action === 'Kneel' ? rise(t, 0, 0.84) : 0
  const skill =
    action === 'Skill'
      ? 0.58 + 0.35 * cos(phase * (actor === 'hero' || actor === 'tempest' ? 3 : 1))
      : 0
  const attack = action === 'Technique' || action === 'Attack'
  const prep = attack ? hump(t, 0, release * 0.6, release) : 0
  const hit = attack ? hump(t, release * 0.63, release, 1) : 0
  const wind = travel ? (run ? 1 : 0.5) : dash
  const lift =
    actor === 'hero'
      ? 3.8 + 1.7 * cos(phase) + 1.3 * wind
      : actor === 'kitsune'
        ? 3.8 + 1.8 * sin(phase) + 0.55 * sin(2 * phase) + wind
        : actor === 'knightess'
          ? 0.9 * abs(sin(phase)) - 0.64 * prep
          : actor === 'ranger'
            ? 1.8 * abs(sin(phase)) + (run ? 0.8 : 0)
            : 2.3 * abs(sin(phase)) + 0.82 * sin(phase)
  const lean =
    side * (wind * (actor === 'tempest' ? 4 : 2) + 3 * hit - 2 * prep + dash * 2 - hurt * 3)
  const x = FOOT_X + round(lean)
  const y =
    FOOT_Y -
    15 -
    round(
      (floating(actor) ? lift : travel ? lift : 0.8 * cos(phase)) +
        dash * 3 +
        skill * 3 +
        raised * 2 -
        fallen * 6 -
        hurt * 2 -
        prep +
        hit,
    )
  const stride = travel ? sin(phase) : 0
  const cx = x + round(side * (1.35 + hit + dash) + stride * 0.5 - depth * 0.55)
  const cy = y + round(hurt + fallen * 2 + dash + depth * 1.1)
  const left = {
    x: x - (actor === 'hero' ? 11 : 9) - round(stride * 1.7),
    y: y + 6 + round(stride * 1.5 - 3 * skill),
  }
  const right = {
    x: min(FOOT_X + 18, x + 14 + round(side + hit * 2 - prep * 2 + stride)),
    y: y + 6 + round(2 * depth + stride - 6 * prep - 5 * raised - 3 * skill - 2 * hit - 2 * dash),
  }
  if (weapon === 'longbow' || weapon === 'maul') right.x += 2
  if (weapon === 'fan' || weapon === 'sundial' || weapon === 'bulwark' || weapon === 'briartrap') {
    right.x += 3
    right.y += weapon === 'bulwark' ? 2 : 0
  }
  let angle =
    (weapon === 'fan' ? 0.27 : 0.07) +
    0.08 * sin(phase) +
    0.22 * wind +
    0.48 * hit -
    0.4 * prep +
    fallen * 0.86
  // A full strike follows the selected octant. Tilt the pole or the drawn
  // bow into the actual swing, using a shallow arc at three-quarter angles.
  const bearing = Math.asin(depth)
  if (actor === 'ranger') angle = 0.06 * stride + 0.85 * bearing * hit - 0.24 * prep
  if (actor === 'knightess')
    angle =
      weapon === 'bulwark'
        ? 0.12 * hit - 0.2 * prep
        : 0.1 + 0.09 * stride - 0.5 * prep + (1.41 + bearing) * hit + 0.82 * fallen
  if (actor === 'tempest')
    angle = 0.16 - 0.37 * prep + hit * (1.41 + bearing) + 0.08 * stride + 0.8 * fallen
  if (attack) {
    right.x -= round((1 - side) * 6 * hit)
    right.y += round(6 * depth * hit)
  }
  if (weapon === 'tonfa' || weapon === 'drum') {
    if (weapon === 'tonfa' && beat % 2 === 0) {
      left.x += round(6 * hit)
      left.y -= round(2 * hit)
      right.x -= round(3 * hit)
    }
    if (weapon === 'drum') left.x += round(6 * hit)
  }
  return {
    x,
    y,
    cx,
    cy,
    phase,
    wind,
    dash,
    side,
    depth,
    back,
    travel,
    run,
    fallen,
    angle,
    hit,
    left,
    right,
  }
}

export function paintHero(
  actor,
  id,
  action,
  face,
  t,
  release = 0.5,
  beat = 1,
  calm = false,
  looks,
) {
  const flip = face >= 3 && face <= 5
  const d = panel(actor, flip, looks?.eclipse)
  const m = pose(actor, id, action, face, t, release, beat, calm)
  const {
    x,
    y,
    cx,
    cy,
    phase,
    wind,
    dash,
    side,
    depth,
    back,
    travel,
    run,
    fallen,
    angle,
    hit,
    left,
    right,
  } = m
  const { line, stamp, oval, dot } = d
  if ((travel || dash) && !calm) trail(d, actor, side, depth, t)
  if (!floating(actor)) boots(d, x, y, actor, phase, travel, run, dash, side, depth, fallen)
  robes(d, actor, x, y, phase, wind, back, dash)
  if (actor === 'hero' && looks?.eclipse) {
    // A crescent stitched through the hem follows the same bob as the robe.
    for (let i = -9; i <= 9; i++) {
      const edge = y + 13 - round((i * i) / 20)
      line(x + i, y + 5, x + i, edge - 1, i % 4 ? '1' : '2')
      dot(x + i, edge, 'D')
      if (Math.abs(i) < 7) dot(x + i, edge - 1, 'F')
    }
    d.star(x, y + 8, 'E', 2)
  }
  head(d, actor, cx, cy, id, phase, wind, back, side)
  const hand = actor === 'knightess' ? 'K' : actor === 'tempest' ? '3' : 'i'
  const cloth = actor === 'hero' ? '2' : actor === 'kitsune' ? '4' : '1'
  line(x + 6, y + 5, right.x, right.y, '#', 2)
  line(x + 6, y + 5, right.x, right.y, cloth, 1)
  line(x + 6, y + 4, right.x - 1, right.y - 1, 'd')
  line(x - 5, y + 6, left.x, left.y, cloth, 2)
  if (actor === 'hero') stamp(left.x - 2, left.y - 4, piece.sleeve)
  if (actor === 'ranger') stamp(left.x - 2, left.y - 6, piece.archerArm)
  if (actor === 'knightess') {
    stamp(left.x - 3, left.y - 5, piece.pauldron)
    stamp(x + 4, y + 2, piece.pauldron)
  }
  if (actor === 'kitsune') stamp(left.x - 2, left.y - 5, piece.foxSleeve)
  wield(d, id, right.x, right.y, angle, calm ? 0 : t, hit, left, looks, action, calm)
  if (id !== 'bulwark' && id !== 'drum') {
    oval(right.x, right.y, 3, 3, '#')
    oval(right.x, right.y, 2, 2, hand)
    line(right.x - 2, right.y - 1, right.x + 1, right.y - 1, 'd')
    dot(right.x - 1, right.y - 1, 'f')
    dot(right.x + 1, right.y + 1, 'h')
  }
  if (actor === 'tempest') stamp(left.x - 4, left.y - 4, piece.gauntlet)
  return {
    ...d.finish(),
    grip: [flip ? 2 * FOOT_X - right.x : right.x, right.y],
    ground: FOOT_Y,
    floating: floating(actor),
  }
}

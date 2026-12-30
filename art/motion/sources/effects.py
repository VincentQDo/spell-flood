"""Generate Spell Flood's combat motion strips. Python 3.10+, Pillow 10.1+.

Run python3 -B art/motion/sources/effects.py from the workspace. All positions
are in local pixel space (+Y down). No source images or fonts are required.
"""
from __future__ import annotations
from io import BytesIO
from math import sin, cos, pi, tau
from pathlib import Path
import json
import sys

ART = Path(__file__).resolve().parents[2]
OUT = ART / 'motion'
sys.path.insert(0, str(ART / 'moonwell/sources/effects'))

import forge as F
from forge import (alpha, bez, clamp, ease, leaf, path, petal, ring, roll, v,
                   arc, bone, fire, ice, mint, rose, ruby, smoke, sun, venom,
                   violet, water)


class Field(F.Canvas):
    """Hold the same forked lightning branches across subframes. Endpoints
    follow the targets, but the current ripples along each local segment."""

    def __init__(self, size, phase):
        super().__init__(size)
        self.phase = phase
        self.channel = 0

    def crack(self, z, b, p, seed=1, wiggle=.12, k=2):
        self.channel += 1
        r = roll(71 * self.channel)
        delta = b - z
        normal = 1j * delta * wiggle
        ps = [z]
        for j in range(1, 7):
            ripple = sin(2.34 * self.phase - j + r.uniform(0, pi))
            offset = (-1) ** j * r.uniform(.48, .74) + ripple * .54
            ps.append(z + delta * j / 7 + normal * offset)
        ps.append(b)
        for j, side in ((2, 1), (5, -1)):
            tip = ps[j] + delta * .19 + side * normal * (1.3 + .48 * cos(self.phase + j))
            self.line([ps[j], ps[j] + delta * .09, tip], p[2])
        self.streak(ps, p, k)


def flecks(c, t, palette, kind, count=15):
    """Secondary motion after contact. Each piece has a fixed launch angle,
    mass, and spin. Frames can be rendered in any order with no state."""
    r = roll(count + 32)
    for j in range(count):
        a = tau * j / count + r.uniform(-.15, .15)
        u = clamp((t - r.uniform(.03, .32)) / r.uniform(.48, .76))
        size = r.uniform(1.3, 4.3) * sin(u * pi) ** .56
        spin = r.uniform(-2.6, 2.6)
        reach = r.uniform(32, 51)
        p = palette[j % len(palette)]
        if size < .35:
            continue
        z = v(a, 11 + (reach - 11) * ease(u), .76)
        if kind == 'coal':
            z += complex(sin(j + 3 * u) * 3, -15 * u)
            c.flame(z, size * 1.54, size * .7, p, sin(a + 4 * t))
        elif kind == 'metal':
            z += 1j * (27 * u ** 2 - 19 * u)
            F.basalt(c, z, size, p, a + 2 * spin * u)
            c.dot(z - size * .71j, p[4])
        elif kind == 'glass':
            z += 14j * u ** 2
            c.shard(z, a + spin * u, size * 1.51, size * .54, p)
        elif kind == 'silk':
            z += complex(5 * sin(tau * u + a), 17 * u ** 2)
            leaf(c, z, a + spin * u, size * 1.35, p)
        elif kind == 'current':
            z *= v(.34 * u, 1)
            c.line([z * (1 - size * .09), z], p[3])
            c.star(z, size, p, a + spin * u)
        else:
            z += complex(6 * sin(3 * u + a), -12 * u)
            c.star(z, size, p, a + spin * u)


MATERIALS = {
    F.thermal: ((fire, ice), 'current'), F.shatter: ((ice, water), 'glass'),
    F.conduction: ((arc, venom), 'current'), F.flashover: ((fire, sun), 'coal'),
    F.refract: ((rose, ice, mint), 'glass'), F.rift: ((violet, ice), 'star'),
    F.nova: ((ice, ice, water), 'glass'), F.chain: ((sun, bone), 'metal'),
    F.thunder: ((ice, arc), 'current'), F.feather: ((fire, sun), 'coal'),
    F.briar: ((mint, venom), 'silk'), F.skate: ((ice, water), 'glass'),
    F.coal: ((fire, smoke), 'metal'), F.blossom: ((sun, rose), 'silk'),
    F.shieldbreak: ((bone, smoke, ruby), 'metal', 34),
    F.eclipse: ((sun, rose, violet), 'silk', 38),
    F.grounding: ((ice, mint, arc), 'current', 35),
    F.ashking: ((fire, ruby, sun), 'coal', 40),
    F.antlers: ((mint, sun), 'silk'), F.harvest: ((violet, sun), 'glass'),
    F.moonwell: ((ice, sun), 'star'), F.blessing: ((sun, mint), 'star'),
    F.blood: ((ruby, rose), 'current'), F.rarity: ((water, ice), 'glass'),
    F.unique: ((sun, violet), 'star'), F.arcane: ((arc, rose), 'current'),
    F.freezer: ((ice, water), 'glass'), F.scatter: ((rose, mint, sun, arc), 'glass'),
}


def impact(fn, frame, n):
    loop = fn in F.LOOPS
    t = frame / (n if loop else n - 1)
    phase = (8 if loop else 7) * t
    c = Field(128, phase)
    fn(c, phase)
    if fn in MATERIALS:
        flecks(c, t, *MATERIALS[fn])
    # Release the last few glints into the ground rather than holding a ghost.
    opacity = 255 if loop else F.end(phase) * (1 - .82 * clamp((t - .83) / .17))
    return c.finish(opacity)


def spark(index, frame, n):
    t = frame / n
    c = Field(24, t * 6)
    F.dust(c, t * 6, index)
    # The bright head and softer satellite orbit in opposite directions.
    # This also gives the smallest two-colour chips visible sub-pixel motion.
    palette = (fire, ice, mint, rose, violet, sun)[index // 8]
    a = tau * t + index * 2.4
    for side in (-1, 1):
        theta = side * a + pi * .33 * side
        z = v(theta, 8 + 1.25 * sin(2 * a), .92)
        c.dot(z, alpha(palette[3 + (side > 0)], 150 + side * 94 * sin(a)))
    return c.finish()


def skill(fn, phase):
    c = Field(128, phase)
    fn(c, phase)
    if fn == F.deflect:
        flecks(c, phase / 16, (sun, fire), 'current', 9)
    if fn == F.astral:
        flecks(c, phase / 15, (violet, ice), 'star', 12)
    if fn == F.lightning:
        # Each volley throws a different number of electrical after-arcs.
        u = (phase % 7) / 7
        for j in range(2 + int(phase // 7)):
            theta = j * 2.4 + phase * .64
            z = v(theta, 28 + 19 * ease(u), .7)
            c.blade(bez(z * .52, z * (.88 - .44j), z), 2 * (1 - u), mint)
            c.star(z, 4 - 3 * u, ice)
    if fn in (F.foxrose, F.foxice):
        # Petals stay buoyant, icicles fall outward. Preserve the mask.
        for j in range(7):
            t = (phase / 16 + j / 7) % 1
            a = j * 2.4 + sin(t * pi) * .28
            z = v(a, 24 + t * 24) + 1j * (8 if fn == F.foxice else -8) * t
            size = sin(t * pi) * 5
            if size < .6:
                continue
            if fn == F.foxrose:
                petal(c, z, a + 4 * t, size, rose)
            else:
                c.shard(z, a - .5 * t, size * 1.2, size * .48, ice)
    return c.finish()


# Timeline helpers. Keep every pulse anchored at the original gameplay time.
def steps(count, duration):
    return [round(duration * (i + 1) / count, 4) - round(duration * i / count, 4)
            for i in range(count)]


def save(rows, key, frames, ms, title, note, loop=False, origin=(.5, .5), preview=None):
    w, h = frames[0].size
    n = len(frames)
    assert len(ms) == n and n * w <= 4096 and key not in rows
    assert all(frame.size == (w, h) and frame.getbbox() for frame in frames), key
    if len({frame.tobytes() for frame in frames}) != n:
        raise ValueError(f'Duplicate frames in {key}')
    dest = OUT / f'{key}.png'
    dest.parent.mkdir(parents=True, exist_ok=True)
    strip = BytesIO()
    F.pack(frames, n).save(strip, 'PNG')
    if not dest.exists() or dest.read_bytes() != strip.getvalue():
        dest.write_bytes(strip.getvalue())
    rows[key] = dict(w=w, h=h, n=n, ms=[round(d, 4) for d in ms], origin=list(origin),
                     loop=loop, title=title, note=note,
                     previewFrame=n // 3 if preview is None else preview)


def cast_timing(hero, count, fps):
    # Ten cells per Raik volley. Third contact is shorter by 50ms.
    if hero == 'Raik':
        return [35] * 20 + [30] * 10
    return steps(count * 2, count * 1000 / fps)


def existing(rows):
    for j, (_, _, items) in enumerate(F.SECTIONS, 1):
        for k, (fn, title, note, fps, preview) in enumerate(items, 1):
            key = f'effects/strips/fx-{j}{k}-{F.slug(title)}'
            boss = j == 5 and k <= 4
            n = 32 if boss else 24
            frames = [impact(fn, i, n) for i in range(n)]
            duration = 870 if boss else 8000 / fps
            save(rows, key, frames, steps(n, duration), title, note, fn in F.LOOPS,
                 preview=round(preview * n / 8))

    for hero, _, _, clips, count, fps, _, _, _ in F.HERO:
        for fn, name, note, preview, _ in clips:
            key = f'effects/strips/skill-{hero.lower()}-{F.slug(name)}'
            ms = cast_timing(hero, count, fps)
            frames = [skill(fn, sum(ms[:i]) * fps / 1000) for i in range(len(ms))]
            if fn == F.lightning:
                note = 'Three ten-frame arcs strike in sync with the Tempest volleys.'
            save(rows, key, frames, ms, f'{hero} / {name}', note,
                 fn in (F.sunward, F.foxice, F.foxrose),
                 preview=round(preview * len(ms) / count))

    for j, (category, names) in enumerate(F.DUST):
        for k, name in enumerate(names.split('|')):
            i = j * 8 + k
            key = f'effects/particles/px-{i + 1:02}-{F.slug(name)}'
            frames = [spark(i, frame, 18) for frame in range(18)]
            save(rows, key, frames, steps(18, 500), name, f'{category} particle.', True)


# Dash. The gameplay impulse travels 182 units in 160ms, followed by 140ms
# of invulnerability. Bake the trail at the departure point with an eastern
# heading. The renderer rotates this single sprite into the actual direction.
DASHES = {
    'orin': ('Astral slip', 'Twin star wakes unravel into constellations.', violet),
    'briar': ('Bramble flight', 'A fletched arrow unfurls an arch of barbed shoots.', mint),
    'valka': ('Solar advance', 'A sun lance pushes through two split shield arcs.', sun),
    'yuzu': ('Petal step', 'Twin tails cross, scattering petals and flakes of ice.', rose),
    'raik': ('Thunder cut', 'A braided channel of lightning splits into rising sparks.', ice),
}


def path_dust(c, hero, t, progress):
    r = roll(62)
    for j in range(32):
        x = r.uniform(0, .95)
        side = (-1) ** j
        y = r.uniform(2, 11)
        lift = r.uniform(7, 19)
        speed = r.uniform(18, 28)
        size = r.uniform(1.5, 4.5)
        u = clamp((t - x * .53) / .57)
        if x > progress or u == 1:
            continue
        s = size * sin(pi * u) ** .52
        z = complex(-56 + 117 * x - speed * u, side * (y + lift * u))
        if z.real < -74 or s < .36:
            continue
        if hero == 'orin':
            c.star(z, s, arc if j % 3 else sun, u * 1.3)
        elif hero == 'briar':
            leaf(c, z, side * (.7 + u * 3), s * 1.2, venom if j % 3 else mint)
        elif hero == 'valka':
            c.shard(z, side * -.35, s, s * .4, fire if j % 3 else sun)
        elif hero == 'yuzu':
            if j % 2:
                petal(c, z, 4 * u + j, s * 1.35, rose)
            else:
                c.star(z, s, ice, -3 * u)
        elif hero == 'raik':
            c.streak([z - 2 * s + side * 1j, z], ice if j % 2 else arc, 1, .83)


def dash(hero, t):
    c = Field(160, t * 6)
    lead = clamp((t + .033) / .54)
    tail = clamp((t - .31) / .73) ** 1.22
    power = 1 - clamp((t - .5) / .52)
    x0, x1 = -56 + 117 * tail, -56 + 117 * lead
    length = x1 - x0
    center = (x0 + x1) * .5
    c.glow(center, max(12, length * .62), DASHES[hero][2], 92 * power, .35)
    path_dust(c, hero, t, lead)

    if hero == 'orin':
        for side, ink in [(-1, arc), (1, violet)]:
            orbit = path(48, lambda u: complex(
                x0 + length * u, side * sin((u * .96 - t * .7) * tau) * (9 + 6 * u)))
            c.blade(orbit, 3.8 * power, ink)
            c.glow(orbit[-1], 16, ink, 175)
            c.star(orbit[-1], 9 * power, sun, t * pi)
            for j in range(1, 4):
                z = orbit[j * 11]
                c.star(z, (2 + j) * power, ink, .84)
        c.blade([x0 - 9, center, x1 + 5], 1.85 * power, ice)
        c.shard(x1, 0, 9 * power, 5 * power, violet)
    elif hero == 'briar':
        c.streak([x0 - 5, x1], mint, 2, power)
        for side in (-1, 1):
            vine = bez(x0 - 5 + 8j * side, center + 36j * side, x1 - 2, 42)
            c.blade(vine, 2.8 * power, mint)
            for j in range(5):
                z = vine[4 + 8 * j]
                a = side * (.56 + .4 * sin(t * 7 + j))
                if j % 2:
                    leaf(c, z, a + pi * .65 * side, 8 * power, venom)
                else:
                    c.shard(z, a, 6 * power, 2.5 * power, mint)
            c.blade(bez(x1 - 21 + side * 13j, x1 + side * 10j, x1 + 10), 4 * power, venom)
        c.shard(x1, 0, 13 * power, 5 * power, mint)
    elif hero == 'valka':
        # Back-facing chevrons echo the crossguard of the moving sun lance.
        for j in range(4):
            x = x0 + length * (.07 + .24 * j)
            for side in (-1, 1):
                z = x + side * 7j
                c.blade(bez(z - 14 + side * 11j, z + 3j * side, z + 6), 3 * power, fire)
        c.blade([x0 - 12, center, x1 + 8], 5.2 * power, sun)
        for side in (-1, 1):
            guard = bez(x1 - 16 + side * 28j, x1 + 5 + side * 20j, x1 + 7)
            c.blade(guard, 4.5 * power, sun)
            c.star(guard[8], 6 * power, fire, .75)
        c.star(x1 - 8, 10 * power, sun, aspect=1.6)
    elif hero == 'yuzu':
        for side, ink in [(-1, ice), (1, rose)]:
            for j in range(3):
                tail_curve = path(40, lambda u: complex(x0 - 7 * j + (length + 7 * j) * u,
                    side * (sin(4 * u + 5 * t) * 11 + 6 * j * (1 - u) + 4)))
                c.blade(tail_curve, (5.1 - j) * power, ink)
            z = tail_curve[-1]
            c.flame(z, 9 * power, 6 * power, ink, side * .4, -pi / 2)
            c.star(z, 4 * power, ink)
    elif hero == 'raik':
        for side in (-1, 1):
            c.crack(x0 - 9 + side * 8j, x1 - 3 + side * 3j, ice, wiggle=.11, k=2)
            z = center + side * 4j
            c.crack(z - 9, z + 17 + side * 16j, arc, wiggle=.17, k=1)
        c.blade([x0, center, x1 + 12], 3 * power, ice)
        bolt = [x1 - 8 - 23j, x1 + 3 - 3j, x1 - 4 + 2j, x1 + 7 + 23j]
        c.streak(bolt, arc, 3, power)
        c.star(x1, 8 * power, ice, .37)
    return c.finish(235 * clamp((1 - t) / .45)).crop((0, 40, 160, 120))


AURAS = {
    'orin': ('Celestial dial', 'Three satellites mark successive Starfall pulses.'),
    'briar': ('Grove circle', 'Five shoots coil inward, then shed leaves at the rain strike.'),
    'valka': ('Heliostat', 'Golden plates orbit between the Sunward pulses.'),
    'yuzu': ('Twin orbit', 'Rose and frost spirits leave a wreath of falling blossoms.'),
    'raik': ('Storm relay', 'Charged nodes throw arcs to the next pair of conductors.'),
}


def aura(hero, t):
    c = Field(96, t * 9)
    turn = tau * t
    opacity = 212
    if hero == 'orin':
        u = (3 * t) % 1
        radius = 35 + 5 * sin(pi * u)
        for j in range(3):
            a = tau * j / 3 + turn * .56
            c.blade(ring(0, radius, 1, a - 1.65, a), 2.7, arc)
            c.blade(ring(0, 31, 1, -a, -a + .99), 1.6, violet)
            c.star(v(a, radius), 7 - 3 * u, sun, a)
            for k in range(4):
                b = -a + .22 * k
                c.shard(v(b, 28), b, 3.5 - k * .48, 1.3, violet)
        opacity *= clamp((1 - t) * 5)
    elif hero == 'briar':
        shoot = clamp((t - .6875) * 3.2)
        for j in range(5):
            a = tau * j / 5 + t * .77
            r = 39 - 9 * ease(t) + 10 * shoot
            stem = bez(v(a - 1.18, r), v(a - .35, r + 12), v(a, r))
            c.blade(stem, 2.1, mint)
            for k in range(3):
                z = stem[k * 6 + 6] + v(a, 5 * shoot)
                leaf(c, z, a + (k % 2) * 1.82 - t * .33,
                     (2.4 + 4 * ease(t * 1.28)) * (1 - shoot), venom if k % 2 else mint)
            c.star(stem[-1], 3 + 3 * sin(pi * t), sun)
        opacity *= clamp((1 - t) * 5)
    elif hero == 'valka':
        for j in range(6):
            a = j * pi / 3 + turn / 6
            r = 37 + 1.8 * sin(turn)
            plate = [v(a + da, r + dr) for da, dr in
                     [(-.39, 0), (-.31, 3), (0, 5), (.31, 3), (.39, 0), (0, -2)]]
            c.poly(plate, alpha(fire[2], 162))
            c.line(plate + plate[:1], sun[3])
            c.shard(v(a, r), a, 5, 2, sun)
            c.star(v(a, r + 1), 4 - 2 * sin(turn), sun)
    elif hero == 'yuzu':
        for side, ink in ((0, rose), (1, ice)):
            a = turn + pi * side
            tail = path(36, lambda u: v(a + 2.6 * (u - 1), 35 + 3 * sin(2 * a + u * pi)))
            c.blade(tail, 2.4, ink)
            c.glow(tail[-1], 14, ink, 204)
            c.flame(tail[-1], 8, 5, ink, .62, a)
            c.star(tail[-1], 4, ink)
            for j in range(1, 7):
                z = tail[36 - 5 * j] + v(a - .33 * j, 2.5 * sin(turn + j))
                if side == 0:
                    petal(c, z, a - .22 * j, 6 - .55 * j, rose)
                else:
                    c.shard(z, a + .4 - .22 * j, 6 - .55 * j, 2, ice)
    elif hero == 'raik':
        u = (t % .35) / .35
        for j in range(6):
            a = j * pi / 3 - turn * .46
            q = v(a, 33 + 5 * sin(u * pi))
            if j % 2 == 0:
                c.crack(q, v(a + pi / 3, 36), ice, wiggle=.15, k=1)
            c.shard(q, a, 8 - 3 * u, 3, arc)
            c.star(q, 6 - 4 * u, ice)
        opacity *= clamp((1 - t) * 6)
    return c.finish(opacity)


# Phase-change crests. Keep a clear window at the center for the boss, and
# sweep material-specific accents around that window for the full 735ms pose.
CRESTS = {
    'oath': ('Oathbreaker / Splintered aegis', 'Four rune shields close around the oath stones.'),
    'eclipse': ('Eclipse Moth / Occultation', 'A fan of wings opens beneath a travelling moon.'),
    'wyrm': ('Thunder Wyrm / Storm coils', 'Electric currents jump between the twin spines.'),
    'ash': ('Ash King / Furnace crown', 'The crown rises in a ring of molten obsidian.'),
}


def crest(boss, t):
    c = Field(144, t * 8)
    u = ease(t)
    pulse = sin(pi * t) ** .58
    if boss == 'oath':
        for j in range(4):
            a = j * pi / 2 + pi / 4 + .82 * u
            r = 56 - 7 * pulse
            scale = .6 + .4 * pulse

            def point(x, y):
                return v(a, 1) * (r + complex(x, y) * scale)

            # Riveted steel quadrants with a chipped inner edge.
            plate = [point(x, y) for x, y in (
                (9, 0), (2, 24), (-4, 22), (-7, 10), (-4, 6), (-8, 0),
                (-6, -12), (-4, -22), (2, -24))]
            c.poly(plate, smoke[0])
            c.poly(plate[:3] + [point(-2, 0)], smoke[1])
            c.poly([plate[-1], plate[0], point(-2, 0), plate[-2]], smoke[2])
            c.line(plate + plate[:1], sun[2], 2)
            c.line([plate[-1], plate[0], plate[1]], sun[5])
            for side in (-1, 1):
                c.line([point(0, 18 * side), point(4, 3 * side)], sun[3])
                c.star(point(-2, 15 * side), 3, sun)
            c.shard(point(1, 0), a, 7, 4, ruby)
            c.star(point(3, 0), 4, ruby)
            b = a + pi / 4
            c.blade(ring(0, r + 8, 1, b - .31, b + .31), 2.4, fire)
            c.shard(v(b, r + 2), b, 10, 4, sun)

    elif boss == 'eclipse':
        for side in (-1, 1):
            for j in range(9):
                a = (0 if side == 1 else pi) + side * (j - 4) * .302 * (.77 + .23 * pulse)
                q = v(a, 42 + 4 * sin(t * tau + .42 * j))
                b = a + side * (.28 + .36 * sin(pi * t))
                petal(c, q, b, 14 + 7 * sin(j * 1.25 + t * pi), rose if j % 2 else violet)
                c.star(q, 3.4, sun)
        c.line(ring(0, 42), alpha(sun[3], 200))
        for j in range(3):
            a = tau * j / 3 - t * 3.7
            c.blade(ring(0, 58, 1, a, a + 1.55), 2, sun)
            q = v(a + 1.55, 58)
            c.dot(q, violet[0], 5)
            c.blade(ring(q, 5, 1, a, a + 4.7), 2.1, sun)
            c.star(q + v(a, 5), 5, rose)

    elif boss == 'wyrm':
        for side in (-1, 1):
            a = t * 4.1 + side * pi / 2
            trail = path(52, lambda q: v(a + 2.6 * (q - 1), 51 + 5 * sin(q * tau - t * 7)))
            c.blade(trail, 4.7, mint)
            for j in range(9):
                q = trail[5 * j + 7]
                b = a + 2.6 * ((5 * j + 7) / 52 - 1)
                c.shard(q, b + .65, 5 + .65 * j, 2 + .26 * j, ice if j % 2 else mint)
            for j in range(3):
                c.crack(trail[j * 16], trail[j * 16 + 16], ice, wiggle=.085, k=1)
            c.star(trail[-1], 7 * pulse, ice)
            c.crack(trail[-1], v(a + pi - 2.6, 51), arc, k=2)

    elif boss == 'ash':
        for j in range(14):
            a = tau * j / 14 + .39 * u
            q = v(a, 46 + 2 * cos(j + t * 5))
            h = 13 + 5 * sin(t * 10 + j) + 2 * cos(t * 6 - j)
            c.glow(q, 24, fire, 185)
            c.flame(q, h, 8, fire, .66 * sin(j + t * 6), a + pi / 2)
            if j % 2:
                c.shard(q * 1.1, a, 10, 4, sun)
            else:
                F.basalt(c, q, 7, smoke, a + t)
                c.shard(q, a, 5, 2, ruby)
        for j in range(7):
            a = tau * j / 7 + .39 * u
            c.blade(ring(0, 42, 1, a, a + tau / 7), 2.8, fire)
            c.star(v(a, 42), 4 * pulse, sun)

    palette = {'oath': sun, 'eclipse': rose, 'wyrm': ice, 'ash': fire}[boss]
    for j in range(28):
        a = tau * j / 28 + u * .83
        q = v(a, 60 + 6 * sin(2 * a + t * 7))
        c.star(q, 1.74 + 1.51 * cos(3 * a - t * 7), palette)
    return c.finish(236 * clamp(t * 4) * clamp((1 - t) * 4))


def new_art(rows):
    for name, _, _, _, count, fps, _, _, _ in F.HERO:
        hero = name.lower()
        title, note, _ = DASHES[hero]
        frames = [dash(hero, i / 18) for i in range(18)]
        save(rows, 'effects/motion/dash-' + hero, frames, steps(18, 300),
             f'{name} / {title}', note, origin=(24 / 160, .5), preview=9)
        title, note = AURAS[hero]
        ms = cast_timing(name, count, fps)
        frames = [aura(hero, sum(ms[:i]) / sum(ms)) for i in range(len(ms))]
        save(rows, 'effects/motion/aura-' + hero, frames, ms, f'{name} / {title}', note,
             loop=hero in ('valka', 'yuzu'))
    for boss, (title, note) in CRESTS.items():
        frames = [crest(boss, (i + 1) / 29) for i in range(28)]
        save(rows, 'effects/motion/crest-' + boss, frames, steps(28, 735), title, note,
             preview=14)


def main():
    rows = {}
    existing(rows)
    new_art(rows)
    (OUT / 'effects.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(rows)} combat clips, {sum(row["n"] for row in rows.values())} frames.')


if __name__ == '__main__':
    main()

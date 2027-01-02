"""Spell Flood · boss choreography, rendered from Moonwell's joint / ink sources.

Run with Python 3.10+ and Pillow. Uses no input artwork or frame interpolation.
Output stays on the same 144-square stage and keeps each action's original time.
"""
import json
import sys
from math import sin, cos, pi, tau, radians
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1]
MOONWELL = OUT.parent / 'moonwell'
sys.dont_write_bytecode = True
sys.path.insert(0, str(MOONWELL / 'sources' / 'bosses'))
from paint import surface, outline, cherry, gilt
import knight as K, moth as M, dragon as W, king as A

C = 72
N = 2 * C
COUNT = 28
ARRIVE, MOVE, WIND, PRIMARY, SPECIAL, CHANGE, RECOVER, DEFEAT = range(1, 9)
FIRE, STORM, ROSE, SUN = K.flame, W.bolt, A.ghost, gilt
PURPLE = ['#49126f', '#832fa3', '#ab48f6', '#d476ff', '#f1c6ff', '#fffefa']

# Palette primitives from Moonwell's rituals.py


def spark(d, x, y, k, P):
    d.line((x - k + 1, y, x + k - 1, y), P[2])
    d.line((x, y - k, x, y + k), P[3])
    if k >= 3:
        d.line((x - 1, y, x + 1, y), P[4])
        d.line((x, y - 2, x, y + 2), P[4])
    d.point((x, y), P[5])


def orb(d, x, y, r, P):
    for color, n in ((P[0], r + 2), (P[2], r + 1), (P[3], r), (P[4], max(1, r - 2)), (P[5], max(0, r - 4))):
        d.ellipse((x - n, y - n, x + n, y + n), color)
    d.point((x - r//2, y - r//2), P[5])


def arc(d, x, y, r, h, start, end, P, width=3):
    a = [(x + round(cos(start + (end - start)*i/60)*r), y + round(sin(start + (end - start)*i/60)*h)) for i in range(61)]
    d.line(a, P[1], width + 1)
    d.line(a[5:], P[3], width)
    d.line(a[24:], P[5], 1)
    return a[-1]


def lightning(d, p, q, t, P=STORM, k=5):
    x, y = p
    u, v = q
    z = max(abs(x - u), abs(y - v)) or 1
    seg = [p]
    for i in range(1, 8):
        pulse = (1 if i%2 else -1)*(k*0.45 + k*0.55*((t + 2*i)%5)/4)
        seg.append((round(x + (u - x)*i/8 - (v - y)*pulse/z), round(y + (v - y)*i/8 + (u - x)*pulse/z)))
    seg.append(q)
    d.line(seg, P[1], 3)
    d.line(seg, P[4])
    mid = seg[3]
    d.line((mid, (mid[0] + 3, mid[1] - 4), (mid[0] + 5, mid[1] - 3), (mid[0] + 7, mid[1] - 6)), P[3])
    spark(d, *q, 2, P)


def part(im, size, pivot, target, angle, draw):
    """Render an articulated layer around its joint. Angles turn clockwise."""
    layer, d = surface(size)
    draw(d)
    dst = (int(target[0] - pivot[0]), int(target[1] - pivot[1]))
    if angle:
        layer = layer.rotate(-angle, center=pivot, resample=Image.Resampling.NEAREST)
    im.alpha_composite(layer, dst)


def slash(d, p, angle, span, r, P, side=1):
    x, y = p
    def polar(deg, rad):
        q = deg*pi/180
        return (x + round(rad*sin(q)), y - round(rad*cos(q)))
    for j in range(3):
        u = [polar(angle - side*span*i/52, r - j*2 - (i//18)) for i in range(53)]
        d.line(u, P[2 - j//2], width=2)
        d.line(u[:35 - j*5], P[4 - j])
        if not j:
            d.line(u[:20], P[5])
    for i in range(9):
        pos = polar(angle - side*(i + 1)*span/10, r + 3 + i%4)
        d.point(pos, P[3 + i%3])


def smooth(t, start=0, end=1):
    x = min(1, max(0, (t - start) / (end - start)))
    return x*x*(3 - 2*x)


def between(start, end, t):
    return tuple(a + (b - a)*t for a, b in zip(start, end))


def polar(x, y, radius, angle, aspect=1):
    return round(x + radius*cos(angle)), round(y + radius*sin(angle)*aspect)


def choreography(clip, u, neutral, stance, strike, special, demise, flourish):
    """All paths share three landmarks. A charge ends its backswing at stance,
    its follow-through at strike and comes back to neutral on recovery."""
    if clip ==  MOVE:
        return neutral
    if clip ==  ARRIVE:
        return between(flourish, neutral, smooth(u, 0.1, 0.99))
    if clip ==  WIND:
        # Raise quickly, brace, then push into the last few degrees.
        return between(neutral, stance, 0.8*smooth(u, 0, 0.65) + 0.2*smooth(u, 0.58, 1))
    if clip ==  PRIMARY:
        # Start a little farther back, cut, overshoot and settle.
        t = -0.055*sin(pi*smooth(u, 0, 0.24)) + 1.045*smooth(u, 0.145, 0.775) - 0.045*smooth(u, 0.78, 1)
        return between(stance, strike, t)
    if clip ==  SPECIAL:
        return between(neutral, special, sin(pi*u)**0.8)
    if clip ==  CHANGE:
        return between(neutral, flourish, smooth(u, 0, 0.47)*(1 - smooth(u, 0.52, 1)))
    if clip ==  RECOVER:
        return between(strike, neutral, smooth(u))
    return between(neutral, demise, smooth(u, 0, 0.54))


def embers(d, x, y, t, wind, rise, P, count):
    """Drift in a plumed wake with a staggered lifetime per fleck."""
    for j in range(count):
        f = (t + j*0.618)%1
        if f < 0.06 or f > 0.95:
            continue
        px = x + round(wind*f + sin(j*2.4 + 6*f)*(1 + 3*f))
        py = y - round(rise*f*f) + j%5 - 2
        if (j%4 == 0 and f < 0.7):
            spark(d, px, py, 2, P)
        else:
            d.line((px, py, px - round(wind/13), py + round(rise*f/8)), P[4 - int(3*f)])


def oath(clip, u, effects=True):
    """Counter-moving pauldrons, two planted boots, shield and sword."""
    im, d = surface(N)
    a = tau*u
    t = round(u*8)%4
    # Stride, vertical bounce, lean, blade angle, wrist, guard, visor.
    rest = (0, 0, 1, 0, 0, 0, 0)
    if clip == MOVE:
        rest = (4*sin(a), -2*sin(a)**2, 1 + sin(a), 9*sin(a), -4*sin(a)**2,
              -3*sin(a), -5*sin(a))
    stance = (-4, 3, -5, -60, -23, 11, -12)
    strike = (2, 3, 4, 104, -2, -4, 6)
    special = (-3, 2, 3, 27, -6, 12, -5)
    demise = (0, 9, -5, 128, 10, -6, -28)
    crown = (3, -4, -1, -14, -14, -5, -9)
    stride, bob, lean, sword, lift, shield, angle = choreography(
        clip, u, rest, stance, strike, special, demise, crown)
    if clip == RECOVER:
        lift += 9*sin(pi*u)
        angle += 7*sin(a)
    if clip == PRIMARY:
        lift -= 7*sin(pi*smooth(u, 0.26, 0.68))
        bob -= 5*sin(pi*smooth(u, 0.22, 0.84))
    s, bob, lean, lift, shield = map(round, (stride, bob, lean, lift, shield))
    x = C - 28
    y = C - 28 + bob
    # Cape on the back leg and boots, pinned to the shoulder line.
    for j in range(27):
        xx = x + 3 + j
        top = y + 21 + max(0, 10 - j)
        end = y + 46 - j%6 - (j%3 == 0)*2
        bend = round((j/28 - 1)*(9 + lean*2 + sin(a + j/4)*6))
        d.line((xx + lean, top, xx + bend, end), cherry[0 if j > 12 else 1], 2)
        if j%7 < 2:
            d.line((xx + lean, top, xx + bend - 1, end - 2), cherry[2 if j < 15 else 1])
    K.sabaton(d, x + 28 + s, C + 11 + min(0, s))
    K.sabaton(d, x + 14 - s, C + 11 + min(0, -s))
    x += lean
    K.torso(d, x + 12, y + 19)
    K.pauldron(d, x + 29, y + 17 + lift//4)
    K.gauntlet(d, x + 33, y + 30 + lift//3)
    blade = (x + 46 + round(lift*0.18), y + 34 + lift)
    d.line((x + 35, y + 24, blade[0] - 3, blade[1] + 3), K.steel[1], 9)
    d.line((x + 35, y + 24, blade[0] - 3, blade[1] + 3), K.steel[3], 5)
    d.line((x + 35, y + 22, blade[0] - 3, blade[1] + 1), K.steel[5])
    part(im, 56, (28, 28), (x + 25, y + 24), angle, lambda g:K.visor(g, 14, 8))
    K.pauldron(d, x + 7 + shield//2, y + 17 - shield//4)
    bx = x + 6 + shield
    by = y + 29 - max(shield, 0)//2
    K.shield(d, bx, by)
    if effects and clip == PRIMARY:
        k = sin(pi*smooth(u, 0.19, 0.97))
        if k > 0.02:
            slash(d, blade, sword, 145*k, 29, FIRE)
            # Sparks shear away tangentially from the edge.
            for j in range(15):
                f = (u - 0.23 - 0.022*j)/0.44
                if not 0 < f < 1:
                    continue
                th = radians(-148 + 9*j)
                p = polar(blade[0], blade[1], 26 + 8*f, th + f*0.65)
                d.line([p, polar(*p, 4*(1 - f), th + pi*0.5)], SUN[5 - round(4*f)])
    part(im, 64, (32, 32), blade, sword, lambda g:K.sword(g, 32, 32, t))
    if not effects:
        return im
    tip = polar(*blade, 24, radians(sword - 90))
    if clip not in (ARRIVE, DEFEAT):
        embers(d, *tip, u*2, -7, 10, FIRE, 5)
    if clip in (WIND, PRIMARY):
        glow = smooth(u, 0.09, 0.91) if clip == WIND else 1 - smooth(u, 0, 0.35)
        if glow > 0.05:
            spark(d, bx + 8, by + 7, 1 + round(5*glow), SUN)
            spark(d, *tip, 2 + round(3*glow), FIRE)
            embers(d, bx + 8, by + 7, u*2, -9, 20, SUN, round(10*glow))
    elif clip == SPECIAL:
        for j in range(3):
            f = (u - j*0.12)/0.76
            if not 0 < f < 1:
                continue
            r = round(7 + 28*f)
            p = arc(d, bx + 8, by + 7, r*0.67, r, pi + f, pi + f + tau*sin(pi*f), SUN, 2)
            spark(d, *p, 3, FIRE)
    return im


def eclipse(clip, u):
    """Forewings lead, hindwings follow. The two halves flex independently."""
    im, d = surface(N)
    a = tau*u
    t = round(u*4)%4
    rest = (0, -0.09, 0.99, 0.12, 0.99)
    if clip == MOVE:
        rest = (3*sin(a), -0.09 + 0.47*sin(a), 0.99 - 0.19*abs(sin(a)), 0.22*sin(a + 0.58), 0.91 + 0.08*cos(a))
    stance = (-6, 0.9, 0.48, -0.27, 0.45)
    strike = (7, -0.61, 1.35, 0.07, 1.23)
    special = (-5, -0.22 + 0.29*cos(2*a), 1.13, 0.26*sin(a), 1.15)
    demise = (11, 0.78, 1.19, -0.31, 0.71)
    crown = (-8, -0.5, 1.28, -0.06, 1.25)
    bob, pitch, span, lower, wide = choreography(clip, u, rest, stance, strike, special, demise, crown)
    if clip == PRIMARY:
        lower += 0.36*sin(pi*smooth(u, 0.29, 0.92))
    if clip == RECOVER:
        lower -= 0.31*sin(pi*u)
    b = C - 40 + round(bob)
    attack = clip in (WIND, PRIMARY, SPECIAL)
    for side in (-1, 1):
        half, g = surface(C, N)
        twist = 0.055*side*sin(a)
        M.lower(g, 0, b, attack, lower + twist, wide)
        M.fore(g, 0, b, attack, pitch - twist + (0.07 if attack else 0), span)
        M.torso(g, t, b, attack)
        M.mask(g, t, b, attack)
        p = M.wing(g, pitch - twist, span, b)[0]
        M.star(g, *p(34, 15), round(3 + cos(2*a + side)), 'f')
        if attack:
            M.star(g, *p(18, 35), 3, 'T')
        if side ==  - 1:
            half = half.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        im.alpha_composite(half, (0 if side ==  - 1 else C, 0))
    if clip == MOVE:
        for j in range(9):
            f = (u + j*0.618)%1
            spark(d, *polar(C, C + 22*f, 29 + 9*f, j*2.4 + f, 0.6), 1 + round(sin(pi*f)), PURPLE)
    if clip == WIND:
        for side in (-1, 1):
            th = side*pi*0.5 + a
            r = 51 - 33*smooth(u)
            x, y = arc(d, C, C + bob, r, r*0.78, th, th + 2, ROSE, 1)
            spark(d, x, y, 3, SUN)
    if clip == PRIMARY:
        # Splayed strands with a bright bead travelling down each thread.
        for j in range(-5, 6):
            f = (u - 0.24 - 0.047*abs(j))/0.52
            if not 0 < f < 1:
                continue
            def silk(z):
                return (C + round(j*(2 + 10*z) + 3*sin(pi*z)), C + round(-12 + z*(72 - abs(j)*5)))
            for k in range(1, 11):
                z = max(0, f - 0.037*k)
                d.line([silk(z), silk(min(1, z + 0.037))], PURPLE[5 - k//2])
            spark(d, *silk(f), 1 + round(4*sin(pi*f)), SUN)
    if clip == SPECIAL:
        for j in range(7):
            th = j*tau/7 + a
            r = 15 + 43*sin(pi*u)
            x, y = arc(d, C, C, r, r*0.82, th - 0.74, th, PURPLE, 2)
            spark(d, x, y, 2 + round(4*sin(pi*u)), SUN if j%2 else ROSE)
    return im


def tempest(clip, u):
    """Wing wrists flap out of phase with the chest. Arc discharge follows jaw."""
    im, d = surface(N)
    a = tau*u
    t = round(4*u)%4
    rest = (0, 0, 0, 2, 0, 0, -1)
    if clip == MOVE:
        rest = (3*sin(a), 10*sin(a + 0.31) - 3, 7*sin(a), 5*sin(a*2 + 0.54),
              -7*sin(a), 2*sin(a + 0.18), 3*sin(a - 0.33))
    stance = (-4, -14, -7, 8, -27, -4, -6)
    strike = (6, 12, 8, -3, 23, 5, 7)
    special = (0, 11*sin(a*2), 4, 3, 7*sin(a), 0, 5)
    demise = (8, 20, -8, -9, 33, 8, -1)
    crown = (-6, -5, 8, 5, -18, -4, 5)
    bob, wing, flare, sway, head, jolt, reach = choreography(
        clip, u, rest, stance, strike, special, demise, crown)
    b, tail, jolt, reach = map(round, (bob, sway, jolt, reach))
    charged = clip in (WIND, PRIMARY, SPECIAL)
    # Every part is rendered on the same 144-pixel footprint.
    class Pivot:
        def __init__(self, g):
            self.g = g
        def xy(self, pts):
            if isinstance(pts[0], (tuple, list)):
                return [(x + 24, y + 24) for x, y in pts]
            return [z + 24 for z in pts]
        def __getattr__(self, key):
            return lambda xy, *args, **kwargs:getattr(self.g, key)(self.xy(xy), *args, **kwargs)
    g = Pivot(d)
    W.membrane(g, False, 0, b, charged, wing - 1.75*sin(a), flare)
    W.membrane(g, True, 0, b, charged, wing + 1.75*sin(a), flare)
    W.tail(g, 0, b, charged, tail)
    W.forearm(im, 79 + reach, 65 + b - reach//2, True, charged)
    W.underbelly(g, 0, b)
    W.forearm(im, 47 - reach, 64 + b + reach//3, False, charged)
    pivot = (C + 1, C - 6 + b + jolt)
    part(im, 108, (54, 54), pivot, head, lambda q:W.head(q, 37, 31, t, charged))
    mouth = polar(*pivot, 9, radians(head) + 0.7)
    if clip == WIND:
        for j in (-1, 1):
            target = (C + j*round(35 + 8*cos(a)), C - 23 - round(7*sin(a)))
            lightning(d, mouth, target, u*24 + j, k=2 + u*3)
        orb(d, *mouth, 1 + round(5*u), STORM)
    if clip == PRIMARY:
        # The three branches fan out like a trident at the apex of the dive.
        for j in (-1, 0, 1):
            f = smooth(u, 0.15, 0.62)
            endpoint = (C + round((26 + 24*j)*f), C + round((55 - 8*j)*f))
            if 0.19 < u < 0.93:
                lightning(d, mouth, endpoint, u*31 + j, k=2 + 4*sin(pi*u))
                spark(d, *endpoint, 3, STORM)
        if u < 0.85:
            orb(d, *mouth, round(6*(1 - smooth(u, 0.2, 0.85))), STORM)
        for j in range(15):
            f = (u - 0.45 - j*0.013)/0.34
            if 0 < f < 1:
                p = polar(C + 25, C + 43, 21*f, j*2.4, 0.7)
                spark(d, *p, 1 + round(2*sin(pi*f)), STORM)
    if clip == SPECIAL:
        for side in (-1, 1):
            p = (C + side*(28 + reach), C + 12 + b)
            q = (C + side*round(42 + 13*cos(a)), C + round(43*sin(a)))
            lightning(d, p, q, u*32 + side)
            spark(d, *q, round(2 + 3*sin(pi*u)), SUN)
            if 0.26 < u < 0.79:
                lightning(d, p, mouth, u*19 + side)
    if clip == MOVE or clip == RECOVER:
        embers(d, 34 + tail, 75 - tail//2, u*2, -6, 12, STORM, 5)
    return im


def monarch(clip, u, effects=True):
    """A loose crown rises before the skull. The gauntlets cast in opposition."""
    im, d = surface(N)
    a = tau*u
    t = round(4*u)%4
    rest = (3, 0, 2, 0, 1, 0)
    if clip == MOVE:
        rest = (4*cos(a) - 1, 4*sin(a), 3*cos(a) - 1, 2*sin(a),
              2*cos(a + 0.56) - 1, 5*sin(a))
    stance = (-6, 31, 12, -2, -8, -7)
    strike = (5, -5, -6, 1, 3, 5)
    special = (-3, 10, 10, 18*sin(a), -4, -9*sin(a))
    demise = (10, 24, 16, 8, -6, -24)
    ascension = (-7, 15, 12, 0, -9, -8)
    bob, lift, reach, skew, crown, turn = choreography(
        clip, u, rest, stance, strike, special, demise, ascension)
    if clip == PRIMARY:
        skew += 7*sin(a)
        crown -= 5*sin(pi*smooth(u, 0.18, 0.78))
    if clip == RECOVER:
        crown += 4*sin(a)
        skew -= 4*sin(a)
    x = C + round(2*sin(a))
    y = C - 32 + round(bob)
    lift, reach, skew, crown = map(round, (lift, reach, skew, crown))
    active = clip in (WIND, PRIMARY, SPECIAL)
    A.robes(d, x, y, t)
    plate, p = surface(23, 26)
    A.mantle(p, 0, 0)
    im.alpha_composite(plate.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (x + 6 + lift//9, y + 18 - lift//5))
    A.mantle(d, x - 27 - lift//10, y + 18 - lift//5)
    d.ellipse((x - 16, y + 8, x + 16, y + 38), A.velvet[3], A.velvet[4])
    d.ellipse((x - 13, y + 9, x + 14, y + 37), A.velvet[1], A.velvet[2])
    def face(p):
        A.skull(p, 13, 13)
        A.eyes(p, 13, 13, t)
        if active:
            for s in (-1, 1):
                spark(p, 26 + s*6, 23, 3, ROSE)
    part(im, 48, (24, 24), (x, y + 28), turn, face)
    part(im, 62, (31, 31), (x, y + 10 + crown), turn*0.54, lambda g:A.crown(g, 15, 22))
    for side in [-1, 1]:
        xx = x + (29 + reach)*side
        yy = y + 40 - lift + side*skew + round(2.6*sin(a + side*1.1))
        A.claw(d, xx - 8, yy, (t + side + 1)%4)
        if not effects:
            continue
        px, py = xx, yy - 6
        if clip == WIND:
            orb(d, px, py, round(2 + 5*u), ROSE)
            for j in range(3):
                th = tau*j/3 + a
                spark(d, *polar(px, py, 15 - 4*u, th), 2, SUN)
        if clip == PRIMARY or clip == RECOVER:
            embers(d, px, py, u*2, side*7, 16, ROSE, 8)
            if clip == PRIMARY and u < 0.54:
                orb(d, px, py, round(7*(1 - u/0.54)), ROSE)
        if clip == SPECIAL:
            r = 24 + 28*sin(pi*u)
            th = a + (pi if side == 1 else 0)
            p = arc(d, C, C, r, r*0.8, th - 1.9, th, SUN, 2)
            part(im, 52, (26, 26), p, th*180/pi + 90, lambda g:A.crown(g, 10, 17))
        if clip == MOVE:
            embers(d, px, py, u*2, side*6, 15, ROSE, 7)
    if not effects:
        return im
    if clip == PRIMARY:
        for j in range(12):
            f = (u - 0.21 - j*0.027)/0.47
            if not 0 < f < 1:
                continue
            side = -1 if j%2 else 1
            p = (C + side*round(31 + (j*37)%22 + 8*f), C - 46 + round(100*f))
            tail = round(18*sin(pi*f))
            d.line([(p[0] - side, p[1] - tail), p], ROSE[1], 3)
            d.line([(p[0] - side, p[1] - tail//2), p], ROSE[4])
            spark(d, *p, 2 + round(2*sin(pi*f)), SUN)
    if clip in (MOVE, CHANGE, RECOVER):
        spark(d, x + 1, y + crown + 2, 2 + round(1.5*(1 - cos(a*2))), SUN)
    return im


def arrival(body, u, P, effects=True):
    """A portal opens at the feet, sending a band of light up the silhouette."""
    im, d = surface(N)
    radius = 9 + round(43*sin(pi*(0.05 + 0.95*u)))
    if effects and u < 0.98:
        arc(d, C, C + 26, radius, radius*0.31, u*tau, u*tau + tau, P, 2)
        for j in range(18):
            f = (u*1.2 + j*0.618)%1
            x, y = polar(C, C + 26, radius, j*2.4 + 0.8*u, 0.31)
            y -= round(f*f*58)
            if f < 0.85:
                spark(d, x, y, 1 + j%3, P)
    scan = C + 37 - round(97*smooth(u, 0.025, 0.97))
    # Sweep the reveal over the source joint layers before outlining.
    src = body.load()
    for y in range(max(0, scan + 4)):
        for x in range(N):
            if not src[x, y][3]:
                continue
            edge = scan + round(sin(x*0.3 + u*9)*2)
            if y < edge:
                src[x, y] = (0, 0, 0, 0)
            elif y < edge + 3:
                d.point((x, y), P[5 - (y - edge)])
    im.alpha_composite(body)
    return im


def ascend(body, style, u, P):
    """Short glints behind the silhouette. Live play adds an external crest."""
    im, d = surface(N)
    for j in range(7 + style):
        f = (u*1.42 + j*0.618)%1
        th = j*tau/(7 + style) - 0.6*f
        r = (27 + 23*f)*sin(pi*u)**0.5
        if r < 8:
            continue
        p = polar(C, C - 5, r, th, 0.93)
        q = polar(C, C - 5, r + 8, th + 0.04, 0.93)
        d.line([p, q], P[2 + j%2])
        spark(d, *q, 1 + round(3*sin(pi*f)), P)
    im.alpha_composite(body)
    return im


def fracture(body, style, u, P):
    """Shards separate in rigid clusters with staggered lifetimes. A final
    object (the shield, moon, storm core or crown) survives the collapse."""
    if u < 0.17:
        return body
    t = (u - 0.17)/0.83
    im, d = surface(N)
    src = body.load()
    dest = im.load()
    for y in range(N):
        for x in range(N):
            if not src[x, y][3]:
                continue
            sx = (x + y//7)//6
            sy = (y - x//8)//5
            seed = (23*sx + 37*sy + 51*sx*sy + 17*style)%101
            life = 0.41 + 0.45*(seed%23)/22
            if t > life:
                continue
            f = max(0, t - 0.11*(seed%4)/3)
            dx = round(f*((6*sx - C)*0.55 + 2*(seed%15 - 7)))
            dy = round(f*((5*sy - C)*0.42 - 31 + seed%17) + 43*f*f)
            px, py = x + dx, y + dy
            if min(px, py, N - px, N - py) < 4:
                continue
            if life - t < 0.047:
                d.point((px, py), P[2 + seed%3])
            elif f < 0.09 and (x + y + seed)%11 < 2:
                d.point((px, py), P[4])
            else:
                dest[px, py] = src[x, y]
    if 0.16 < t < 0.86:
        f = (t - 0.16)/0.7
        if style == 0:
            p = (C - 19 - round(14*f), C + 13 + round(72*f*f - 44*f))
            part(im, 40, (20, 20), p, -195*f, lambda g:K.shield(g, 12, 12))
        elif style == 1:
            r = round(7 + 16*sin(pi*f))
            arc(d, C, C, r, r, pi*f, pi*f + pi*1.3, P, 3)
            spark(d, C - 4, C, 5, SUN)
        elif style == 2:
            for j in range(3):
                p = polar(C, C, 45*sin(pi*f), j*tau/3 + f)
                lightning(d, (C, C), p, 33*f, k=4)
        else:
            p = (C + round(18*f), C - 29 + round(109*f*f - 45*f))
            part(im, 54, (27, 27), p, 113*f, lambda g:A.crown(g, 11, 18))
    for j in range(46):
        f = (t - 0.18*(j%9)/8)/(0.66 + 0.18*(j%7)/6)
        if not 0 < f < 1:
            continue
        th = j*2.4 + f*(0.57 if style == 1 else 0.13)
        r = 9 + (34 + j%18)*(2*f - f*f)
        point = polar(C, C + 9*f*f, r, th, 0.83)
        if j%4 == 0:
            spark(d, *point, 1 + round((1 - f)*3), SUN if j%8 == 0 else P)
        else:
            d.line([point, polar(*point, 4*(1 - f), th)], P[5 - round(4*f)])
    # Linger on a handful of embers. Even the last exposure is paintable.
    for j in range(6):
        if 0.68 < t < 0.9 + j*0.026:
            p = polar(C, C + 9*t*t, 22 + 28*t, j*2.4 + t*0.22, 0.74)
            spark(d, *p, max(1, round((1 - t)*8)), P)
    return im


CAST = [(oath, FIRE), (eclipse, PURPLE), (tempest, STORM), (monarch, ROSE)]


def projectile_body(style, clip, u):
    """Draw just the two live bosses, including both hands, cloak and equipment.
    The opening portal, slash trails and airborne spell effects cannot take hits.
    """
    model, palette = CAST[style]
    body = model(clip, u, effects=False)
    if clip == ARRIVE:
        body = arrival(body, u, palette, effects=False)
    return outline(body)


def render(style, clip, u):
    model, palette = CAST[style]
    body = model(clip, u)
    if clip == ARRIVE:
        body = arrival(body, u, palette)
    if clip == CHANGE:
        body = ascend(body, style, u, palette)
    if clip == DEFEAT:
        body = fracture(body, style, u, palette)
    if clip in (CHANGE, SPECIAL):
        # Each casting cycle sheds motes that coast through the settling body.
        pen = ImageDraw.Draw(body)
        for j in range(6):
            f = (u*1.36 + j*0.35)%1
            if f < 0.06 or f > 0.96:
                continue
            p = polar(C, C - round(24*f), 28 + 9*f, j*2.4 + f, 0.68)
            spark(pen, *p, 1 + round(2*sin(f*pi)), palette)
    return outline(body)


def build():
    strips = OUT/'bosses'/'strips'
    strips.mkdir(exist_ok=True, parents=True)
    catalog = json.loads((MOONWELL/'runtime.json').read_text())
    entries = {}
    for key, source in catalog.items():
        if not key.startswith('bosses/strips/'):
            continue
        style = int(key.split('/')[-1][1:3]) - 1
        name = next(iter(source['segments']))
        clip = int(key.removesuffix('-' + name)[-2:])
        loop = source['loop']
        duration = sum(source['ms'])
        marks = [round(duration*i/COUNT) for i in range(COUNT + 1)]
        ms = [marks[i + 1] - marks[i] for i in range(COUNT)]
        frames = [render(style, clip, i/(COUNT if loop else COUNT - 1)) for i in range(COUNT)]
        page, _ = surface(N*COUNT, N)
        for i, frame in enumerate(frames):
            bounds = frame.getbbox()
            assert bounds and min(bounds[:2]) >= 1 and max(bounds[2:]) < N, (key, i, bounds)
            page.alpha_composite(frame, (N*i, 0))
        unique = len(set(f.tobytes() for f in frames))
        assert unique == COUNT, (key, unique)
        page.save(OUT/(key + '.png'), compress_level=7)
        entries[key] = dict(w=N, h=N, n=COUNT, origin=source['origin'], ms=ms, loop=loop,
                          segments={name:list(range(COUNT))})
    assert len(entries) == 32
    (OUT/'bosses.json').write_text(json.dumps(entries, separators=(',', ':')) + '\n')
    print(f'Rendered {COUNT*len(entries)} frames.')


if __name__ == '__main__':
    build()

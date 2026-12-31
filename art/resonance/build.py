"""Bake Spell Flood's sound effects. Python 3.10+, NumPy, SciPy and FFmpeg.

Inputs are isolated game effects, never gameplay music. All editing happens
here, before packaging. One disk read, one decode, no runtime time-stretch DSP.
"""
from collections import Counter
from pathlib import Path
from subprocess import check_output, run
import hashlib
import json
import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = HERE / 'source'
SR = 48000


def samples(seconds):
    return round(seconds * SR)


def decode(path):
    audio = check_output(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar',
                          str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(audio, dtype='<f4').astype(float)


def filt(y, hz, kind):
    return signal.sosfilt(signal.butter(2, hz, btype=kind, fs=SR, output='sos'), y)


def level(y):
    return np.sqrt(np.mean(y * y))


def normalize(y):
    # Preserve the distinction between a sharp attack and a thin tail. Limit
    # compensation for very brief clicks to avoid turning every click into a hit.
    return y / max(level(y[:samples(.105)]), np.max(np.abs(y)) / 8, 1e-5)


def cut(source, at, length):
    wave = source[samples(at):samples(at + length)]
    wave = filt(wave, 52, 'highpass')
    # Snap to the threshold within the editor's window, with a short pre-roll.
    first = np.flatnonzero(abs(wave) > abs(wave).max() * .045)[0]
    start = max(0, first - samples(.0016))
    wave = wave[start:]
    wave[:48] *= np.linspace(0, 1, 48)
    wave[-480:] *= np.linspace(1, 0, 480)
    return normalize(wave)


# The actual takes are irregularly spaced. Bound them at quiet transitions,
# isolating the snap, sweep and after-rattle of a single take when useful.
takes = {}


def source(file, markers):
    wave = decode(SOURCE / file)
    for name, (at, duration) in markers.items():
        takes[name] = [cut(wave, at, duration)]


source('weapons.flac', {
    'crystal': (0, .89), 'clock': (1.47, .49), 'paper': (2.99, .63),
    'twang': (4.47, .51), 'roots': (5.99, .74), 'snap': (7.51, .275),
    'wood': (8.425, .64), 'maul': (10.465, .839), 'slam': (11.97, .64),
    'edge': (13.47, 1.20), 'silk': (14.99, .46), 'shard': (16.47, .59),
    'bell': (17.08, .60), 'stick': (17.98, .48), 'drum': (19.47, .72),
    'thump': (20.99, .83), 'cannon': (22.48, 1.49),
})
source('guardians.flac', {
    'drag': (0, 1.04), 'swipe': (1.69, .30), 'smack': (1.993, .58),
    'nock': (4.59, .385), 'lock': (4.99, .325), 'bolt': (7.55, .24),
    'gear': (7.8, .39), 'shove': (8.19, .83), 'bomb': (10.46, 1.39),
    'armorFall': (13.21, 1.56), 'tomb': (16.465, 1.14), 'debris': (19.48, 1.25),
    'stoneFall': (22.47, 1.38), 'wind': (23.88, .91), 'rattle': (24.819, 1.15),
})
source('treasures.flac', {
    'leaf': (.16, .58), 'flow': (.72, .615), 'token': (1.38, .42),
    'glass': (2.90, .93), 'pin': (4.18, .285), 'coin': (5.64, .87),
    'metal': (8.29, .87), 'dust': (11.25, .945), 'vault': (13.79, 1.51),
    'aura': (15.38, .89), 'tiny': (16.76, .18), 'gem': (18.14, .94),
    'rod': (19.56, .70),
})
old = json.loads((SOURCE / 'moonwell.json').read_text())
legacy = decode(SOURCE / 'moonwell.mp3')
for name, ranges in old.items():
    takes['~' + name] = [cut(legacy, start, length) for start, length in ranges]

bank, categories, waves = {}, Counter(), []
gap = np.zeros(samples(.048))
position = 0
fingerprints = set()


def add(category, key, y, target=.171):
    global position
    # Tame sub-bass and add restrained harmonics from each sound's own body.
    # A phone can reproduce these even when it loses the original fundamental.
    y = normalize(filt(y, 76, 'highpass'))
    low = filt(y, 235, 'lowpass')
    presence = filt(filt(y, 860, 'highpass'), 3900, 'lowpass')
    harmonics = filt(np.tanh(low * 1.45), 258, 'highpass')
    y = normalize(y - .08 * low + .36 * harmonics + .16 * presence)
    y = .83 * np.tanh(y * target / .83)
    fade = min(samples(.045), len(y) // 5)
    y[:36] *= np.linspace(0, 1, 36)
    y[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    assert level(y[:samples(.12)]) > .027, (key, 'weak onset')
    digest = hashlib.sha256(y.astype('<f4').tobytes()).digest()
    assert digest not in fingerprints, (key, 'duplicate cell')
    fingerprints.add(digest)
    waves.extend((gap, y))
    position += len(gap)
    bank.setdefault(key, []).append([round(position / SR, 6), round(len(y) / SR, 6)])
    categories[category] += 1
    position += len(y)


def layer(output, name, take, strength, rate, offset=0, decay=0, bright=False):
    choices = takes[name]
    src = choices[take % len(choices)]
    start = samples(offset)
    size = min(len(output) - start, int(len(src) / rate))
    if size <= 0:
        return
    # These are bandwidth-limited source cuts. Low-pass before raising pitch.
    if rate > 1.04:
        src = filt(src, 19200 / rate, 'lowpass')
    audio = np.interp(np.arange(size) * rate, np.arange(len(src)), src)
    if bright:
        audio = filt(audio, 530, 'highpass')
    if decay:
        audio *= np.exp(np.arange(size) * (-decay / SR))
    output[start:start + size] += audio * strength


def family(category, key, count, length, body, detail, tails, rate=1, gain=.17):
    # Shared core for identity. Draw a different contact and an offset tail
    # on each take. Attack timing is fixed, even on very fast weapons.
    for i in range(count):
        y = np.zeros(samples(length))
        main_rate = rate * [1, .968, 1.038, .987, 1.018][i]
        layer(y, body, i, 1, main_rate, decay=.72)
        layer(y, detail, i, [.56, .47, .61, .50, .43][i],
              main_rate * [1.04, 1.16, .89, 1.08, .95][i], .003 + .002 * i, 3.2)
        accent = tails.split()[i % len(tails.split())]
        layer(y, accent, i, .31, [1.02, .89, 1.13, 1, .94][i],
              [.019, .042, .029, .054, .025][i], 1.8, bright=True)
        if key == 'reward_unique':
            # Let a distinct reward chime ring out after the first rush.
            layer(y, 'gem', i, .84, .94 + .025 * i, .162)
        add(category, key, y, gain)


# Compact, recognizable silhouettes for the 15 primary weapons. Sustain is
# deliberately shorter than a skill or finishing cue.
weapons = {
    'astrolabe': ('crystal', '~recall', 'gem glass ~prism bell', .94),
    'sundial': ('clock', '~orbit', 'lock nock gear coin', .87),
    'rift': ('paper', '~vortex', 'wind ~spark swipe ~chain', 1.05),
    'longbow': ('twang', '~pierce', 'swipe paper nock ~fork', .95),
    'briartrap': ('roots', 'wood', 'leaf ~break snap rattle', .91),
    'hawk': ('snap', '~fork', 'bolt paper twang swipe', 1.12),
    'maul': ('maul', 'smack', 'rod gear ~armor shove', .88),
    'bulwark': ('slam', '~armor', 'nock lock ~block gear', .97),
    'glaive': ('edge', '~ricochet', 'swipe metal shard clock', 1.18),
    'fan': ('silk', '~fork', 'paper swipe ~ice gem', .91),
    'lantern': ('shard', '~ember', 'dust ~cinder ~steam flow', .90),
    'bell': ('bell', 'gem', 'glass metal ~ice ~prism', 1.10),
    'tonfa': ('stick', '~chain', 'bolt nock ~spark lock', .91),
    'drum': ('drum', 'rod', 'shove ~conduct ~spark thump', .96),
    'needle': ('~pierce', 'bolt', '~conduct ~spark stick ~chain', 1.25),
}
for name, recipe in weapons.items():
    family('weapon', 'weapon_' + name, 4, .325, *recipe)

for key, (edge, tail) in {
    'hit': ('stick', 'pin ~pierce token ~fork rod'),
    'break': ('wood', 'rattle roots ~scatter debris leaf'),
    'ice': ('shard', 'glass bell ~shatter silk gem'),
    'acid': ('flow', 'leaf ~toxin dust ~steam ~cinder'),
    'cinder': ('snap', 'dust ~ember ~steam ~break leaf'),
    'spark': ('lock', '~chain ~conduct bolt pin ~pierce'),
    'armor': ('gear', '~ricochet metal nock slam edge'),
    'heavy': ('smack', 'maul ~break rod ~armor thump'),
}.items():
    family('impact', key, 5, .267 if key == 'heavy' else .214, '~' + key, edge, tail)

# Remasters of the existing five performances. Keep secondary accents behind
# the signature and leave their repeated pulses to the simulation clock.
for key, (length, edge, tail) in {
    'hero': (.72, 'crystal', 'gem ~recall ~prism ~spectrum glass'),
    'ranger': (.69, 'twang', 'roots snap ~pierce ~scatter wood'),
    'knightess': (.91, 'slam', 'gear maul ~block ~armor edge'),
    'kitsune': (.73, 'silk', 'bell flow ~ember ~frost glass'),
    'tempest': (.78, 'stick', '~chain ~spark ~conduct drum bolt'),
}.items():
    family('hero', key, 5, length, '~' + key, edge, tail, gain=.185)

# Three windups, one last-moment tick, three releases and two boss families.
for key, (length, body, edge, tail, speed) in {
    'warn_charge': (.47, 'drag', '~warn', 'gear lock ~armor', 1.17),
    'warn_arrow': (.36, 'nock', 'twang', 'bolt stick lock', .96),
    'warn_circle': (.54, 'wind', '~warn', 'glass ~spectrum dust', 1.33),
    'imminent': (.125, 'lock', 'pin', 'nock tiny bolt', 1.25),
    'enemy_charge': (.39, 'shove', 'swipe', 'maul gear ~armor', 1.1),
    'enemy_arrow': (.32, 'swipe', '~pierce', 'paper leaf ~fork', 1.1),
    'enemy_circle': (.51, 'bomb', 'thump', 'debris ~cinder ~quake', 1.05),
    'knight_entry': (.81, 'shove', 'maul', 'gear ~armor slam', .88),
    'knight_phase': (.76, 'armorFall', 'gear', 'debris ~break ~shatter', 1.13),
    'knight_fall': (1.09, 'armorFall', '~crumble', 'rattle debris ~armor', .92),
    'king_entry': (.88, 'tomb', 'wind', '~vortex ~spectrum ~ember', 1.03),
    'king_phase': (.77, 'tomb', '~ember', 'shard ~steam ~cinder', 1.39),
    'king_fall': (1.12, 'stoneFall', '~crumble', 'dust ~steam ~vortex', .96),
}.items():
    family('encounter', key, 3, length, body, edge, tail, speed, .187)

for key, (body, edge, tail) in {
    'wood': ('roots', 'wood', 'leaf stick ~break pin snap'),
    'glass': ('debris', '~ice', 'glass metal shard gem ~shatter'),
    'stone': ('smack', 'stoneFall', 'wood debris rattle rod ~heavy'),
    'ash': ('~cinder', 'dust', '~steam ~ember flow snap ~acid'),
    'spirit': ('wind', '~recall', 'silk ~prism ~spectrum glass gem'),
}.items():
    family('death', 'death_' + key, 5, .308, body, edge, tail, gain=.145)

for i, (body, edge, tails) in enumerate([
    ('leaf', 'roots', 'paper wind wood'),
    ('flow', 'glass', 'gem dust coin'),
    ('dust', '~ember', 'rod ~steam ~cinder'),
    ('~orbit', 'silk', 'leaf bell wind'),
    ('bell', '~prism', 'crystal gem ~spectrum'),
]):
    family('world', 'site_' + str(i), 3, .67, body, edge, tails, gain=.154)

for key, (length, body, edge, tails) in {
    'normal': (.235, 'token', 'pin', 'leaf tiny wood ~click'),
    'rare': (.39, 'metal', 'gem', 'coin bell glass ~ice'),
    'unique': (.79, 'vault', 'crystal', 'gem shard glass ~spectrum'),
    'treasure': (.47, 'coin', 'token', 'lock metal gem ~pickup'),
    'relic': (.62, 'gem', 'rod', 'bell vault glass ~prism'),
    'level': (.42, '~pickup', 'glass', 'coin leaf ~prism metal'),
}.items():
    family('reward', 'reward_' + key, 4, length, body, edge, tails, gain=.15)

family('accent', 'charged', 3, .414, 'cannon', '~surge', 'gem crystal ~prism', 1.23)
family('accent', 'dash_ready', 3, .128, 'tiny', 'lock', 'pin ~click gem', 1.06, .119)
family('accent', 'dash', 3, .345, '~dash', 'swipe', 'paper silk leaf')
family('accent', 'surge', 3, .352, '~surge', 'rod', '~spark ~prism crystal')
for key, ranges in old.items():
    if key in bank:
        continue
    for i, (_, length) in enumerate(ranges):
        y = np.zeros(samples(length))
        layer(y, '~' + key, i, 1, 1)
        add('support', key, y, .126 if key in ['click', 'back', 'move'] else .17)

# Each fourth cast gets one lead cell, including the contact and tail.
# Vary texture without changing the shape of the transient. Keep every
# accent inside the sample so suspending the game cannot queue a second hit.
for key, (length, body, edge, tails, speed) in {
    'starcaller': (.373, 'maul', 'cannon', 'debris ~heavy crystal', .89),
    'stormweaver': (.222, '~conduct', 'bolt', 'snap ~spark lock', 1.16),
    'voidbinder': (.353, '~vortex', 'thump', 'wind ~recall silk', .87),
    'pyromancer': (.302, '~ember', 'snap', 'swipe ~cinder wind', 1.06),
    'frostkeeper': (.324, 'shard', '~shatter', 'glass gem ~ice', 1.18),
}.items():
    family('evolution', key, 2, length, body, edge, tails, speed, .163)
family('reward', 'reward_evolution', 2, .61, 'crystal', 'rod', 'bell glass ~prism', .86, .15)
family('reward', 'reward_feat', 2, .39, 'bell', 'token', 'gem glass coin', 1.1, .14)

master = np.concatenate(waves + [gap])
out = ROOT / 'public/sfx/arsenal.mp3'
run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1',
     '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', out],
    input=master.astype('<f4').tobytes(), check=True)

# Check the actual release after gapless decoding, not just the source master.
check = decode(out)
assert abs(len(check) - len(master)) <= 1
assert np.max(np.abs(check)) < .996
for key, cues in bank.items():
    for offset, duration in cues:
        start = samples(offset)
        y = check[start:start + samples(duration)]
        assert level(y[:samples(.045)]) > .012, (key, 'slow attack')
        assert level(y[-samples(.004):]) < .022, (key, 'abrupt tail')
        assert level(check[start-samples(.032):start-samples(.016)]) < .0006

header = '// Generated by art/resonance/build.py. Start and length in seconds.\n'
lines = [f'  {key}: {json.dumps(cues)},' for key, cues in bank.items()]
(ROOT / 'src/soundBank.js').write_text(header + 'export const bank = {\n' + '\n'.join(lines) + '\n}\n')
print(categories, len(fingerprints), 'distinct cells')
print(round(len(check) / SR, 3), 'seconds', out.stat().st_size, 'bytes',
      len(check) * 4, 'decoded bytes at 48 kHz', round(max(abs(check)), 3), 'peak')

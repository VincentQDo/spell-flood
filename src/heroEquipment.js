// Local coordinates have their origin at the grip, with -Y along the blade.
// Every facing uses the same carried item, including the animation's recovery.

const crystal = [
  '.....F',
  '....EEF',
  '...EEFED',
  '...DEEDD',
  '..CEEDDDC',
  '.BCFDDDDCB',
  '.BCEDCDCCB',
  'acDDBBDBDba',
  'edcdCCBcdde',
  '.aceddddca',
  '...aedec',
  '....bda',
]
const maul = [
  '....ce.........de',
  '...cedc.......cded',
  '.acdddbccdddcbbddecba',
  '.defffdddeeedcdeffedb',
  '.eebbcbaccdddcabcbbda',
  '.ddcdedaaefedaadedcdb',
  '.dccefeadf33edafefcdb',
  '.dccefeae3453eaefecdb',
  '.dccdedad6326dadedcdb',
  '.dcbbbaaadeedaabbacdb',
  '.cdcccccbadaabccccdda',
  '.acdddddccbccddddddba',
  '...bcb...ada...bcb',
  '.........bcb',
]
const shield = [
  '...........e',
  '.........deefd',
  '.......cdefffedc',
  '.....cdeedcdddeedc',
  '...cdddbJJKKKKJbdddc',
  '.deddaJJLMMMMMMJJadded',
  'defc1JLMM23dd32MLJ1cfed',
  'efc2JLM3224ee4223MLJ2cfe',
  'ed12JM2213dee31223LJ2cde',
  'ed22J222bdfeeeb2222J22de',
  'ed22J21deefffeed122J22de',
  'ed22I1dee232332eed1I22de',
  'ed33dde42deeedd24edd33de',
  'edbddde3defffed3eddddbde',
  'ec21cde2defefed2edc12cce',
  'ed221bde2deeedeedb122cde',
  '.ed221bde23232edb1222de',
  '.ed3321bdeeeeedb12233de',
  '.cd24221bbdedbb12242dc',
  '..dd232221ded122232dd',
  '...ed22211ded11222de',
  '....ce3111ded1113ec',
  '.....ce211bdc112ec',
  '......ce21bdc12ec',
  '.......ce2bdb2ec',
  '........cebdcec',
  '.........deded',
  '..........cec',
  '...........d',
]
const glaive = [
  '..............N',
  '............NML',
  '.........NMLML',
  '......NNMLJKL',
  '....NMLKJedJ',
  '..MMLKJdeaa',
  '.NMLJdea33',
  'NMLJed332b',
  'MNKed321ed',
  'LKdc22bde',
  'Kedbb1ded',
  'Jedccdddde',
  '.cdefeedddde',
  '..cdddeeededdc',
  '...cdaacddeb',
  '...bddaab',
  '....cd',
]
const quill = [
  '..............s',
  '............ssr',
  '..........ssrqp',
  '........srqqqrp',
  '.......rppqqrq',
  '......sqoqpsqp',
  '......sqporsqm',
  '.....qpxqrrq',
  '....pqsqpsqqpon',
  '...pqpopspooon',
  '..rrqoqsopm',
  '...qpqspqqpon',
  '..popsonm',
  '.popsqqpon',
  '..ospon',
  '..deb',
  '.bfc',
  '.ec',
]
const lantern = [
  '.....fffee',
  '....ebbbade',
  '....db...cd',
  '.....ccddc',
  '.....ceeec',
  '...cccbabccc',
  '..dddeeffeddd',
  '.eecccdeedccce',
  'bcbaBDDDDDDBabc',
  '.cbACEDFDDECAc',
  '.dbBCCDFEEDBCd',
  '.dbBDDEFEDCBCd',
  '.dbaDEFFFEDBad',
  '.dbACDEFEEDBCd',
  '.cbACDDDDDCACc',
  '.bccABBBBBAabc',
  '..cdeeeeeeedc',
  '...bbbccbbb',
  '.....edee',
  '......c',
]
const chime = [
  '.......e',
  '.....cdeec',
  '.....edbde',
  '.....cdedc',
  '.....ddddc',
  '...cdeffeedc',
  '..ceffedccdec',
  '..dfedcdbacdd',
  '.cefdddbbbaccd',
  '.cefccececabcd',
  '.defcepepdcacd',
  '.deedepqeccbdd',
  '.ddddcecebdddc',
  'cbccddbcbdcccbc',
  'edddccdddccddde',
  'bccccccdcccdccb',
  '.....bbdbb',
  '......de',
]

function tilted(d, x, y, a) {
  const u = Math.cos(a),
    v = Math.sin(a)
  // Inverse sampling keeps thin shafts solid at oblique angles.
  const stamp = (left, top, rows) => {
    const w = Math.max(...rows.map((r) => r.length)),
      h = rows.length
    const X = (left + w / 2) * u - (top + h / 2) * v,
      Y = (left + w / 2) * v + (top + h / 2) * u
    const dx = (Math.abs(u) * w + Math.abs(v) * h) / 2 + 1,
      dy = (Math.abs(v) * w + Math.abs(u) * h) / 2 + 1
    for (let j = Math.floor(Y - dy); j <= Y + dy; j++) {
      for (let i = Math.floor(X - dx); i <= X + dx; i++) {
        const key = rows[Math.round(-v * i + u * j) - top]?.[Math.round(u * i + v * j) - left]
        if (key && key !== '.') d.dot(x + i, y + j, key)
      }
    }
  }
  const point = (s, t) => [x + s * u - t * v, y + s * v + t * u]
  const line = (s, t, s2, t2, k, r = 0) => d.line(...point(s, t), ...point(s2, t2), k, r)
  const dot = (s, t, k) => d.dot(...point(s, t), k)
  const rod = (top, bottom = 6) => {
    line(0, top, 0, bottom, 'g', 1)
    line(0, top, 0, bottom, 'i')
    line(-1, top, -1, bottom - 1, 'k')
    for (const z of [top + 1, -3, bottom - 1]) {
      line(-1, z, 1, z, 'd')
      dot(-1, z, 'f')
      line(-1, z + 1, 1, z + 1, 'b')
    }
  }
  return { stamp, line, dot, point, rod }
}

export function wield(d, id, x, y, angle, phase, hit, offhand, looks, action, calm) {
  const { oval, star } = d
  const g = tilted(d, x, y, angle)
  const { dot, stamp, line, rod, point } = g
  const beat = phase * Math.PI * 2
  const gleam = (a, b) => {
    if (hit > 0.6) star(...point(a, b), 'f', 3)
  }
  switch (id) {
    case 'astrolabe':
      rod(-11)
      if (looks?.bronze) {
        line(0, -10, 0, 6, 'c', 1)
        line(-1, -10, -1, 5, 'e')
        for (const h of [-9, -5, 4]) {
          line(-2, h, 2, h, 'b', 1)
          line(-2, h - 1, 2, h - 1, 'd')
          dot(-2, h - 1, 'f')
        }
        for (const sign of [-1, 1]) {
          line(2 * sign, -11, 6 * sign, -14, 'c', 1)
          line(6 * sign, -14, 6 * sign, -17, 'd')
          dot(6 * sign, -17, 'f')
        }
      }
      if (looks?.celestial && (action === 'Technique' || action === 'Skill')) {
        const spread = calm ? 0 : Math.round(4 * Math.sin(phase * Math.PI))
        if (calm || phase < 0.86) {
          const a = 7 + spread
          if (!calm) {
            line(-a, -17, 0, -22 - spread, 'B')
            line(0, -22 - spread, a, -15, 'B')
          }
          star(...point(-a, -17), 'E', 1)
          star(...point(0, -22 - spread), 'e', calm ? 1 : 2)
          star(...point(a, -15), 'F', 1)
        }
      }
      stamp(-5, -20, crystal)
      if (Math.cos(beat) > 0.3) star(...point(4, -18), 'E', 1)
      gleam(-1, -19)
      return
    case 'sundial': {
      rod(-8)
      const [u, v] = point(0, -11)
      for (let i = 0; i < 8; i++) {
        const theta = beat / 2 + (i * Math.PI) / 4
        d.line(
          u + Math.cos(theta) * 7,
          v + Math.sin(theta) * 7,
          u + Math.cos(theta) * 10,
          v + Math.sin(theta) * 10,
          'c',
          1,
        )
        d.dot(u + Math.cos(theta) * 11, v + Math.sin(theta) * 11, 'e')
      }
      for (const [r, key] of [
        [8, 'a'],
        [7, 'e'],
        [6, 'c'],
        [5, 'a'],
        [4, '1'],
        [3, 'd'],
        [2, 'e'],
      ])
        oval(u, v, r, r, key)
      d.line(u - 4, v - 3, u + 5, v + 2, 'd')
      d.line(u + 2, v - 5, u - 2, v + 4, 'f')
      star(u, v, 'e')
      gleam(5, -17)
      return
    }
    case 'rift':
      rod(-5, 5)
      stamp(-5, -20, quill)
      line(-2, 4, -4, 7, 'd')
      dot(-4, 8, 'q')
      star(...point(6, -17), 'r', 1)
      gleam(8, -19)
      return
    case 'longbow':
      for (const side of [-1, 1]) {
        const h = 14 * side
        line(-4, h, -9 + 7 * hit, 0, 'k')
        line(-4, h, 0, 8 * side, 'a', 1)
        line(0, 8 * side, 2, 0, 'a', 1)
        line(-4, h, 0, 8 * side, 'e')
        line(0, 8 * side, 2, 0, 'd')
        line(-1, 9 * side, -1, 6 * side, '5')
        line(-4, h, -7, h + side, '4')
        dot(-7, h + side, '6')
        line(-8, 0, -11, side * 2, '4', 1)
        line(8, 0, 5, side * 2, '5')
      }
      line(-9, 0, 8, 0, 'f')
      gleam(7, 0)
      return
    case 'briartrap': {
      const [u, v] = point(3, -6)
      rod(-6, 4)
      for (let i = 0; i < 9; i++) {
        const t = beat / 3 + (i * 2 * Math.PI) / 9
        const p = (r, a) => [u + Math.cos(a) * r, v + Math.sin(a) * r]
        d.line(...p(6, t), ...p(10, t + 0.28), '3', 1)
        d.line(...p(7, t), ...p(11, t + 0.26), '5')
      }
      for (const [r, key] of [
        [8, '0'],
        [7, '4'],
        [6, '2'],
        [5, '1'],
        [4, '@'],
        [3, 'n'],
        [2, 'p'],
      ])
        oval(u, v, r, r, key)
      star(u, v, 'q')
      gleam(3, -10)
      return
    }
    case 'hawk':
      for (const s of [-1, 1]) {
        line(-1, 0, 6, 9 * s, 'h', 2)
        for (let i = 0; i < 3; i++) {
          line(i + 2, s * (2 + i * 2), 11 - i, s * (6 + i * 2), 'c', 1)
          line(i + 2, s * (1 + i * 2), 11 - i, s * (6 + i * 2), 'e')
          dot(11 - i, s * (6 + i * 2), 'f')
        }
        line(-7, 0, 7, s * 9, 'k')
      }
      line(-10, 0, 10, 0, 'h', 1)
      line(-8, 0, 11, 0, 'e')
      line(7, 0, 9, -2, '5')
      line(7, 0, 9, 2, '5')
      star(...point(10, 0), '6', 1)
      gleam(9, 0)
      return
    case 'maul':
      rod(-15, 8)
      stamp(-10, -21, maul)
      gleam(5, -16)
      return
    case 'bulwark':
      stamp(-11, -13, shield)
      gleam(0, -2)
      return
    case 'glaive':
      rod(-12, 10)
      stamp(-5, -22, glaive)
      line(-1, 5, -4, 10, '3', 1)
      dot(-4, 11, '5')
      gleam(8, -21)
      return
    case 'fan':
      for (let i = -4; i <= 4; i++) {
        const x1 = Math.sin(i * 0.23),
          y1 = -Math.cos(i * 0.23)
        line(0, 0, 13 * x1, 13 * y1, 'o', 2)
        line(0, 0, 13 * x1, 13 * y1, 'q', 1)
        line(0, 0, 15 * x1, 15 * y1, i % 2 ? 'f' : 'd')
        dot(10 * x1 + 1, 10 * y1, 's')
      }
      line(0, 0, 0, 5, 'd', 1)
      gleam(3, -12)
      return
    case 'lantern':
      rod(-14, 4)
      line(0, -14, 5, -14, 'd', 1)
      stamp(-2, -14, lantern)
      line(5, 5, 6 + Math.sin(beat) * 2, 10, 'o', 1)
      dot(6 + Math.sin(beat) * 2, 10, 'q')
      gleam(5, -3)
      return
    case 'bell':
      rod(-7, 4)
      stamp(-5, -16, chime)
      for (const s of [-1, 1]) {
        line(0, -4, 6 * s, 0, 'p', 1)
        line(6 * s, 0, (7 + Math.sin(beat + s) * 2) * s, 7, 'q')
        dot((7 + Math.sin(beat + s) * 2) * s, 7, 'f')
      }
      gleam(3, -9)
      return
    case 'tonfa':
      line(0, 0, 3, 0, 'd', 1)
      line(3, -11, 3, 6, '0', 2)
      line(3, -10, 3, 5, '2', 1)
      line(3, -11, 3, 6, 'q')
      line(2, -8, 4, -8, 'e')
      line(2, 4, 4, 4, 'e')
      star(...point(3, -10), 'r', 1)
      // The second side baton swings around the opposite wrist.
      d.line(offhand.x - 3, offhand.y - 9, offhand.x - 5, offhand.y + 5, '0', 2)
      d.line(offhand.x - 3, offhand.y - 9, offhand.x - 5, offhand.y + 5, '2', 1)
      d.line(offhand.x - 3, offhand.y - 9, offhand.x - 5, offhand.y + 5, 'q')
      d.line(offhand.x - 5, offhand.y - 6, offhand.x - 3, offhand.y - 6, 'e')
      star(offhand.x - 3, offhand.y - 10, 'r', 1)
      gleam(4, -8)
      return
    case 'drum':
      d.line(x, y, x - 4, y + 2, 'c', 1)
      for (const [r, k] of [
        [10, 'a'],
        [9, 'd'],
        [8, 'e'],
        [7, 'c'],
        [6, '0'],
        [5, 'n'],
      ])
        oval(x, y, r, r, k)
      for (let i = 0; i < 8; i++) {
        const theta = (i * Math.PI) / 4
        d.dot(x + 8 * Math.cos(theta), y + 8 * Math.sin(theta), 'f')
      }
      d.line(x + 2, y - 4, x - 2, y + 1, 'r', 1)
      d.line(x - 2, y + 1, x + 2, y - 1, 's')
      d.line(x + 2, y - 1, x - 1, y + 4, 'r', 1)
      d.line(offhand.x, offhand.y, offhand.x + 5 + hit * 7, offhand.y - 9 + hit * 7, 'd', 1)
      oval(offhand.x + 5 + hit * 7, offhand.y - 9 + hit * 7, 3, 3, 'a')
      oval(offhand.x + 5 + hit * 7, offhand.y - 9 + hit * 7, 2, 2, 's')
      gleam(0, -2)
      return
    case 'needle':
      rod(-15, 12)
      for (let i = -1; i <= 1; i++) {
        line(0, -10, i * 4, -15, '3', 1)
        line(i * 4, -15, i * 3, -21 + Math.abs(i) * 4, 'q', 1)
        line(i * 4, -15, i * 3, -21 + Math.abs(i) * 4, 's')
      }
      line(0, -12, 0, -23, 'r')
      star(...point(0, -20), 's', 1)
      gleam(0, -21)
      return
  }
}

// Pack the verified browser build into one self-contained, double-clickable HTML.
import fs from 'node:fs'
import path from 'node:path'
const read = (file) => fs.readFileSync(file, 'utf8')
const types = {
  '.pack': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
}
function asURI(file) {
  const type = types[path.extname(file)]
  if (!type) throw new Error('Unsupported asset ' + file)
  return 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64')
}
const assets = {}
for (const file of fs.readdirSync('public', { recursive: true })) {
  if (file.startsWith('icons') || !fs.existsSync(path.join('dist', file))) continue
  if (types[path.extname(file)])
    assets[file.split(path.sep).join('/')] = asURI(path.join('dist', file))
}
const notices = read('dist/NOTICES.txt')
let html = read('dist/index.html')
html = html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '')
html = html.replace(/<link rel="stylesheet"[^>]+href="([^"]+)">/, (_tag, file) => {
  const css = read(path.join('dist', file)).replace(/url\(([^)]+\.woff2)\)/g, (_url, font) => {
    return 'url(' + asURI(path.resolve('dist/assets', font)) + ')'
  })
  return '<style>' + css + '</style>'
})
html = html.replace(/<script type="module"[^>]*src="([^"]+)"><\/script>/, (_tag, file) => {
  const js = read(path.join('dist', file))
  return (
    '<script type="module">window.offline=' +
    JSON.stringify(assets) +
    ';\n' +
    js.replace(/<\/script/gi, '<\\/script') +
    '\n</script>'
  )
})
html = html.replace(
  /<\/body>(?=\s*<\/html>)/,
  () =>
    '<template id="licenses">' +
    notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template></body>',
)
if (
  html.includes('src="./assets/') ||
  !html.includes('window.offline=') ||
  !html.includes('data:font/woff2')
)
  throw new Error('Incomplete bundle')
fs.mkdirSync('release', { recursive: true })
fs.writeFileSync('release/Spell-Flood.html', html)
console.log('Wrote release/Spell-Flood.html')

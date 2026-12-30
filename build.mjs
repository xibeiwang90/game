import { build } from 'esbuild'
import { readFile, writeFile, stat } from 'node:fs/promises'
const {
  outputFiles: [js],
} = await build({
  entryPoints: ['src/boot.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'eof',
  loader: { '.glb': 'binary', '.mp3': 'dataurl', '.png': 'dataurl' },
})
const html = await readFile('src/game.html', 'utf8')
const photos = await Promise.all(
  ['home', 'forest', 'snow', 'island'].map(async (id) => {
    const jpg = await readFile('assets/' + id + '.jpg', 'base64')
    return '--' + id + '-img:url("data:image/jpeg;base64,' + jpg + '");'
  }),
)
const css = (
  (await readFile('src/style.css', 'utf8')) +
  '\n' +
  (await readFile('src/pals.css', 'utf8')) +
  '\n' +
  (await readFile('src/passport.css', 'utf8')) +
  '\n' +
  (await readFile('src/sky.css', 'utf8')) +
  '\n' +
  (await readFile('src/shop.css', 'utf8')) +
  '\n' +
  (await readFile('src/life.css', 'utf8')) +
  '\n' +
  (await readFile('src/mobile.css', 'utf8')) +
  '\n' +
  (await readFile('src/point-book.css', 'utf8')) +
  '\n' +
  (await readFile('src/endurance.css', 'utf8')) +
  '\n' +
  (await readFile('src/party.css', 'utf8')) +
  '\n' +
  (await readFile('src/display.css', 'utf8'))
).replace('/* DESTINATIONS */', ':root{' + photos.join('') + '}')
const title = await readFile('assets/title.png', 'base64')
// Both browser dependencies use MIT. Retain their notices in the offline page.
const license = (await readFile('node_modules/three/LICENSE', 'utf8')).replace(
  'three.js authors',
  'three.js authors\nCopyright (c) 2009 Kazuhiko Arase (qrcode-generator)',
)
const game = html
  .replace('</head>', () => '<!-- Three.js\n' + license + '-->\n</head>')
  .replace('/* STYLE */', () => css)
  .replace('__ICON__', await readFile('assets/portrait-bluegold.png', 'base64'))
  .replace('__TITLE__', () => title)
  .replace('/* SCRIPT */', () => js.text.replaceAll('</script', '<\\/script'))
// Mixed line endings in the source templates should not change a release hash.
await writeFile('index.html', game.replaceAll('\r\n', '\n'))
console.log(
  'Built offline game · index.html · ' + ((await stat('index.html')).size / 1048576).toFixed(2) + ' MB',
)

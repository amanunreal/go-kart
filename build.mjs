// Packs three.js, the game and all Blender assets into one HTML file that also runs offline.
import fs from 'fs'; import { restoreAssets } from './scripts/restore-assets.mjs'; restoreAssets(); fs.mkdirSync('out',{recursive:true}); import zlib from 'zlib'; import { build } from 'esbuild'; import { NodeIO } from '@gltf-transform/core'; import { quantize, dedup, prune, weld } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const A = 'assets/', out = {}, io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const n of ['kart', 'world']) {
  const c = `out/${n}.q.glb`; if (!fs.existsSync(c) || fs.statSync(c).mtimeMs < fs.statSync(A + n + '.glb').mtimeMs) { const d = await io.read(A + n + '.glb'); await d.transform(prune({ keepAttributes: true }), quantize({ pattern: /^(NORMAL|COLOR_0)$/, quantizeNormal: 8, quantizeColor: 8 })); await io.write(c, d); }
  out[n] = zlib.gzipSync(fs.readFileSync(c), { level: 9 }).toString('base64'); console.log(n, (fs.statSync(c).size / 1e6).toFixed(2), 'MB ->', (out[n].length / 1e6).toFixed(2));
}
const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }, img = {};
for (const f of fs.readdirSync(A)) { const [b, e] = f.split('.'); if (mime[e] && b !== 'sky') img[b] = mime[e] + ',' + fs.readFileSync(A + f).toString('base64'); }
const js = (await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: !process.argv.includes('--dev'), write: false, target: 'es2022' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const font = w => fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-normal.woff2`).toString('base64');
let h = fs.readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', [500, 700].map(w => `@font-face{font-family:"Barlow Condensed";font-weight:${w};src:url(data:font/woff2;base64,${font(w)}) format("woff2")}`).join(''));
const data = { glb: out, img, track: JSON.parse(fs.readFileSync(A + 'track.json')), kart: JSON.parse(fs.readFileSync(A + 'kart.json')) };
h = h.replace('<!--DATA-->', () => `<script type="application/json" id="data">${JSON.stringify(data)}</script>\n<script>${js}</script>`);
fs.writeFileSync('out/kerbside.html', h); console.log('html', (h.length / 1e6).toFixed(2), 'MB');

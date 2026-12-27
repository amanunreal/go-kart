// Restores binary assets (GLB models + textures) from assets-packed/*.gz.b64.
// They are packed as gzip+base64 text so the repo stays clone-and-run anywhere.
// Safe to re-run: existing files with matching size are left untouched,
// so locally modified/regenerated assets are not overwritten unless --force.
import fs from 'fs'; import zlib from 'zlib'; import path from 'path';
import { fileURLToPath } from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const packDir = path.join(root, 'assets-packed');
const outDir = path.join(root, 'assets');
const force = process.argv.includes('--force');
export function restoreAssets() {
  if (!fs.existsSync(packDir)) return 0;
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = JSON.parse(fs.readFileSync(path.join(packDir, 'manifest.json'), 'utf8'));
  let restored = 0;
  for (const [name, meta] of Object.entries(manifest)) {
    const dest = path.join(outDir, name);
    if (!force && fs.existsSync(dest) && fs.statSync(dest).size === meta.bytes) continue;
    const b64 = fs.readFileSync(path.join(packDir, name + '.gz.b64'), 'utf8');
    const data = zlib.gunzipSync(Buffer.from(b64, 'base64'));
    if (data.length !== meta.bytes) throw new Error(`size mismatch restoring ${name}`);
    fs.writeFileSync(dest, data); restored++;
  }
  if (restored) console.log(`restored ${restored} binary assets into assets/`);
  return restored;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) restoreAssets();

// Packs regenerated files from assets/ into assets-packed/ and updates the manifest.
// Run after re-baking anything in Blender, or the next build restores the old copy:
//   node scripts/pack-asset.mjs trees.webp world.glb
import fs from 'fs'; import zlib from 'zlib'; import path from 'path'; import crypto from 'crypto';
import { fileURLToPath } from 'url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), packDir = path.join(root, 'assets-packed');
const manifestPath = path.join(packDir, 'manifest.json'), manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
for (const name of process.argv.slice(2)) {
  const data = fs.readFileSync(path.join(root, 'assets', name));
  fs.writeFileSync(path.join(packDir, name + '.gz.b64'), zlib.gzipSync(data, { level: 9 }).toString('base64').replace(/.{100}/g, '$&\n') + '\n');
  manifest[name] = { bytes: data.length, sha256: crypto.createHash('sha256').update(data).digest('hex') };
  console.log('packed', name, data.length);
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1) + '\n');

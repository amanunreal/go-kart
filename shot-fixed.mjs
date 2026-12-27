// Fixed on-track pose screenshot QA (TOP_REVIEW): no blind driving, no crashed frames.
// Usage: node shot-fixed.mjs [prefix] [trackIndex] [steer] [speed_mps]
// Places player + rivals deterministically on the racing line, settles cameras
// with draw() only (physics never ticks), asserts on-track, shoots cockpit+chase 1920x1080.
import puppeteer from '../../node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const [prefix = 'fixed', idx = 300, steer = 0.18, speed = 14] = process.argv.slice(2);
const exe = path.join(here, '../../.browsers/chrome/linux-159.0.8154.112/chrome-linux64/chrome');
const browser = await puppeteer.launch({ executablePath: exe, headless: true, protocolTimeout: 900000, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1920,1080'] });
const page = await browser.newPage(); await page.setViewport({ width: 1920, height: 1080 });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('kerbside.opt', JSON.stringify({ gfx: 1, cam: 1 })); } catch {} const t = setInterval(() => { if (window.__game) { window.__game.stop = true; clearInterval(t); } }, 1); });
const t0 = Date.now();
await page.goto('file://' + path.join(here, 'out/kerbside.html'), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.__game', { timeout: 600000, polling: 1000 });
console.log('boot ms', Date.now() - t0);
const pose = await page.evaluate(({ idx, steer, speed }) => {
  const g = __game; g.stop = true; g.opt.rivals = 5; g.start(); g.stop = true;
  const T = g.race.track, n = T.n, at = i => ((i % n) + n) % n;
  const place = (k, i, lat) => { const j = at(i), p = T.line[j], t = T.t[j], N = T.N[j];
    k.place(p[0] + N[0] * lat, p[1] + N[1] * lat, Math.atan2(t[1], t[0]));
    k.vx = speed; k.vy = 0; k.steer = steer; k.hand = steer; k.thr = 0.85; k.rpm = 11500; k.ay = steer * speed * speed / 1.05 * 0.35; k.lap = 2; k.lapT = 31.4; k.best = 42.8; k.view.sw = steer * 2.05; k.view.head = steer * 1.1; };
  place(g.race.player, idx, 0);
  g.race.karts.filter(k => k !== g.race.player).forEach((k, i) => place(k, idx + [7, 12, -6, 19, -11][i], [1.75, -1.55, -1.95, 0.7, 1.9][i])); // Stage 5 pack framing: rivals alongside/ahead, not distant
  g.race.state = 'race'; document.getElementById('lights').hidden = true;
  const out = [0, 0, 0]; T.surface(g.race.player.k, g.race.player.x, g.race.player.y, out);
  return { x: g.race.player.x, y: g.race.player.y, k: g.race.player.k, lateral: out[0], surf: out[1], hw: T.hw, speedKmh: speed * 3.6 };
}, { idx: +idx, steer: +steer, speed: +speed });
console.log('pose', JSON.stringify(pose));
if (Math.abs(pose.lateral) > pose.hw - 0.7 || pose.surf !== 0) throw new Error('POSE NOT ON TRACK: ' + JSON.stringify(pose));
fs.mkdirSync(path.join(here, 'out'), { recursive: true });
for (const [name, cam] of [['cockpit', 0], ['chase', 1], ['pack', 1]]) {
  if (name === 'pack') { // Stage 7 true pack frame: rivals alongside/overlapping player at same depth
    const pp = await page.evaluate(({ idx, steer, speed }) => {
      const g = __game, T = g.race.track, n = T.n, at = i => ((i % n) + n) % n;
      const place = (k, i, lat) => { const j = at(i), p = T.line[j], t = T.t[j], N = T.N[j];
        k.place(p[0] + N[0] * lat, p[1] + N[1] * lat, Math.atan2(t[1], t[0]));
        k.vx = speed; k.vy = 0; k.steer = steer; k.hand = steer; k.thr = 0.85; k.rpm = 11500; k.ay = steer * speed * speed / 1.05 * 0.35; k.lap = 2; k.lapT = 31.4; k.best = 42.8; k.view.sw = steer * 2.05; k.view.head = steer * 1.1; };
      g.race.karts.filter(k => k !== g.race.player).forEach((k, i) => place(k, idx + [1, 3, 9, 15, -7][i], [-1.72, 1.78, -1.45, 0.8, 1.9][i]));
      return g.race.karts.filter(k => k !== g.race.player).map(k => [Math.round(k.x), Math.round(k.y)]);
    }, { idx: +idx, steer: +steer, speed: +speed });
    console.log('pack pose', JSON.stringify(pp));
  }
  const info = await page.evaluate(cam => { const g = __game; g.setCam(cam); g.post.has = false;
    for (let i = 0; i < 6; i++) { g.adv(1 / 60); g.draw(1 / 60, 1); }
    return { render: g.R.info.render, camPos: g.cam.position.toArray().map(v => +v.toFixed(2)) }; }, cam);
  await page.screenshot({ path: path.join(here, `out/${prefix}-${name}.png`) });
  console.log(name, JSON.stringify(info));
}
console.log('errors', JSON.stringify(errors));
await browser.close();
if (errors.length) process.exit(2);

import fs from 'fs'; import { Track, Race, Kart, CLASSES } from './sim.js';
const T = new Track(JSON.parse(fs.readFileSync(new URL('../assets/track.json', import.meta.url))));
for (const cls of ['race', 'rental']) {
  // straight line and skidpad
  const k = new Kart(T, CLASSES[cls], 0); const p = T.c[20], t = T.t[20]; k.place(p[0], p[1], Math.atan2(t[1], t[0])); let s = 0, t60 = 0;
  for (let i = 0; i < 240 * 6; i++) { k.walls = () => { }; k.step(1 / 240, { steer: 0, thr: 1, brk: 0 }); k.k = 100; k.surf; if (!t60 && k.vx > 60 / 3.6) t60 = i / 240; if (i % 240 == 239) s += (k.vx * 3.6).toFixed(0) + ' '; }
  console.log(cls, 'accel km/h each s', s.slice(1), '0-60', t60.toFixed(2)); const v0 = k.vx; let d = 0; while (k.vx > 1 && d < 200) { k.step(1 / 240, { steer: 0, thr: 0, brk: 1 }); k.k = 100; d += k.vx / 240; } console.log('  braking', (v0 * 3.6).toFixed(0), '->0 in', d.toFixed(1), 'm');
  for (const lv of [0, 1, 2]) {
    const R = new Race(T, { cls, laps: 3, rivals: 6, level: lv, player: false, seed: 5 }); let ev = {}, mg = 0, off = 0, n = 0, vm = 0;
    for (let i = 0; i < 60 * 240 && R.karts.some(k => !k.finish); i++) { R.step(1 / 60, null); for (const e of R.events) ev[e[0]] = (ev[e[0]] || 0) + 1; R.events.length = 0; for (const k of R.karts) { n++; mg = Math.max(mg, Math.abs(k.ay) / 9.81); vm = Math.max(vm, k.vx); if (k.off > 1) off++; } }
    console.log('  AI level', lv, 'laps', R.karts.map(k => k.laps.map(x => x.toFixed(1)).join('/')).join('  '), 'maxG', mg.toFixed(2), 'vmax', (vm * 3.6).toFixed(0), 'off%', (off / n * 100).toFixed(1), JSON.stringify(ev));
  }
}

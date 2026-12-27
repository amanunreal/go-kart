// A clumsy keyboard driver: on/off keys, 130 ms reaction time, checks every 60 ms.
import fs from 'fs'; import { Track, Race, Driver } from './sim.js';
const LAT = +(process.argv[2] ?? 1);
const T = new Track(JSON.parse(fs.readFileSync(new URL('../assets/track.json', import.meta.url))));
for (const cls of ['race', 'rental']) for (const assist of [true, false]) for (const sk of [.80, .88, .95]) {
  const R = new Race(T, { cls, laps: 4, rivals: 0, assist, seed: 3 }), k = R.player, d = new Driver(k, sk, Math.random), q = []; let inp = { steer: 0, thr: 0, brk: 0 }, off = 0, spin = 0, hit = 0, mb = 0, n = 0, rs = 0, acc = 0;
  for (let i = 0; i < 60 * 300 && !k.finish; i++) {
    if (i % 4 === 0) { const tp = LAT * .066 + .15, c = Math.cos(k.yaw), sn = Math.sin(k.yaw), sv = [k.x, k.y, k.yaw, k.k]; // people anticipate: aim from where the kart is about to be
      const ym = k.yaw + k.r * tp / 2; k.x += Math.cos(ym) * k.vx * tp; k.y += Math.sin(ym) * k.vx * tp; k.yaw += k.r * tp; k.k = T.nearest(k.x, k.y); const t = d.think(4 / 60, R.karts, R.t), zz = ([k.x, k.y, k.yaw, k.k] = sv), v = Math.max(3, k.vx), rm = Math.min(v * .45, k.cls.mu * 9.81 * .9 / Math.max(v, 4)), a = Math.max(-1, Math.min(1, d.kap * v / rm * 1.05)); acc += a; const u = acc > .5 ? 1 : acc < -.5 ? -1 : 0; acc -= u; acc *= .9; q.push({ steer: u, thr: t.thr > .3 ? 1 : 0, brk: t.brk > .2 ? 1 : 0 }); if (q.length > LAT) inp = q.shift(); }
    if (d.stuck > 3) { d.stuck = 0; R.respawn(k); rs++; } R.step(1 / 60, inp); for (const e of R.events) if (e[0] === 'reset') rs++; R.events.length = 0; n++; if (k.off > 1) off++; const b = Math.abs(Math.atan2(k.vy, Math.max(1, k.vx))); mb = Math.max(mb, k.vx > 5 ? b : 0); if (Math.abs(b) > .8 && k.speed > 4) spin++; if (k.hit > 1.5) hit++;
  }
  console.log(cls, assist ? 'aids' : 'no aids', 'pace', sk, 'laps', k.laps.map(x => x.toFixed(1)).join(' '), 'off%', (off / n * 100).toFixed(1), 'spin frames', spin, 'wall', hit, 'resets', rs);
}

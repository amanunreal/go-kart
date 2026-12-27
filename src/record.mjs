// Runs a race and records kart states at 24 fps for the Blender animation.
import fs from 'fs'; import { Track, Race, height } from './sim.js';
const T = new Track(JSON.parse(fs.readFileSync(new URL('../assets/track.json', import.meta.url)))), R = new Race(T, { cls: 'race', laps: 3, rivals: 6, level: 2, player: false, seed: +(process.argv[2] || 5) });
const F = [], fps = 24; let t = 0, nx = 0; const st = R.karts.map(() => ({ roll: 0, pitch: 0, rot: [0, 0, 0, 0], jig: 0 }));
while (t < 55) { R.step(1 / 60, null); R.events.length = 0; t += 1 / 60;
  R.karts.forEach((k, i) => { const s = st[i], a = 1 / 6; s.roll += (-k.ay * .0016 - s.roll) * a; s.pitch += (k.ax * .0016 - s.pitch) * a; s.jig += (18 + k.speed * 2.2) / 60; for (let q = 0; q < 4; q++) s.rot[q] += (q > 1 ? k.w : k.vx / .129) / 60; });
  while (nx <= t) { nx += 1 / fps; F.push({ go: R.state === 'race' ? 1 : 0, L: R.lights, k: R.karts.map((k, i) => { const s = st[i], cs = Math.cos(k.yaw), sn = Math.sin(k.yaw), x = k.x, y = k.y, hF = height(x + cs * .6, y + sn * .6), hB = height(x - cs * .45, y - sn * .45), hL = height(x - sn * .55, y + cs * .55), hR = height(x + sn * .55, y - cs * .55), b = k.bump * Math.min(1, k.speed / 12), Lb = k.surf[0] === 1 || k.surf[2] === 1 ? .022 : 0, Rb = k.surf[1] === 1 || k.surf[3] === 1 ? .022 : 0;
    return [x + cs * .05, y + sn * .05, (hF + hB) / 2 + (Lb + Rb) / 2 + Math.max(0, b * .01 * Math.sin(s.jig * 2.1)), k.yaw, -Math.atan2(hL - hR + Lb - Rb, 1.1) + s.roll, -Math.atan2(hF - hB, 1.05) - s.pitch, k.steer, ...s.rot, k.k, k.vx, k.pos].map(v => +v.toFixed(4)); }) }); } }
fs.writeFileSync(new URL('../out/race.json', import.meta.url), JSON.stringify(F)); const g = F.findIndex(f => f.go); console.log('frames', F.length, 'go at', g);
for (let f = g; f < F.length; f += 12) console.log(f, F[f].k.map(q => q[11] + '/' + (q[12] * 3.6 | 0)).join('  '));

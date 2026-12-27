// Rubber laid down by a season of racing, drawn once in road coordinates: x runs round the lap, y across the road.
// Red holds tyre marks, green holds oil and fuel stains.
import * as THREE from 'three';
export const ROAD_W = 9.2; // metres covered by the road texture's u axis
export function wearMap(track) {
  const W = 4096, H = 256, n = track.n, c = document.createElement('canvas'); c.width = W; c.height = H; const d = c.getContext('2d', { willReadFrequently: true });
  let sd = 90210; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.1;
  const X = i => i / n * W, Y = l => (l + ROAD_W / 2) / ROAD_W * H, M = m => m / ROAD_W * H, o = i => { i = ((i % n) + n) % n; const a = Math.floor(i), f = i - a; return track.o[a] * (1 - f) + track.o[(a + 1) % n] * f; };
  d.fillStyle = '#000'; d.fillRect(0, 0, W, H); d.globalCompositeOperation = 'lighter'; d.lineCap = 'butt';
  // one tyre mark: short segments so it can bend, fade and skip; f(t) gives the lateral position in metres
  const mark = (i0, len, wd, a, f, skip = 0) => { const N = Math.max(3, Math.ceil(len / 1.2)); for (let q = 0; q < N; q++) {
    const t0 = q / N, t1 = (q + 1) / N, e = Math.min(1, t0 * 5) * Math.min(1, (1 - t0) * 2.2); if (rnd() < skip) continue; d.strokeStyle = `rgba(255,0,0,${a * e * (.8 + .4 * rnd())})`; d.lineWidth = M(wd);
    for (const w of [0, W, -W]) { const x0 = X(i0 + t0 * len / track.ds) + w, x1 = X(i0 + t1 * len / track.ds) + w; if (x1 < 0 || x0 > W) continue; d.beginPath(); d.moveTo(x0, Y(f(t0))); d.lineTo(x1, Y(f(t1))); d.stroke(); } } };
  const pair = (i0, len, wd, a, f, gauge, skip) => { for (const s of [-1, 1]) mark(i0, len, wd, a * (.55 + .6 * rnd()), t => f(t) + s * gauge / 2, skip); };
  // the groove: many faint passes that all follow the racing line, but never quite the same one
  for (let q = 0; q < 170; q++) { const i0 = rnd() * n, len = 40 + rnd() * 130, off = gauss() * .62, w = rnd() * 9; pair(i0, len, .06 + rnd() * .12, .035 + rnd() * .05, t => o(i0 + t * len / track.ds) + off + .16 * Math.sin(t * 5 + w), 1.10, .06); }
  for (let q = 0; q < 46; q++) { const l = gauss() * 2.6, dr = gauss() * 1.2; pair(rnd() * n, 3 + rnd() * 9, .09 + rnd() * .08, .10 + rnd() * .22, t => l + dr * t * t, 1.1, .05); } // strays, off the line
  // corners: where the direction changes fastest
  const k = track.t.map((_, i) => { const a = track.t[(i - 4 + n) % n], b = track.t[(i + 4) % n]; return a[0] * b[1] - a[1] * b[0]; });
  for (let i = 0; i < n; i++) {
    const v = Math.abs(k[i]); if (v < .22) continue; let top = true; for (let q = -22; q <= 22 && top; q++) if (Math.abs(k[(i + q + n) % n]) > v || (Math.abs(k[(i + q + n) % n]) === v && q < 0)) top = false; if (!top) continue;
    const out = -Math.sign(k[i]), hard = Math.min(1.4, v * 2.6); // +1 is the driver's left
    for (let q = 0; q < 26 * hard; q++) { const len = 4 + rnd() * 15, i0 = i - 9 - len / track.ds - rnd() * 15, off = gauss() * .75, dr = gauss() * .25; const f = t => o(i0 + t * len / track.ds) + off + dr * t * t; if (rnd() < .45) mark(i0, len * .7, .10, .16 + rnd() * .30, f, .10); else pair(i0, len, .15, .10 + rnd() * .22, f, 1.17, .04); }
    for (let q = 0; q < 17 * hard; q++) { const len = 6 + rnd() * 16, i0 = i - 6 + rnd() * 12, off = gauss() * .5, dr = (.2 + rnd() * .9) * out; pair(i0, len, .13 + rnd() * .08, .10 + rnd() * .24, t => o(i0 + t * len / track.ds) + off + dr * t * t, 1.17 - rnd() * .3, .05); }
    if (rnd() < .6) { const len = 12 + rnd() * 9, i0 = i - 4, a = o(i0), run = out * (3 + rnd() * 2); pair(i0, len, .17, .42, t => a + run * t ** 1.7, .9, 0); } // somebody's spin
  }
  // launches from the ten grid boxes
  for (let g = 0; g < 10; g++) { const s = g % 2 ? 1 : -1, i0 = track.start - 6 - g * 4 - 1.6; for (let q = 0; q < 3; q++) { const off = gauss() * .16, dr = gauss() * .5; pair(i0 - rnd(), 4 + rnd() * 7, .17, .20 + rnd() * .22, t => s * 2.1 + off + dr * t * t, 1.17, 0); }
    for (let q = 0; q < 4; q++) { d.fillStyle = `rgba(0,255,0,${.18 + rnd() * .4})`; d.beginPath(); d.ellipse(X(i0 - 1 + rnd() * .8), Y(s * 2.1 - .25 + gauss() * .25), .35 + rnd() * .5, M(.05 + rnd() * .12), 0, 0, 7); d.fill(); } }
  for (let q = 0; q < 90; q++) { d.fillStyle = `rgba(0,255,0,${.10 + rnd() * .3})`; d.beginPath(); d.ellipse(rnd() * W, Y(gauss() * 2.6), .3 + rnd() * .9, M(.04 + rnd() * .14), 0, 0, 7); d.fill(); }
  const im = d.getImageData(0, 0, W, H).data, px = new Uint8Array(W * H * 2); for (let i = 0; i < W * H; i++) { px[i * 2] = im[i * 4]; px[i * 2 + 1] = im[i * 4 + 1]; }
  const t = new THREE.DataTexture(px, W, H, THREE.RGFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t;
}

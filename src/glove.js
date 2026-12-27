// Driving gloves gripping the rim at quarter to three, built at load time from a distance field.
// Hand space: a = outwards from the centre of the rim tube, b = towards the driver, c = up along the rim.
import * as THREE from 'three';
const RX = .158, RIM = .0145, H = .003, LO = [-.045, -.045, -.118], N = [62, 62, 66];
const hyp = Math.hypot, mix = (a, b, t) => a + (b - a) * t, sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const smin = (a, b, k) => { const h = sat(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
const WRIST = [.079, .083, -.058], ARM = [.514, .25, -.824]; // where the arm bone ends, and the way it runs to the elbow
// index to little finger: place along the rim, thickness, how far round the rim it reaches (radians)
const FINGERS = [[.0315, .0104, 4.10], [.0105, .0108, 4.32], [-.0105, .0104, 4.26], [-.0305, .0093, 3.98]];
const caps = []; // [group, ax, ay, az, dx, dy, dz, 1/len2, r0, r1, s0, s1]
const cap = (g, p, q, r0, r1, s0, s1) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; caps.push([g, ...p, ...d, 1 / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), r0, r1, s0, s1]); };
FINGERS.forEach(([c, r, end], f) => {
  const kn = [.0475 - .003 * Math.abs(f - 1.3), .001, c * 1.04], w = [WRIST[0] - .006, WRIST[1] - .012, WRIST[2] + .006 + c * .62];
  cap(0, w, kn, .0185, r + .0028, 0, 1); // back of the hand
  let p = kn, s = 1; const ring = (th, k) => [Math.cos(th) * (RIM + r * k), -Math.sin(th) * (RIM + r * k), c * mix(1, .93, (th - .6) / 3.6)];
  const stops = [.62, 1.35, 2.15, 2.85, 3.45, end]; // knuckle, over the front of the rim, and back round to the driver's side
  stops.forEach((th, i) => { const q = ring(th, i === 0 ? 1.25 : i === 5 ? .97 : 1.0), rr = r * [1.07, 1.02, 1.0, .97, .94, .88][i], r0 = i ? r * [1.07, 1.02, 1.0, .97, .94][i - 1] : r + .0024; cap(1 + f, p, q, r0, rr, s, s + .2); p = q; s += .2; });
});
cap(0, [.052, .030, .012], [.070, .062, -.040], .0150, .0205, .9, .3);
cap(0, [.034, .016, -.030], [.060, .056, -.052], .0135, .0200, .8, .2); // heel of the hand
cap(5, [.052, .046, -.024], [.030, .0335, .008], .0180, .0142, .5, 1.05); // thumb, laid along the face of the rim
cap(5, [.030, .0335, .008], [.0065, .0290, .0275], .0136, .0116, 1.05, 1.4); cap(5, [.0065, .0290, .0275], [-.0035, .0262, .0480], .0118, .0098, 1.4, 1.75);
const at = (k, t) => WRIST[k] + ARM[k] * t; cap(6, [at(0, -.012), at(1, -.012), at(2, -.012)], [at(0, .034), at(1, .034), at(2, .034)], .0262, .0325, -.05, -.6); // cuff
const G = new Float32Array(7); let S = 0; // S: position along the hand at the last sample
const noise = (x, y, z) => Math.sin(x * 210 + 2.1 * Math.sin(z * 160)) * Math.sin(y * 190 + 1.7 * Math.sin(x * 140)) * Math.sin(z * 180 + 1.9 * Math.sin(y * 150));
function field(a, b, c) {
  G.fill(1); let best = 1;
  for (const q of caps) {
    const x = a - q[1], y = b - q[2], z = c - q[3], t = sat((x * q[4] + y * q[5] + z * q[6]) * q[7]), d = hyp(x - t * q[4], y - t * q[5], z - t * q[6]) - (q[8] + (q[9] - q[8]) * t);
    if (d < best) { best = d; S = q[10] + (q[11] - q[10]) * t; } G[q[0]] = q[0] === 0 ? smin(G[0], d, .016) : smin(G[q[0]], d, .005);
  }
  let fi = G[1]; for (let i = 2; i < 5; i++) fi = smin(fi, G[i], .0022); // a tight blend keeps a crease between neighbouring fingers
  let d = smin(smin(G[0], fi, .010), G[5], .008); d = smin(d, G[6], .010);
  if (S > 1.1 && S < 2.3) d += .0007 * Math.exp(-(((S * 5 % 1 + 1) % 1 - .5) ** 2) * 40); // leather bunching at the joints
  if (S < 0) d += .0012 * Math.exp(-(((S + .13) / .035) ** 2)); // wrist strap
  d += .0005 * noise(a, b, c); return Math.max(d, RIM + .0004 - hyp(a, b)); // never sink into the rim
}
export function gloveGeometry() {
  const [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz), id = new Int32Array(F.length).fill(-1), at3 = (i, j, k) => (i * ny + j) * nz + k, P = [], T = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) F[at3(i, j, k)] = field(LO[0] + i * H, LO[1] + j * H, LO[2] + k * H);
  const grad = (p, e = .0008) => { const g = [field(p[0] + e, p[1], p[2]) - field(p[0] - e, p[1], p[2]), field(p[0], p[1] + e, p[2]) - field(p[0], p[1] - e, p[2]), field(p[0], p[1], p[2] + e) - field(p[0], p[1], p[2] - e)], l = hyp(...g) || 1; return g.map(v => v / l); };
  // surface nets: one vertex per cell that the surface crosses, then a quad for every crossed grid edge
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let m = 0, s = [0, 0, 0]; const v = []; for (let q = 0; q < 8; q++) v.push(F[at3(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) { const w = q | 1 << ax; if (w === q || v[q] < 0 === v[w] < 0) continue; const t = v[q] / (v[q] - v[w]); m++; for (let e = 0; e < 3; e++) s[e] += (q >> e & 1) + (e === ax ? t : 0); }
    if (!m) continue; const p = [LO[0] + (i + s[0] / m) * H, LO[1] + (j + s[1] / m) * H, LO[2] + (k + s[2] / m) * H];
    for (let q = 0; q < 2; q++) { const g = grad(p), d = field(...p); for (let e = 0; e < 3; e++) p[e] -= g[e] * d * .8; } id[at3(i, j, k)] = P.length; P.push(p);
  }
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) { const o = F[at3(i, j, k)] < 0;
    if (o !== F[at3(i + 1, j, k)] < 0) quad(o, id[at3(i, j - 1, k - 1)], id[at3(i, j, k - 1)], id[at3(i, j, k)], id[at3(i, j - 1, k)]);
    if (o !== F[at3(i, j + 1, k)] < 0) quad(o, id[at3(i - 1, j, k - 1)], id[at3(i - 1, j, k)], id[at3(i, j, k)], id[at3(i, j, k - 1)]);
    if (o !== F[at3(i, j, k + 1)] < 0) quad(o, id[at3(i - 1, j - 1, k)], id[at3(i, j - 1, k)], id[at3(i, j, k)], id[at3(i - 1, j, k)]); }
  function quad(o, a, b, c, d) { if (o) T.push(a, b, c, a, c, d); else T.push(a, c, b, a, d, c); }
  const n = P.length, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4), col = new Float32Array(n * 6), idx = [];
  P.forEach((p, i) => {
    const g = grad(p, .0012); field(...p); const s = S; let ao = 1; for (const h of [.003, .007, .014]) { const q = [p[0] + g[0] * h, p[1] + g[1] * h, p[2] + g[2] * h]; ao *= .55 + .45 * sat(Math.min(field(...q), hyp(q[0], q[1]) - RIM) / h); }
    const r = hyp(p[0], p[1]) || 1, w = grad(p, .007), bk = s >= 1 && p[1] < .02 ? (w[0] * p[0] + w[1] * p[1]) / r : w[0] * .85 - w[1] * .12 + w[2] * .30; // facing the back of the hand
    [1, -1].forEach((m, k) => { const o = i + k * n; pos.set([m * (RX + p[0]), p[1], -p[2]], o * 3); nor.set([m * g[0], g[1], -g[2]], o * 3); uv.set([s, bk], o * 2); col.fill(ao, o * 3, o * 3 + 3); });
  });
  for (let i = 0; i < T.length; i += 3) { idx.push(T[i], T[i + 2], T[i + 1]); idx.push(T[i] + n, T[i + 1] + n, T[i + 2] + n); } // c runs against z, so the left glove is the mirrored one
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx); return geo;
}

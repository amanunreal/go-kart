// Kart physics, collisions, AI and race rules. No rendering, so it also runs in Node.
// World plane is (x, y) in metres, z up; yaw is counter-clockwise from +x.
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapL = (d, L) => d - L * Math.round(d / L);
const wrapPi = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const HILLS = [[3.0, -95, 88, 42], [2.4, 98, 92, 36], [-1.2, 14, 42, 32]];
export function height(x, y) {
  let h = 0;
  for (const [a, cx, cy, s] of HILLS) h += a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s));
  return h;
}
function slope(x, y) {
  let gx = 0, gy = 0;
  for (const [a, cx, cy, s] of HILLS) {
    const e = a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * s * s)) / (s * s);
    gx -= e * (x - cx); gy -= e * (y - cy);
  }
  return [gx, gy];
}

// Kart classes. Power curve is a fraction of peak against a fraction of the rev limit.
export const CLASSES = {
  rental: { name: 'Club 270', power: 7600, redline: 6300, idle: 1700, clutch: 2600, ratio: 4.55, mass: 235, mu: 1.32, cda: 0.80, brake: 330, strokes: 4,
    curve: [[0, .30], [.3, .44], [.41, .62], [.5, .74], [.7, .93], [.85, 1], [.95, .96], [1, .82]] },
  race: { name: 'Race 125', power: 21500, redline: 15800, idle: 2600, clutch: 5200, ratio: 7.35, mass: 165, mu: 1.78, cda: 0.70, brake: 330, strokes: 2,
    curve: [[0, .2], [.25, .34], [.33, .46], [.4, .56], [.55, .82], [.72, 1], [.82, .98], [.92, .80], [1, .52]] },
};
const lerpCurve = (c, x) => {
  for (let i = 1; i < c.length; i++) if (x <= c[i][0]) { const a = c[i - 1], b = c[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return c[c.length - 1][1];
};

export class Track {
  constructor(d) {
    Object.assign(this, { L: d.L, n: d.n, hw: d.hw, wall: d.wall, start: d.start, c: d.c, kerb: d.kerb, place: d.place });
    const n = this.n, c = this.c, at = i => c[(i + n) % n];
    this.ds = d.L / n;
    this.t = c.map((_, i) => { const a = at(i - 1), b = at(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    this.N = this.t.map(t => [-t[1], t[0]]);
    this.o = d.o;
    this.line = c.map((p, i) => [p[0] + this.N[i][0] * d.o[i], p[1] + this.N[i][1] * d.o[i]]);
    // nearest-sample lookup grid, 2 m cells
    this.gx = -190; this.gy = -80; this.gw = 200; this.gh = 140;
    this.grid = new Int16Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = this.gx + i * 2 + 1, y = this.gy + j * 2 + 1; let b = 1e9, k = 0;
      for (let q = 0; q < n; q += 2) { const e = (c[q][0] - x) ** 2 + (c[q][1] - y) ** 2; if (e < b) { b = e; k = q; } }
      this.grid[j * this.gw + i] = k;
    }
  }
  nearest(x, y) {
    const i = clamp(Math.floor((x - this.gx) / 2), 0, this.gw - 1), j = clamp(Math.floor((y - this.gy) / 2), 0, this.gh - 1);
    return this.refine(this.grid[j * this.gw + i], x, y, 5);
  }
  refine(k, x, y, w) {
    let b = 1e9, r = k; const n = this.n;
    for (let q = -w; q <= w; q++) { const i = (k + q + n) % n, p = this.c[i], e = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (e < b) { b = e; r = i; } }
    return r;
  }
  // surface under a point near sample k: [lateral offset, kind, kerb strength]
  surface(k, x, y, out) {
    const n = this.n, p = this.c[k], t = this.t[k];
    const i = (k + Math.round(((x - p[0]) * t[0] + (y - p[1]) * t[1]) / this.ds) + n) % n, q = this.c[i], N = this.N[i];
    const l = (x - q[0]) * N[0] + (y - q[1]) * N[1], a = Math.abs(l), kb = this.kerb[l > 0 ? 0 : 1][i];
    out[0] = l; out[2] = 0;
    if (a < this.hw - 0.06) out[1] = 0;
    else if (a < this.hw + 0.96 && kb > 0.25) { out[1] = 1; out[2] = kb; }
    else out[1] = a < this.hw + 0.12 ? 0 : 2;
    return out;
  }
  speedProfile(cls, k) {
    const n = this.n, P = this.line, v = new Float64Array(n), seg = new Float64Array(n), kap = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = P[(i - 3 + n) % n], b = P[i], c = P[(i + 3) % n];
      const A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]);
      kap[i] = 2 * ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (A * B * C);
      seg[i] = Math.hypot(P[(i + 1) % n][0] - b[0], P[(i + 1) % n][1] - b[1]);
    }
    const mu = cls.mu * k, top = cls.redline / cls.ratio * 2 * Math.PI / 60 * 0.141;
    for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(mu * G / Math.max(1e-4, Math.abs(kap[i]))));
    const dec = 0.42 * mu * G;
    for (let q = 2 * n; q > 0; q--) { const i = q % n, j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] ** 2 + 2 * dec * seg[i])); }
    return { v, kap };
  }
}

const TF = 0.50, TR = 0.585, LF = 0.60, LR = 0.45, WB = LF + LR, HCG = 0.27, RW = 0.141, RF = 0.129;
const WX = [LF, LF, -LR, -LR], WY = [TF, -TF, TR, -TR];
const SURF_MU = [1, 0.93, 0.50], SURF_DRAG = [0.018, 0.03, 0.16];

const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Grip multiplier for a tread temperature in deg C: full grip from 70 to 95, 14% down stone cold, 18% down when cooked.
export function tyreGrip(T) {
  return 1 - 0.14 * (1 - ease(24, 70, T)) - 0.18 * ease(95, 140, T);
}
// Load change from the road surface, -1..1: long waves in the asphalt, short ripple, and the ribs cut into the kerbs.
const rough = (x, y, g) => g === 1 ? Math.sin((x + y) * 8.9) * 0.16 : (Math.sin(x * 2.1 + 1.7 * Math.sin(y * 0.9)) * Math.sin(y * 1.9 + x * 0.4) + 0.6 * Math.sin(x * 6.7 - y * 3.1) * Math.sin(y * 7.3 + 1)) * (g === 2 ? 0.20 : 0.035);
const AIR = 24, TREAD = 210; // air temperature, deg C; heat capacity of the working tread, J/K

export class Kart {
  constructor(track, cls, id) {
    this.track = track; this.cls = cls; this.id = id;
    this.mu = 1; this.pow = 1; this.assist = true;
    this.fz = [0, 0, 0, 0]; this.slip = [0, 0, 0, 0]; this.surf = [0, 0, 0, 0]; this.wrot = [0, 0, 0, 0]; this._s = [0, 0, 0];
    this.temp = [46, 46, 46, 46]; this.grip = 1; // tread temperatures, and the grip of the weaker axle
    this.place(0, 0, 0);
    this.lap = 0; this.laps = []; this.best = Infinity; this.lapT = 0; this.finish = 0; this.pos = 1;
  }
  place(x, y, yaw) {
    Object.assign(this, { x, y, yaw, vx: 0, vy: 0, r: 0, w: 0, steer: 0, thr: 0, brk: 0, hand: 0, rpm: this.cls.idle, ax: 0, ay: 0, hit: 0, bump: 0, lost: 0 });
    this.k = this.track.nearest(x, y);
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
  // in: {steer:-1..1 (left +), thr, brk, analog}
  step(dt, inp) {
    const T = this.track, c = this.cls, v = Math.max(0, this.vx), mu0 = c.mu * this.mu * this.grip;
    const beta = this.vx > 3 ? Math.atan2(this.vy, this.vx) : 0, analog = inp.analog; let want;
    if (inp.raw != null) want = clamp(inp.raw, -0.5, 0.5);
    else {
      // keys are on/off, so hands move the wheel at a finite speed; a stick is followed directly
      const u = inp.steer, h = this.hand || 0, rt = (analog ? 9 : u * h < 0 ? 7.5 : Math.abs(u) > Math.abs(h) ? 3.4 : 5.5) * dt; this.hand = h + clamp(u - h, -rt, rt);
      const lock = Math.min(0.44, WB * mu0 * G * 0.85 / Math.max(9, v * v) + 0.055);
      if (this.assist) { // aids on: the stick asks for a turn rate, and small corrections hold the kart there
        const rmax = Math.min(v * 0.45, mu0 * G * 0.90 / Math.max(v, 4)), r1 = this.hand * rmax;
        want = v < 2 ? this.hand * 0.44 : WB * r1 / Math.max(v, 3) + 0.05 * this.hand + 0.055 * clamp(r1 - this.r, -2.2, 2.2) + 0.45 * beta; want = clamp(want, -0.44, 0.44);
      } else want = clamp(this.hand * lock + 0.7 * beta - 0.03 * clamp(this.r - this.hand * mu0 * G / Math.max(v, 5), -3, 3), -0.44, 0.44); // caster pulls the wheels toward the direction of travel
    }
    const rate = 5.5 * dt; this.steer += clamp(want - this.steer, -rate, rate);
    this.thr += clamp(inp.thr - this.thr, -9 * dt, 5 * dt); this.brk += clamp(inp.brk - this.brk, -9 * dt, 6 * dt);

    const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), m = c.mass, W = m * G;
    // vertical loads: static, longitudinal and lateral transfer, plus caster jacking that lifts the inside rear
    const lt = clamp(m * this.ay * HCG, -W * 0.55, W * 0.55), lg = m * this.ax * HCG / WB, jk = this.steer * W * 0.42 * Math.min(1, v / 6);
    const Ff = W * LR / WB - lg, Fr = W * LF / WB + lg, F = this.fz;
    F[0] = Ff / 2 - lt * 0.42 / (2 * TF) + jk / 2; F[1] = Ff / 2 + lt * 0.42 / (2 * TF) - jk / 2;
    F[2] = Fr / 2 - lt * 0.58 / (2 * TR) - jk / 2; F[3] = Fr / 2 + lt * 0.58 / (2 * TR) + jk / 2;
    for (let i = 0; i < 4; i += 2) { // an unloaded wheel hands its load across the axle
      if (F[i] < 0) { F[i + 1] += F[i]; F[i] = 0; } if (F[i + 1] < 0) { F[i] += F[i + 1]; F[i + 1] = 0; } F[i] = Math.max(0, F[i]); F[i + 1] = Math.max(0, F[i + 1]);
    }
    let fx = 0, fy = 0, mz = 0, gf = 0, gr = 0, rearFx = 0, kst = 0, bump = 0, off = 0;
    const tk = Math.tan(this.steer), ack = tk * TF / WB, dl = Math.atan(tk / (1 - ack)), dr = Math.atan(tk / (1 + ack)), s = this._s;
    const wv = this.w * RW;
    for (let i = 0; i < 4; i++) {
      const px = WX[i], py = WY[i], wx = this.x + cs * px - sn * py, wy = this.y + sn * px + cs * py;
      T.surface(this.k, wx, wy, s); this.surf[i] = s[1];
      const ux = this.vx - this.r * py, uy = this.vy + this.r * px, d = i === 0 ? dl : i === 1 ? dr : 0, cd = Math.cos(d), sd = Math.sin(d);
      const lx = ux * cd + uy * sd, ly = -ux * sd + uy * cd, den = Math.max(3, Math.abs(lx)), g = s[1];
      if (g === 2) off++;
      const tg = tyreGrip(this.temp[i]); if (i < 2) gf += tg / 2; else gr += tg / 2; F[i] *= 1 + rough(wx, wy, g) * Math.min(1, v / 6);
      const mu = c.mu * this.mu * tg * SURF_MU[g] * (1.06 - 0.06 * F[i] / (W / 4)), Fm = mu * F[i], kp = g === 2 ? 0.22 : 0.085, ap = g === 2 ? 0.24 : 0.105;
      const sx = i > 1 ? (wv - lx) / den / kp : 0, sy = -ly / den / ap, q = Math.hypot(sx, sy) + 1e-6, f = Fm * Math.sin(1.5 * Math.atan(1.73 * q));
      let Fx = f * sx / q, Fy = f * sy / q; this.slip[i] = q;
      // sliding power heats the tread, moving air and the road cool it; in gross wheelspin most heat leaves with the smoke, and above 100 C the surface tears off and takes heat with it
      const vs = Math.hypot(sx * kp, sy * ap) * den, hot = Math.max(0, this.temp[i] - 100), heat = f * vs / (1 + vs / 2) * (g === 2 ? 0.36 : 0.90);
      this.temp[i] += (heat - (this.temp[i] - AIR) * (1.3 + 0.125 * v) - 0.6 * hot * hot) / TREAD * dt;
      if (i > 1) { rearFx += Fx; kst += Fm * 2.6 / kp / den; }
      Fx -= SURF_DRAG[g] * F[i] * clamp(lx, -1, 1) * (g === 2 ? 1 + Math.abs(lx) * 0.02 : 1);
      const bx = Fx * cd - Fy * sd, by = Fx * sd + Fy * cd;
      fx += bx; fy += by; mz += px * by - py * bx;
      if (g === 1) bump += 0.55 * s[2]; else if (g === 2) bump += 0.42;
    }
    this.off = off; this.grip = Math.min(gf, gr); bump += 0.05; this.bump += (bump * Math.min(1, v / 8) - this.bump) * Math.min(1, dt * 20);
    // engine and rear axle (one solid axle for both rear wheels)
    const rpmW = this.w * 60 / (2 * Math.PI) * c.ratio, eng = Math.max(rpmW, this.thr > 0.03 ? c.clutch + (c.clutch * 0.35) * this.thr : c.idle);
    this.rpm += (eng - this.rpm) * Math.min(1, dt * 28);
    const fr = clamp(eng / c.redline, 0, 1.1), om = Math.max(60, eng * 2 * Math.PI / 60);
    let Te = fr >= 1 ? 0 : c.power * this.pow * lerpCurve(c.curve, fr) / om * this.thr;
    const engaged = rpmW > c.clutch * 0.8;
    if (engaged) Te -= (1 - this.thr) * c.power / (c.redline * 2 * Math.PI / 60) * 0.32 * fr;
    let thrT = Te * c.ratio * 0.94;
    if (this.assist && thrT > 0 && wv - this.vx > 0.13 * Math.max(9, v)) thrT *= 0.45;
    if (this.assist && thrT > 0) thrT *= 1 - clamp(((this.slip[2] + this.slip[3]) / 2 - 0.85) * 1.3, 0, 0.8);
    let bt = this.brk * c.brake; if (this.assist && wv < v * 0.90 && v > 3) bt *= 0.22; if (this.assist) bt *= 1 - 0.8 * Math.min(1, Math.abs(this.ay) / (mu0 * G)) ** 2; bt = Math.min(bt, 900);
    const I = 0.42, tq = thrT - rearFx * RW; let nw = this.w + dt * (tq + dt * kst * RW * this.ax) / (I + dt * kst * RW * RW); // implicit in slip, so it stays stable at low speed
    const bd = dt * bt / (I + dt * kst * RW * RW); nw = nw > bd ? nw - bd : nw < -bd ? nw + bd : 0; this.w = nw;
    // body
    const aero = 0.5 * 1.2 * c.cda * (1 - (this.draft || 0) * 0.35) * this.vx * Math.abs(this.vx), [gx, gy] = slope(this.x, this.y), sx = -G * (gx * cs + gy * sn), sy = -G * (-gx * sn + gy * cs);
    const ax = (fx - aero) / m + sx, ay = fy / m + sy, Iz = m * 0.145;
    this.vx += (ax + this.r * this.vy) * dt; this.vy += (ay - this.r * this.vx) * dt; this.r += mz / Iz * dt; this.r *= 1 - dt * 0.25;
    this.ax += ((fx - aero) / m - this.ax) * Math.min(1, dt * 14); this.ay += (fy / m - this.ay) * Math.min(1, dt * 14);
    if (inp.thr < 0.02 && Math.abs(this.vx) < 0.15 && !inp.rev) { this.vx *= 0.9; this.vy *= 0.9; this.r *= 0.9; }
    if (inp.rev && this.vx > -2.2) this.vx -= 3 * dt; // pushing the kart back by hand
    this.yaw = wrapPi(this.yaw + this.r * dt);
    this.x += (Math.cos(this.yaw) * this.vx - Math.sin(this.yaw) * this.vy) * dt; this.y += (Math.sin(this.yaw) * this.vx + Math.cos(this.yaw) * this.vy) * dt;
    for (let i = 0; i < 4; i++) this.wrot[i] = (this.wrot[i] + (i > 1 ? this.w : (this.vx - this.r * WY[i]) / RF) * dt) % (2 * Math.PI);
    this.walls();
  }
  // impulse at world point with normal n, against an immovable surface
  walls() {
    const T = this.track; this.hit *= 0.9;
    for (const px of [0.62, -0.42]) {
      const cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), rx = cs * px, ry = sn * px, x = this.x + rx, y = this.y + ry, k = T.nearest(x, y), c = T.c[k];
      const dx = c[0] - x, dy = c[1] - y, d = Math.hypot(dx, dy), pen = d - (T.wall - 0.55); if (pen <= 0) continue;
      const nx = dx / d, ny = dy / d; this.x += nx * pen; this.y += ny * pen;
      let vx = cs * this.vx - sn * this.vy, vy = sn * this.vx + cs * this.vy; const m = this.cls.mass, Iz = m * 0.145;
      const cx = rx - nx * 0.55, cy = ry - ny * 0.55, ux = vx - this.r * cy, uy = vy + this.r * cx, vn = ux * nx + uy * ny; if (vn >= 0) continue;
      const rn = cx * ny - cy * nx, j = -(1.22) * vn / (1 / m + rn * rn / Iz), tx = -ny, ty = nx, vt = ux * tx + uy * ty, rt = cx * ty - cy * tx;
      const jt = clamp(-vt / (1 / m + rt * rt / Iz), -0.45 * j, 0.45 * j), jx = nx * j + tx * jt, jy = ny * j + ty * jt;
      vx += jx / m; vy += jy / m; this.r += (cx * jy - cy * jx) / Iz; this.r = clamp(this.r, -7, 7);
      this.vx = cs * vx + sn * vy; this.vy = -sn * vx + cs * vy; this.hit = Math.max(this.hit, -vn);
    }
  }
}

export function collide(a, b) {
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > 7) return 0;
  let worst = 0;
  for (const pa of [0.42, -0.42]) for (const pb of [0.42, -0.42]) {
    const ca = Math.cos(a.yaw), sa = Math.sin(a.yaw), cb = Math.cos(b.yaw), sb = Math.sin(b.yaw), R = 0.61;
    const ax = a.x + ca * pa, ay = a.y + sa * pa, bx = b.x + cb * pb, by = b.y + sb * pb, dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-6, pen = 2 * R - d;
    if (pen <= 0) continue;
    const nx = dx / d, ny = dy / d, ma = a.cls.mass, mb = b.cls.mass, Ia = ma * 0.145, Ib = mb * 0.145;
    a.x -= nx * pen / 2; a.y -= ny * pen / 2; b.x += nx * pen / 2; b.y += ny * pen / 2;
    const qx = (ax + bx) / 2, qy = (ay + by) / 2, rax = qx - a.x, ray = qy - a.y, rbx = qx - b.x, rby = qy - b.y;
    let avx = ca * a.vx - sa * a.vy, avy = sa * a.vx + ca * a.vy, bvx = cb * b.vx - sb * b.vy, bvy = sb * b.vx + cb * b.vy;
    const vn = (bvx - b.r * rby - avx + a.r * ray) * nx + (bvy + b.r * rbx - avy - a.r * rax) * ny; if (vn >= 0) continue;
    const ra = rax * ny - ray * nx, rb = rbx * ny - rby * nx, j = -1.15 * vn / (1 / ma + 1 / mb + 0.35 * (ra * ra / Ia + rb * rb / Ib));
    avx -= nx * j / ma; avy -= ny * j / ma; bvx += nx * j / mb; bvy += ny * j / mb; a.r -= 0.35 * ra * j / Ia; b.r += 0.35 * rb * j / Ib;
    a.vx = ca * avx + sa * avy; a.vy = -sa * avx + ca * avy; b.vx = cb * bvx + sb * bvy; b.vy = -sb * bvx + cb * bvy; worst = Math.max(worst, -vn);
  }
  return worst;
}

export class Driver {
  constructor(kart, skill, rnd) {
    this.kart = kart; this.skill = skill; this.prof = kart.track.speedProfile(kart.cls, 0.80 * skill); this.bias = 0; this.want = 0; this.rnd = rnd; this.wob = rnd() * 6; this.stuck = 0; this.in = { raw: 0, thr: 0, brk: 0 };
  }
  think(dt, karts, t) {
    const K = this.kart, T = K.track, n = T.n, v = Math.max(0, K.vx), ds = T.ds, k = K.k;
    // look for traffic ahead and pick a side
    let want = 0, ease = 1; const cs = Math.cos(K.yaw), sn = Math.sin(K.yaw);
    for (const o of karts) {
      if (o === K) continue; const dx = o.x - K.x, dy = o.y - K.y, f = dx * cs + dy * sn, l = -dx * sn + dy * cs;
      if (f > -1.2 && f < 5 + v * 0.55 && Math.abs(l) < 2.6) {
        const lat = (o.x - T.c[k][0]) * T.N[k][0] + (o.y - T.c[k][1]) * T.N[k][1], closing = v - o.vx;
        if (f > 1.4 && closing > -0.4) { const side = this.want && Math.abs(this.want) > 0.3 ? Math.sign(this.want) : (lat > 0 ? -1 : 1); want = side * 1.9; if (f < 2.6 && Math.abs(l) < 1.15) ease = 0.62; }
        else if (f <= 1.4) want = l > 0 ? -0.9 : 0.9;
      }
    }
    this.want = want; this.bias += clamp(want - this.bias, -1.7 * dt, 1.7 * dt);
    const Ld = 2.3 + 0.30 * v, i = (k + Math.round(Ld / ds)) % n, lim = T.hw - 0.85, off = clamp(T.o[i] + this.bias + 0.12 * Math.sin(t * 0.7 + this.wob), -lim, lim);
    const tx = T.c[i][0] + T.N[i][0] * off - K.x, ty = T.c[i][1] + T.N[i][1] * off - K.y, al = wrapPi(Math.atan2(ty, tx) - K.yaw), D = Math.hypot(tx, ty);
    const kap = this.kap = 2 * Math.sin(al) / D, beta = v > 3 ? Math.atan2(K.vy, K.vx) : 0;
    this.in.raw = clamp(WB * kap + 0.055 * clamp(kap * v - K.r, -2, 2) + 0.35 * beta, -0.42, 0.42);
    const ah = (k + 1 + Math.round(v * 0.10 / ds)) % n; let vt = this.prof.v[ah] * (1 - 0.03 * Math.abs(this.bias)) * Math.sqrt(K.grip); // cold or cooked tyres: slow down for them if (K.off > 1) vt = Math.min(vt, 11);
    const e = vt - v; this.in.thr = e > 0 ? clamp(0.35 + e * 0.8, 0, 1) * ease : e > -0.5 ? 0.25 : 0; this.in.brk = e < -0.6 ? clamp(-e * 0.45, 0, 1) : 0; this.in.rev = false;
    this.stuck = v < 1 ? this.stuck + dt : 0;
    return this.in;
  }
}

export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const IDLE = { steer: 0, thr: 0, brk: 1 };
export class Race {
  constructor(track, { cls = 'race', laps = 3, rivals = 5, level = 1, assist = true, player = true, seed = 1, slot = null } = {}) {
    this.track = track; this.cls = CLASSES[cls]; this.laps = laps; this.t = 0; this.state = 'grid'; this.lights = 0; this.karts = []; this.ai = []; this.events = [];
    const r = this.rnd = rng(seed), total = rivals + (player ? 1 : 0); this.player = player ? new Kart(track, this.cls, 0) : null;
    if (player) { this.player.assist = assist; this.karts.push(this.player); }
    const base = [0.86, 0.94, 1.0][level];
    for (let i = 0; i < rivals; i++) { const k = new Kart(track, this.cls, i + (player ? 1 : 0)); k.pow = 0.985 + 0.02 * r(); this.karts.push(k); this.ai.push(new Driver(k, base * (0.965 + 0.045 * r()), r)); }
    const order = this.karts.slice(); if (player) { order.shift(); order.splice(slot ?? Math.min(rivals, Math.max(2, rivals - 1)), 0, this.player); }
    order.forEach((k, g) => { const i = (track.start - 7 - g * 4 + track.n) % track.n, s = (g % 2 ? 1 : -1) * 2.1, c = track.c[i], N = track.N[i], t = track.t[i]; k.place(c[0] + N[0] * s, c[1] + N[1] * s, Math.atan2(t[1], t[0])); k.k = i; k.sp = null; k.prog = -(7 + g * 4) * track.ds; k.good = i; k.pos = g + 1; });
    this.hold = 1.2 + 1.3 * r(); this.bestTrace = null; this.trace = [];
  }
  s(k) { const T = this.track, c = T.c[k.k], t = T.t[k.k]; return ((k.k - T.start + T.n) % T.n) * T.ds + (k.x - c[0]) * t[0] + (k.y - c[1]) * t[1]; }
  respawn(k) { const T = this.track, i = k.good, c = T.c[i], t = T.t[i], N = T.N[i]; let s = T.o[i]; k.place(c[0] + N[0] * s, c[1] + N[1] * s, Math.atan2(t[1], t[0])); k.k = i; k.ghost = 2.5; k.sp = null; const q = this.s(k); k.prog += wrapL(q - ((k.prog % T.L) + T.L) % T.L, T.L); k.sp = q; }
  step(dt, input) { // dt is one 1/60 s frame, split into four physics substeps
    this.t += dt; const run = this.state === 'race' || this.state === 'done';
    if (this.state === 'grid') { const q = Math.floor(this.t - 1); if (q > this.lights && this.lights < 5) { this.lights++; this.events.push(['light', this.lights]); } if (this.lights === 5 && this.t > 6 + this.hold) { this.state = 'race'; this.lights = 0; this.t0 = this.t; this.events.push(['go']); } }
    const ins = this.karts.map(k => k === this.player && !k.finish ? (run ? input : { ...input, brk: 1, thr: input.thr }) : null);
    this.ai.forEach(a => { ins[this.karts.indexOf(a.kart)] = run ? a.think(dt, this.karts, this.t) : IDLE; });
    if (this.player && this.player.finish) { this.cool ??= new Driver(this.player, 0.72, this.rnd); ins[0] = this.cool.think(dt, this.karts, this.t); }
    for (const k of this.karts) { // slipstream
      let d = 0; if (k.vx > 12) for (const o of this.karts) if (o !== k) { const dx = o.x - k.x, dy = o.y - k.y, f = dx * Math.cos(k.yaw) + dy * Math.sin(k.yaw), l = Math.abs(-dx * Math.sin(k.yaw) + dy * Math.cos(k.yaw)); if (f > 1 && f < 11 && l < 1) d = Math.max(d, (1 - f / 11) * (1 - l)); } k.draft = d;
    }
    for (let q = 0; q < 4; q++) {
      this.karts.forEach((k, i) => { if (!run) { const x = k.x, y = k.y, w = k.yaw; k.step(dt / 4, { ...ins[i], brk: 1 }); k.x = x; k.y = y; k.yaw = w; k.vx = k.vy = k.r = k.w = 0; if (ins[i].thr > 0.05) k.rpm += (k.cls.clutch * 1.25 - k.rpm) * 0.1; } else k.step(dt / 4, ins[i]); });
      if (run) for (let i = 0; i < this.karts.length; i++) for (let j = i + 1; j < this.karts.length; j++) { const a = this.karts[i], b = this.karts[j]; if (a.ghost > 0 || b.ghost > 0) continue; const h = collide(a, b); if (h > 0.4) { a.hit = Math.max(a.hit, h); b.hit = Math.max(b.hit, h); this.events.push(['bump', a, b, h]); } }
    }
    if (!run) return;
    const T = this.track, half = T.L / 2;
    for (const k of this.karts) {
      if (k.ghost > 0) k.ghost -= dt; k.lapT += dt;
      const o = k.sp ?? this.s(k), nk = T.nearest(k.x, k.y); let near = nk; const gap = Math.abs(((nk - k.k + T.n * 1.5) % T.n) - T.n / 2);
      if (gap > 25) near = T.refine(k.k, k.x, k.y, 8); // on another part of the circuit: keep following our own section
      k.k = near; k.sp = this.s(k); let ds = k.sp - o; if (ds > half) ds -= T.L; if (ds < -half) ds += T.L; const p0 = k.prog; k.prog += ds;
      const d = Math.hypot(k.x - T.c[near][0], k.y - T.c[near][1]); if (d < T.hw + 1 && gap <= 25) { k.good = near; k.lost = 0; } else if (gap > 25 || d > T.wall + 1) k.lost += dt;
      const t = T.t[near]; k.wrong = k.vx > 2 && Math.cos(k.yaw) * t[0] + Math.sin(k.yaw) * t[1] < -0.3;
      if (k.off === 4 && k.prog > 0) k.cut = true;
      if (k.lost > 1.6) { this.respawn(k); this.events.push(['reset', k]); }
      const l0 = Math.floor(p0 / T.L), l1 = Math.floor(k.prog / T.L);
      if (l1 > l0 && l1 >= k.lap) {
        const over = (k.prog - l1 * T.L) / Math.max(1, k.vx);
        if (l1 >= 1 && !k.finish) { const time = k.lapT - over; k.laps.push(time); k.last = time; if (time < k.best) { k.best = time; if (k === this.player) this.bestTrace = this.trace; } this.events.push(['lap', k, time, time === k.best]); }
        k.lapT = over; k.lap = l1 + 1; if (k === this.player) this.trace = [];
        if (this.laps && l1 >= this.laps && !k.finish) { k.finish = this.t - this.t0 - over; this.events.push(['finish', k]); if (k === this.player || !this.player) this.state = 'done'; }
      }
      if (k === this.player && k.lap > 0) this.trace[Math.floor((k.prog - (k.lap - 1) * T.L) / 5)] = k.lapT;
    }
    for (const a of this.ai) if (a.stuck > 3.5) { a.stuck = 0; this.respawn(a.kart); }
    this.order = this.karts.slice().sort((a, b) => (a.finish || b.finish) ? ((a.finish || 1e9) - (b.finish || 1e9) || b.prog - a.prog) : b.prog - a.prog); this.order.forEach((k, i) => k.pos = i + 1);
  }
}

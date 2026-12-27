// All sound is synthesised: exhaust pulses, tyre scrub, wind, kerbs and impacts.
const RIB = .5; // metres between kerb ribs
export class Sound {
  constructor() { this.on = false; this.vol = .8; }
  start(strokes) {
    if (!this.ctx) {
      const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.out.connect(cp).connect(c.destination);
      const n = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = (type, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random()); return { b, g, s }; };
      this.sq = noise('bandpass', 950, 5); this.sq2 = noise('bandpass', 1650, 9); this.wind = noise('lowpass', 500, .3); this.road = noise('lowpass', 140, .8); this.grass = noise('bandpass', 420, .7);
      // kerb: one sharp pulse per rib, heard through the frame (fixed resonances); the rear axle repeats it a wheelbase later
      const osc = (type, f) => { const o = c.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.start(); return o; }, gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, filt = (type, f, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
      const H = 48, re = new Float32Array(H), im = new Float32Array(H); for (let i = 1; i < H; i++) re[i] = Math.exp(-i / 26); const pulse = c.createPeriodicWave(re, im);
      const k = this.kerb = { o: osc(pulse, 20), d: c.createDelay(1), g: gain(0), p: c.createStereoPanner() }, sum = gain(1); k.o.connect(sum); k.o.connect(k.d); const rear = gain(.8); k.d.connect(rear).connect(sum);
      for (const [f, q, v] of [[95, 1.4, 1.5], [260, 2.2, .8], [720, 1.6, .35]]) { const b = filt('bandpass', f, q), g = gain(v); sum.connect(b).connect(g).connect(k.g); } k.g.connect(k.p).connect(this.out);
      // tyre squeal: rubber sticking and letting go, a tone that wanders with the grip
      const sl = this.squeal = { o: osc('sawtooth', 600), g: gain(0) }, wob = c.createBufferSource(), wl = filt('lowpass', 28, .7), wg = gain(420); wob.buffer = n; wob.loop = true; wob.start(); wob.connect(wl).connect(wg).connect(sl.o.frequency); sl.o.connect(filt('bandpass', 1500, 1.1)).connect(sl.g); sl.g.connect(this.out);
      this.chain = { o: osc('triangle', 100), g: gain(0) }; this.chain.o.connect(this.chain.g).connect(this.out); // chain running over an 80-tooth sprocket
      this.engines = [];
    }
    this.ctx.resume(); this.on = true; if (this.strokes !== strokes) { this.strokes = strokes; this.buf = this.engine(strokes); this.engines.forEach(e => { e.s.stop(); e.g.disconnect(); }); this.engines = []; }
  }
  engine(st) { // looped exhaust note: every firing pulse excites a few pipe resonances, with cycle-to-cycle variation
    const c = this.ctx, sr = c.sampleRate, ref = this.ref = st === 2 ? 9000 : 3600, per = sr * 60 / ref * (st === 2 ? 1 : 2), N = st === 2 ? 48 : 20, len = Math.round(per * N), b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
    const R = st === 2 ? [[310, 90, .9], [760, 170, .75], [1480, 260, .55], [2650, 420, .34], [4300, 700, .16]] : [[88, 34, 1], [190, 60, .8], [430, 130, .5], [980, 260, .26], [2100, 600, .10]];
    for (let k = 0; k < N; k++) { const o = k * per, a = 1 + (Math.random() - .5) * (st === 2 ? .22 : .28), ph = Math.random() * .25; for (let i = 0; i < per * 4; i++) { const t = i / sr, q = Math.round(o + i) % len; let v = 0; for (const [f, w, g] of R) v += g * Math.exp(-t * w * 3.14) * Math.sin(6.283 * f * t + ph); v += (Math.random() - .5) * .5 * Math.exp(-t * (st === 2 ? 900 : 380)); d[q] += v * a * (1 - Math.exp(-t * 9000)); } }
    let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] / m * 2.2) * .8; return b;
  }
  voice(i) { return this.engines[i] ??= (() => { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.buf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200; const g = c.createGain(); g.gain.value = 0; const p = c.createStereoPanner(); s.connect(f).connect(g).connect(p).connect(this.out); s.start(0, Math.random() * .1); return { s, f, g, p }; })(); }
  update(karts, me, ear, cockpit) { // ear: {x, y, yaw}
    if (!this.on) return; const t = this.ctx.currentTime, set = (p, v, k = .04) => p.setTargetAtTime(v, t, k);
    karts.forEach((k, i) => { const e = this.voice(i), dx = k.x - ear.x, dy = k.y - ear.y, D = Math.hypot(dx, dy), own = k === me; const rv = own ? 0 : (k.vx * Math.cos(k.yaw) * dx + k.vx * Math.sin(k.yaw) * dy) / Math.max(4, D) - (me ? (me.vx * Math.cos(me.yaw) * dx + me.vx * Math.sin(me.yaw) * dy) / Math.max(4, D) : 0);
      const load = .35 + .65 * k.thr, r = k.rpm / this.ref * (1 - rv / 343); set(e.s.playbackRate, Math.max(.12, r * (1 + Math.sin(t * 31 + i) * .004)), .02); set(e.f.frequency, (own && cockpit ? 2600 : 1900) * (.35 + load) * (own ? 1 : 12 / (12 + D)) + 260); set(e.g.gain, (own ? .40 : .42 * 5 / (5 + D)) * load); set(e.p.pan, own ? .12 : Math.max(-.9, Math.min(.9, (dx * Math.sin(ear.yaw) - dy * Math.cos(ear.yaw)) / Math.max(4, D)))); });
    for (let i = karts.length; i < this.engines.length; i++) set(this.engines[i].g.gain, 0);
    if (me) { const v = me.speed, s = me.surf.reduce((a, q, i) => a + (q < 2 ? Math.max(0, me.slip[i] - .85) * me.fz[i] : 0), 0) / 900, sk = Math.min(1, s) * Math.min(1, v / 7), of = me.surf.filter(q => q === 2).length / 4; set(this.sq.g.gain, sk * .26); set(this.sq2.g.gain, sk * sk * .16); set(this.sq.b.frequency, 760 + 420 * Math.min(1, s) + v * 6); set(this.sq2.b.frequency, 1350 + 500 * Math.min(1, s)); set(this.wind.g.gain, (v / 32) ** 2 * .38); set(this.wind.b.frequency, 260 + v * 24); set(this.road.g.gain, Math.min(1, v / 18) * (.22 + 1.5 * me.bump)); set(this.grass.g.gain, of * Math.min(1, v / 9) * .4);
      const on = me.surf.map(q => q === 1 ? 1 : 0), left = on[0] + on[2], right = on[1] + on[3], kv = Math.max(1, v); set(this.kerb.o.frequency, kv / RIB, .015); set(this.kerb.d.delayTime, Math.min(.9, 1.05 / kv), .03); set(this.kerb.g.gain, Math.min(1, (left + right) / 2) * Math.min(1, v / 7) * .55, .02); set(this.kerb.p.pan, (right - left) * .22);
      set(this.squeal.o.frequency, 540 + 170 * Math.min(1, s) + v * 5); set(this.squeal.g.gain, sk * sk * .11); set(this.road.b.frequency, 90 + v * 7);
      set(this.chain.o.frequency, Math.abs(me.w) * 80 / 6.2832); set(this.chain.g.gain, Math.min(1, v / 14) * .010); }
    else for (const n of [this.sq, this.sq2, this.wind, this.road, this.grass, this.kerb, this.squeal, this.chain]) set(n.g.gain, 0);
  }
  hit(a) { if (!this.on) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.nb; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + .18); const g = c.createGain(); g.gain.setValueAtTime(Math.min(1, a / 5) * .9, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + .3); }
  beep(hz, d = .18) { if (!this.on) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; o.type = 'triangle'; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); }
  mute(m) { this.vol = m ? 0 : .8; if (this.out) this.out.gain.setTargetAtTime(this.vol, this.ctx.currentTime, .03); }
  pause(p) { if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
}

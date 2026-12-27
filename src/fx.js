// Tyre smoke, dust, skid marks and the image pipeline.
import * as THREE from 'three';
import { height } from './sim.js';

export class Particles {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2); this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 3);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 col; attribute vec2 sz; uniform float uH; flat varying vec4 vC; flat varying float vR; void main(){ vC = col; vR = sz.y; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * m; gl_PointSize = min(600., sz.x * uH * projectionMatrix[1][1] / max(.2, -m.z)); vC.a *= smoothstep(.3, 1.6, -m.z); }',
      fragmentShader: `flat varying vec4 vC; flat varying float vR; float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; float c = cos(vR), s = sin(vR); vec2 r = mat2(c,-s,s,c) * q; float k = n(r * 2.3 + vR * 9.) * .65 + n(r * 5.1 + vR) * .35; float a = smoothstep(1., .15, length(q) + (k - .5) * .75) * vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb * (.75 + .5 * k + .2 * -q.y), a); }` });
    const o = new THREE.Points(g, this.m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o);
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, life, grow = 2) { const i = this.i; this.i = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([r, g, b, a], i * 4); this.s.set([size, Math.random() * 6.28], i * 2); this.l.set([life, a / life, grow * size / life], i * 3); }
  update(dt) {
    for (let i = 0; i < this.n; i++) { if (this.l[i * 3] <= 0) { this.c[i * 4 + 3] = 0; continue; } this.l[i * 3] -= dt; for (let k = 0; k < 3; k++) { this.p[i * 3 + k] += this.v[i * 3 + k] * dt; this.v[i * 3 + k] *= 1 - 1.6 * dt; } this.c[i * 4 + 3] = Math.max(0, this.c[i * 4 + 3] - this.l[i * 3 + 1] * dt); this.s[i * 2] += this.l[i * 3 + 2] * dt; }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

export class Skids {
  constructor(scene, n = 2600) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 12); this.c = new Float32Array(n * 16); const ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; scene.add(o); this.last = new Map();
  }
  mark(key, x, y, yaw, w, a, grass) {
    const L = this.last.get(key); if (a < .04) { if (L) this.last.delete(key); return; }
    const nx = -Math.sin(yaw) * w, ny = Math.cos(yaw) * w, P = [x + nx, y + ny, x - nx, y - ny]; if (!L) { this.last.set(key, { P, a, x, y }); return; }
    const d = (x - L.x) ** 2 + (y - L.y) ** 2; if (d < .05) return; if (d > 4) { this.last.set(key, { P, a, x, y }); return; }
    const i = this.i; this.i = (i + 1) % this.n; const h = (a, b) => height(a, b) + .006; const Q = [[L.P[0], L.P[1]], [L.P[2], L.P[3]], [P[0], P[1]], [P[2], P[3]]], c = grass ? [.10, .07, .04] : [.012, .012, .013];
    Q.forEach((q, k) => { this.p.set([q[0], h(q[0], q[1]), -q[1]], i * 12 + k * 3); this.c.set([...c, k < 2 ? L.a : a], i * 16 + k * 4); }); this.last.set(key, { P, a, x, y });
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  clear() { this.c.fill(0); this.g.attributes.color.needsUpdate = true; this.last.clear(); }
}

// Image pipeline: HDR scene -> ambient occlusion -> bloom pyramid -> eye adaptation -> motion blur + film tone -> anti-aliasing and grain.
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
const DEPTH = 'uniform sampler2D tD; uniform vec2 nf; float vz(vec2 u){ float d = texture2D(tD, u).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }'; // distance along the view axis, metres
const pass = (fs, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: fs });
const V2 = () => new THREE.Vector2(), M4 = () => new THREE.Matrix4();

export class Final {
  constructor(r) {
    this.r = r; this.rt = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.prev = M4(); this.has = false; this.nf = V2(); this.exposure = 1;
    // horizon-based ambient occlusion (GTAO), half resolution
    this.ao = pass(`varying vec2 v; ${DEPTH} ${IGN} uniform vec2 res, pj;
      vec3 P(vec2 u){ float z = vz(u); return vec3((u * 2. - 1.) / pj * z, -z); }
      void main(){ vec3 p = P(v); float z = -p.z; if (z > 90.) { gl_FragColor = vec4(1., z, 0., 1.); return; } vec2 e = 1. / res;
        vec3 l = P(v - vec2(e.x, 0.)), r = P(v + vec2(e.x, 0.)), b = P(v - vec2(0., e.y)), t = P(v + vec2(0., e.y));
        vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p, N = normalize(cross(dx, dy)), V = normalize(-p);
        float R = .55 + z * .012, px = min(R * pj.y / z * .5 * res.y, 110.), n1 = ign(gl_FragCoord.xy), n2 = fract(n1 * 7.13 + .37), vis = 0.; if (px < 1.5) { gl_FragColor = vec4(1., z, 0., 1.); return; }
        for (int s = 0; s < 3; s++) { float ph = (float(s) + n1) * 1.04719755; vec2 o = vec2(cos(ph), sin(ph)); vec3 D = vec3(o, 0.), oD = D - dot(D, V) * V, ax = normalize(cross(D, V)), pN = N - ax * dot(N, ax); float lN = length(pN), cN = clamp(dot(pN, V) / max(lN, 1e-4), 0., 1.), n = sign(dot(oD, pN)) * acos(cN);
          vec2 h = vec2(-1.); for (int i = 0; i < 5; i++) { float q = (float(i) + n2) / 5.; q = q * q * px + 1.; vec2 u = o * q * e;
            vec3 a = P(v + u) - p, c = P(v - u) - p; float la = length(a), lc = length(c); h.x = max(h.x, mix(-1., dot(a, V) / la, clamp(1.6 - 1.6 * la / R, 0., 1.))); h.y = max(h.y, mix(-1., dot(c, V) / lc, clamp(1.6 - 1.6 * lc / R, 0., 1.))); }
          float h0 = n + max(-acos(h.y) - n, -1.5708), h1 = n + min(acos(h.x) - n, 1.5708); vis += lN * .25 * ((cN + 2. * h0 * sin(n) - cos(2. * h0 - n)) + (cN + 2. * h1 * sin(n) - cos(2. * h1 - n))); }
        gl_FragColor = vec4(mix(clamp(vis / 3., 0., 1.), 1., smoothstep(55., 90., z)), z, 0., 1.); }`, { tD: null, nf: this.nf, res: V2(), pj: V2() });
    this.aoB = pass('varying vec2 v; uniform sampler2D t; uniform vec2 res; void main(){ vec2 c = texture2D(t, v).rg; float a = 0., w = 0.; for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec2 s = texture2D(t, v + (vec2(float(i), float(j)) - 1.5) / res).rg; float k = exp(-abs(s.g - c.g) / (c.g * .02 + .01)); a += s.r * k; w += k; } gl_FragColor = vec4(a / max(w, 1e-4), c.g, 0., 1.); }', { t: null, res: V2() });
    // bloom: progressive down- and up-sampling, so bright sources glow over many scales
    this.dn = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 e; uniform float first; vec3 g(vec2 o){ vec3 c = min(texture2D(t, v + o * e).rgb, 40.); return first > .5 ? c / (1. + max(c.r, max(c.g, c.b))) : c; }
      void main(){ vec3 c = g(vec2(0.)) * .125 + (g(vec2(-2, 2)) + g(vec2(2, 2)) + g(vec2(-2, -2)) + g(vec2(2, -2))) * .03125 + (g(vec2(0, 2)) + g(vec2(-2, 0)) + g(vec2(2, 0)) + g(vec2(0, -2))) * .0625 + (g(vec2(-1, 1)) + g(vec2(1, 1)) + g(vec2(-1, -1)) + g(vec2(1, -1))) * .125;
        if (first > .5) c /= max(1e-4, 1. - max(c.r, max(c.g, c.b))); gl_FragColor = vec4(c, 1.); }`, { t: null, e: V2(), first: 0 });
    this.up = pass('varying vec2 v; uniform sampler2D t, u; uniform vec2 e; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb * 4.; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)); c += texture2D(t, v + o * e).rgb * 2. + texture2D(t, v + vec2(o.x - o.y, o.x + o.y) * e).rgb; } gl_FragColor = vec4(mix(texture2D(u, v).rgb, c / 16., k), 1.); }', { t: null, u: null, e: V2(), k: .6 });
    // eye adaptation: centre-weighted log average, eased over time
    this.lum = pass('uniform sampler2D t, last; uniform float k; void main(){ float s = 0., w = 0.; for (int j = 0; j < 8; j++) for (int i = 0; i < 12; i++) { vec2 u = (vec2(float(i), float(j)) + .5) / vec2(12., 8.), q = u - vec2(.5, .42); float a = exp(-dot(q, q) * 5.); s += a * log(max(.004, dot(texture2D(t, u).rgb, vec3(.2126, .7152, .0722)))); w += a; } gl_FragColor = vec4(mix(texture2D(last, vec2(.5)).r, s / w, k), 0., 0., 1.); }', { t: null, last: null, k: 1 });
    this.m = pass(`varying vec2 v; uniform sampler2D tC, tA, tB, tL; ${DEPTH} ${IGN} uniform mat4 inv, prev; uniform float k, t, exp_; uniform vec2 res; uniform vec3 sun;
      vec3 film(vec3 c){ // AgX display transform (T. Sobotka) with a mild print-film contrast on top
        c = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956) * c; c = mat3(.856627153, .137318973, .111898213, .0951212405, .761241991, .0767994186, .0482516061, .101439036, .811302368) * c;
        c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
        float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.38)); l = pow(max(l, 0.), 1.38); c = max(l + 1.40 * (c - l), 0.);
        c = mat3(1.12710058, -.14132976, -.14132976, -.11060664, 1.15782370, -.11060664, -.01649394, -.01649394, 1.25193641) * c; c = pow(max(c, 0.), vec3(2.2));
        c = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187) * c; return clamp(c, 0., 1.); }
      void main(){ vec4 c = texture2D(tC, v); vec3 col = min(c.rgb, 60.); float ao = texture2D(tA, v).r; col *= mix(ao, 1., .55 * smoothstep(.25, 1.6, dot(col, vec3(.333)))); // direct sun is not occluded by nearby creases
        if (k > 0. && c.a > .95) { float d = texture2D(tD, v).r, z0 = vz(v); vec4 w = inv * vec4(v * 2. - 1., d * 2. - 1., 1.); w /= w.w; vec4 p = prev * w; vec2 q = p.xy / p.w * .5 + .5, vel = (v - q) * k; float L = length(vel * res); vel *= min(1., 48. / max(L, .001));
          if (L > .8) { float j = ign(gl_FragCoord.xy + fract(t) * 61.) - .5, n = 1.; for (int i = 0; i < 10; i++) { vec2 u = v + vel * ((float(i) + .5 + j) / 10. - .5); vec4 s = texture2D(tC, u); float z = vz(u), o = step(.95, s.a) * step(z0 * .7, z) * step(z, z0 * 1.5); col += min(s.rgb, 60.) * o; n += o; } col /= n; } } // karts (alpha 0) stay sharp and never smear
        col = mix(col, texture2D(tB, v).rgb, .045);
        if (sun.z > 0.) { vec2 q = (v - sun.xy) * vec2(res.x / res.y, 1.); float l = length(q); col += vec3(1., .90, .74) * sun.z * (.16 * exp(-l * 4.6) + .05 * exp(-l * 1.3)); } // veiling glare
        float ev = clamp(.27 / exp(texture2D(tL, vec2(.5)).r), .8, 1.5); vec2 q = v - .5; q.x *= .85; col *= exp_ * ev * (1. - dot(q, q) * .34);
        col = film(col); col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col)); gl_FragColor = vec4(col, dot(col, vec3(.299, .587, .114))); }`,
      { tC: null, tA: null, tB: null, tL: null, tD: null, nf: this.nf, inv: M4(), prev: M4(), k: 0, t: 0, exp_: 1, res: V2(), sun: new THREE.Vector3() });
    // FXAA cleans the edges multisampling cannot (HDR highlights, foliage), then light sharpening and grain
    this.aa = pass(`varying vec2 v; uniform sampler2D tI; uniform vec2 e; uniform float t; ${IGN}
      void main(){ vec4 M = texture2D(tI, v); float nw = texture2D(tI, v + vec2(-1, -1) * e).a, ne = texture2D(tI, v + vec2(1, -1) * e).a, sw = texture2D(tI, v + vec2(-1, 1) * e).a, se = texture2D(tI, v + vec2(1, 1) * e).a, lo = min(M.a, min(min(nw, ne), min(sw, se))), hi = max(M.a, max(max(nw, ne), max(sw, se))); vec3 c = M.rgb;
        if (hi - lo > max(.05, hi * .125)) { vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se)); float r = max((nw + ne + sw + se) * .03125, .0078); d = clamp(d / (min(abs(d.x), abs(d.y)) + r), -8., 8.) * e; vec4 A = .5 * (texture2D(tI, v + d * (1. / 3. - .5)) + texture2D(tI, v + d * (2. / 3. - .5))), B = A * .5 + .25 * (texture2D(tI, v - d * .5) + texture2D(tI, v + d * .5)); c = B.a < lo || B.a > hi ? A.rgb : B.rgb; }
        else { vec3 s = texture2D(tI, v + vec2(e.x, 0.)).rgb + texture2D(tI, v - vec2(e.x, 0.)).rgb + texture2D(tI, v + vec2(0., e.y)).rgb + texture2D(tI, v - vec2(0., e.y)).rgb; c += clamp((c - s * .25) * .30, -.035, .035); }
        float g = ign(gl_FragCoord.xy + fract(t * 7.) * 97.) + ign(gl_FragCoord.yx + fract(t * 5.) * 53.) - 1.; c += g * .016 * (1. - .6 * M.a); gl_FragColor = vec4(c, 1.); }`, { tI: null, e: V2(), t: 0 });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
  }
  size(w, h, samples) {
    for (const t of this.all || []) t.dispose(); const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt = mk(w, h, { samples, depthBuffer: true, depthTexture: d }); this.a0 = mk(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.a1 = mk(w / 2, h / 2);
    this.D = []; this.U = []; for (let i = 0, a = w / 2, b = h / 2; i < 6 && Math.min(a, b) >= 4; i++, a /= 2, b /= 2) { this.D.push(mk(a, b)); this.U.push(mk(a, b)); }
    this.l0 = mk(1, 1); this.l1 = mk(1, 1); this.ldr = mk(w, h, { type: THREE.UnsignedByteType }); this.all = [this.rt, this.a0, this.a1, ...this.D, ...this.U, this.l0, this.l1, this.ldr];
    this.ao.uniforms.tD.value = this.m.uniforms.tD.value = d; this.ao.uniforms.res.value.set(this.a0.width, this.a0.height); this.aoB.uniforms.res.value.copy(this.ao.uniforms.res.value); this.m.uniforms.res.value.set(w, h); this.aa.uniforms.e.value.set(1 / w, 1 / h); this.has = false; this.fresh = true;
  }
  run(m, to, u) { for (const k in u) m.uniforms[k].value = u[k]; this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.cam); }
  render(scene, cam, dt, t, blur, sunDir) {
    const r = this.r, u = this.m.uniforms, { D, U } = this; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const vp = M4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), pe = cam.projectionMatrix.elements;
    this.nf.set(cam.near, cam.far); this.ao.uniforms.pj.value.set(pe[0], pe[5]); this.run(this.ao, this.a0, {}); this.run(this.aoB, this.a1, { t: this.a0.texture });
    D.forEach((d, i) => { const s = i ? D[i - 1] : this.rt; this.dn.uniforms.e.value.set(1 / s.width, 1 / s.height); this.run(this.dn, d, { t: s.texture, first: i ? 0 : 1 }); });
    let last = D[D.length - 1]; for (let i = D.length - 2; i >= 0; i--) { this.up.uniforms.e.value.set(1 / last.width, 1 / last.height); this.run(this.up, U[i], { t: last.texture, u: D[i].texture }); last = U[i]; }
    this.run(this.lum, this.l1, { t: D[Math.min(4, D.length - 1)].texture, last: this.l0.texture, k: this.fresh ? 1 : 1 - Math.exp(-dt * 1.8) }); [this.l0, this.l1] = [this.l1, this.l0]; this.fresh = false;
    u.inv.value.copy(vp).invert(); u.prev.value.copy(this.has ? this.prev : vp); u.k.value = this.has ? blur * Math.min(2, (1 / 75) / Math.max(dt, .004)) : 0; u.t.value = t; u.exp_.value = this.exposure; this.prev.copy(vp); this.has = true;
    const p = sunDir.clone().multiplyScalar(500).add(cam.position).project(cam), f = p.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) * .55) : 0; u.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, f);
    this.run(this.m, this.ldr, { tC: this.rt.texture, tA: this.a1.texture, tB: last.texture, tL: this.l0.texture }); this.run(this.aa, null, { tI: this.ldr.texture, t });
  }
}

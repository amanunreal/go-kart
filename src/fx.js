// Tyre smoke, dust, skid marks and the final image pass (depth-based motion blur, tone mapping, grain).
import * as THREE from 'three';
import { height } from './sim.js';

export class Particles {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2); this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 3);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 col; attribute vec2 sz; uniform float uH; varying vec4 vC; varying float vR; void main(){ vC = col; vR = sz.y; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * m; gl_PointSize = min(600., sz.x * uH * projectionMatrix[1][1] / max(.2, -m.z)); vC.a *= smoothstep(.3, 1.6, -m.z); }',
      fragmentShader: `varying vec4 vC; varying float vR; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 45758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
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

export class Final {
  constructor(r) {
    this.r = r; this.rt = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.prev = new THREE.Matrix4(); this.has = false;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tD: { value: null }, inv: { value: new THREE.Matrix4() }, prev: { value: new THREE.Matrix4() }, k: { value: 0 }, t: { value: 0 }, exp: { value: 1 }, res: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3() }, hurt: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform sampler2D tC, tD; uniform mat4 inv, prev; uniform float k, t, exp, hurt; uniform vec2 res; uniform vec3 sun;
        float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
        vec3 tone(vec3 c){ // filmic curve, warm highlights / cool shade split
          c *= exp; float l = dot(c, vec3(.2126,.7152,.0722));
          c = mix(c * vec3(.88, .96, 1.14), c * vec3(1.14, 1.02, .84), smoothstep(.02, .55, l)); // Stage 5: hard warm sun / cool shade split
          c += vec3(-.014, .003, .045) * smoothstep(.22, .95, c.b) * step(c.r * 1.02, c.b); // Stage 6: sky texture now saturated blue, lift halved
          c = mix(c, vec3(l), .07 + smoothstep(.9, 5., l) * .34); c *= vec3(.985, 1.0, 1.012); c = max(c - .0022, 0.); // Stage 5 keep colour
          c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return clamp(c, 0., 1.); }
        void main(){
          vec4 c = texture2D(tC, v); vec3 col = c.rgb;
          if (k > 0. && c.a > .5) {
            float d = texture2D(tD, v).r; float dist0 = 312. / max(2600.06 - (d * 2. - 1.) * 2599.94, .001);
            vec4 w = inv * vec4(v * 2. - 1., d * 2. - 1., 1.); w /= w.w; vec4 p = prev * w; vec2 q = p.xy / p.w * .5 + .5, vel = (v - q) * k;
            vel *= smoothstep(2.4, 8.0, dist0); // Stage 7 ghost fix: player kart/cockpit (near, camera-locked) gets no smear; track/rivals keep speed blur
            float L = length(vel * res); vel *= min(1., 46. / max(L, .001));
            if (L > .7) { float j = h(gl_FragCoord.xy + fract(t) * 61.) - .5, n = 1.; for (int i = 0; i < 8; i++) { vec2 uv2 = v + vel * ((float(i) + .5 + j) / 8. - .5); vec4 s = texture2D(tC, uv2);
              float dn2 = texture2D(tD, uv2).r; float distN2 = 312. / max(2600.06 - (dn2 * 2. - 1.) * 2599.94, .001);
              float o = step(.5, s.a) * step(dist0 * .72, distN2) * step(distN2, dist0 * 1.45); // depth-gate: no foreground/background bleed halo
              col += s.rgb * o; n += o; } col /= n; }
          }
          // depth AO: darken creases where neighbours sit closer than this pixel
          { float d0 = texture2D(tD, v).r; float dist = 312. / max(2600.06 - (d0 * 2. - 1.) * 2599.94, .001);
            if (dist < 70.) { float occ = 0.; vec2 e0 = 1. / res; float rad = clamp(90. / max(dist, 1.), 2., 9.); // Stage 7: tighter AO radius, less dark halo ring at kart edges
              for (int i = 0; i < 4; i++) { vec2 o = vec2(cos(float(i) * 1.571 + .78), sin(float(i) * 1.571 + .78)) * e0 * rad;
                float dn = texture2D(tD, v + o).r; float distN = 312. / max(2600.06 - (dn * 2. - 1.) * 2599.94, .001);
                occ += clamp((dist - distN - .015) * 1.6, 0., 1.); }
              col *= 1. - .52 * clamp(occ / 4., 0., 1.) * (1. - smoothstep(18., 60., dist)); // Stage 5 deeper contact AO
              // far-field DOF: background softens, kart/track foreground stays sharp
              float dof = smoothstep(17., 80., dist) * .72; // Stage 5 DOF
              if (dof > .01) { vec3 bl = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(cos(float(i) * 1.571), sin(float(i) * 1.571)) * e0 * 7.; bl += texture2D(tC, v + o).rgb; }
                col = mix(col, bl / 4., dof); } } }
          vec2 e = 1. / res; vec3 b = vec3(0.); for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + .3; b += max(texture2D(tC, v + vec2(cos(a), sin(a)) * e * 7.).rgb - .84, 0.); b += .8 * max(texture2D(tC, v + vec2(cos(a+.5), sin(a+.5)) * e * 19.).rgb - .92, 0.); } col += min(b, 6.) * .036; // Stage 5 specular bloom
          if (sun.z > 0.) { vec2 q = (v - sun.xy) * vec2(res.x / res.y, 1.); col += vec3(1., .86, .62) * sun.z * (.20 * exp2(-length(q) * 5.5) + .05 * exp2(-length(q) * 1.6)); }
          vec2 q = v - .5; col *= 1. - dot(q, q) * .40; col = tone(col); col = pow(col, vec3(1. / 2.2)); col += (h(gl_FragCoord.xy + fract(t * 7.) * 97.) - .5) * .013; col = mix(col, vec3(.45, .02, .0), hurt * dot(q, q)); gl_FragColor = vec4(col, 1.); }` });
    this.s = new THREE.Scene(); this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m));
  }
  size(w, h, samples) { this.rt?.dispose(); const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: d }); const u = this.m.uniforms; u.tC.value = this.rt.texture; u.tD.value = d; u.res.value.set(w, h); this.has = false; }
  render(scene, cam, dt, t, blur, sunDir) {
    const r = this.r, u = this.m.uniforms; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    u.inv.value.copy(vp).invert(); u.prev.value.copy(this.has ? this.prev : vp); u.k.value = this.has ? blur * Math.min(2, (1 / 75) / Math.max(dt, .004)) : 0; u.t.value = t; this.prev.copy(vp); this.has = true;
    const p = sunDir.clone().multiplyScalar(500).add(cam.position).project(cam), f = p.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) * .55) : 0; u.sun.value.set(p.x * .5 + .5, p.y * .5 + .5, f);
    r.setRenderTarget(null); r.render(this.s, this.cam);
  }
}

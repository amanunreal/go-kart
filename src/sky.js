// High-dynamic-range sky, computed once on the GPU at start-up: single-scattering atmosphere
// plus a ray-marched cumulus layer. It is both the visible sky and the light on every surface.
import * as THREE from 'three';

// Tileable 3D noise: r = billowy base shape, g = fine erosion.
function cloudNoise(S = 64) {
  let sd = 1234567; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const lattice = n => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const cells = n => { const a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const V = [4, 8, 16, 32].map(n => [n, lattice(n)]), W = [4, 8, 16].map(n => [n, cells(n)]);
  const value = ([n, a], x, y, z) => {
    x *= n; y *= n; z *= n; const i = x | 0, j = y | 0, k = z | 0; let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const g = (p, q, r) => a[((r % n) * n + (q % n)) * n + (p % n)], m = (p, q, t) => p + (q - p) * t;
    return m(m(m(g(i, j, k), g(i + 1, j, k), u), m(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), m(m(g(i, j, k + 1), g(i + 1, j, k + 1), u), m(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w);
  };
  const worley = ([n, a], x, y, z) => {
    x *= n; y *= n; z *= n; const i = x | 0, j = y | 0, k = z | 0; let b = 9;
    for (let r = -1; r < 2; r++) for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const o = ((((k + r + n) % n) * n + (j + q + n) % n) * n + (i + p + n) % n) * 3, dx = i + p + a[o] - x, dy = j + q + a[o + 1] - y, dz = k + r + a[o + 2] - z; b = Math.min(b, dx * dx + dy * dy + dz * dz);
    }
    return 1 - Math.min(1, Math.sqrt(b));
  };
  const d = new Uint8Array(S * S * S * 2);
  for (let k = 0, o = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++, o += 2) {
    const x = i / S, y = j / S, z = k / S, f = value(V[0], x, y, z) * .5 + value(V[1], x, y, z) * .3 + value(V[2], x, y, z) * .2, w0 = worley(W[0], x, y, z), w1 = worley(W[1], x, y, z), w2 = worley(W[2], x, y, z);
    d[o] = 255 * Math.min(1, Math.max(0, f * .55 + (w0 * .65 + w1 * .35) * .55)); d[o + 1] = 255 * Math.min(1, w1 * .45 + w2 * .35 + value(V[3], x, y, z) * .2);
  }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const ATMOS = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 v; uniform vec3 sun; uniform float sunE; uniform sampler3D uN;
const float RE = 6371e3, RA = 6451e3, HR = 8000., HM = 1200.;
const vec3 BR = vec3(5.80e-6, 13.56e-6, 33.1e-6); const vec3 BO = vec3(.65e-6, 1.88e-6, .085e-6); const float BM = 7e-6;
float exitDist(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r; return -b + sqrt(max(0., b * b - c)); }
vec3 trans(vec3 o, vec3 d){ float L = exitDist(o, d, RA), s = L / 8.; vec3 od = vec3(0.); for (int i = 0; i < 8; i++) { float h = max(0., length(o + d * (float(i) + .5) * s) - RE); od += vec3(exp(-h / HR), exp(-h / HM), max(0., 1. - abs(h - 25e3) / 15e3)) * s; } return exp(-(BR * od.x + BM * 1.11 * od.y + BO * od.z)); }
float hg(float c, float g){ float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (12.566 * k * sqrt(k)); }
vec3 atmosphere(vec3 d){ // in-scattered sunlight, with a flat term standing in for multiple scattering
  vec3 o = vec3(0., RE + 60., 0.); float L = exitDist(o, d, RA), c = dot(d, sun), pr = .0597 * (1. + c * c), pm = hg(c, .76), a = 0.; vec3 od = vec3(0.), sR = vec3(0.), sM = vec3(0.), ms = vec3(0.);
  for (int i = 0; i < 28; i++) { float b = float(i + 1) / 28.; b = b * b * L; float ds = b - a; vec3 p = o + d * (a + ds * .5); a = b; float h = max(0., length(p) - RE); vec3 e = vec3(exp(-h / HR), exp(-h / HM), max(0., 1. - abs(h - 25e3) / 15e3)) * ds; od += e;
    vec3 T = exp(-(BR * od.x + BM * 1.11 * od.y + BO * od.z)), Ts = trans(p, sun) * T; sR += Ts * e.x; sM += Ts * e.y; ms += T * (BR * e.x + BM * e.y) * .5; }
  return sunE * (sR * BR * pr + sM * BM * pm + ms * .0796 * (.55 + .45 * sun.y)); }
const float C0 = 1100., C1 = 2500.;
float dens(vec3 p, bool fine){
  float h = (p.y - C0) / (C1 - C0); if (h < 0. || h > 1.) return 0.;
  float cov = texture(uN, vec3(p.xz / 21000., .37)).r * .6 + texture(uN, vec3(p.zx / 47000., .81)).r * .4;
  float b = texture(uN, p / vec3(6400., 5200., 6400.) + .13).r;
  float shape = smoothstep(0., .10, h) * (1. - smoothstep(.25, 1., h)); // flat bases, rounded tops
  float d = b * .62 + cov * .52 - .615 - .30 * (1. - shape);
  if (d <= 0.) return 0.; if (fine) { float e = texture(uN, p / 1500.).g * .65 + texture(uN, p / 520.).g * .35; d -= (1. - e) * .125 * (1. - .4 * clamp(d * 6., 0., 1.)); }
  return max(0., d) * .085; }
void main(){
  float ph = (v.x - .5) * 6.2831853, th = (v.y - .5) * 3.14159265; vec3 d = vec3(cos(ph) * cos(th), sin(th), sin(ph) * cos(th)); vec3 sunT = trans(vec3(0., RE + 60., 0.), sun);
  if (d.y < -.004) { // ground bounce: sunlit grass and asphalt, for reflections and under-body light only
    vec3 hz = atmosphere(normalize(vec3(d.x, .012, d.z))); vec3 g = vec3(.088, .088, .080) * (sunE * sunT * sun.y + .19 * sunE) / 3.1416; gl_FragColor = vec4(mix(hz, g, smoothstep(0., .10, -d.y)), 1.); return; }
  d.y = max(d.y, .0015); d = normalize(d); vec3 sky = atmosphere(d), col = sky;
  // clouds
  if (d.y > .012) {
    float a = C0 / d.y, b = C1 / d.y, far = 42000.; if (a < far) { b = min(b, a + 9000.); const int N = 128; float s = (b - a) / float(N), T = 1., c = dot(d, sun), jit = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), z = 0., wz = 0.; vec3 L = vec3(0.);
      float ph0 = mix(hg(c, .60), hg(c, -.18), .45) + .035; vec3 amb0 = atmosphere(normalize(vec3(.3, .9, -.3))) * 1.5 + vec3(.020, .021, .022) * sunE * .8;
      for (int i = 0; i < N; i++) { vec3 p = d * (a + (float(i) + jit) * s); float r = dens(p, true); if (r <= 0.) continue;
        float od = 0., st = 55.; vec3 q = p; for (int k = 0; k < 6; k++) { q += sun * st; od += dens(q, k < 2) * st; st *= 1.55; }
        float h = (p.y - C0) / (C1 - C0), be = exp(-od) + .42 * exp(-od * .24) + .16 * exp(-od * .07); // octaves of multiple scattering
        vec3 S = sunE * sunT * be * ph0 * 1.35 + amb0 * (.35 + .75 * h) * .62; float e = exp(-r * s); L += T * (1. - e) * S; wz += T * (1. - e); z += T * (1. - e) * length(p); T *= e; if (T < .01) break; }
      if (wz > 0.) { float D = z / wz, f = exp(-D / 21000.); vec3 cl = mix(sky * (1. - T), L, f); float A = 1. - T; col = sky * T + cl; } } }
  gl_FragColor = vec4(col, 1.); }`;

export function buildSky(r, scene, sun, sunE, W = 4096) {
  const H = W / 2, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), s = new THREE.Scene(), noise = cloudNoise();
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { sun: { value: sun }, sunE: { value: sunE }, uN: { value: noise } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: ATMOS });
  s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); const old = r.autoClear; r.autoClear = false; rt.scissorTest = true;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { rt.scissor.set(i * W / 4, j * H / 4, W / 4, H / 4); r.setRenderTarget(rt); r.render(s, cam); } // tiles keep each draw short on slow GPUs
  rt.scissorTest = false; rt.scissor.set(0, 0, W, H); r.setRenderTarget(null); r.autoClear = old; noise.dispose(); m.dispose();
  const t = rt.texture; t.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose();
  // visible dome: samples the map directly and adds a sharp sun disc, which the map is too coarse to hold
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: t }, sun: { value: sun }, sunE: { value: sunE }, iv: { value: new THREE.Matrix4() }, ip: { value: new THREE.Matrix4() } },
    vertexShader: 'varying vec3 d; uniform mat4 iv, ip; void main(){ vec4 q = ip * vec4(position.xy, 1., 1.); d = (iv * vec4(q.xyz / q.w, 0.)).xyz; gl_Position = vec4(position.xy, .9999999, 1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D t; uniform vec3 sun; uniform float sunE; void main(){ vec3 n = normalize(d); vec2 u = vec2(atan(n.z, n.x) * .15915494 + .5, asin(clamp(n.y, -1., 1.)) * .31830989 + .5); vec3 c = textureLod(t, u, 0.).rgb;
      float a = acos(clamp(dot(n, sun), -1., 1.)); c += vec3(1., .93, .82) * sunE * (9. * (1. - smoothstep(.0046, .0062, a)) + .22 * exp(-a * 38.)); gl_FragColor = vec4(c, 1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = 4; dome.onBeforeRender = (_, __, c) => { dome.material.uniforms.iv.value.copy(c.matrixWorld); dome.material.uniforms.ip.value.copy(c.projectionMatrixInverse); }; scene.add(dome);
  return rt;
}

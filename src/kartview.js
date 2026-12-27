// Kart and driver models built from the Blender export: liveries, wheels, steering and arm IK.
import * as THREE from 'three';
import { height } from './sim.js';
import { L_DYN } from './world.js';
import { gloveGeometry } from './glove.js';
const C = a => new THREE.Vector3(a[0], a[2], -a[1]); // Blender to three
export const TEAM = [['HAL', 'Halden', 7, '#d91e2a'], ['MOR', 'Moreau', 23, '#0f62d6'], ['OKA', 'Okafor', 11, '#f08a00'], ['LIN', 'Lindqvist', 44, '#0a8f86'], ['TAN', 'Tanaka', 88, '#d61f69'], ['FER', 'Ferro', 5, '#6a2bd1'], ['BRA', 'Brandt', 31, '#ffd400'], ['SIL', 'Silva', 62, '#8d939c']];
const FRAME = ['#8f0f14', '#15171b', '#1a1a1c', '#0a4a46', '#c9ccd1', '#3a1680', '#1a1a1c', '#b3121b'];

export class KartFactory {
  constructor(glb, info, tex) {
    this.info = info; this.tex = tex; this.n = {}; glb.scene.updateMatrixWorld(true); glb.scene.traverse(o => { if (o.parent === glb.scene || o.name) this.n[o.name] = o; });
    for (const k in tex) if (/^(livery|helmet|suit|glove)/.test(k)) { tex[k].flipY = false; tex[k].needsUpdate = true; tex[k].anisotropy = 8; }
    this.n.steer.traverse(o => { if (o.isMesh && o.material.name === 'glove') o.geometry = gloveGeometry(); });
    // Cloth is unrolled around each limb. Where it meets itself, one triangle would span the whole stripe texture and draw a jagged line, so split it there.
    for (const k of ['driver', 'armL', 'armR']) this.n[k].traverse(o => { if (!o.isMesh || o.material.name !== 'suit') return; const g = o.geometry, ix = g.index.array, uv = g.attributes.uv, add = [], seen = new Map();
      for (let i = 0; i < ix.length; i += 3) { const u = [0, 1, 2].map(q => uv.getX(ix[i + q])), hi = Math.max(...u); if (hi - Math.min(...u) < .5) continue;
        for (let q = 0; q < 3; q++) if (u[q] < .5) { const v = ix[i + q]; if (!seen.has(v)) { seen.set(v, uv.count + add.length); add.push(v); } ix[i + q] = seen.get(v); } }
      if (!add.length) return; for (const [name, a] of Object.entries(g.attributes)) { const n = a.count, w = a.itemSize, out = new Float32Array((n + add.length) * w); for (let i = 0; i < n + add.length; i++) for (let c = 0; c < w; c++) out[i * w + c] = a.getComponent(i < n ? i : add[i - n], c); if (name === 'uv') for (let i = n; i < n + add.length; i++) out[i * 2] = .975; g.setAttribute(name, new THREE.BufferAttribute(out, w)); } });
    this.backs = {};
    // woven-cloth normal detail for the race suits
    const S = 128, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, u = Math.sin(x / S * 6.283 * 16), v = Math.sin(y / S * 6.283 * 16); d[i] = 128 + 60 * u * (v > 0 ? 1 : .3); d[i + 1] = 128 + 60 * v * (u > 0 ? 1 : .3); d[i + 2] = 230; d[i + 3] = 255; }
    this.weave = new THREE.DataTexture(d, S, S); this.weave.wrapS = this.weave.wrapT = THREE.RepeatWrapping; this.weave.generateMipmaps = true; this.weave.minFilter = THREE.LinearMipmapLinearFilter; this.weave.magFilter = THREE.LinearFilter; this.weave.needsUpdate = true;
  }
  backPanel(team) { // printed name and sponsor for the suit back; alpha is ink coverage, so the cloth shows through
    const [, name, num, col] = TEAM[team], c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const d = c.getContext('2d'), F = (w, px, i = '') => { d.font = `${i} ${w} ${px}px "Barlow Condensed", sans-serif`; };
    d.textAlign = 'center'; d.fillStyle = col; d.globalAlpha = .96;
    if (team % 4 === 0) { d.beginPath(); d.moveTo(0, 520); d.lineTo(1024, 300); d.lineTo(1024, 420); d.lineTo(0, 640); d.fill(); }
    else if (team % 4 === 1) { d.fillRect(70, 0, 90, 1024); d.fillRect(864, 0, 90, 1024); }
    else if (team % 4 === 2) d.fillRect(0, 0, 1024, 92);
    else { d.beginPath(); d.moveTo(0, 700); d.lineTo(512, 420); d.lineTo(1024, 700); d.lineTo(1024, 820); d.lineTo(512, 540); d.lineTo(0, 820); d.fill(); }
    d.fillStyle = '#15161a'; F(700, 150); d.fillText(name.toUpperCase(), 512, 250); F(700, 74, 'italic'); d.fillText('KERBSIDE RACING', 512, 340); F(700, 130); d.fillStyle = team % 4 === 0 ? '#f4f4f1' : '#15161a'; d.fillText(String(num), 512, 500);
    const im = d.getImageData(0, 0, 1024, 1024), q = im.data; for (let i = 3; i < q.length; i += 4) q[i] *= .93 + .07 * Math.random(); d.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  sidewall() { // moulded and painted tyre lettering, unrolled around the wheel
    if (this.sw_) return this.sw_; const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const d = c.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, 2048, 96); d.textBaseline = 'middle';
    for (const o of [0, 1024]) { d.fillStyle = '#fff'; d.font = 'italic 700 84px "Barlow Condensed", sans-serif'; d.fillText('VOLTRA', o + 60, 50); d.fillStyle = '#4a4a4a'; d.font = '500 44px "Barlow Condensed", sans-serif'; d.fillText('KART SLICK  4.6 / 10.5 - 5', o + 420, 50); }
    const t = this.sw_ = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  materials(team) {
    const T = this.tex, cache = {}, spin = { value: 0 }, get = m => cache[m.name] ??= (() => {
      const n = m.name, phys = { paint: [1, .05], helmet: [1, .03], visor: [1, .02], seat: [.35, .22], frame: [.8, .10] }[n]; let q;
      if (phys) q = new THREE.MeshPhysicalMaterial({ name: n, color: m.color, roughness: m.roughness, metalness: m.metalness, vertexColors: true, clearcoat: phys[0], clearcoatRoughness: phys[1] });
      else if (n === 'suit' || n === 'glove') q = new THREE.MeshPhysicalMaterial({ name: n, vertexColors: true, roughness: n === 'suit' ? .88 : .74, sheen: n === 'suit' ? .45 : .2, sheenRoughness: .55, sheenColor: new THREE.Color(.55, .55, .55) });
      else q = m.clone();
      if (n === 'paint') q.map = T['livery' + team]; if (n === 'helmet') q.map = T['helmet' + team]; if (n === 'suit' || n === 'glove') q.map = T[n + team]; if (q.map) q.color.set(0xffffff);
      if (n === 'frame') q.color.set(FRAME[team]); if (n === 'seat') q.color.setRGB(.030, .031, .033); if (n === 'boot') q.color.set(0x3a3d43); if (n === 'tank') q.color.setRGB(.50, .47, .38); if (n === 'steel') q.roughness = .34; if (n === 'alu') q.roughness = .46; if (n === 'rubber') q.roughness = .78; if (n === 'screen') q.roughness = .18;
      this.surface(q, n, team, spin); q.side = n === 'seat' || n === 'screen' ? THREE.DoubleSide : THREE.FrontSide; return q;
    })(); get.spin = spin; return get;
  }
  // Used-kart surface detail. Mostly roughness, dirt and shape; colour changes stay small, as on the real thing.
  surface(q, n, team, spin) {
    const cloth = n === 'suit' || n === 'glove', body = {
      paint: `vec2 puv = vMapUv;
        float rear = (1. - step(-.35, vON.x)) * step(.42, vO.x) * (1. - step(.88, vO.x)) * step(.16, vO.y) * (1. - step(.60, vO.y)) * (1. - step(.18, abs(vO.z)));
        if (rear > .5 && puv.x < .395) puv.x = .3906 - puv.x; // the back of the front panel would otherwise read mirrored
        float nose = step(.39, puv.x) * step(.575, puv.y) * (1. - step(.81, puv.y)) * step(.52, vO.x) * (1. - step(.26, vO.y)); if (nose > .5) puv.x = .418 + (puv.x - .39) * .012;
        diffuseColor *= texture2D(map, puv);
        float low = 1. - smoothstep(.05, .30, vO.y), f = fbm(vO * vec3(9., 16., 9.)), sc = smoothstep(.60, .74, fbm(vO * vec3(5., 34., 11.) + 3.)) * low;
        dirt = clamp(low * smoothstep(.36, .78, f) * .62 + sc * .5, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.150, .125, .098), vec3(.028), sc), dirt * .62); wet = .10 * f;`,
      helmet: 'wet = .05 * fbm(vO * 30.); dirt = .10 * smoothstep(.55, .8, fbm(vO * 46.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .10, .08), dirt * .35);',
      rubber: `float r = length(vO.xy), wall = smoothstep(.62, .85, abs(vON.z)), ang = atan(vO.y, vO.x * sign(vO.z)) / 6.2831853; float R0 = uR;
        vec2 su = vec2(ang, (r / R0 - .70) / .20); float ink = su.y > 0. && su.y < 1. ? texture2D(uSW, vec2(su.x, su.y)).r : 0.; ink = mix(ink, su.y > 0. && su.y < 1. ? .035 : 0., clamp(uSpin, 0., 1.)); // lettering blurs into a grey ring as the wheel turns
        float g = fbm(vec3(ang * 90., vO.z * 60., r * 60.)), pick = smoothstep(.56, .72, fbm(vec3(ang * 40., vO.z * 34., 2.)));
        diffuseColor.rgb = mix(vec3(.0115, .0116, .0120) * (.75 + .6 * g), vec3(.024, .023, .022), pick * (1. - wall) * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .0285, .026), wall * smoothstep(.45, .85, g) * .30); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .57, .48), wall * ink * .72); dirt = .25 * g - .20 * (1. - wall);`,
      seat: 'float g = fbm(vO * vec3(24., 40., 24.)); diffuseColor.rgb *= .85 + .4 * g; dirt = .35 * smoothstep(.5, .8, g); wet = .1 * g;',
      steel: `float ex = step(.0, vO.z) * step(.13, vO.y) * (1. - step(-.15, vO.x)), g = fbm(vO * vec3(16., 30., 16.)), hot = clamp(smoothstep(-.62, -.22, vO.x) + (g - .5) * .5, 0., 1.);
        vec3 tint = mix(vec3(.62, .56, .48), vec3(.44, .30, .17), smoothstep(.15, .5, hot)); tint = mix(tint, vec3(.22, .20, .27), smoothstep(.55, .95, hot)); diffuseColor.rgb = mix(diffuseColor.rgb * (.72 + .4 * g), tint * (.7 + .5 * g), ex * .85); dirt = .10 + .35 * g * ex + .12 * g;`, // chamber colours from straw to blue toward the engine
      alu: 'float g = fbm(vO * vec3(14., 26., 14.)); diffuseColor.rgb *= .62 + .5 * g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .085, .07), smoothstep(.55, .85, g) * .35); dirt = .3 * g;',
      frame: 'float g = fbm(vO * vec3(30., 30., 30.)); dirt = .4 * smoothstep(.5, .75, g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .10, .08), dirt * .5);',
      tank: 'diffuseColor.rgb *= mix(vec3(.55, .42, .22), vec3(1.), smoothstep(.13, .16, vO.y)); dirt = .15 * fbm(vO * 30.);', // fuel showing through the lower half
      boot: 'float g = fbm(vO * 40.); diffuseColor.rgb = mix(diffuseColor.rgb * (.75 + .4 * g), vec3(.012), 1. - smoothstep(.07, .10, vO.y)); dirt = .2 * g;',
      suit: `{ float bk = (1. - smoothstep(-.70, -.40, vON.x)) * (1. - smoothstep(-.34, -.24, vO.x)) * (1. - smoothstep(.155, .175, abs(vO.z))) * smoothstep(.36, .42, vO.y) * (1. - smoothstep(.74, .77, vO.y)); if (bk > .001) { vec4 ik = texture2D(uBack, vec2(vO.z / .34 + .5, (vO.y - .36) / .40)); diffuseColor.rgb = mix(diffuseColor.rgb, ik.rgb, ik.a * bk); } }
        float g = fbm(vO * 9.); diffuseColor.rgb *= .84 + .22 * g; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .175, .145), .22 * smoothstep(.45, .8, fbm(vO * 23. + 5.)));`,
      glove: `float s = vMapUv.x, bk = vMapUv.y, aw = max(fwidth(bk), .004), sw = max(fwidth(s), .002), g = fbm(vO * 60.); vec3 team = texture2D(map, vec2(.75, .75)).rgb, black = vec3(.020, .021, .023);
        float hand = smoothstep(.10 - sw, .10 + sw, s) * (1. - smoothstep(.93 - sw, .93 + sw, s)), back = smoothstep(-aw, aw, bk);
        vec3 c = mix(black, team, back * hand); c = mix(c, vec3(.60), back * smoothstep(.17 - sw, .17 + sw, s) * (1. - smoothstep(.235 - sw, .235 + sw, s))); // team panel and a pale stripe on the back of the hand
        c = mix(c, vec3(.60), smoothstep(-.56 - sw, -.56 + sw, -abs(s + .47) - .5) * step(s, 0.)); // cuff binding
        float palm = 1. - smoothstep(-.20, .0, bk), wear = palm * smoothstep(.45, .7, fbm(vO * 34. + 2.)); c = mix(c, vec3(.045, .042, .038), wear * .5); // suede polished by the rim
        float stitch = (1. - smoothstep(.0, .035 + aw, abs(bk - .05))) * step(.1, s) * step(.42, fract(s * 34.)); c = mix(c, vec3(.36), stitch * .55 * (1. - smoothstep(.02, .10, aw)));
        diffuseColor.rgb = c * (.74 + .42 * g); dirt = .2 * g - wear * .25;`,
    }[n] || 'float g = fbm(vO * 34.); diffuseColor.rgb *= .78 + .44 * g; dirt = .25 * g;';
    q.onBeforeCompile = sh => {
      if (cloth) Object.assign(sh.uniforms, { uWv: { value: this.weave }, uBack: { value: n === 'suit' ? this.backs[team] ??= this.backPanel(team) : null } }); if (n === 'rubber') Object.assign(sh.uniforms, { uSW: { value: this.sidewall() }, uSpin: spin, uR: { value: .133 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vON; uniform mat3 normalMatrix; uniform sampler2D uWv, uBack, uSW; uniform float uSpin, uR; float dirt = 0., wet = 0.;
        float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p){ p += 17.3; return vn(p) * .54 + vn(p * 2.03 + 7.1) * .29 + vn(p * 4.1 + 3.7) * .17; }
        float folds(vec3 p){ vec3 q = p * vec3(8., 15., 8.) + vec3(vn(p * 11.), vn(p * 9. + 4.), vn(p * 10. + 9.)) * 2.6; float a = 1. - abs(2. * vn(q) - 1.), b = 1. - abs(2. * vn(q * 1.9 + 5.) - 1.); return a * a * .7 + b * b * .3; }`)
        .replace('#include <map_fragment>', (n === 'paint' || n === 'glove' ? '' : '#include <map_fragment>\n') + '{ ' + body + ' }')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + dirt * .5 + wet, .04, 1.);')
        .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, 0.);'); // alpha 0 marks karts for the motion-blur pass
      if (cloth) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 N0 = normalize(vON), w = abs(N0); float e = .004, h0 = folds(vO); vec3 gr = (vec3(folds(vO + vec3(e, 0., 0.)), folds(vO + vec3(0., e, 0.)), folds(vO + vec3(0., 0., e))) - h0) / e; gr -= N0 * dot(gr, N0);
          vec2 u = w.y > w.x && w.y > w.z ? vO.xz : w.x > w.z ? vO.zy : vO.xy, t = texture2D(uWv, u * ${n === 'suit' ? '30.' : '55.'}).xy * 2. - 1.; vec3 tw = w.y > w.x && w.y > w.z ? vec3(t.x, 0., t.y) : w.x > w.z ? vec3(0., t.y, t.x) : vec3(t.x, t.y, 0.);
          normal = normalize(normal + normalize(vNormal) * 0. + normalMatrix * (-gr * ${n === 'suit' ? '.0105' : '.005'} + tw * .10)); diffuseColor.rgb *= .90 + .16 * h0; }`);
      const matte = { rubber: '.30', glove: '.30', suit: '.55', boot: '.5' }[n]; // rubber, suede and cloth trap light between their fibres, so they mirror far less sky than a smooth surface
      if (matte) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.specularColor *= ${matte}; material.specularF90 *= ${matte};`);
      if (q.clearcoat) sh.fragmentShader = sh.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - .85 * clamp(dirt, 0., 1.); material.clearcoatRoughness = clamp(material.clearcoatRoughness + dirt * .3 + wet * .4, .02, 1.);');
    };
    q.customProgramCacheKey = () => 'kart' + n;
  }
  make(team) {
    const g = new THREE.Group(), N = this.n, mt = this.materials(team), I = this.info, parts = {};
    const clone = name => { const o = N[name].clone(true); o.traverse(q => { if (q.isMesh) { q.material = mt(q.material); q.castShadow = q.receiveShadow = true; q.layers.enable(L_DYN); } }); g.add(o); parts[name] = o; return o; };
    ['body', 'driver', 'helmet', 'steer', 'wFL', 'wFR', 'wRL', 'wRR'].forEach(clone);
    parts.steer.traverse(q => { if (q.isMesh && q.material.name === 'alu') { const c = q.material, m = q.material = c.clone(); m.onBeforeCompile = c.onBeforeCompile; m.customProgramCacheKey = c.customProgramCacheKey; m.color.setRGB(.045, .046, .05); m.roughness = .42; } }); // black anodised wheel boss
    const st = parts.steer, sq0 = st.quaternion.clone(), hq0 = parts.helmet.quaternion.clone(), hp0 = parts.helmet.position.clone(); let screen = null; st.traverse(q => { if (q.isMesh && q.material.name === 'screen') screen = q; });
    // arms: two bones each, weights from position along the limb
    const arms = [1, -1].map(s => {
      const m3 = a => C([a[0], a[1] * s, a[2]]), sh = m3(I.SHO), el = m3(I.ELB), wr = m3(I.wrist), src = N[s > 0 ? 'armL' : 'armR']; let mesh; src.traverse(q => q.isMesh && (mesh = q));
      let geo = mesh.geometry; if (!geo.attributes.skinIndex) {
        const p = geo.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), ua = el.clone().sub(sh).normalize(), fa = wr.clone().sub(el).normalize(), ax = ua.clone().add(fa).normalize(), v = new THREE.Vector3();
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).sub(el); const k = THREE.MathUtils.smoothstep(v.dot(ax), -.05, .05); si[i * 4 + 1] = 1; sw[i * 4] = 1 - k; sw[i * 4 + 1] = k; }
        geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      }
      const a = new THREE.Bone(), b = new THREE.Bone(); a.position.copy(sh); b.position.copy(el); g.add(a, b); a.updateMatrixWorld(); b.updateMatrixWorld();
      const sk = new THREE.SkinnedMesh(geo, mt(mesh.material)); g.add(sk); sk.bind(new THREE.Skeleton([a, b], [new THREE.Matrix4().makeTranslation(-sh.x, -sh.y, -sh.z), new THREE.Matrix4().makeTranslation(-el.x, -el.y, -el.z)]), new THREE.Matrix4());
      sk.frustumCulled = false; sk.castShadow = sk.receiveShadow = true; sk.layers.enable(L_DYN);
      return { s, sh, a, b, wl: new THREE.Vector3(I.WR[0] * s, I.WR[2], -I.WR[1]), ua: el.clone().sub(sh), fa: wr.clone().sub(el), pole: el.clone().sub(sh.clone().add(wr).multiplyScalar(.5)).normalize(), w0: wr.clone() };
    });

    return new KartView(g, parts, arms, { sq0, hq0, hp0, screen, SW: C(I.SW), M: st.matrix.clone(), team, spin: mt.spin });
  }
}
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), E = new THREE.Euler();
export class KartView {
  constructor(g, p, arms, o) { Object.assign(this, o); this.g = g; this.p = p; this.arms = arms; this.sw = 0; this.roll = 0; this.pitch = 0; this.jig = 0; this.head = 0; this.R0 = {}; ['FL', 'FR', 'RL', 'RR'].forEach(k => this.R0[k] = p['w' + k].quaternion.clone()); g.rotation.order = 'YXZ';
    this.scr = o.screen; }
  sync(k, dt, t) {
    this.spin.value = Math.max(0, (Math.abs(k.w) - 3) / 14); const g = this.g, x = k.x, y = k.y, cs = Math.cos(k.yaw), sn = Math.sin(k.yaw);
    // the model origin sits 5 cm ahead of the centre of gravity
    const ox = x + cs * .05, oy = y + sn * .05, hF = height(x + cs * .6, y + sn * .6), hB = height(x - cs * .45, y - sn * .45), hL = height(x - sn * .55, y + cs * .55), hR = height(x + sn * .55, y - cs * .55);
    const a = Math.min(1, dt * 10), b = k.bump * Math.min(1, k.speed / 12); this.jig += dt * (18 + k.speed * 2.2);
    this.roll += (-k.ay * .0016 - this.roll) * a; this.pitch += (k.ax * .0016 - this.pitch) * a;
    const lift = b * .010 * (Math.sin(this.jig * 2.1) + Math.sin(this.jig * 3.7)), vib = .0006 * Math.sin(t * k.rpm * .02);
    const Lb = k.surf[0] === 1 || k.surf[2] === 1 ? .022 : 0, Rb = k.surf[1] === 1 || k.surf[3] === 1 ? .022 : 0;
    g.position.set(ox, (hF + hB) / 2 + Math.max(0, lift) + vib + (Lb + Rb) / 2, -oy);
    g.rotation.set(-Math.atan2(hL - hR + Lb - Rb, 1.1) + this.roll + b * .012 * Math.sin(this.jig * 1.7), k.yaw, Math.atan2(hF - hB, 1.05) + this.pitch + b * .012 * Math.sin(this.jig * 1.3 + 1));
    const P = this.p, st = k.steer; for (const [n, i, f] of [['FL', 0, 1], ['FR', 1, 1], ['RL', 2, 0], ['RR', 3, 0]]) P['w' + n].quaternion.copy(Q1.setFromAxisAngle(Y, f ? st * 1.15 : 0)).multiply(Q2.setFromAxisAngle(Z, -k.wrot[i])).multiply(this.R0[n]);
    this.sw += (st * 2.05 - this.sw) * Math.min(1, dt * 25); P.steer.quaternion.copy(this.sq0).multiply(Q1.setFromAxisAngle(Y, this.sw)); P.steer.updateMatrix();
    this.head += (st * 1.1 - this.head) * Math.min(1, dt * 6); P.helmet.quaternion.setFromEuler(E.set(k.ay * -.006, this.head, k.ax * .006, 'YXZ')).multiply(this.hq0);
    P.helmet.position.set(this.hp0.x - k.ax * .0006, this.hp0.y + lift * .4, this.hp0.z + k.ay * .0007);
    for (const A of this.arms) {
      const w = v1.copy(A.wl).applyMatrix4(P.steer.matrix), l1 = A.ua.length(), l2 = A.fa.length(), d = v2.copy(w).sub(A.sh), D = Math.min(d.length(), l1 + l2 - .002); d.normalize();
      const c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), h = l1 * Math.sqrt(Math.max(0, 1 - c * c)), pole = v3.copy(A.pole).addScaledVector(d, -A.pole.dot(d)).normalize(), e = v4.copy(A.sh).addScaledVector(d, l1 * c).addScaledVector(pole, h);
      A.a.quaternion.setFromUnitVectors(d.copy(A.ua).normalize(), pole.copy(e).sub(A.sh).normalize()); A.b.position.copy(e); A.b.quaternion.setFromUnitVectors(d.copy(A.fa).normalize(), pole.copy(w).sub(e).normalize());
    }
  }
  cockpit(on) { // the driver's own helmet must not block the view, but it still casts a shadow
    if (this.cp === on) return; this.cp = on; this.p.helmet.traverse(q => { if (q.isMesh) { q.userData.m ??= q.material; if (on && !q.userData.h) { q.userData.h = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); } q.material = on ? q.userData.h : q.userData.m; } });
  }
}

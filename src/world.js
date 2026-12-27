// Scene: sky, sun, ground, trees, grass, barriers and other scenery.
import * as THREE from 'three';
import { height } from './sim.js';

export const SUN = new THREE.Vector3(.50, .64, .58).normalize(); // Blender (x, y, z) -> three (x, z, -y)
export const L_STATIC = 2, L_DYN = 3;
const V = (x, y, z) => new THREE.Vector3(x, z, -y);

// Both shadow maps belong to one sun: light 0 lights the scene, light 1 only adds the kart shadows.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  'vDirectionalShadowCoord[ i ] ) : 1.0;',
  `vDirectionalShadowCoord[ i ] ) : 1.0;
   #if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
   directLight.color *= receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
   #endif`);

const HEIGHT_GLSL = `
float hill(vec2 p, float a, vec2 c, float s){ p -= c; return a * exp(-dot(p,p) / (2.0*s*s)); }
float groundH(vec2 p){ return hill(p, 3.0, vec2(-95.,88.), 42.) + hill(p, 2.4, vec2(98.,92.), 36.) + hill(p, -1.2, vec2(14.,42.), 32.); }
`;
const farH = (x, y) => { const r = Math.hypot((x - 5) * .85, y - 45); const k = Math.max(0, r - 190); return height(x, y) + (k > 0 ? (1 - Math.exp(-k / 260)) * (10 + 9 * Math.sin(x * .0061 + 1.3) * Math.cos(y * .0052) + 6 * Math.sin(x * .013 - y * .011)) : 0); };

export function buildWorld(renderer, tex, glb, track, quality) {
  const scene = new THREE.Scene(), aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  for (const k in tex) tex[k].anisotropy = aniso;
  // sky
  const sky = tex.sky; sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.backgroundIntensity = 1.02; // Stage 6 saturated-blue sky texture (assets/sky.jpg replaced)
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.72; pm.dispose(); // Stage 5: deeper shade, sun does the work
  scene.fog = new THREE.FogExp2(new THREE.Color(.34, .54, .86), .00055); // Stage 6 blue haze matching new sky
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .87, .68), 6.35); sun.position.copy(SUN).multiplyScalar(260).add(V(0, 38, 0)); sun.target.position.copy(V(0, 38, 0));
  sun.castShadow = true; const s = sun.shadow; s.mapSize.set(quality.shadow, quality.shadow); Object.assign(s.camera, { left: -175, right: 175, top: 135, bottom: -135, near: 20, far: 520 });
  s.bias = -.0006; s.normalBias = .06; s.radius = 1.6; s.camera.layers.set(L_STATIC); s.autoUpdate = false; s.needsUpdate = true; scene.add(sun, sun.target);
  const dyn = new THREE.DirectionalLight(0x000000, 1); dyn.castShadow = true; const d = dyn.shadow; d.mapSize.set(2048, 2048); Object.assign(d.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 90 }); d.bias = -.0004; d.normalBias = .012; d.radius = 2; d.camera.layers.set(L_DYN); scene.add(dyn, dyn.target);

  // signed layout map: distance to the centreline, used for worn verges and grass placement
  const W = 420, H = 320, x0 = -205, y0 = -110, f = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i + .5, y = y0 + j + .5, k = track.nearest(x, y), c = track.c[k], D = Math.hypot(x - c[0], y - c[1]), q = (j * W + i) * 4, l = (x - c[0]) * track.N[k][0] + (y - c[1]) * track.N[k][1];
    f[q] = Math.min(255, D * 10); f[q + 1] = 255 * (track.kerb[l > 0 ? 0 : 1][k] || 0); const ap = Math.min(x + 71, 87 - x, y + 65, -14.2 - y); f[q + 2] = Math.max(0, Math.min(255, 128 + ap * 60)); f[q + 3] = 255;
  }
  const sdf = new THREE.DataTexture(f, W, H); sdf.minFilter = sdf.magFilter = THREE.LinearFilter; sdf.needsUpdate = true;
  const sdfU = { uSdf: { value: sdf }, uNoise: { value: tex.noise } }, SDF_GLSL = `uniform sampler2D uSdf, uNoise; vec3 lay(vec2 p){ return texture2D(uSdf, (p - vec2(${x0}., ${y0}.)) / vec2(${W}., ${H}.)).rgb; }`;
  tex.noise.wrapS = tex.noise.wrapT = THREE.RepeatWrapping;

  // ground: fine near the circuit, stretching to the horizon
  {
    const n = 220, g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position; const st = u => { const a = Math.abs(u); return Math.sign(u) * (a < .82 ? a / .82 * 200 : 200 + ((a - .82) / .18) ** 2.2 * 1500); };
    for (let i = 0; i < p.count; i++) { const x = 5 + st(p.getX(i) * 2), y = 45 + st(p.getY(i) * 2); const k = track.nearest(x, y), c = track.c[k], D = Math.hypot(x - c[0], y - c[1]); p.setXYZ(i, x, farH(x, y) - (D < 6 ? .02 : 0), -y); }
    g.setIndex(g.index); g.computeVertexNormals();
    const turf = tex.turf; turf.wrapS = turf.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .75, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sdfU, { uTurf: { value: turf } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uTurf; ${SDF_GLSL}`)
        .replace('#include <map_fragment>', `
          vec2 p = vec2(vW.x, -vW.z); float dist = length(vW - cameraPosition);
          vec3 n1 = texture2D(uNoise, p / 46.).rgb - .5, n2 = texture2D(uNoise, p / 7.3).rgb - .5, n3 = texture2D(uNoise, p / 210.).rgb - .5;
          vec3 a = texture2D(uTurf, p / 1.7).rgb, b = texture2D(uTurf, mat2(.8,-.6,.6,.8) * p / 6.1).rgb;
          vec3 c = mix(a, b, .35 + .3 * smoothstep(20., 90., dist)) * vec3(1.16, 1.36, 1.04);
          float mow = sin(dot(p, vec2(.30,.95)) * 1.15) * .5 + .5; // mower stripes
          c *= 1. + .35 * n1.b + .30 * n3.b + .10 * (smoothstep(.35,.65,mow) - .5);
          c = mix(c, c * vec3(1.55, 1.22, .75), clamp(.35 + 1.6 * n1.g + 1.2 * n3.g, 0., 1.) * .75); // drier patches
          vec3 L = lay(p); float D = L.r * 25.5, inside = step(-203., p.x) * step(p.x, 213.) * step(-108., p.y) * step(p.y, 208.);
          float edge = D - 4.6 - 1.0 * smoothstep(.1, .5, L.g);
          float worn = (1. - smoothstep(-.1, .55 + 1.5 * L.g, edge + 1.6 * n2.g + 1.1 * n1.r)) * inside;
          worn = max(worn, inside * .75 * smoothstep(.40, .55, L.b) * step(L.b, .9));
          vec3 dirt = vec3(.235, .180, .115) * (.85 + 1.1 * n2.b + .5 * n1.b) * (.75 + a.g * 2.6);
          c = mix(c, dirt, clamp(worn, 0., 1.) * .88);
          float wall = inside * exp(-pow((D - 13.45) / .42, 2.)); c *= 1. - .62 * wall; // ground contact under the tyre walls
          float out_ = smoothstep(200., 420., length(p - vec2(5., 45.))); c = mix(c, vec3(.060, .095, .040) * (1. + 1.2 * n3.b), out_ * .8);
          diffuseColor.rgb = c;`)
        .replace('#include <normal_fragment_maps>', `
          { vec2 q = vec2(vW.x, -vW.z) / 1.7; float e = 1. / 512.; float h0 = texture2D(uTurf, q).g, hx = texture2D(uTurf, q + vec2(e, 0.)).g, hy = texture2D(uTurf, q + vec2(0., e)).g;
            float k = 2.2 * (1. - smoothstep(4., 30., length(vW - cameraPosition))); normal = normalize(normal + (viewMatrix * vec4((h0 - hx) * k, 0., -(h0 - hy) * k, 0.)).xyz); }`);
    };
    const me = new THREE.Mesh(g, m); me.receiveShadow = true; scene.add(me);
  }

  // Blender scenery
  const nodes = {}; glb.scene.updateMatrixWorld(true); glb.scene.traverse(o => { if (o.name) nodes[o.name] = o; });
  const fixTex = (t, r, c = THREE.NoColorSpace) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = c; if (r) t.repeat.set(r[0], r[1]); t.needsUpdate = true; return t; };
  fixTex(tex.road); fixTex(tex.asphalt); fixTex(tex.asphalt_n);
  const asphalt = m => {
    m.normalMap = null; m.roughness = 1; m.metalness = 0; m.envMapIntensity = .9;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uRoad: { value: tex.road }, uAg: { value: tex.asphalt }, uAn: { value: tex.asphalt_n }, uNoise: { value: tex.noise } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.)).xyz; vR = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vR; uniform sampler2D uRoad, uAg, uAn, uNoise;')
        .replace('#include <color_fragment>', `
          float dist = length(vW - cameraPosition); vec2 q = vW.xz;
          float mac = texture2D(uRoad, vR).r, g1 = texture2D(uAg, q / .85).r, g2 = texture2D(uAg, mat2(.6,-.8,.8,.6) * q / 3.1).r; vec3 nz = texture2D(uNoise, q / 19.).rgb;
          float rub = clamp((.150 - vColor.g) / .10, 0., 1.); rub = pow(rub, 1.15);
          float ag = mix(g1, .5, smoothstep(6., 45., dist)); ag = mix(ag, .5, .62 * rub);
          vec3 nz2 = texture2D(uNoise, q / 4.7).rgb, nz3 = texture2D(uNoise, q / 61.).rgb;
          float crack = (1. - smoothstep(.0, .035, abs(nz2.r - .5))) * smoothstep(.45, .75, nz2.g) * (1. - rub * .7);
          float patchV = smoothstep(.62, .78, nz3.g) * .16 - (1. - smoothstep(.16, .30, nz3.r)) * .12;
          float marbles = smoothstep(.78, .95, texture2D(uAg, q / .31).r) * (1. - rub) * smoothstep(3., 14., dist) * .5;
          diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb *= (.35 + 1.3 * mac) * (.46 + .88 * ag) * (.76 + .32 * g2) * (.80 + .40 * nz.b);
          diffuseColor.rgb *= (1. - .50 * rub) * (1. - .38 * crack) * (1. + patchV);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 1.42, 1.25) + vec3(.012, .010, .007), marbles);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.333))), .18);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.95 - .58 * rub - .25 * (g1 - .5) + .2 * (mac - .5), .28, 1.);')
        .replace('#include <normal_fragment_maps>', `
          { vec2 t = texture2D(uAn, vW.xz / .85).xy * 2. - 1.; float k = .55 * (1. - smoothstep(2., 26., length(vW - cameraPosition))) * (1. - .5 * rub);
            normal = normalize(normal + (viewMatrix * vec4(t.x * k, 0., -t.y * k, 0.)).xyz); }`);
    };
  };
  // Stage 2 wear: scuffs, rubber streaks, chips and dirt keyed to world/local position.
  const wear = (m, kind) => {
    m.roughness = Math.max(m.roughness, .82);
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uNoise: { value: tex.noise } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW2; varying vec3 vL2;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL2 = position; vW2 = (modelMatrix * vec4(' + (kind === 'cone' ? 'position' : 'position') + ',1.)).xyz;');
      if (kind === 'cone') sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vW2 = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW2; varying vec3 vL2; uniform sampler2D uNoise;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec2 q = vW2.xz; vec3 n1 = texture2D(uNoise, q / 2.9).rgb, n2 = texture2D(uNoise, q / .37).rgb, n3 = texture2D(uNoise, vec2(q.x / 9.0, q.y / .8)).rgb;
            ${kind === 'kerb' ? `
            float lum = dot(diffuseColor.rgb, vec3(.333));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(1.06, .94, .90), .34); // sun-faded paint
            float streak = smoothstep(.55, .85, n3.r) * smoothstep(.35, .7, n1.g);
            diffuseColor.rgb *= 1. - .55 * streak; // black tyre rubber dragged across
            float chip = smoothstep(.80, .92, n2.g) * smoothstep(.4, .7, n1.b);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .29, .27), chip * .62); // chipped concrete
            float dirt = smoothstep(.58, .85, n1.r) * .45 + smoothstep(.75, .95, n2.r) * .25;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .125, .085), clamp(dirt, 0., .48));
            diffuseColor.rgb *= .82 + .36 * n2.b;` : kind === 'line' ? `
            float chip = smoothstep(.68, .88, n2.g + .35 * n1.r);
            diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.92, .93, .90), vec3(.055, .055, .055), chip * .55);
            diffuseColor.rgb *= .75 + .45 * n3.b;` : kind === 'cone' ? `
            if (abs(vL2.x) < .30 && abs(vL2.z) < .30 && vL2.y > -.05 && vL2.y < .60) {
              float lum = dot(diffuseColor.rgb, vec3(.333));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), .30); // faded plastic
              float grime = (1. - smoothstep(.02, .30, vL2.y)) * (.45 + .55 * n2.r);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .10, .07), grime * .75);
              float scuff = smoothstep(.72, .92, n2.g) * smoothstep(.3, .65, n1.b);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .095, .09), scuff * .8);
              diffuseColor.rgb *= .80 + .38 * n2.b;
            }` : `
            float lum2 = dot(diffuseColor.rgb, vec3(.333));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum2) * vec3(1.02, .98, .94), .38); // sun-faded paint
            diffuseColor.rgb *= .72 + .52 * n2.b;
            float streak2 = smoothstep(.5, .85, n3.r) * smoothstep(.3, .7, n1.g);
            diffuseColor.rgb *= 1. - .5 * streak2; // rubber dragged over the stacks
            float grime2 = (1. - smoothstep(.0, .55, vL2.y)) * (.4 + .6 * n2.r);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14, .11, .08), grime2 * .65);
            float dust = smoothstep(.55, .88, n1.g) * .35;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.18, .95), dust);`}
          }`);
    };
    m.customProgramCacheKey = () => 'wear-' + kind;
  };
  const setup = (o, cast) => o.traverse(q => {
    if (!q.isMesh) return; const m = q.material; q.receiveShadow = true; if (cast) { q.castShadow = true; q.layers.enable(L_STATIC); }
    if (m.userData.done) return; m.userData.done = true; m.side = THREE.FrontSide;
    if (m.name === 'road' || m.name === 'apron') asphalt(m);
    if (m.name === 'banner') { m.map = tex.banners; tex.banners.flipY = false; m.map.needsUpdate = true; m.side = THREE.DoubleSide; }
    if (m.name === 'fence') { m.map = fixTex(tex.fence, null, THREE.SRGBColorSpace); m.alphaTest = .32; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.metalness = .2; }
    if (m.name === 'tent' || m.name === 'shirt') m.side = THREE.DoubleSide;
    if (m.name === 'line') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; wear(m, 'line'); }
    if (m.name === 'kerb') wear(m, 'kerb');
    if (m.name === 'worange' || m.name === 'wwhite') wear(m, 'cone');
    if (m.name === 'wrubber') wear(m, 'tyre');
    if (['clad', 'wred', 'wdark', 'concrete', 'wood', 'wmetal'].includes(m.name)) wear(m, 'prop');
    if (m.name === 'wglass') m.envMapIntensity = 1.6;
  });
  setup(nodes.road, false); setup(nodes.world, true); scene.add(nodes.road, nodes.world);
  nodes.world.traverse(q => { if (q.isMesh && ['line', 'apron', 'fence', 'kerb'].includes(q.material.name)) { q.castShadow = false; } });
  const lamps = []; for (let i = 0; i < 5; i++) { const l = nodes['lamp' + i]; l.material = l.material.clone(); lamps.push(l); scene.add(l); }

  // instancing helper: meshes in a prop (one per material) share the transforms; chunked so off-screen parts are culled
  const prop = (node, list, { cast = true, mats = null, cell = 0 } = {}) => {
    const meshes = []; node.updateWorldMatrix(true, true); node.traverse(q => q.isMesh && meshes.push(q)); const groups = new Map();
    list.forEach((e, i) => { const k = cell ? Math.floor(e.p.x / cell) + ',' + Math.floor(e.p.z / cell) : '0'; (groups.get(k) || groups.set(k, []).get(k)).push(e); }); const out = [];
    for (const g of groups.values()) for (const q of meshes) {
      const im = new THREE.InstancedMesh(q.geometry, q.material, g.length); im.name = q.material.name; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
      g.forEach((e, i) => { im.setMatrixAt(i, M.compose(e.p, Q.setFromAxisAngle(up, e.r || 0), S.setScalar(e.s || 1))); const c = mats && mats(e, q.material.name); if (c) im.setColorAt(i, c); });
      im.castShadow = cast; im.receiveShadow = true; if (cast) im.layers.enable(L_STATIC); im.computeBoundingSphere(); im.userData.items = g; scene.add(im); out.push(im);
    }
    return out;
  };
  const P = track.place, at = (x, y, z = 0) => V(x, y, height(x, y) + z), col = (r, g, b) => new THREE.Color(r, g, b);
  const TY = [col(1, 1, 1), col(6.2, 1.15, .95), col(7.4, 7.3, 6.9)], stacks = P.stacks.map(q => ({ p: at(q[0], q[1], -.01), r: q[2], c: q[3], s: .985 + (q[2] % .03) }));
  setup(nodes.stack, true); setup(nodes.stackL, true);
  const tyC = e => TY[e.c].clone().multiplyScalar(.82 + .36 * Math.abs(Math.sin(e.p.x * 12.9898 + e.p.z * 78.233) % 1));
  const hi = prop(nodes.stack, stacks, { mats: tyC, cell: 26, cast: false }), lo = prop(nodes.stackL, stacks, { mats: tyC, cell: 26 });
  hi.forEach((m, i) => { m.userData.lod = lo[i]; });
  setup(nodes.cone, true); const cones = P.cones.map(q => ({ p: at(q[0], q[1]), r: q[0], x: q[0], y: q[1], v: null })); const coneM = prop(nodes.cone, cones, { cast: true });
  const SH = ['#b3262b', '#27508f', '#e9e6df', '#2b2c30', '#d8a21c', '#3f7a55', '#7d8794', '#c7633a'].map(c => new THREE.Color(c)), wht = col(1, 1, 1);
  setup(nodes.personSit, true); setup(nodes.personStand, true);
  for (const sit of [1, 0]) prop(sit ? nodes.personSit : nodes.personStand, P.people.filter(q => q[5] === sit).map(q => ({ p: V(q[0], q[1], q[2]), r: q[3], c: q[4], s: .94 + (q[0] * 7 % 1 + 1) % 1 * .12 })), { mats: (e, n) => n === 'shirt' ? SH[e.c] : wht });

  // flags
  const flagT = { value: 0 }, fc = ['#d91e2a', '#f4f4f2', '#0f62d6', '#ffd31a', '#0a8f86', '#f4f4f2'];
  P.flags.forEach((q, i) => {
    const g = new THREE.PlaneGeometry(2.1, 1.25, 16, 6); g.translate(1.05, 0, 0); const m = new THREE.MeshStandardMaterial({ color: fc[i], side: THREE.DoubleSide, roughness: .8 });
    m.onBeforeCompile = sh => { sh.uniforms.uT = flagT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed = position; float k = position.x; transformed.z += sin(k * 3.1 - uT * 7. + ${i}.7) * .13 * k; transformed.y += sin(k * 2.0 - uT * 5.) * .05 * k - .05 * k * k;`).replace('#include <beginnormal_vertex>', `vec3 objectNormal = normalize(vec3(-cos(position.x * 3.1 - uT * 7. + ${i}.7) * .40, 0., 1.));`); };
    const me = new THREE.Mesh(g, m); me.position.copy(at(q[0], q[1], 7.3)); me.rotation.y = -.6; scene.add(me);
  });

  // trees: camera-facing sprites rendered in Cycles, plus a dense outer belt
  const trees = P.trees.map(q => q.slice()); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < quality.trees; i++) { const a = rnd() * 6.283, r = 150 + rnd() ** 1.6 * 260, x = 5 + Math.cos(a) * r * 1.14, y = 45 + Math.sin(a) * r; trees.push([x, y, [0, 1, 2, 2, 4, 4, 0, 3][Math.floor(rnd() * 8)], .95 + rnd() * .8]); }
  const FR = [9.52, 9.83, 8.35, 13.84, 15.47, 5.81];
  {
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); const n = trees.length, im = new THREE.InstancedMesh(g, null, n), info = new Float32Array(n * 4), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(SUN.x, SUN.z)), c = new THREE.Color();
    trees.forEach((q, i) => { const h = FR[q[2]] * q[3]; M.compose(V(q[0], q[1], farH(q[0], q[1]) - h * .012), Q, new THREE.Vector3(h * .75, h, 1)); im.setMatrixAt(i, M); info[i * 4] = q[2] % 3; info[i * 4 + 1] = q[2] < 3 ? 1 : 0; info[i * 4 + 2] = rnd() < .5 ? -1 : 1; info[i * 4 + 3] = rnd(); const b = .80 + rnd() * .44, warm = rnd(); im.setColorAt(i, c.setRGB(b * (.88 + warm * .38), b, b * (.78 + (1 - warm) * .26))); }); // species hue spread
    g.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4)); const map = tex.trees; map.generateMipmaps = true;
    const UVS = `vec2 u = vec2(.5 + (uv.x - .5) * info.z * .985, uv.y * .985 + .008); vMapUv = vec2((info.x + u.x) / 3., (info.y + u.y) / 2.);`;
    const m = new THREE.MeshBasicMaterial({ map, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }); m.color.setScalar(1.02);
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 info; varying float vTy; varying float vTd;').replace('#include <uv_vertex>', UVS + ' vTy = uv.y;')
        .replace('#include <project_vertex>', `vec3 o = instanceMatrix[3].xyz; float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz); vec2 d = normalize(cameraPosition.xz - o.xz);
          vec3 wp = o + vec3(d.y, 0., -d.x) * position.x * w + vec3(0., position.y * h, 0.); vec4 mvPosition = viewMatrix * vec4(wp, 1.); vTd = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;`);
      // keep coverage stable in the distance: sharpen alpha by its screen derivative
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTy; varying float vTd;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(.96, 1.02, .90), .16); // Stage 4: sunny, keep the green
            float sunSide = smoothstep(.15, .9, fract(vMapUv.x * 3.)); // warm lit side, cool shade side
            diffuseColor.rgb *= mix(vec3(.40, .50, .56), vec3(1.34, 1.24, .94), sunSide); // Stage 5 tree sun/shade
            diffuseColor.rgb *= .55 + .68 * smoothstep(0., .75, vTy); // shaded trunk/base, lit canopy
            diffuseColor.rgb *= .86 + .27 * sin(vMapUv.x * 130. + sin(vMapUv.y * 95.) * 3.) * sin(vMapUv.y * 85.); // canopy clumping
            float hz = 1. - exp(-vTd * .0021);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .52, .72), hz * .36); }`)
        .replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a - .38) / max(fwidth(diffuseColor.a), .0001) + .5, 0., 1.); if (diffuseColor.a < .05) discard;');
    };
    im.material = m; const dm = new THREE.MeshDepthMaterial({ map, alphaTest: .5, side: THREE.DoubleSide });
    dm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 info;').replace('#include <uv_vertex>', UVS); }; im.customDepthMaterial = dm;
    im.castShadow = true; im.layers.enable(L_STATIC); im.frustumCulled = false; scene.add(im);
  }

  // grass tufts that follow the camera; positions wrap so they stay fixed to the ground
  let grass = null;
  if (quality.grass) {
    const R = 24, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); b.translate(0, .5, 0); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.setAttribute('normal', b.attributes.normal);
    const n = quality.grass, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = rnd() * 2 * R; a[i * 4 + 1] = rnd() * 2 * R; a[i * 4 + 2] = rnd() * 3.14; a[i * 4 + 3] = rnd(); }
    g.setAttribute('info', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const map = tex.tuft;
    const m = new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .8, alphaToCoverage: true }), uC = { value: new THREE.Vector2() };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, sdfU, { uC });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 info; uniform vec2 uC; varying float vG; ${SDF_GLSL} ${HEIGHT_GLSL}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace('#include <begin_vertex>', `
          vec2 q = mod(info.xy - uC, vec2(${2 * R}.)) + uC - ${R}.; vec2 pl = vec2(q.x, -q.y); vec3 L = lay(pl); float D = L.r * 25.5, e = D - 4.75 - 1.0 * smoothstep(.05, .3, L.g);
          float nz = texture2D(uNoise, pl / 13.).g - .5; float s = smoothstep(.0, 1.3, e + 1.6 * nz) * (1. - smoothstep(${R - 7}., ${R}., length(q - uC))) * step(L.b, .42) * (.55 + .9 * info.w) * (1. + 1.4 * nz);
          s *= mix(.36, .62, smoothstep(12.6, 13.2, D) * (1. - smoothstep(13.8, 15., D))); vG = info.w; s = s < .12 ? 0. : s;
          vec3 transformed = vec3(q.x + cos(info.z) * position.x * s * 1.25, groundH(pl) + position.y * s * .5 - .01, q.y + sin(info.z) * position.x * s * 1.25);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.05,1.05,.95), vec3(1.55,1.32,.92), vG * vG) * (.75 + .6 * vMapUv.y);')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    grass = new THREE.Mesh(g, m); grass.frustumCulled = false; grass.receiveShadow = true; grass.userData.uC = uC; scene.add(grass);
  }

  // Stage 2 paddock depth: debris fence, parked cars and spectator clusters
  // on the outside of the main corners, behind the tyre walls.
  {
    const clear = (x, y, d) => { for (let i = 0; i < track.n; i += 2) { const dx = x - track.c[i][0], dy = y - track.c[i][1]; if (dx * dx + dy * dy < d * d) return false; } return true; };
    const sideAt = i => { const a = track.t[(i - 12 + track.n) % track.n], b = track.t[(i + 12) % track.n]; return (a[0] * b[1] - a[1] * b[0]) > 0 ? -1 : 1; }; // outside of the bend
    const fenceMat = new THREE.MeshStandardMaterial({ map: tex.fence, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide, metalness: .35, roughness: .55, color: 0xaeb6bc });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6d747a, metalness: .7, roughness: .45 });
    const carCols = [0x8b9096, 0x39424e, 0x6e1f24, 0xd8d5cc, 0x2c4a63, 0x22252a, 0x7a7f72, 0x54443a];
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x141c22, metalness: .4, roughness: .18, envMapIntensity: 1.5 });
    const tyreMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .92 });
    // Stage 4 merged detail bag: car trim, marshal posts and varied spectators
    // in ONE vertex-coloured mesh (draw calls stay flat).
    const bag = { pos: [], nor: [], col: [] };
    const bagPush = (geo, m, hex) => { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m);
      bag.pos.push(...g.attributes.position.array); bag.nor.push(...g.attributes.normal.array);
      const c = new THREE.Color(hex), n = g.attributes.position.count;
      for (let i = 0; i < n; i++) bag.col.push(c.r, c.g, c.b); };
    const part = (base, yaw, geo, lx, ly, lz, hex, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1))
        .multiply(new THREE.Matrix4().compose(new THREE.Vector3(lx, ly, lz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
      bagPush(geo, m, hex); };
    const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
    const cylZ = (r, len, seg = 14) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2); return g; };
    const mkCar = (x, y, yaw, ci, van) => {
      const g = new THREE.Group(), L = van ? 4.9 : 4.25, Wd = van ? 1.95 : 1.78, H = van ? 1.95 : 1.42;
      const bodyMat = new THREE.MeshStandardMaterial({ color: carCols[ci % carCols.length], metalness: .25, roughness: .38, envMapIntensity: 1.1 });
      const sh = new THREE.Shape(); // side silhouette, x = length, y = height
      sh.moveTo(-L / 2, .28); sh.lineTo(-L / 2, van ? H - .12 : .92); if (van) { sh.lineTo(L / 2 - .55, H - .12); sh.lineTo(L / 2, 1.05); }
      else { sh.lineTo(-L / 2 + .55, .98); sh.quadraticCurveTo(-L / 2 + 1.15, H, -.35, H); sh.quadraticCurveTo(.75, H - .04, 1.35, .88); sh.lineTo(L / 2, .80); }
      sh.lineTo(L / 2, .30); sh.quadraticCurveTo(L / 2, .18, L / 2 - .25, .18); sh.lineTo(-L / 2 + .25, .18); sh.quadraticCurveTo(-L / 2, .18, -L / 2, .28);
      const bg = new THREE.ExtrudeGeometry(sh, { depth: Wd - .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .07, bevelSegments: 2, steps: 1 });
      bg.translate(0, 0, -(Wd - .16) / 2);
      const body = new THREE.Mesh(bg, bodyMat); body.castShadow = body.receiveShadow = true; body.layers.enable(L_STATIC); g.add(body);
      if (!van) { const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, .42, Wd - .30), glassMat); cab.position.set(-.05, 1.13, 0); cab.castShadow = true; cab.layers.enable(L_STATIC); g.add(cab); }
      else { const win = new THREE.Mesh(new THREE.BoxGeometry(.9, .55, Wd - .24), glassMat); win.position.set(L / 2 - .75, 1.42, 0); win.layers.enable(L_STATIC); g.add(win); }
      const wg = new THREE.CylinderGeometry(.32, .32, .22, 18); wg.rotateX(Math.PI / 2);
      for (const [wx, wz] of [[-L / 2 + .85, Wd / 2 - .10], [-L / 2 + .85, -Wd / 2 + .10], [L / 2 - .85, Wd / 2 - .10], [L / 2 - .85, -Wd / 2 + .10]]) {
        const w = new THREE.Mesh(wg, tyreMat); w.position.set(wx, .32, wz); w.castShadow = true; w.layers.enable(L_STATIC); g.add(w);
      }
      const light = new THREE.Mesh(new THREE.BoxGeometry(.06, .14, Wd - .5), new THREE.MeshStandardMaterial({ color: 0xcfd6d2, roughness: .3, emissive: 0x222222 }));
      light.position.set(L / 2 + .02, .68, 0); g.add(light);
      g.position.copy(at(x, y, -.02)); g.rotation.y = yaw; scene.add(g);
      // Stage 4 car detail (merged): arches, hubcaps, pillars, mirrors, lights, plate, contact shadow
      { const B = g.position, dark = 0x14161a;
        part(B, yaw, new THREE.CircleGeometry(1, 24), 0, .025, 0, 0x0c0e0c, -Math.PI / 2, 0, 0, L * .56, Wd * .62, 1);
        for (const wx of [-L / 2 + .85, L / 2 - .85]) for (const wz of [Wd / 2 - .02, -Wd / 2 + .02]) {
          part(B, yaw, cylZ(.375, .05, 20), wx, .34, wz, dark);
          part(B, yaw, cylZ(.155, .24, 14), wx, .32, wz * .96, 0x9aa0a6);
          part(B, yaw, cylZ(.05, .26, 8), wx, .32, wz * .96, 0x3a3e44);
        }
        for (const wz of [Wd / 2 + .015, -Wd / 2 - .015]) {
          part(B, yaw, box(L * .52, .035, .02), -.1, .78, wz, dark);            // waist trim
          part(B, yaw, box(.22, .035, .025), -.55, .88, wz, 0x22262c);          // door handles
          part(B, yaw, box(.22, .035, .025), .55, .88, wz, 0x22262c);
          if (!van) { part(B, yaw, box(.07, .44, .03), -.05, 1.14, wz * .92, dark); // B-pillar
            part(B, yaw, box(.16, .11, .07), .92, 1.02, wz * 1.04, carCols[ci % carCols.length]); } // mirrors
        }
        part(B, yaw, box(.05, .16, Wd * .34), -L / 2 - .03, .72, Wd * .28, 0x8f1620);  // rear lights
        part(B, yaw, box(.05, .16, Wd * .34), -L / 2 - .03, .72, -Wd * .28, 0x8f1620);
        part(B, yaw, box(.04, .17, .52), -L / 2 - .04, .48, 0, 0xe8e8e2);              // plate
        part(B, yaw, box(.04, .20, Wd * .55), L / 2 + .03, .52, 0, dark);              // grille
        if (van) for (const wz of [Wd * .32, -Wd * .32]) part(B, yaw, box(L * .7, .05, .06), -.2, H - .02, wz, 0x2c3036); // roof rails
      }
    };
    const people = [];
    let carI = 0;
    for (const ci of [286, 310, 205, 232, 452, 505, 668, 752, 798, 128, 585, 390]) {
      const sd = sideAt(ci);
      // fence run along the outside, 15.6 m from centreline
      const pts = [];
      for (let k = -26; k <= 26; k += 4) { const i = (ci + k + track.n) % track.n, x = track.c[i][0] + track.N[i][0] * sd * 15.6, y = track.c[i][1] + track.N[i][1] * sd * 15.6; if (clear(x, y, 13.8)) pts.push([x, y]); }
      for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1], len = Math.hypot(bx - ax, by - ay); if (len > 9) continue;
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.1), fenceMat.clone());
        seg.material.map = tex.fence.clone(); seg.material.map.wrapS = seg.material.map.wrapT = THREE.RepeatWrapping; seg.material.map.repeat.set(len / .22, 2.1 / .22); seg.material.map.needsUpdate = true;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        seg.position.copy(at(mx, my, 1.12)); seg.rotation.y = Math.atan2(by - ay, bx - ax); seg.renderOrder = 2; scene.add(seg);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 2.3, 8), postMat);
        post.position.copy(at(ax, ay, 1.15)); post.castShadow = true; post.layers.enable(L_STATIC); scene.add(post);
      }
      // parked cars + people behind the fence
      for (let k = -18; k <= 18; k += 9) {
        const i = (ci + k + track.n) % track.n, off = 20.5 + ((carI * 37) % 5), x = track.c[i][0] + track.N[i][0] * sd * off, y = track.c[i][1] + track.N[i][1] * sd * off;
        if (clear(x, y, 16.5) && (k / 9 + ci) % 2 === 0) { mkCar(x, y, Math.atan2(track.t[i][1], track.t[i][0]) + ((carI % 3) - 1) * .16, carI, carI % 3 === 2); carI++; }
        const px = track.c[i][0] + track.N[i][0] * sd * 17.3, py = track.c[i][1] + track.N[i][1] * sd * 17.3;
        if (clear(px, py, 14.5)) for (let j = 0; j < 3; j++) people.push({ p: at(px + (rnd() - .5) * 3.4, py + (rnd() - .5) * 2.2), r: Math.atan2(-track.N[i][1] * sd, -track.N[i][0] * sd) + (rnd() - .5) * .7, c: Math.floor(rnd() * 8), s: .94 + rnd() * .12 });
      }
    }
    if (people.length) prop(nodes.personStand, people, { mats: (e, n) => n === 'shirt' ? SH[e.c] : wht });
    // Stage 3 undergrowth: instanced bushes behind the fence / at the treeline
    {
      const bg = new THREE.IcosahedronGeometry(1, 1);
      const bm = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, envMapIntensity: .55 });
      const spots = [];
      for (let i = 0; i < track.n && spots.length < 460; i += 3) {
        for (const sd of [1, -1]) {
          if (rnd() < .42) continue;
          const off = 17.5 + rnd() * 15, x = track.c[i][0] + track.N[i][0] * sd * off + (rnd() - .5) * 4,
                y = track.c[i][1] + track.N[i][1] * sd * off + (rnd() - .5) * 4;
          if (clear(x, y, 16.2)) spots.push([x, y]);
        }
      }
      const im = new THREE.InstancedMesh(bg, bm, spots.length);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
      spots.forEach(([x, y], i) => {
        const s = .55 + rnd() * 1.25;
        Q.setFromEuler(E.set(rnd() * .4, rnd() * 6.28, rnd() * .4));
        M.compose(at(x, y, s * .32), Q, new THREE.Vector3(s * (1 + rnd() * .7), s * .62, s));
        im.setMatrixAt(i, M);
        const g = .55 + rnd() * .45;
        im.setColorAt(i, C.setRGB(.055 * g, .105 * g, .045 * g));
      });
      im.castShadow = im.receiveShadow = true; im.layers.enable(L_STATIC); im.computeBoundingSphere();
      scene.add(im);
      console.log('bushes', spots.length);
    }
    // Stage 3 paddock tents behind the fence
    {
      const cols = [0xe8e4da, 0xd9a91c, 0x2c4a63, 0xe8e4da, 0x8b2f2f, 0x3f6a55];
      let ti = 0;
      for (const ci of [300, 470, 690, 150, 560, 810]) {
        const sd = sideAt(ci), off = 25 + (ti % 3) * 3.5;
        const x = track.c[ci][0] + track.N[ci][0] * sd * off, y = track.c[ci][1] + track.N[ci][1] * sd * off;
        if (!clear(x, y, 19)) continue;
        const g = new THREE.Group();
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(.06, 2.55, 1.15, 4),
          new THREE.MeshStandardMaterial({ color: cols[ti % cols.length], roughness: .85 }));
        roof.position.y = 2.85; roof.rotation.y = Math.PI / 4;
        const legs = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.3, 3.3),
          new THREE.MeshStandardMaterial({ color: 0x2e3236, roughness: .95 }));
        legs.position.y = 1.15;
        const valance = new THREE.Mesh(new THREE.BoxGeometry(3.45, .34, 3.45), new THREE.MeshStandardMaterial({ color: cols[(ti + 2) % cols.length], roughness: .85 }));
        valance.position.y = 2.28; const opening = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.9, 1.5), new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: .95 }));
        opening.position.set(1.68, 1.05, 0); // Stage 5 tent valance + dark opening
        for (const m of [roof, legs, valance, opening]) { m.castShadow = m.receiveShadow = true; m.layers.enable(L_STATIC); g.add(m); }
        g.position.copy(at(x, y, -.02)); g.rotation.y = Math.atan2(track.t[ci][1], track.t[ci][0]);
        scene.add(g); ti++;
      }
      console.log('tents', ti);
    }
    // Stage 4 people + marshal posts (merged bag)
    {
      const SHIRTS = [0xb3262b, 0x27508f, 0xe9e6df, 0x2b2c30, 0xd8a21c, 0x3f7a55, 0x7d8794, 0xc7633a, 0x5b3a8c, 0x1c7a8c];
      const TROU = [0x23262e, 0x3a4252, 0x5a4a38, 0x2e3a2e, 0x6e6e6e, 0x1c1e24];
      const SKIN = [0xc89878, 0xa87858, 0x7a5238, 0xe0b090, 0x5c3c28];
      const HAIR = [0x1c1610, 0x3a2818, 0x6e5230, 0x9a9a94, 0x242424];
      const person = (base, yaw, sc, shirt, pose, cap) => { part(base, yaw, new THREE.CircleGeometry(.34, 16), 0, .02, 0, 0x101208, -Math.PI / 2, 0, 0, 1.35 * sc, sc, 1); // contact shadow
        const trou = TROU[Math.floor(rnd() * TROU.length)], skin = SKIN[Math.floor(rnd() * SKIN.length)];
        for (const s of [1, -1]) { // Stage 6 legs: thigh + shin + shoe, slight stance
          part(base, yaw, box(.145, .44, .13), (pose === 3 && s > 0 ? .05 : 0) * sc, .60 * sc, s * .095 * sc, trou, 0, 0, (pose === 3 && s > 0 ? -.14 : 0), sc, sc, sc);
          part(base, yaw, box(.125, .40, .115), (pose === 3 && s > 0 ? .10 : .01) * sc, .21 * sc, s * .098 * sc, trou, 0, 0, 0, sc, sc, sc);
          part(base, yaw, box(.27, .07, .12), .06 * sc, .035 * sc, s * .098 * sc, rnd() < .3 ? 0xe8e6e0 : 0x1a1c20, 0, 0, 0, sc, sc, sc);
        }
        part(base, yaw, new THREE.CylinderGeometry(.165, .20, .64, 12), 0, 1.10 * sc, 0, shirt, 0, 0, 0, .80 * sc, sc, 1.28 * sc);
        part(base, yaw, new THREE.SphereGeometry(1, 12, 9), 0, 1.40 * sc, 0, shirt, 0, 0, 0, .145 * sc, .10 * sc, .235 * sc); // shoulders
        part(base, yaw, box(.03, .52, .035), .145 * sc, 1.12 * sc, 0, 0x22242a, 0, 0, 0, sc, sc, sc); // zip / placket
        part(base, yaw, box(.30, .07, .40), 0, .82 * sc, 0, trou, 0, 0, 0, sc, sc, sc); // belt / waistband
        part(base, yaw, new THREE.CylinderGeometry(.055, .065, .12, 10), 0, 1.48 * sc, 0, skin, 0, 0, 0, sc, sc, sc); // neck
        const arm = (s, rx, rz, hy) => { part(base, yaw, box(.09, .34, .09), 0, 1.26 * sc, s * .27 * sc, shirt, rx, 0, rz, sc, sc, sc);
          part(base, yaw, box(.08, .30, .08), .02 * sc, hy * sc, s * .31 * sc, skin, rx * .6, 0, rz, sc, sc, sc);
          part(base, yaw, new THREE.SphereGeometry(.05, 9, 7), .03 * sc, (hy - .17) * sc, s * .32 * sc, skin, 0, 0, 0, sc, sc, sc); };
        if (pose === 1) { arm(1, .9, -.5, 1.62); arm(-1, -.16, .15, 1.02); } // cheering, one arm up with hand
        else if (pose === 2) { part(base, yaw, box(.10, .11, .46), .17 * sc, 1.16 * sc, 0, shirt, 0, 0, 0, sc, sc, sc);
          part(base, yaw, box(.10, .09, .42), .18 * sc, 1.05 * sc, 0, skin, 0, 0, 0, sc, sc, sc); } // folded arms + forearms
        else if (pose === 3) { arm(1, -.7, -.25, 1.22); arm(-1, -.7, .25, 1.22);
          part(base, yaw, box(.035, .17, .11), .24 * sc, 1.30 * sc, 0, 0x14161c, 0, 0, -.25, sc, sc, sc); } // phone / camera up
        else for (const s of [1, -1]) arm(s, s * .12, s * .10, 1.00);
        part(base, yaw, new THREE.SphereGeometry(.118, 12, 10), 0, 1.60 * sc, 0, skin, 0, 0, 0, sc, sc * 1.12, sc);
        if (cap) { const cc = SHIRTS[Math.floor(rnd() * SHIRTS.length)];
          part(base, yaw, new THREE.SphereGeometry(.125, 12, 8), -.01 * sc, 1.66 * sc, 0, cc, 0, 0, 0, sc, sc * .62, sc);
          part(base, yaw, box(.17, .025, .15), .14 * sc, 1.64 * sc, 0, cc, 0, 0, -.12, sc, sc, sc);
        } else part(base, yaw, new THREE.SphereGeometry(.122, 12, 8), -.02 * sc, 1.65 * sc, 0, HAIR[Math.floor(rnd() * HAIR.length)], 0, 0, 0, sc, sc * .72, sc);
      };
      let spec = 0;
      for (const ci of [286, 310, 205, 232, 452, 505, 668, 752, 798, 128, 585, 390]) {
        const sd = sideAt(ci);
        for (let k = -20; k <= 20; k += 4) {
          if (rnd() < .28) continue;
          const i = (ci + k + track.n) % track.n, off = 17.7 + rnd() * 1.3;
          const px = track.c[i][0] + track.N[i][0] * sd * off + (rnd() - .5) * 2.4,
                py = track.c[i][1] + track.N[i][1] * sd * off + (rnd() - .5) * 2.4;
          if (!clear(px, py, 14.8)) continue;
          const yaw = Math.atan2(track.c[i][1] - py, track.c[i][0] - px) + (rnd() - .5) * .5;
          person(at(px, py, -.02), yaw, rnd() < .14 ? .66 : .93 + rnd() * .13,
            SHIRTS[Math.floor(rnd() * SHIRTS.length)], Math.floor(rnd() * 4), rnd() < .45); // Stage 6 four poses
          spec++;
        }
      }
      // marshal posts: roof, screens, rails, board, extinguisher, hi-vis marshal + flag
      for (const [mx, my, ma] of P.marshals) {
        const B = at(mx, my, -.02);
        part(B, ma, box(1.95, .08, 2.35), 0, 2.58, 0, 0x2e3236);                 // roof slab
        part(B, ma, box(.06, .22, 2.35), .96, 2.46, 0, 0xd95f16);               // orange fascia
        for (const s of [1, -1]) part(B, ma, box(1.35, 1.15, .045), -.05, 1.72, s * .88, 0x9fb4bc); // side screens
        part(B, ma, cylZ(.028, 1.7, 8), .64, 1.08, 0, 0x8a9096);                // rails
        part(B, ma, cylZ(.028, 1.7, 8), .64, .72, 0, 0x8a9096);
        part(B, ma, box(.045, .52, .74), .68, 1.62, 0, 0xf0eee6);               // number board
        part(B, ma, box(.05, .62, 1.55), .62, 1.95, 0, 0x18222a);                // Stage 5 hut window band
        part(B, ma, box(.05, .16, 1.20), .64, 2.34, 0, 0xf0eee6);               // Stage 5 hut sign strip
        part(B, ma, box(2.15, .06, 2.55), 0, 2.66, 0, 0x22262c);                // Stage 5 roof overhang
        part(B, ma, box(.05, .14, .74), .68, 1.78, 0, 0xd95f16);
        part(B, ma, box(.7, .09, .9), -.95, .18, 0, 0x6e5a42);                  // steps
        part(B, ma, box(.45, .09, .9), -.82, .40, 0, 0x7d6850);
        part(B, ma, new THREE.CylinderGeometry(.075, .075, .42, 10), .45, .55, -.68, 0xb81e24); // extinguisher
        person(new THREE.Vector3(B.x + Math.cos(ma) * .05, B.y + .34, B.z - Math.sin(ma) * .05), ma, 1.0, 0xe06a14, 0, true);
        part(B, ma, box(.30, .09, .44), .05, 1.50, 0, 0xd8d84a);                // hi-vis stripe (torso height + platform)
        part(B, ma, new THREE.CylinderGeometry(.016, .016, 1.15, 6), .38, 1.55, .42, 0x3a3e44, 0, 0, -.35); // flag pole
        part(B, ma, box(.035, .42, .58), .55, 1.98, .42, 0xf2c81c, 0, 0, -.2);   // yellow flag
        // Stage 6 hut detail: posts, mullions, door, deck, ladder, roof ridges
        for (const px of [.62, -.62]) for (const pz of [.88, -.88]) part(B, ma, box(.07, 2.55, .07), px, 1.28, pz, 0x3a3e44);
        for (const pz of [-.52, 0, .52]) part(B, ma, box(.055, .62, .045), .65, 1.95, pz, 0xe8e6de); // window mullions
        part(B, ma, box(.05, .10, 1.62), .65, 2.28, 0, 0xe8e6de); part(B, ma, box(.05, .10, 1.62), .65, 1.62, 0, 0xe8e6de); // window frame
        part(B, ma, box(.06, 1.55, .72), -.64, 1.10, .30, 0x1c2026); // door opening
        part(B, ma, box(.04, .05, .16), -.68, 1.10, .58, 0xc8c8c2); // door handle
        part(B, ma, box(1.9, .07, 2.3), 0, .36, 0, 0x7d6850); // deck platform
        for (let i = 0; i < 5; i++) part(B, ma, box(1.9, .02, .05), 0, .405, -.92 + i * .46, 0x5e4e3a); // deck plank gaps
        for (let i = 0; i < 4; i++) part(B, ma, cylZ(.022, .55, 8), -.98, .55 + i * .42, -.55, 0x8a9096); // ladder rungs
        for (const pz of [-.82, -.28]) part(B, ma, box(.05, 1.85, .05), -.98, 1.05, pz, 0x6e747a); // ladder rails
        for (let i = 0; i < 7; i++) part(B, ma, box(2.15, .035, .06), 0, 2.71, -1.05 + i * .35, 0x343a42); // corrugated roof ridges
        part(B, ma, box(.06, .30, 1.30), .66, 2.34, 0, 0xd95f16); // sign band under fascia
        part(B, ma, new THREE.CylinderGeometry(.03, .03, .18, 8), .45, .82, -.68, 0x22242a); // extinguisher nozzle
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bag.pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bag.nor), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bag.col), 3));
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: .06 }));
      mesh.castShadow = mesh.receiveShadow = true; mesh.layers.enable(L_STATIC); scene.add(mesh);
      console.log('stage6 spectators', spec, 'marshal posts', P.marshals.length, 'detail tris', bag.pos.length / 9);
    }
    console.log('paddock cars', carI, 'spectators', people.length);
  }
  const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), AX = new THREE.Vector3();
  return {
    scene, sun, dyn, lamps, cones, nodes,
    update(dt, t, cam, focus, karts) {
      flagT.value = t; if (grass) grass.userData.uC.value.set(cam.position.x, cam.position.z);
      dyn.target.position.copy(focus); dyn.position.copy(focus).addScaledVector(SUN, 45); dyn.target.updateMatrixWorld();
      for (const m of hi) { const near = m.boundingSphere.center.distanceTo(cam.position) < quality.lod; m.visible = near; m.userData.lod.material.colorWrite = true; m.userData.lod.visible = !near; }
      // cones get knocked over
      cones.forEach((c, i) => {
        if (!c.v) { for (const k of karts) if ((k.x - c.x) ** 2 + (k.y - c.y) ** 2 < .75) { const a = k.yaw + (rnd() - .5); c.v = new THREE.Vector3(Math.cos(a) * k.speed * .9, 1.5 + k.speed * .16, -Math.sin(a) * k.speed * .9); c.w = new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); c.q = new THREE.Quaternion(); c.o = c.p.clone(); } return; }
        if (c.rest) return; c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); const h = height(c.p.x, -c.p.z) + .12, sp = c.v.length(); if (c.p.y < h) { c.p.y = h; c.v.y = Math.abs(c.v.y) * .3; c.v.x *= .82; c.v.z *= .82; if (sp < .35) c.rest = true; }
        c.q.premultiply(QQ.setFromAxisAngle(c.w, sp * dt * 2.2)); M4.compose(c.p, c.q, S1); coneM.forEach(m => { m.setMatrixAt(i, M4); m.instanceMatrix.needsUpdate = true; });
      });
    },
    setQuality(q) { quality.lod = q.lod; if (grass) { grass.geometry.instanceCount = q.grass; grass.visible = q.grass > 0; } },
    resetCones() { cones.forEach((c, i) => { if (!c.v) return; c.p.copy(c.o); c.v = null; c.rest = false; M4.makeTranslation(c.p.x, c.p.y, c.p.z); coneM.forEach(m => { m.setMatrixAt(i, M4); m.instanceMatrix.needsUpdate = true; }); }); },
    setLights(n) { lamps.forEach((l, i) => { l.material.emissive.setRGB(1, .03, .01); l.material.emissiveIntensity = i < n ? 9 : 0; }); },
    staticShadow() { hi.forEach(m => m.userData.lod.visible = true); sun.shadow.needsUpdate = true; },
  };
}

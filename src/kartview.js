// Kart and driver models built from the Blender export: liveries, wheels, steering and arm IK.
import * as THREE from 'three';
import { height } from './sim.js';
import { L_DYN } from './world.js';
const C = a => new THREE.Vector3(a[0], a[2], -a[1]); // Blender to three
export const TEAM = [['HAL', 'Halden', 7, '#d91e2a'], ['MOR', 'Moreau', 23, '#0f62d6'], ['OKA', 'Okafor', 11, '#f08a00'], ['LIN', 'Lindqvist', 44, '#0a8f86'], ['TAN', 'Tanaka', 88, '#d61f69'], ['FER', 'Ferro', 5, '#6a2bd1'], ['BRA', 'Brandt', 31, '#ffd400'], ['SIL', 'Silva', 62, '#8d939c']];
const FRAME = ['#8f0f14', '#15171b', '#1a1a1c', '#0a4a46', '#c9ccd1', '#3a1680', '#1a1a1c', '#b3121b'];

export class KartFactory {
  constructor(glb, info, tex) {
    this.info = info; this.tex = tex; this.n = {}; glb.scene.updateMatrixWorld(true); glb.scene.traverse(o => { if (o.parent === glb.scene || o.name) this.n[o.name] = o; });
    for (const k in tex) if (/^(livery|helmet|suit|glove)/.test(k)) { tex[k].flipY = false; tex[k].needsUpdate = true; tex[k].anisotropy = 8; }
    // woven-cloth normal detail for the race suits
    const S = 128, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, u = Math.sin(x / S * 6.283 * 16), v = Math.sin(y / S * 6.283 * 16); d[i] = 128 + 60 * u * (v > 0 ? 1 : .3); d[i + 1] = 128 + 60 * v * (u > 0 ? 1 : .3); d[i + 2] = 230; d[i + 3] = 255; }
    this.weave = new THREE.DataTexture(d, S, S); this.weave.wrapS = this.weave.wrapT = THREE.RepeatWrapping; this.weave.generateMipmaps = true; this.weave.minFilter = THREE.LinearMipmapLinearFilter; this.weave.magFilter = THREE.LinearFilter; this.weave.needsUpdate = true;
  }
  backPanel(team) { // sponsor / number graphic for the suit back, drawn per team
    const [code, name, num, col] = TEAM[team], c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const d = c.getContext('2d'); d.fillStyle = ['#d8dad4', '#ccd6e2', '#ddd5c2', '#d2cddc'][team % 4]; d.fillRect(0, 0, 512, 512); // Stage 6: off-white base, whites no longer blow out
    { const gr = d.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, 'rgba(25,25,30,.42)'); gr.addColorStop(.22, 'rgba(25,25,30,0)'); gr.addColorStop(.78, 'rgba(25,25,30,0)'); gr.addColorStop(1, 'rgba(25,25,30,.42)'); d.fillStyle = gr; d.fillRect(0, 0, 512, 512); } // side falloff
    d.globalAlpha = .13; d.fillStyle = '#22242a'; for (let yy = 0; yy < 512; yy += 3) d.fillRect(0, yy, 512, 1); d.globalAlpha = .09; for (let xx = 0; xx < 512; xx += 3) d.fillRect(xx, 0, 1, 512); d.globalAlpha = 1; // Stage 6 woven fabric grid
    // Stage 4 opponent variety: four suit-back layouts across the field
    if (team % 4 === 0) { d.fillStyle = col; d.beginPath(); d.moveTo(0, 512); d.lineTo(0, 300); d.lineTo(512, 130); d.lineTo(512, 512); d.closePath(); d.fill();
      d.fillStyle = '#15171c'; d.beginPath(); d.moveTo(0, 512); d.lineTo(0, 420); d.lineTo(512, 250); d.lineTo(512, 512); d.closePath(); d.fill(); }
    else if (team % 4 === 1) { d.fillStyle = col; d.fillRect(0, 0, 104, 512); d.fillRect(408, 0, 104, 512);
      d.fillStyle = '#15171c'; d.fillRect(104, 0, 22, 512); d.fillRect(386, 0, 22, 512); d.fillRect(0, 438, 512, 74); }
    else if (team % 4 === 2) { d.fillStyle = col; d.fillRect(0, 318, 512, 120);
      d.fillStyle = '#15171c'; d.fillRect(0, 438, 512, 74); d.fillRect(0, 300, 512, 18); }
    else { d.fillStyle = col; d.beginPath(); d.moveTo(0, 512); d.lineTo(256, 268); d.lineTo(512, 512); d.closePath(); d.fill();
      d.fillStyle = '#15171c'; d.beginPath(); d.moveTo(0, 512); d.lineTo(256, 356); d.lineTo(512, 512); d.closePath(); d.fill(); }
    d.fillStyle = col; d.fillRect(0, 0, 512, 64);
    d.fillStyle = '#fff'; d.font = 'italic 900 44px "Barlow Condensed", sans-serif'; d.textAlign = 'center';
    d.fillText('KERBSIDE', 256, 48);
    d.fillStyle = '#15171c'; d.font = 'italic 900 92px "Barlow Condensed", sans-serif';
    d.fillText(name.toUpperCase(), 256, 178);
    d.fillStyle = ['#ffd31a', '#f2f2f0', '#ffd31a', '#15171c'][team % 4]; d.strokeStyle = '#111'; d.lineWidth = 6;
    d.beginPath(); d.roundRect(176, 205, 160, 128, 16); d.fill(); d.stroke();
    d.fillStyle = team % 4 === 3 ? '#ffd31a' : '#111'; d.font = '900 104px "Barlow Condensed", sans-serif'; d.fillText(String(num), 256, 308);
    d.fillStyle = '#fff'; d.font = 'italic 700 52px "Barlow Condensed", sans-serif'; d.fillText('VOLTRA', 256, 452);
    // collar badge + shoulder sponsor patches
    d.fillStyle = '#15171c'; d.fillRect(196, 64, 120, 40);
    d.fillStyle = '#ffd31a'; d.font = 'italic 900 30px "Barlow Condensed", sans-serif'; d.fillText('KS-7', 256, 94);
    for (const px of [18, 404]) { d.fillStyle = '#15171c'; d.beginPath(); d.roundRect(px, 84, 90, 44, 8); d.fill();
      d.fillStyle = '#fff'; d.font = 'italic 900 27px "Barlow Condensed", sans-serif'; d.fillText(px < 200 ? 'VOLTRA' : 'TORQ', px + 45, 114); }
    // stitched seams: dashed lines down the back and around the number plate
    d.strokeStyle = 'rgba(20,20,24,.55)'; d.lineWidth = 3; d.setLineDash([9, 7]);
    for (const px of [70, 442]) { d.beginPath(); d.moveTo(px, 70); d.lineTo(px, 500); d.stroke(); }
    d.beginPath(); d.roundRect(164, 193, 184, 152, 20); d.stroke(); d.setLineDash([]);
    // fabric grain + scuffs / crease shading
    d.globalAlpha = .07; d.fillStyle = '#2c2822';
    for (let i = 0; i < 2600; i++) d.fillRect(Math.random() * 512, Math.random() * 512, 3, 1);
    d.globalAlpha = .10; d.fillStyle = '#3a352c';
    for (let i = 0; i < 90; i++) d.fillRect(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 70, 2);
    d.globalAlpha = .16; d.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) d.fillRect(Math.random() * 512, 330 + Math.random() * 170, 14 + Math.random() * 46, 2);
    d.strokeStyle = 'rgba(20,20,24,.4)'; d.lineWidth = 3; d.setLineDash([8, 6]);
    for (const py of [128, 356, 420]) { d.beginPath(); d.moveTo(24, py); d.lineTo(488, py); d.stroke(); } d.setLineDash([]);
    d.strokeStyle = 'rgba(30,26,20,.28)'; d.lineWidth = 7; // Stage 5 wrinkle arcs breaking the flat back
    for (let i = 0; i < 9; i++) { d.beginPath(); d.arc(70 + i * 46, 470, 42 + (i % 3) * 16, 3.4, 5.9); d.stroke(); }
    d.strokeStyle = 'rgba(18,18,22,.65)'; d.lineWidth = 4; d.setLineDash([10, 6]); // Stage 6 yoke + double stitch rows
    d.beginPath(); d.moveTo(20, 118); d.quadraticCurveTo(256, 150, 492, 118); d.stroke();
    for (const px of [58, 82, 430, 454]) { d.beginPath(); d.moveTo(px, 70); d.lineTo(px, 500); d.stroke(); }
    d.setLineDash([]); d.fillStyle = 'rgba(18,18,22,.55)'; d.fillRect(0, 486, 512, 26); // elastic hem
    d.fillStyle = 'rgba(255,255,255,.20)'; for (let xx = 8; xx < 512; xx += 18) d.fillRect(xx, 490, 8, 18);
    // Stage 7 material pass: coarse weave contrast, horizontal wrinkle shading,
    // shoulder-yoke shade, grubby hem and a drop shadow under the number plate
    d.globalAlpha = .20; d.fillStyle = '#1c1e24';
    for (let yy = 0; yy < 512; yy += 6) d.fillRect(0, yy, 512, 2);
    d.globalAlpha = .14; d.fillStyle = '#ffffff';
    for (let yy = 3; yy < 512; yy += 6) d.fillRect(0, yy, 512, 1);
    d.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const gy = 150 + i * 52;
      const wg = d.createLinearGradient(0, gy, 0, gy + 26);
      wg.addColorStop(0, 'rgba(20,18,16,0)'); wg.addColorStop(.5, 'rgba(20,18,16,.20)'); wg.addColorStop(1, 'rgba(255,255,255,.10)');
      d.fillStyle = wg; d.fillRect(24, gy, 464, 26); }
    { const yg = d.createLinearGradient(0, 64, 0, 170);
      yg.addColorStop(0, 'rgba(18,18,22,.34)'); yg.addColorStop(1, 'rgba(18,18,22,0)');
      d.fillStyle = yg; d.fillRect(0, 64, 512, 106); } // yoke shade under collar
    d.fillStyle = 'rgba(15,14,12,.30)'; d.beginPath(); d.roundRect(186, 218, 160, 128, 16); d.fill(); // plate shadow (offset)
    d.fillStyle = ['#ffd31a', '#f2f2f0', '#ffd31a', '#15171c'][team % 4]; d.strokeStyle = '#111'; d.lineWidth = 6;
    d.beginPath(); d.roundRect(176, 205, 160, 128, 16); d.fill(); d.stroke();
    d.fillStyle = team % 4 === 3 ? '#ffd31a' : '#111'; d.font = '900 104px "Barlow Condensed", sans-serif'; d.fillText(String(num), 256, 308);
    d.strokeStyle = 'rgba(18,18,22,.7)'; d.lineWidth = 3; d.setLineDash([8, 6]);
    d.beginPath(); d.roundRect(164, 193, 184, 152, 20); d.stroke(); d.setLineDash([]);
    // Stage 8: diagonal panel seams + centre-back sweat shading + patch stitch borders
    d.strokeStyle = 'rgba(18,18,22,.5)'; d.lineWidth = 3; d.setLineDash([9, 6]);
    d.beginPath(); d.moveTo(30, 360); d.lineTo(210, 130); d.stroke();
    d.beginPath(); d.moveTo(482, 360); d.lineTo(302, 130); d.stroke(); d.setLineDash([]);
    { const sg = d.createRadialGradient(256, 300, 30, 256, 300, 230);
      sg.addColorStop(0, 'rgba(30,26,20,.20)'); sg.addColorStop(1, 'rgba(30,26,20,0)');
      d.fillStyle = sg; d.fillRect(0, 60, 512, 452); }
    for (const px of [18, 404]) { d.strokeStyle = 'rgba(255,255,255,.55)'; d.lineWidth = 2; d.setLineDash([6, 5]);
      d.beginPath(); d.roundRect(px + 4, 88, 82, 36, 6); d.stroke(); } d.setLineDash([]);
    d.globalAlpha = .16; d.fillStyle = '#33291c';
    for (let i = 0; i < 700; i++) d.fillRect(Math.random() * 512, 400 + Math.random() * 112, 4, 2); // track grime at hem
    d.globalAlpha = 1;
    // Stage 9 driver material: lower-back vent mesh panel + hem dirt gradient
    d.fillStyle = 'rgba(18,18,22,.78)'; d.beginPath(); d.roundRect(176, 372, 160, 52, 10); d.fill();
    d.fillStyle = 'rgba(255,255,255,.28)';
    for (let yy = 380; yy < 420; yy += 7) for (let xx = 186; xx < 330; xx += 7) d.fillRect(xx, yy, 3, 3);
    { const hg = d.createLinearGradient(0, 400, 0, 512);
      hg.addColorStop(0, 'rgba(24,20,16,0)'); hg.addColorStop(1, 'rgba(24,20,16,.38)');
      d.fillStyle = hg; d.fillRect(0, 400, 512, 112); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  materials(team) {
    const T = this.tex, cache = {};
    return m => cache[m.name] ??= (() => {
      let q = m; const n = m.name;
      if (['paint', 'helmet', 'visor', 'seat', 'frame'].includes(n)) { q = new THREE.MeshPhysicalMaterial({ name: n, color: m.color, roughness: m.roughness, metalness: m.metalness, vertexColors: true, clearcoat: n === 'seat' ? .4 : 1, clearcoatRoughness: .06 }); } else q = m.clone();
      if (n === 'paint') { q.map = T['livery' + team]; q.color.set(0xffffff); } if (n === 'helmet') { q.map = T['helmet' + team]; q.color.set(0xffffff); }
      if (n === 'suit' || n === 'glove') { q.map = T[n + team]; q.color.set(0xffffff); this.cloth(q, n === 'suit' ? 26 : 60, team); }
      if (n === 'frame') q.color.set(FRAME[team]); if (n === 'visor') q.envMapIntensity = 2.1; if (n === 'helmet') { q.envMapIntensity = 1.95; q.clearcoatRoughness = .018; } // Stage 5 helmet clearcoat pop
      if (n === 'steel') { q.roughness = .60; q.envMapIntensity = .5; } if (n === 'alu') { q.roughness = .64; q.envMapIntensity = .45; } // Stage 7 heat-stained exhaust, no chrome bar if (n === 'darkmetal') q.roughness = .58; // Stage 5: no chrome-bar exhaust
      if (n === 'rubber') { q.roughness = .82; } if (n === 'screen') { q.roughness = .3; q.envMapIntensity = .55; } // Stage 9 dash glass
      if (n === 'suit') { q.roughness = .96; q.envMapIntensity = .5; } if (n === 'glove') { q.roughness = .9; q.envMapIntensity = .55; } if (n === 'seat') { q.roughness = .64; q.clearcoat = .12; }
      if (n === 'boot') { q.color.set(0x4a4e55); q.roughness = .72; q.envMapIntensity = .45; } // Stage 9: GLB boot upper is .62 vertex colour on white base = white posts either side of dash; charcoal racing boot
      if (['paint', 'rubber', 'seat', 'radiator', 'steel', 'alu', 'darkmetal', 'plastic', 'grip', 'glove', 'frame', 'tank', 'mag', 'helmet', 'boot'].includes(n)) this.detail(q, n);
      q.side = n === 'seat' || n === 'screen' ? THREE.DoubleSide : THREE.FrontSide;
      const prev = q.onBeforeCompile; q.onBeforeCompile = (sh, r) => { prev && prev.call(q, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, 0.);'); }; // alpha 0 marks karts for the motion-blur pass
      q.customProgramCacheKey = () => 'kart' + n; return q;
    })();
  }
  // Stage 3 material wear: scuffs, heat tint, radiator mesh, tyre lettering,
  // seat weave, and the nassau-panel rear-face un-mirror (driver saw the
  // livery text reversed through the back of the panel).
  detail(q, n) {
    const prev = q.onBeforeCompile;
    let body = {
      paint: `vec2 puv = vMapUv;
        float rear = (1. - step(-.35, vON.x)) * step(.42, vO.x) * (1. - step(.88, vO.x)) * step(.16, vO.y) * (1. - step(.60, vO.y)) * (1. - step(.18, abs(vO.z)));
        if (rear > .5 && puv.x < .395) puv.x = .3906 - puv.x; // un-mirror nassau rear face
        float noseUV = step(.39, puv.x) * step(.575, puv.y) * (1. - step(.81, puv.y)) * step(.52, vO.x) * (1. - step(.26, vO.y));
        if (noseUV > .5) puv.x = .418 + (puv.x - .39) * .012; // Stage 9: nose-cone loft (body/paint) sampled from a clean livery strip left of TORQLUBE, keeping the team-colour/chevron/black bands by v; lettering removed at source, not darkened
        diffuseColor *= texture2D(map, puv);
        { float sc = smoothstep(.68, .95, nz3(vO * 18.)) * (1. - smoothstep(.08, .26, vO.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .095, .09), sc * .52); // rubber scuffs low on bodywork
          float chip = smoothstep(.94, .995, nz3(vO * 70. + 7.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.38, .37, .35), chip * .28);
          diffuseColor.rgb *= .96 + .07 * nz3(vO * 9.);
          diffuseColor.rgb *= 1. - .18 * noseUV * smoothstep(.16, .05, vO.y); }`, // Stage 9 nose lower edge road shade
      rubber: `{ float r = length(vO.xy); float ang = atan(vO.y, vO.x);
          float band = smoothstep(.078, .086, r) * (1. - smoothstep(.104, .112, r)) * step(.028, abs(vO.z));
          float dash = step(.45, fract(ang * 7.639 + .5)) * step(fract(ang * 7.639 + .5), .92);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .33, .30), band * dash * .72); // Stage 5 sidewall lettering reads
          float ring = smoothstep(.004, .001, abs(r - .117)) * step(.03, abs(vO.z));
          diffuseColor.rgb += ring * .10;
          float tread = smoothstep(.118, .135, r);
          diffuseColor.rgb *= 1. + tread * (.35 * nz3(vO * 60.) - .12); // picked-up rubber / dust
          float dot_ = smoothstep(.012, .006, length(vO.xy - vec2(.095, 0.))) * step(.03, abs(vO.z));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45, .30, .03), dot_); }`,
      seat: `{ float wv = .5 + .5 * sin(vO.x * 620.) * sin(vO.z * 620. + vO.y * 300.);
          diffuseColor.rgb *= .94 + .10 * wv; // fibreglass weave
          float sc = smoothstep(.62, .95, nz3(vO * 26. + 3.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .16, .16), sc * .20); // scuffed gelcoat
          diffuseColor.rgb *= .94 + .10 * nz3(vO * 7.);
          float rib = smoothstep(.35, .9, .5 + .5 * sin(vO.y * 95.)) * smoothstep(.30, .45, vO.y); // Stage 5 seat-back ribs
          diffuseColor.rgb *= 1. - .30 * rib;
          diffuseColor.rgb *= 1. - .35 * smoothstep(.20, .30, abs(vO.z));
          float bolster = smoothstep(.14, .22, abs(vO.z)) * smoothstep(.18, .38, vO.y); // Stage 6 bolster shading
          diffuseColor.rgb *= 1. + .28 * bolster; diffuseColor.rgb *= .92 + .16 * smoothstep(.45, .62, vO.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .32, .35), .45); // Stage 7 toward reference light-grey seat
          diffuseColor.rgb *= .88 + .24 * smoothstep(-.55, -.35, vO.x);
          float stitch = smoothstep(.004, .0015, abs(fract(vO.y * 14.) - .5) / 14.) * smoothstep(.16, .24, vO.y); diffuseColor.rgb *= 1. - .28 * stitch; }`, // Stage 9 seat insert stitch rows
      radiator: `{ vec2 cell = vec2(vO.z, vO.y) * vec2(150., 95.);
          vec2 f = abs(fract(cell) - .5);
          float mesh = smoothstep(.30, .48, max(f.x, f.y));
          diffuseColor.rgb *= .45 + .85 * mesh; // core mesh cells
          diffuseColor.rgb *= .85 + .3 * nz3(vO * 40.); }`,
      steel: `{ float exh = step(.22, vO.z) * step(.14, vO.y) * (1. - step(-.18, vO.x));
          float band = .5 + .5 * sin(vO.x * 46. + vO.z * 8.);
          vec3 heat = mix(vec3(.23, .16, .11), vec3(.11, .12, .20), smoothstep(.25, .85, band)); // Stage 7 dark heat stain along pipe
          float weld = smoothstep(.012, .003, abs(fract(vO.x * 7.) - .5) * .14);
          diffuseColor.rgb = mix(diffuseColor.rgb, heat, exh * .97); diffuseColor.rgb *= 1. - .35 * weld * exh; // weld rings
          diffuseColor.rgb *= 1. - .30 * exh * smoothstep(.1, -.5, vO.x); // soot toward silencer
          float postS = smoothstep(.05, .18, vO.x) * (1. - smoothstep(.38, .50, vO.x)) * smoothstep(.18, .30, vO.y) * (1. - smoothstep(.14, .22, abs(vO.z)));
          diffuseColor.rgb *= 1. - .74 * postS; // Stage 8 steel dash posts dark
          diffuseColor.rgb *= .88 + .22 * nz3(vO * 55.); }`,
      alu: `{ float sil = (1. - step(-.58, vO.x)) * step(.19, vO.y);
          float band2 = .5 + .5 * sin(vO.z * 38. + 1.2);
          vec3 heat2 = mix(vec3(.20, .15, .11), vec3(.10, .11, .17), smoothstep(.2, .9, band2));
          diffuseColor.rgb = mix(diffuseColor.rgb, heat2, sil * .94); // Stage 7 silencer: dark heat-stained can, not chrome
          float seam2 = smoothstep(.010, .003, abs(abs(vO.z) - .30)) * sil; diffuseColor.rgb *= 1. - .4 * seam2; // can end seams
          float postA = smoothstep(.05, .18, vO.x) * (1. - smoothstep(.38, .50, vO.x)) * smoothstep(.18, .30, vO.y) * (1. - smoothstep(.14, .22, abs(vO.z)));
          diffuseColor.rgb *= 1. - .74 * postA; // Stage 8 alu dash posts dark
          diffuseColor.rgb *= .88 + .22 * nz3(vO * 48.); }`,
      darkmetal: `diffuseColor.rgb *= .8 + .45 * nz3(vO * 60.);`,
      plastic: `{ float sc = smoothstep(.6, .95, nz3(vO * 42. + 11.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .16, .16), sc * .5);
          diffuseColor.rgb *= .9 + .18 * nz3(vO * 12.);
          float post = smoothstep(.05, .18, vO.x) * (1. - smoothstep(.38, .50, vO.x)) * smoothstep(.18, .30, vO.y) * (1. - smoothstep(.14, .22, abs(vO.z)));
          diffuseColor.rgb *= 1. - .72 * post; }`, // Stage 7 dash/column posts dark, no white columns
      grip: `diffuseColor.rgb *= .72 + .55 * nz3(vO * 160.); diffuseColor.rgb *= .9 + .18 * sin(vO.x * 420.) * sin(vO.y * 420.);`, // Stage 8 rim leather grain + stitching
      glove: `if (abs(vO.x) > .105 && abs(vO.x) < .205 && abs(vO.y) < .078 && vO.z < .016) discard; // sphere fingers replaced by overlay tubes
        diffuseColor.rgb *= .78 + .4 * nz3(vO * 150.); // Stage 9 leather grain contrast
        float gseam = smoothstep(.004, .0015, abs(abs(vO.x) - .225)) * (1. - smoothstep(.05, .09, abs(vO.y)));
        diffuseColor.rgb *= 1. - .4 * gseam; // cuff seam
        float crease2 = (.5 + .5 * sin(vO.y * 190. + sin(vO.x * 60.) * 2.)) * smoothstep(.16, .24, abs(vO.x));
        diffuseColor.rgb *= 1. - .14 * crease2;`, // knuckle creases
      frame: `{ float chip = smoothstep(.78, .95, nz3(vO * 80. + 5.));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .35, .36), chip * .55); // stone chips to bare tube
          diffuseColor.rgb *= .92 + .14 * nz3(vO * 10.); }`,
      tank: `{ diffuseColor.rgb *= .30 + .12 * nz3(vO * 22.); // Stage 9 darker moulded tank // Stage 7 dark moulded tank, no white column // Stage 5: tank reads as dark moulded plastic, not white column
          diffuseColor.rgb *= 1. - .45 * smoothstep(.30, .12, vO.y);
          float cap = smoothstep(.055, .035, length(vO.xz - vec2(.02, 0.))) * smoothstep(.34, .42, vO.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .05, .055), cap * .85); }`,
      mag: `{ float ma = atan(vO.y, vO.x); float spoke = .5 + .5 * sin(ma * 5.); // Stage 5 hub/spoke shading
          diffuseColor.rgb *= (.62 + .5 * spoke) * (.84 + .3 * nz3(vO * 50.)); }`,
      boot: `{ float toe = smoothstep(.50, .58, vO.x); diffuseColor.rgb *= 1. - .35 * toe; // Stage 9 toe cap shade
          float sole = 1. - smoothstep(.07, .11, vO.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.015, .015, .017), sole * .9);
          float strap = smoothstep(.008, .003, abs(vO.x - .475)) * smoothstep(.13, .18, vO.y); diffuseColor.rgb *= 1. - .45 * strap; // ankle strap line
          float scuff = smoothstep(.72, .96, nz3(vO * 64. + 9.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .15, .14), scuff * .35);
          diffuseColor.rgb *= .88 + .2 * nz3(vO * 46.); }`,
      helmet: `{ float vent = smoothstep(.20, .24, vO.y) * (1. - smoothstep(.07, .11, abs(vO.z))) * step(.45, fract(vO.x * 22.)); // crown vents
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .03, .035), vent * .92); // Stage 6 vents read
          float pivot = smoothstep(.030, .018, length(vO.xy - vec2(.015, .115))) * smoothstep(.085, .105, abs(vO.z)); // visor pivot discs
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08, .08, .09), pivot * .9);
          float trim = (1. - smoothstep(.015, .045, vO.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .05, .055), trim * .85); // bottom trim band
          float spoiler = smoothstep(-.10, -.13, vO.x) * smoothstep(.13, .17, vO.y); diffuseColor.rgb *= 1. - .45 * spoiler; // rear lip shade
          float strap = smoothstep(.012, .004, abs(vO.y - .055)) * smoothstep(.06, .10, abs(vO.z)); // visor strap / hardware line
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .06, .07), strap * .75);
          float rvent = smoothstep(-.085, -.105, vO.x) * smoothstep(.10, .13, vO.y) * (1. - smoothstep(.17, .20, vO.y)) * step(.58, fract(vO.z * 34. + .5)); // Stage 7 rear vent slots (chase view)
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .05, .055), rvent * .72);
          float seal = smoothstep(.006, .002, abs(vO.y - .038)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.04, .04, .045), seal * .9); // rubber bottom seal line
          float anchor = smoothstep(.020, .010, length(vec2(vO.x + .045, vO.y - .045))) * smoothstep(.075, .095, abs(vO.z));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .36, .38), anchor * .9); // HANS anchor posts
          float decalEdge = smoothstep(.004, .001, abs(abs(vO.z) - .058)) * smoothstep(.16, .20, vO.y);
          diffuseColor.rgb *= 1. - .35 * decalEdge; // crown stripe decal edge seated on shell
          float shellSeam = smoothstep(.0035, .0012, abs(vO.y - .155)) * (1. - smoothstep(.02, .05, vO.x));
          diffuseColor.rgb *= 1. - .38 * shellSeam; // Stage 8 shell panel seam
          float chinVent = smoothstep(.085, .105, vO.x) * smoothstep(.035, .055, vO.y) * (1. - smoothstep(.085, .105, vO.y)) * step(.45, fract(vO.z * 46. + .5));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .03, .035), chinVent * .9); // chin-bar vent slots
          float tearOff = smoothstep(.012, .005, length(vec2(vO.x - .075, vO.y - .125))) * smoothstep(.07, .09, abs(vO.z));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .56, .58), tearOff * .95); // visor tear-off posts
          float pin = smoothstep(.0028, .001, abs(abs(vO.z) - .082)) * smoothstep(.10, .16, vO.y);
          diffuseColor.rgb *= 1. - .30 * pin; // decal pinstripe edge
          diffuseColor.rgb *= .96 + .07 * nz3(vO * 40.); }`,
    }[n];
    if (['plastic', 'alu', 'steel', 'darkmetal', 'mag', 'grip', 'tank', 'radiator', 'frame'].includes(n))
      body += `{ float postG = smoothstep(.02, .16, vO.x) * (1. - smoothstep(.40, .52, vO.x)) * smoothstep(.16, .28, vO.y) * (1. - smoothstep(.13, .21, abs(vO.z)));
        diffuseColor.rgb *= 1. - .78 * postG; }`; // Stage 8 dash/column posts dark in every material
    q.onBeforeCompile = (sh, r) => {
      prev && prev.call(q, sh, r);
      if (n !== 'glove') { // cloth() already declared vO/vON for glove
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON;\nfloat nz3(vec3 p){ return .5 + .5 * sin(p.x * 1.71 + sin(p.y * 2.33) * 1.7 + sin(p.z * 1.37) * 2.1) * sin(p.y * 1.13 + sin(p.z * 1.91) * 1.4); }');
      } else {
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nfloat nz3(vec3 p){ return .5 + .5 * sin(p.x * 1.71 + sin(p.y * 2.33) * 1.7 + sin(p.z * 1.37) * 2.1) * sin(p.y * 1.13 + sin(p.z * 1.91) * 1.4); }');
      }
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', (n === 'paint' ? '' : '#include <map_fragment>\n') + body);
    };
  }
  cloth(q, k, team = 0) {
    q.onBeforeCompile = sh => { sh.uniforms.uWv = { value: this.weave }; sh.uniforms.uBack = { value: this.backPanel(team) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON; uniform sampler2D uWv; uniform sampler2D uBack;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float back = (1. - smoothstep(-.75, -.45, vON.x)) * (1. - smoothstep(-.34, -.24, vO.x)) * (1. - smoothstep(.15, .20, abs(vO.z))) * smoothstep(.34, .42, vO.y) * (1. - smoothstep(.70, .78, vO.y));
            if (back > .001) { vec2 buv = vec2(clamp(vO.z / .34 + .5, .02, .98), clamp((vO.y - .36) / .40, .02, .98));
              diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uBack, buv).rgb, back); } }`)
        .replace('#include <normal_fragment_maps>', `{ vec3 w = abs(vON); vec2 u = w.y > w.x && w.y > w.z ? vO.xz : w.x > w.z ? vO.zy : vO.xy; vec2 t = texture2D(uWv, u * ${k}.).xy * 2. - 1.;
          vec3 cr = vec3(sin(vO.y * 95. + sin(vO.x * 41.) * 2.4 + vO.z * 30.), 0., sin(vO.x * 80. + sin(vO.y * 52.) * 2.2)) * .14; normal = normalize(normal + vec3(t * .80, 0.) + cr * 1.7); }`) // Stage 6 fabric weave/crinkle reads in sun
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float seam = smoothstep(.006, .002, abs(abs(vO.z) - .165)) * smoothstep(.42, .55, vO.y) * (1. - smoothstep(-.18, -.10, vO.x));
            diffuseColor.rgb *= 1. - .38 * seam;
            float leg = smoothstep(-.02, .14, vO.x) * (1. - smoothstep(.40, .54, vO.y)); // Stage 5 legs: shaded suit, not white posts
            diffuseColor.rgb *= 1. - .84 * leg; // Stage 9 thighs/shins dark suit cloth, no pale columns
            float knee = smoothstep(.018, .004, abs(vO.x - .34)) * (1. - smoothstep(.30, .42, vO.y));
            diffuseColor.rgb *= 1. - .45 * knee * leg;
            float shin = smoothstep(.012, .003, abs(abs(vO.z) - .13)) * smoothstep(.30, .48, vO.x) * (1. - smoothstep(.26, .38, vO.y));
            diffuseColor.rgb *= 1. - .35 * shin;
            float elbow = smoothstep(.16, .05, abs(vO.x + .13)) * smoothstep(.34, .44, vO.y) * (1. - smoothstep(.52, .62, vO.y)) * smoothstep(.22, .32, abs(vO.z));
            diffuseColor.rgb *= 1. - .52 * elbow; // Stage 7 elbow crease reads in chase
            float armStripe = smoothstep(.012, .004, abs(vO.y - .47)) * smoothstep(.24, .34, abs(vO.z)) * (1. - smoothstep(-.02, .10, vO.x));
            diffuseColor.rgb *= 1. - .30 * armStripe;
            float crease = (.5 + .5 * sin(vO.y * 68. + sin(vO.z * 22.) * 1.8)) * (1. - smoothstep(-.30, -.18, vO.x)) * smoothstep(.36, .48, vO.y) * (1. - smoothstep(.66, .76, vO.y));
            diffuseColor.rgb *= 1. - .16 * crease; // Stage 8 horizontal back creases break the decal flatness
            float underArm = smoothstep(.20, .34, abs(vO.z)) * (1. - smoothstep(.44, .56, vO.y)) * smoothstep(.30, .40, vO.y);
            diffuseColor.rgb *= 1. - .34 * underArm; // sleeve underside in shade, elbows separate from torso
            float collar = smoothstep(.66, .72, vO.y) * (1. - smoothstep(.76, .82, vO.y));
            diffuseColor.rgb *= 1. - .30 * collar * (.5 + .5 * sin(vO.z * 260.)); // ribbed collar
            float weave = .5 + .5 * sin(vO.x * 700.) * sin(vO.y * 700. + vO.z * 400.); diffuseColor.rgb *= .93 + .11 * weave; // Stage 6 micro-weave
            float sleeve = smoothstep(.010, .004, abs(abs(vO.z) - .27)) * smoothstep(.40, .52, vO.y); diffuseColor.rgb *= 1. - .40 * sleeve; // sleeve seam
            float thigh = smoothstep(.010, .004, abs(vO.y - .33)) * smoothstep(.05, .25, vO.x); diffuseColor.rgb *= 1. - .35 * thigh; }`); };
  }
  make(team) {
    const g = new THREE.Group(), N = this.n, mt = this.materials(team), I = this.info, parts = {};
    const clone = name => { const o = N[name].clone(true); o.traverse(q => { if (q.isMesh) { q.material = mt(q.material); q.castShadow = q.receiveShadow = true; q.layers.enable(L_DYN); } }); g.add(o); parts[name] = o; return o; };
    ['body', 'driver', 'helmet', 'steer', 'wFL', 'wFR', 'wRL', 'wRR'].forEach(clone);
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
      return { s, sh, a, b, wl: new THREE.Vector3(I.WR[0] * s, I.WR[1], I.WR[2]), ua: el.clone().sub(sh), fa: wr.clone().sub(el), pole: el.clone().sub(sh.clone().add(wr).multiplyScalar(.5)).normalize(), w0: wr.clone() };
    });

    // ---- Stage 3 overlay: real glove fingers, metal wheel hub, collar, seat decal.
    // Merged to 3 meshes per kart. Wheel-local frame: x lateral, y up the wheel,
    // z toward the driver (rim radius .158, screen z .016, boss face z -.018).
    const merge = list => {
      let pos = [], nor = [];
      for (const [geo, m] of list) {
        const g = geo.index ? geo.toNonIndexed() : geo;
        g.applyMatrix4(m);
        pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
      return g;
    };
    const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    const tube = (pts, r) => new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 14, r, 9, false);
    const dark = [], accent = [], glove = [], pad = [], light = [];
    for (const s of [1, -1]) {
      // Stage 4 gloves: segmented fingers with knuckle joints + fingertip pads,
      // flattened palm back, logo patch and team cuff — no more black mitts.
      [-.049, -.0165, .0165, .048].forEach((fy, i) => { // Stage 6 gloves: thicker fingers, seated on rim, less claw
        const r = i === 0 || i === 3 ? .0122 : .0132;
        glove.push([tube([[s * .210, fy * 1.16, .036], [s * .193, fy * 1.05, .010], [s * .174, fy, -.018], [s * .156, fy * .98, -.022], [s * .146, fy * .95, -.004]], r), M4(0, 0, 0)]);
        glove.push([new THREE.SphereGeometry(r * 1.18, 12, 9), M4(s * .193, fy * 1.05, .011, 0, 0, 0, 1, 1, 1.25)]); // main knuckle
        glove.push([new THREE.SphereGeometry(r * 1.05, 10, 8), M4(s * .172, fy, -.016, 0, 0, 0, 1, 1, 1.2)]); // second joint
        pad.push([new THREE.SphereGeometry(r * .95, 10, 8), M4(s * .145, fy * .95, -.002, 0, 0, 0, 1, 1, 1.3)]); // fingertip pad
        accent.push([new THREE.TorusGeometry(r * 1.04, .0022, 6, 14), M4(s * .193, fy * 1.05, .011, 0, s * 1.1, 0)]); // stitch ring
        accent.push([new THREE.TorusGeometry(r * 1.02, .0018, 6, 14), M4(s * .172, fy, -.016, 0, s * 1.2, 0)]);
      });
      // thumb hooked over the spoke, thicker than fingers
      glove.push([tube([[s * .214, -.006, .040], [s * .194, .028, .028], [s * .174, .048, .006], [s * .162, .054, -.010]], .0148), M4(0, 0, 0)]); // Stage 6 thumb
      pad.push([new THREE.SphereGeometry(.0105, 10, 8), M4(s * .155, .052, -.013, 0, 0, 0, 1, 1, 1.3)]);
      // palm back (flattened, angled) + knuckle protector plate + logo patch
      glove.push([new THREE.SphereGeometry(1, 18, 14), M4(s * .216, -.002, .030, 0, s * .30, s * .16, .036, .056, .022)]); // Stage 6 palm back
      [-.049, -.0165, .0165, .048].forEach(fy => accent.push([new THREE.BoxGeometry(.034, .027, .012), M4(s * .222, fy, .043, 0, s * .30, s * .16)])); // Stage 7 team-colour knuckle plates read against rim
      light.push([new THREE.BoxGeometry(.026, .044, .005), M4(s * .231, -.002, .049, 0, s * .30, s * .16)]); // Stage 7 glove logo patch
      accent.push([new THREE.BoxGeometry(.012, .078, .006), M4(s * .207, -.002, .050, 0, s * .30, s * .16)]);
      // wrist cuff with team band, bridging glove to suit sleeve
      glove.push([new THREE.CylinderGeometry(.034, .040, .055, 14), M4(s * .248, -.018, .052, .5, 0, s * 1.05)]);
      accent.push([new THREE.CylinderGeometry(.0415, .0415, .016, 14), M4(s * .258, -.026, .058, .5, 0, s * 1.05)]);
      for (let i = 0; i < 3; i++) pad.push([new THREE.TorusGeometry(.0385 - i * .0015, .0026, 6, 18), M4(s * (.240 + i * .009), -.014 - i * .004, .049 + i * .003, .5, 0, s * 1.05)]); // Stage 8 cuff elastic ribbing
      light.push([new THREE.BoxGeometry(.016, .020, .006), M4(s * .252, .006, .066, 0, s * .30, s * .16)]); // wrist strap buckle
      [-.049, -.0165, .0165, .048].forEach(fy => pad.push([new THREE.BoxGeometry(.030, .022, .008), M4(s * .205, fy, .018, 0, s * .30, s * .16)])); // palm grip pads under fingers
      [-.049, -.0165, .0165, .048].forEach(fy => light.push([new THREE.BoxGeometry(.020, .016, .004), M4(s * .224, fy, .050, 0, s * .30, s * .16)])); // knuckle plate top faces catch light
    }
    // Stage 4 hub: wide dark disc + 3 spokes bury the white radial boss entirely
    dark.push([new THREE.CylinderGeometry(.066, .066, .012, 32), M4(0, 0, .015, Math.PI / 2)]);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .52;
      dark.push([new THREE.BoxGeometry(.118, .027, .010), M4(0, 0, .020, 0, 0, a)]); }
    accent.push([new THREE.TorusGeometry(.044, .0034, 8, 32), M4(0, 0, .022)]);
    accent.push([new THREE.CylinderGeometry(.019, .019, .012, 20), M4(0, 0, .023, Math.PI / 2)]);
    dark.push([new THREE.CylinderGeometry(.009, .009, .014, 12), M4(0, 0, .025, Math.PI / 2)]);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3;
      light.push([new THREE.CylinderGeometry(.0042, .0042, .006, 6), M4(.032 * Math.cos(a), .032 * Math.sin(a), .023, Math.PI / 2)]); }
    dark.push([new THREE.BoxGeometry(.052, .062, .014), M4(0, .036, .000)]); // dash bracket
    dark.push([new THREE.BoxGeometry(.168, .096, .010), M4(0, .072, -.004)]); // Stage 5 dash housing behind screen
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) light.push([new THREE.CylinderGeometry(.0035, .0035, .004, 8), M4(sx * .076, .072 + sy * .040, .002, Math.PI / 2)]); // Stage 8 dash bezel screws
    for (const s of [1, -1]) dark.push([tube([[s * .040, -.018, .006], [s * .062, .028, .000], [s * .068, .070, -.004]], .0062), M4(0, 0, 0)]); // Stage 5 dash mount struts
    dark.push([tube([[.068, .070, -.010], [.095, .010, -.030], [.070, -.080, -.050], [.012, -.135, -.052]], .0042), M4(0, 0, 0)]); // Stage 5 dash cable from housing
    dark.push([tube([[.050, .048, -.006], [.082, .008, -.022], [.064, -.075, -.048], [.012, -.135, -.052]], .0042), M4(0, 0, 0)]); // dash cable
    const ovMat = (color, rough, metal, kind = '') => { // Stage 6 material grain; Stage 9 kind variants seat/suit/glove
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      const extra = {
        seat: 'diffuseColor.rgb *= .90 + .16 * sin(vP.x * 640.) * sin(vP.z * 640. + vP.y * 320.); diffuseColor.rgb *= 1. - .30 * smoothstep(.004, .0015, abs(fract(vP.y * 13.) - .5) / 13.);', // fibreglass weave + insert stitch rows
        suit: 'diffuseColor.rgb *= .88 + .18 * sin(vP.x * 720.) * sin(vP.y * 720. + vP.z * 420.); diffuseColor.rgb *= 1. - .34 * smoothstep(.006, .002, abs(abs(vP.z) - .205)) * smoothstep(-.02, .2, vP.x);', // cloth weave + outer thigh seam
        glove: 'diffuseColor.rgb *= .86 + .24 * nzp(vP * 420.); diffuseColor.rgb *= 1. - .16 * (.5 + .5 * sin(vP.y * 260. + sin(vP.x * 90.) * 2.));', // leather creases
      }[kind] || '';
      m.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; float nzp(vec3 p){ return .5 + .5 * sin(p.x * 1.71 + sin(p.y * 2.33) * 1.7 + sin(p.z * 1.37) * 2.1) * sin(p.y * 1.13 + sin(p.z * 1.91) * 1.4); }')
          .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .93 + .13 * nzp(vP * 260.); diffuseColor.rgb *= .985 + .028 * sin(vP.x * 900.) * sin(vP.y * 900.); ' + extra)
          .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, 0.);'); };
      m.customProgramCacheKey = () => 'ov9' + color + kind; return m;
    };
    const ov = new THREE.Group(); ov.matrixAutoUpdate = false;
    const GLOVE_COL = [0x454b57, 0x354357, 0x504636, 0x385248, 0x553845, 0x403452, 0x504a33, 0x464c55]; // Stage 9 darker glove leather, knuckle plates/pads carry the read
    const ovDark = new THREE.Mesh(merge(dark), ovMat(0x141519, .58, .3)); // Stage 9 dash housing/hub matte moulded, not glossy
    const ovGlove = new THREE.Mesh(merge(glove), ovMat(GLOVE_COL[team], .88, 0, 'glove'));
    const ovPad = new THREE.Mesh(merge(pad), ovMat(0x22252c, .82, .05)); // Stage 7 fingertip pads separate from glove body
    const ovLight = new THREE.Mesh(merge(light), ovMat(0xd9d5c9, .55, .25));
    const ovAcc = new THREE.Mesh(merge(accent), ovMat(new THREE.Color(TEAM[team][3]).getHex(), .48, .1));
    for (const m of [ovDark, ovGlove, ovPad, ovLight, ovAcc]) { m.castShadow = m.receiveShadow = true; m.layers.enable(L_DYN); ov.add(m); }
    g.add(ov);
    // Stage 4 kart mechanics (kart space: x fwd, y up, z lateral): rear axle,
    // sprocket + chain run, brake disc + caliper, seat stays, frame rails,
    // tie-rods, pedals and boots — merged to 3 meshes.
    {
      const mDark = [], mSteel = [], mAcc = [], mChain = []; // Stage 7 oily chain material
      const cylZ = (r, len, x, y, z, seg = 18) => [new THREE.CylinderGeometry(r, r, len, seg), M4(x, y, z, Math.PI / 2)];
      mSteel.push(cylZ(.021, 1.06, -.50, .141, 0));                       // solid rear axle
      mDark.push(cylZ(.130, .010, -.50, .141, .362, 36)); // Stage 7 sprocket outboard, legible from chase
      mSteel.push(cylZ(.040, .022, -.50, .141, .362));                   // sprocket carrier
      for (let i = 0; i < 6; i++) { const a = i * 1.047;
        mSteel.push(cylZ(.009, .014, -.50 + .074 * Math.cos(a), .141 + .074 * Math.sin(a), .366, 8)); }
      for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; // sprocket teeth
        mChain.push([new THREE.BoxGeometry(.016, .020, .009), M4(-.50 + .136 * Math.cos(a), .141 + .136 * Math.sin(a), .362, 0, 0, a)]); }
      mChain.push([new THREE.TorusGeometry(.132, .0135, 8, 44), M4(-.425, .168, .362, 0, 0, .12, 1.55, 1, 1)]); // Stage 7 chain loop, thicker + oily
      mChain.push([tube([[-.30, .275, .362], [-.40, .295, .362], [-.50, .273, .362]], .011), M4(0, 0, 0)]); // top chain run to engine sprocket
      mDark.push(cylZ(.034, .016, -.295, .262, .362)); // engine drive sprocket
      mSteel.push(cylZ(.102, .008, -.50, .141, -.305, 32)); // Stage 5 brake disc              // brake disc
      mDark.push(cylZ(.034, .018, -.50, .141, -.305));
      mDark.push([new THREE.BoxGeometry(.055, .075, .045), M4(-.545, .215, -.305, 0, 0, .5)]); // Stage 7 caliper dark metal, not toy red
      mAcc.push([new THREE.BoxGeometry(.058, .016, .047), M4(-.545, .243, -.305, 0, 0, .5)]); // caliper accent band
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; // drilled brake disc holes
        mDark.push(cylZ(.008, .010, -.50 + .072 * Math.cos(a), .141 + .072 * Math.sin(a), -.306, 8)); }
      for (const s of [1, -1]) {
        mSteel.push([tube([[-.44, .30, s * .20], [-.50, .16, s * .34]], .011), M4(0, 0, 0)]);   // seat stays
        mSteel.push([tube([[.42, .13, s * .24], [.05, .10, s * .30], [-.42, .12, s * .33]], .014), M4(0, 0, 0)]); // frame rails
        mSteel.push([tube([[.30, .20, s * .045], [.47, .155, s * .30], [.55, .145, s * .44]], .006), M4(0, 0, 0)]); // tie-rods
        mDark.push([new THREE.BoxGeometry(.018, .105, .062), M4(.485, .175, s * .125, 0, 0, -.42)]); // pedals
        mSteel.push([new THREE.BoxGeometry(.010, .088, .050), M4(.472, .178, s * .125, 0, 0, -.42)]); // Stage 5 pedal faces catch light
        mDark.push([new THREE.BoxGeometry(.235, .075, .088), M4(.355, .135, s * .128, 0, 0, .10)]);  // boots
        mDark.push([new THREE.SphereGeometry(1, 12, 9), M4(.462, .128, s * .128, 0, 0, 0, .055, .040, .044)]); // toe caps
        mAcc.push([new THREE.BoxGeometry(.240, .016, .092), M4(.355, .096, s * .128, 0, 0, .10)]);   // boot soles
        mAcc.push([new THREE.BoxGeometry(.060, .020, .092), M4(.300, .178, s * .128, 0, 0, .10)]);   // boot straps
      }
      // ---- Stage 6 sculpted seat: shell, side/hip bolsters, headrest wings,
      // top roll and accent piping (was a plain black slab from chase)
      const mSeat = [], mSuit = [], mSeat2 = []; // Stage 7 light-grey seat insert
      mSeat.push([new THREE.SphereGeometry(1, 20, 14), M4(-.525, .330, 0, 0, 0, .18, .038, .215, .218)]); // back shell (low: driver back stays visible)
      mSeat.push([new THREE.CylinderGeometry(.030, .030, .37, 14), M4(-.565, .530, 0, Math.PI / 2)]); // top roll
      for (const s of [1, -1]) {
        mSeat.push([new THREE.SphereGeometry(1, 16, 12), M4(-.465, .305, s * .208, 0, 0, .14, .095, .175, .056)]); // side bolster
        mSeat.push([new THREE.SphereGeometry(1, 16, 12), M4(-.385, .185, s * .205, 0, 0, -.08, .155, .105, .062)]); // hip bolster
        mSeat.push([new THREE.SphereGeometry(1, 14, 10), M4(-.545, .485, s * .155, 0, 0, .18, .042, .062, .078)]); // shoulder wing
        mAcc.push([tube([[-.555, .515, s * .175], [-.505, .400, s * .252], [-.455, .275, s * .250], [-.400, .170, s * .250]], .0075), M4(0, 0, 0)]); // piping
        mSeat.push([new THREE.SphereGeometry(1, 14, 10), M4(-.300, .115, s * .150, 0, 0, 0, .170, .055, .105)]); // base cushion sides
      }
      for (let i = 0; i < 4; i++) mSeat.push([new THREE.CylinderGeometry(.013, .013, .25 - i * .015, 10), M4(-.545 - i * .010, .225 + i * .075, 0, Math.PI / 2)]); // back ribs, tucked inside shell width
      mSeat2.push([new THREE.SphereGeometry(1, 18, 12), M4(-.552, .335, 0, 0, 0, .18, .030, .175, .145)]); // Stage 7 grey back insert (reference seat)
      mSeat2.push([new THREE.SphereGeometry(1, 14, 10), M4(-.568, .505, 0, 0, 0, .18, .034, .052, .120)]); // headrest pad
      for (const s of [1, -1]) mSeat2.push([new THREE.SphereGeometry(1, 14, 10), M4(-.472, .360, s * .205, 0, 0, .14, .070, .105, .040)]); // bolster top pads
      for (let i = 0; i < 3; i++) mDark.push([tube([[-.578, .240 + i * .095, -.115], [-.588, .240 + i * .095, 0], [-.578, .240 + i * .095, .115]], .0045), M4(0, 0, 0)]); // Stage 8 seat insert stitch seams
      for (const s of [1, -1]) { mSeat2.push([new THREE.SphereGeometry(1, 12, 9), M4(-.500, .300, s * .238, 0, 0, .14, .055, .085, .020)]); // bolster wear sheen
        mSteel.push(cylZ(.011, .014, -.470, .235, s * .245, 10)); // seat strut bolts
        for (let i = 0; i < 4; i++) mDark.push([new THREE.BoxGeometry(.008, .012, .046), M4(.466 - i * .004, .145 + i * .022, s * .125, 0, 0, -.42)]); // pedal grip ribs
        mSteel.push([new THREE.SphereGeometry(.013, 10, 8), M4(.55, .145, s * .44)]); // tie-rod ends
        mSteel.push([new THREE.SphereGeometry(.011, 10, 8), M4(.30, .20, s * .045)]); }
      mDark.push([new THREE.TorusGeometry(.040, .006, 8, 20), M4(.020, .392, 0, Math.PI / 2)]); // Stage 8 tank cap knurl ring
      // ---- Stage 6 cockpit completion: thighs/knees/shins in suit material,
      // moulded central tank + cap + fuel line (replaces white centre column)
      for (const s of [1, -1]) {
        mSuit.push([tube([[-.06, .285, s * .125], [.12, .305, s * .140], [.285, .295, s * .142]], .083), M4(0, 0, 0)]); // Stage 8 thigh covers pale suit leg
        mSuit.push([tube([[.285, .295, s * .142], [.340, .215, s * .135], [.365, .155, s * .128]], .054), M4(0, 0, 0)]); // shin
        mDark.push([new THREE.SphereGeometry(1, 14, 10), M4(.300, .300, s * .142, 0, 0, -.3, .055, .068, .068)]); // knee pad
        mAcc.push([tube([[-.04, .345, s * .165], [.14, .362, s * .178], [.27, .348, s * .180]], .011), M4(0, 0, 0)]); // thigh stripe
      }
      mDark.push([new THREE.SphereGeometry(1, 18, 14), M4(.055, .295, 0, 0, 0, -.12, .165, .115, .088)]); // fuel tank
      mSteel.push([new THREE.CylinderGeometry(.038, .042, .030, 16), M4(.020, .405, 0)]); // tank cap
      mDark.push([tube([[.0, .36, .03], [-.16, .30, .10], [-.30, .26, .20]], .009), M4(0, 0, 0)]); // fuel line
      mSteel.push([tube([[.16, .40, 0], [.28, .24, 0], [.34, .15, 0]], .013), M4(0, 0, 0)]); // steering shaft
      for (let i = 0; i < 5; i++) (i % 2 ? mSteel : mDark).push([new THREE.BoxGeometry(.16, .012, .13), M4(-.34, .24 + i * .032, .30)]); // Stage 7 fin edges catch light
      mAcc.push([new THREE.TorusGeometry(.026, .005, 6, 16), M4(-.40, .33, .24, .8, .4, 0)]); // exhaust spring
      const mech = new THREE.Group();
      for (const [list, col, rough, metal, kind] of [[mDark, 0x17181c, .62, .35], [mSteel, 0x565b62, .60, .68], [mAcc, new THREE.Color(TEAM[team][3]).getHex(), .5, .2], [mSeat, 0x23262c, .62, .08, 'seat'], [mSeat2, 0x424953, .70, .05, 'seat'], [mSuit, 0x2f343c, .96, 0, 'suit'], [mChain, 0x6e5c38, .48, .75]]) { // Stage 9 seat shell/insert darker, thighs dark suit cloth
        const m = new THREE.Mesh(merge(list), ovMat(col, rough, metal, kind));
        m.castShadow = m.receiveShadow = true; m.layers.enable(L_DYN); mech.add(m);
      }
      g.add(mech);
    }
    // seat-back decal: sponsor + number on the shell behind the driver
    {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const d = c.getContext('2d'); d.clearRect(0, 0, 512, 256);
      d.fillStyle = 'rgba(240,240,238,.92)'; d.textAlign = 'center';
      d.font = 'italic 900 64px "Barlow Condensed", sans-serif'; d.fillText('KERBSIDE', 256, 92);
      d.fillStyle = TEAM[team][3]; d.font = '900 104px "Barlow Condensed", sans-serif';
      d.fillText(String(TEAM[team][2]), 256, 208);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(.34, .17),
        new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }));
      decal.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, 0.);'); };
      decal.position.set(-.508, .415, 0); decal.rotation.set(0, -Math.PI / 2, 0);
      decal.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .20)); // lean with seat back
      decal.layers.enable(L_DYN); g.add(decal);
    }
    return new KartView(g, parts, arms, { sq0, hq0, hp0, screen, SW: C(I.SW), M: st.matrix.clone(), team, ov });
  }
}
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), E = new THREE.Euler();
export class KartView {
  constructor(g, p, arms, o) { Object.assign(this, o); this.g = g; this.p = p; this.arms = arms; this.sw = 0; this.roll = 0; this.pitch = 0; this.jig = 0; this.head = 0; this.R0 = {}; ['FL', 'FR', 'RL', 'RR'].forEach(k => this.R0[k] = p['w' + k].quaternion.clone()); g.rotation.order = 'YXZ';
    this.scr = o.screen; }
  sync(k, dt, t) {
    const g = this.g, x = k.x, y = k.y, cs = Math.cos(k.yaw), sn = Math.sin(k.yaw);
    // the model origin sits 5 cm ahead of the centre of gravity
    const ox = x + cs * .05, oy = y + sn * .05, hF = height(x + cs * .6, y + sn * .6), hB = height(x - cs * .45, y - sn * .45), hL = height(x - sn * .55, y + cs * .55), hR = height(x + sn * .55, y - cs * .55);
    const a = Math.min(1, dt * 10), b = k.bump * Math.min(1, k.speed / 12); this.jig += dt * (18 + k.speed * 2.2);
    this.roll += (-k.ay * .0016 - this.roll) * a; this.pitch += (k.ax * .0016 - this.pitch) * a;
    const lift = b * .010 * (Math.sin(this.jig * 2.1) + Math.sin(this.jig * 3.7)), vib = .0006 * Math.sin(t * k.rpm * .02);
    const Lb = k.surf[0] === 1 || k.surf[2] === 1 ? .022 : 0, Rb = k.surf[1] === 1 || k.surf[3] === 1 ? .022 : 0;
    g.position.set(ox, (hF + hB) / 2 + Math.max(0, lift) + vib + (Lb + Rb) / 2, -oy);
    g.rotation.set(-Math.atan2(hL - hR + Lb - Rb, 1.1) + this.roll + b * .012 * Math.sin(this.jig * 1.7), k.yaw, Math.atan2(hF - hB, 1.05) + this.pitch + b * .012 * Math.sin(this.jig * 1.3 + 1));
    const P = this.p, st = k.steer; for (const [n, i, f] of [['FL', 0, 1], ['FR', 1, 1], ['RL', 2, 0], ['RR', 3, 0]]) P['w' + n].quaternion.copy(Q1.setFromAxisAngle(Y, f ? st * 1.15 : 0)).multiply(Q2.setFromAxisAngle(Z, -k.wrot[i])).multiply(this.R0[n]);
    this.sw += (st * 2.05 - this.sw) * Math.min(1, dt * 25); P.steer.quaternion.copy(this.sq0).multiply(Q1.setFromAxisAngle(Z, -this.sw)); P.steer.updateMatrix(); if (this.ov) this.ov.matrix.copy(P.steer.matrix);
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

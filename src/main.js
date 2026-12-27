import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Track, Race, Driver, height } from './sim.js';
import { buildWorld, SUN } from './world.js';
import { KartFactory, TEAM } from './kartview.js';
import { Particles, Skids, Final } from './fx.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), D = JSON.parse($('data').textContent); $('data').remove();
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kerbside.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kerbside.' + k, JSON.stringify(v)); } catch { } } };
const fmt = s => !isFinite(s) ? '–' : `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const lerp = (a, b, k) => a + (b - a) * k, wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const opt = Object.assign({ cls: 'race', rivals: 5, level: 0, laps: 3, assist: 1, gfx: touch ? 0 : 2, team: 0, cam: 0 }, store.get('opt', {}));
const GFX = [{ shadow: 2048, sky: 2048, trees: 700, grass: 0, lod: 18, dpr: 1, ms: 2 }, { shadow: 4096, sky: 4096, trees: 1100, grass: 15000, lod: 30, dpr: 1, ms: 4 }, { shadow: 4096, sky: 4096, trees: 1500, grass: 32000, lod: 42, dpr: 1.5, ms: 4 }];
let Q = GFX[opt.gfx]; const step = (p, t) => { $('bar').style.clipPath = `inset(0 ${100 - p}% 0 0)`; $('lt').textContent = t; return new Promise(r => setTimeout(r, 20)); };

async function boot() {
  await step(8, 'Unpacking the kart');
  const un = async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
  const L = new GLTFLoader(), parse = async n => { const b = await un(D.glb[n]); D.glb[n] = null; return new Promise((r, j) => L.parse(b, '', r, j)); };
  const kg = await parse('kart'); await step(30, 'Building the circuit'); const wg = await parse('world'); await step(50, 'Mowing the verges');
  const lin = new Set(['road', 'asphalt', 'asphalt_n', 'noise']), tex = {};
  await Promise.all(Object.entries(D.img).map(async ([k, v]) => { const i = new Image(); i.src = 'data:' + v.replace(',', ';base64,'); await i.decode(); const t = tex[k] = new THREE.Texture(i); t.colorSpace = lin.has(k) ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; })); D.img = null;
  await step(68, 'Warming the tyres');
  const R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
  const track = new Track(D.track), W = buildWorld(R, tex, wg, track, { ...Q, grass: GFX[2].grass }), F = new KartFactory(kg, D.kart, tex), views = TEAM.map((_, i) => { const v = F.make(i); v.g.visible = false; W.scene.add(v.g); return v; });
  const smoke = new Particles(W.scene), skids = new Skids(W.scene), post = new Final(R), snd = new Sound(), cam = new THREE.PerspectiveCamera(60, 1, .06, 2600);
  let scale = 1; const resize = () => { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, Q.dpr) * scale; R.setPixelRatio(1); R.setSize(Math.max(320, Math.round(w * p)), Math.max(180, Math.round(h * p)), false); post.size(R.domElement.width, R.domElement.height, Q.ms); cam.aspect = w / h; smoke.m.uniforms.uH.value = R.domElement.height / 2; }; addEventListener('resize', resize); resize();
  R.setClearColor(0x000000, 1);

  // live display on the steering wheel
  const dc = document.createElement('canvas'); dc.width = 256; dc.height = 140; const dx = dc.getContext('2d'), dt_ = new THREE.CanvasTexture(dc); dt_.flipY = false; dt_.colorSpace = THREE.SRGBColorSpace; dt_.anisotropy = 8;
  const dash = k => { const g = dx, r = k.rpm / k.cls.redline; g.fillStyle = '#0a1418'; g.fillRect(0, 0, 256, 140); for (let i = 0; i < 12; i++) { g.fillStyle = r > .42 + i * .047 ? (i < 6 ? '#45e06a' : i < 10 ? '#ffd23a' : '#ff3524') : '#1d2b30'; g.fillRect(8 + i * 20.2, 6, 17, 13); } g.fillStyle = '#d8f3ff'; g.font = '700 66px "Barlow Condensed"'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(Math.round(k.speed * 3.6), 10, 82); g.font = '500 18px "Barlow Condensed"'; g.fillStyle = '#7fb4c6'; g.fillText('km/h', 12, 101); g.fillText('lap ' + Math.max(1, k.lap), 12, 128); g.textAlign = 'right'; g.fillStyle = '#d8f3ff'; g.font = '700 34px "Barlow Condensed"'; g.fillText(Math.round(k.rpm / 10) * 10, 246, 58); g.fillText(fmt(k.lapT), 246, 94); g.font = '500 20px "Barlow Condensed"'; g.fillStyle = '#7fb4c6'; g.fillText('best ' + fmt(k.best), 246, 126); dt_.needsUpdate = true; };

  // --- state
  let race, mode = 'menu', paused = false, time = 0, acc = 0, hudT = 0, camN = opt.cam, msgT = 0, tv = null, teams = [], shake = 0, look = 0, fpsN = 0, fpsT = 0; const prox = new Map(), pos = new THREE.Vector3(), tgt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cq = new THREE.Quaternion(), cp = new THREE.Vector3(), ct = new THREE.Vector3();
  const assign = race_ => { views.forEach(v => { v.g.visible = false; v.cockpit(false); if (v.scr.material.userData.d) v.scr.material.emissiveMap = null; }); const me = race_.player ? opt.team : -1, rest = TEAM.map((_, i) => i).filter(i => i !== me); teams = race_.karts.map(k => k === race_.player ? me : rest.shift()); race_.karts.forEach((k, i) => { k.team = teams[i]; k.view = views[teams[i]]; k.view.g.visible = true; k.view.sw = 0; prox.set(k, { px: k.x, py: k.y, pw: k.yaw }); });
    if (race_.player) { const m = race_.player.view.scr.material; m.emissiveMap = dt_; m.emissive.set(0xffffff); m.emissiveIntensity = 1.1; m.userData.d = true; m.needsUpdate = true; } skids.clear(); W.resetCones(); cp.set(0, 0, 0); tv = null; };
  const attract = () => { mode = 'menu'; race = new Race(track, { cls: 'race', rivals: 7, laps: 0, level: 2, player: false, seed: Date.now() & 0xffff }); race.t = 5.8; race.lights = 5; race.hold = .1; for (let i = 0; i < 600; i++) race.step(1 / 60, null); race.events.length = 0; assign(race); $('menu').hidden = false; $('hud').hidden = $('pause').hidden = $('done').hidden = true; document.body.classList.remove('play'); const b = store.get('best.' + opt.cls); $('rec').textContent = b ? `Your best lap in this kart: ${fmt(b)}` : 'An 842 m circuit. Follow the dark line and use the kerbs.'; snd.pause(true); };
  const start = () => { store.set('opt', opt); mode = 'race'; paused = false; race = new Race(track, { cls: opt.cls, rivals: +opt.rivals, laps: +opt.laps, level: +opt.level, assist: !!+opt.assist, seed: Date.now() & 0xffff }); assign(race); $('menu').hidden = $('pause').hidden = $('done').hidden = true; $('hud').hidden = false; $('lights').hidden = false; [...$('lights').children].forEach(e => e.className = ''); document.body.classList.add('play'); $('msg').textContent = ''; $('hlast').textContent = '–'; $('hm').textContent = '/' + opt.laps; $('hn').textContent = '/' + race.karts.length; $('delta').textContent = ''; try { snd.start(race.cls.strokes); } catch { } document.activeElement?.blur(); };
  const say = (t, s = '', d = 2.4) => { $('msg').textContent = t; if (s) { const e = document.createElement('small'); e.textContent = s; $('msg').append(e); } msgT = d; };
  const finish = () => { const T = $('tb'), o = race.order, lead = o[0].finish; T.textContent = ''; const row = (c, h, me) => { const r = T.insertRow(); if (me) r.className = 'me'; c.forEach(v => { const e = document.createElement(h ? 'th' : 'td'); e.textContent = v; r.append(e); }); }; row(['', 'Driver', 'Time', 'Best lap'], 1); o.forEach((k, i) => row([i + 1, k === race.player ? 'You' : TEAM[k.team][1], k.finish ? (i ? '+' + (k.finish - lead).toFixed(2) : fmt(k.finish)) : 'still racing', fmt(k.best)], 0, k === race.player)); const p = race.player.pos; $('dt').textContent = race.karts.length === 1 ? 'Session complete' : p === 1 ? 'You won the race' : `You finished ${p}${['th', 'st', 'nd', 'rd'][p] || 'th'}`; $('done').hidden = false; $('again2').focus(); };
  const pause = v => { if (mode !== 'race' || !$('done').hidden) return; paused = v; $('pause').hidden = !v; snd.pause(v); if (v) $('res').focus(); };

  // --- controls
  const key = {}, down = (...k) => k.some(q => key[q]);
  addEventListener('keydown', e => { if (e.repeat) { if (mode === 'race' && /^Arrow|Space/.test(e.code)) e.preventDefault(); return; } key[e.code] = 1; if (mode !== 'race') return; if (/^Arrow|Space/.test(e.code) && !paused && $('done').hidden) e.preventDefault(); if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused); if (e.code === 'KeyC') nextCam(); if (e.code === 'KeyT') { race.respawn(race.player); } if (e.code === 'KeyM') { snd.m = !snd.m; snd.mute(snd.m); say(snd.m ? 'Sound off' : 'Sound on', '', 1); } });
  addEventListener('keyup', e => { key[e.code] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  const nextCam = () => { camN = (camN + 1) % 4; opt.cam = camN; store.set('opt', opt); post.has = false; say(['Cockpit', 'Chase', 'Nose', 'Trackside'][camN], '', 1); };
  const tk = {}; document.querySelectorAll('#touch button[data-k]').forEach(b => { const s = v => e => { e.preventDefault(); tk[b.dataset.k] = v; b.classList.toggle('dn', !!v); }; b.addEventListener('pointerdown', s(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, s(0)); }); $('tp').addEventListener('pointerdown', e => { e.preventDefault(); nextCam(); });
  let padB = 0; const read = () => {
    const i = { steer: (down('ArrowLeft', 'KeyA') || tk.l ? 1 : 0) - (down('ArrowRight', 'KeyD') || tk.r ? 1 : 0), thr: down('ArrowUp', 'KeyW') || tk.t ? 1 : 0, brk: down('ArrowDown', 'KeyS', 'Space') || tk.b ? 1 : 0, analog: false }; look = down('KeyB') ? 1 : 0;
    const p = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected); if (p) { const a = -p.axes[0], s = Math.abs(a) < .08 ? 0 : Math.sign(a) * ((Math.abs(a) - .08) / .92) ** 1.4, t = p.buttons[7]?.value || (p.buttons[0]?.pressed ? 1 : 0), b = p.buttons[6]?.value || (p.buttons[1]?.pressed ? 1 : 0); if (s || t || b) { if (s) { i.steer = s; i.analog = true; } i.thr = Math.max(i.thr, t); i.brk = Math.max(i.brk, b); } if (p.buttons[2]?.pressed) look = 1; const c = p.buttons[3]?.pressed, m = p.buttons[9]?.pressed; if (c && !(padB & 1)) nextCam(); if (m && !(padB & 2)) pause(!paused); padB = (c ? 1 : 0) | (m ? 2 : 0); }
    if (i.brk && race.player && race.player.vx < .4 && !i.thr) i.rev = true, i.brk = 0; return i;
  };
  // menu
  TEAM.forEach((t, i) => { const b = document.createElement('button'); b.dataset.v = i; b.style.setProperty('--c', ['#c91822', '#0f62d6', '#c06c00', '#0a7f77', '#c21a5c', '#6a2bd1', '#8a7300', '#50555d'][i]); b.textContent = t[2]; b.setAttribute('aria-label', 'Kart number ' + t[2]); $('teams').append(b); });
  for (const [id, k] of [['o-cls', 'cls'], ['teams', 'team'], ['o-rivals', 'rivals'], ['o-level', 'level'], ['o-laps', 'laps'], ['o-assist', 'assist'], ['o-gfx', 'gfx']]) { const el = $(id), paint = () => [...el.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v == opt[k])); paint(); el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; opt[k] = k === 'cls' ? b.dataset.v : +b.dataset.v; paint(); store.set('opt', opt); if (k === 'gfx') { Q = GFX[opt.gfx]; scale = 1; resize(); W.setQuality(Q); } if (k === 'cls') { const r = store.get('best.' + opt.cls); if (r) $('rec').textContent = `Your best lap in this kart: ${fmt(r)}`; } }); }
  $('go').onclick = $('again').onclick = $('again2').onclick = start; $('res').onclick = () => pause(false); $('quit').onclick = $('quit2').onclick = attract;

  // --- cameras
  const spots = []; for (let i = 20; i < track.n; i += 52) { const s = -Math.sign(track.o[(i + 12) % track.n] || 1), N = track.N[i], c = track.c[i]; let q = s * 10.4, x = c[0] + N[0] * q, y = c[1] + N[1] * q, k = track.nearest(x, y); if (Math.hypot(x - track.c[k][0], y - track.c[k][1]) < 9) { q = -q; x = c[0] + N[0] * q; y = c[1] + N[1] * q; } spots.push({ i, p: new THREE.Vector3(x, height(x, y) + 1.1 + (i * 7 % 5) * .55, -y) }); }
  let focusK = null, focusT = 0;
  const camera = (dt, k) => {
    const v = k.view, g = v.g; g.updateMatrixWorld(); let fov = 60; const n = mode === 'menu' ? 3 : look ? 4 : camN; v.cockpit(n === 0 && mode === 'race'); shake = Math.max(0, shake - dt * 2.5);
    const j = (k.bump * .5 + shake) * .018, jx = Math.sin(time * 61) * j, jy = Math.sin(time * 73 + 1) * j;
    if (n === 0) { cp.x = lerp(cp.x, -k.ax * .0016, Math.min(1, dt * 7)); cp.z = lerp(cp.z, k.ay * .0016, Math.min(1, dt * 7)); pos.set(-.345 + cp.x, .955 + jy * .5 + Math.abs(cp.z) * -.2, cp.z + jx * .3); const a = v.head * .42; tgt.set(pos.x + Math.cos(a) * 2, pos.y - .58, pos.z - Math.sin(a) * 2); g.localToWorld(pos); g.localToWorld(tgt); cam.up.set(0, 1, 0).applyQuaternion(g.quaternion).lerp(up, .55).normalize(); fov = 65 + k.speed * .16; }
    else if (n === 1) { const a = Math.atan2(Math.sin(k.yaw) * k.vx + Math.cos(k.yaw) * k.vy, Math.cos(k.yaw) * k.vx - Math.sin(k.yaw) * k.vy), y = k.speed > 3 && k.vx > 0 ? k.yaw + wrap(a - k.yaw) * .6 : k.yaw; ct.x = ct.y === k.id + 1 ? ct.x + wrap(y - ct.x) * Math.min(1, dt * 6.5) : y; ct.y = k.id + 1; const c = Math.cos(ct.x), s = Math.sin(ct.x), d = 1.91 + k.speed * .010 - k.ax * .010; pos.set(g.position.x - c * d, 0, g.position.z + s * d); pos.y = Math.max(height(pos.x, -pos.z) + .40, g.position.y + .90) + jy; tgt.set(g.position.x + c * 1.7, g.position.y + .57, g.position.z - s * 1.7); cam.up.copy(up); fov = 55 + k.speed * .24; } // Stage 7: pulled back ~7% from stage 5/6 so rear bumper + number plate sit inside frame, height kept
    else if (n === 2) { pos.set(.60, .46 + jy, 0); tgt.set(3, .42, 0); g.localToWorld(pos); g.localToWorld(tgt); cam.up.set(0, 1, 0).applyQuaternion(g.quaternion); fov = 68 + k.speed * .2; }
    else if (n === 4) { pos.set(-.62, 1.02, 0); tgt.set(-4, .72, 0); g.localToWorld(pos); g.localToWorld(tgt); cam.up.copy(up); fov = 70; }
    else { let b = 1e9, s = null; for (const q of spots) { const a = (q.i - k.k + track.n * 1.5) % track.n - track.n / 2; const e = Math.abs(a - 6); if (e < b) { b = e; s = q; } } if (s !== tv) { tv = s; post.has = false; ct.set(g.position.x, g.position.y + .45, g.position.z); } pos.copy(s.p); ct.lerp(tgt.set(g.position.x, g.position.y + .45, g.position.z), Math.min(1, dt * 14)); tgt.copy(ct); const d = pos.distanceTo(tgt); fov = Math.max(9, Math.min(62, 2 * Math.atan(2.3 / d) * 57.3)); cam.up.copy(up); if (mode === 'menu' && innerWidth > 900) { const r = tgt.clone().sub(pos).cross(up).normalize(); tgt.addScaledVector(r, -d * .32 * Math.tan(fov / 114.6) * 1.6); } }
    if (innerWidth < innerHeight) fov = Math.min(96, fov * 1.35);
    cam.position.copy(pos); cam.lookAt(tgt); if (Math.abs(cam.fov - fov) > .01 || true) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  };

  // --- effects from tyre state
  const WX = [.55, .55, -.50, -.50], WY = [.5, -.5, .585, -.585];
  const effects = (k, dt) => { const c = Math.cos(k.yaw), s = Math.sin(k.yaw), v = k.speed; for (let i = 0; i < 4; i++) { const x = k.x + c * (WX[i] + .05) - s * WY[i], y = k.y + s * (WX[i] + .05) + c * WY[i], sl = k.slip[i], f = k.surf[i], ld = Math.min(1.5, k.fz[i] / 450); let a = 0;
      if (f < 2 && v > 2.5) { a = Math.min(.32, Math.max(0, sl - 1.2) * .26 * ld); if (sl > 1.75 && ld > .4 && Math.random() < dt * 34 * Math.min(1, sl - 1.5)) smoke.add(x, height(x, y) + .07, -y, (Math.random() - .5) * .7 + c * v * .12, .35 + Math.random() * .4, (Math.random() - .5) * .7 - s * v * .12, .80, .81, .83, .09, .34, 1.2, 5); }
      else if (f === 2 && v > 2) { a = .4; if (Math.random() < dt * 26 * Math.min(1, v / 10)) smoke.add(x, height(x, y) + .06, -y, c * v * .25 + (Math.random() - .5), .5 + Math.random() * .9, -s * v * .25 + (Math.random() - .5), .42, .33, .22, .26, .16, .9, 6); if (Math.random() < dt * 14) smoke.add(x, height(x, y) + .05, -y, c * v * .4 + (Math.random() - .5) * 2, 1.4 + Math.random() * 1.6, -s * v * .4 + (Math.random() - .5) * 2, .10, .13, .04, .95, .035, .6, 0); }
      skids.mark(k.id * 4 + i, x, y, k.yaw, i > 1 ? .085 : .05, a, f === 2); } };

  // --- HUD
  const mc = $('map').getContext('2d'), mb = document.createElement('canvas'); mb.width = 480; mb.height = 300; { const g = mb.getContext('2d'); g.lineJoin = 'round'; const P = () => { g.beginPath(); track.c.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mp(p[0], p[1]))); g.closePath(); }; function mp(x, y) { return [(x + 135) * 1.72 + 12, (128 - y) * 1.72 + 24]; } P(); g.strokeStyle = 'rgba(15,16,18,.75)'; g.lineWidth = 19; g.stroke(); P(); g.strokeStyle = '#f3f1ec'; g.lineWidth = 9; g.stroke(); const a = track.c[track.start]; g.fillStyle = '#d8251f'; const q = mp(a[0], a[1]); g.fillRect(q[0] - 3, q[1] - 13, 6, 26); }
  const el = {}; const put = (id, v) => { if (el[id] !== v) { el[id] = v; $(id).textContent = v; } };
  const hud = () => {
    const k = race.player; if (!k) return; dash(k); put('hp', k.pos); put('hl', Math.min(+opt.laps, Math.max(1, k.lap))); put('ht', fmt(k.lap ? k.lapT : 0)); put('hbest', fmt(k.best)); put('hs', Math.round(k.speed * 3.6)); k.temp.forEach((c, i) => { const e = $('ty').children[i], q = Math.round(c); if (e.textContent !== q + '°') { e.textContent = q + '°'; e.style.setProperty('--t', `hsl(${lerp(205, 0, Math.max(0, Math.min(1, (c - 40) / 70)))} 75% 52%)`); } }); // blue cold, green ready, red too hot
    $('rpm').firstChild.style.clipPath = `inset(0 ${100 - Math.min(100, k.rpm / k.cls.redline * 100)}% 0 0)`; $('ped').children[1].style.transform = `scaleX(${k.brk})`; $('ped').children[0].style.transform = `scaleX(${k.thr})`;
    if (race.bestTrace && k.lap > 1 && !k.finish) { const i = Math.floor((k.prog - (k.lap - 1) * track.L) / 5), b = race.bestTrace[i]; if (b != null) { const d = k.lapT - b, e = $('delta'); e.textContent = (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2); e.style.background = d < 0 ? '#2f9e44' : '#d8251f'; } }
    mc.clearRect(0, 0, 480, 300); mc.drawImage(mb, 0, 0); for (const o of [...race.karts].reverse()) { mc.beginPath(); mc.arc((o.x + 135) * 1.72 + 12, (128 - o.y) * 1.72 + 24, o === k ? 11 : 8, 0, 7); mc.fillStyle = TEAM[o.team][3]; mc.fill(); mc.lineWidth = o === k ? 5 : 2.5; mc.strokeStyle = o === k ? '#ffd31a' : '#17181a'; mc.stroke(); }
    const ord = race.order || [...race.karts].sort((a, b) => b.prog - a.prog), h = $('tower'); if (race.karts.length > 1) { while (h.children.length < ord.length) { const l = document.createElement('li'); l.append(document.createElement('i'), document.createElement('span'), document.createElement('span'), document.createElement('span')); h.append(l); } while (h.children.length > ord.length) h.lastChild.remove(); ord.forEach((o, i) => { const l = h.children[i], c = l.children; l.className = o === k ? 'me' : ''; c[0].style.background = TEAM[o.team][3]; c[1].textContent = i + 1; c[2].textContent = o === k ? 'You' : TEAM[o.team][1]; const g = (o.prog - k.prog) / Math.max(6, k.speed); c[3].textContent = o === k ? '' : race.state === 'grid' ? '' : (g > 0 ? '−' : '+') + Math.abs(g).toFixed(1); }); } else h.textContent = '';
    if (k.wrong && race.state === 'race') say('Wrong way', '', .5); else if (k.lost > .5 && race.state === 'race') say('Rejoin the track', '', .5);
  };
  const events = () => { for (const e of race.events) { if (mode !== 'race') continue; if (e[0] === 'light') { $('lights').children[e[1] - 1].className = 'on'; snd.beep(520); W.setLights(e[1]); } if (e[0] === 'go') { $('lights').hidden = true; W.setLights(0); snd.beep(1040, .5); say('Go', '', 1.2); } if (e[0] === 'bump' && (e[1] === race.player || e[2] === race.player)) { snd.hit(e[3]); shake = Math.min(1.5, shake + e[3] * .3); }
      if (e[0] === 'lap' && e[1] === race.player) { put('hlast', fmt(e[2])); const b = store.get('best.' + opt.cls); if (!e[1].cut && (!b || e[2] < b)) { store.set('best.' + opt.cls, e[2]); say(fmt(e[2]), 'New personal best'); } else if (!e[1].finish) say(fmt(e[2]), race.laps - e[1].lap + 1 === 1 ? 'Final lap' : e[3] ? 'Best lap of the race' : ''); e[1].cut = false; } if (e[0] === 'finish' && e[1] === race.player) { say('Chequered flag', '', 3); setTimeout(() => mode === 'race' && race.player?.finish && finish(), 3500); } } race.events.length = 0; };

  const tick = dt => { // one fixed simulation step
    for (const k of race.karts) { const p = prox.get(k); p.px = k.x; p.py = k.y; p.pw = k.yaw; }
    const inp = mode === 'race' ? read() : null; const h0 = race.player ? race.player.hit : 0; race.step(dt, inp || {}); if (race.player && race.player.hit > 1 && h0 < .6) { snd.hit(race.player.hit); shake = Math.min(1.5, shake + race.player.hit * .25); } events(); for (const k of race.karts) effects(k, dt);
  };
  const draw = (dt, a) => { // a: interpolation between the last two simulation states
    for (const k of race.karts) { const p = prox.get(k), jump = Math.hypot(k.x - p.px, k.y - p.py) > 3; p.o ??= Object.create(k); p.o.x = jump ? k.x : lerp(p.px, k.x, a); p.o.y = jump ? k.y : lerp(p.py, k.y, a); p.o.yaw = jump ? k.yaw : p.pw + wrap(k.yaw - p.pw) * a; k.view.sync(p.o, dt, time); }
    let f = race.player; if (!f) { focusT -= dt; if (!focusK || !race.karts.includes(focusK) || focusT < 0) { focusK = race.karts[Math.floor(Math.random() * Math.min(5, race.karts.length))]; focusT = 14; } f = focusK; }
    camera(dt, Object.assign(Object.create(f), { yaw: prox.get(f).o.yaw })); smoke.update(dt); W.update(dt, time, cam, f.view.g.position, race.karts);
    if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = ''; if ((hudT += dt) > .05 && mode === 'race') { hudT = 0; hud(); }
    if (mode === 'race' && !paused) snd.update(race.karts, race.player, { x: cam.position.x, y: -cam.position.z, yaw: race.player.yaw }, camN === 0);
    R.info.reset(); post.render(W.scene, cam, dt, time, paused ? 0 : 1, SUN);
  };
  W.setQuality(Q); W.staticShadow(); attract(); await step(86, 'Rolling out'); views.forEach(v => { v.g.visible = true; v.cockpit(false); }); draw(1 / 60, 1); views.forEach((v, i) => v.g.visible = teams.includes(i)); await step(100, 'Ready');
  $('load').hidden = true;
  const hook = window.__game = { Driver, get race() { return race; }, opt, start, attract, tick, draw, cam, R, W, post, views, key, setCam: n => { camN = n; }, setMode: m => { mode = m; }, stop: false, adv(dt) { time += dt; } };
  let last = performance.now(); const loop = now => {
    if (hook.stop) return; requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now; if (paused || !$('done').hidden && 0) { return; } time += dt; acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 6) { tick(1 / 60); acc -= 1 / 60; } if (acc > .1) acc = 0; draw(dt, acc * 60);
    // drop or raise the internal resolution to hold a smooth frame rate
    if (raw < .2) { fpsN++; fpsT += raw; } if (fpsT > 1.6) { const ms = fpsT / fpsN * 1000; fpsN = fpsT = 0; const s = ms > 22 ? Math.max(.5, scale * .85) : ms < 13 && scale < 1 ? Math.min(1, scale * 1.08) : scale; if (Math.abs(s - scale) > .01) { scale = s; resize(); } }
  }; requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); $('lt').textContent = 'This game needs WebGL 2 in an up-to-date browser. (' + e.message + ')'; });

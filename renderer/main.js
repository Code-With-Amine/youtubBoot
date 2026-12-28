// Plays one episode JSON. Every frame is a pure function of time: window.renderFrame(i) draws frame i.
import * as THREE from 'three';
import { Room, MARKS, POINTS, TABLE_Y } from './room.js';
import { Sami } from './sami.js';
import { Props } from './props.js';
import { clamp, lerp, ease, env, rng, Limb } from './util.js';
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), H = Math.round(W * 16 / 9);
const V = (a) => new THREE.Vector3(...a);

export const LIGHTS = { // the emotional palette
  night:   { key: 17, keyC: '#ffb566', fill: .95, fillC: '#ffc898', rim: 1.15, rimC: '#7d9ad0', amb: .8, ambC: '#5a78a8', day: 0, exp: 1.0, bulb: 1 },
  late:    { key: 9.5, keyC: '#ff9c4c', fill: .6, fillC: '#f0a878', rim: 1.5, rimC: '#7391d0', amb: .65, ambC: '#4a68a0', day: 0, exp: 1.0, bulb: .7 },
  dark:    { key: .0, keyC: '#ff9c4c', fill: .55, fillC: '#7f9bd8', rim: 4.2, rimC: '#8fb0f5', amb: 1.0, ambC: '#3d5a98', day: 0, exp: 1.0, bulb: .03 },
  morning: { key: 0, keyC: '#ffd9a0', fill: 1.5, fillC: '#ffe6c4', rim: 6.2, rimC: '#ffd596', amb: 1.35, ambC: '#cfe0f0', day: 1, exp: 1.02, bulb: .05 },
};
export const CAMS = { // portrait framing presets: from, look, fov, drift (metres moved over the shot)
  wide:       { p: [.3, 1.6, 4.55],  l: [0, 1.17, -.1],  fov: 46, d: [-.1, -.04, -.45] },
  two_shot:   { p: [-.1, 1.4, 4.5],  l: [0, 1.08, 0],     fov: 47, d: [.2, 0, -.2] },
  over_guest: { p: [1.62, 1.5, 1.25], l: [-.55, 1.02, 0], fov: 50, d: [-.1, .0, -.12] },
  over_sami:  { p: [-1.75, 1.6, 1.3], l: [.6, .92, 0],    fov: 48, d: [.12, 0, -.1] },
  face:       { p: [.6, 1.33, 1.42], l: [-.72, 1.18, .08], fov: 37, d: [-.1, 0, -.1] },
  guest_close:{ p: [.38, 1.12, 1.3],  l: [.8, .97, .0],   fov: 36, d: [.05, -.02, -.12] },
  beside:     { p: [.75, 1.36, 2.45], l: [.55, 1.13, -.2], fov: 44, d: [-.08, 0, -.2] },
  table_top:  { p: [0, 2.55, .95],    l: [0, .75, 0],     fov: 48, d: [0, -.2, 0] },
  door:       { p: [-1.42, .62, .95],  l: [-1.66, .74, -1.6], fov: 50, d: [-.08, -.12, -.45] },
  door_wide:  { p: [.35, 1.45, 2.1],  l: [-1.3, 1.05, -1.3], fov: 45, d: [-.1, 0, -.2] },
  wall:       { p: [-1.3, 1.4, 1.85],  l: [-1.98, 1.17, -.1], fov: 40, d: [-.05, 0, -.14] },
  table_close:{ p: [.3, 1.2, 1.6],    l: [.08, .93, -.05], fov: 35, d: [-.08, -.02, -.14] },
  over_table: { p: [.95, 1.42, 2.6],  l: [.02, 1.06, -.25], fov: 40, d: [-.1, 0, -.18] },
  window:     { p: [.3, 1.42, .75],   l: [.54, 1.16, -1.5], fov: 42, d: [.05, 0, -.2] },
};
const gl = document.createElement('canvas'), out = document.createElement('canvas'); out.width = W; out.height = H; document.body.append(out);
const R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b1020'); const cam = new THREE.PerspectiveCamera(40, 9 / 16, .05, 20);
const room = new Room(scene), sami = new Sami(); scene.add(sami.root); const props = new Props(scene);
const hemi = new THREE.HemisphereLight('#fff', '#5a3a28', 1); scene.add(hemi);
const key = new THREE.SpotLight('#fff', 20, 6, 1.12, .75, 1.7); key.position.set(0, 2.25, .12); key.target.position.set(0, 0, .1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0015; key.shadow.normalBias = .02; key.shadow.radius = 6; key.shadow.camera.near = .3; scene.add(key, key.target);
const fill = new THREE.DirectionalLight('#fff', 1); fill.position.set(.8, 1.9, 4); scene.add(fill);
const rim = new THREE.DirectionalLight('#fff', 1); rim.position.set(2.1, 3.0, -1.55); rim.target.position.set(-.15, .6, .2); rim.castShadow = true; rim.shadow.mapSize.set(1024, 1024); Object.assign(rim.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .1, far: 8 }); rim.shadow.bias = -.001; rim.shadow.normalBias = .03; rim.shadow.radius = 5; scene.add(rim, rim.target);
// walls must not block the window light
room.g.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') o.castShadow = false; });

const small = document.createElement('canvas'); small.width = W / 6 | 0; small.height = H / 6 | 0; const sc = small.getContext('2d');
const noise = document.createElement('canvas'); noise.width = noise.height = 256; { const c = noise.getContext('2d'), d = c.createImageData(256, 256), r = rng(4); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
const ctx = out.getContext('2d'); let E, shots, FPS = 30;
const lit = n => LIGHTS[n], mixC = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const ramp = (v, t, d = 0) => Array.isArray(v) ? lerp(v[0], v[1], ease((t - (v[2] || 0)) / (v[3] || 1.5))) : (v ?? d);

window.loadEpisode = async ep => { await document.fonts.load('80px Cap'); E = ep; FPS = ep.fps || 30; let t0 = 0; shots = ep.shots.map(s => { const o = { ...s, t0 }; t0 += s.dur; return o; }); return Math.round(t0 * FPS); };
window.renderFrame = (i, quality = .93) => {
  const T = i / FPS, s = shots.findLast(s => T >= s.t0 - 1e-6) || shots[0], t = T - s.t0, k = clamp(t / s.dur);
  if (s.title) return titleCard(s, t, T), out.toDataURL('image/jpeg', quality);
  // light
  let A = lit(s.light || 'night'), B = s.light_to ? lit(s.light_to.to) : A, m = s.light_to ? ease((t - s.light_to.t) / (s.light_to.d || 1)) : 0; const n = p => lerp(A[p], B[p], m), c = p => mixC(A[p], B[p], m);
  const fl = 1 + Math.sin(T * 7.3) * .012 + Math.sin(T * 3.1) * .012;
  key.intensity = n('key') * fl; key.color = c('keyC'); fill.intensity = n('fill'); fill.color = c('fillC'); rim.intensity = n('rim'); rim.color = c('rimC'); hemi.intensity = n('amb'); hemi.color = c('ambC'); hemi.groundColor.set('#6a4430'); R.toneMappingExposure = n('exp') * 1.12;
  const bu = n('bulb'); room.bulb.material.color.setRGB(1.2 * bu + .08, 1.0 * bu + .08, .68 * bu + .08); room.shade.material.emissiveIntensity = bu * 1.6; room.drawSky(n('day'), T);
  room.lamp.rotation.z = Math.sin(T * 1.1) * .012;
  // camera
  const C = CAMS[s.cam || 'wide'], g = ease(k) * .6 + k * .4, hx = Math.sin(T * .9) * .006, hy = Math.sin(T * 1.27) * .005;
  cam.fov = C.fov; cam.position.set(C.p[0] + C.d[0] * g + hx, C.p[1] + C.d[1] * g + hy, C.p[2] + C.d[2] * g); cam.lookAt(...C.l); cam.updateProjectionMatrix(); POINTS.camera = cam.position;
  // Sami
  const sm = s.sami; sami.root.visible = !!sm;
  if (sm) {
    const at = { ...MARKS[sm.at || 'chair'] }, look = sm.look || [[0, 'guest']];
    sami.update(sm, t, T, at, tt => { let j = 0; while (j < look.length - 1 && tt >= look[j + 1][0]) j++; const b = POINTS[look[j][1]]; return j ? POINTS[look[j - 1][1]].clone().lerp(b, ease((tt - look[j][0]) / .5)) : b; });
  }
  props.update(s.props, t, T, sami, sm, POINTS);
  // guest
  const G = s.guest; room.guest.g.visible = !!G; if (G) {
    let dy = 0, sq = 0; if (G.enter !== undefined) { const u = t - G.enter; if (u < 0) room.guest.g.visible = false; const f = .38; if (u < f) dy = 1.1 * (1 - (u / f) ** 2); else sq = Math.exp(-(u - f) * 6) * Math.cos((u - f) * 22) * .28; }
    if (G.shiver !== undefined && t > G.shiver) sq += Math.exp(-(t - G.shiver) * 3) * Math.sin((t - G.shiver) * 26) * .07;
    room.guest.update({ wilt: ramp(G.wilt, t, 1), bloom: ramp(G.bloom, t, 0) }, T, { dy, sq });
  }
  // table props
  const on = new Set(s.table || ['bowlA', 'bowlB', 'glassA', 'glassB']), pr = room.props; for (const n in pr) { pr[n].visible = on.has(n); }
  const pl = sm && (sm.acts || []).find(a => a.do === 'place'); pr.bowlB.position.set(.3, TABLE_Y, .1);
  if (pl) { const u = clamp((t - pl.t) / pl.d), hand = ease(clamp(u * 1.9)); if (t < pl.t + pl.d * .55) pr.bowlB.position.set(sami.root.position.x + .03, lerp(1.02, TABLE_Y, hand), lerp(-.18, -.2, hand)); else pr.bowlB.position.set(sami.root.position.x + .03, TABLE_Y, -.2); }
  const GA = pr.glassA; GA.position.copy(GA.userData.home); GA.rotation.set(0, 0, 0); GA.userData.w.visible = true; GA.userData.w.scale.y = 1; room.water.mesh.visible = false;
  if (sm && (sm.hold === 'glass')) { GA.position.copy(sami.gripR).add(V([0, -.055, 0])); }
  const po = sm && (sm.acts || []).find(a => a.do === 'pour');
  if (po) { // leans the glass over the plant and streams water into the pot
    const e = env(t, po.t + .3, po.d - .3, .6), u = clamp((t - po.t - .9) / (po.d - 1.6)), ry = sami.root.rotation.y;
    GA.rotation.order = 'YXZ'; GA.rotation.set(e * 1.72, ry, 0); GA.position.copy(sami.gripR).add(V([0, -.055 + e * .05, 0])).addScaledVector(V([Math.sin(ry), 0, Math.cos(ry)]), .02);
    const left = Math.max(.03, 1 - u); GA.userData.w.scale.y = left; GA.userData.w.position.y = .009 + .035 * left;
    if (u > .01 && u < .97) { GA.updateMatrixWorld(true); const a = GA.localToWorld(V([0, .11, .034])), b = V([.84, .83, .03]); room.water.mesh.visible = true; room.water.set(a, V([lerp(a.x, b.x, .75), a.y - .01, lerp(a.z, b.z, .75)]), b); }
  }
  pr.candle.userData.f.scale.y = 2 + Math.sin(T * 19) * .25;
  // steam & dust
  const hot = s.steam ?? (s.light === 'night'); room.steam.forEach((p, j) => { const id = j % 2 ? 'bowlB' : 'bowlA', u = (T * .28 + j / 14) % 1, b = pr[id]; p.visible = hot && on.has(id); p.position.set(b.position.x + Math.sin(u * 6 + j) * .03, b.position.y + .08 + u * .34, b.position.z); p.scale.setScalar(.06 + u * .13); p.material.opacity = .13 * Math.sin(u * Math.PI); });
  const day = n('day'); room.dust.forEach((d, j) => { const [x, y, z, f] = d.userData; d.position.set(x + Math.sin(T * .2 + f) * .12, y + Math.sin(T * .27 + f * 2) * .1, z); d.material.opacity = (.1 + .4 * day) * (.5 + .5 * Math.sin(T * .8 + f * 3)); d.material.color.set(day > .5 ? '#ffe9b8' : '#ffc78a'); });
  // the knock: hallway light and two feet under the door
  const vis = s.visitor; room.gap.visible = !!vis; room.gapL.intensity = vis ? .45 : 0; { const kt = vis && vis.knock !== undefined ? t - vis.knock : -1, kk = [0, .28, .56].reduce((m, o) => kt > o ? m + Math.exp(-(kt - o) * 16) * Math.cos((kt - o) * 60) : m, 0); room.door.position.z = -1.58 + kk * .012; room.door.rotation.y = kk * .006; } room.feetSh.forEach((f, j) => { f.visible = !!vis; const u = vis ? ease((t - vis.t) / .8) : 0; f.position.x = lerp(.6, j ? .1 : -.12, u); f.visible = u > .02 && f.position.x < .4; });
  const op = s.door ? ramp(s.door.open, t, 0) : 0; room.hinge.rotation.y = -op * 1.75; room.hall.visible = op > .01; room.hallL.intensity = op * 1.6; room.hall.material.map = s.door && s.door.someone ? room.hallP : room.hallE; if (op > .03) { room.gap.visible = false; room.feetSh.forEach(f => f.visible = false); }
  R.render(scene, cam); post(s, t, T); return out.toDataURL('image/jpeg', quality);
};
function post(s, t, T) {
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.drawImage(gl, 0, 0);
  sc.filter = `brightness(.72) contrast(2.6) blur(${W / 120}px)`; sc.drawImage(gl, 0, 0, small.width, small.height); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .42; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, W, H); ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'multiply'; const v = ctx.createRadialGradient(W / 2, H * .5, W * .45, W / 2, H * .5, H * .66); v.addColorStop(0, '#fff'); v.addColorStop(1, '#4a4660'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  grain(T); ctx.globalCompositeOperation = 'source-over';
  const f = Math.min(s.fade_in ? ease(t / s.fade_in) : 1, s.fade_out ? ease((s.dur - t) / s.fade_out) : 1); if (f < 1) { ctx.globalAlpha = 1 - f; ctx.fillStyle = '#07080f'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (s.caption) caption(s.caption, t - (s.caption_t || .25), s.dur - (s.caption_t || .25));
}
function grain(T) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .055; const r = rng(Math.round(T * 30) + 1), ox = r() * 256, oy = r() * 256; for (let x = -ox; x < W; x += 256) for (let y = -oy; y < H; y += 256) ctx.drawImage(noise, x, y); ctx.globalAlpha = 1; }
function lines(txt, max) { const w = txt.split(' '), L = ['']; for (const x of w) { const c = (L.at(-1) + ' ' + x).trim(); if (ctx.measureText(c).width > max && L.at(-1)) L.push(x); else L[L.length - 1] = c; } return L; }
function caption(txt, t, d) { // sits above the Shorts button and title area
  const a = env(t, 0, d - .05, .25); if (a <= 0) return; const fs = W * .062; ctx.save(); ctx.globalAlpha = a; ctx.font = `700 ${fs}px Cap, Poppins, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  let L = lines(txt, W * .74); for (let m = W * .7; m > W * .3; m -= W * .03) { const M = lines(txt, m); if (M.length > L.length) break; L = M; } // balanced lines
  const y0 = H * .735 - (L.length - 1) * fs * .6 + (1 - a) * 18; L.forEach((l, i) => { const y = y0 + i * fs * 1.22; ctx.lineWidth = fs * .2; ctx.strokeStyle = 'rgba(12,12,26,.85)'; ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff6e4'; ctx.fillText(l, W / 2, y); }); ctx.restore();
}
function titleCard(s, t, T) {
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0c1224'; ctx.fillRect(0, 0, W, H); const g = ctx.createRadialGradient(W / 2, H * .36, 0, W / 2, H * .36, W * .75); g.addColorStop(0, 'rgba(255,170,90,.42)'); g.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const a = ease(t / .4); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = '#d06a3a'; ctx.beginPath(); ctx.moveTo(W * .5 - W * .03, H * .3); ctx.lineTo(W * .5 + W * .03, H * .3); ctx.lineTo(W * .5 + W * .1, H * .345); ctx.lineTo(W * .5 - W * .1, H * .345); ctx.fill(); ctx.fillRect(W * .5 - 2, 0, 4, H * .3); ctx.fillStyle = '#ffe9bd'; ctx.beginPath(); ctx.arc(W / 2, H * .347, W * .028, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#fff6e4'; ctx.font = `700 ${W * .118}px Cap`; ctx.fillText('TABLE', W / 2, H * .47); ctx.fillText('FOR ONE', W / 2, H * .535); ctx.font = `700 ${W * .05}px Cap`; ctx.fillStyle = '#ffb566'; ctx.fillText(s.title, W / 2, H * .595); if (s.sub) { ctx.globalAlpha = a * ease((t - .5) / .4); ctx.fillStyle = '#c9d4ea'; ctx.font = `700 ${W * .043}px Cap`; ctx.fillText(s.sub, W / 2, H * .64); } grain(T); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
window.vocab = { cams: Object.keys(CAMS), lights: Object.keys(LIGHTS), marks: Object.keys(MARKS), points: Object.keys(POINTS) };
window.ready = true;

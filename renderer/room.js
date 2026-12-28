import * as THREE from 'three';
import { mat, mesh, rbox, lathe, canvasTex, rng, clamp, lerp, ease, backOut, Limb } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TABLE_Y = .75;
export const MARKS = {
  chair: { x: -.86, z: .02, ry: 1.18 }, guest_chair: { x: .86, z: .02, ry: -1.18 }, behind_table: { x: -.05, z: -.7, ry: .05 },
  beside_guest: { x: .36, z: -.6, ry: .72 }, window: { x: .5, z: -1.12, ry: 2.6 }, door: { x: -1.22, z: -.95, ry: -2.3 }, wall: { x: -2.02, z: -.1, ry: -.62 }, front: { x: -.2, z: .95, ry: .1 },
};
export const POINTS = {
  guest: V(.86, 1.05, .02), sami: V(-.8, 1.35, .05), window: V(.55, 1.7, -1.6), door: V(-1.65, 1.1, -1.55), table: V(0, .8, 0),
  cat: V(.33, 1, 0), box: V(0, .95, 0), phone: V(0, .9, 0), wall: V(-2.5, 1.38, .5), cake: V(0, .95, 0), letter: V(-1.6, .1, -1.2),
  camera: null, down: V(-.45, .75, .25), lamp: V(0, 1.9, 0), up: V(-.3, 2.6, .8),
};
const wood = (base, dark, rep) => canvasTex(256, 256, (c, w, h) => {
  const R = rng(3); c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = dark;
  for (let i = 0; i < 70; i++) { c.globalAlpha = .06 + R() * .2; c.lineWidth = .5 + R() * 2.4; const y = R() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + R() * 12 - 6, w * .6, y + R() * 12 - 6, w, y); c.stroke(); }
}, rep);

export class Room {
  constructor(scene) {
    this.scene = scene; const g = this.g = new THREE.Group(); scene.add(g);
    // walls & floor
    const plaster = canvasTex(256, 256, (c, w, h) => {
      const R = rng(5); c.fillStyle = '#6f8f92'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#7b9b9d'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 32, h);
      for (let i = 0; i < 2500; i++) { c.globalAlpha = .035; c.fillStyle = R() > .5 ? '#fff' : '#000'; c.fillRect(R() * w, R() * h, 3, 3); }
    }, [2.6, 1.5]);
    const wall = mat('#fff', { map: plaster, roughness: .95 }), wall2 = mat('#6d8c8f', { roughness: .95 });
    mesh(new THREE.PlaneGeometry(5.2, 3.8), wall, [0, 1.9, -1.6], g).castShadow = false;
    for (const s of [-1, 1]) { const m = mesh(new THREE.PlaneGeometry(5, 3.8), wall, [s * 2.5, 1.9, .5], g); m.rotation.y = -s * Math.PI / 2; m.castShadow = false; }
    const fl = canvasTex(512, 512, (c, w, h) => {
      const R = rng(9); for (let i = 0; i < 8; i++) for (let j = -1; j < 3; j++) {
        const y0 = j * 256 + (i % 2) * 128 + i * 20; c.fillStyle = `hsl(${22 + R() * 5},${34 + R() * 8}%,${29 + R() * 8}%)`; c.fillRect(i * 64, y0, 62.5, 254);
        c.strokeStyle = '#2a170d'; for (let k = 0; k < 9; k++) { c.globalAlpha = .12 + R() * .12; c.lineWidth = 1; const x = i * 64 + R() * 62; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + R() * 6 - 3, y0 + 254); c.stroke(); } c.globalAlpha = 1;
      }
    }, [2.4, 2.2]);
    const f = mesh(new THREE.PlaneGeometry(6, 5.6), mat('#fff', { map: fl, roughness: .6 }), [0, 0, 1], g); f.rotation.x = -Math.PI / 2; f.castShadow = false;
    const trim = mat('#e4d8c2', { roughness: .6 }); mesh(new THREE.BoxGeometry(3.7, .13, .035), trim, [.65, .065, -1.58], g); mesh(new THREE.BoxGeometry(.34, .13, .035), trim, [-2.33, .065, -1.58], g);
    // rug
    const rug = canvasTex(512, 512, (c, w) => { ['#8c3b32', '#d9a441', '#8c3b32', '#efe0c0', '#6f2c28', '#d9a441', '#7a332d'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - [0, 20, 32, 96, 106, 170, 180][i], 0, 7); c.fill(); }); });
    const rg = mesh(new THREE.CylinderGeometry(1.35, 1.36, .018, 64), [mat('#6f2c28'), mat('#fff', { map: rug, roughness: 1 }), mat('#6f2c28')], [0, .01, .1], g); rg.castShadow = false;

    // window
    const W = this.win = new THREE.Group(); W.position.set(.55, 1.68, -1.585); g.add(W);
    this.sky = document.createElement('canvas'); this.sky.width = 256; this.sky.height = 320; this.skyT = new THREE.CanvasTexture(this.sky); this.skyT.colorSpace = THREE.SRGBColorSpace;
    this.pane = mesh(new THREE.PlaneGeometry(.94, 1.14), new THREE.MeshBasicMaterial({ map: this.skyT, toneMapped: false }), [0, 0, 0], W); this.pane.castShadow = false;
    const fr = (w, h, x, y, d = .07) => mesh(rbox(w, h, d, .012), trim, [x, y, .02], W);
    fr(1.08, .075, 0, .59); fr(1.08, .075, 0, -.59); fr(.075, 1.2, -.5, 0); fr(.075, 1.2, .5, 0); fr(.035, 1.14, 0, 0, .04); fr(.94, .035, 0, .16, .04); fr(1.2, .05, 0, -.64, .2);
    const cloth = mat('#b9654a', { roughness: 1 });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) mesh(new THREE.CapsuleGeometry(.038, 1.2, 6, 14), cloth, [s * (.52 + i * .052), .0, .085 + (i % 2) * .022], W);
    const rod = mesh(new THREE.CylinderGeometry(.014, .014, 1.75, 12), mat('#3b2a22', { roughness: .4 }), [0, .7, .1], W); rod.rotation.z = Math.PI / 2;

    // door
    const D = this.door = new THREE.Group(); D.position.set(-1.68, 0, -1.58); g.add(D);
    const dw = mat('#4f6b57', { roughness: .55 }), HG = this.hinge = new THREE.Group(); HG.position.x = -.43; D.add(HG); const F = new THREE.Group(); F.position.x = .43; HG.add(F); mesh(rbox(.86, 2.0, .05, .015), dw, [0, 1.015, 0], F);
    // the hallway behind the door, empty or with someone standing there
    const hall = who => canvasTex(256, 600, (c, w, h) => { const q = c.createRadialGradient(w / 2, h * .3, 10, w / 2, h * .4, h * .7); q.addColorStop(0, '#ffe3a6'); q.addColorStop(.5, '#e39a52'); q.addColorStop(1, '#7a3f24'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#5a2f1e'; c.fillRect(0, h * .93, w, h); c.strokeStyle = 'rgba(90,47,30,.45)'; c.lineWidth = 5; for (let x = 10; x < w; x += 34) { c.beginPath(); c.moveTo(x, h * .62); c.lineTo(x, h * .93); c.stroke(); } c.lineWidth = 9; c.beginPath(); c.moveTo(0, h * .62); c.lineTo(w, h * .62); c.stroke();
      if (who) { c.fillStyle = '#2b1a22'; const x = w / 2; c.beginPath(); c.ellipse(x, h * .36, 40, 46, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x + 6, h * .275, 23, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 24, h * .42); c.bezierCurveTo(x - 78, h * .47, x - 74, h * .7, x - 66, h * .84); c.lineTo(x + 66, h * .84); c.bezierCurveTo(x + 74, h * .7, x + 78, h * .47, x + 24, h * .42); c.fill(); c.fillRect(x - 34, h * .82, 20, h * .12); c.fillRect(x + 14, h * .82, 20, h * .12); c.fillStyle = '#a8412f'; c.fillRect(x - 32, h * .425, 64, 20); c.fillStyle = '#c8643c'; c.beginPath(); c.moveTo(x - 24, h * .6); c.lineTo(x + 24, h * .6); c.lineTo(x + 17, h * .67); c.lineTo(x - 17, h * .67); c.fill(); c.strokeStyle = '#5fa845'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, h * .6); c.lineTo(x, h * .53); c.stroke(); c.fillStyle = '#ffb23e'; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(x + Math.cos(i * .785) * 11, h * .52 + Math.sin(i * .785) * 11, 7, 0, 7); c.fill(); } c.fillStyle = '#7a3f1c'; c.beginPath(); c.arc(x, h * .52, 7, 0, 7); c.fill(); } });
    this.hallE = hall(0); this.hallP = hall(1); this.hall = mesh(new THREE.PlaneGeometry(.86, 2.0), new THREE.MeshBasicMaterial({ map: this.hallE }), [0, 1.01, -.012], D); this.hall.castShadow = false; this.hallL = new THREE.PointLight('#ffbe78', 0, 4, 1.4); this.hallL.position.set(0, 1.3, .35); D.add(this.hallL);
    for (const [y, h] of [[1.42, .85], [.5, .65]]) { mesh(rbox(.62, h, .03, .02), mat('#5f7e67', { roughness: .55 }), [0, y, .025], F); }
    for (const s of [-1, 1]) mesh(rbox(.09, 2.12, .08, .012), trim, [s * .48, 1.05, 0], D); mesh(rbox(1.08, .1, .09, .012), trim, [0, 2.1, 0], D);
    mesh(new THREE.SphereGeometry(.035, 20, 16), mat('#d8b04a', { metalness: .7, roughness: .3 }), [.33, 1.0, .07], F);
    this.gap = mesh(new THREE.PlaneGeometry(.82, .035), new THREE.MeshBasicMaterial({ color: '#ffb450' }), [0, .02, .034], D); this.gap.castShadow = false;
    this.feetSh = [-1, 1].map(s => { const m = mesh(new THREE.PlaneGeometry(.12, .036), new THREE.MeshBasicMaterial({ color: '#120b08' }), [s * .1, .02, .036], D); m.castShadow = false; return m; });
    this.gapL = new THREE.PointLight('#ffc070', 0, 1.6, 2); this.gapL.position.set(0, .06, .22); D.add(this.gapL);

    // shelf with books, pictures
    const wd = mat('#fff', { map: wood('#8a5a34', '#3a200f', [1, 1]), roughness: .6 }), R = rng(12);
    for (const y of [1.55, 1.98]) mesh(rbox(.86, .035, .2, .008), wd, [-.62, y, -1.49], g);
    const pal = ['#b5473a', '#e0b354', '#3f6072', '#e9dcc3', '#6a8f6b', '#7d4a63', '#cf7b45'];
    for (const y of [1.568, 1.998]) { let x = -1.0; while (x < (y < 1.7 ? -.55 : -.72)) { const w = .028 + R() * .03, h = .17 + R() * .11, m = mesh(rbox(w, h, .14, .006), mat(pal[Math.floor(R() * 7)], { roughness: .7 }), [x + w / 2, y + h / 2, -1.48], g); if (R() > .85) m.rotation.z = -.12; x += w + .004; } }
    mesh(lathe([[0, 0], [.05, 0], [.075, .06], [.045, .14], [.03, .17], [.04, .19]]), mat('#4e7f86', { roughness: .3 }), [-.35, 1.568, -1.48], g);
    const pf = (x, y, w, h, c1, c2) => { mesh(rbox(w, h, .025, .008), mat('#3b2a22', { roughness: .5 }), [x, y, -1.585], g); const p = canvasTex(64, 80, (c, a, b) => { c.fillStyle = c1; c.fillRect(0, 0, a, b); c.fillStyle = c2; c.beginPath(); c.arc(32, 34, 13, 0, 7); c.fill(); c.fillRect(14, 50, 36, 30); }); mesh(new THREE.PlaneGeometry(w - .05, h - .05), mat('#fff', { map: p }), [x, y, -1.568], g).castShadow = false; };
    pf(-.42, 2.11, .19, .23, '#e9dcc3', '#6a8f6b');

    // left wall: pictures, coat, umbrella
    const side = (z, y, w, h, c1, c2) => { const q = new THREE.Group(); q.position.set(-2.48, y, z); q.rotation.y = Math.PI / 2; g.add(q); mesh(rbox(w, h, .03, .008), mat('#3b2a22', { roughness: .5 }), [0, 0, 0], q); const p = canvasTex(64, 64, c => { c.fillStyle = c1; c.fillRect(0, 0, 64, 64); c.fillStyle = c2; c.beginPath(); c.moveTo(0, 64); c.lineTo(22, 26); c.lineTo(38, 44); c.lineTo(50, 32); c.lineTo(64, 64); c.fill(); c.beginPath(); c.arc(46, 16, 7, 0, 7); c.fill(); }); mesh(new THREE.PlaneGeometry(w - .06, h - .06), mat('#fff', { map: p }), [0, 0, .02], q); };
    side(-.25, 1.75, .52, .4, '#e9dcc3', '#c96f4a'); side(.42, 1.95, .34, .42, '#dfe6df', '#4e7f86'); side(.45, 1.42, .3, .3, '#f0d9a8', '#8c3b32');
    // kitchen counter
    const K = new THREE.Group(); K.position.set(1.78, 0, -1.3); g.add(K); mesh(rbox(1.15, .86, .52, .015), mat('#c8b68f', { roughness: .7 }), [0, .43, 0], K); mesh(rbox(1.2, .045, .57, .01), wd, [0, .885, 0], K);
    for (const x of [-.28, .28]) { mesh(rbox(.5, .7, .02, .015), mat('#d6c6a1', { roughness: .7 }), [x, .43, .265], K); mesh(new THREE.SphereGeometry(.018, 12, 10), mat('#3b2a22'), [x * .3, .6, .29], K); }
    const red = mat('#c4473a', { roughness: .25 }); mesh(lathe([[0, 0], [.12, 0], [.135, .05], [.11, .14], [.05, .19], [0, .2]]), red, [-.3, .91, .02], K); mesh(new THREE.TorusGeometry(.085, .011, 10, 24, Math.PI), mat('#2b201c'), [-.3, 1.07, .02], K);
    const sp = new Limb(red, .026, .014, K); sp.set(V(-.4, 1.0, .02), V(-.47, 1.0, .02), V(-.5, 1.1, .02));

    // table + chairs
    const tw = mat('#fff', { map: wood('#a86c3d', '#4a2812', [1, 1]), roughness: .45 });
    const top = mesh(rbox(1.08, .82, .045, .1).rotateX(Math.PI / 2), tw, [0, TABLE_Y - .022, 0], g);
    for (const x of [-.42, .42]) for (const z of [-.3, .3]) mesh(new THREE.CylinderGeometry(.034, .024, .71, 16), tw, [x, .355, z], g);
    const chair = (x, ry) => {
      const c = new THREE.Group(); c.position.set(x, 0, 0); c.rotation.y = ry; g.add(c); const m = mat('#7c4c2b', { roughness: .5 });
      mesh(rbox(.44, .42, .04, .06).rotateX(Math.PI / 2), m, [0, .45, 0], c); mesh(rbox(.38, .36, .035, .07).rotateX(Math.PI / 2), mat('#4e7f86', { roughness: 1 }), [0, .482, .01], c);
      for (const a of [-1, 1]) { for (const b of [-1, 1]) mesh(new THREE.CylinderGeometry(.02, .015, .45, 12), m, [a * .17, .22, b * .16], c); const p = mesh(new THREE.CylinderGeometry(.018, .02, .55, 12), m, [a * .18, .74, -.2], c); p.rotation.x = -.1; }
      mesh(rbox(.42, .1, .025, .03), m, [0, .98, -.23], c); mesh(rbox(.36, .05, .02, .02), m, [0, .78, -.205], c); return c;
    }; chair(-.86, 1.25); chair(.86, -1.25);

    // pendant lamp
    const L = this.lamp = new THREE.Group(); L.position.set(0, 2.9, .02); g.add(L);
    const cord = mesh(new THREE.CylinderGeometry(.006, .006, .95, 8), mat('#1b1512'), [0, -.47, 0], L); cord.castShadow = false;
    const sh = mesh(new THREE.LatheGeometry([[.03, .15], [.07, .14], [.16, .07], [.235, -.02], [.24, -.03], [.228, -.026], [.15, .06], [.06, .13]].map(p => new THREE.Vector2(...p)), 48), mat('#d06a3a', { side: THREE.DoubleSide, roughness: .4, emissive: '#5a1f08' }), [0, -.97, 0], L); sh.castShadow = false; this.shade = sh;
    this.bulb = mesh(new THREE.SphereGeometry(.055, 24, 18), new THREE.MeshBasicMaterial({ color: '#fff1cf' }), [0, -.97, 0], L); this.bulb.castShadow = false;

    this.props = { bowlA: this.bowl(-.3, .1), bowlB: this.bowl(.3, .1), glassA: this.glass(-.22, .3), glassB: this.glass(.24, -.16), candle: this.candle(0, -.18) };
    this.guest = new Guest(g); this.steam = [];
    const st = canvasTex(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); this.steam.push(s); }
    // water stream
    this.water = new Limb(mat('#a9d8ea', { roughness: .1, transparent: true, opacity: .75 }), .008, .006, g, 10, 8);
    // floating dust / sparkles
    this.dust = Array.from({ length: 40 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: .3, blending: THREE.AdditiveBlending })); s.scale.setScalar(.012 + R() * .014); s.userData = [R() * 2.6 - 1.3, .6 + R() * 1.6, R() * 2 - 1, R() * 9]; g.add(s); return s; });
  }
  bowl(x, z) {
    const b = new THREE.Group(); b.position.set(x, TABLE_Y, z); this.g.add(b); const c = mat('#ece2cd', { roughness: .3, side: THREE.DoubleSide });
    mesh(new THREE.LatheGeometry([[0, .008], [.05, .008], [.055, .0], [.075, .015], [.105, .05], [.112, .08], [.106, .08], [.098, .052], [.06, .02], [0, .016]].map(p => new THREE.Vector2(...p)), 40), c, [0, 0, 0], b);
    mesh(new THREE.TorusGeometry(.1095, .0045, 8, 40).rotateX(Math.PI / 2), mat('#3f6f8c'), [0, .08, 0], b); mesh(new THREE.CircleGeometry(.1, 32).rotateX(-Math.PI / 2), mat('#d9772e', { roughness: .2 }), [0, .058, 0], b).castShadow = false; return b;
  }
  glass(x, z) {
    const b = new THREE.Group(); b.position.set(x, TABLE_Y, z); this.g.add(b); b.userData.home = b.position.clone();
    const g = mesh(new THREE.CylinderGeometry(.038, .031, .11, 28, 1, true), mat('#d8eef2', { roughness: .08, transparent: true, opacity: .38, side: THREE.DoubleSide }), [0, .056, 0], b); g.castShadow = false;
    mesh(new THREE.CylinderGeometry(.031, .031, .008, 28), mat('#d8eef2', { roughness: .1, transparent: true, opacity: .6 }), [0, .004, 0], b);
    b.userData.w = mesh(new THREE.CylinderGeometry(.0345, .0295, .07, 28), mat('#8fcbe0', { roughness: .08, transparent: true, opacity: .75 }), [0, .044, 0], b); return b;
  }
  candle(x, z) {
    const b = new THREE.Group(); b.position.set(x, TABLE_Y, z); this.g.add(b); mesh(lathe([[0, 0], [.05, 0], [.05, .012], [.016, .025], [.018, .05]]), mat('#caa24a', { metalness: .6, roughness: .35 }), [0, 0, 0], b);
    mesh(new THREE.CylinderGeometry(.014, .015, .12, 16), mat('#f3e8d2', { roughness: .5 }), [0, .1, 0], b);
    b.userData.f = mesh(new THREE.SphereGeometry(.013, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), [0, .182, 0], b, [.8, 2, .8]); b.userData.f.castShadow = false; return b;
  }
  drawSky(day, T) { // day: 0 night rain, 1 sunny morning
    const c = this.sky.getContext('2d'), w = 256, h = 320, R = rng(21), g = c.createLinearGradient(0, 0, 0, h); c.globalAlpha = 1;
    g.addColorStop(0, '#0c1733'); g.addColorStop(.7, '#26375f'); g.addColorStop(1, '#3a4468'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const x = i * 32 - 6 + R() * 8, bh = 70 + R() * 120; c.fillStyle = '#0e1630'; c.fillRect(x, h - bh, 30, bh); }
    for (let i = 0; i < 34; i++) { const x = R() * w, y = h - 12 - R() * 150, r = 4 + R() * 7; c.globalAlpha = .3 + R() * .35; c.fillStyle = ['#ffcf7a', '#ff9d5c', '#ffe2ae', '#7fb2ff'][Math.floor(R() * 4)]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.strokeStyle = '#cfe0ff'; for (let i = 0; i < 46; i++) { const x = R() * w, sp = 260 + R() * 220, y = (R() * h + T * sp) % (h + 40) - 20, l = 10 + R() * 16; c.globalAlpha = .1 + R() * .16; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + l); c.stroke(); }
    if (day > 0) {
      c.globalAlpha = day; const d = c.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#8fc7ee'); d.addColorStop(.55, '#ffe4b8'); d.addColorStop(1, '#ffc98a'); c.fillStyle = d; c.fillRect(0, 0, w, h);
      const s = c.createRadialGradient(180, 120, 4, 180, 120, 120); s.addColorStop(0, '#fffdf2'); s.addColorStop(.25, 'rgba(255,240,200,.9)'); s.addColorStop(1, 'rgba(255,230,170,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
      const R2 = rng(21); for (let i = 0; i < 9; i++) { const x = i * 32 - 6 + R2() * 8, bh = 70 + R2() * 120; c.fillStyle = '#c79a86'; c.fillRect(x, h - bh * .8, 30, bh); }
    }
    c.globalAlpha = 1; this.skyT.needsUpdate = true;
  }
}

// The guest: a small wilted plant in a pot wearing a bow tie.
export class Guest {
  constructor(parent) {
    const g = this.g = new THREE.Group(); parent.add(g); g.position.set(.84, .5, .02); g.rotation.y = -.75;
    [['#3f6072', .055], ['#b5473a', .045], ['#e0b354', .05]].reduce((y, [c, h], i) => { const m = mesh(rbox(.27 - i * .015, h - .003, .2, .01), mat(c, { roughness: .8 }), [0, y + h / 2, 0], g); m.rotation.y = [.1, -.15, .05][i]; return y + h; }, 0);
    this.p = new THREE.Group(); this.p.position.y = .15; g.add(this.p);
    const clay = mat('#c8643c', { roughness: .8 }); mesh(lathe([[0, 0], [.075, 0], [.085, .02], [.108, .15], [.108, .16]]), clay, [0, 0, 0], this.p); mesh(new THREE.TorusGeometry(.112, .017, 12, 40).rotateX(Math.PI / 2), clay, [0, .17, 0], this.p);
    mesh(new THREE.CircleGeometry(.105, 32).rotateX(-Math.PI / 2), mat('#35221a', { roughness: 1 }), [0, .168, 0], this.p);
    const bow = mat('#2f5f8f', { roughness: .7 }); for (const s of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(.036, .062, 20).rotateZ(s * Math.PI / 2), bow, [s * .034, .1, .108], this.p, [1, 1, .5]); } mesh(new THREE.SphereGeometry(.015, 14, 12), mat('#234a72'), [0, .1, .114], this.p);
    this.stemM = mat('#5d8a45', { roughness: .7 }); this.leafM = mat('#6fa04a', { roughness: .6, side: THREE.DoubleSide }); this.pet = mat('#ffb23e', { roughness: .6, side: THREE.DoubleSide });
    this.stems = [[0, .36, 0], [-1, .25, .35], [1, .28, -.2]].map(([s, h, z]) => ({ s, h, z, l: new Limb(this.stemM, .0125, .008, this.p, 16, 8) }));
    const lg = new THREE.SphereGeometry(.06, 20, 12); lg.scale(.62, 1.25, .13); lg.translate(0, .07, 0); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) - y * y * 2.2); } lg.computeVertexNormals(); }
    this.leaves = []; this.stems.forEach((st, i) => { for (const [u, a] of [[.5, -1], [.68, 1], ...(i ? [[1, .2]] : [])]) { const o = mesh(lg, this.leafM, [0, 0, 0], this.p); this.leaves.push({ o, st, u, a, k: .85 + .3 * ((i * 3 + u * 7) % 1) }); } });
    this.fl = new THREE.Group(); this.p.add(this.fl); this.petals = [];
    const pg = new THREE.SphereGeometry(.05, 18, 12); pg.scale(.55, 1.15, .16); pg.translate(0, .058, 0);
    for (let i = 0; i < 11; i++) { const h = new THREE.Group(); h.rotation.z = i / 11 * Math.PI * 2; this.fl.add(h); this.petals.push(mesh(pg, this.pet, [0, 0, 0], h)); }
    mesh(new THREE.SphereGeometry(.034, 24, 16), mat('#7a3f1c', { roughness: .9 }), [0, 0, .012], this.fl, [1, 1, .55]);
  }
  update(st, T, y) { // st: {wilt, bloom, hop}
    const w = st.wilt, b = st.bloom, sw = Math.sin(T * 1.3) * .012 * (1.4 - w);
    this.g.position.y = .5; this.p.position.y = .15 + y.dy; this.p.scale.set(1 + y.sq * .5, 1 - y.sq, 1 + y.sq * .5);
    this.stemM.color.set('#8b8a4a').lerp(new THREE.Color('#4f8f42'), 1 - w); this.leafM.color.set('#a39a52').lerp(new THREE.Color('#5fa845'), 1 - w);
    const pts = this.stems.map(q => { const h = q.h, a = V(q.s * .025, .165, q.z * .05), m = V(q.s * .05 + sw, .165 + h * .85, q.z * .06), up = V(q.s * .13 + sw * 2, .165 + h, q.z * .2 + .02), dn = V(q.s * .19 + (q.s ? 0 : -.17), .165 + h * .3, q.z * .3 + .09); const e = up.lerp(dn, w); m.y -= w * .02; q.l.set(a, m, e); return new THREE.QuadraticBezierCurve3(a, m, e); });
    this.leaves.forEach(l => { const c = pts[this.stems.indexOf(l.st)], p = c.getPoint(l.u); l.o.position.copy(p); const T1 = c.getTangent(l.u), tilt = lerp(.95, 2.5, w) * (l.a > 0 ? -1 : 1); l.o.rotation.set(.25 + w * .3, l.a * .3, l.u === 1 ? Math.atan2(-T1.x, T1.y) : tilt + sw * 6); l.o.scale.setScalar(l.k * lerp(1.08, .82, w)); });
    const c = pts[0], p = c.getPoint(1); this.fl.position.copy(p).add(V(0, .01, .02)); this.fl.rotation.set(-.12 + sw * 4, 0, sw * 8); this.fl.visible = b > .001;
    this.fl.scale.setScalar(.35 + .75 * backOut(b)); this.petals.forEach((m, i) => { const k = backOut(clamp(b * 1.5 - i * .03)); m.rotation.x = lerp(1.35, .16, k); m.scale.setScalar(lerp(.6, 1, k)); });
  }
}

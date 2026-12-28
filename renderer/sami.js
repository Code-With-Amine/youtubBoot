// Sami: the original lead character of the series.
import * as THREE from 'three';
import { clamp, lerp, ease, env, mat, mesh, Limb, lathe, canvasTex, rng } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// brow: height, tilt: + = worried (inner ends up), lid: 0 open 1 shut, smile: -1..1, open: mouth, eye: eye size
export const FACES = {
  neutral:   { brow: 0,    tilt: .05, lid: .12, smile: .05, open: 0,   eye: 1 },
  sad:       { brow: .01,  tilt: .5,  lid: .32, smile: -.8, open: 0,   eye: .97 },
  hopeful:   { brow: .035, tilt: .25, lid: 0,   smile: .45, open: 0,   eye: 1.07 },
  happy:     { brow: .025, tilt: .08, lid: .1,  smile: 1,   open: .4, eye: 1.03 },
  joy:       { brow: .045, tilt: .1,  lid: .22, smile: 1,   open: .85,  eye: 1 },
  surprised: { brow: .06,  tilt: .12, lid: -.05,smile: 0,   open: .65, eye: 1.18 },
  asleep:    { brow: 0,    tilt: .15, lid: 1,   smile: .1,  open: .05, eye: 1 },
};
export const ACTS = ['place', 'toast', 'talk', 'laugh', 'sigh', 'pour', 'wave', 'clap', 'nod', 'eat', 'shrug', 'stretch', 'knock', 'blow', 'pet'];

export class Sami {
  constructor() {
    const g = this.root = new THREE.Group();
    const skin = mat('#d99a6c', { roughness: .55 }), hair = mat('#2a1c18', { roughness: .8 });
    const knit = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#d79a2b'; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) for (let y = -8; y < h; y += 16) {
        c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#e8b04a';
        c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + 8, y + 11); c.lineTo(x + 14, y); c.stroke();
        c.lineWidth = 1.5; c.strokeStyle = '#a56f16'; c.beginPath(); c.moveTo(x + 1, y + 6); c.lineTo(x + 8, y + 17); c.lineTo(x + 15, y + 6); c.stroke();
      }
    }, [9, 7]);
    const wool = mat('#ffffff', { map: knit, bumpMap: knit, bumpScale: 1.2, roughness: .95 });
    const sleeveT = knit.clone(); sleeveT.repeat.set(3, 6);
    const sleeve = mat('#ffffff', { map: sleeveT, bumpMap: sleeveT, bumpScale: 1.2, roughness: .95 });
    const rib = mat('#b97f1e', { roughness: .95 }), pants = mat('#34435e', { roughness: .9 }), shoe = mat('#8b3f34', { roughness: .8 });

    this.torso = new THREE.Group(); g.add(this.torso);
    mesh(lathe([[0, -.06], [.16, -.06], [.225, .02], [.235, .14], [.2, .3], [.15, .42], [.09, .48], [0, .5]]), wool, [0, 0, 0], this.torso, [1, 1, .88]);
    mesh(new THREE.TorusGeometry(.205, .028, 12, 40).rotateX(Math.PI / 2), rib, [0, -.03, 0], this.torso, [1, 1, .88]);
    mesh(new THREE.TorusGeometry(.085, .032, 12, 32).rotateX(Math.PI / 2), rib, [0, .47, 0], this.torso);

    const H = this.head = new THREE.Group(); this.torso.add(H); H.position.y = .52;
    this.skull = new THREE.Group(); H.add(this.skull); this.skull.position.y = .2;
    const S = this.skull, sph = (r, a = 32, b = 24) => new THREE.SphereGeometry(r, a, b);
    const hg = sph(.215, 64, 48); { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { // one sculpted head: fuller cheeks, soft chin
      const x = p.getX(i) / .215, y = p.getY(i) / .215, z = p.getZ(i) / .215, lo = Math.max(0, -y), ch = Math.exp(-((y + .42) ** 2) / .12);
      p.setXYZ(i, x * .215 * (1 + ch * .07 - lo * lo * .06), y * .228 - lo * .016, z * .204 * (1 + ch * .05 * (z > 0)) + lo * .014); } hg.computeVertexNormals(); }
    mesh(hg, skin, [0, 0, 0], S);
    for (const s of [-1, 1]) {
      const ear = mesh(sph(.052), skin, [s * .215, -.01, -.005], S, [.6, 1, .85]); ear.rotation.y = s * .3;
      mesh(sph(.03), mat('#c27f58'), [s * .235, -.01, .012], S, [.4, .8, .7]);
    }
    // curly hair
    const R = rng(7); mesh(sph(.219, 32, 20), hair, [0, .03, -.03], S, [1.0, 1.02, .93]).scale.z = .9;
    for (let i = 0; i < 90; i++) {
      const u = R() * Math.PI * 2, v = Math.acos(lerp(1, -.25, R())), x = Math.sin(v) * Math.sin(u), z = Math.sin(v) * Math.cos(u), y = Math.cos(v);
      if (z > .25 && y < .74) continue; if (Math.abs(x) > .8 && y < .15 && z > -.1) continue;
      mesh(sph(.045 + R() * .024, 12, 10), hair, [x * .215, y * .225 + .02, z * .2 - .015], S);
    }
    // face
    this.eyes = [], this.lids = [], this.brows = [], this.pupils = [];
    const white = mat('#fbf6ee', { roughness: .25 }), iris = mat('#22130d', { roughness: .12 }), glint = new THREE.MeshBasicMaterial({ color: '#fff' });
    const frame = mat('#3a2620', { roughness: .3 });
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * .083, .015, .168); S.add(e); e.rotation.y = s * .16; this.eyes.push(e);
      mesh(sph(.05), white, [0, 0, 0], e, [.95, 1.1, .7]).castShadow = false;
      const p = new THREE.Group(); e.add(p); this.pupils.push(p);
      mesh(sph(.028, 20, 16), iris, [0, 0, .026], p, [1, 1.1, .5]).castShadow = false;
      mesh(sph(.0075, 10, 8), glint, [.01, .012, .042], p).castShadow = false;
      const lid = mesh(new THREE.SphereGeometry(.0535, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, [0, 0, 0], e, [.98, 1.1, .76]); lid.castShadow = false; this.lids.push(lid);
      const gl = mesh(new THREE.TorusGeometry(.07, .0075, 10, 40), frame, [s * .083, .012, .207], S); gl.rotation.y = s * .16;
      const b = mesh(new THREE.CapsuleGeometry(.013, .062, 6, 12).rotateZ(Math.PI / 2), hair, [s * .085, .11, .176], S); b.castShadow = false; this.brows.push(b);
      const tm = mesh(new THREE.CylinderGeometry(.005, .005, .19, 8).rotateX(Math.PI / 2), frame, [s * .186, .015, .108], S); tm.rotation.y = -s * .38; tm.castShadow = gl.castShadow = false;
    }
    mesh(new THREE.TorusGeometry(.02, .006, 8, 16, Math.PI), frame, [0, .015, .215], S);
    mesh(sph(.047), mat('#d58a5e', { roughness: .5 }), [0, -.045, .222], S, [1.05, .95, 1]);
    for (const s of [-1, 1]) { const m = mesh(sph(.04), hair, [s * .038, -.092, .199], S, [1.25, .55, .6]); m.rotation.z = -s * .28; m.rotation.y = s * .25; }
    this.blush = [-1, 1].map(s => { const m = mesh(sph(.034), new THREE.MeshBasicMaterial({ color: '#d8603f', transparent: true, opacity: .3 }), [s * .125, -.06, .163], S, [1, .65, .3]); m.rotation.y = s * .6; m.castShadow = false; return m; });
    this.lip = new Limb(mat('#7d3a2c', { roughness: .6 }), .0085, .0085, S, 12, 8);
    this.mouth = mesh(sph(.036), mat('#4a1712', { roughness: .5 }), [0, -.142, .158], S); this.mouth.castShadow = false;
    this.tongue = mesh(sph(.022), mat('#c9584a', { roughness: .5 }), [0, -.158, .172], S, [1, .5, .6]); this.tongue.castShadow = false;

    const gg = new THREE.SphereGeometry(.05, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wm = mat('#4a1712', { roughness: .5, side: THREE.DoubleSide });
    this.grin = new THREE.Group(); S.add(this.grin); mesh(gg, wm, [0, 0, 0], this.grin).castShadow = false; mesh(new THREE.CircleGeometry(.05, 32).rotateX(-Math.PI / 2), wm, [0, 0, 0], this.grin).castShadow = false;
    mesh(new THREE.CapsuleGeometry(.0075, .034, 6, 12).rotateZ(Math.PI / 2), mat('#fbf3e4', { roughness: .3 }), [0, -.006, .036], this.grin, [1, 1, .9]).castShadow = false; mesh(sph(.026), mat('#c9584a', { roughness: .5 }), [0, -.036, .024], this.grin, [1, .45, .8]).castShadow = false;
    this.arms = [-1, 1].map(() => new Limb(sleeve, .066, .047, g));
    this.shoulders = [-1, 1].map(() => mesh(sph(.069), sleeve, [0, 0, 0], g));
    this.legs = [-1, 1].map(() => new Limb(pants, .085, .062, g));
    this.hands = [-1, 1].map(s => {
      const h = new THREE.Group(); g.add(h); mesh(sph(.05), skin, [0, 0, 0], h, [.95, .85, 1.1]);
      for (let i = 0; i < 3; i++) mesh(new THREE.CapsuleGeometry(.0165, .03, 6, 10).rotateX(Math.PI / 2), skin, [(i - 1) * .029, -.004, .052], h);
      const th = mesh(new THREE.CapsuleGeometry(.016, .026, 6, 10), skin, [-s * .046, .014, .022], h); th.rotation.set(.9, 0, s * .6);
      mesh(new THREE.TorusGeometry(.043, .016, 10, 24), rib, [0, 0, -.042], h); return h;
    });
    this.feet = [-1, 1].map(() => mesh(sph(.085), shoe, [0, 0, 0], g, [.85, .6, 1.4]));
  }

  // s = shot.sami; t = seconds in shot; T = episode seconds; at = resolved mark; lookAt(t) -> world point
  update(s, t, T, at, lookAt) {
    const sit = s.pose === 'sit' || s.pose === 'asleep', sleep = s.pose === 'asleep';
    const br = Math.sin(T * (sleep ? 1.5 : 2.1));
    this.root.position.set(at.x, 0, at.z); this.root.rotation.y = at.ry;
    const hip = sit ? .53 : .66;
    const A = n => (s.acts || []).filter(a => a.do === n).reduce((m, a) => Math.max(m, env(t, a.t, a.d, Math.min(.45, a.d / 2.5))), 0);
    const P = n => { const a = (s.acts || []).find(a => a.do === n && t >= a.t && t <= a.t + a.d); return a ? (t - a.t) / a.d : 0; };
    const laugh = A('laugh'), sigh = A('sigh'), talk = A('talk'), toast = A('toast'), pour = A('pour'), place = A('place'), clap = A('clap'), wave = A('wave'), nod = A('nod'), eat = A('eat'), shrug = A('shrug'), str = A('stretch'), knock = A('knock'), blow = A('blow'), pet = A('pet');
    const wob = Math.sin(T * 17) * laugh;
    // face
    const f = this.face = mix(s.face || [[0, 'neutral']], t), talkM = talk * (.35 + .35 * Math.sin(T * 13) + .2 * Math.sin(T * 21.3));
    // torso
    let lean = sit ? .06 : .02; lean += blow * .3 + pet * .16 + pour * .22 + place * .3 - laugh * .12 + sigh * .1 - str * .15 + toast * .08; if (sleep) lean = .78;
    const slump = Math.max(0, -f.smile) * .07 + sigh * .09;
    this.torso.position.set(0, hip + br * .003 + wob * .008 - sigh * .012, 0);
    this.torso.rotation.set(lean + slump, 0, Math.sin(T * .8) * .012 + wob * .02);
    this.torso.scale.set(1 + br * .006, 1 - br * .004 - sigh * .02 + str * .03, 1 + br * .01);
    this.torso.updateMatrixWorld(true); this.root.updateMatrixWorld(true);
    // head look
    const L = this.root.worldToLocal(lookAt(t).clone()), hp = V(0, hip + .7, .05), d = L.sub(hp);
    let yaw = clamp(Math.atan2(d.x, d.z), -1.15, 1.15), pit = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.5, .6);
    this.head.rotation.order = 'YXZ';
    if (sleep) this.head.rotation.set(.2, -.85, -.3);
    else this.head.rotation.set(pit * .75 - lean - slump + slump * 1.8 + Math.sin(nod * 1 * T * 9) * .12 * nod - laugh * .22 + wob * .03 + sigh * .2, yaw * .82, Math.sin(T * .9 + 1) * .02 + talk * Math.sin(T * 3.1) * .06 + shrug * .15);
    if (!sleep) this.head.rotation.x = Math.min(this.head.rotation.x, .4 - lean - slump); // never hide the face completely
    this.skull.scale.setScalar(1);
    // eyes
    const bl = (T * .31 + .4) % 1, blink = bl < .035 ? 1 : 0, sac = Math.sin(Math.floor(T * .9) * 12.9) * .004;
    this.eyes.forEach((e, i) => {
      e.scale.setScalar(f.eye); this.pupils[i].position.set(clamp(yaw * .18 * .1 + sac, -.012, .012) , clamp(-pit * .02, -.01, .01), 0);
      const lid = Math.max(clamp(f.lid, -.1, 1), blink, laugh * .55); this.lids[i].rotation.x = lerp(-.95, 1.25, clamp(lid + .1, 0, 1));
      const s = i ? 1 : -1; this.brows[i].position.y = .108 + f.brow + laugh * .01; this.brows[i].rotation.z = -s * f.tilt * .75; this.brows[i].rotation.y = s * .42; this.brows[i].position.z = .204 * Math.sqrt(Math.max(.05, 1 - .156 - (this.brows[i].position.y / .228) ** 2)) + .008;
      this.blush[i].material.opacity = .16 + .26 * clamp(f.smile);
    });
    const op = clamp(lerp(Math.max(f.open, talkM, laugh * .95), .3, blow)), sm = f.smile * (1 - blow), w = .05 + .016 * Math.max(0, sm);
    this.lip.set(V(-w, -.143 + sm * .014, .176), V(0, -.143 - sm * .026, .205), V(w, -.143 + sm * .014, .176));
    this.lip.mesh.visible = op < .12; const gr = sm > .3 && op >= .12; this.grin.visible = gr; this.mouth.visible = this.tongue.visible = !gr && op >= .12;
    this.grin.position.set(0, -.122, .158); this.grin.scale.set(1.05, .45 + op * .85, .8);
    this.mouth.scale.set(lerp(.8, 1.35, clamp(sm)) , .25 + op * .85, .75); this.mouth.position.set(0, -.14 - op * .012, .163);
    this.tongue.position.y = -.142 - op * .032; this.tongue.scale.set(1, .5 * op + .1, .6);
    // hands (local targets)
    const tbl = .8, base = sleep ? [V(-.2, tbl + .02, .5), V(.17, tbl + .02, .56)] : sit ? [V(-.2, tbl, .4), V(.2, tbl, .4)] : [V(-.29, .63, .06), V(.29, .63, .06)];
    const go = (i, p, k) => base[i].lerp(p, clamp(k));
    if (s.hold === 'glass' || toast) go(1, V(.2, tbl + .06, .42), 1);
    go(1, V(.13, 1.16 + Math.sin(T * 3) * .008, .5), toast);
    if (talk) { go(0, V(-.27 + Math.sin(T * 3.7) * .05, 1.0 + Math.sin(T * 5.1) * .07, .36), talk * .9); if (!s.hold) go(1, V(.27, 1.0 + Math.sin(T * 4.3 + 2) * .07, .36), talk * .7); }
    go(0, V(-.12, .98, .2), laugh); if (!s.hold) go(1, V(.12, .94 + wob * .01, .22), laugh);
    go(1, V(.15, 1.06, .5), pour);
    const pl = P('place'); go(1, V(.1, lerp(1.05, .81, ease(pl * 1.9)), .5), place); go(0, V(-.1, lerp(1.05, .81, ease(pl * 1.9)), .5), place);
    const cl = Math.abs(Math.sin(T * 11)) * .09; go(0, V(-.03 - cl, 1.08, .34), clap); go(1, V(.03 + cl, 1.08, .34), clap);
    go(1, V(.36 + Math.sin(T * 10) * .07, 1.42, .2), wave); go(1, V(.07, 1.09 + Math.sin(T * 5) * .08 - .06, .3), eat);
    go(0, V(-.36, 1.0, .25), shrug); go(1, V(.36, 1.0, .25), shrug); go(0, V(-.34, 1.62, .02), str); go(1, V(.34, 1.62, .02), str);
    go(0, V(-.3, 1.2, .24 + Math.sin(P('knock') * Math.PI * 2 * (s.acts || []).filter(a => a.do === 'knock').map(a => a.n || 2)[0] || 0) * .05), knock);
    go(1, V(.14 + Math.sin(T * 4) * .05, 1.0, .56), pet); this.hipY = hip; this.earR = V(.235, hip + .7, .07);
    if (s.hold === 'letter') { go(0, V(-.12, hip + .46, .47), 1); go(1, V(.12, hip + .46, .47), 1); }
    if (s.hold === 'phone') { const e = this.root.worldToLocal(this.skull.localToWorld(V(.25, -.05, .03))); this.earR = e; go(1, e.clone().add(V(.045, -.03, .02)), 1); }
    const sh = s => this.root.worldToLocal(this.torso.localToWorld(V(s * .15, .35, 0)));
    [-1, 1].forEach((s, i) => {
      const a = sh(s), b = base[i], len = a.distanceTo(b), bend = Math.sqrt(Math.max(.006, .62 ** 2 - len ** 2)) * .75;
      const mid = a.clone().lerp(b, .5).add(V(s * bend * .55, -bend * .85, -bend * .2));
      const dir = b.clone().sub(mid).normalize(); this.arms[i].set(a, mid, b.clone().addScaledVector(dir, -.03));
      this.shoulders[i].position.copy(a); const h = this.hands[i]; h.position.copy(b); h.lookAt(this.root.localToWorld(b.clone().add(dir)));
      if (clap > .5) h.lookAt(this.root.localToWorld(b.clone().add(V(0, 1, .3))));
      // legs
      const hp = V(s * .1, hip - .01, .02), ft = sit ? V(s * .12, .06, .42) : V(s * .11, .055, .03), kn = sit ? V(s * .13, .62, .52) : V(s * .13, .34, .09);
      this.legs[i].set(hp, kn, ft.clone().add(V(0, .04, -.02))); this.feet[i].position.copy(ft).add(V(0, 0, .035));
    });
    this.gripR = this.root.localToWorld(base[1].clone().add(V(0, .035, .055))); this.pourK = pour; this.placeK = pl; this.toastK = toast;
  }
}
function mix(keys, t) { // smoothly blends facial expressions
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const cur = FACES[keys[i][1]]; if (!i) return { ...cur };
  const prev = FACES[keys[i - 1][1]], k = ease((t - keys[i][0]) / .35), o = {}; for (const q in cur) o[q] = lerp(prev[q], cur[q], k); return o;
}

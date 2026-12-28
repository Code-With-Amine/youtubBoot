// Story props: cat, gift box, cake, phone, letter. Each can stand on a named spot.
import * as THREE from 'three';
import { mat, mesh, rbox, lathe, Limb, canvasTex, clamp, lerp, ease } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const SPOTS = {
  table: { p: [0, .75, -.08], ry: .1 }, table_guest: { p: [.33, .75, .02], ry: -.35 }, guest_chair: { p: [.86, .502, .02], ry: -.75 },
  sill: { p: [.55, 1.068, -1.475], ry: .1 }, rug: { p: [.3, .02, .8], ry: -.2 }, door: { p: [-1.62, 0, -1.2], ry: .15 },
};
export const PROPS = ['cat', 'box', 'cake', 'phone', 'letter'];
export class Props {
  constructor(scene) { this.o = {}; for (const n of PROPS) { const g = this.o[n] = new THREE.Group(); scene.add(g); this[n](g); } }
  cat(g) {
    const fur = mat('#8d8f98', { roughness: .95 }), wh = mat('#f3eee4', { roughness: .95 }), dk = mat('#5d5f6a', { roughness: .95 }), sp = (r) => new THREE.SphereGeometry(r, 32, 24);
    mesh(lathe([[0, 0], [.095, 0], [.112, .05], [.1, .13], [.066, .2], [.045, .24], [0, .25]]), fur, [0, 0, -.02], g, [1, 1, 1.12]);
    mesh(sp(.062), wh, [0, .12, .055], g, [.85, 1.35, .6]); for (const s of [-1, 1]) { mesh(sp(.03), wh, [s * .036, .02, .1], g, [.9, .65, 1.35]); mesh(new THREE.CapsuleGeometry(.022, .1, 6, 14), fur, [s * .036, .09, .082], g); mesh(sp(.055), fur, [s * .075, .05, .01], g, [.7, .95, 1.2]); }
    const h = this.head = new THREE.Group(); h.position.set(0, .275, .035); g.add(h); mesh(sp(.088), fur, [0, 0, 0], h, [1.1, .92, .95]);
    this.catEyes = []; for (const s of [-1, 1]) {
      const e = mesh(new THREE.ConeGeometry(.035, .068, 20), fur, [s * .056, .083, -.005], h, [1, 1, .5]); e.rotation.z = -s * .25; const i = mesh(new THREE.ConeGeometry(.021, .046, 16), mat('#e0a19a'), [s * .055, .078, .011], h, [1, 1, .4]); i.rotation.z = -s * .25;
      const y = new THREE.Group(); y.position.set(s * .038, .008, .071); y.rotation.y = s * .3; h.add(y); this.catEyes.push(y);
      mesh(sp(.0205), mat('#c5d64f', { roughness: .15 }), [0, 0, 0], y, [1, 1.05, .6]).castShadow = false; mesh(sp(.0125), mat('#12100e', { roughness: .1 }), [0, 0, .0075], y, [.75, 1.15, .5]).castShadow = false; mesh(sp(.004), new THREE.MeshBasicMaterial({ color: '#fff' }), [.005, .007, .0145], y).castShadow = false;
      mesh(sp(.023), wh, [s * .016, -.03, .078], h, [1.05, .8, .65]); for (const k of [-1, 0, 1]) { const w = mesh(new THREE.CylinderGeometry(.0009, .0009, .07, 5).rotateZ(Math.PI / 2), wh, [s * .062, -.028 + k * .009, .083], h); w.rotation.z = s * k * .18; w.castShadow = false; }
    }
    mesh(sp(.0085), mat('#d9827a'), [0, -.018, .094], h, [1.2, .8, .7]); for (const x of [-.022, 0, .022]) { const b = mesh(new THREE.CapsuleGeometry(.0055, .028, 4, 10), dk, [x, .06, .058], h); b.rotation.x = -.75; }
    this.collar = mesh(new THREE.TorusGeometry(.054, .0095, 10, 32).rotateX(Math.PI / 2), mat('#c4473a', { roughness: .5 }), [0, .212, .02], g); this.tag = mesh(new THREE.CylinderGeometry(.017, .017, .005, 24).rotateX(Math.PI / 2), mat('#e7bd4d', { metalness: .6, roughness: .3 }), [0, .187, .079], g); this.tail = new Limb(fur, .021, .015, g);
  }
  box(g) {
    const c = mat('#c08a52', { roughness: .85 }), r = mat('#c4473a', { roughness: .5 }); mesh(rbox(.3, .23, .3, .012), c, [0, .115, 0], g); const lid = this.lid = new THREE.Group(); lid.position.set(0, .235, 0); g.add(lid);
    mesh(rbox(.325, .05, .325, .012), c, [0, 0, 0], lid); mesh(rbox(.045, .235, .306, .004), r, [0, .115, 0], g); mesh(rbox(.306, .235, .045, .004), r, [0, .115, 0], g); mesh(rbox(.046, .055, .331, .004), r, [0, 0, 0], lid); mesh(rbox(.331, .055, .046, .004), r, [0, 0, 0], lid);
    for (const s of [-1, 1]) { const b = mesh(new THREE.TorusGeometry(.04, .012, 10, 28), r, [s * .042, .05, 0], lid, [1.15, .8, 1.4]); b.rotation.z = s * .35; } mesh(new THREE.SphereGeometry(.018, 16, 12), r, [0, .035, 0], lid);
  }
  cake(g) {
    mesh(lathe([[0, 0], [.13, 0], [.15, .012], [.155, .02]]), mat('#e9f0f0', { roughness: .2 }), [0, 0, 0], g); mesh(new THREE.CylinderGeometry(.1, .1, .085, 48), mat('#a9683c', { roughness: .9 }), [0, .058, 0], g); mesh(new THREE.CylinderGeometry(.103, .102, .024, 48), mat('#fff3df', { roughness: .5 }), [0, .108, 0], g);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; mesh(new THREE.SphereGeometry(.015, 16, 12), mat('#fff3df', { roughness: .5 }), [Math.cos(a) * .101, .098 - (i % 3) * .006, Math.sin(a) * .101], g, [1, 1.6, 1]); if (i % 2) mesh(new THREE.SphereGeometry(.014, 16, 12), mat('#c93b3b', { roughness: .25 }), [Math.cos(a) * .074, .127, Math.sin(a) * .074], g); }
    mesh(new THREE.CylinderGeometry(.007, .007, .075, 14), mat('#5f9fc4'), [0, .157, 0], g); this.flame = mesh(new THREE.SphereGeometry(.012, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), [0, .212, 0], g, [.8, 2, .8]); this.flame.castShadow = false; this.flameL = new THREE.PointLight('#ffb35c', 0, 2.2, 1.6); this.flameL.position.set(0, .26, .05); g.add(this.flameL);
    this.smoke = new Limb(new THREE.MeshBasicMaterial({ color: '#dfe6f2', transparent: true, opacity: .4 }), .004, .009, g, 12, 6); this.smoke.mesh.castShadow = false;
  }
  phone(g) {
    const r = mat('#b8392f', { roughness: .22 }), k = mat('#251a18', { roughness: .4 }); mesh(lathe([[0, 0], [.115, 0], [.118, .02], [.085, .075], [.06, .1], [0, .104]]), r, [0, 0, 0], g, [1.1, 1, .9]);
    const d = new THREE.Group(); d.position.set(0, .062, .076); d.rotation.x = -.75; g.add(d); mesh(new THREE.CylinderGeometry(.045, .045, .01, 36).rotateX(Math.PI / 2), mat('#f2e8d2'), [0, 0, .003], d); for (let i = 0; i < 9; i++) { const a = i / 11 * Math.PI * 2 + .6; mesh(new THREE.CylinderGeometry(.006, .006, .004, 12).rotateX(Math.PI / 2), k, [Math.cos(a) * .032, Math.sin(a) * .032, .009], d); }
    for (const s of [-1, 1]) mesh(rbox(.018, .035, .05, .005), r, [s * .045, .112, 0], g);
    const h = this.handset = new THREE.Group(); g.add(h); const bar = new Limb(r, .015, .015, h); bar.set(V(-.09, 0, 0), V(0, .05, 0), V(.09, 0, 0)); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.024, .032, .034, 24), r, [s * .09, -.01, 0], h);
  }
  letter(g) {
    const t = canvasTex(256, 176, (c, w, h) => { c.fillStyle = '#f6ecd6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#cdbb98'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 4); c.lineTo(w / 2, h * .58); c.lineTo(w, 4); c.stroke(); c.fillStyle = '#c4473a'; c.beginPath(); c.moveTo(128, 118); c.bezierCurveTo(98, 96, 108, 74, 128, 90); c.bezierCurveTo(148, 74, 158, 96, 128, 118); c.fill(); });
    this.env = mesh(new THREE.BoxGeometry(.2, .1375, .005), [0, 1, 2, 3, 4, 5].map(i => mat('#fff', { map: i > 3 ? t : null, color: i > 3 ? '#fff' : '#f6ecd6', roughness: .9 })), [0, 0, 0], g);
  }
  // cfg = shot.props, sami = character, points = look targets (moved to follow props)
  update(cfg, t, T, sami, sm, points) {
    const ramp = v => Array.isArray(v) ? lerp(v[0], v[1], ease((t - v[2]) / v[3])) : v, held = sm && sm.hold;
    for (const n of PROPS) {
      const g = this.o[n], c = cfg && cfg[n]; g.visible = !!c || held === n; if (!g.visible) continue;
      g.scale.set(1, 1, 1); g.rotation.set(0, 0, 0); let y = 0;
      if (c) {
        const s = SPOTS[c.at]; g.position.set(...s.p); g.rotation.y = s.ry;
        if (c.enter !== undefined) { const u = (t - c.enter) / .42; if (u < 0) g.visible = false; else if (u < 1) { y = Math.sin(u * Math.PI) * .34 + (1 - u) * .05; g.scale.setScalar(lerp(.55, 1, ease(u * 1.6))); } else { const q = Math.exp(-(u - 1) * 3) * Math.cos((u - 1) * 9) * .14; g.scale.set(1 + q * .5, 1 - q, 1 + q * .5); } }
        if (c.shake !== undefined && t > c.shake) { const u = (t - c.shake) % .9, a = Math.exp(-u * 6) * Math.sin(u * 48); g.rotation.z = a * .09; y += Math.abs(a) * .02; }
        g.position.y += y; if (points[n]) points[n].copy(g.position).add(V(0, .2, 0));
      }
      if (n === 'cat') {
        const b = !(c && c.stare) && (T * .23 + .2) % 1 < .03; this.catEyes.forEach(e => e.scale.set(1, b ? .12 : 1, 1)); this.head.rotation.set(Math.sin(T * .7) * .06, Math.sin(T * .53) * .35 * (c && c.stare ? .08 : 1), Math.sin(T * .9) * .07);
        this.collar.visible = this.tag.visible = !(c && c.no_collar); const w = Math.sin(T * 1.7); this.tail.set(V(.05, .03, -.1), V(.2 + w * .02, .02, -.1), V(.19 + w * .04, .17 + w * .02, -.07));
      }
      if (n === 'box') { const o = c && c.open !== undefined ? ramp(c.open) : 0; this.lid.position.set(o * .3, .235 + Math.sin(o * Math.PI) * .22 - o * .2, -o * .06); this.lid.rotation.z = -o * 1.25; }
      if (n === 'cake') {
        const l = c && c.lit !== undefined ? ramp(c.lit) : 1; this.flame.visible = l > .05; this.flame.scale.set(.8 * l, (2 + Math.sin(T * 19) * .25) * l, .8 * l); this.flameL.intensity = l * (1.1 + Math.sin(T * 13) * .08);
        this.smoke.mesh.visible = l < .3 && Array.isArray(c.lit); if (this.smoke.mesh.visible) { const u = clamp((t - c.lit[2] - c.lit[3]) / 2.2); this.smoke.mesh.material.opacity = .45 * (1 - u); this.smoke.set(V(0, .2, 0), V(.05 * Math.sin(T * 2), .28 + u * .05, 0), V(.04 * Math.sin(T * 1.4 + 1), .3 + u * .3, 0)); }
      }
      if (n === 'phone') {
        this.handset.position.set(0, .135, 0); this.handset.rotation.set(0, 0, 0); if (c && c.ring !== undefined && t > c.ring && (t - c.ring) % 1.8 < 1) { g.rotation.z = Math.sin(T * 70) * .035; this.handset.position.y += Math.abs(Math.sin(T * 55)) * .012; }
        if (held === 'phone' && c) { const p = sami.root.localToWorld(sami.earR.clone()); g.updateMatrixWorld(true); this.handset.position.copy(g.worldToLocal(p)); this.handset.rotation.set(0, sami.root.rotation.y - g.rotation.y + Math.PI / 2 - .3, 1.35); }
      }
      if (n === 'letter') {
        if (held === 'letter') { g.position.copy(sami.root.localToWorld(V(0, sami.hipY + .47, .5))); g.rotation.set(-.35, sami.root.rotation.y + Math.PI, 0, 'YXZ'); g.scale.setScalar(1.25); }
        else { g.rotation.set(-Math.PI / 2 + .02, 0, SPOTS[c.at].ry + .25); g.position.y += .006; if (c.slide !== undefined) { const u = ease((t - c.slide) / .7); g.position.z = lerp(-1.75, SPOTS[c.at].p[2], u); } }
      }
    }
  }
}

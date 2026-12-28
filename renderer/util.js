import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const backOut = t => { t = clamp(t); const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
// 0 -> 1 -> 0 envelope for an action starting at t0 lasting d
export const env = (t, t0, d, ramp = 0.35) => ease((t - t0) / ramp) * (1 - ease((t - t0 - d + ramp) / ramp));
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
export function mesh(geo, m, pos = [0, 0, 0], parent, scale) {
  const o = new THREE.Mesh(geo, m); o.position.set(...pos); if (scale) o.scale.set(...scale);
  o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o;
}
export function rbox(w, h, d, r = .02) { // rounded box
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
  const b = Math.min(r * .6, d * .2);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 });
  g.translate(0, 0, -(d - 2 * b) / 2); return g;
}
export const lathe = (pts, n = 40) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0))).getPoints(40).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), n);

// A soft bendable tube (arms, legs, stems, mouth) driven by three points every frame.
export class Limb {
  constructor(material, r0, r1, parent, n = 18, m = 14) {
    this.n = n; this.m = m; this.r0 = r0; this.r1 = r1;
    const g = this.g = new THREE.BufferGeometry(), c = (n + 1) * (m + 1), idx = [], uv = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(c * 3), 3));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) uv.push(j / m, i / n);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(idx); this.mesh = mesh(g, material, [0, 0, 0], parent); this.mesh.frustumCulled = false; material.side = THREE.DoubleSide;
  }
  set(a, b, c) {
    const q = new THREE.QuadraticBezierCurve3(a, b, c), P = this.g.attributes.position, N = this.g.attributes.normal;
    let up = new THREE.Vector3(0, 0, 1); const T0 = q.getTangent(0); if (Math.abs(T0.dot(up)) > .9) up.set(1, 0, 0);
    for (let i = 0, k = 0; i <= this.n; i++) {
      const t = i / this.n, p = q.getPoint(t), T = q.getTangent(t);
      const X = up.clone().sub(T.clone().multiplyScalar(up.dot(T))).normalize(), Y = T.clone().cross(X); up = X;
      let r = lerp(this.r0, this.r1, t); const e = Math.min(t, 1 - t) * this.n; if (e < 1) r *= .82 + .18 * e;
      for (let j = 0; j <= this.m; j++, k++) {
        const an = j / this.m * Math.PI * 2, n = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Y, Math.sin(an));
        N.setXYZ(k, n.x, n.y, n.z); P.setXYZ(k, p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}

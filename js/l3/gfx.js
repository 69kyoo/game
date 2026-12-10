// =====================================================================
//  APEX UDVAR 3D — közös Three.js segédek: anyag-gyorsítótár, doboz,
//  geometria-összefűzés (kevesebb rajzolási hívás).
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// nem indexelt geometriák összefűzése (pozíció, normális, uv) — statikus világ egyetlen pufferbe
export function mergeGeometries(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const hasCol = list.every(g => g.attributes.color), col = hasCol ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of list) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); if (col) col.set(g.attributes.color.array, o * 3); o += c; }
  const out = new THREE.BufferGeometry();
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}

// anyag-gyorsítótár: azonos szín + beállítás → ugyanaz az anyag (a bezáráskor ürítjük)
const mats = new Map();
export const lam = (color, extra = {}) => {
  const k = color + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, flatShading: true, ...extra }));
  return mats.get(k);
};
export const clearMaterialCache = () => mats.clear();

export const box = (w, h, d, color, extra) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color, extra)); m.castShadow = true; m.receiveShadow = true; return m; };
export const nearest = t => { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; };

// egy csoport közvetlen gyerek-hálóinak összevonása anyagonként (a csoport saját terében)
export function mergeChildren(g) {
  const buckets = new Map();
  for (const c of g.children) {
    if (!c.isMesh || c.children.length || Array.isArray(c.material)) continue;
    const k = c.material.uuid + (c.castShadow ? 'c' : '');
    if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(c);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(c => { c.updateMatrix(); const q = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a); return q.applyMatrix4(c.matrix); });
    const m = new THREE.Mesh(mergeGeometries(geos), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    for (const q of geos) q.dispose();
    for (const c of list) { g.remove(c); c.geometry.dispose(); }
    g.add(m);
  }
}

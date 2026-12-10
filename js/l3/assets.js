// =====================================================================
//  APEX UDVAR 3D — GLB modellek betöltése és előkészítése.
//
//  A modellek az assets/models/ mappában vannak (Quaternius, CC0 licenc:
//  szabadon használható, átírható, kereskedelmi célra is). Ha egy fájl nem
//  töltődik be, a játék a régi, kódból épített modellt használja helyette,
//  így a játék soha nem áll meg egy hiányzó fájl miatt.
//
//  Új modell hozzáadása: tedd a .glb-t az assets/models/ mappába, írd be a
//  LIST-be, és a models.js-ben használd a cloneAsset('név') hívással.
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = new URL('../../assets/models/', import.meta.url).href;
export const LIST = [
  'soldier', 'hazmat', 'enemy',                                   // animált szereplők (17 mozdulat)
  'pistol', 'smg', 'shotgun', 'rocket',                           // fegyverek
  'barrel', 'health', 'crate', 'boxes', 'pallet', 'cone', 'dumpster', 'tires', 'sacks', 'barrier',
  'streetlight', 'tree1', 'tree2', 'tree3', 'tree4',              // környezet
];

// fegyverek egységes helyzetbe: cső a +X felé, teteje +Y, a markolat teteje az origóban,
// hossz (méter) és markolat helye a teljes hossz és magasság arányában (hátulról / alulról)
const GUNS = {
  pistol:  { len: .5,  grip: [.16, .56] },
  smg:     { len: .76, grip: [.15, .56] },
  shotgun: { len: 1.32, grip: [.38, .42] },
  rocket:  { len: 1.12, grip: [.42, .3] },
};

const store = new Map();
let loading = null;
export const assetsReady = () => !!loading && store.size === LIST.length;
export const hasAsset = n => !!store.get(n);

export function loadAssets(onProgress = () => { }) {
  if (loading) return loading;
  const loader = new GLTFLoader();
  let done = 0;
  const one = n => loader.loadAsync(BASE + n + '.glb')
    .then(g => { prep(n, g); store.set(n, g); })
    .catch(e => { console.warn('[assets] nem sikerült:', n, e?.message || e); store.set(n, null); })
    .finally(() => onProgress(++done / LIST.length));
  // időkorlát: ha a hálózat nagyon lassú, a hiányzók helyett a régi modellek jönnek
  const timeout = new Promise(r => setTimeout(r, 30000));
  loading = Promise.race([Promise.all(LIST.map(one)), timeout]).then(() => { for (const n of LIST) if (!store.has(n)) store.set(n, null); });
  return loading;
}

function prep(n, g) {
  const s = g.scene;
  s.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    for (const m of [].concat(o.material)) { m.roughness = Math.max(m.roughness ?? 1, .45); m.metalness = Math.min(m.metalness ?? 0, .6); }
  });
  if (GUNS[n]) {
    const c = GUNS[n], wrap = new THREE.Group();
    s.rotation.y = Math.PI;                      // a Quaternius fegyverek csöve −X felé néz
    s.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(s), sz = b.getSize(new THREE.Vector3());
    s.scale.multiplyScalar(c.len / sz.x); s.updateMatrixWorld(true);
    b = new THREE.Box3().setFromObject(s); sz = b.getSize(new THREE.Vector3());
    s.position.set(-(b.min.x + sz.x * c.grip[0]), -(b.min.y + sz.y * c.grip[1]), -(b.min.z + sz.z / 2));
    wrap.add(s); wrap.userData.muzzleX = b.max.x + s.position.x;
    // fegyverfém: kissé fényesebb, de nem tükör (a világos szobafény ne fakítsa ki)
    s.traverse(o => { if (o.isMesh) { o.castShadow = false; for (const m of [].concat(o.material)) { m.roughness = .5; m.metalness = .35; m.color.multiplyScalar(.75); } } });
    g.scene = wrap;
  }
}

// önálló másolat (csontvázas modellnél a csontokkal együtt); null, ha nincs ilyen modell
export function cloneAsset(n) {
  const g = store.get(n); if (!g) return null;
  const c = SkeletonUtils.clone(g.scene); c.userData = { ...g.scene.userData, glb: n };
  return c;
}
export const assetClips = n => store.get(n)?.animations || [];

// méretezés: a modell magassága (vagy a megadott tengely mentén mért mérete) legyen `size` méter,
// a talppontja az origóba
export function fitAsset(obj, size, axis = 'y', ground = true) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj), sz = b.getSize(new THREE.Vector3());
  const k = size / (sz[axis] || 1); obj.scale.multiplyScalar(k);
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj), c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; if (ground) obj.position.y -= b2.min.y;
  const wrap = new THREE.Group(); wrap.add(obj); wrap.userData = obj.userData;
  return wrap;
}

// pontosan egy megadott dobozba illesztés (szélesség, magasság, mélység) — pl. a fedezék-láda
// ütközési méretére, hogy a látvány és a játékmenet egyezzen
export function fitToBox(obj, w, h, d) {
  obj.updateMatrixWorld(true);
  const sz = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
  obj.scale.multiply(new THREE.Vector3(w / (sz.x || 1), h / (sz.y || 1), d / (sz.z || 1)));
  return fitAsset(obj, h);
}

// példányosított változat (sok azonos tárgy, pl. fák): a modell minden hálójából egy InstancedMesh,
// a geometria a modell saját terébe sütve, 1 méter magasra normálva. makeMat(eredetiAnyag) cserélheti az anyagot.
export function instancedFromAsset(n, count, makeMat = m => m) {
  const src = cloneAsset(n); if (!src) return null;
  const root = fitAsset(src, 1); root.updateMatrixWorld(true);
  const out = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const im = new THREE.InstancedMesh(g, makeMat(o.material), count);
    im.castShadow = true; im.receiveShadow = true; out.push(im);
  });
  return out;
}

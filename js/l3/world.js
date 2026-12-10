// =====================================================================
//  APEX UDVAR 3D — a statikus világ felépítése: égbolt, talaj, épületek,
//  fedezékek, fák, lámpák, kerítés, kellékek. A végén az álló geometriát
//  anyagonként összevonja (kevesebb rajzolási hívás).
//  Visszaadja azokat az elemeket, amiket a játék futás közben változtat
//  (napszak, hó, szél, éjjeli ablakok, lámpafények…).
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { W, H, BUILDINGS, TREES, LAMPS, BOARD, buildGround, rng } from '../lobby.js';
import { S, TAU, HEIGHT, COVER } from './config.js';
import { cloneAsset, fitAsset, fitToBox, instancedFromAsset } from './assets.js';
import { lam, box, mergeChildren, mergeGeometries } from './gfx.js';
import { buildBuilding, labelTex } from './models.js';

export function buildWorld(scene) {
  // ---------- égbolt (színátmenetes kupola) + felhők + nap + csillagok + hó ----------
  const skyGeo = new THREE.SphereGeometry(800, 16, 10);
  skyGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1; scene.add(sky);
  function paintSky(top, mid, bottom) {
    const pos = skyGeo.attributes.position, colA = skyGeo.attributes.color, a = new THREE.Color(top), b = new THREE.Color(mid), c = new THREE.Color(bottom), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 800; if (y > 0) t.copy(b).lerp(a, Math.pow(y, .6)); else t.copy(b).lerp(c, Math.min(1, -y * 4)); colA.setXYZ(i, t.r, t.g, t.b); }
    colA.needsUpdate = true;
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, fog: false });
  const clouds = [], cr = rng(5);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 3 + Math.floor(cr() * 3); k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + cr() * 4, 0), cloudMat); m.position.set(k * 5 - 6, cr() * 2, cr() * 4 - 2); m.scale.y = .6; g.add(m); }
    mergeChildren(g); g.position.set(-150 + cr() * 560, 75 + cr() * 25, -150 + cr() * 480); scene.add(g); clouds.push(g);
  }
  const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshBasicMaterial({ color: 0xfff1c8, fog: false, depthWrite: false, toneMapped: false }));
  const sunHalo = new THREE.Mesh(new THREE.CircleGeometry(70, 24), new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false, depthWrite: false, transparent: true, opacity: .18, toneMapped: false }));
  sunDisk.renderOrder = sunHalo.renderOrder = -1; scene.add(sunHalo, sunDisk);
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) { const a = Math.random() * TAU, y = .08 + Math.random() * .92, r = Math.sqrt(1 - y * y); starPos.set([Math.cos(a) * r * 700, y * 700, Math.sin(a) * r * 700], i * 3); }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: .9 }));
  stars.renderOrder = -1; scene.add(stars);
  const SNOW_N = 1600, snowPos = new Float32Array(SNOW_N * 3);
  for (let i = 0; i < SNOW_N; i++) snowPos.set([(Math.random() - .5) * 90, Math.random() * 40, (Math.random() - .5) * 90], i * 3);
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: .9, depthWrite: false }));
  snow.frustumCulled = false; scene.add(snow);

  // innentől minden álló tárgy: a végén összevonjuk őket
  const STATIC_START = scene.children.length;

  // ---------- távoli dombok és városszél ----------
  const hillR = rng(21);
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * TAU, d = 230 + hillR() * 90, s = 30 + hillR() * 50;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), lam([0x4a7a3a, 0x3f6a2e, 0x5b8a46][i % 3]));
    m.position.set(W * S / 2 + Math.cos(a) * d, -s * .45, H * S / 2 + Math.sin(a) * d); m.scale.y = .55; m.rotation.y = hillR() * 3; scene.add(m);
  }
  for (let i = 0; i < 22; i++) {
    const a = -.4 + i / 22 * 1.6, d = 175 + hillR() * 30, h = 15 + hillR() * 35;
    const m = box(10 + hillR() * 12, h, 10 + hillR() * 12, [0x8592a0, 0x9aa5b1, 0x76838f][i % 3]); m.castShadow = false;
    m.position.set(W * S / 2 + Math.cos(a - Math.PI / 2) * d * 1.3, h / 2, H * S / 2 + Math.sin(a - Math.PI / 2) * d); scene.add(m);
  }

  // ---------- talaj: a 2D-s udvar térképe textúrának ----------
  const groundCanvas = buildGround(true);
  const gctx = groundCanvas.getContext('2d');
  const gtex = new THREE.CanvasTexture(groundCanvas); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * S, H * S), new THREE.MeshStandardMaterial({ map: gtex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W * S / 2, 0, H * S / 2); ground.receiveShadow = true; scene.add(ground);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), lam(0x3f6a2e)); outside.rotation.x = -Math.PI / 2; outside.position.set(W * S / 2, -.05, H * S / 2); outside.receiveShadow = true; scene.add(outside);

  // ---------- épületek ----------
  const windowMats = [], chimneys = [], fans = [], blinks = [];
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff });
  const snowCaps = BUILDINGS.map(b => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w * S - .5, b.h * S - .5), snowCapMat); m.rotation.x = -Math.PI / 2; m.position.set((b.x + b.w / 2) * S, HEIGHT[b.kind] + .51, (b.y + b.h / 2) * S); m.receiveShadow = true; scene.add(m); return m; });
  BUILDINGS.forEach((b, i) => { const m = buildBuilding(b, i, windowMats); scene.add(m); if (m.userData.chimneys) chimneys.push(...m.userData.chimneys); if (m.userData.fan) fans.push(m.userData.fan); if (m.userData.blink) blinks.push(m.userData.blink); });

  // ---------- fedezékek: konténerek, ládák, raklapok, víztorony ----------
  for (const c of COVER) {
    const x = (c.x + c.w / 2) * S, z = (c.y + c.h / 2) * S, w = c.w * S, d = c.h * S;
    if (c.kind === 'tower') {
      for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.25, .35, 16, 5), lam(0x5d656b)); l.position.set(x + lx, 8, z + lz); l.castShadow = true; scene.add(l); }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 6, 10), lam(0xd9dde0)); tank.position.set(x, 19, z); tank.castShadow = true; scene.add(tank);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(5.05, 5.05, 1.2, 10), lam(0x3a9d5d)); stripe.position.set(x, 19.4, z); scene.add(stripe);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 2.6, 10), lam(0x8a959c)); roof.position.set(x, 23.3, z); roof.castShadow = true; scene.add(roof);
      continue;
    }
    // láda: valódi GLB modell pontosan az ütközési dobozba illesztve
    const crateGlb = c.kind === 'crate' && cloneAsset('crate');
    if (crateGlb) { const cm = fitToBox(crateGlb, w, c.h3, d); cm.position.set(x, 0, z); scene.add(cm); continue; }
    const m = box(w, c.h3, d, c.color); m.position.set(x, c.h3 / 2, z); scene.add(m);
    if (c.kind === 'container') {
      const ribs = Math.floor(Math.max(w, d) / 1.2), rc = new THREE.Color(c.color).multiplyScalar(.75).getHex();
      for (let i = 1; i < ribs; i++) { const r = box(w > d ? .12 : w + .1, c.h3 - .3, w > d ? d + .1 : .12, rc); r.castShadow = false; if (w > d) r.position.set(x - w / 2 + i * w / ribs, c.h3 / 2, z); else r.position.set(x, c.h3 / 2, z - d / 2 + i * d / ribs); scene.add(r); }
      const lid = box(w + .15, .15, d + .15, new THREE.Color(c.color).multiplyScalar(.8).getHex()); lid.position.set(x, c.h3, z); scene.add(lid);
    } else if (c.kind === 'crate') {
      const fr = box(w + .05, .16, d + .05, 0x7a5a30); fr.position.set(x, c.h3 - .1, z); scene.add(fr);
      const fr2 = fr.clone(); fr2.position.y = .1; scene.add(fr2);
    } else if (c.kind === 'pallet') {
      for (let y = .4; y < c.h3; y += .8) { const s = box(w + .05, .12, d + .05, 0x7a5a30); s.position.set(x, y, z); scene.add(s); }
    }
  }

  // ---------- szél: a lombok és fűcsomók csúcsai finoman ringanak ----------
  // (csak a csúcsárnyalóban, CPU-költség nélkül)
  const windU = { value: 0 }, windOn = { value: 1 };
  function windMat(color, amp) {
    const m = new THREE.MeshStandardMaterial({ color, flatShading: true });
    m.onBeforeCompile = sh => {
      sh.uniforms.uWindT = windU; sh.uniforms.uWindOn = windOn;
      sh.vertexShader = 'uniform float uWindT; uniform float uWindOn;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 wp = instanceMatrix[3].xz;
        #else
          vec2 wp = vec2(0.0);
        #endif
        float wk = max(0.0, position.y + 0.5) * ${amp.toFixed(3)} * uWindOn;
        transformed.x += sin(uWindT * 1.6 + wp.x * 0.35 + wp.y * 0.21) * wk;
        transformed.z += cos(uWindT * 1.2 + wp.x * 0.17 + wp.y * 0.31) * wk * 0.6;`);
    };
    return m;
  }

  // ---------- fák (példányosítva) ----------
  const dummy = new THREE.Object3D();
  // valódi GLB fák (4 fajta), szélben ringó lombbal; ha nem töltődtek be, a régi fák jönnek
  const glbTrees = ['tree1', 'tree2', 'tree3', 'tree4'].map((n, k) => instancedFromAsset(n, Math.ceil((TREES.length - k) / 4), om => {
    if (!/green/i.test(om.name)) return om;
    const wm = windMat(om.color.getHex(), .022); wm.flatShading = true; return wm;
  }));
  if (glbTrees.every(Boolean)) {
    const tr = rng(11), used = [0, 0, 0, 0];
    TREES.forEach((t, i) => {
      const k = i % 4, j = used[k]++, r = t.r * S;
      dummy.position.set(t.x * S, 0, t.y * S); dummy.rotation.set(0, tr() * TAU, 0);
      dummy.scale.setScalar(5.2 + r * 1.6 + tr() * 1.2); dummy.updateMatrix();
      const c = new THREE.Color().setHSL(.0, 0, .85 + tr() * .3);
      for (const im of glbTrees[k]) { im.setMatrixAt(j, dummy.matrix); im.setColorAt(j, c); }
    });
    for (const list of glbTrees) for (const im of list) scene.add(im);
  } else {
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, .5, 2.6, 6), lam(0x6b4a2f), TREES.length);
  const leafMat = windMat(0xffffff, .07);
  const leaves1 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, TREES.length);
  const leaves2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, TREES.length);
  const tr = rng(11), greens = [0x3b7033, 0x4b8a3e, 0x5aa04a, 0x2f5d2a];
  TREES.forEach((t, i) => {
    const x = t.x * S, z = t.y * S, r = t.r * S;
    dummy.position.set(x, 1.3, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 3.4, z); dummy.rotation.set(tr(), tr() * 3, tr()); dummy.scale.setScalar(r * 1.25); dummy.updateMatrix(); leaves1.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x + .3, 5, z - .2); dummy.scale.setScalar(r * .85); dummy.updateMatrix(); leaves2.setMatrixAt(i, dummy.matrix);
    leaves1.setColorAt(i, new THREE.Color(greens[i % 4])); leaves2.setColorAt(i, new THREE.Color(greens[(i + 1) % 4]));
  });
  for (const m of [trunks, leaves1, leaves2]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  }
  // ---------- díszletek a fedezékek körül (nem akadályoznak: csak látvány) ----------
  {
    const dr = rng(5), kinds = [['tires', .9], ['cone', .9], ['boxes', .9], ['pallet', .25], ['tires', .9], ['cone', .9]];
    for (const c of COVER) {
      if (c.kind === 'tower') continue;
      const cx = (c.x + c.w / 2) * S, cz = (c.y + c.h / 2) * S, hw = c.w * S / 2, hd = c.h * S / 2;
      for (let n = 0; n < 2; n++) {
        const [name, size] = kinds[Math.floor(dr() * kinds.length)], src = cloneAsset(name); if (!src) continue;
        const o = fitAsset(src, size, name === 'pallet' ? 'y' : 'y');
        const side = Math.floor(dr() * 4), t = dr() * 2 - 1;
        const ox = side < 2 ? (side ? 1 : -1) * (hw + 1.1) : t * hw, oz = side < 2 ? t * hd : (side === 2 ? 1 : -1) * (hd + 1.1);
        o.position.set(cx + ox, 0, cz + oz); o.rotation.y = dr() * TAU; scene.add(o);
      }
    }
  }
  // fűcsomók csak a füvön
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(.25, .7, 4), windMat(0x5f9a45, .22), 600);
  {
    const img = gctx.getImageData(0, 0, W, H).data, r = rng(77); let n = 0;
    for (let i = 0; i < 4000 && n < 600; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * H), o = (y * W + x) * 4;
      if (img[o + 1] > img[o] + 20 && img[o + 1] > img[o + 2] + 20) { dummy.position.set(x * S, .3, y * S); dummy.rotation.set(0, r() * 3, (r() - .5) * .4); dummy.scale.setScalar(.6 + r() * .8); dummy.updateMatrix(); tufts.setMatrixAt(n++, dummy.matrix); }
    }
    tufts.count = n;
  }
  scene.add(tufts);

  // ---------- lámpák ----------
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .16, 6, 5), lam(0x2b2f33), LAMPS.length);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd27a, emissiveIntensity: 0 });
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .25, .5), lampMat, LAMPS.length);
  LAMPS.forEach((l, i) => {
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.position.set(l.x * S, 3, l.y * S); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(l.x * S, 6, l.y * S); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
  });
  poles.castShadow = true; scene.add(poles, heads);
  // csak a játékoshoz legközelebbi 6 lámpa világít valódi fénnyel (a játék rendezi őket)
  const lampLights = Array.from({ length: 6 }, () => { const p = new THREE.PointLight(0xffc878, 0, 26, 1); scene.add(p); return p; });

  // ---------- kerítés ----------
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 2, .3), lam(0x2b2f33), 200);
  let pn = 0;
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  for (let x = 0; x <= W * S && pn < 200; x += 6) for (const z of [.4, H * S - .4]) { dummy.position.set(x, 1, z); dummy.updateMatrix(); posts.setMatrixAt(pn++, dummy.matrix); }
  for (let z = 6; z < H * S && pn < 200; z += 6) for (const x of [.4, W * S - .4]) { dummy.position.set(x, 1, z); dummy.updateMatrix(); posts.setMatrixAt(pn++, dummy.matrix); }
  posts.count = pn; scene.add(posts);
  for (const [x, z, w, d] of [[W * S / 2, .4, W * S, .08], [W * S / 2, H * S - .4, W * S, .08], [.4, H * S / 2, .08, H * S], [W * S - .4, H * S / 2, .08, H * S]])
    for (const y of [.8, 1.7]) { const r = box(w, .08, d, 0x6b7277); r.position.set(x, y, z); r.castShadow = false; scene.add(r); }

  // ---------- napernyők, sorompó, hirdetőtábla ----------
  for (const [x, y, col] of [[2200, 1000, 0xe74c3c], [2290, 1000, 0xf1c40f], [2380, 1000, 0x27ae60], [2200, 1250, 0x2e86de]]) {
    const pole = box(.12, 2.6, .12, 0xdddddd); pole.position.set(x * S, 1.3, y * S); scene.add(pole);
    const um = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1, 8), lam(col)); um.position.set(x * S, 2.9, y * S); um.castShadow = true; scene.add(um);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .08, 8), lam(0xffffff)); tb.position.set(x * S, .9, y * S); scene.add(tb);
  }
  const barrier = box(.2, .2, 6, 0xd32f2f); barrier.position.set(245.4, 1.2, 87); scene.add(barrier);
  const bpost = box(.4, 1.4, .4, 0x333333); bpost.position.set(245.4, .7, 90.2); scene.add(bpost);
  const board = new THREE.Group();
  const bb = box(3, 2, .2, 0x5b3a1e); bb.position.y = 2; board.add(bb);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({ map: labelTex('HÍREK', 260, 160, '#3a2a1e') })); paper.position.set(0, 2, .11); paper.material.color.set(0xf4ead2); board.add(paper);
  for (const x of [-1.2, 1.2]) { const l = box(.15, 1.2, .15, 0x5b3a1e); l.position.set(x, .6, 0); board.add(l); }
  board.position.set(BOARD.x * S, 0, BOARD.y * S); scene.add(board);

  // ---------- statikus geometria összevonása (anyagonként egy rajzolási hívás) ----------
  {
    const skip = new Set([...fans, ...blinks, ...snowCaps]);
    const roots = scene.children.slice(STATIC_START).filter(o => !o.isLight && !o.isPoints && !o.isInstancedMesh && !snowCaps.includes(o));
    scene.updateMatrixWorld(true);
    const buckets = new Map(), victims = [];
    for (const r of roots) r.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || skip.has(o) || !o.visible) return;
      if (!o.geometry.attributes.uv || !o.geometry.attributes.normal) return;
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      g.clearGroups(); g.applyMatrix4(o.matrixWorld);
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
      buckets.get(key).list.push(g); victims.push(o);
    });
    for (const b of buckets.values()) {
      if (b.list.length < 2) { b.list[0].dispose(); b.list.length = 0; continue; }
      const merged = mergeGeometries(b.list); if (!merged) continue;
      const m = new THREE.Mesh(merged, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.matrixAutoUpdate = false; scene.add(m);
      for (const g of b.list) g.dispose();
      b.merged = true;
    }
    for (const o of victims) {
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
      const b = buckets.get(key); if (!b?.merged) continue;
      o.parent.remove(o); o.geometry.dispose();
    }
  }

  return {
    sky, paintSky, cloudMat, clouds, sunDisk, sunHalo, stars,
    snow, snowGeo, SNOW_N, snowCaps, snowCapMat,
    groundCanvas, windowMats, chimneys, fans, blinks,
    windU, windOn, lampMat, lampLights,
  };
}

// =====================================================================
//  APEX UDVAR 3D — modellek.
//  Minden, ami a játékban „tárgy”: épületek, fegyverek, emberek, járművek,
//  robotok, hordók, rakéták, galambok. Jelenleg egyszerű dobozokból és
//  hengerekből épülnek; ez az a réteg, amit később valódi (Blenderből
//  exportált, GLB) modellekre lehet cserélni úgy, hogy a játékmenet nem változik.
//  Szerződés: a buildPerson / buildVehicle / buildRobot által visszaadott
//  csoport userData-ja az, amit a játék animál (lábak, karok, kerekek…).
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { VT, rng } from '../lobby.js';
import { S, HEIGHT, PALETTE } from './config.js';
import { cloneAsset, assetClips, fitAsset } from './assets.js';
import { lam, box, nearest, mergeChildren, mergeGeometries } from './gfx.js';

// ---------------------------------------------------------------- ÉPÜLETEK
// homlokzat-textúra (szín + éjjel világító ablakok), pixeles stílusban
function facade(w, h, kind, seed, front) {
  const r = rng(seed), px = 8, cw = Math.max(16, Math.round(w * px)), ch = Math.max(16, Math.round(h * px));
  const c = document.createElement('canvas'), e = document.createElement('canvas');
  c.width = e.width = cw; c.height = e.height = ch;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  const base = { office: '#c9ced3', canteen: '#d8b48c', factory: '#9fb0a6', warehouse: '#b9a585', kiosk: '#f2e6d0', guard: '#c2c9cf' }[kind];
  g.fillStyle = base; g.fillRect(0, 0, cw, ch); ge.fillStyle = '#000'; ge.fillRect(0, 0, cw, ch);
  for (let i = 0; i < cw * ch / 40; i++) { g.fillStyle = `rgba(0,0,0,${r() * .05})`; g.fillRect(r() * cw, r() * ch, 2, 2); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, cw, px * .6);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, ch - px * .5, cw, px * .5);
  if (kind === 'warehouse' && front) {
    for (let x = 3; x < w - 6; x += 11) {
      g.fillStyle = '#5b5f63'; g.fillRect(x * px, ch - 7 * px, 7 * px, 7 * px);
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < 7; y += .7) g.fillRect(x * px, ch - (7 - y) * px, 7 * px, 2);
      g.fillStyle = '#e0b020'; g.fillRect(x * px, ch - 7.4 * px, 7 * px, .4 * px);
      ge.fillStyle = '#4a3a10'; ge.fillRect(x * px, ch - 7.4 * px, 7 * px, .4 * px);
    }
    return [nearest(new THREE.CanvasTexture(c)), nearest(new THREE.CanvasTexture(e))];
  }
  const floor = kind === 'factory' ? 6 : kind === 'warehouse' ? 5 : 3, ww = kind === 'office' ? 1.6 : 1.4, step = kind === 'office' ? 2.2 : 3;
  for (let y = 1.2; y < h - 1.4; y += floor) for (let x = 1; x < w - 1.6; x += step) {
    const wy = ch - (y + 1.3) * px;
    g.fillStyle = '#2b3d4f'; g.fillRect(x * px, wy, ww * px, 1.3 * px);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * px, wy, ww * px * .35, 1.3 * px);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x * px - 1, wy + 1.3 * px, ww * px + 2, 2);
    if (r() < .5) { ge.fillStyle = r() < .7 ? '#ffd27a' : '#bfe3ff'; ge.fillRect(x * px, wy, ww * px, 1.3 * px); }
  }
  if (front && (kind === 'office' || kind === 'canteen' || kind === 'guard')) {
    const dx = w / 2 - 1; g.fillStyle = '#3a2a1e'; g.fillRect(dx * px, ch - 2.4 * px, 2 * px, 2.4 * px);
    ge.fillStyle = '#7a5a30'; ge.fillRect(dx * px, ch - 2.4 * px, 2 * px, 2.4 * px);
  }
  return [nearest(new THREE.CanvasTexture(c)), nearest(new THREE.CanvasTexture(e))];
}
// felirat-textúra (épületnevek a tetőn, hirdetőtábla)
export function labelTex(text, w, h, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.min(c.height * .6, 900 / Math.max(3, text.length))}px "Chakra Petch", sans-serif`; g.fillText(text, 256, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// egy épület a 2D-s alaprajz alapján; a windowMats listába kerülnek az éjjel világító anyagok
export function buildBuilding(b, i, windowMats) {
  const w = b.w * S, d = b.h * S, h = HEIGHT[b.kind], grp = new THREE.Group();
  const [fT, fE] = facade(w, h, b.kind, i * 7 + 1, true), [bT, bE] = facade(w, h, b.kind, i * 7 + 2, false), [sT, sE] = facade(d, h, b.kind, i * 7 + 3, false);
  const mk = (map, emissiveMap) => { const m = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0 }); windowMats.push(m); return m; };
  const roof = new THREE.MeshStandardMaterial({ color: b.roof });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mk(sT, sE), mk(sT, sE), roof, roof, mk(fT, fE), mk(bT, bE)]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; grp.add(body);
  const rim = box(w + .4, .5, d + .4, new THREE.Color(b.roof).multiplyScalar(.7).getHex()); rim.position.y = h + .25; grp.add(rim);
  const top = box(w - .4, .2, d - .4, b.roof); top.position.y = h + .4; grp.add(top);
  if (b.kind === 'factory') {
    for (let x = -w / 2 + 4; x < w / 2 - 3; x += 7) {
      const st = box(.4, 3.2, d - 4, 0x8fb3c4); st.position.set(x, h + 1.6, 0); st.rotation.z = .55; grp.add(st);
      const bk = box(.3, 2.4, d - 4, 0x55655c); bk.position.set(x + 1.1, h + 1.2, 0); grp.add(bk);
    }
    for (const [cx, cz] of [[w / 2 - 6, -d / 2 + 6], [w / 2 - 12, -d / 2 + 6]]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 12, 8), lam(0x8a6d5a)); ch.position.set(cx, h + 6, cz); ch.castShadow = true; grp.add(ch);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, .8, 8), lam(0xd9534f)); band.position.set(cx, h + 10.5, cz); grp.add(band);
      grp.userData.chimneys = (grp.userData.chimneys || []).concat([[b.x * S + w / 2 + cx, h + 12.2, b.y * S + d / 2 + cz]]);
    }
  } else if (b.kind === 'office') {
    const ac = box(4, 1.6, 3, 0x9aa3a8); ac.position.set(w / 2 - 4, h + 1.2, d / 2 - 4); grp.add(ac);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .2, 6), lam(0x444b50)); fan.position.set(w / 2 - 4, h + 2.1, d / 2 - 4); grp.add(fan); grp.userData.fan = fan;
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 6, 4), lam(0x666666)); ant.position.set(-w / 2 + 3, h + 3.4, -d / 2 + 3); grp.add(ant);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .4), new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff2020, emissiveIntensity: 1 })); tip.position.set(-w / 2 + 3, h + 6.5, -d / 2 + 3); grp.add(tip); grp.userData.blink = tip;
  } else if (b.kind === 'kiosk') {
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d');
    for (let x = 0; x < 64; x += 8) { g.fillStyle = x / 8 % 2 ? '#ffffff' : '#c0392b'; g.fillRect(x, 0, 8, 8); }
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, .2, 2.2), new THREE.MeshStandardMaterial({ map: nearest(new THREE.CanvasTexture(c)) }));
    aw.position.set(0, h - .4, d / 2 + .9); aw.rotation.x = .35; aw.castShadow = true; grp.add(aw);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.9, .6, 1.4, 8), lam(0xffffff)); cup.position.set(0, h + 1.2, 0); grp.add(cup);
    const cof = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .1, 8), lam(0x5a3420)); cof.position.set(0, h + 1.9, 0); grp.add(cof);
  }
  if (w > 6) {
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 2, b.name.length * 4.5), Math.min(d - 2, 6)), new THREE.MeshBasicMaterial({ map: labelTex(b.name, 512, 120, 'rgba(255,255,255,.55)'), transparent: true, depthWrite: false }));
    lbl.rotation.x = -Math.PI / 2; lbl.position.set(0, h + .52, 0); grp.add(lbl);
  }
  grp.position.set(b.x * S + w / 2, 0, b.y * S + d / 2);
  return grp;
}

// ---------------------------------------------------------------- FEGYVEREK
// fegyvermodell (harmadik személyű kézben, felvehető tárgyként és a belső nézetben is)
export function gunModel(id) {
  const glb = cloneAsset(id); if (glb) return glb;   // valódi GLB fegyver, ha betöltődött
  const g = new THREE.Group();
  const add = (w, h, d, c, x, y, z, rz = 0) => { const m = box(w, h, d, c); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = false; g.add(m); return m; };
  if (id === 'wrench') { add(.75, .1, .1, 0x9aa0a6, .3, 0, 0); add(.14, .34, .12, 0x9aa0a6, .7, .06, 0); add(.14, .1, .12, 0x9aa0a6, .62, .2, 0); add(.3, .14, .14, 0xc0392b, 0, 0, 0); }
  else if (id === 'pistol') { add(.5, .15, .1, 0x2b2b2b, .15, .06, 0); add(.13, .28, .1, 0x1a1a1a, -.02, -.1, 0, .25); }
  else if (id === 'smg') { add(.8, .18, .12, 0x2b2b2b, .25, .06, 0); add(.12, .34, .09, 0x1a1a1a, .3, -.18, 0); add(.3, .06, .06, 0x111111, .78, .08, 0); add(.12, .25, .1, 0x1a1a1a, 0, -.12, 0, .3); }
  else if (id === 'shotgun') { add(1.2, .1, .1, 0x333333, .45, .08, 0); add(.5, .17, .12, 0x7a4a24, -.25, 0, 0, -.15); add(.32, .13, .15, 0x5a3a1a, .45, -.04, 0); }
  else if (id === 'rocket') {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, 1.5, 8), lam(0x4f6b3a)); t.rotation.z = Math.PI / 2; t.position.set(.25, .2, 0); g.add(t);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.15, .35, 8), lam(0xc0392b)); tip.rotation.z = -Math.PI / 2; tip.position.set(1.15, .2, 0); g.add(tip);
    add(.12, .25, .1, 0x222222, 0, -.05, 0);
  }
  return g;
}

// ---------------------------------------------------------------- SZEREPLŐK
// dolgozó (saját és távoli játékos). userData: legs, arms, holder (fegyver helye), head, body3
export function buildPerson(color, hat) {
  const ap = animatedPerson(color, hat); if (ap) return ap;   // valódi, csontvázas GLB szereplő
  const g = new THREE.Group(), legs = [], arms = [];
  const body3 = new THREE.Group(); g.add(body3);
  for (const z of [-.24, .24]) { const l = box(.34, .9, .32, PALETTE.pants); l.geometry.translate(0, -.45, 0); l.position.set(0, .9, z); g.add(l); legs.push(l); }
  const col = new THREE.Color(color).getHex();
  const body = box(.55, .9, .9, col); body.position.y = 1.35; body3.add(body);
  const vest = box(.57, .14, .92, 0xf2f2f2); vest.position.y = 1.4; body3.add(vest);
  for (const z of [-.56, .56]) { const a = box(.26, .8, .24, col); a.geometry.translate(0, -.36, 0); a.position.set(0, 1.75, z); body3.add(a); arms.push(a); }
  const head = new THREE.Group(); head.position.y = 2.12; body3.add(head);
  head.add(box(.6, .6, .6, PALETTE.skin));
  for (const z of [-.14, .14]) { const e = box(.05, .1, .1, 0x1d2327); e.position.set(.31, .06, z); head.add(e); }
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(.38, .42, .26, 8), lam(new THREE.Color(hat).getHex())); helm.position.y = .41; helm.castShadow = true; head.add(helm);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .06, 8), lam(new THREE.Color(hat).getHex())); brim.position.set(.08, .3, 0); head.add(brim);
  const holder = new THREE.Group(); holder.position.set(0, -.74, 0); holder.rotation.z = -Math.PI / 2; arms[1].add(holder);
  g.userData = { legs, arms, holder, head, body3, gun: null, gunId: '' };
  return g;
}
// fegyver a dolgozó kezébe (csak akkor épít újat, ha változott)
export function setGun(person, id) {
  const u = person.userData; id = id || '';
  if (u.gunId === id) return;
  if (u.anim) {   // animált szereplő: a kezében lévő GLB fegyverek közül a megfelelő látszik
    for (const k in u.weapons) u.weapons[k].visible = false;
    const w = u.weapons[CHAR_GUN[id]]; if (w) w.visible = true;
    u.gunId = id; return;
  }
  if (u.gun) u.holder.remove(u.gun);
  u.gun = id ? gunModel(id) : null; u.gunId = id; if (u.gun) u.holder.add(u.gun);
}
// túlóra-robot (melee / gun / big). userData: legs, arms, eyeMat, sc (méretszorzó)
export function buildRobot(kind) {
  const g = new THREE.Group(), legs = [], arms = [];
  const col = kind === 'gun' ? 0x56657a : kind === 'big' ? 0x8a5a3a : 0x9aa3ab, dark = 0x2b3038;
  for (const z of [-.25, .25]) { const l = box(.3, .9, .3, dark); l.geometry.translate(0, -.45, 0); l.position.set(0, .9, z); g.add(l); legs.push(l); }
  const body = box(.7, 1, .95, col); body.position.y = 1.4; g.add(body);
  const plate = box(.72, .3, .5, 0xf2c230); plate.position.y = 1.5; g.add(plate);
  for (const z of [-.6, .6]) { const a = box(.25, .85, .25, col); a.geometry.translate(0, -.38, 0); a.position.set(0, 1.8, z); g.add(a); arms.push(a); }
  if (kind === 'gun') { const gn = box(.7, .16, .16, 0x111111); gn.position.set(.35, -.75, 0); arms[1].add(gn); }
  const head = box(.6, .5, .6, col); head.position.y = 2.15; g.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(.06, .12, .46), eyeMat); visor.position.set(.31, 2.18, 0); g.add(visor);
  const ant = box(.05, .45, .05, dark); ant.position.set(0, 2.6, 0); g.add(ant);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), eyeMat); tip.position.set(0, 2.85, 0); g.add(tip);
  // fémes felület: a környezeti fény tükröződik rajta
  g.traverse(o => { if (o.isMesh && o.material !== eyeMat) o.material = lam(o.material.color.getHex(), { metalness: .65, roughness: .38 }); });
  g.userData = { legs, arms, eyeMat, sc: kind === 'big' ? 1.5 : 1 };
  return g;
}
// galamb. userData: wl, wr (szárnyak); a mozgásállapotot a játék teszi mellé
export function buildPigeon() {
  const g = new THREE.Group(); const b = box(.5, .3, .3, 0x8a8f96); b.position.y = .25; g.add(b); const h = box(.2, .2, .2, 0x5b6b5f); h.position.set(.3, .45, 0); g.add(h);
  const wl = box(.3, .05, .5, 0x6d727a); wl.position.set(0, .35, .3); const wr = wl.clone(); wr.position.z = -.3; g.add(wl, wr);
  g.userData = { wl, wr };
  return g;
}

// ---------------------------------------------------------------- TÁRGYAK
export function buildBarrel() {
  const bg = cloneAsset('barrel'); if (bg) { const m = new THREE.Group(); m.add(fitAsset(bg, 1.5)); return m; }   // GLB robbanó hordó
  const m = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1.5, 10), lam(0xc0392b)); c.position.y = .75; c.castShadow = true; m.add(c);
  for (const yy of [.35, 1.15]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.58, .58, .1, 10), lam(0x8a2a20)); r.position.y = yy; m.add(r); }
  const s = box(.05, .4, .4, 0xf1c40f); s.position.set(.56, .8, 0); s.castShadow = false; m.add(s);
  return m;
}
export function buildRocket() {
  const m = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .8, 6), lam(0x4f6b3a)); body.rotation.x = Math.PI / 2; m.add(body);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 6), lam(0xc0392b)); tip.rotation.x = Math.PI / 2; tip.position.z = .55; m.add(tip);
  return m;
}
// felvehető tárgy (elsősegély-láda vagy fegyver) a forgó gyűrűvel; a gyűrű a userData.ring
export function buildPickup(kind) {
  const g = new THREE.Group();
  const hk = kind === 'health' && cloneAsset('health');
  if (hk) { const h = fitAsset(hk, .95, 'x', false); h.position.y = -.35; g.add(h); }
  else if (kind === 'health') {
    g.add(box(.9, .6, .7, 0xffffff));
    const c1 = box(.92, .16, .4, 0xe74c3c), c2 = box(.92, .4, .16, 0xe74c3c); c1.castShadow = c2.castShadow = false; g.add(c1, c2);
  } else { const gm = gunModel(kind); gm.scale.setScalar(1.6); gm.position.x = -.6; g.add(gm); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .07, 4, 16), new THREE.MeshBasicMaterial({ color: kind === 'health' ? 0x7dff9a : 0xffd27a }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -1; g.add(ring);
  g.userData.ring = ring;
  return g;
}

// ---------------------------------------------------------------- JÁRMŰVEK
// kerék: abroncs + küllő egyetlen hálóban, csúcsszínekkel (1 rajzolási hívás keréknként)
const wheelGeos = new Map();
let wheelMat = null;
function wheelGeo(r) {
  if (wheelGeos.has(r)) return wheelGeos.get(r);
  const paint = (g, hex) => { g = g.toNonIndexed(); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const tire = paint(new THREE.CylinderGeometry(r, r, .3, 8), PALETTE.tire), spoke = paint(new THREE.BoxGeometry(r * 1.5, .32, .12), 0x9aa0a6);
  const g = mergeGeometries([tire, spoke]); tire.dispose(); spoke.dispose(); wheelGeos.set(r, g); return g;
}
// targonca / golfkocsi / furgon / autó. userData: wheels (piv, m, front, r), tailMat, spin
export function buildVehicle(type, color, wreck) {
  const T = VT[type], L = T.L * S, Wd = T.Wd * S, g = new THREE.Group(), col = new THREE.Color(wreck ? '#2a2623' : color || '#888').getHex(), wheels = [];
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8b1a1a, emissive: 0xff2020, emissiveIntensity: wreck ? 0 : .3 });
  const wheel = (x, z, r = .38, front = false) => {
    const piv = new THREE.Group(); piv.position.set(x, r, z);
    wheelMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
    const m = new THREE.Mesh(wheelGeo(r), wheelMat); m.rotation.x = Math.PI / 2; m.castShadow = true;
    piv.add(m); g.add(piv); wheels.push({ piv, m, front, r });
  };
  const lights = (x, y, z) => {
    for (const s of [-1, 1]) {
      const hl = box(.08, .18, .32, 0xfff2c0, { emissive: 0xfff2c0, emissiveIntensity: wreck ? 0 : .8 }); hl.position.set(x, y, s * z); g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(.08, .18, .32), tailMat); tl.position.set(-x, y, s * z); g.add(tl);
    }
  };
  if (type === 'forklift') {
    const b = box(L * .7, .9, Wd, col); b.position.set(-L * .12, .75, 0); g.add(b);
    const cw = box(L * .22, 1.1, Wd, 0x3a3a3a); cw.position.set(-L * .4, .85, 0); g.add(cw);
    for (const z of [-Wd / 2 + .1, Wd / 2 - .1]) for (const x of [-L * .35, L * .1]) { const p = box(.1, 1.4, .1, 0x222222); p.position.set(x, 2, z); g.add(p); }
    const rf = box(L * .55, .1, Wd, 0x222222); rf.position.set(-L * .12, 2.7, 0); g.add(rf);
    const mast = box(.16, 3, Wd * .8, 0x444444); mast.position.set(L * .3, 1.6, 0); g.add(mast);
    for (const z of [-.35, .35]) { const f = box(1.4, .08, .14, 0x9aa0a6); f.position.set(L * .3 + .7, .3, z); g.add(f); }
    const seat = box(.4, .4, .5, 0x222222); seat.position.set(-L * .15, 1.4, 0); g.add(seat);
    wheel(-L * .3, Wd / 2, .32, true); wheel(-L * .3, -Wd / 2, .32, true); wheel(L * .18, Wd / 2, .38); wheel(L * .18, -Wd / 2, .38);
  } else if (type === 'cart') {
    const b = box(L, .5, Wd, col); b.position.y = .55; g.add(b);
    const seat = box(L * .3, .5, Wd * .9, 0x2f9c58); seat.position.set(-L * .05, 1, 0); g.add(seat);
    for (const x of [-L * .35, L * .2]) for (const z of [-Wd / 2 + .1, Wd / 2 - .1]) { const p = box(.08, 1.5, .08, 0xdddddd); p.position.set(x, 1.5, z); g.add(p); }
    const rf = box(L * .75, .1, Wd, wreck ? col : 0xffffff); rf.position.set(-L * .07, 2.25, 0); g.add(rf);
    wheel(-L * .32, Wd / 2, .3); wheel(-L * .32, -Wd / 2, .3); wheel(L * .32, Wd / 2, .3, true); wheel(L * .32, -Wd / 2, .3, true);
    lights(L / 2, .6, Wd * .3);
  } else {
    const van = type === 'van';
    const b = box(L, .8, Wd, col); b.position.y = .7; g.add(b);
    const cab = van ? box(L * .78, 1.3, Wd * .96, col) : box(L * .5, .65, Wd * .86, col);
    cab.position.set(van ? -L * .1 : -L * .06, van ? 1.75 : 1.42, 0); g.add(cab);
    const ws = box(.1, van ? .8 : .55, Wd * .78, PALETTE.glass); ws.position.set(van ? L * .29 : L * .19, van ? 1.75 : 1.42, 0); ws.rotation.z = van ? 0 : .35; g.add(ws);
    const sw = box(van ? L * .16 : L * .4, van ? .6 : .45, Wd * .88, PALETTE.glass); sw.position.set(van ? L * .2 : -L * .06, van ? 1.85 : 1.42, 0); g.add(sw);
    if (van && !wreck) { const st = box(L * .6, .3, Wd * .97, 0x3a9d5d); st.position.set(-L * .16, 1.4, 0); g.add(st); }
    const bump = box(.14, .25, Wd * .9, 0x333333); bump.position.set(L / 2, .45, 0); g.add(bump);
    const bump2 = bump.clone(); bump2.position.x = -L / 2; g.add(bump2);
    wheel(-L * .3, Wd / 2); wheel(-L * .3, -Wd / 2); wheel(L * .3, Wd / 2, .38, true); wheel(L * .3, -Wd / 2, .38, true);
    lights(L / 2 + .01, .8, Wd * .33);
  }
  mergeChildren(g);
  g.userData = { wheels, tailMat, spin: 0 };
  return g;
}

// ---------------------------------------------------------------- ANIMÁLT SZEREPLŐ (GLB)
// Quaternius „Hazmat” munkás 17 mozdulattal (áll, sétál, fut, lő, ugrik, guggol, meghal…).
// A ruha a játékos színét kapja, a fejére a rangja szerinti színű védősisak kerül.
// A játék ugyanúgy hívja (buildPerson / setGun / placePerson), csak a mozgatást az
// animatePerson végzi, a játékmenet (találat, ütközés) nem a modellen múlik.
const CHAR_GUN = { pistol: 'Pistol', smg: 'SMG', shotgun: 'Shotgun', rocket: 'RocketLauncher', wrench: 'Shovel' };
const CHAR_EXTRA = ['Revolver', 'Sniper', 'Revolver_Small', 'GrenadeLauncher', 'ShortCannon', 'Sniper_2', 'AK', 'Knife_1', 'Knife_2'];
const CHAR_H = 2.3;   // a régi dobozos dolgozó magassága (sisak nélkül), méterben

function animatedPerson(color, hat) {
  const src = cloneAsset('hazmat'); if (!src) return null;
  const col = new THREE.Color(color);
  src.traverse(o => {
    if (!o.isMesh) return;
    const tint = m => { if (m.name !== 'Hazmat_Main') return m; const c = m.clone(); c.color.copy(col); return c; };
    o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material);
  });
  const weapons = {};
  for (const n of Object.values(CHAR_GUN)) { const o = src.getObjectByName(n); if (o) { o.visible = false; weapons[n] = o; } }
  for (const n of CHAR_EXTRA) { const o = src.getObjectByName(n); if (o) o.visible = false; }
  const inner = fitAsset(src, CHAR_H); inner.rotation.y = Math.PI / 2;   // a modell +Z felé néz, a játék +X felé
  const g = new THREE.Group(); g.add(inner);
  // védősisak a fej csontjára
  const headBone = src.getObjectByName('Head');
  if (headBone && hat) {
    g.updateMatrixWorld(true);
    const ws = headBone.getWorldScale(new THREE.Vector3()).x || 1;
    const hm = lam(new THREE.Color(hat).getHex(), { roughness: .45, flatShading: false });
    const helm = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hm);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .04, 14), hm); brim.position.set(0, .01, .06);
    helm.add(brim); helm.castShadow = brim.castShadow = true;
    helm.scale.setScalar(1 / ws); helm.position.set(0, .42 / ws, .02 / ws);
    headBone.add(helm);
  }
  const mixer = new THREE.AnimationMixer(src), actions = {};
  for (const c of assetClips('hazmat')) actions[c.name.replace(/^.*\|/, '')] = mixer.clipAction(c);
  if (actions.Death) { actions.Death.setLoop(THREE.LoopOnce, 1); actions.Death.clampWhenFinished = true; }
  if (actions.Jump_Land) { actions.Jump_Land.setLoop(THREE.LoopOnce, 1); actions.Jump_Land.clampWhenFinished = true; }
  g.userData = { anim: true, mixer, actions, cur: null, curName: '', weapons, gunId: '', inner };
  playAnim(g.userData, 'Idle');
  return g;
}

function playAnim(u, name, fade = .2) {
  if (u.curName === name) return;
  const next = u.actions[name] || u.actions.Idle; if (!next) return;
  next.reset().setEffectiveWeight(1).fadeIn(fade).play();
  if (u.cur && u.cur !== next) u.cur.fadeOut(fade);
  u.cur = next; u.curName = name;
}

// állapotgép a játék által ismert adatokból: halott, levegőben, csúszik/guggol, fut, sétál, áll, céloz, üt
export function animatePerson(m, t, o) {
  const u = m.userData;
  const dt = Math.min(.1, Math.max(0, t - (u.lt ?? t))); u.lt = t;
  const p = m.position, lp = u.lp || (u.lp = p.clone());
  const sp = dt > 0 ? Math.hypot(p.x - lp.x, p.z - lp.z) / dt : 0; lp.copy(p);
  u.sp = (u.sp ?? 0) + (Math.min(sp, 40) - (u.sp ?? 0)) * Math.min(1, dt * 7);
  const gun = !!u.gunId && u.gunId !== 'wrench';
  let name = 'Idle', ts = 1;
  if (o.dead) name = 'Death';
  else if (o.swing > 0) { name = 'Punch'; ts = 1.8; }
  else if (o.air) name = 'Jump_Idle';
  else if (o.mv === 1 || o.mv === 4) name = 'Duck';
  else if (u.sp > 12.5 || o.mv === 2 || o.mv === 3) { name = gun ? (o.aim ? 'Run_Shoot' : 'Run_Gun') : 'Run'; ts = u.sp / 15; }
  else if (u.sp > 1.2) { name = gun && o.aim ? 'Walk_Shoot' : 'Walk'; ts = u.sp / 6; }
  else if (gun && (o.aim || o.recoil > 0)) name = 'Idle_Shoot';
  playAnim(u, name, name === 'Death' ? .1 : .2);
  if (u.cur) u.cur.timeScale = Math.min(1.7, Math.max(.6, ts));
  u.mixer.update(dt);
}

// =====================================================================
//  APEX UDVAR 3D — belső nézetes fegyver (viewmodel).
//  Saját kis jelenet + kamera, a fő kép után rajzoljuk (mélységtörléssel),
//  így a fegyver soha nem lóg bele a falba. Minden animáció eljárásos:
//  rugók + kulcskockás sorozatok, delta-idővel (képkockaszám-független).
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const smooth = t => t * t * (3 - 2 * t);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// csillapított rugó (pozíció/szög eltolásokhoz)
class Spring {
  constructor(k = 120, c = 16) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  kick(v) { this.v += v; }
  step(dt, target = 0) {
    // kis lépésekben, hogy alacsony FPS-nél se robbanjon fel
    let left = dt;
    while (left > 0) { const h = Math.min(left, 1 / 120); this.v += (-(this.x - target) * this.k - this.v * this.c) * h; this.x += this.v * h; left -= h; }
    return this.x;
  }
}

// Fegyverenkénti beállítások (a kamera terében: x jobbra, y fel, -z előre)
const CFG = {
  wrench:  { rest: [.2, -.17, -.44], aim: [.2, -.17, -.44], scale: .5, left: null, muzzle: null, mag: null, kick: 0, equip: .3 },
  pistol:  { rest: [.17, -.155, -.44], aim: [0, -.062, -.33], scale: .42, left: [-.025, -.06, .01], muzzle: [0, .027, -.18], mag: { size: [.035, .04, .04], pos: [0, -.095, .012], color: 0x111111 }, kick: 1, equip: .35 },
  smg:     { rest: [.17, -.16, -.46], aim: [0, -.074, -.36], scale: .45, left: [0, -.035, -.25], muzzle: [0, .036, -.43], mag: { size: [.04, .15, .045], pos: [0, -.085, -.135], color: 0x161616, hide: [.3, -.18] }, kick: .55, equip: .45 },
  shotgun: { rest: [.18, -.165, -.44], aim: [0, -.062, -.34], scale: .42, left: [0, -.045, -.19], muzzle: [0, .034, -.45], mag: null, kick: 1.6, equip: .55 },
  rocket:  { rest: [.2, -.21, -.4], aim: [.07, -.13, -.34], scale: .4, left: [0, .02, -.24], muzzle: [0, .08, -.53], mag: null, kick: 2, equip: .65 },
};

// Kulcskockák: t (0..1), p = gyökér eltolás, r = gyökér forgatás (x: dönt fel, y: fordul, z: dől),
// l = bal kéz eltolás, m = tár eltolás, ev = hangesemény ennél a kulcsnál
const K = (t, o = {}) => ({ t, p: o.p || [0, 0, 0], r: o.r || [0, 0, 0], l: o.l || [0, 0, 0], m: o.m || [0, 0, 0], ev: o.ev });
const RELOAD = {
  pistol: [
    K(0), K(.14, { p: [0, .02, 0], r: [.12, 0, .45] }),
    K(.28, { p: [0, .02, 0], r: [.12, 0, .45], m: [0, -.32, .06], l: [-.02, -.28, .12], ev: 'magOut' }),
    K(.52, { p: [0, .02, 0], r: [.12, 0, .45], m: [0, -.2, .05], l: [.0, -.2, .05] }),
    K(.7, { p: [0, .03, 0], r: [.16, 0, .42], m: [0, 0, 0], l: [0, -.06, 0], ev: 'magIn' }),
    K(.82, { p: [0, .01, .02], r: [-.18, .05, .12], l: [.04, .04, -.08], ev: 'rack' }),
    K(1),
  ],
  smg: [
    K(0), K(.12, { p: [-.02, .02, 0], r: [.1, .2, .55] }),
    K(.26, { p: [-.02, .02, 0], r: [.1, .2, .55], m: [0, -.35, .1], l: [0, -.3, .1], ev: 'magOut' }),
    K(.5, { p: [-.02, .02, 0], r: [.12, .2, .55], m: [0, -.22, .05], l: [0, -.22, .05] }),
    K(.66, { p: [-.02, .03, 0], r: [.2, .2, .5], m: [0, 0, 0], l: [0, -.05, .02], ev: 'magIn' }),
    K(.72, { p: [-.02, .04, 0], r: [.25, .2, .48], l: [0, .03, .02] }),
    K(.84, { p: [0, .02, .02], r: [-.1, -.15, -.2], l: [-.02, .1, .2], ev: 'rack' }),
    K(1),
  ],
  shotgun: [
    K(0), K(.1, { p: [.02, .03, 0], r: [.15, -.1, -.6] }),
    K(.22, { p: [.02, .03, 0], r: [.15, -.1, -.6], l: [.05, -.22, .14] }),
    K(.32, { p: [.02, .03, 0], r: [.15, -.1, -.6], l: [.02, -.08, .2], ev: 'shell' }),
    K(.44, { p: [.02, .03, 0], r: [.17, -.1, -.6], l: [.05, -.22, .14] }),
    K(.54, { p: [.02, .03, 0], r: [.15, -.1, -.6], l: [.02, -.08, .2], ev: 'shell' }),
    K(.66, { p: [.02, .03, 0], r: [.17, -.1, -.6], l: [.05, -.22, .14] }),
    K(.76, { p: [.02, .03, 0], r: [.15, -.1, -.6], l: [.02, -.08, .2], ev: 'shell' }),
    K(.86, { p: [0, .01, 0], r: [.05, 0, -.1], l: [0, 0, .1], ev: 'pump' }),
    K(.93, { p: [0, 0, 0], r: [0, 0, 0], l: [0, 0, 0] }),
    K(1),
  ],
  rocket: [
    K(0), K(.15, { p: [-.04, -.12, .05], r: [.55, .3, .2] }),
    K(.35, { p: [-.04, -.12, .05], r: [.55, .3, .2], l: [-.05, .12, -.25] }),
    K(.55, { p: [-.04, -.13, .05], r: [.58, .3, .2], l: [-.02, .2, -.5], ev: 'load' }),
    K(.7, { p: [-.04, -.12, .05], r: [.55, .3, .2], l: [0, .05, -.1] }),
    K(.85, { p: [0, -.02, 0], r: [.05, .05, 0], ev: 'click' }),
    K(1),
  ],
};
const INSPECT = {
  // pisztoly: bal oldal, majd jobb oldal, a szán megrántása, vissza
  pistol: [
    K(0), K(.12, { p: [-.12, .07, .12], r: [.1, .55, -.85] }),
    K(.34, { p: [-.13, .08, .13], r: [.14, .6, -.95], ev: 'cloth' }),
    K(.5, { p: [-.1, .06, .12], r: [-.05, -.45, .75] }),
    K(.66, { p: [-.1, .06, .12], r: [-.08, -.5, .8], l: [.04, .05, -.1], ev: 'rack' }),
    K(.74, { p: [-.1, .06, .12], r: [-.05, -.48, .78], l: [0, 0, 0] }),
    K(1),
  ],
  // gépfegyver: felemelés, oldalra döntés, tár megpaskolása, irányzék megnézése
  smg: [
    K(0), K(.14, { p: [-.08, .06, .1], r: [.15, .35, .9] }),
    K(.3, { p: [-.09, .07, .1], r: [.18, .38, .95], l: [0, -.12, .08] }),
    K(.38, { p: [-.09, .07, .1], r: [.2, .38, .95], l: [0, -.04, .04], ev: 'tap' }),
    K(.46, { p: [-.09, .07, .1], r: [.18, .38, .95], l: [0, 0, 0] }),
    K(.64, { p: [-.2, .14, .16], r: [.05, .9, .1], ev: 'cloth' }),
    K(.8, { p: [-.2, .14, .16], r: [.08, .95, .12] }),
    K(1),
  ],
  // sörétes: vállra kapás, félig felhúzott pumpa, töltények megnézése
  shotgun: [
    K(0), K(.16, { p: [.02, .14, .12], r: [.9, -.3, -.4] }),
    K(.3, { p: [.03, .15, .12], r: [.95, -.32, -.42], ev: 'cloth' }),
    K(.46, { p: [-.12, .02, .1], r: [.1, .4, -1.1] }),
    K(.56, { p: [-.12, .02, .1], r: [.1, .4, -1.1], l: [0, 0, .09], ev: 'pump' }),
    K(.66, { p: [-.12, .02, .1], r: [.12, .42, -1.12], l: [0, 0, 0], ev: 'pump' }),
    K(.82, { p: [-.12, .02, .1], r: [.1, .44, -1.1] }),
    K(1),
  ],
  // rakétavető: vállra emelés, belenézés a csőbe, a cső megpaskolása
  rocket: [
    K(0), K(.18, { p: [.05, .12, .05], r: [.25, -.25, .1] }),
    K(.36, { p: [-.05, .02, .02], r: [-.1, 1.1, .1], ev: 'cloth' }),
    K(.54, { p: [-.05, .02, .02], r: [-.08, 1.15, .12] }),
    K(.64, { p: [-.05, .03, .02], r: [-.06, 1.1, .1], l: [0, .1, -.15], ev: 'tap' }),
    K(.72, { p: [-.05, .02, .02], r: [-.08, 1.1, .1], l: [0, 0, 0] }),
    K(1),
  ],
  // csavarkulcs: pörgetés, feldobás és elkapás
  wrench: [
    K(0), K(.12, { p: [-.06, .04, .05], r: [0, .3, .4] }),
    K(.3, { p: [-.08, .06, .05], r: [0, .3, .4 + Math.PI], ev: 'whoosh' }),
    K(.46, { p: [-.08, .06, .05], r: [0, .3, .4 + Math.PI * 2] }),
    K(.6, { p: [-.06, .28, .02], r: [.4, .2, .4 + Math.PI * 3], ev: 'whoosh' }),
    K(.74, { p: [-.06, .03, .05], r: [0, .3, .4 + Math.PI * 4], ev: 'catch' }),
    K(.86, { p: [-.04, .02, .03], r: [0, .2, .2 + Math.PI * 4] }),
    K(1, { r: [0, 0, Math.PI * 4] }),
  ],
};
const INSPECT_T = { pistol: 3.2, smg: 3.4, shotgun: 3.6, rocket: 3.4, wrench: 2.6 };
const SWING = [K(0), K(.25, { p: [.06, .08, .06], r: [.3, -.4, 1.1] }), K(.5, { p: [-.12, -.06, -.12], r: [-.6, .6, -.8] }), K(1)];

function sample(seq, t, out) {
  t = Math.min(1, Math.max(0, t));
  let i = 0; while (i < seq.length - 2 && seq[i + 1].t < t) i++;
  const a = seq[i], b = seq[i + 1], k = smooth(Math.min(1, Math.max(0, (t - a.t) / ((b.t - a.t) || 1))));
  for (const key of ['p', 'r', 'l', 'm']) for (let j = 0; j < 3; j++) out[key][j] = a[key][j] + (b[key][j] - a[key][j]) * k;
  return out;
}

export function createViewmodel({ gunModel, armColor = '#3a9d5d', sound = () => { } }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, .01, 10);
  const hemi = new THREE.HemisphereLight(0xe8f4ff, 0x5a6a4a, 2.1); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0d8, 2.6); key.position.set(.6, 1, .4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd0ff, 1.2); rim.position.set(-.8, .3, -.6); scene.add(rim);
  const flashLight = new THREE.PointLight(0xffc070, 0, 2.5, 2); scene.add(flashLight);

  // saját anyagok (köd nélkül, hogy ne kelljen a fő jelenettel osztozni a shaderen)
  const matCache = new Map();
  const mat = (color, extra = {}) => {
    const k = color + JSON.stringify(extra);
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: .8, fog: false, ...extra }));
    return matCache.get(k);
  };
  const boxG = new RoundedBoxGeometry(1, 1, 1, 3, .3);   // lekerekített kéz, kesztyű, ujj
  const part = (w, h, d, color, parent) => { const m = new THREE.Mesh(boxG, mat(color)); m.scale.set(w, h, d); parent.add(m); return m; };

  const root = new THREE.Group(); scene.add(root);
  const gunPivot = new THREE.Group(); gunPivot.rotation.y = Math.PI / 2; root.add(gunPivot);
  const sleeve = new THREE.Color(armColor).getHex(), skin = 0xe8b98a, glove = 0x2a2f36;
  // jobb kéz a markolaton + alkar
  const rHand = part(.065, .08, .08, glove, root); rHand.position.set(0, -.052, .012);
  const rArm = part(.075, .075, 1, sleeve, root);
  const rCuff = part(.07, .07, .04, skin, root);
  // bal kéz (animált) + alkar
  const lHandG = new THREE.Group(); root.add(lHandG);
  part(.07, .065, .085, glove, lHandG);
  const lArm = part(.075, .075, 1, sleeve, root);
  // tár (cserélhető darab)
  const mag = new THREE.Mesh(boxG, mat(0x1a1a1a)); root.add(mag);
  // torkolattűz
  const flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(.15, .15), flashMat); root.add(flash);
  const flash2 = flash.clone(); flash2.rotation.y = Math.PI / 2; flash.add(flash2);

  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function limb(mesh, from, to, cuff) {
    tmpA.subVectors(to, from); const len = tmpA.length(); tmpA.normalize();
    mesh.position.copy(from).addScaledVector(tmpA, len / 2);
    mesh.quaternion.setFromUnitVectors(Z, tmpA); mesh.scale.z = len;
    if (cuff) { cuff.position.copy(from).addScaledVector(tmpA, .06); cuff.quaternion.copy(mesh.quaternion); }
  }
  const R_ELBOW = new THREE.Vector3(.2, -.42, -.06), L_ELBOW = new THREE.Vector3(-.26, -.42, -.12), R_WRIST = new THREE.Vector3(.008, -.075, .035);

  let id = '', cfg = CFG.pistol, gun = null, pendingId = null;
  // állapotgép: equip | idle | reload | inspect | unequip
  let st = 'idle', stT = 0, stDur = 1, seq = null;
  const pose = { p: [0, 0, 0], r: [0, 0, 0], l: [0, 0, 0], m: [0, 0, 0] };
  let lastEvIdx = -1;
  // folyamatos rétegek
  const recZ = new Spring(260, 22), recP = new Spring(220, 20), recY = new Spring(200, 20), land = new Spring(90, 11);
  let swayX = 0, swayY = 0, swayR = 0, aimK = 0, sprintK = 0, crouchK = 0, slideK = 0, wallK = 0, moveK = 0, bobPhase = 0;
  let idleShift = [0, 0, 0], idleTarget = [0, 0, 0], idleNext = 3, swingT = -1, flashT = 0, lowerK = 0;

  function buildGun(newId) {
    if (gun) { gunPivot.remove(gun); gun.traverse(o => { if (!gun.userData.glb) o.geometry?.dispose(); else if (o.isMesh) o.material.dispose(); }); }
    id = newId; cfg = CFG[id] || CFG.pistol;
    gun = gunModel(id);
    // GLB modell: saját anyagai maradnak (köd nélkül); a régi dobozos modell a közös anyagokat kapja
    const glb = !!gun.userData.glb;
    gun.traverse(o => { if (o.isMesh) { o.material = glb ? Object.assign(o.material.clone(), { fog: false }) : mat(o.material.color.getHex()); o.castShadow = o.receiveShadow = false; } });
    gunPivot.scale.setScalar(cfg.scale); gunPivot.add(gun);
    lHandG.visible = lArm.visible = !!cfg.left;
    mag.visible = !!cfg.mag && !glb;   // a GLB fegyvereknek saját tára van
    if (cfg.mag) { mag.scale.set(...cfg.mag.size); mag.material = mat(cfg.mag.color); }
    if (cfg.mag?.hide) for (const c of gun.children) if (Math.abs(c.position.x - cfg.mag.hide[0]) < .01 && Math.abs(c.position.y - cfg.mag.hide[1]) < .01) c.visible = false;
    flash.position.set(...(cfg.muzzle || [0, 0, -.4]));
    if (glb && gun.userData.muzzleX) flash.position.z = -gun.userData.muzzleX * cfg.scale;
    // a csavarkulcs nyelét fogjuk, nem a közepét
    gun.position.x = id === 'wrench' ? -.1 : 0;
  }
  function play(name, seqArr, dur) { st = name; stT = 0; stDur = dur; seq = seqArr; lastEvIdx = -1; }

  const api = {
    scene, camera,
    get state() { return st; },
    get weapon() { return id; },
    setArmColor(c) { const h = new THREE.Color(c).getHex(); rArm.material = lArm.material = mat(h); },
    setWeapon(newId, instant) {
      if (newId === id && !pendingId) return;
      if (instant || !id) { buildGun(newId); play('equip', null, cfg.equip); return; }
      pendingId = newId; play('unequip', null, .16);
    },
    reload(dur) { if (!RELOAD[id]) return; play('reload', RELOAD[id], dur); },
    cancelReload() { if (st === 'reload') play('idle', null, 1); },
    inspect() { if (st !== 'idle' || !INSPECT[id]) return false; play('inspect', INSPECT[id], INSPECT_T[id]); sound('inspect'); return true; },
    cancelInspect() { if (st === 'inspect') play('idle', null, 1); },
    fire(strength = 1) {
      const k = (cfg.kick || .5) * strength;
      recZ.kick(1.6 * k); recP.kick(9 * k); recY.kick((Math.random() - .5) * 3 * k);
      flashT = .05; flash.rotation.z = Math.random() * Math.PI;
      if (st === 'inspect') play('idle', null, 1);
    },
    swing() { swingT = 0; if (st === 'inspect') play('idle', null, 1); },
    land(v) { land.kick(-Math.min(1.2, v * .12)); },
    resize(aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); },
    setLight(night) { hemi.intensity = night ? .8 : 2.1; key.intensity = night ? .9 : 2.6; hemi.color.set(night ? 0x9fb4d8 : 0xe8f4ff); },
    // a torkolat helye a fő világban (nyomjelzőhöz)
    muzzleWorld(mainCam, out) {
      root.updateMatrixWorld(true);
      out.copy(flash.position); root.localToWorld(out);
      return mainCam.localToWorld(out);
    },
    // s = { dt, t, speed (0..1+), sprint, aiming, onGround, crouch, slide, wall (-1/0/1), lookDX, lookDY, lowered }
    update(s) {
      const dt = Math.min(.05, s.dt);
      // --- állapotgép ---
      stT += dt;
      if (st === 'unequip' && stT >= stDur) { buildGun(pendingId); pendingId = null; play('equip', null, cfg.equip); sound('equip'); }
      else if (st === 'equip' && stT >= stDur) play('idle', null, 1);
      else if ((st === 'reload' || st === 'inspect') && stT >= stDur) play('idle', null, 1);
      // sorozat kulcsainak hangjai
      if (seq) {
        const t = stT / stDur;
        for (let i = lastEvIdx + 1; i < seq.length && seq[i].t <= t; i++) { if (seq[i].ev) sound(seq[i].ev); lastEvIdx = i; }
        sample(seq, t, pose);
      } else { for (const key of ['p', 'r', 'l', 'm']) for (let j = 0; j < 3; j++) pose[key][j] = 0; }
      if (swingT >= 0) { swingT += dt / .32; if (swingT >= 1) swingT = -1; else { const sw = sample(SWING, swingT, { p: [0, 0, 0], r: [0, 0, 0], l: [0, 0, 0], m: [0, 0, 0] }); for (let j = 0; j < 3; j++) { pose.p[j] += sw.p[j]; pose.r[j] += sw.r[j]; } } }

      // --- keverési súlyok (simítva) ---
      const busy = st === 'reload' || st === 'inspect';
      aimK = damp(aimK, s.aiming && st !== 'reload' && id !== 'wrench' ? 1 : 0, 14, dt);
      sprintK = damp(sprintK, s.sprint && !s.aiming && s.onGround && !s.slide ? (busy ? .4 : 1) : 0, 9, dt);
      crouchK = damp(crouchK, s.crouch ? 1 : 0, 10, dt);
      slideK = damp(slideK, s.slide ? 1 : 0, 9, dt);
      wallK = damp(wallK, s.wall || 0, 8, dt);
      lowerK = damp(lowerK, s.lowered ? 1 : 0, 6, dt);
      moveK = damp(moveK, s.onGround ? Math.min(1.4, s.speed) : 0, 8, dt);
      const steady = 1 - aimK * .8;

      // --- kilengés (egér) tehetetlenséggel ---
      swayX = damp(swayX, Math.max(-.06, Math.min(.06, -s.lookDX * .0009)), 9, dt);
      swayY = damp(swayY, Math.max(-.05, Math.min(.05, s.lookDY * .0009)), 9, dt);
      swayR = damp(swayR, Math.max(-.12, Math.min(.12, -s.lookDX * .002)), 7, dt);

      // --- lépés-ringás a valódi sebességhez kötve ---
      bobPhase += dt * (6 + moveK * 5.5 + sprintK * 2.5);
      const bobA = moveK * (1 + sprintK * .9) * steady;
      const bx = Math.sin(bobPhase) * .012 * bobA, by = -Math.abs(Math.cos(bobPhase)) * .012 * bobA;
      // --- légzés + apró súlypont-áthelyezés (véletlenszerű) ---
      idleNext -= dt;
      if (idleNext <= 0) { idleNext = 3 + Math.random() * 5; idleTarget = [(Math.random() - .5) * .012, (Math.random() - .5) * .008, (Math.random() - .5) * .05]; }
      for (let j = 0; j < 3; j++) idleShift[j] = damp(idleShift[j], idleTarget[j] * (1 - moveK * .7), 1.5, dt);
      const br = Math.sin(s.t * 1.7) * .005 * steady, br2 = Math.sin(s.t * .9 + 1) * .003 * steady;

      const lz = land.step(dt), rz = recZ.step(dt), rp = recP.step(dt), ry = recY.step(dt);
      if (st === 'equip' || st === 'unequip') {
        const k = st === 'equip' ? 1 - smooth(Math.min(1, stT / stDur)) : smooth(Math.min(1, stT / stDur));
        pose.p[1] -= .38 * k; pose.r[0] -= .9 * k; pose.r[2] += .3 * k;
      }

      // --- összerakás ---
      const rest = cfg.rest, aim = cfg.aim;
      const x = rest[0] + (aim[0] - rest[0]) * aimK, y = rest[1] + (aim[1] - rest[1]) * aimK, z = rest[2] + (aim[2] - rest[2]) * aimK;
      root.position.set(
        x + bx + swayX + idleShift[0] + pose.p[0] + sprintK * .05 - crouchK * .01 - slideK * .03 + Math.abs(wallK) * .02,
        y + by + br + swayY + idleShift[1] + pose.p[1] - sprintK * .025 - crouchK * .015 - slideK * .04 + lz * .06 - lowerK * .25,
        z + rz * .05 + pose.p[2] + sprintK * .04,
      );
      root.rotation.set(
        rp * .012 + pose.r[0] - sprintK * .22 + swayY * 1.5 + br2 + lz * .15 - lowerK * .6,
        ry * .01 + pose.r[1] + sprintK * .42 + swayX * 2,
        pose.r[2] + swayR + idleShift[2] - sprintK * .18 - crouchK * .07 - slideK * .3 - wallK * .22 + Math.sin(bobPhase) * .015 * bobA,
      );

      // kezek
      rArm.visible = true;
      tmpB.copy(R_WRIST);
      limb(rArm, tmpB, R_ELBOW, rCuff);
      if (cfg.left) {
        lHandG.position.set(cfg.left[0] + pose.l[0], cfg.left[1] + pose.l[1], cfg.left[2] + pose.l[2]);
        tmpB.copy(lHandG.position); tmpB.y -= .022;
        limb(lArm, tmpB, L_ELBOW);
      }
      if (cfg.mag) mag.position.set(cfg.mag.pos[0] + pose.m[0], cfg.mag.pos[1] + pose.m[1], cfg.mag.pos[2] + pose.m[2]);
      // ha a tár „kézben van”, kövesse a bal kezet
      // torkolattűz
      flashT -= dt; flashMat.opacity = flashT > 0 ? 1 : 0; flash.visible = flashT > 0;
      flashLight.intensity = flashT > 0 ? 6 : 0; flashLight.position.copy(flash.position).applyMatrix4(root.matrix);
      if (flashT > 0) flash.scale.setScalar(.8 + Math.random() * .5);
    },
    render(renderer) {
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth();
      renderer.render(scene, camera); renderer.autoClear = ac;
    },
    dispose() { boxG.dispose(); flash.geometry.dispose(); flashMat.dispose(); for (const m of matCache.values()) m.dispose(); },
  };
  return api;
}

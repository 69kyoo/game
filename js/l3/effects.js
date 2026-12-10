// =====================================================================
//  APEX UDVAR 3D — effektek: részecskék (füst, szikra, por, töltényhüvely),
//  lövedék-nyomjelzők, torkolattűz- és robbanásfény, gumicsíkok.
//  Előre lefoglalt készletekből dolgozik: játék közben nem jön létre új háló.
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// getGfx(): az aktuális grafikai előbeállítás (futás közben változhat)
// isFps(): belső nézetben vagyunk-e (a torkolattűz ott a fegyvermodellen látszik)
export function createEffects(scene, { getGfx, isFps }) {
  const dummy = new THREE.Object3D();

  // ---------- részecskék ----------
  const pGeo = new THREE.BoxGeometry(1, 1, 1);
  const parts = Array.from({ length: 260 }, () => { const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return { m, life: 0 }; });
  let pi = 0;
  // o: { x, y, z, vx, vy, vz, life, size, grow, grav, drag, color, op, keep }
  function spawn(o) {
    const GFX = getGfx();
    if (!o.keep && GFX.particles < 1 && Math.random() > GFX.particles) return;
    const p = parts[pi]; pi = (pi + 1) % parts.length;
    Object.assign(p, { life: o.life || .6, max: o.life || .6, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, grow: o.grow || 0, grav: o.grav || 0, drag: o.drag ?? 1.5, size: o.size || .3, op: o.op ?? 1 });
    p.m.visible = true; p.m.position.set(o.x, o.y, o.z); p.m.scale.setScalar(p.size); p.m.material.color.set(o.color ?? 0xffffff); p.m.material.opacity = p.op;
    p.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
  }
  function stepParts(dt) {
    for (const p of parts) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt;
      p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.05, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
      p.size += p.grow * dt; p.m.scale.setScalar(Math.max(.01, p.size));
      p.m.material.opacity = p.op * Math.min(1, p.life / p.max * 1.6);
    }
  }

  // ---------- nyomjelzők és fények ----------
  const tracers = Array.from({ length: 30 }, () => { const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return { m, life: 0 }; });
  let ti = 0;
  function tracer(a, b, color = 0xffe08a) {
    const t = tracers[ti]; ti = (ti + 1) % tracers.length;
    const len = a.distanceTo(b); if (len < .1) return;
    t.m.position.copy(a).lerp(b, .5); t.m.lookAt(b); t.m.scale.set(.06, .06, len); t.m.material.color.set(color); t.m.material.opacity = .9; t.m.visible = true; t.life = .07;
  }
  const flash = new THREE.PointLight(0xffc060, 0, 14, 1.5); scene.add(flash);
  const boomLight = new THREE.PointLight(0xff8a30, 0, 40, 1.2); scene.add(boomLight);
  function sparks(p, color = 0xffd27a, n = 5) { for (let i = 0; i < n; i++) spawn({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * 8, vy: Math.random() * 6, vz: (Math.random() - .5) * 8, grav: 18, life: .3, size: .12, color }); spawn({ x: p.x, y: p.y, z: p.z, vy: .8, life: .5, size: .35, grow: 1.2, color: 0xbfbfbf, op: .6 }); }
  function muzzle(p) { if (!isFps()) spawn({ x: p.x, y: p.y, z: p.z, life: .05, size: .45, color: 0xfff1a0, drag: 0, keep: true }); else spawn({ x: p.x, y: p.y + .05, z: p.z, vy: .9, life: .7, size: .12, grow: .7, color: 0xcfcfcf, op: .35, drag: 2 }); flash.position.copy(p); flash.intensity = 25; }

  // ---------- gumicsíkok (körkörös készlet) ----------
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const skidGeo = new THREE.PlaneGeometry(1, .28); skidGeo.rotateX(-Math.PI / 2);
  const SKN = 900, skids = new THREE.InstancedMesh(skidGeo, skidMat, SKN); skids.count = 0; scene.add(skids);
  let skidI = 0;
  function addSkid(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1); if (len < .01) return;
    dummy.position.set((x1 + x2) / 2, .03, (z1 + z2) / 2); dummy.rotation.set(0, -Math.atan2(z2 - z1, x2 - x1), 0); dummy.scale.set(len + .1, 1, 1); dummy.updateMatrix();
    skids.setMatrixAt(skidI, dummy.matrix); skidI = (skidI + 1) % SKN; skids.count = Math.max(skids.count, skidI || SKN); skids.instanceMatrix.needsUpdate = true;
  }

  // képkockánként: nyomjelzők halványítása, fények lecsengése, részecskék
  function step(dt) {
    for (const t of tracers) if (t.life > 0) { t.life -= dt; t.m.material.opacity = Math.max(0, t.life / .07); if (t.life <= 0) t.m.visible = false; }
    flash.intensity = Math.max(0, flash.intensity - dt * 400); boomLight.intensity = Math.max(0, boomLight.intensity - dt * 300);
    stepParts(dt);
  }

  return { pGeo, spawn, tracer, sparks, muzzle, addSkid, boomLight, step };
}

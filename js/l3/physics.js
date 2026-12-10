// =====================================================================
//  APEX UDVAR 3D — valódi fizika (Rapier) a látványhoz: kirepülő hüvelyek,
//  robbanási törmelék, amik pattognak a talajon és a falakon.
//
//  Szándékosan CSAK látvány: a játékmenet (mozgás, találat, ütközés) a régi,
//  bevált 2D-s szabályokon marad, így a 2D és 3D játékosok továbbra is
//  ugyanazt a világot látják, és a hálózati üzenetek sem változnak.
//  A Rapier a háttérben töltődik be; ha nem sikerül, egyszerűen nincs fizika.
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { WORLD_BOXES } from './collision.js';

const RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/rapier.es.js';
const MAX_CASINGS = 60, MAX_DEBRIS = 48;

export function createPhysics(scene) {
  let R = null, world = null, dead = false;
  const live = [];   // { body, im, idx, life }
  const pools = [];

  // hüvelyek: sárgaréz hengerek; törmelék: sötét kődarabok — egy-egy példányosított háló
  function pool(geo, mat, n) {
    const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = true; im.frustumCulled = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) im.setMatrixAt(i, zero);
    scene.add(im); const p = { im, n, next: 0, zero }; pools.push(p); return p;
  }
  const casings = pool(new THREE.CylinderGeometry(.018, .018, .07, 6).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: .85, roughness: .3 }), MAX_CASINGS);
  const debris = pool(new THREE.DodecahedronGeometry(.16, 0), new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: .9, flatShading: true }), MAX_DEBRIS);

  import(RAPIER_URL).then(async mod => {
    const RAPIER = mod.default || mod; await RAPIER.init();
    if (dead) return;
    R = RAPIER; world = new R.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(R.ColliderDesc.cuboid(2000, .5, 2000).setTranslation(0, -.5, 0).setFriction(.8));
    // épületek és fedezékek dobozai (statikus)
    for (const b of WORLD_BOXES) {
      const hx = (b.x1 - b.x0) / 2, hy = (b.y1 - b.y0) / 2, hz = (b.z1 - b.z0) / 2;
      world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.x0 + hx, b.y0 + hy, b.z0 + hz));
    }
  }).catch(e => console.warn('[fizika] a Rapier nem töltődött be, fizika nélkül megy tovább:', e?.message || e));

  function spawn(p, pos, vel, spin, size, life) {
    if (!world) return;
    const idx = p.next; p.next = (p.next + 1) % p.n;
    const old = live.findIndex(l => l.p === p && l.idx === idx); if (old >= 0) { world.removeRigidBody(live[old].body); live.splice(old, 1); }
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinvel(vel.x, vel.y, vel.z)
      .setAngvel({ x: spin.x, y: spin.y, z: spin.z }).setLinearDamping(.15).setAngularDamping(.4).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cuboid(size[0], size[1], size[2]).setRestitution(.35).setFriction(.6).setDensity(2), body);
    live.push({ body, p, idx, life });
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const rnd = (a = 1) => (Math.random() - .5) * 2 * a;
  return {
    get ready() { return !!world; },
    // hüvely a megadott pontból, a megadott irányba (jobbra-fel) kidobva
    casing(pos, right, up) {
      const vel = new THREE.Vector3().addScaledVector(right, 2.2 + Math.random()).addScaledVector(up, 2 + Math.random());
      spawn(casings, pos, vel, { x: rnd(20), y: rnd(20), z: rnd(20) }, [.035, .018, .018], 4);
    },
    // robbanás: kőtörmelék szétrepül
    burst(pos, n = 10) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 6;
        spawn(debris, new THREE.Vector3(pos.x + rnd(.4), Math.max(.3, pos.y), pos.z + rnd(.4)), new THREE.Vector3(Math.cos(a) * s, 4 + Math.random() * 7, Math.sin(a) * s),
          { x: rnd(10), y: rnd(10), z: rnd(10) }, [.12, .12, .12], 5 + Math.random() * 2);
      }
    },
    step(dt) {
      if (!world || dt <= 0) return;
      world.timestep = Math.min(dt, 1 / 30); world.step();
      for (let i = live.length - 1; i >= 0; i--) {
        const l = live[i]; l.life -= dt;
        if (l.life <= 0) { world.removeRigidBody(l.body); l.p.im.setMatrixAt(l.idx, l.p.zero); live.splice(i, 1); continue; }
        const t = l.body.translation(), r = l.body.rotation();
        const k = Math.min(1, l.life * 2);                 // a végén összezsugorodik
        m4.compose(v.set(t.x, t.y, t.z), q.set(r.x, r.y, r.z, r.w), one.set(k, k, k));
        l.p.im.setMatrixAt(l.idx, m4);
      }
      for (const p of pools) p.im.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      dead = true; world?.free?.(); world = null;
      for (const p of pools) { scene.remove(p.im); p.im.geometry.dispose(); p.im.material.dispose(); }
    },
  };
}

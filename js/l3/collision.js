// =====================================================================
//  APEX UDVAR 3D — ütközés.
//  A játékmenet a 2D-s udvar egységeiben fut (x, y + z magasság), így a
//  2D-s és a 3D-s játékosok ugyanazon a pályán vannak. Itt vannak a
//  statikus ütközőformák, a 2D-s ütközésvizsgálat és a 3D-s sugárvetés.
//  Később ezt a réteget lehet valódi fizikára (pl. Rapier) cserélni.
// =====================================================================
import { W, H, BUILDINGS, SOLIDS, VT } from '../lobby.js';
import { S, HEIGHT, COVER } from './config.js';

// sugár–tengelyhez igazított doboz metszés; a találat távolsága vagy Infinity
export function rayBox(o, d, b, maxT) {
  let t0 = 0, t1 = maxT;
  for (const [oo, dd, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return Infinity; continue; }
    let a = (lo - oo) / dd, c = (hi - oo) / dd; if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return Infinity;
  }
  return t0;
}
// sugár–függőleges henger (játékosok, hordók, járművek)
export function rayCyl(o, d, cx, cz, r, y0, y1, maxT) {
  const ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return Infinity;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const sq = Math.sqrt(disc);
  for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
    if (t < 0 || t > maxT) continue;
    const y = o.y + d.y * t; if (y >= y0 && y <= y1) return t;
  }
  return Infinity;
}

// statikus ütközőformák
// SOLIDS3: 2D-s téglalapok a mozgáshoz (2D egység)
export const SOLIDS3 = [...SOLIDS, ...COVER.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h }))];
// WALLS: falfutásra alkalmas falak (épületek + konténerek/ládák), magassággal (méter)
export const WALLS = [...BUILDINGS.map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h, h3: HEIGHT[b.kind] || 8 })), ...COVER.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h, h3: c.h3 }))];
// WORLD_BOXES: 3D-s dobozok a sugárvetéshez (lövés, kamera, rálátás) (méter)
export const WORLD_BOXES = [
  ...BUILDINGS.map(b => ({ x0: b.x * S, x1: (b.x + b.w) * S, y0: 0, y1: HEIGHT[b.kind] + .5, z0: b.y * S, z1: (b.y + b.h) * S })),
  ...COVER.filter(c => c.kind !== 'tower').map(c => ({ x0: c.x * S, x1: (c.x + c.w) * S, y0: 0, y1: c.h3, z0: c.y * S, z1: (c.y + c.h) * S })),
  ...COVER.filter(c => c.kind === 'tower').map(c => ({ x0: c.x * S + 1, x1: (c.x + c.w) * S - 1, y0: 16, y1: 24.5, z0: c.y * S + 1, z1: (c.y + c.h) * S - 1 })),
];

// a mozgó akadályokat (hordók, díszek, járművek) a játék tölti fel; ezek a listák élnek
export function createCollider({ barrels, props, vehicles }) {
  // ütközik-e egy r sugarú kör a (x, y) pontban (2D egység)
  function hit(x, y, r, self) {
    if (x < r + 6 || y < r + 6 || x > W - r - 6 || y > H - r - 6) return true;
    for (const s of SOLIDS3) if (x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h) return true;
    for (const b of barrels) if (b.alive && Math.hypot(b.x - x, b.y - y) < r + 9) return true;
    for (const c of props) if (Math.hypot(c.x - x, c.y - y) < r + c.r) return true;
    for (const v of vehicles) if (v !== self && !v.taken && Math.hypot(v.x - x, v.y - y) < r + VT[v.type].L * .38) return true;
    return false;
  }
  // a legközelebbi szabad hely egy pont körül (spirálban keres)
  function freeSpot(x, y, r = 14) {
    for (let k = 0; k < 80; k++) { const a = k * 2.4, d = k * 6; const nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d; if (!hit(nx, ny, r)) return [nx, ny]; }
    return [x, y];
  }
  return { hit, freeSpot };
}

// =====================================================================
//  APEX UDVAR 3D — állandók és játékadatok (fegyverek, pálya, beállítások).
//  Csak adat: nincs benne Three.js és nincs mellékhatása.
// =====================================================================

export const S = 0.1;                       // 2D egység → 3D egység (méter)
export const TAU = Math.PI * 2;
export const GRAV = 26;
export const HEIGHT = { office: 16, canteen: 7, factory: 13, warehouse: 10, kiosk: 3.5, guard: 3.5 };
export const PALETTE = { skin: 0xe8b98a, pants: 0x2d3748, glass: 0x24323f, tire: 0x1a1a1a };

// ---------------------------------------------------------------- FEGYVEREK
export const WEAPONS = [
  { id: 'wrench',  name: 'Csavarkulcs', icon: '🔧', melee: true, dmg: 34, rate: .42, range: 2.9 },
  { id: 'pistol',  name: 'Pisztoly',    icon: '🔫', dmg: 22, rate: .26, mag: 12, reload: 1.1, spread: .012, inf: true, kick: .012, snd: 1300 },
  { id: 'smg',     name: 'Gépfegyver',  icon: '⚡', dmg: 12, rate: .085, mag: 32, reload: 1.6, spread: .028, auto: true, start: 64, kick: .006, snd: 1600 },
  { id: 'shotgun', name: 'Sörétes',     icon: '💥', dmg: 11, pellets: 8, rate: .8, mag: 6, reload: 2, spread: .075, start: 12, kick: .05, snd: 700 },
  { id: 'rocket',  name: 'Rakétavető',  icon: '🚀', dmg: 95, radius: 7, rate: 1.1, mag: 1, reload: 1.5, spread: 0, rocket: true, start: 4, kick: .06, snd: 420 },
];
export const WI = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));

// fedezékek, hordók, felvehető tárgyak, újraéledési pontok (2D egységben)
export const COVER = [
  { x: 2190, y: 1300, w: 130, h: 50, h3: 5.2, color: 0xc0392b, kind: 'container' },
  { x: 2190, y: 1372, w: 130, h: 50, h3: 5.2, color: 0x2e86de, kind: 'container' },
  { x: 2360, y: 1305, w: 50, h: 130, h3: 5.2, color: 0x27ae60, kind: 'container' },
  { x: 2450, y: 1305, w: 50, h: 130, h3: 5.2, color: 0xe67e22, kind: 'container' },
  { x: 250, y: 585, w: 40, h: 40, h3: 3, color: 0xa0753f, kind: 'crate' },
  { x: 300, y: 600, w: 28, h: 28, h3: 2, color: 0xb88a4c, kind: 'crate' },
  { x: 590, y: 582, w: 40, h: 40, h3: 3, color: 0xa0753f, kind: 'crate' },
  { x: 640, y: 600, w: 28, h: 28, h3: 2, color: 0xb88a4c, kind: 'crate' },
  { x: 1600, y: 1480, w: 60, h: 40, h3: 1.6, color: 0x9c7a4a, kind: 'pallet' },
  { x: 1980, y: 1480, w: 60, h: 40, h3: 2.4, color: 0x9c7a4a, kind: 'pallet' },
  { x: 2440, y: 520, w: 80, h: 80, h3: 1, color: 0x6b7277, kind: 'tower' },
];
export const BARREL_SPOTS = [[1460, 705], [1520, 712], [2330, 700], [700, 645], [2160, 1460], [1340, 1110], [880, 1640]];
export const PICKUP_SPOTS = [
  ['smg', 950, 655], ['smg', 2300, 1475], ['shotgun', 500, 950], ['shotgun', 1700, 705],
  ['rocket', 2500, 1650], ['rocket', 100, 300], ['health', 1330, 1160], ['health', 800, 1300], ['health', 1110, 565], ['health', 2300, 960],
];
export const SPAWNS = [[1230, 980], [600, 830], [1900, 830], [1230, 300], [1230, 1500], [700, 1300], [2300, 960], [1800, 1560], [400, 960], [2100, 830]];

// ---------------------------------------------------------------- GRAFIKA
export const GFX_PRESETS = {
  low:    { name: 'Alacsony', scale: .75, shadow: 0, shadowMap: 1024, particles: .45, view: 230, snow: 450,  wind: false, dust: false, aa: false, post: false, bloom: false, ao: false },
  medium: { name: 'Közepes',  scale: 1,   shadow: 1, shadowMap: 2048, particles: .8,  view: 330, snow: 1000, wind: true,  dust: true,  aa: true,  post: true,  bloom: true,  ao: false },
  high:   { name: 'Magas',    scale: 1,   shadow: 2, shadowMap: 2048, particles: 1,   view: 460, snow: 1600, wind: true,  dust: true,  aa: true,  post: true,  bloom: true,  ao: true, dpr: 1.5 },
};

// a játékos beállításai a böngészőben (minőség, nézet, látószög…)
export function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('apex3d-set') || '{}'); } catch { }
  return Object.assign({ q: 'medium', adaptive: true, fov: 78, cam: 'fps', perf: false, retro: false }, saved);
}
export function saveSettings(set) { try { localStorage.setItem('apex3d-set', JSON.stringify(set)); } catch { } }

// ---------------------------------------------------------------- EGYÉB
export const HATS = { 9: '#ff6b6b', 5: '#ffffff', 4: '#ffffff' };
export const BOT_LINES = ['Fedezékbe! 😅', 'Kávé? ☕', 'Nem ér hátulról!', 'Ne parkolj a rakodóra!', 'Ki dobta el a csavarkulcsot?'];
// belső nézetes fegyver hangeseményei: [szűrő frekvencia, hossz, hangerő]
export const VM_SND = { magOut: [1300, .05, .012], magIn: [1800, .06, .016], rack: [2300, .07, .017], shell: [1600, .045, .012], pump: [950, .09, .02], load: [700, .12, .018], click: [2600, .03, .01], cloth: [480, .2, .008], tap: [1200, .04, .012], whoosh: [620, .17, .011], catch: [1000, .05, .014], equip: [1100, .06, .011] };
// admin csalások (csak rank 9): [kulcs, név, leírás]
export const CHEATS = [
  ['aim', 'Aimbot', 'célzáskor/lövéskor ráfordul a legközelebbi fejre'],
  ['trigger', 'Triggerbot', 'magától lő, ha valaki a célkeresztben van'],
  ['esp', 'Falonátlátás (ESP)', 'mindenkit látsz kerettel, távolsággal, életerővel'],
  ['god', 'Halhatatlanság', 'nem sebződsz'],
  ['ammo', 'Végtelen lőszer', 'minden fegyver, nincs újratöltés'],
  ['rapid', 'Gyorstüzelés', '3× gyorsabb lövés'],
  ['oneshot', 'Egylövéses', '10× sebzés'],
  ['boom', 'Robbanó lövedék', 'minden golyó kis robbanás'],
  ['speed', 'Gyorsaság', '1,8× gyorsabb futás és autó'],
  ['moon', 'Holdugrás', 'hatalmas ugrás, lassú esés'],
];

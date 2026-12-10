// =====================================================================
//  APEX UDVAR — rejtett, felülnézetes többjátékos gyárudvar.
//  Aki egyszerre van bent, látja egymást: séta, járművek, duda, buborék.
// =====================================================================

const W = 2600, H = 1800;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const angLerp = (a, b, k) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- VILÁG
const ROADS = [
  { x: 0, y: 760, w: W, h: 140, dir: 'h' },
  { x: 1160, y: 0, w: 140, h: H, dir: 'v' },
];
const LOTS = [
  { x: 160, y: 1000, w: 920, h: 640, kind: 'parking' },
  { x: 1400, y: 670, w: 1000, h: 90, kind: 'apron' },
  { x: 1400, y: 1450, w: 760, h: 230, kind: 'dock' },
  { x: 2160, y: 900, w: 300, h: 360, kind: 'plaza' },
];
const BUILDINGS = [
  { x: 180, y: 140, w: 520, h: 400, name: 'IRODA', kind: 'office', roof: '#5d6670' },
  { x: 770, y: 190, w: 300, h: 300, name: 'ÉTKEZŐ', kind: 'canteen', roof: '#7d5a40' },
  { x: 1420, y: 130, w: 960, h: 520, name: 'ÜZEM 1', kind: 'factory', roof: '#55655c' },
  { x: 1420, y: 1010, w: 700, h: 430, name: 'RAKTÁR', kind: 'warehouse', roof: '#6f6250' },
  { x: 2260, y: 1110, w: 150, h: 100, name: 'KÁVÉ', kind: 'kiosk', roof: '#9b4a2c' },
  { x: 2470, y: 920, w: 80, h: 64, name: 'PORTA', kind: 'guard', roof: '#47515c' },
];
const R0 = rng(7);
const TREES = [];
for (let x = 90; x < 1120; x += 150) TREES.push({ x, y: 705 + R0() * 10, r: 26 + R0() * 10 });
for (let x = 1360; x < W - 60; x += 170) if (x < 1400 || x > 2420) TREES.push({ x, y: 960, r: 24 + R0() * 8 });
for (let y = 1060; y < 1620; y += 140) TREES.push({ x: 110, y, r: 24 + R0() * 8 });
for (let x = 240; x < 1060; x += 160) TREES.push({ x, y: 1690, r: 26 + R0() * 10 });
for (const [x, y] of [[740, 600], [880, 590], [1020, 610], [110, 90], [2490, 1400], [2500, 1560], [2380, 1700], [1340, 1720], [1080, 80]]) TREES.push({ x, y, r: 28 + R0() * 10 });
const LAMPS = [];
for (let x = 100; x < W; x += 230) if (x < 1130 || x > 1330) { LAMPS.push({ x, y: 748 }); LAMPS.push({ x: x + 115, y: 912 }); }
for (let y = 100; y < H; y += 230) if (y < 730 || y > 930) { LAMPS.push({ x: 1148, y }); LAMPS.push({ x: 1312, y: y + 115 }); }
for (const [x, y] of [[420, 1200], [820, 1200], [420, 1480], [820, 1480], [2300, 960], [1780, 1560], [2000, 1560]]) LAMPS.push({ x, y });
const KIOSK = { x: 2335, y: 1240 };
const BOARD = { x: 1330, y: 990 };
const SPAWN = { x: 1230, y: 980 };
const SOLIDS = [...BUILDINGS.map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h })), ...TREES.map(t => ({ x: t.x - 8, y: t.y - 8, w: 16, h: 16 }))];

const VT = {
  car:      { L: 46, Wd: 22, max: 340, acc: 270, turn: 2.6, grip: 5,  name: 'autó' },
  forklift: { L: 36, Wd: 20, max: 150, acc: 190, turn: 3.3, grip: 9,  name: 'targonca' },
  van:      { L: 60, Wd: 26, max: 270, acc: 170, turn: 2.0, grip: 6,  name: 'kisteherautó' },
  cart:     { L: 30, Wd: 18, max: 210, acc: 250, turn: 3.5, grip: 7,  name: 'golfkocsi' },
};
const CAR_COLORS = ['#c0392b', '#2e86de', '#f1c40f', '#ecf0f1', '#27ae60', '#8e44ad', '#2c3e50', '#e67e22'];
function initialVehicles() {
  const r = rng(42), list = [];
  const rows = [[1030, Math.PI / 2], [1255, -Math.PI / 2], [1345, Math.PI / 2], [1570, -Math.PI / 2]];
  for (const [y, a] of rows) for (let i = 0; i < 16; i++) if (r() < .38) list.push({ type: 'car', x: 205 + i * 55, y: y + 45, a, color: CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] });
  list.push({ type: 'forklift', x: 1500, y: 1530, a: -Math.PI / 2, color: '#f2b705' }, { type: 'forklift', x: 1570, y: 1530, a: -Math.PI / 2, color: '#f2b705' });
  list.push({ type: 'van', x: 1880, y: 1560, a: -Math.PI / 2, color: '#f4f4f4' });
  list.push({ type: 'cart', x: 300, y: 600, a: 0, color: '#ffffff' });
  list.push({ type: 'car', x: 2060, y: 715, a: Math.PI, color: '#111' });
  return list.map((v, i) => ({ ...v, id: 'v' + i, vx: 0, vy: 0 }));
}

// ---------------------------------------------------------------- RAJZOLÁS: TALAJ
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function buildGround(flat = false) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(3);
  g.fillStyle = '#4a7436'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < .5 ? '30,60,20' : '120,160,80'},${r() * .12})`; g.beginPath(); g.arc(r() * W, r() * H, 4 + r() * 26, 0, TAU); g.fill(); }
  // járdák
  g.fillStyle = '#9ba1a6';
  for (const rd of ROADS) rd.dir === 'h' ? g.fillRect(rd.x, rd.y - 22, rd.w, rd.h + 44) : g.fillRect(rd.x - 22, rd.y, rd.w + 44, rd.h);
  for (const l of LOTS) g.fillRect(l.x - 14, l.y - 14, l.w + 28, l.h + 28);
  for (const b of BUILDINGS) g.fillRect(b.x - 18, b.y - 18, b.w + 36, b.h + 36);
  // járdalapok rácsa csak a járdán
  g.save(); g.beginPath();
  for (const rd of ROADS) rd.dir === 'h' ? g.rect(rd.x, rd.y - 22, rd.w, rd.h + 44) : g.rect(rd.x - 22, rd.y, rd.w + 44, rd.h);
  for (const l of LOTS) g.rect(l.x - 14, l.y - 14, l.w + 28, l.h + 28);
  for (const b of BUILDINGS) g.rect(b.x - 18, b.y - 18, b.w + 36, b.h + 36);
  g.clip(); g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.restore();
  // aszfalt
  const asphalt = (x, y, w, h) => {
    g.fillStyle = '#383b40'; g.fillRect(x, y, w, h);
    for (let i = 0; i < w * h / 900; i++) { g.fillStyle = `rgba(255,255,255,${r() * .05})`; g.fillRect(x + r() * w, y + r() * h, 2, 2); }
  };
  for (const rd of ROADS) asphalt(rd.x, rd.y, rd.w, rd.h);
  for (const l of LOTS) asphalt(l.x, l.y, l.w, l.h);
  // útburkolati jelek
  g.strokeStyle = '#e9e9e9'; g.lineWidth = 3;
  const hr = ROADS[0], vr = ROADS[1];
  g.beginPath(); g.moveTo(0, hr.y + 6); g.lineTo(vr.x, hr.y + 6); g.moveTo(vr.x + vr.w, hr.y + 6); g.lineTo(W, hr.y + 6);
  g.moveTo(0, hr.y + hr.h - 6); g.lineTo(vr.x, hr.y + hr.h - 6); g.moveTo(vr.x + vr.w, hr.y + hr.h - 6); g.lineTo(W, hr.y + hr.h - 6);
  g.moveTo(vr.x + 6, 0); g.lineTo(vr.x + 6, hr.y); g.moveTo(vr.x + 6, hr.y + hr.h); g.lineTo(vr.x + 6, H);
  g.moveTo(vr.x + vr.w - 6, 0); g.lineTo(vr.x + vr.w - 6, hr.y); g.moveTo(vr.x + vr.w - 6, hr.y + hr.h); g.lineTo(vr.x + vr.w - 6, H); g.stroke();
  g.strokeStyle = '#f2c230'; g.setLineDash([26, 22]); g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, hr.y + hr.h / 2); g.lineTo(vr.x - 40, hr.y + hr.h / 2); g.moveTo(vr.x + vr.w + 40, hr.y + hr.h / 2); g.lineTo(W, hr.y + hr.h / 2);
  g.moveTo(vr.x + vr.w / 2, 0); g.lineTo(vr.x + vr.w / 2, hr.y - 40); g.moveTo(vr.x + vr.w / 2, hr.y + hr.h + 40); g.lineTo(vr.x + vr.w / 2, H); g.stroke();
  g.setLineDash([]);
  // zebrák
  g.fillStyle = '#ececec';
  for (let i = 0; i < 7; i++) {
    g.fillRect(vr.x - 34, hr.y + 10 + i * 18, 26, 10); g.fillRect(vr.x + vr.w + 8, hr.y + 10 + i * 18, 26, 10);
    g.fillRect(vr.x + 10 + i * 18, hr.y - 34, 10, 26); g.fillRect(vr.x + 10 + i * 18, hr.y + hr.h + 8, 10, 26);
  }
  // parkoló
  const P = LOTS[0];
  g.strokeStyle = '#e6e6e6'; g.lineWidth = 2;
  for (const [y, d] of [[1030, 90], [1255, 90], [1345, 90], [1550, 90]]) for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(180 + i * 55, y); g.lineTo(180 + i * 55, y + d); g.stroke(); }
  g.font = '700 70px "Chakra Petch", sans-serif'; g.fillStyle = 'rgba(255,255,255,.35)'; g.textAlign = 'center'; g.fillText('P', P.x + P.w / 2, P.y + 335);
  // rakodó sárga sraffozás
  const D = LOTS[2];
  g.save(); g.beginPath(); g.rect(D.x, D.y, D.w, 60); g.clip();
  g.strokeStyle = '#e0b020'; g.lineWidth = 10;
  for (let x = D.x - 80; x < D.x + D.w + 80; x += 34) { g.beginPath(); g.moveTo(x, D.y); g.lineTo(x + 60, D.y + 60); g.stroke(); }
  g.restore();
  // plaza burkolat a kávézónál
  const Z = LOTS[3];
  g.fillStyle = '#b8a48a'; g.fillRect(Z.x, Z.y, Z.w, Z.h);
  g.strokeStyle = 'rgba(80,60,40,.25)'; g.lineWidth = 1;
  for (let x = Z.x; x < Z.x + Z.w; x += 20) for (let y = Z.y; y < Z.y + Z.h; y += 20) g.strokeRect(x + ((y / 20) % 2) * 10, y, 20, 20);
  // épületek árnyéka + teteje
  if (!flat) {
    for (const b of BUILDINGS) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(b.x + 14, b.y + 16, b.w, b.h); }
    for (const b of BUILDINGS) drawRoof(g, b, r);
  }
  // kerítés
  g.strokeStyle = '#2b2f33'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8);
  g.fillStyle = '#2b2f33'; for (let x = 4; x < W; x += 60) { g.fillRect(x - 3, 1, 6, 8); g.fillRect(x - 3, H - 9, 6, 8); }
  for (let y = 4; y < H; y += 60) { g.fillRect(1, y - 3, 8, 6); g.fillRect(W - 9, y - 3, 8, 6); }
  // hirdetőtábla
  g.fillStyle = '#5b3a1e'; g.fillRect(BOARD.x - 18, BOARD.y - 6, 36, 12); g.fillStyle = '#f4ead2'; g.fillRect(BOARD.x - 15, BOARD.y - 4, 30, 8);
  return c;
}
function drawRoof(g, b, r) {
  g.save();
  g.fillStyle = b.roof; g.fillRect(b.x, b.y, b.w, b.h);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
  if (b.kind === 'factory') {
    for (let x = b.x + 20; x < b.x + b.w - 20; x += 60) {
      const gr = g.createLinearGradient(x, 0, x + 40, 0); gr.addColorStop(0, '#7fa3b5'); gr.addColorStop(1, '#3d5866');
      g.fillStyle = gr; g.fillRect(x, b.y + 20, 26, b.h - 40); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 26, b.y + 20, 8, b.h - 40);
    }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#9aa3a8'; g.fillRect(b.x + 60 + i * 150, b.y + b.h - 70, 44, 34); g.fillStyle = '#5f676c'; g.beginPath(); g.arc(b.x + 82 + i * 150, b.y + b.h - 53, 12, 0, TAU); g.fill(); }
  } else if (b.kind === 'office') {
    for (let x = b.x + 30; x < b.x + b.w - 60; x += 64) for (let y = b.y + 30; y < b.y + b.h - 80; y += 46) {
      g.fillStyle = '#1f3a5f'; g.fillRect(x, y, 56, 38); g.strokeStyle = 'rgba(160,200,255,.35)'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 14, y); g.lineTo(x + k * 14, y + 38); g.stroke(); }
    }
    g.fillStyle = '#8b949b'; g.fillRect(b.x + b.w - 80, b.y + b.h - 70, 50, 40);
  } else if (b.kind === 'warehouse') {
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 6;
    for (let x = b.x + 10; x < b.x + b.w; x += 16) { g.beginPath(); g.moveTo(x, b.y + 4); g.lineTo(x, b.y + b.h - 4); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#2a2a2a'; g.fillRect(b.x + 40 + i * 110, b.y + b.h - 6, 70, 18); g.fillStyle = '#e0b020'; g.fillRect(b.x + 40 + i * 110, b.y + b.h + 10, 70, 4); }
  } else if (b.kind === 'canteen') {
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let y = b.y + 10; y < b.y + b.h; y += 22) g.fillRect(b.x + 4, y, b.w - 8, 10);
    g.fillStyle = '#5c4033'; g.fillRect(b.x + b.w - 70, b.y + 40, 34, 34); g.fillStyle = '#2b2b2b'; g.fillRect(b.x + b.w - 63, b.y + 47, 20, 20);
  } else if (b.kind === 'kiosk') {
    for (let x = b.x; x < b.x + b.w; x += 20) { g.fillStyle = (x - b.x) / 20 % 2 ? '#fff' : '#c0392b'; g.fillRect(x, b.y, 20, b.h); }
  }
  g.font = `700 ${b.w > 400 ? 64 : b.w > 200 ? 34 : 18}px "Chakra Petch", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = b.kind === 'kiosk' ? '#3a1408' : 'rgba(255,255,255,.28)';
  g.fillText(b.name, b.x + b.w / 2, b.y + b.h / 2 + (b.kind === 'factory' ? -10 : 0));
  g.restore();
}
function buildTop() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = rng(9);
  for (const t of TREES) {
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(t.x + 10, t.y + 12, t.r, 0, TAU); g.fill();
    for (let k = 0; k < 7; k++) {
      const a = r() * TAU, d = r() * t.r * .45;
      g.fillStyle = ['#2f5d2a', '#3b7033', '#4b8a3e', '#5aa04a'][Math.min(3, Math.floor(k / 2))];
      g.beginPath(); g.arc(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * (1 - k * .09), 0, TAU); g.fill();
    }
  }
  // napernyők a kávézónál
  for (const [x, y, col] of [[2200, 1000, '#e74c3c'], [2290, 1000, '#f1c40f'], [2380, 1000, '#27ae60'], [2200, 1250, '#2e86de']]) {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + 6, y + 8, 26, 0, TAU); g.fill();
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fff' : col; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 26, k * TAU / 8, (k + 1) * TAU / 8); g.fill(); }
  }
  // sorompó a portánál
  g.fillStyle = '#333'; g.fillRect(2452, 900, 10, 10);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#d32f2f'; g.fillRect(2454 - 2, 905 - (i + 1) * 22, 6, 22); }
  // lámpaoszlopok
  for (const l of LAMPS) { g.fillStyle = '#25282b'; g.beginPath(); g.arc(l.x, l.y, 5, 0, TAU); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(l.x, l.y, 2.5, 0, TAU); g.fill(); }
  return c;
}

// ---------------------------------------------------------------- RAJZOLÁS: SZEREPLŐK
function drawVehicle(g, v, t) {
  const T = VT[v.type], L = T.L, Wd = T.Wd;
  g.save(); g.translate(v.x, v.y);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.save(); g.translate(4, 5); g.rotate(v.a); rr(g, -L / 2, -Wd / 2, L, Wd, 6); g.fill(); g.restore();
  g.rotate(v.a);
  if (v.type === 'forklift') {
    g.fillStyle = '#9aa0a6'; g.fillRect(L / 2 - 2, -Wd / 2 + 3, 16, 3); g.fillRect(L / 2 - 2, Wd / 2 - 6, 16, 3);
    g.fillStyle = '#444'; g.fillRect(L / 2 - 6, -Wd / 2 - 1, 5, Wd + 2);
    g.fillStyle = v.color; rr(g, -L / 2, -Wd / 2, L - 6, Wd, 4); g.fill();
    g.fillStyle = '#3a3a3a'; rr(g, -L / 2, -Wd / 2, 9, Wd, 3); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 2; g.strokeRect(-L / 2 + 10, -Wd / 2 + 3, 16, Wd - 6);
    g.beginPath(); g.moveTo(-L / 2 + 18, -Wd / 2 + 3); g.lineTo(-L / 2 + 18, Wd / 2 - 3); g.stroke();
  } else {
    g.fillStyle = '#111'; for (const sx of [-L * .3, L * .3]) for (const sy of [-Wd / 2 - 1, Wd / 2 - 3]) g.fillRect(sx - 5, sy, 10, 4);
    g.fillStyle = v.color; rr(g, -L / 2, -Wd / 2, L, Wd, v.type === 'van' ? 4 : 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, -L / 2 + 2, -Wd / 2 + 2, L - 4, Wd / 3, 4); g.fill();
    if (v.type === 'van') {
      g.fillStyle = '#9ecbe6'; rr(g, L / 2 - 16, -Wd / 2 + 3, 8, Wd - 6, 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-L / 2 + 4, -Wd / 2 + 4, L - 24, Wd - 8);
      g.fillStyle = '#3a9d5d'; g.font = '700 7px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.rotate(Math.PI / 2); g.fillText('APEX', 0, 8); g.restore();
    } else if (v.type === 'cart') {
      g.fillStyle = 'rgba(30,30,30,.25)'; rr(g, -L / 2 + 3, -Wd / 2 + 2, L - 10, Wd - 4, 4); g.fill();
      g.fillStyle = '#2f9c58'; rr(g, -L / 2 + 2, -Wd / 2 + 1, L - 12, Wd - 2, 4); g.fill();
    } else {
      g.fillStyle = '#9ecbe6'; rr(g, L * .12, -Wd / 2 + 3, 8, Wd - 6, 2); g.fill();
      g.fillStyle = '#7aa7c2'; rr(g, -L * .36, -Wd / 2 + 3, 6, Wd - 6, 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; rr(g, -L * .24, -Wd / 2 + 3, L * .34, Wd - 6, 3); g.fill();
    }
    g.fillStyle = '#ffe9a8'; g.fillRect(L / 2 - 3, -Wd / 2 + 2, 3, 4); g.fillRect(L / 2 - 3, Wd / 2 - 6, 3, 4);
    g.fillStyle = v.brake ? '#ff3030' : '#8b1a1a'; g.fillRect(-L / 2, -Wd / 2 + 2, 2, 4); g.fillRect(-L / 2, Wd / 2 - 6, 2, 4);
  }
  if (v.driver) { g.fillStyle = v.driverColor || '#fff'; g.beginPath(); g.arc(v.type === 'forklift' ? -L / 2 + 18 : 0, -Wd * .15, 3.5, 0, TAU); g.fill(); }
  g.restore();
}
function drawPerson(g, p, t) {
  g.save(); g.translate(p.x, p.y);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(3, 4, 11, 9, 0, 0, TAU); g.fill();
  g.rotate(p.a + (p.knock ? t * 14 : 0));
  const sw = Math.sin(p.walk || 0) * 4.5;
  g.fillStyle = '#2d3748'; g.beginPath(); g.ellipse(sw, -4.5, 4.5, 3, 0, 0, TAU); g.ellipse(-sw, 4.5, 4.5, 3, 0, 0, TAU); g.fill();
  g.fillStyle = p.color || '#3a9d5d'; g.beginPath(); g.ellipse(0, 0, 6.5, 11, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-1.5, -10, 3, 20);
  g.fillStyle = '#e8b98a'; g.beginPath(); g.arc(-sw * .8, -11.5, 2.6, 0, TAU); g.arc(sw * .8, 11.5, 2.6, 0, TAU); g.fill();
  g.fillStyle = p.hat || '#f6c945'; g.beginPath(); g.arc(1, 0, 6.2, 0, TAU); g.fill();
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(5.5, 0, 2, 5.5, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-4, -1, 8, 2);
  g.restore();
  if (p.knock) for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText('⭐', p.x + Math.cos(a) * 14, p.y - 16 + Math.sin(a) * 5); }
}
function drawTag(g, p, z) {
  const y = p.y - (p.veh ? 30 : 22);
  g.font = `600 ${11 / Math.max(.8, z)}px "IBM Plex Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  const w = g.measureText(p.u).width + 12;
  g.fillStyle = 'rgba(10,20,15,.65)'; rr(g, p.x - w / 2, y - 15 / Math.max(.8, z), w, 15 / Math.max(.8, z), 7); g.fill();
  g.fillStyle = p.me ? '#ffd27a' : '#fff'; g.fillText(p.u, p.x, y - 1);
  if (p.say && p.sayUntil > performance.now()) {
    const lines = wrap(p.say, 26).slice(0, 3);
    g.font = `500 ${12 / Math.max(.8, z)}px "IBM Plex Sans", sans-serif`;
    const lh = 15 / Math.max(.8, z), bw = Math.max(...lines.map(l => g.measureText(l).width)) + 16, bh = lines.length * lh + 10, by = y - 20 - bh;
    g.fillStyle = '#fff'; rr(g, p.x - bw / 2, by, bw, bh, 9); g.fill();
    g.beginPath(); g.moveTo(p.x - 5, by + bh); g.lineTo(p.x, by + bh + 6); g.lineTo(p.x + 5, by + bh); g.fill();
    g.fillStyle = '#1d2327'; g.textBaseline = 'top'; lines.forEach((l, i) => g.fillText(l, p.x, by + 5 + i * lh));
  }
  if (p.emo && p.emoUntil > performance.now()) {
    const k = 1 - (p.emoUntil - performance.now()) / 2000;
    g.globalAlpha = 1 - k; g.font = '26px sans-serif'; g.textBaseline = 'bottom'; g.fillText(p.emo, p.x, y - 18 - k * 30); g.globalAlpha = 1;
  }
}
function wrap(s, n) { const out = []; let cur = ''; for (const w of s.split(/\s+/)) { if ((cur + ' ' + w).trim().length > n) { if (cur) out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) out.push(cur); return out; }

// ---------------------------------------------------------------- JÁTÉK
let G = null;

export function openLobby({ api, me, toast, unlock, chime, onSwitch, onClose }) {
  if (G) return;
  const root = document.createElement('div');
  root.className = 'lob';
  root.innerHTML = `
    <canvas class="lob-c"></canvas>
    <div class="lob-hud">
      <div class="lob-title"><b>APEX</b> UDVAR <span id="lobOn">1 bent</span></div>
      <ul class="lob-list" id="lobList"></ul>
    </div>
    <button class="lob-x" id="lobX">Kilépés a menübe (Esc)</button>
    <button class="lob-sw" id="lobSw" title="Váltás 3D nézetre">🧊 3D</button>
    <div class="lob-help" id="lobHelp">
      <b>Irányítás</b>
      <span><kbd>WASD</kbd> / <kbd>nyilak</kbd> mozgás</span>
      <span><kbd>E</kbd> beszállás / kiszállás / használat</span>
      <span><kbd>Space</kbd> kézifék · <kbd>H</kbd> duda</span>
      <span><kbd>T</kbd> vagy <kbd>Enter</kbd> beszéd</span>
      <span><kbd>1</kbd>–<kbd>4</kbd> emoji · <kbd>N</kbd> éjjel/nappal · <kbd>M</kbd> hang</span>
      <small>F1 / ? elrejti ezt</small>
    </div>
    <div class="lob-prompt" id="lobPrompt" hidden></div>
    <div class="lob-speed" id="lobSpeed" hidden></div>
    <canvas class="lob-mini" id="lobMini" width="220" height="152"></canvas>
    <form class="lob-chat" id="lobChat" hidden><input maxlength="90" placeholder="Mondj valamit… (Enter)" autocomplete="off"></form>
    <div class="lob-touch" id="lobTouch"><div class="stick"><i></i></div><div class="btns"><button data-k="e">E</button><button data-k="h">📯</button><button data-k="t">💬</button></div></div>`;
  document.body.appendChild(root);
  document.body.classList.add('lob-open');

  const cv = root.querySelector('.lob-c'), g = cv.getContext('2d');
  const light = document.createElement('canvas'), lg = light.getContext('2d');
  const mini = root.querySelector('#lobMini'), mg = mini.getContext('2d');
  const ground = buildGround(), top = buildTop();
  const skid = document.createElement('canvas'); skid.width = W; skid.height = H; const sg = skid.getContext('2d');
  const miniBg = document.createElement('canvas'); miniBg.width = 220; miniBg.height = 152; miniBg.getContext('2d').drawImage(ground, 0, 0, 220, 152);

  const hats = { 9: '#ff6b6b', 5: '#ffffff', 4: '#ffffff' };
  const P = { id: me.id, u: me.username, color: me.color || '#3a9d5d', hat: hats[me.rank] || '#f6c945', me: true,
    x: SPAWN.x + (Math.random() - .5) * 60, y: SPAWN.y + (Math.random() - .5) * 30, a: -Math.PI / 2, walk: 0, veh: null, knockUntil: 0, boostUntil: 0 };
  const vehicles = initialVehicles();
  const remotes = new Map();
  const keys = new Set();
  const pigeons = Array.from({ length: 14 }, (_, i) => ({ x: 820 + Math.random() * 260, y: 520 + Math.random() * 120, a: Math.random() * TAU, fly: 0, t: Math.random() * 3 }));
  let cam = { x: P.x, y: P.y, z: 1, shake: 0 }, last = performance.now(), raf, sendT = 0, lastSent = '', night = isNight(), muted = false;
  let dpr = 1, cw = 0, ch = 0, touchVec = null;
  const bonked = new Map();

  function isNight() { const h = new Date().getHours(); return h >= 19 || h < 6; }
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1); cw = innerWidth; ch = innerHeight;
    cv.width = light.width = cw * dpr; cv.height = light.height = ch * dpr;
  }
  resize(); addEventListener('resize', resize);

  // ---------- hang ----------
  let ac, engine;
  const audio = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
  // puha hangok: csak szinusz, lágy be- és kiúsztatás, halk hangerő, kellemes hangtartomány
  function beep(freqs, dur = .2, _type, vol = .04) {
    if (muted) return;
    try {
      const a = audio(); let t = a.currentTime;
      const v = Math.min(.025, vol * .4), d = Math.max(.12, dur);
      for (const f0 of freqs) {
        const f = clamp(f0, 260, 900), o = a.createOscillator(), gg = a.createGain();
        o.type = 'sine'; o.frequency.value = f;
        gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(v, t + .03); gg.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(gg).connect(a.destination); o.start(t); o.stop(t + d + .02); t += d * .6;
      }
    } catch { }
  }
  const honk = (vol = .07) => { beep([523, 659], .18, 'sine', vol); };
  // nincs folyamatos motorzúgás
  function engineOn() { }
  function engineOff() { }

  // ---------- hálózat ----------
  const net = api.lobby(me, {
    onState(s) {
      if (!s || s.id === me.id) return;
      let r = remotes.get(s.id);
      if (!r) { r = { ...s, rx: s.x, ry: s.y, ra: s.a, walk: 0 }; remotes.set(s.id, r); renderList(); }
      Object.assign(r, s, { seen: performance.now() });
    },
    onEvent(e) {
      if (!e || e.id === me.id) return;
      const r = remotes.get(e.id);
      if (e.k === 'hi') { toast(`🚶 <b>${esc(e.u)}</b> kijött az udvarra.`, 2600); beep([660, 880], .08, 'triangle', .04); sendState(true); }
      if (e.k === 'bye') { remotes.delete(e.id); renderList(); }
      if (!r) return;
      if (e.k === 'say') { r.say = e.text; r.sayUntil = performance.now() + 6000; beep([1200], .04, 'sine', .03); }
      if (e.k === 'emo') { r.emo = e.e; r.emoUntil = performance.now() + 2000; }
      if (e.k === 'honk') { const d = Math.hypot(r.rx - P.x, r.ry - P.y); if (d < 900) honk(.07 * (1 - d / 900)); r.emo = '📯'; r.emoUntil = performance.now() + 900; }
      if (e.k === 'bonk' && e.to === me.id) { P.knockUntil = performance.now() + 2200; toast(`😵 <b>${esc(r.u)}</b> elgázolt egy ${esc(VT[r.veh]?.name || 'járművel')}! (semmi baj, csak csillagokat látsz)`, 3500); beep([200, 150], .15, 'triangle', .06); }
    },
    onLeave(id) { remotes.delete(id); renderList(); },
  });
  function state() {
    const v = P.veh;
    return { id: me.id, u: me.username, c: P.color, h: P.hat, x: Math.round(v ? v.x : P.x), y: Math.round(v ? v.y : P.y), a: +(v ? v.a : P.a).toFixed(2),
      veh: v ? v.type : null, vc: v ? v.color : null, s: Math.round(v ? Math.hypot(v.vx, v.vy) : P.moving ? 1 : 0), k: P.knockUntil > performance.now() ? 1 : 0, br: v?.brake ? 1 : 0 };
  }
  function sendState(force) {
    const s = state(), key = `${s.x},${s.y},${s.a},${s.veh},${s.k}`;
    const now = performance.now();
    if (force || (key !== lastSent && now - sendT > 140) || now - sendT > 1500) { net.state(s); lastSent = key; sendT = now; }
  }
  net.event({ id: me.id, k: 'hi', u: me.username }); sendState(true);
  setTimeout(() => sendState(true), 600);
  // háttérbe tett lapon a rajzolás leáll, de a jelenlétet továbbra is küldjük
  const beat = setInterval(() => sendState(false), 1000);

  // demóban két „kolléga” sétálgat, hogy ne legyen üres
  const bots = api.mode === 'demo' ? [
    { id: 'bot-bela', u: 'kovacs.bela', c: '#b7791f', h: '#ffffff', x: 1300, y: 1050, a: 0, veh: null, tx: 0, ty: 0, wait: 0 },
    { id: 'bot-anna', u: 'szabo.anna', c: '#c05621', h: '#f6c945', x: 2250, y: 1300, a: 0, veh: null, tx: 0, ty: 0, wait: 0 },
  ] : [];
  for (const b of bots) remotes.set(b.id, { ...b, rx: b.x, ry: b.y, ra: 0, seen: Infinity, bot: true });
  const BOT_LINES = ['Valaki látta a targonca kulcsát?', 'Kávé? ☕', 'Szép idő van ma az udvaron.', 'Ne parkolj a rakodóra! 😅', 'Mindjárt műszakváltás.'];

  // ---------- billentyűzet ----------
  const chatForm = root.querySelector('#lobChat'), chatIn = chatForm.querySelector('input');
  function onKey(e) {
    if (!G) return;
    e.stopPropagation();
    if (!chatForm.hidden) {
      if (e.key === 'Escape') { chatForm.hidden = true; chatIn.blur(); e.preventDefault(); }
      return;
    }
    const k = e.key.toLowerCase();
    if (e.type === 'keyup') { keys.delete(k); return; }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat && !['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '].includes(k)) return;
    keys.add(k);
    if (k === 'escape') close();
    else if (k === 'e') interact();
    else if (k === 'h') { honk(); net.event({ id: me.id, k: 'honk' }); P.emo = '📯'; P.emoUntil = performance.now() + 900; }
    else if (k === 't' || k === 'enter') { e.preventDefault(); chatForm.hidden = false; chatIn.value = ''; setTimeout(() => chatIn.focus(), 0); }
    else if ('1234'.includes(k) && k.length === 1) { const em = ['👋', '😂', '❤️', '🔥'][+k - 1]; P.emo = em; P.emoUntil = performance.now() + 2000; net.event({ id: me.id, k: 'emo', e: em }); }
    else if (k === 'n') { night = !night; toast(night ? '🌙 Éjszakai műszak' : '☀️ Nappal', 1500); }
    else if (k === 'm') { muted = !muted; if (muted) engineOff(); else if (P.veh) engineOn(); toast(muted ? '🔇 Hang kikapcsolva' : '🔊 Hang bekapcsolva', 1500); }
    else if (k === 'f1' || k === '?') { e.preventDefault(); root.querySelector('#lobHelp').classList.toggle('off'); }
  }
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);
  const clearKeys = () => keys.clear();
  addEventListener('blur', clearKeys);
  chatForm.addEventListener('submit', e => {
    e.preventDefault();
    const t = chatIn.value.trim(); chatForm.hidden = true; chatIn.blur();
    if (!t) return;
    P.say = t; P.sayUntil = performance.now() + 6000;
    net.event({ id: me.id, k: 'say', text: t });
  });
  root.querySelector('#lobX').onclick = close;
  root.querySelector('#lobSw').onclick = () => { close(true); setTimeout(() => onSwitch?.(), 420); };

  // ---------- érintés ----------
  const touch = root.querySelector('#lobTouch'), stick = touch.querySelector('.stick'), knob = stick.firstElementChild;
  if ('ontouchstart' in window) touch.classList.add('on');
  stick.addEventListener('touchstart', e => { e.preventDefault(); moveStick(e.touches[0]); }, { passive: false });
  stick.addEventListener('touchmove', e => { e.preventDefault(); moveStick(e.touches[0]); }, { passive: false });
  stick.addEventListener('touchend', () => { touchVec = null; knob.style.transform = ''; });
  function moveStick(tch) {
    const r = stick.getBoundingClientRect(), dx = tch.clientX - r.left - r.width / 2, dy = tch.clientY - r.top - r.height / 2, d = Math.min(1, Math.hypot(dx, dy) / 50) || 0, a = Math.atan2(dy, dx);
    touchVec = { x: Math.cos(a) * d, y: Math.sin(a) * d }; knob.style.transform = `translate(${touchVec.x * 34}px,${touchVec.y * 34}px)`;
  }
  touch.querySelector('.btns').addEventListener('click', e => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (k === 'e') interact();
    if (k === 'h') { honk(); net.event({ id: me.id, k: 'honk' }); }
    if (k === 't') { chatForm.hidden = false; chatIn.focus(); }
  });

  // ---------- ütközés ----------
  function hit(x, y, r, self) {
    if (x < r + 6 || y < r + 6 || x > W - r - 6 || y > H - r - 6) return true;
    for (const s of SOLIDS) if (x + r > s.x && x - r < s.x + s.w && y + r > s.y && y - r < s.y + s.h) return true;
    for (const v of vehicles) if (v !== self && !v.taken && Math.hypot(v.x - x, v.y - y) < r + VT[v.type].L * .38) return true;
    return false;
  }

  // ---------- interakció ----------
  function nearest() {
    let best = null, bd = 46;
    for (const v of vehicles) { const d = Math.hypot(v.x - P.x, v.y - P.y); if (d < bd) { bd = d; best = v; } }
    return best;
  }
  function interact() {
    if (P.knockUntil > performance.now()) return;
    if (P.veh) {
      const v = P.veh, side = { x: -Math.sin(v.a), y: Math.cos(v.a) };
      for (const s of [1, -1, 2, -2]) {
        const nx = v.x + side.x * s * (VT[v.type].Wd + 6), ny = v.y + side.y * s * (VT[v.type].Wd + 6);
        v.taken = false;
        if (!hit(nx, ny, 9, v)) { P.x = nx; P.y = ny; break; }
        v.taken = true;
      }
      v.taken = false; v.driver = false; v.brake = false; v.vx = v.vy = 0; P.veh = null; engineOff(); beep([300, 200], .06, 'square', .04);
      sendState(true); return;
    }
    if (Math.hypot(P.x - KIOSK.x, P.y - KIOSK.y) < 60) {
      P.boostUntil = performance.now() + 15000; P.emo = '☕'; P.emoUntil = performance.now() + 2000;
      net.event({ id: me.id, k: 'emo', e: '☕' }); chime([660, 880, 1100]); toast('☕ Dupla eszpresszó! 15 másodpercig gyorsabb vagy.', 3000);
      unlock?.('yard'); return;
    }
    if (Math.hypot(P.x - BOARD.x, P.y - BOARD.y) < 50) {
      toast('📋 <b>Hirdetőtábla:</b> A targonca kulcsa a targoncában van. · Gyorshajtóknak kávémegvonás. · A galambok etetése tilos (de vicces). · Este égnek a lámpák.', 7000); return;
    }
    const v = nearest();
    if (v) { P.veh = v; v.taken = true; v.driver = true; v.driverColor = P.color; engineOn(); beep([180, 240], .08, 'sawtooth', .04); unlock?.('yard'); sendState(true); }
  }
  function promptText() {
    if (P.veh) return `<kbd>E</kbd> kiszállás · <kbd>H</kbd> duda`;
    if (Math.hypot(P.x - KIOSK.x, P.y - KIOSK.y) < 60) return `<kbd>E</kbd> kávé ☕`;
    if (Math.hypot(P.x - BOARD.x, P.y - BOARD.y) < 50) return `<kbd>E</kbd> hirdetőtábla elolvasása`;
    const v = nearest(); return v ? `<kbd>E</kbd> beszállás: ${VT[v.type].name}` : '';
  }

  // ---------- frissítés ----------
  function input() {
    let x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (touchVec) { x = touchVec.x; y = touchVec.y; }
    return { x, y, brake: keys.has(' ') };
  }
  function update(dt, now) {
    const inp = input(), boost = P.boostUntil > now ? 1.45 : 1, knocked = P.knockUntil > now;
    if (P.veh) drive(P.veh, knocked ? { x: 0, y: 0, brake: true } : inp, dt, boost);
    else if (!knocked) {
      const len = Math.hypot(inp.x, inp.y);
      P.moving = len > .1;
      if (P.moving) {
        const sp = 140 * boost * Math.min(1, len), dx = inp.x / Math.max(1, len) * sp * dt, dy = inp.y / Math.max(1, len) * sp * dt;
        if (!hit(P.x + dx, P.y, 9)) P.x += dx;
        if (!hit(P.x, P.y + dy, 9)) P.y += dy;
        P.a = angLerp(P.a, Math.atan2(inp.y, inp.x), Math.min(1, dt * 14));
        P.walk += dt * 11 * boost;
      }
    }
    // távoli játékosok simítása
    for (const [id, r] of remotes) {
      if (r.bot) botStep(r, dt, now);
      if (!r.bot && now - r.seen > 6000) { remotes.delete(id); renderList(); continue; }
      const k = Math.min(1, dt * 9);
      const dist = Math.hypot(r.x - r.rx, r.y - r.ry);
      if (dist > 400) { r.rx = r.x; r.ry = r.y; }
      r.rx = lerp(r.rx, r.x, k); r.ry = lerp(r.ry, r.y, k); r.ra = angLerp(r.ra, r.a, k);
      if (!r.veh && (dist > .5 || r.s)) r.walk = (r.walk || 0) + dt * 11;
      // elgázolás (csak vicces csillagok)
      if (P.veh && !r.veh && Math.hypot(P.veh.vx, P.veh.vy) > 90 && Math.hypot(r.rx - P.veh.x, r.ry - P.veh.y) < VT[P.veh.type].L * .5 + 8 && (bonked.get(id) || 0) < now) {
        bonked.set(id, now + 2500); r.knockLocal = now + 2200; net.event({ id: me.id, k: 'bonk', to: id }); beep([160, 120], .12, 'triangle', .06);
      }
    }
    // galambok
    for (const b of pigeons) {
      const d = Math.hypot(b.x - P.x, b.y - P.y);
      if (!b.fly && d < 80) { b.fly = 1; b.a = Math.atan2(b.y - P.y, b.x - P.x) + (Math.random() - .5); }
      if (b.fly) { b.x += Math.cos(b.a) * 260 * dt; b.y += Math.sin(b.a) * 260 * dt; b.fly += dt; if (b.fly > 3) { b.fly = 0; b.x = 820 + Math.random() * 260; b.y = 520 + Math.random() * 120; } }
      else { b.t -= dt; if (b.t < 0) { b.t = 1 + Math.random() * 3; b.a = Math.random() * TAU; } if (b.t > 2) { b.x += Math.cos(b.a) * 12 * dt; b.y += Math.sin(b.a) * 12 * dt; } }
    }
    // kamera
    const tx = P.veh ? P.veh.x + P.veh.vx * .35 : P.x, ty = P.veh ? P.veh.y + P.veh.vy * .35 : P.y;
    const speed = P.veh ? Math.hypot(P.veh.vx, P.veh.vy) : 0;
    const tz = (cw < 700 ? .85 : 1.15) - Math.min(.35, speed / 900);
    cam.x = lerp(cam.x, tx, Math.min(1, dt * 5)); cam.y = lerp(cam.y, ty, Math.min(1, dt * 5)); cam.z = lerp(cam.z, tz, Math.min(1, dt * 2));
    cam.shake = Math.max(0, cam.shake - dt * 20);
    sendState(false);
  }
  function drive(v, inp, dt, boost) {
    const T = VT[v.type], f = { x: Math.cos(v.a), y: Math.sin(v.a) };
    let fwd = v.vx * f.x + v.vy * f.y, lat = -v.vx * f.y + v.vy * f.x;
    const thr = -inp.y, steer = inp.x;
    if (thr > 0) fwd += T.acc * boost * thr * dt;
    else if (thr < 0) fwd -= (fwd > 5 ? T.acc * 1.8 : T.acc * .7) * -thr * dt;
    else fwd *= 1 - 1.1 * dt;
    v.brake = thr < 0 && fwd > 5 || inp.brake;
    fwd = clamp(fwd, -T.max * .4, T.max * (boost > 1 ? 1.2 : 1));
    v.a += steer * T.turn * dt * clamp(fwd / 110, -1, 1);
    lat *= Math.max(0, 1 - (inp.brake ? 1.1 : T.grip) * dt);
    if (inp.brake) fwd *= 1 - 1.4 * dt;
    const n = { x: Math.cos(v.a), y: Math.sin(v.a) };
    v.vx = n.x * fwd - n.y * lat; v.vy = n.y * fwd + n.x * lat;
    const r = T.L * .4, nx = v.x + v.vx * dt, ny = v.y + v.vy * dt;
    if (!hit(nx, ny, r, v)) { v.x = nx; v.y = ny; }
    else {
      const sp = Math.hypot(v.vx, v.vy);
      if (!hit(nx, v.y, r, v)) { v.x = nx; v.vy *= -.3; } else if (!hit(v.x, ny, r, v)) { v.y = ny; v.vx *= -.3; } else { v.vx *= -.35; v.vy *= -.35; }
      if (sp > 90) { cam.shake = Math.min(8, sp / 40); }
    }
    // gumicsík
    const rear = { x: v.x - n.x * T.L * .35, y: v.y - n.y * T.L * .35 }, side = { x: -n.y * T.Wd * .4, y: n.x * T.Wd * .4 };
    if (Math.abs(lat) > 55 || (inp.brake && Math.abs(fwd) > 70)) {
      if (v.lastRear) {
        sg.strokeStyle = 'rgba(15,15,15,.45)'; sg.lineWidth = 3.5; sg.lineCap = 'round';
        for (const s of [1, -1]) { sg.beginPath(); sg.moveTo(v.lastRear.x + side.x * s, v.lastRear.y + side.y * s); sg.lineTo(rear.x + side.x * s, rear.y + side.y * s); sg.stroke(); }
      }
      v.lastRear = rear;
    } else v.lastRear = null;
  }
  function botStep(b, dt, now) {
    if (b.wait > 0) { b.wait -= dt; b.s = 0; return; }
    if (!b.tx || Math.hypot(b.tx - b.x, b.ty - b.y) < 10) {
      let tries = 0; do { b.tx = 200 + Math.random() * (W - 400); b.ty = 600 + Math.random() * 1000; } while (hit(b.tx, b.ty, 12) && ++tries < 30);
      b.wait = 1 + Math.random() * 3;
      if (Math.random() < .35) { b.say = BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)]; b.sayUntil = now + 5000; }
      return;
    }
    const a = Math.atan2(b.ty - b.y, b.tx - b.x), dx = Math.cos(a) * 90 * dt, dy = Math.sin(a) * 90 * dt;
    if (!hit(b.x + dx, b.y, 9)) b.x += dx; else b.tx = 0;
    if (!hit(b.x, b.y + dy, 9)) b.y += dy; else b.tx = 0;
    b.a = a; b.s = 1;
  }

  // ---------- kirajzolás ----------
  function render(now) {
    const t = now / 1000, z = cam.z, sx = (Math.random() - .5) * cam.shake, sy = (Math.random() - .5) * cam.shake;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b2a20'; g.fillRect(0, 0, cv.width, cv.height);
    const ox = cw / 2 - (cam.x + sx) * z, oy = ch / 2 - (cam.y + sy) * z;
    g.setTransform(dpr * z, 0, 0, dpr * z, dpr * ox, dpr * oy);
    g.drawImage(ground, 0, 0); g.drawImage(skid, 0, 0);
    for (const b of pigeons) {
      g.save(); g.translate(b.x, b.y); g.rotate(b.a);
      const s = b.fly ? 1 + Math.min(1, b.fly) * .6 : 1; g.scale(s, s);
      g.fillStyle = '#8a8f96'; g.beginPath(); g.ellipse(0, 0, 5, 3, 0, 0, TAU); g.fill();
      if (b.fly) { const fl = Math.sin(t * 40) * 4; g.fillStyle = '#6d727a'; g.beginPath(); g.ellipse(-1, -3 - fl, 3, 5, 0, 0, TAU); g.ellipse(-1, 3 + fl, 3, 5, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#5b6b5f'; g.beginPath(); g.arc(4, 0, 2.2, 0, TAU); g.fill();
      g.restore();
    }
    for (const v of vehicles) if (v !== P.veh) drawVehicle(g, v, t);
    const people = [];
    for (const r of remotes.values()) {
      const p = { u: r.u, x: r.rx, y: r.ry, a: r.ra, color: r.c, hat: r.h, walk: r.walk, veh: r.veh, knock: r.k || (r.knockLocal > now), say: r.say, sayUntil: r.sayUntil, emo: r.emo, emoUntil: r.emoUntil };
      if (r.veh) drawVehicle(g, { type: r.veh, x: r.rx, y: r.ry, a: r.ra, color: r.vc || '#888', driver: true, driverColor: r.c, brake: r.br }, t);
      else drawPerson(g, p, t);
      people.push(p);
    }
    const mine = { u: P.u, x: P.veh ? P.veh.x : P.x, y: P.veh ? P.veh.y : P.y, a: P.a, color: P.color, hat: P.hat, walk: P.walk, veh: P.veh, knock: P.knockUntil > now, say: P.say, sayUntil: P.sayUntil, emo: P.emo, emoUntil: P.emoUntil, me: true };
    if (P.veh) drawVehicle(g, P.veh, t); else drawPerson(g, mine, t);
    people.push(mine);
    g.drawImage(top, 0, 0);
    for (const p of people) drawTag(g, p, z);
    // éjszaka
    if (night) {
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over';
      lg.fillStyle = 'rgba(6,10,30,.8)'; lg.fillRect(0, 0, light.width, light.height);
      lg.globalCompositeOperation = 'destination-out';
      lg.setTransform(dpr * z, 0, 0, dpr * z, dpr * ox, dpr * oy);
      const glow = (x, y, r, a = 1) => { const gr = lg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = gr; lg.beginPath(); lg.arc(x, y, r, 0, TAU); lg.fill(); };
      const vx0 = cam.x - cw / z, vx1 = cam.x + cw / z, vy0 = cam.y - ch / z, vy1 = cam.y + ch / z;
      for (const l of LAMPS) if (l.x > vx0 && l.x < vx1 && l.y > vy0 && l.y < vy1) glow(l.x, l.y, 150, .95);
      const heads = [...vehicles.filter(v => v.driver), ...[...remotes.values()].filter(r => r.veh).map(r => ({ x: r.rx, y: r.ry, a: r.ra }))];
      for (const v of heads) for (const d of [45, 95, 150]) glow(v.x + Math.cos(v.a) * d, v.y + Math.sin(v.a) * d, 30 + d * .45, .9);
      for (const p of people) glow(p.x, p.y, 55, .55);
      glow(KIOSK.x, KIOSK.y - 60, 140, .8);
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(light, 0, 0);
      g.setTransform(dpr * z, 0, 0, dpr * z, dpr * ox, dpr * oy); g.globalCompositeOperation = 'lighter';
      for (const l of LAMPS) if (l.x > vx0 && l.x < vx1 && l.y > vy0 && l.y < vy1) { const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, 90); gr.addColorStop(0, 'rgba(255,190,90,.22)'); gr.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y, 90, 0, TAU); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      for (const p of people) drawTag(g, p, z);
    }
    // minitérkép
    mg.drawImage(miniBg, 0, 0); mg.fillStyle = 'rgba(0,0,0,.15)'; mg.fillRect(0, 0, 220, 152);
    const mk = 220 / W;
    for (const r of remotes.values()) { mg.fillStyle = r.c || '#fff'; mg.beginPath(); mg.arc(r.rx * mk, r.ry * mk, 3.5, 0, TAU); mg.fill(); }
    mg.fillStyle = '#ffd27a'; mg.beginPath(); mg.arc(mine.x * mk, mine.y * mk, 4.5 + Math.sin(t * 6), 0, TAU); mg.fill();
    mg.strokeStyle = 'rgba(255,255,255,.6)'; mg.lineWidth = 1; mg.strokeRect((cam.x - cw / 2 / z) * mk, (cam.y - ch / 2 / z) * mk, cw / z * mk, ch / z * mk);
    // HUD szövegek
    const pr = promptText(), pe = root.querySelector('#lobPrompt');
    if (pe.dataset.v !== pr) { pe.dataset.v = pr; pe.innerHTML = pr; pe.hidden = !pr; }
    const spd = root.querySelector('#lobSpeed');
    if (P.veh) { spd.hidden = false; spd.textContent = `${Math.round(Math.hypot(P.veh.vx, P.veh.vy) * .36)} km/h${P.boostUntil > now ? ' ☕' : ''}`; } else spd.hidden = true;
  }
  function renderList() {
    const all = [{ u: me.username, c: P.color, me: true }, ...[...remotes.values()].map(r => ({ u: r.u + (r.d3 ? ' 🧊' : ''), c: r.c }))];
    root.querySelector('#lobOn').textContent = `${all.length} bent`;
    root.querySelector('#lobList').innerHTML = all.map(p => `<li><i style="background:${p.c || '#888'}"></i>${esc(p.u)}${p.me ? ' (te)' : ''}</li>`).join('');
  }
  renderList();

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    update(dt, now); render(now);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  toast('🏭 Üdv az <b>Apex udvaron</b>! Aki most bent van, azt itt látod.', 3500);

  function close(sw) {
    cancelAnimationFrame(raf); clearInterval(beat); engineOff();
    try { net.event({ id: me.id, k: 'bye' }); } catch { }
    setTimeout(() => net.leave(), 150);
    removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true);
    removeEventListener('resize', resize); removeEventListener('blur', clearKeys);
    root.classList.add('out'); document.body.classList.remove('lob-open');
    setTimeout(() => { root.remove(); if (sw !== true) onClose?.(); }, 400);
    G = null;
  }
  G = { close };
}

// a 3D változat ugyanazt a világot és hálózati formátumot használja
export { W, H, BUILDINGS, TREES, LAMPS, KIOSK, BOARD, SPAWN, SOLIDS, VT, initialVehicles, buildGround, rng, clamp, lerp, angLerp, esc, wrap };

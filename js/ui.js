// Értesítések (toast) és rövid hangjelzés (chime) — az Apexből átvéve
// ---------- toast ----------
let host;
export function toast(html, ms = 3200, kind = '') {
  if (!host) {
    host = document.createElement('div');
    host.className = 'toasts';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
    const st = document.createElement('style');
    st.textContent = `
      .toasts{position:fixed;z-index:9999;right:18px;bottom:18px;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none}
      .toast{pointer-events:auto;max-width:360px;padding:11px 15px;border-radius:6px;background:#10261d;color:#eef3ec;
        font:500 13.5px/1.4 "IBM Plex Sans",system-ui,sans-serif;box-shadow:0 12px 30px -8px rgba(0,0,0,.45);
        border-left:3px solid #4caf6e;animation:tin .45s cubic-bezier(.2,.9,.3,1.2)}
      .toast.secret{border-left-color:#e3a15e;background:linear-gradient(135deg,#1b2a22,#2b2416)}
      .toast.err{border-left-color:#ff6b5b}
      .toast.out{animation:tout .3s ease forwards}
      @keyframes tin{from{opacity:0;transform:translateY(14px) scale(.96)}}
      @keyframes tout{to{opacity:0;transform:translateX(30px)}}`;
    document.head.appendChild(st);
  }
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = html;
  host.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

// ---------- hang ----------
let ac;
export function chime(freqs = [880], dur = .09, type = 'triangle', vol = .05) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    freqs.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * dur;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur * 1.8);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur * 2);
    });
  } catch { /* hang nélkül is megy */ }
}


// =====================================================================
//  APEX UDVAR 3D — hangok. Minden hang kódból készül (Web Audio):
//  halk szinusz-csippanások, szűrt zaj „puffok” és lassan hullámzó szél.
//  Később ide jöhetnek valódi hangfájlok, a hívások (beep/puff) maradnak.
// =====================================================================
import { clamp } from '../lobby.js';

// isMuted / isNight: függvények, mert a játék futás közben váltja őket
export function createAudio({ isMuted, isNight }) {
  let ac, noiseBuf, amb = null;
  const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
  const noise = a => {
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return noiseBuf;
  };

  // lágy csippanás-sorozat (jelzések, felvétel, menü)
  function beep(freqs, dur = .2, vol = .04) {
    if (isMuted()) return;
    try {
      const a = ctx(); let t = a.currentTime;
      const v = Math.min(.025, vol * .4), d = Math.max(.12, dur);
      for (const f0 of freqs) {
        const o = a.createOscillator(), gg = a.createGain(); o.type = 'sine'; o.frequency.value = clamp(f0, 260, 900);
        gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(v, t + .03); gg.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(gg).connect(a.destination); o.start(t); o.stop(t + d + .02); t += d * .6;
      }
    } catch { }
  }
  // halk, tompa „puff” — nincs éles csattanás (lövés, lépés, robbanás)
  function puff(freq = 1200, dur = .12, vol = .03) {
    if (isMuted() || vol < .002) return;
    try {
      const a = ctx();
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
      s.buffer = noise(a); f.type = 'lowpass'; f.frequency.value = freq;
      g.gain.setValueAtTime(Math.min(.035, vol), t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    } catch { }
  }
  const honk = (vol = .07) => beep([523, 659], .18, vol);
  // környezeti zaj: nagyon halk, lassan hullámzó szél (egyetlen forrás, szűrt zaj)
  function ambience() {
    try {
      const a = ctx(); if (a.state === 'suspended') a.resume();
      if (!amb) {
        const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
        src.buffer = noise(a); src.loop = true; f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = .4; g.gain.value = 0;
        lfo.frequency.value = .07; lg.gain.value = 140; lfo.connect(lg).connect(f.frequency);
        src.connect(f).connect(g).connect(a.destination); src.start(); lfo.start();
        amb = { src, g, lfo };
      }
      amb.g.gain.setTargetAtTime(isMuted() ? 0 : isNight() ? .006 : .009, a.currentTime, .8);
    } catch { }
  }
  // a szél hangereje követi a némítást (csak ha már elindult)
  const refreshAmbience = () => { if (amb) ambience(); };
  const stop = () => { try { amb?.src.stop(); amb?.lfo.stop(); } catch { } };

  return { beep, puff, honk, ambience, refreshAmbience, stop };
}

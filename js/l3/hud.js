// =====================================================================
//  APEX UDVAR 3D — a kezelőfelület (HUD) HTML-je: célkereszt, életerő,
//  fegyverhelyek, lőszer, kiütések, minitérkép, menük, érintős gombok.
//  A játék az id-k alapján tölti ki és frissíti.
// =====================================================================

export function hudMarkup(me) {
  return `
    <canvas class="lob-c l3-c"></canvas><div class="l3-vgn"></div>
    <div class="l3-tags" id="l3Tags"></div>
    <div class="l3-vig" id="l3Vig"></div>
    <div class="l3-cross" id="l3Cross"><i></i><i></i><i></i><i></i><b id="l3Hit"></b></div>
    <div class="lob-hud">
      <div class="lob-title"><b>APEX</b> UDVAR <em>3D</em> <span id="lobOn">1 bent</span></div>
      <ul class="lob-list" id="lobList"></ul>
    </div>
    <div class="l3-feed" id="l3Feed"></div>
    <button class="lob-x" id="lobX">Kilépés a menübe</button>
    <button class="lob-sw" id="lobSw" title="Váltás 2D nézetre">🗺️ 2D</button>
    <div class="lob-help" id="lobHelp">
      <b>Irányítás</b>
      <span><kbd>WASD</kbd> mozgás · <kbd>Shift</kbd> futás · <kbd>Space</kbd> ugrás · <kbd>C</kbd> guggolás / csúszás</span>
      <span>🏃 futás közben <kbd>C</kbd>: <b>csúszás</b> · <kbd>Space</kbd> nyomva tartva: <b>bunnyhop</b> (levegőben A/D + egér: gyorsulsz)</span>
      <span>🧱 falnál ugorj és tartsd a <kbd>W</kbd>-t: <b>falfutás</b> · közben <kbd>Space</kbd>: <b>falugrás</b></span>
      <span>🖱️ egér: nézelődés · <b>bal gomb</b> lövés · <b>jobb gomb</b> célzás</span>
      <span><kbd>1</kbd>–<kbd>5</kbd> / görgő: fegyvercsere · <kbd>R</kbd> újratöltés</span>
      <span><kbd>E</kbd> beszállás / kiszállás / kávé · autóban <kbd>Space</kbd> kézifék, <kbd>H</kbd> duda</span>
      <span><kbd>Q</kbd> kitérés (dash) · <kbd>G</kbd> 🤖 Túlóra mód (robothullámok) · <kbd>K</kbd> hó be/ki</span>
      <span><kbd>T</kbd> beszéd · <kbd>6</kbd>–<kbd>9</kbd> emoji · <kbd>Tab</kbd> eredmények</span>
      <span><kbd>F</kbd> fegyver nézegetése · <kbd>O</kbd> beállítások · <kbd>F3</kbd> FPS-mérő</span>
      <span><kbd>V</kbd> váll csere · <kbd>B</kbd> nézet (belső / váll / távoli) · <kbd>N</kbd> éjjel · <kbd>P</kbd> pixel · <kbd>M</kbd> hang</span>
      <span><kbd>[</kbd> <kbd>]</kbd> egérérzékenység · <kbd>Esc</kbd> egér elengedése, még egyszer: kilépés</span>
      ${(me.rank || 0) >= 9 ? '<span>🛠️ <kbd>F8</kbd> admin csalásmenü</span>' : ''}
      <small>F1 / ? elrejti ezt</small>
    </div>
    <div class="l3-lock" id="l3Lock">🖱️ Kattints a játékba az egér befogásához</div>
    <div class="l3-hpw"><b id="l3HpTxt">100</b><div class="l3-hp"><i id="l3HpBar"></i></div><small id="l3Kd"></small></div>
    <div class="l3-slots" id="l3Slots"></div>
    <div class="l3-dead" id="l3Dead" hidden></div>
    <div class="l3-score" id="l3Score" hidden></div>
    <div class="l3-cheat" id="l3Cheat" hidden></div>
    <div class="l3-banner" id="l3Banner"></div>
    <div class="l3-ot" id="l3Ot" hidden></div>
    <div class="l3-intro" id="l3Intro"><div><b>APEX</b> UDVAR <em>3D</em></div><small>❄️ téli műszak · kattints a kezdéshez</small></div>
    <div class="l3-chon" id="l3ChOn" hidden>🛠️ ADMIN</div>
    <div class="l3-perf" id="l3Perf" hidden></div>
    <div class="l3-ammo" id="l3Ammo"></div>
    <button class="l3-gear" id="l3Gear" title="Beállítások (O)">⚙</button>
    <div class="l3-set" id="l3Set" hidden></div>
    <div class="lob-prompt" id="lobPrompt" hidden></div>
    <div class="lob-speed" id="lobSpeed" hidden></div>
    <canvas class="lob-mini" id="lobMini" width="220" height="152"></canvas>
    <form class="lob-chat" id="lobChat" hidden><input maxlength="90" placeholder="Mondj valamit… (Enter)" autocomplete="off"></form>
    <div class="lob-touch l3-touch" id="lobTouch"><div class="stick"><i></i></div><div class="btns">
      <button data-k="fire" class="big">🔫</button><button data-k="jump">⤒</button><button data-k="slide">⤓</button><button data-k="e">E</button><button data-k="next">⇄</button><button data-k="reload">R</button><button data-k="t">💬</button></div></div>`;
}

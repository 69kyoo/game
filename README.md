# Apex Udvar

Többjátékos, böngészős gyárudvar 2D-ben és 3D-ben (fegyverek, járművek, robothullámok).
Élő oldal: https://game.richardatkari.hu

- Statikus oldal, GitHub Pages szolgálja ki (`CNAME` → game.richardatkari.hu).
- Vendég mód: nincs belépés, csak név és szín (a böngészőben marad meg).
- A többjátékos rész a Supabase Realtime `apex-lobby` broadcast csatornáját használja
  (ugyanaz a Supabase projekt, mint az Apexé; a kulcsok a `js/config.js`-ben).
  Adatbázisba semmi nem kerül.
- Ha a `js/config.js` két értéke üres, helyi módban fut: csak az ugyanabban a
  böngészőben nyitott fülek látják egymást.
- Közvetlen indítás: `/#3d` vagy `/#2d` (ha már van elmentett név).

Fájlok: `index.html` + `js/main.js` (nyitómenü), `js/net.js` (hálózat), `js/lobby.js` (2D),
`js/lobby3d.js` + `js/l3/*` + `js/viewmodel3d.js` (3D), `assets/models/*.glb` (CC0 modellek).

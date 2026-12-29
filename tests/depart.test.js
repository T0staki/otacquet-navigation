/* L'enregistrement ne dépend jamais du fond de carte : fond-carte.js absent ou en panne, la trace s'enregistre et une sortie interrompue reprend. Code pris tel quel dans index.html ; positions fictives. */
const fs = require('fs'), vm = require('vm'), path = require('path'), page = fs.readFileSync(path.join(__dirname, '../www/index.html'), 'utf8');
const entre = (a, b) => { const i = page.indexOf(a), j = page.indexOf(b, i); if (i < 0 || j < 0) { console.log('FAUX  introuvable dans index.html : ' + (i < 0 ? a : b)); process.exit(1); } return page.slice(i, j); };
const CODE = entre("/* ---------- Carte de l'enregistrement", "$('b-stop').onclick") + entre('/* ---------- Démarrage', '/* ---------- Appli iPhone') + '\nself.voir = () => ({ map, tr, rec });';
const pause = () => new Promise(r => setTimeout(r, 5)), T0 = Date.UTC(2026, 6, 1, 10), PTS = [0, 1, 2].map(i => ({ t: T0 + i * 10000, lat: 48 + i * 0.001, lon: -3, acc: 5 }));
async function essai(code, fond, gardee) {
  const el = {}, $ = i => el[i] || (el[i] = { hidden: true, textContent: '', dataset: {}, classList: { toggle() {}, add() {}, contains: () => false } }), r = { gps: 0, erreur: '' }; let recevoir = null, prise = false;
  const couche = () => { const c = { addTo: () => c, setLatLngs() {}, addLatLng() {}, setLatLng() {} }; return c; }, carte = { setView: () => carte, on() {}, hasLayer: () => true, getZoom: () => 13, invalidateSize() {} };
  const c = { $, console, Date, setInterval: () => 0, clearInterval() {}, setTimeout, J: require('../www/trace.js'), Mesures: require('../www/mesures.js'), hm: () => '10:00', majMesures() {}, addEventListener() {}, getComputedStyle: () => ({ getPropertyValue: () => '#000' }),
    localStorage: { getItem: () => null, setItem() {} }, document: { getElementById: $, documentElement: {}, body: { classList: { add() {} } }, visibilityState: 'visible', addEventListener() {} }, DB: { getLive: async () => gardee || null, live: async () => {} },
    navigator: { geolocation: { watchPosition: f => { r.gps++; recevoir = f; return 1; }, clearWatch() {} } },
    L: { map: () => { if (prise) throw new Error('Map container is already initialized.'); prise = true; return carte; }, polyline: couche, circleMarker: couche } };   // Leaflet refuse deux cartes dans le même cadre
  if (fond) c.FondCarte = { marine: fond }; c.window = c.self = c; vm.createContext(c);
  const process1 = e => { r.erreur = r.erreur || e.message; }; process.on('unhandledRejection', process1);
  try {
    vm.runInContext(code, c); await pause(); r.gpsOuverture = r.gps > 0; r.message = $('lock-warn').textContent; r.reprise = c.voir().rec.state === 'pause' && !$('ctl-run').hidden && /interrompu retrouvé/.test(r.message);
    await (gardee ? $('b-pause').onclick() : $('b-start').onclick());
  } catch (e) { r.erreur = r.erreur || e.message; }
  await pause(); const avant = c.voir().tr ? c.voir().tr.pts.length : 0;
  if (recevoir) for (const i of [3, 4, 5]) recevoir({ timestamp: T0 + i * 10000, coords: { latitude: 48 + i * 0.001, longitude: -3, accuracy: 5, speed: 5, heading: 0 } });
  const v = c.voir(); r.trace = v.rec.state === 'run' && !!v.tr && v.tr.pts.length === avant + 3 && avant === (gardee ? 3 : 0); r.carte = !!v.map; process.off('unhandledRejection', process1); return r;
}
const FONDS = { 'fond en ordre': () => {}, 'fond-carte.js absent': null, 'fond-carte.js en panne': () => { throw new Error('panne'); } }, live = () => ({ id: 1, start: T0, pts: PTS.slice() });
let faux = 0; const ok = (b, t, d) => { console.log((b ? 'ok    ' : 'FAUX  ') + t + (b || !d ? '' : ' : ' + d)); if (!b) faux++; };
(async () => {
  for (const [n, f] of Object.entries(FONDS)) {
    const a = await essai(CODE, f), b = await essai(CODE, f, live());
    ok(a.gpsOuverture && a.trace, n + ' : le GPS s’allume à l’ouverture et la trace s’enregistre', a.erreur);
    ok(b.reprise && b.trace, n + ' : une sortie interrompue est retrouvée, puis reprend', b.erreur);
    ok(a.carte && (f && n === 'fond en ordre' ? !a.message : /Fond de carte/.test(a.message)), n + (n === 'fond en ordre' ? ' : aucun message' : ' : carte vide, et la panne est dite'), a.erreur || a.message);
  }
  const sans = CODE.replace(/try \{ (FondCarte\.marine\(m\);) \} catch \(e\) \{.*\}\n/, '$1\n'), s = await essai(sans, null), t = await essai(sans, FONDS['fond-carte.js en panne'], live());
  ok(sans !== CODE && !s.gpsOuverture && !s.trace && !t.reprise, 'contre-épreuve : sans le filet, le GPS, la trace et la reprise tombent');
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})();

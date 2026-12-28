/* Carte d'ensemble des sorties (www/carte-sorties.js) : période, sélection, tracé allégé, cadrage. Positions fictives. Chaque règle a sa contre-épreuve : la même, volontairement faussée, doit être vue. */
const fs = require('fs'), path = require('path'), www = path.join(__dirname, '../www'), src = fs.readFileSync(path.join(www, 'carte-sorties.js'), 'utf8'), page = fs.readFileSync(path.join(www, 'index.html'), 'utf8');
const charger = code => { const m = { exports: {} }; new Function('module', 'self', 'require', code)(m, {}, f => require(path.join(www, f))); return m.exports; };
const le = (a, m, j, h) => new Date(a, m - 1, j, h || 0).getTime(), NOW = le(2026, 12, 28, 15), so = (id, start, pts) => ({ id, start, pts: pts === undefined ? [[0, 48, -3], [1, 48.1, -3]] : pts });
const noms = l => l.map(s => s.id).join(), tr = (C, id, pts) => { const ll = C.alleger(pts); return { id, ll, bo: C.boite(ll) }; };
// une ligne droite de 1 000 points, puis un virement : seuls le départ, le virement et l'arrivée disent quelque chose
const bord = [...Array(1000)].map((_, i) => [i, 48 + i / 1e5, -3]).concat([...Array(1000)].map((_, i) => [1000 + i, 48.01, -3 + i / 1e5]));
const REGLES = {
  'toutes : rien n’est écarté, une période inconnue vaut « Toutes »': C => { const l = [so('a', 0), so('b', NOW)]; return noms(C.filtrer(l, 'tout', NOW)) === 'a,b' && noms(C.filtrer(l, 'autre', NOW)) === 'a,b'; },
  '3 derniers mois : le même jour, trois mois plus tôt, à minuit': C => noms(C.filtrer([so('avant', le(2026, 9, 27, 23)), so('dedans', le(2026, 9, 28, 0)), so('b', NOW)], '3mois', NOW)) === 'dedans,b',
  '31 mai moins trois mois : dernier jour de février, pas mars': C => C.debutPeriode('3mois', le(2026, 5, 31, 12)) === le(2026, 2, 28),
  'année en cours : depuis le 1er janvier': C => noms(C.filtrer([so('a', le(2025, 12, 31, 23)), so('b', le(2026, 1, 1, 0))], 'annee', NOW)) === 'b',
  '12 derniers mois : à cheval sur deux années': C => noms(C.filtrer([so('a', le(2025, 12, 27, 12)), so('b', le(2025, 12, 28, 0))], '12mois', NOW)) === 'b' && C.debutPeriode('12mois', le(2027, 1, 10)) === le(2026, 1, 10),
  'toucher choisit, toucher de nouveau retire, l’ordre est gardé': C => { let s = C.basculer(C.basculer([], 'a'), 'b'); return s.join() === 'a,b' && C.basculer(s, 'a').join() === 'b'; },
  'ce qui quitte l’écran, ou n’a pas de trace, quitte la sélection': C => C.garder(['a', 'b', 'c'], [so('a', 1), so('c', 1, null)]).join() === 'a' && C.garder(['x'], [Object.assign(so('x', 1, null), { attendue: true })]).join() === 'x',
  'ouvrir pour une, comparer de deux à quatre': C => [0, 1, 2, 4, 5].map(n => { const g = C.gestes(n); return (g.ouvrir ? 'o' : '') + (g.comparer ? 'c' : '') + (g.trop ? 't' : '') || '-'; }).join() === '-,o,c,c,t',
  'tracé allégé : la ligne droite perd ses points, le virement reste': C => { const l = C.alleger(bord); return l.length <= 4 && l.some(p => Math.abs(p[0] - 48.01) < 1e-4 && Math.abs(p[1] + 3) < 1e-4); },
  'tracé allégé : aucun point écarté à plus de 4 mètres': C => { const T = require(path.join(www, 'traces.js')), z = [...Array(3000)].map((_, i) => [i, 48 + i / 3e4, -3 + 0.002 * Math.sin(i / 40)]), ll = C.alleger(z).map(p => [0, p[0], p[1]]); return ll.length < 900 && z.every(p => T.instantPres({ pts: ll }, p[1], p[2]).m < 4.1); },
  'cadrage : toutes les traces affichées, et rien s’il n’y en a pas': C => { const b = C.cadre([tr(C, 'a', [[0, 48, -3], [1, 48.1, -2.9]]).bo, tr(C, 'b', [[0, 47.9, -3.2], [1, 48, -3]]).bo]); return b.flat().join() === '47.9,-3.2,48.1,-2.9' && C.cadre([]) === null; },
  'toucher la carte : la trace la plus proche, sinon aucune': C => { const l = [tr(C, 'a', [[0, 48, -3], [1, 48.1, -3]]), tr(C, 'b', [[0, 48, -2.999], [1, 48.1, -2.999]])]; return C.plusProche(l, 48.05, -2.9992, 200) === 'b' && C.plusProche(l, 48.05, -3.0002, 200) === 'a' && C.plusProche(l, 48.05, -2.9, 200) === null; },
};
const FAUTES = {
  'toutes : rien n’est écarté, une période inconnue vaut « Toutes »': ["=== k) ? k : 'tout'", "=== k) ? k : 'annee'"],
  '3 derniers mois : le même jour, trois mois plus tôt, à minuit': ["k === '3mois' ? 3 : 12", "k === '3mois' ? 2 : 12"],
  '31 mai moins trois mois : dernier jour de février, pas mars': ['Math.min(j, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())', 'j'],
  'année en cours : depuis le 1er janvier': ['getFullYear(), 0, 1)', 'getFullYear() - 1, 0, 1)'],
  '12 derniers mois : à cheval sur deux années': ["k === '3mois' ? 3 : 12", "k === '3mois' ? 3 : 11"],
  'toucher choisit, toucher de nouveau retire, l’ordre est gardé': ['sel.includes(id) ?', 'false ?'],
  'ce qui quitte l’écran, ou n’a pas de trace, quitte la sélection': ['(tracee(s) || s.attendue)', 'true'],
  'ouvrir pour une, comparer de deux à quatre': ['n >= 2 && n <= T.MAX', 'n >= 2'],
  'tracé allégé : la ligne droite perd ses points, le virement reste': ['if (d > max)', 'if (d >= 0)'],
  'tracé allégé : aucun point écarté à plus de 4 mètres': ['TOLERANCE = 4', 'TOLERANCE = 40'],
  'cadrage : toutes les traces affichées, et rien s’il n’y en a pas': ['boite(boites.flat())', 'boites[0]'],
  'toucher la carte : la trace la plus proche, sinon aucune': ['if (m <= best)', 'if (id == null)'],
};
const C = charger(src); let faux = 0;
for (const [n, f] of Object.entries(REGLES)) {
  const [a, b] = FAUTES[n]; if (src.split(a).length < 2) { console.log('ÉCHEC contre-épreuve introuvable : ' + n); faux++; continue; }
  const bon = f(C); let vue = false; try { vue = !f(charger(src.split(a).join(b))); } catch (e) { vue = true; }
  if (!bon || !vue) faux++; console.log((bon ? vue ? 'ok    ' : 'ÉCHEC contre-épreuve non vue : ' : 'ÉCHEC ') + n);
}
// l'état de départ (Jérémie, 28/12/2026) : « Toutes », rien de choisi, tout en gris, cadré sur toutes les traces ; et le retour à cet état
function essaiCarte(code, ecran) {
  const el = () => { const q = {}, e = { innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, classList: { toggle() {} }, addEventListener() {}, setAttribute() {}, appendChild() {}, querySelectorAll: () => [], querySelector: x => q[x] || (q[x] = el()) }; return e; };
  const traits = { gris: [], bleu: [] }, cadres = [], ecrits = [], couche = () => { const l = []; l.addTo = () => l; l.clearLayers = () => { l.length = 0; }; return l; }, groupes = [], panneaux = {};
  const L = { canvas: o => o.pane, layerGroup: () => { const g = couche(); groupes.push(g); return g; }, polyline: (ll, o) => ({ addTo: g => { g.push(o); } }), map: () => carte, tileLayer: (url, o) => ({ addTo() { fonds.push([url, o]); } }) }, fonds = [];
  const carte = { options: {}, setView: () => carte, createPane: n => panneaux[n] = { style: {} }, getPane: n => panneaux[n], on() {}, dragging: { disable() {}, enable() {} }, invalidateSize() {}, fitBounds: b => cadres.push(b.flat().join()) };
  const m = { exports: {} }; new Function('module', 'self', 'require', 'document', code)(m, { L, devicePixelRatio: ecran || 3, localStorage: { getItem: () => '3mois', setItem: (...a) => ecrits.push(a) } }, f => require(path.join(www, f)), { createElement: el });
  const X = m.exports, hote = el(), C = new X.Carte({ agrandir: true, barre: () => hote, periode() {}, selection() {}, ouvrir() {}, comparer() {}, geste: 'g', date: () => '' });
  const l = ['a', 'b', 'c'].map((id, i) => so(id, NOW - i * 200 * 86400000, [[0, 48 + i / 10, -3], [1, 48.05 + i / 10, -3]])), tout = '48,-3,48.25,-3', bleus = () => groupes[1].length, r = {};
  C.montrer(l); r['à l’ouverture : « Toutes », trois traces grises, rien de choisi, cadré sur toutes'] = X.periode() === 'tout' && groupes[0].length === 3 && !bleus() && C.barre.hidden && !C.sel.length && cadres.pop() === tout;
  const g = groupes[0][0], [, shom] = fonds; r['traces non choisies : pointillés carrés gris foncé, voile sur le calque entier'] = g.color === '#455058' && g.weight === 3.5 && g.dashArray === '3.5 2.5' && g.lineCap === 'butt' && g.opacity === undefined && panneaux['cs-gris'].style.opacity === 0.8;
  r['écran fin : images SHOM du niveau suivant, moitié plus petites, jamais au-delà du niveau 16'] = shom[1].tileSize === 128 && shom[1].zoomOffset === 1 && shom[1].maxNativeZoom + shom[1].zoomOffset === 16;
  r['le fond SHOM est celui de l’écran Trace'] = page.includes("const SHOM_IGN = '" + shom[0] + "'");
  C.basculer('a'); C.basculer('b'); r['deux choisies : en bleu, les trois grises restent derrière'] = bleus() === 4 && groupes[0].length === 3 && !C.barre.hidden;
  cadres.length = 0; C.agir('vider'); r['tout désélectionner : l’état de départ'] = !bleus() && C.barre.hidden && cadres.pop() === tout;
  C.basculer('a'); C.agrandir(true); C.agir('vider'); r['« Désélectionner » ne ferme pas le plein écran'] = C.plein; C.basculer('a'); C.depart(); r['rouvrir l’écran : plein écran fermé, rien de choisi'] = !C.plein && !C.sel.length;
  C.agir('periode', '3mois'); C.montrer(l); r['période choisie : tant que l’appli est ouverte, jamais écrite sur l’appareil'] = X.periode() === '3mois' && groupes[0].length === 1 && !ecrits.length;
  X.garderPeriode('tout'); C.montrer(l); C.bouge = true; cadres.length = 0; C.montrer(l.concat(so('d', NOW))); r['une trace arrive pendant qu’on regarde ailleurs : la carte ne saute pas'] = !cadres.length;
  return r;
}
const FAUTES_CARTE = { 'traces non choisies : pointillés carrés gris foncé, voile sur le calque entier': ['weight: 3.5, dashArray', 'weight: 1.5, dashArray'], 'écran fin : images SHOM du niveau suivant, moitié plus petites, jamais au-delà du niveau 16': ['maxNativeZoom: 15', 'maxNativeZoom: 16'], 'le fond SHOM est celui de l’écran Trace': ['TILEMATRIXSET=PM_6_16&', 'TILEMATRIXSET=PM&'],
  'à l’ouverture : « Toutes », trois traces grises, rien de choisi, cadré sur toutes': ["let choisie = 'tout'", "let choisie = root.localStorage.getItem('p')"], 'deux choisies : en bleu, les trois grises restent derrière': ['this.bleu.clearLayers();', 'this.bleu.clearLayers(); this.gris.clearLayers();'],
  'tout désélectionner : l’état de départ': ['{ this.choisir([]); this.cadrer(); }', '{ this.choisir([]); }'], '« Désélectionner » ne ferme pas le plein écran': ['{ this.choisir([]); this.cadrer(); }', '{ this.agrandir(false); this.choisir([]); }'],
  'rouvrir l’écran : plein écran fermé, rien de choisi': ['depart() { this.agrandir(false);', 'depart() {'], 'période choisie : tant que l’appli est ouverte, jamais écrite sur l’appareil': ['choisie = connue(k);', "choisie = connue(k); root.localStorage.setItem('p', k);"],
  'une trace arrive pendant qu’on regarde ailleurs : la carte ne saute pas': ['if (!this.bouge || this.vue !== periode())', 'if (true)'] };
for (const [n, bon] of Object.entries(essaiCarte(src))) {
  const [a, b] = FAUTES_CARTE[n]; let vue = src.split(a).length === 2; if (vue) try { vue = !essaiCarte(src.replace(a, () => b))[n]; } catch (e) { vue = true; }
  if (!bon || !vue) faux++; console.log((bon ? vue ? 'ok    ' : 'ÉCHEC contre-épreuve non vue : ' : 'ÉCHEC ') + n);
}
// écran ordinaire (vieil écran branché au Mac) : le niveau normal, les noms de la carte y resteraient illisibles à moitié taille
{ const n = C.finesse(1), bon = !n.tileSize && !n.zoomOffset && n.maxNativeZoom === 16 && C.finesse(2).tileSize === 128; console.log((bon ? 'ok    ' : 'ÉCHEC ') + 'écran ordinaire : images SHOM au niveau normal'); if (!bon) faux++; }
// deux cents longues sorties : l'allègement tient dans un temps court
const longue = k => [...Array(5000)].map((_, i) => [i, 48 + i / 5e4 + 0.0003 * Math.sin(i / 7 + k), -3 + 0.01 * Math.sin(i / 90 + k)]), L = [...Array(200)].map((_, k) => longue(k)), t0 = Date.now(), n = L.reduce((t, l) => t + C.alleger(l).length, 0), dt = Date.now() - t0;
console.log((dt < 3000 ? 'ok    ' : 'ÉCHEC ') + '200 sorties de 5 000 points allégées en ' + dt + ' ms, ' + n + ' points gardés'); if (dt >= 3000) faux++;
process.exit(faux ? 1 : 0);

/* Le Journal tel qu'il s'affiche : openLog, prise dans index.html, avec de fausses sorties. Mention des sorties supprimées et barres des six derniers mois. */
const fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www'), lireF = f => fs.readFileSync(path.join(www, f), 'utf8'), page = lireF('index.html');
const prendre = (re, n) => { const m = re.exec(page); if (!m) { console.log('FAUX  introuvable dans index.html : ' + n); process.exit(1); } return m[0]; };
const CODE = [prendre(/^const fr = .*$/m, 'fr'), prendre(/^const JOURS = .*$/m, 'JOURS'), prendre(/^const MOIS = .*$/m, 'MOIS'), prendre(/^const dateTxt = .*$/m, 'dateTxt'), prendre(/^const hm = .*$/m, 'hm'), prendre(/^const durLong = .*$/m, 'durLong'), prendre(/^const esc = .*$/m, 'esc'), prendre(/^const aTrace = .*$/m, 'aTrace'),
  prendre(/^function thumb\([^]*?\n}\n/m, 'thumb'), prendre(/^async function openLog\([^]*?\n}\n/m, 'openLog'), prendre(/^function noteCarte\([^]*?\n}\n/m, 'noteCarte')].join('\n');
async function journal(maintenant, trips, distantes, supprimees, code, o) {
  o = o || {};
  const el = { innerHTML: '', textContent: '', querySelectorAll: () => [] }, ls = { 'traces-supprimees-service': JSON.stringify(supprimees) }, place = o.place || {};
  const c = { console, setInterval() {}, addEventListener() {}, document: { addEventListener() {} }, localStorage: { getItem: k => ls[k] || null, setItem() {} }, $: i => o.panne && i === 'log-carte' ? place : el, tab() {}, accent: () => '#fff', BORD: !!o.bord, placerEnsemble: (l, note) => { if (o.panne) throw new Error('carte en panne'); if (o.surCarte) o.surCarte(l, note); }, navigator: { onLine: !o.horsReseau }, oublierCarte() {}, ensemble: null,
    DB: { all: async () => trips.slice(), distantes: async () => distantes.slice() }, BateauEcran: { bateau: () => 'b31', nom: () => 'Essai', nomBateau: x => x },
    CarnetEcran: { service: () => ({ membre: !o.retire }), sortiesEnFile: () => [] }, Accord: { choix: () => o.sansReponse ? null : 'oui', carte: () => '<QUESTION>', donne: () => true } };
  c.self = c.window = c; vm.createContext(c);
  vm.runInContext(`{ const D = Date; Date = class extends D { constructor(...a) { a.length ? super(...a) : super(${maintenant}); } static now() { return ${maintenant}; } }; }`, c);
  for (const f of ['trace.js', 'traces.js', 'traces-ecran.js', 'carte-simple.js', 'fond-carte.js', 'carte-sorties.js']) vm.runInContext(lireF(f), c);
  if (o.periode) c.CarteSorties.garderPeriode(o.periode);
  vm.runInContext('var J = self.Journal; TracesEcran.start({ service: ' + (o.site ? 'null' : '{ session: { uid: "moi" }, estMembre: async () => null }') + ', pret: Promise.resolve(), DB, bord: false, bateau: () => "b31" });' + (code || CODE) + ';self.openLog = openLog;', c);
  await c.openLog(); return el.innerHTML;
}
const H = 3600000, so = (id, t, nm, x) => Object.assign({ id, name: 'S' + id, bateau: 'b31', start: t + 0.252, end: t + 4 * H, stats: { distanceNM: nm, durationS: 14400, movingS: 14000, avgKn: 5 }, pts: [] }, x);
const sup = (t, nm) => ({ start: t, end: t + 4 * H, distanceNM: nm, durationS: 14400, movingS: null }), recue = (t, nm) => so('s:x', t, nm, { sid: 'x', appareil: 'pere', auteur: 'Père (Bord)' });
let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FAUX  ') + t); if (!b) faux++; };
(async () => {
  const JUIL = Date.UTC(2026, 6, 10, 9), J2 = JUIL + 2 * 86400000, MNT = Date.UTC(2026, 6, 20, 12);
  let h = await journal(MNT, [so(1, JUIL, 10)], [], [sup(J2, 8), sup(J2 + 86400000, 5), sup(J2 + 2 * 86400000, 0)]);
  ok(/Sans 2 sorties supprimées de ce téléphone/.test(h) && /<b>1<\/b><span>sorties/.test(h), 'deux sorties supprimées manquent, l’essai à quai supprimé ne compte pas');
  h = await journal(MNT, [so(1, JUIL, 10)], [recue(J2, 7.5)], [sup(J2, 8)]);
  ok(!/supprimée/.test(h) && /<b>2<\/b><span>sorties/.test(h), 'sortie supprimée ici mais enregistrée aussi par un autre téléphone : rien ne manque, rien n’est dit');
  const JANV = [Date.UTC(2027, 0, 9, 12), [so(1, Date.UTC(2026, 11, 20, 9), 23), so(2, Date.UTC(2027, 0, 3, 9), 14)], [], []], mois = x => [/<span>23<\/span><i[^>]*><\/i>déc\./.test(x), /<span>14<\/span><i[^>]*><\/i>janv\./.test(x), /<b>14,0<\/b><span>milles/.test(x)].every(Boolean);
  ok(mois(await journal(...JANV)), 'en janvier : décembre garde sa barre, le bilan ne compte que la nouvelle année');
  ok(CODE.includes('parMois[d.getFullYear()') && !mois(await journal(...JANV, CODE.replace('parMois[d.getFullYear()', 'S.months[d.getFullYear()'))), 'contre-épreuve : les barres prises dans la seule année en cours sont vues');
  // carte d'ensemble : la période filtre la liste, pas le bilan ; toucher la ligne ouvre, la vignette choisit ; Bord garde sa ligne d'avant
  const DEC = Date.UTC(2026, 11, 28, 12), P = [[0, 48, -3], [1, 48.1, -3]], quatre = [so(1, Date.UTC(2026, 11, 20, 9), 10, { pts: P }), so(2, Date.UTC(2026, 11, 10, 9), 6), so(3, Date.UTC(2026, 1, 3, 9), 9, { pts: P }), so(4, Date.UTC(2025, 1, 3, 9), 30, { pts: P })], ids = x => [...x.matchAll(/ data-id="(\d)"/g)].map(m => m[1]).join('');
  let lues = null; h = await journal(DEC, quatre, [], [], null, { periode: '3mois', surCarte: l => { lues = l; } });
  ok(ids(h) === '12' && /<b>25,0<\/b><span>milles/.test(h), 'trois derniers mois : deux lignes, le bilan de saison garde ses trois sorties');
  ok(lues && lues.length === 4 && /id="log-carte"/.test(h), 'la carte reçoit toutes les sorties et applique elle-même la période');
  ok(/data-choisir="1"/.test(h) && !/data-choisir="2"/.test(h) && /<button class="trip" data-id="2">/.test(h), 'sans trace : la ligne ouvre, rien à choisir');
  ok(/<button class="trip-ouvrir" data-id="1">/.test(h) && (h.match(/data-choisir="1"/g) || []).length === 1 && /<button class="trip-choix" data-choisir="1"[^>]*>(?:(?!<\/button>)[^])*class="t2"/.test(h) === false, 'avec une trace : la ligne ouvre, seule la vignette choisit');
  ok(ids(await journal(DEC, quatre, [], [], null, {})) === '1234', '« Toutes » au départ');
  ok(/Aucune sortie sur cette période/.test(await journal(DEC, quatre.slice(3), [], [], null, { periode: 'annee' })), 'période vide : c’est dit');
  h = await journal(DEC, quatre, [], [], null, {});
  ok(h.startsWith('<div class="card carte-log" id="log-carte">') && !/class="trip sel"|aria-pressed="true"/.test(h), 'à l’ouverture : la carte tout en haut, rien de choisi');
  const q = await journal(DEC, quatre, [], [], null, { sansReponse: true }); ok(q.startsWith('<div class="card carte-log" id="log-carte"></div><QUESTION>') && h.endsWith('<QUESTION>'), 'question de l’envoi sans réponse : juste sous la carte ; ensuite, en bas');
  // Bord (Jérémie, 30/12/2026) : la même liste et le même bilan que dans O'Tacquet, tous téléphones réunis ; seule la question de l’envoi, avant la carte, reste à lui
  const pere = (n, t, x) => so('d:' + n, t, 7, Object.assign({ sid: n, appareil: 'pere', auteur: 'Père (Bord)', pts: P }, x)), recues = [pere('x', Date.UTC(2026, 11, 22, 9)), pere('y', Date.UTC(2026, 2, 3, 9)), so('s:w', Date.UTC(2026, 11, 21, 9), 4, { sid: 'w', appareil: 'tiers', auteur: 'Tiers (Bord)' }), pere('z', Date.UTC(2026, 11, 23, 9), { bateau: 'swan' })];
  const enBord = async (o, code) => { let r = null; const h = await journal(DEC, (o.trips || quatre), o.sansRecues ? [] : recues, o.sup || [], code, Object.assign({ bord: true, surCarte: (l, note) => { r = { l, note }; } }, o)); return { h, carte: r && r.l.map(t => t.id).join(), note: r && r.note, place: o.place }; };
  const toutId = x => [...x.matchAll(/ data-id="([^"]+)"/g)].map(m => m[1]).join(), CARTE = '<div class="card carte-log" id="log-carte"></div>';
  const essais = {
    'la question d’abord, la carte dessous': async c => (await enBord({ sansReponse: true }, c)).h.startsWith('<QUESTION>' + CARTE),
    'une fois répondu, la carte en haut, la question en bas': async c => { const b = await enBord({}, c); return b.h.startsWith(CARTE) && b.h.endsWith('<QUESTION>') && !/aria-pressed="true"/.test(b.h); },
    'la carte reçoit ses traces et celles des autres, du bateau seulement': async c => (await enBord({ periode: '3mois' }, c)).carte === 'd:x,s:w,1,2,d:y,3,4',
    'la période filtre ses sorties et les reçues': async c => toutId((await enBord({ periode: '3mois' }, c)).h) === 'd:x,s:w,1,2',
    'liste, bilan, mois et sorties supprimées : mot pour mot ceux d’O’Tacquet, essai à quai et autre bateau compris': async c => { const o = { trips: quatre.concat(so(6, Date.UTC(2026, 11, 26, 9), 0), so(7, Date.UTC(2026, 11, 25, 9), 12, { bateau: 'swan' })), sup: [sup(Date.UTC(2026, 11, 24, 9), 8)] }, b = (await enBord(o, c)).h, t = await journal(DEC, o.trips, recues, o.sup, c, {}); return b === t && /<b>43,0<\/b><span>milles/.test(b) && /<b>6<\/b><span>sorties/.test(b) && /Sans 1 sortie supprimée/.test(b) && /Tes sorties sur swan/.test(b); },
    'chaque ligne dit qui l’a enregistrée': async c => { const { h } = await enBord({}, c); return /· Père \(Bord\)<\/div>/.test(h) && /· Tiers \(Bord\)<\/div>/.test(h) && /· Essai<\/div>/.test(h) && !/moy\./.test(h); },
    'la ligne ouvre, la vignette choisit, reçues comprises ; sans trace, rien à choisir': async c => { const { h } = await enBord({}, c); return /<button class="trip-ouvrir" data-id="1">/.test(h) && /data-choisir="d:x"/.test(h) && /<button class="trip-ouvrir" data-id="d:x">/.test(h) && !/data-choisir="(2|s:w)"/.test(h) && /<button class="trip" data-id="s:w">/.test(h); },
    'accès retiré, traces reçues parties : c’est dit': async c => /n’est pas validé par Jérémie : seules ses propres traces/.test((await enBord({ retire: true, sansRecues: true }, c)).note),
    'accès retiré, traces reçues encore là : on ne dit pas qu’elles sont parties': async c => { const n = (await enBord({ retire: true }, c)).note; return /n’est pas validé par Jérémie\.$/.test(n); },
    'sans réseau : c’est dit, et rien quand tout va bien': async c => /Sans réseau/.test((await enBord({ horsReseau: true }, c)).note) && (await enBord({}, c)).note === '',
    'carte en panne : la liste et la question restent, et c’est dit': async c => { const place = {}, b = await enBord({ panne: true, sansReponse: true, place }, c).catch(() => ({ h: '' })); return /n’a pas pu s’afficher/.test(place.innerHTML || '') && b.h.startsWith('<QUESTION>') && toutId(b.h).startsWith('d:x,s:w,1,2'); }
  };
  const noteDe = async (o, c) => { let n = null; await journal(DEC, quatre, o.sansRecues ? [] : recues, [], c, Object.assign({ surCarte: (l, note) => { n = note; } }, o)); return n; };
  essais['la même phrase sous la carte dans O’Tacquet ; sur le site, rien'] = async c => { for (const o of [{ retire: true, sansRecues: true }, { retire: true }, { horsReseau: true }, {}]) if ((await noteDe(o, c)) !== (await enBord(o, c)).note) return false; return /pas validé/.test(await noteDe({ retire: true }, c)) && (await noteDe({ horsReseau: true, site: true }, c)) === ''; };
  const fautes = {
    'la même phrase sous la carte dans O’Tacquet ; sur le site, rien': ["une ? '' : noteCarte(toutes)", "BORD ? noteCarte(toutes) : ''"],
    'la question d’abord, la carte dessous': ['(BORD ? question + place : place + question)', '(place + question)'],
    'une fois répondu, la carte en haut, la question en bas': ['if (c) h += accord;', 'if (false) h += accord;'],
    'la carte reçoit ses traces et celles des autres, du bateau seulement': ['const toutes = une ? trips : V.bateau.map(x => x.t)', 'const toutes = une ? trips : trips.concat(distantes)'],
    'la période filtre ses sorties et les reçues': ['h += vues(toutes).map(', 'h += toutes.map('],
    'liste, bilan, mois et sorties supprimées : mot pour mot ceux d’O’Tacquet, essai à quai et autre bateau compris': ['S = J.season(V.bateau.filter(del))', 'S = J.season(V.bateau.concat(BORD ? V.autres : []).filter(del))'],
    'chaque ligne dit qui l’a enregistrée': ['une = !TE.service()', 'une = BORD || !TE.service()'],
    'la ligne ouvre, la vignette choisit, reçues comprises ; sans trace, rien à choisir': ['surCarte && aTrace(t) ?', 'surCarte ?'],
    'accès retiré, traces reçues parties : c’est dit': ['.membre === false', '.membre === null'],
    'accès retiré, traces reçues encore là : on ne dit pas qu’elles sont parties': ['sorties.some(t => t.sid)', 'false'],
    'sans réseau : c’est dit, et rien quand tout va bien': ['navigator.onLine === false', 'navigator.onLine !== false'],
    'carte en panne : la liste et la question restent, et c’est dit': ['  catch (e) { oublierCarte();', '  catch (e) { throw e;']
  };
  for (const n of Object.keys(essais)) {
    const [a, b] = fautes[n], la = CODE.split(a).length === 2;
    ok(await essais[n](CODE), 'Bord : ' + n); ok(la && (await essais[n](CODE.replace(a, () => b))) === false, 'contre-épreuve ' + (la ? 'vue' : 'introuvable') + ' : ' + n);
  }
  ok((await journal(DEC, [], [], [], null, { bord: true, surCarte: l => { lues = l; } })).includes('Aucune sortie enregistrée') && lues === null, 'Bord sans aucune sortie : pas de carte, la phrase d’accueil');
  // écran Trace de Bord : une fois les relevés partis, et alors seulement, la carte dit où lire l'analyse
  const ENVOI = prendre(/^async function bordEnvoi\([^]*?\n}\n/m, 'bordEnvoi');
  const envoi = async (e, choix, code) => { const p = {}, c = { BORD: true, NATIVE: false, rec: { state: 'idle' }, $: i => p[i] || (p[i] = {}), DB: { all: async () => [so(1, DEC, 5)] }, J: { milles: x => String(x) }, CarnetEcran: { etatSortie: () => e, service: () => ({}) }, Accord: { choix: () => choix } }; c.window = c; vm.createContext(c); vm.runInContext((code || ENVOI) + ';self_ = bordEnvoi;', c); await c.self_(); return p['bord-envoi-p'].textContent; };
  const dit = /L’analyse s’affichera dans le Journal\./, phrase = async c => dit.test(await envoi('envoyee', 'oui', c)) && dit.test(await envoi('envoyee', null, c)) && !(await Promise.all(['attente', 'sautee', 'accord', 'refus', null].map(e => envoi(e, 'oui', c)))).some(x => dit.test(x));
  ok(await phrase(), 'Bord, relevés partis : l’analyse s’affichera dans le Journal ; pas dit avant');
  ok(!(await phrase(ENVOI.replace(/ L’analyse s’affichera dans le Journal\.'\n/, "'\n"))) && !(await phrase(ENVOI.replace("e === 'attente' ? '", "e === 'attente' ? 'L’analyse s’affichera dans le Journal. "))), 'contre-épreuves vues : phrase absente, ou dite avant l’envoi');
  // la carte pour de vrai : placerEnsemble, oublierCarte et CarteSorties tels quels, dans une page et un Leaflet simulés qui comptent les cartes vivantes
  const vraies = [prendre(/^function oublierCarte\([^]*?\n}\n/m, 'oublierCarte'), prendre(/^function placerEnsemble\([^]*?\n}\n/m, 'placerEnsemble'), prendre(/^function marquerChoisies\([^]*?\n}\n/m, 'marquerChoisies'), prendre(/^let ensemble = null;$/m, 'ensemble')].join('\n');
  async function panne(code) {
    const el = () => { const q = {}, e = { innerHTML: '', textContent: '', hidden: false, dataset: {}, style: {}, enfants: [], parentNode: null, classList: { toggle() {} }, addEventListener() {}, setAttribute() {}, appendChild(x) { x.remove(); x.parentNode = e; e.enfants.push(x); }, remove() { if (e.parentNode) e.parentNode.enfants = e.parentNode.enfants.filter(x => x !== e); e.parentNode = null; }, querySelectorAll: () => [], querySelector: x => q[x] || (q[x] = el()) }; return e; };
    const vivantes = new Set(), page = {}, etat = { casse: false, refuse: false, trips: quatre }, $ = i => page[i] || (page[i] = el()), groupe = () => ({ addTo() { return this; }, clearLayers() {} });
    const c = { console, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, createElement: el }, localStorage: { getItem: () => null, setItem() {} }, $, tab() { page['log-carte'] = null; $('log-carte'); }, accent: () => '#fff', BORD: true, navigator: { onLine: true }, openTrip() {}, cleSortie: x => x, comparerSorties() {},
      L: { canvas: o => o, layerGroup: groupe, polyline: () => ({ addTo() { if (etat.casse) throw new Error('mémoire'); } }), tileLayer: groupe, polygon: groupe, rectangle: groupe, marker: groupe, divIcon: o => o, TileLayer: { extend: x => function () { return Object.assign(groupe(), x); } },
        map: () => { const p = {}, m = { attributionControl: { setPrefix() {} }, setView: () => m, createPane: n => p[n] = { style: {} }, getPane: n => p[n], on() {}, dragging: { disable() {}, enable() {} }, invalidateSize() {}, fitBounds() {}, getBoundsZoom: () => 10, remove() { vivantes.delete(m); if (etat.refuse) throw new Error('déjà abîmée'); } }; vivantes.add(m); return m; } },
      DB: { all: async () => etat.trips.slice(), distantes: async () => [] }, BateauEcran: { bateau: () => 'b31', nom: () => 'Essai', nomBateau: x => x }, CarnetEcran: { service: () => ({ membre: true }), sortiesEnFile: () => [] }, Accord: { choix: () => null, carte: () => '<QUESTION>', donne: () => false } };
    c.self = c.window = c; vm.createContext(c); for (const f of ['trace.js', 'traces.js', 'traces-ecran.js', 'carte-simple.js', 'fond-carte.js', 'carte-sorties.js']) vm.runInContext(lireF(f), c);
    vm.runInContext('var J = self.Journal; TracesEcran.start({ service: { session: { uid: "moi" }, estMembre: async () => null }, pret: Promise.resolve(), DB, bord: true, bateau: () => "b31" });' + CODE + '\n' + code + ';self.openLog = openLog; self.choisir = id => ensemble.basculer(id);', c);
    const barres = () => $('v-log').enfants.length, r = [], voir = async () => { await c.openLog(); r.push([vivantes.size, barres(), /n’a pas pu/.test($('log-carte').innerHTML), $('log').innerHTML.startsWith('<QUESTION>')].join()); };
    await voir(); await voir(); c.choisir('1'); etat.casse = true; etat.trips = quatre.slice(1); await voir(); await voir(); await voir(); etat.refuse = true; await voir(); etat.refuse = etat.casse = false; await voir(); etat.trips = []; await voir(); return r.join(' ');
  }
  const attendu = '1,1,false,true 1,1,false,true 0,0,true,true 0,0,true,true 0,0,true,true 0,0,true,true 1,1,false,true 0,0,false,true', vu = await panne(vraies);
  ok(vu === attendu, 'vraie carte : gardée d’un dessin à l’autre, détruite à chaque panne ou quand il n’y a plus rien, et refaite ensuite' + (vu === attendu ? '' : ' : ' + vu));
  for (const [n, a, b] of [['carte oubliée sans être détruite', 'if (x.carte) x.carte.remove();', ''], ['barre de choix laissée à l’écran', 'x.barre.remove();', ''], ['refus de Leaflet non rattrapé', 'try { if (x.carte) x.carte.remove(); } catch (e) {}', 'if (x.carte) x.carte.remove();']]) {
    const la = vraies.split(a).length === 2; let s = null; if (la) try { s = await panne(vraies.replace(a, () => b)); } catch (e) { s = 'arrêt : ' + e.message; } ok(la && s !== null && s !== attendu && (!/^arrêt/.test(s) || /déjà abîmée/.test(s)), 'contre-épreuve ' + (la ? 'vue' : 'introuvable') + ' : ' + n);
  }
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

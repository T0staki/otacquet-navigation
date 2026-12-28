/* Le Journal tel qu'il s'affiche : openLog, prise dans index.html, avec de fausses sorties. Mention des sorties supprimées et barres des six derniers mois. */
const fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www'), lireF = f => fs.readFileSync(path.join(www, f), 'utf8'), page = lireF('index.html');
const prendre = (re, n) => { const m = re.exec(page); if (!m) { console.log('FAUX  introuvable dans index.html : ' + n); process.exit(1); } return m[0]; };
const CODE = [prendre(/^const fr = .*$/m, 'fr'), prendre(/^const JOURS = .*$/m, 'JOURS'), prendre(/^const MOIS = .*$/m, 'MOIS'), prendre(/^const dateTxt = .*$/m, 'dateTxt'), prendre(/^const hm = .*$/m, 'hm'), prendre(/^const durLong = .*$/m, 'durLong'), prendre(/^const esc = .*$/m, 'esc'), prendre(/^const aTrace = .*$/m, 'aTrace'),
  prendre(/^function thumb\([^]*?\n}\n/m, 'thumb'), prendre(/^async function openLog\([^]*?\n}\n/m, 'openLog')].join('\n');
async function journal(maintenant, trips, distantes, supprimees, code, o) {
  o = o || {};
  const el = { innerHTML: '', textContent: '', querySelectorAll: () => [] }, ls = { 'traces-supprimees-service': JSON.stringify(supprimees) };
  const c = { console, setInterval() {}, addEventListener() {}, document: { addEventListener() {} }, localStorage: { getItem: k => ls[k] || null, setItem() {} }, $: () => el, tab() {}, accent: () => '#fff', BORD: !!o.bord, placerEnsemble: l => { if (o.surCarte) o.surCarte(l); },
    DB: { all: async () => trips.slice(), distantes: async () => distantes.slice() }, BateauEcran: { bateau: () => 'b31', nom: () => 'Essai', nomBateau: x => x },
    CarnetEcran: { service: () => ({ membre: true }), sortiesEnFile: () => [] }, Accord: { choix: () => o.sansReponse ? null : 'oui', carte: () => '<QUESTION>', donne: () => true } };
  c.self = c.window = c; vm.createContext(c);
  vm.runInContext(`{ const D = Date; Date = class extends D { constructor(...a) { a.length ? super(...a) : super(${maintenant}); } static now() { return ${maintenant}; } }; }`, c);
  for (const f of ['trace.js', 'traces.js', 'traces-ecran.js', 'carte-sorties.js']) vm.runInContext(lireF(f), c);
  if (o.periode) c.CarteSorties.garderPeriode(o.periode);
  vm.runInContext('var J = self.Journal; TracesEcran.start({ service: { session: { uid: "moi" }, estMembre: async () => null }, pret: Promise.resolve(), DB, bord: false, bateau: () => "b31" });' + (code || CODE) + ';self.openLog = openLog;', c);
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
  ok((await journal(DEC, quatre, [], [], null, { bord: true, sansReponse: true })).startsWith('<QUESTION>'), 'Bord : la question reste en tête');
  lues = 1; h = await journal(DEC, quatre, [], [], null, { bord: true, periode: '3mois', surCarte: l => { lues = l; } });
  ok(ids(h) === '1234' && lues === null && !/log-carte|data-choisir|trip-ouvrir|trip-choix/.test(h), 'Bord : ni carte, ni période, ni choix, la liste d’avant');
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

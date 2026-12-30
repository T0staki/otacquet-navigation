/* Le Journal d'O'Tacquet et de Bord : toutes les sorties du bateau, tous téléphones réunis (28/12 et 30/12/2026). Lecture seulement : rien ne part, rien n'est effacé au service.
   Les mêmes contrôles tournent ensuite sur un code volontairement faussé : chaque faute doit être vue. Positions fictives. */
const fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www'), lireF = f => fs.readFileSync(path.join(www, f), 'utf8');
const { season } = require('../www/trace.js'), J = 86400000, T0 = Date.UTC(2026, 6, 1, 8) + 176, F = 0.252,   // F : l'iPhone donne des fractions de milliseconde, le service les coupe
  iso = t => new Date(t).toISOString(), pause = () => new Promise(r => setTimeout(r, 15));
const so = (id, tel, j, bateau, nm, x) => Object.assign({ id, appareil: tel, auteur: tel + ' (Bord)', bateau, nom: 'Sortie ' + id, debut: iso(T0 + j * J), fin: iso(T0 + j * J + 7200000), distance_nm: nm, duree_s: 7200, ris: 1, genois: 'deroule', ins_keys: ['stw'], ins: [[T0 + j * J, 5], [T0 + j * J + 5000, 6]] }, x);
const tr = s => ({ id: 't' + s.id, appareil: s.appareil, auteur: s.auteur, bateau: s.bateau, nom: s.nom, debut: s.debut, fin: s.fin, stats: { distanceNM: s.distance_nm, durationS: 7200, movingS: 6000 }, pts: [[Date.parse(s.debut), 48, -3, 5], [Date.parse(s.fin), 48.1, -3, 5]] });
const ici = (id, j, bateau, nm) => ({ id, name: 'Ici ' + id, bateau, start: T0 + j * J + F, end: T0 + j * J + 7200000 + F, stats: { distanceNM: nm, durationS: 7200, movingS: 6500 }, pts: [] });

async function scenario(code, bord) {
  const R = {}, ls = { 'traces-supprimees': JSON.stringify([T0 + 5 * J + F, T0 + 6 * J + F]), 'sorties-bateau': JSON.stringify({ [T0 + 10 * J]: 'swan' }) }, recues = new Map(), chemins = [], envois = [];
  const c = { console, Date, JSON, Math, Set, Object, Array, Error, encodeURIComponent, isFinite, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, visibilityState: 'visible' },
    localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } };
  c.self = c; vm.createContext(c); vm.runInContext(lireF('accord.js'), c); vm.runInContext(code['traces.js'], c); vm.runInContext(code['traces-ecran.js'], c);
  let membre = async () => true, partis = 0, analyses = 0; c.BateauEcran = { oublier() { partis++; } }; c.SortieEcran = { oublier() { analyses++; } };
  const sorties = [so('a', 'pere', 1, 'b31', 10), so('b', 'pere', 2, 'b31', 0), so('c', 'autre', 3, 'swan', 30), so('d', 'moi', 4, 'b31', 7), so('e', 'moi', 5, 'b31', 12), so('f', 'moi', 6, 'b31', 0), so('g', 'moi', 7, 'swan', 20)], traces = [];
  const S = { session: { uid: 'moi' }, estMembre: () => membre(), jeton: async () => 'j', appel: async (ch, o) => { envois.push(o.method); return { ok: true, status: 201 }; },
    lecture: async ch => { chemins.push(ch); const [t, q] = ch.split('?'), p = new URLSearchParams(q); let l = t === 'traces' ? traces : sorties; if (p.get('id')) l = l.filter(x => 'eq.' + x.id === p.get('id'));
      if (p.get('debut')) l = l.filter(x => 'eq.' + x.debut === p.get('debut') && 'eq.' + x.appareil === p.get('appareil')); return JSON.parse(JSON.stringify(l.map(x => Object.fromEntries(p.get('select').split(',').map(k => [k, x[k]]))))); } };
  const trips = [ici(1, 4, 'b31', 7), ici(2, 7, undefined, 20), ici(3, 8, undefined, 3), ici(4, 9, 'swan', 15), ici(5, 10, undefined, 9)];
  const DB = { all: async () => trips, distantes: async () => JSON.parse(JSON.stringify([...recues.values()])), oublier: async id => { recues.delete(id); }, garderDistante: async t => { recues.set(t.id, JSON.parse(JSON.stringify(t))); }, completerDistante: async t => { if (recues.has(t.id)) recues.set(t.id, JSON.parse(JSON.stringify(t))); } };
  const TE = c.TracesEcran, vue = async () => TE.duBateau(trips, await DB.distantes(), 'b31'), ids = l => l.map(x => x.t.id).join(' ');
  TE.start({ service: S, pret: Promise.resolve(), DB, bord: !!bord, bateau: () => 'b31' }); await pause();
  let V = await vue();
  R['une liste, la plus récente en premier, sans doublon ni sortie d’un autre bateau'] = ids(V.bateau) === '3 1 s:b s:a';
  if (code.arret) return R;
  R['sortie sans bateau noté : celui du service, sinon celui du profil ; autre bateau à part'] = ids(V.autres) === '5 4 2' && V.autres[2].bateau === 'swan';
  R['bateau déjà connu : gardé même si le service n’a plus la sortie'] = V.autres.some(x => x.t.id === 5);
  R['sortie supprimée d’ici : elle ne revient pas'] = !recues.has('s:e') && !recues.has('s:f');
  const manque = season(V.bateau.concat(V.supprimees)).gardees.filter(x => x.supprimee).length;
  R['le bilan sait qu’une sortie supprimée manque, sans compter l’essai à quai'] = manque === 1 && season(V.bateau).trips === 3 && season(V.bateau).totalNM === 20;
  R['aucun relevé téléchargé d’avance'] = !chemins.some(x => /(select=|,)ins(_keys)?(,|&|$)/.test(x));
  const a2 = JSON.parse(JSON.stringify(recues.get('s:a')));
  const a = recues.get('s:a'); await TE.releves(a);
  R['relevés lus à l’ouverture, puis gardés'] = !!recues.get('s:a').ins && recues.get('s:a').ins.length === 2;
  traces.push(tr(sorties[0])); await TE.synchro(true); await pause(); const t = recues.get('d:ta');
  R['la trace arrive : une seule ligne, avec sa carte et ses relevés déjà lus'] = !!t && t.pts.length === 2 && !!t.ins && !recues.has('s:a');
  traces.pop(); await TE.synchro(true); await pause();
  R['trace effacée dans la console : la sortie reste, sans carte'] = recues.has('s:a') && !recues.has('d:ta');
  membre = async () => { throw new Error('réseau'); }; await TE.synchro(true); await pause();
  R['sans réseau : tout ce qui est reçu reste'] = recues.size === 2;
  const avant = partis; membre = async () => false; await TE.synchro(true); await pause(); V = await vue();
  R['téléphone retiré : la liste et les relevés de l’onglet Bateau partent au même moment, pas avant'] = avant === 0 && partis > 0;
  R['téléphone retiré : les analyses gardées partent aussi'] = analyses > 0 && analyses === partis;
  R['téléphone retiré : il perd celles des autres, jamais les siennes'] = recues.size === 0 && ids(V.bateau) === '3 1' && trips.length === 5;
  recues.clear(); await TE.releves(a2); R['relevés lus trop tard : une sortie déjà oubliée n’est pas réécrite'] = recues.size === 0 && a2.ins.length === 2;
  R['rien n’est envoyé ni effacé au service'] = envois.length === 0;
  return R;
}
const CODE = { 'traces.js': lireF('traces.js'), 'traces-ecran.js': lireF('traces-ecran.js') };
const FAUTES = [
  // l'ancienne égalité, sans couper à la milliseconde : le téléphone ne reconnaissait plus ses propres sorties
  ...['une liste, la plus récente en premier, sans doublon ni sortie d’un autre bateau', 'sortie sans bateau noté : celui du service, sinon celui du profil ; autre bateau à part', 'sortie supprimée d’ici : elle ne revient pas', 'le bilan sait qu’une sortie supprimée manque, sans compter l’essai à quai']
    .map(n => [n, "const ms = t => Math.trunc(typeof t === 'string' ? Date.parse(t) : t);", "const ms = t => typeof t === 'string' ? Date.parse(t) : t;", 'traces.js']),
  ['bateau déjà connu : gardé même si le service n’a plus la sortie', 'const bats = connus(); for', 'const bats = {}; for'],
  ['relevés lus trop tard : une sortie déjà oubliée n’est pas réécrite', 'await o.DB.completerDistante(t);', 'await o.DB.garderDistante(t);'],
  ['une liste, la plus récente en premier, sans doublon ni sortie d’un autre bateau', 'x.bateau === bat && !ici.has(ms(x.debut)) && !sienne(x)', 'x.bateau === bat && !sienne(x)'],
  ['sortie sans bateau noté : celui du service, sinon celui du profil ; autre bateau à part', 't.bateau || bats[ms(t.start)] || bat', 't.bateau || bat'],
  ['sortie supprimée d’ici : elle ne revient pas', '!ici.has(ms(x.debut)) && !sienne(x)', '!ici.has(ms(x.debut))'],
  ['le bilan sait qu’une sortie supprimée manque, sans compter l’essai à quai', "noter('traces-supprimees-service', Object.values(sup));", ''],
  ['aucun relevé téléchargé d’avance', 'duree_s,ris,genois&order', 'duree_s,ris,genois,ins_keys,ins&order'],
  ['la trace arrive : une seule ligne, avec sa carte et ses relevés déjà lus', 'if (avant) await o.DB.oublier(avant.id);', ''],
  ['trace effacée dans la console : la sortie reste, sans carte', "for (const g of gardees) if (!voulues", "for (const g of []) if (!voulues"],
  ['téléphone retiré : la liste et les relevés de l’onglet Bateau partent au même moment, pas avant', 'if (membre === false) await oublierRecues();', 'if (membre === false) for (const g of await o.DB.distantes()) await o.DB.oublier(g.id);'],
  ['téléphone retiré : les analyses gardées partent aussi', 'if (root.SortieEcran) root.SortieEcran.oublier();', ''],
  ['téléphone retiré : il perd celles des autres, jamais les siennes', 'for (const g of l) await o.DB.oublier(g.id);', ''],
];
(async () => {
  let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FAUX  ') + t); if (!b) faux++; };
  for (const bord of [false, true]) for (const [n, b] of Object.entries(await scenario(CODE, bord))) ok(b, (bord ? 'Bord : ' : '') + n);
  { const a = 'const sorties = await S.lecture', x = CODE['traces-ecran.js']; ok(x.split(a).length === 2 && (await scenario(Object.assign({ arret: true }, CODE, { 'traces-ecran.js': x.replace(a, () => 'const sorties = o.bord ? [] : await S.lecture') }), true))['une liste, la plus récente en premier, sans doublon ni sortie d’un autre bateau'] === false, 'contre-épreuve vue : Bord ne lit que les traces'); }
  for (const [n, a, b, f = 'traces-ecran.js'] of FAUTES) {
    if (CODE[f].split(a).length !== 2) { ok(false, 'contre-épreuve introuvable : ' + a); continue; }
    const r = await scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) })).catch(() => ({})); ok(r[n] === false, 'contre-épreuve vue' + (f === 'traces.js' ? ' (ancienne comparaison d’heures)' : '') + ' : ' + n);
  }
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

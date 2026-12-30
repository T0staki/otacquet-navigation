/* Bloc « Apport à la polaire » (29/12/2026) : quelles sorties sont lues, quand le calcul est refait, ce qui s'affiche, et sa place dans le Carnet d'O'Tacquet. Le vrai calcul est
   privé : ici, un faux qui note ce qu'il reçoit. Aucune donnée réelle. Chaque faute remise dans le code doit être vue. */
const fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www'), lire = f => fs.readFileSync(path.join(www, f), 'utf8');
const CODE = Object.fromEntries(['apport-polaire.js', 'analyse-sortie.js', 'carnet.js', 'carnet-ecran.js', 'bateau-ecran.js', 'index.html'].map(f => [f, lire(f)])), X = '<img src=x onerror=alert(1)>', pause = () => new Promise(r => setTimeout(r, 15));
const J = n => new Date(Date.UTC(2026, 6, n, 10)).toISOString(), so = (id, n, o) => Object.assign({ id, bateau: 'b31', debut: J(n), nom: id, hors_polaire: null }, o);
function resultat(o) {
  const cases = {}; for (const w of [6, 8, 10]) for (const a of [40, 90, 100]) cases[w + '/' + a] = { tws: w, twa: a, avant: 0, apres: 0, minutes: 0, etat: 'inchangée' };
  Object.assign(cases['10/90'], { avant: 60, apres: 85, minutes: 5, etat: 'fiable' }); Object.assign(cases['8/90'], { avant: 20, apres: 45, minutes: 3, etat: 'enrichie' });
  return Object.assign({ rien: null, minutes: 40, enregistrees: 90.4, avant: { total: 25, fiables: 7 }, apres: { total: 30, fiables: 8 }, enrichies: 2, cases, fiables: [cases['10/90']], aFaire: { bord: 'babord', cases: 5, twa: [100, 120], tws: [10, 15] } }, o);
}
// le stockage de l'appli, tel quel (index.html), sur un faux IndexedDB : « base » garde les relevés d'un lancement à l'autre
function vraiDB(page, base, plein) {
  class IDBRequest {} const c = { console, IDBRequest, indexedDB: { open(nom) { const r = new IDBRequest(), M = {}; setTimeout(() => {
    r.result = { createObjectStore: n => { M[n] = nom === 'otacquet-releves' ? base : new Map(); }, transaction: n => { const t = {}; let rate = false; const q = v => { const x = new IDBRequest(); x.result = v; queueMicrotask(() => x.onsuccess && x.onsuccess()); return x; };
      t.objectStore = () => ({ get: k => q(M[n].get(k)), getAllKeys: () => q([...M[n].keys()]), put: (v, k) => { if (plein()) rate = true; else M[n].set(k, v); return q(k); }, delete: k => { M[n].delete(k); return q(); } }); setTimeout(() => rate ? t.onabort() : t.oncomplete()); return t; } };
    r.onupgradeneeded(); r.onsuccess(); }); return r; } } };
  vm.createContext(c); return vm.runInContext(/const DB = (\(\(\) => \{[\s\S]*?\n\}\)\(\));/.exec(page)[1], c);
}
async function scenario(code) {
  const R = {}, recus = [], lus = []; let rendu = resultat(), panne = false, t = 1e12, lues = true;
  const c = { console, setTimeout, clearTimeout, setInterval() {}, addEventListener() {}, crypto: globalThis.crypto, Blob, URL }, el = {}, ls = {}, $ = id => {
    if ((id === 'c-apport' || id === 'c-modele') && !$('c-tache').innerHTML.includes(`id="${id}"`)) return null;
    return el[id] || (el[id] = { hidden: false, textContent: '', innerHTML: '', value: '', classList: { contains: k => id === 'v-tache' && k === 'on', toggle() {} }, addEventListener(n, f) { this[n] = f; }, querySelectorAll: () => [] }); };
  c.self = c; vm.createContext(c); c.Date = class extends Date { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } };
  vm.runInContext(code['apport-polaire.js'], c); const A = c.ApportPolaire;
  R['sans le calcul privé, le bloc n’existe pas'] = A.disponible() === false && await A.lecteur({ sorties: () => [so('x', 1)], releves: async () => ({}) }).preparer('x') === false;
  c.PolaireReelle = { apport: (S, id) => { recus.push([S.map(s => s.id).sort().join(), id, S.every(s => s.ins)]); return rendu; } };
  let liste = [so('c', 9), so('b', 5), so('spi', 4, { hors_polaire: 'spi seul' }), so('swan', 3, { bateau: 'swan' }), so('a', 1)];
  const L = A.lecteur({ sorties: () => liste, releves: async id => { lus.push(id); if (panne) throw new Error('réseau'); return { ins_keys: [], ins: [] }; } });
  const change = await L.preparer('b');
  R['avant : seulement les sorties plus anciennes du même bateau, hors polaire écartées'] = change === true && recus[0].join('|') === 'a,b|b|true' && lus.sort().join() === 'a,b';
  liste = [so('d', 12)].concat(liste); const n1 = await L.preparer('b'); R['une sortie plus récente ne fait rien refaire'] = n1 === false && recus.length === 1;
  liste.push(so('z', 0)); const n2 = await L.preparer('b'); R['une sortie plus ancienne qui arrive fait refaire le calcul'] = n2 === true && recus.length === 2 && recus[1][0] === 'a,b,z';
  panne = true; await L.preparer('c'); const h1 = L.html('c'), n3 = await L.preparer('c'); t += 31000; panne = false; const n4 = await L.preparer('c');
  R['relevés illisibles : c’est dit, sans tourner en boucle, puis réessayé'] = /pas encore lus sur cet appareil/.test(h1) && !/\d/.test(h1.replace(/<[^>]+>/g, '')) && n3 === false && n4 === true && /ap-grille/.test(L.html('c'));
  const h = L.html('b').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  R['trois chiffres'] = h.includes('Minutes utiles 40 sur 90 enregistrées') && h.includes('Polaire acquise 25 → 30 % 2 cases enrichies') && h.includes('Cases fiables 7 → 8 1 de plus');
  R['grille : TWA en lignes, TWS en colonnes, trois états et leur légende'] = /TWA 6 nds 8 nds 10 nds 40° 90° 45 85 100°/.test(h) && /<td class="f" aria-label="TWS 10, TWA 90, confiance 85, devenue fiable">85/.test(L.html('b')) && /<td class="e" aria-label="TWS 8, TWA 90, confiance 45, enrichie">45/.test(L.html('b')) && /Devenue fiable ce jour-là Enrichie ce jour-là Inchangée/.test(h);
  R['cases devenues fiables, avant → après'] = h.includes('TWS 10, TWA 90° 60 → 85');
  R['à faire : le bord, les angles et le vent'] = h.includes('Bâbord amures, TWA 100 à 120°, par 10 à 15 nœuds : il manque ce bord à cinq cases déjà bien avancées.');
  const phrase = (o, r) => A.html({ apport: resultat(o) }, r).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  R['à faire, à défaut : ce qui manque à la case la plus avancée'] = phrase({ aFaire: { cases: 1, twa: [90, 90], tws: [10, 10], manque: [{ quoi: 'temps', minutes: 3 }, { quoi: 'bord', bord: 'tribord', minutes: 1 }, { quoi: 'autre jour' }, { quoi: 'précision' }] } }).includes('TWA 90°, par 10 nœuds : c’est la case la plus avancée. Il lui manque 3 minutes au total, 1 minute tribord amures, un autre jour de navigation et des mesures plus régulières.')
    && phrase({ aFaire: null }).includes('Rien de précis');
  const rien = ['hors polaire', 'sans relevé', 'sans vent apparent', 'à quai', 'jamais stable', 'hors grille'].map(r => phrase({ rien: r }, 'spi seul.'));
  R['sortie sans apport : une phrase dit pourquoi, sans grille'] = rien[0] === 'Cette sortie ne compte pas dans la polaire : spi seul.' && new Set(rien).size === 6 && rien.every(x => /polaire/.test(x) && !/Minutes utiles|undefined/.test(x));
  R['raison malveillante : du texte'] = !/<img/i.test(A.html({ apport: resultat({ rien: 'hors polaire' }) }, X));

  // le Carnet : la tâche « Enregistrer la sortie », deux fois faite ; l'avis porte sur la seconde
  const table = { taches: [{ id: 't', cle: 'trace-bg/enregistrement', titre: 'Enregistrer', genre: 'mesure', groupe: 'En mer', statut: 'valide', ordre: 1, cree_le: '1' }, { id: 'p', cle: 'x', titre: 'Photo', genre: 'photo', groupe: 'En mer', statut: 'valide', ordre: 2, cree_le: '1' }],
    actions: [{ id: 'a1', tache_id: 't', genre: 'fait', auteur: 'E', fait_le: J(1), sortie_id: 'a' }, { id: 'a2', tache_id: 't', genre: 'fait', auteur: 'E', fait_le: J(5), sortie_id: 'b' }, { id: 'a3', tache_id: 'p', genre: 'fait', auteur: 'E', fait_le: J(5) }],
    verifications: ['a2', 'a3'].map(a => ({ id: 'v' + a, action_id: a, verdict: 'valide', message: 'Bien', pour_jeremie: 'Analyse', prochaines: 'Suite', cree_le: J(6) })) }, demandes = [];
  const rep = x => ({ ok: true, status: 200, json: async () => x, text: async () => '' }), ouvrir = async (bord, id) => {
    for (const k of Object.keys(el)) delete el[k]; demandes.length = 0; delete ls['carnet-cache'];
    Object.assign(c, { document: { addEventListener() {}, getElementById: $, querySelectorAll: () => [], visibilityState: 'visible' }, localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } },
      fetch: async u => { demandes.push(u); if (u.includes('/auth/')) return rep({ access_token: 'A', refresh_token: 'R', expires_in: 1e9, user: { id: 'u' } }); if (u.includes('est_membre')) return rep(true); return rep(table[(/v1\/([a-z_]+)/.exec(u) || [])[1]] || []); },
      Accord: { donne: () => true, parti() {}, choix: () => 'oui', premierPassage() {} }, BateauEcran: { nom: () => 'E', bateau: () => 'b31', sorties: () => liste, lues: () => lues, releves: async () => ({ ins_keys: [], ins: [] }) } });
    for (const f of ['analyse-sortie.js', 'carnet.js', 'carnet-ecran.js']) vm.runInContext(code[f], c); c.CarnetEcran.start({ config: { url: 'https://x.test', cle: 'k' }, bord, bg: () => ({}), tab() {}, visible: () => false, sortie: async () => null });
    await c.CarnetEcran.synchro(); await pause(); $('c-liste').click({ target: { closest: () => ({ dataset: { tache: id } }) } }); await pause(); return $('c-tache').innerHTML; };
  c.BateauModele = { disponible: () => true, html: (s, etroit) => `<table>${s.id} ${s.nom} ${!!s.ins} ${etroit}</table>` };
  recus.length = 0; let page = await ouvrir(false, 't'); const bm = $('c-modele'), ici = page.indexOf('id="c-modele"'); const i = page.indexOf('id="c-apport"'), j = page.indexOf('Analyse de Claude'), bloc = $('c-apport');
  R['O’Tacquet : le bloc est juste au-dessus de « Analyse de Claude »'] = i > 0 && j > i && !/<span class="label">/.test(page.slice(i, page.lastIndexOf('<span class="label">', j)));
  R['O’Tacquet : le tableau bateau contre modèle est dans l’analyse, au-dessus du texte'] = ici > j && ici < page.indexOf('<p class="an-texte">Analyse</p>') && bm.hidden === false && bm.innerHTML === '<table>b b true true</table>';
  R['O’Tacquet : la sortie est celle de l’avis affiché'] = !!bloc && bloc.hidden === false && /Apport à la polaire/.test(bloc.innerHTML) && /ap-grille/.test(bloc.innerHTML) && recus.length === 1 && recus[0][1] === 'b';
  page = await ouvrir(false, 't'); liste = [so('a', 1)]; const avait = /<table>b/.test($('c-modele').innerHTML); c.BateauEcran.releves = async () => { throw new Error('refusé'); }; c.CarnetEcran.apport(); await pause();
  R['sortie effacée du service, ou téléphone retiré : le tableau affiché part'] = avait && $('c-modele').innerHTML === '' && $('c-modele').hidden === true; page = await ouvrir(false, 't'); R['sortie effacée du service : pas de bloc'] = $('c-apport').innerHTML === '';
  liste = []; lues = false; page = await ouvrir(false, 't'); const sr = $('c-apport'); R['sans réseau ni liste gardée : une phrase, jamais un bloc vide'] = sr.hidden === false && /le réseau manque/.test(sr.innerHTML) && !/ap-grille|ap-cas/.test(sr.innerHTML);
  lues = null; page = await ouvrir(false, 't'); const vide = $('c-apport').innerHTML; lues = true; liste = [so('b', 5), so('a', 1)]; c.CarnetEcran.apport(); await pause();
  R['liste des sorties arrivée après la tâche : le bloc se remplit, le reste de la page ne bouge pas'] = /Lecture des relevés…/.test(vide) && /ap-grille/.test($('c-apport').innerHTML) && $('c-tache').innerHTML === page;
  R['tâche sans sortie : pas de bloc'] = !/c-apport/.test(await ouvrir(false, 'p')); R['tâche sans sortie : pas de tableau'] = !/c-modele/.test($('c-tache').innerHTML);
  page = await ouvrir(true, 't'); R['Bord : ni bloc, ni lien vers la sortie demandé'] = /Enregistrer/.test(page) && !/c-apport|c-modele/.test(page) && demandes.some(u => /actions\?select/.test(u)) && !demandes.some(u => /sortie_id/.test(u));

  // l'onglet Bateau : une sortie reçue ne change plus, ses relevés ne sont téléchargés qu'une fois ; un « lancement » = la page rechargée, le stockage du téléphone gardé
  const base = new Map(), tel = [], mem = {}, DB = vraiDB(code['index.html'], base, () => plein); let fiche = null, lente = null, reseau = true, plein = false, ligne = [so('b', 5), so('a', 1)];
  const lancer = async () => { const w = { console, addEventListener() {}, localStorage: { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { mem[k] = String(v); } }, document: { addEventListener() {}, visibilityState: 'visible', getElementById: () => ({ classList: { contains: () => false }, addEventListener() {} }) } }, net = v => async () => { if (!reseau) throw new Error('réseau'); return v(); };
    w.self = w; vm.createContext(w); Object.assign(w, { OT_FLOTTE: { fiches: { bateaux: {} } }, FicheBateau: { Ecran: class { constructor(o) { fiche = o; o.E = this; } } } }); mem['carnet-profil'] = JSON.stringify({ nom: 'E', bateau: 'b31', envoye: true }); vm.runInContext(code['bateau-ecran.js'], w);
    w.BateauEcran.start({ DB, pret: Promise.resolve(), service: { lireBateaux: net(() => []), lireSorties: net(() => ligne), lireProfil: net(() => null), ecrireProfil: net(() => null), releves: id => net(async () => { tel.push(id); if (lente) await lente; return { ins_keys: ['stw'], ins: [[1, 5]] }; })() } }); await pause(); return w.BateauEcran; };
  let B = await lancer(); await Promise.all(['a', 'b', 'a'].map(B.releves)); await pause(); B = await lancer(); const r1 = await B.releves('b'); await B.releves('a');
  R['relevés déjà lus : gardés sur le téléphone, un seul téléchargement par sortie'] = tel.join() === 'a,b' && r1.ins.length === 1;
  reseau = false; B = await lancer(); const L2 = A.lecteur({ sorties: B.sorties, releves: B.releves }); rendu = resultat(); await L2.preparer('b');
  R['sans réseau, sorties déjà lues : le bloc complet'] = B.lues() === false && /ap-grille/.test(L2.html('b'));
  R['sans réseau : la fiche du bateau garde ses sorties'] = fiche.sorties().map(s => s.id).join() === 'b,a';
  base.delete('a'); B = await lancer(); const L3 = A.lecteur({ sorties: B.sorties, releves: B.releves }); await L3.preparer('b');
  R['sans réseau, une sortie manque : une phrase, aucun chiffre'] = L3.manque('b') && /pas encore lus/.test(L3.html('b')) && !/ap-cas/.test(L3.html('b'));
  reseau = true; plein = true; B = await lancer(); R['téléphone plein : lus quand même'] = await B.releves('a').then(r => r.ins.length === 1, () => false) && !base.has('a'); plein = false;
  // téléphone retiré, appli restée ouverte : tout part sans attendre la prochaine lecture de la liste, et rien ne revient après coup
  base.clear(); B = await lancer(); await B.releves('b'); await pause(); const garde = base.size === 1 && JSON.parse(mem['carnet-sorties'] || '[]').length === 2; fiche.E.rel = { b: {} }; B.oublier(); await pause();
  R['téléphone retiré : la liste et les relevés partent tout de suite'] = garde && base.size === 0 && mem['carnet-sorties'] === '[]' && B.sorties().length === 0 && Object.keys(fiche.E.rel).length === 0;
  B = await lancer(); let finir; lente = new Promise(r => { finir = r; }); const tard = B.releves('a'); await pause(); B.oublier(); finir(); lente = null; await tard; await pause();
  R['relevés arrivés après le retrait : pas écrits'] = base.size === 0;
  ligne = []; base.set('b', {}); B = await lancer(); R['sortie effacée du service : ses relevés partent'] = base.size === 0 && B.sorties().length === 0;
  return R;
}
const BE = 'bateau-ecran.js', A = 'apport-polaire.js', E = 'carnet-ecran.js', N = 'analyse-sortie.js', FAUTES = {
  'sortie effacée du service : pas de bloc': [N, '(B.lues() && !B.sorties().some(s => s.id === id))', 'false'],
  'sans réseau ni liste gardée : une phrase, jamais un bloc vide': [N, 'AP.html(id, B.lues() === false)', 'AP.html(id)'],
  'relevés déjà lus : gardés sur le téléphone, un seul téléchargement par sortie': [BE, 'if (g) return g;', ''],
  'sans réseau, sorties déjà lues : le bloc complet': [BE, "sorties = lu('carnet-sorties') || [];", ''],
  'sans réseau : la fiche du bateau garde ses sorties': [BE, "LS.set('carnet-sorties', JSON.stringify(sorties));", ''],
  'sans réseau, une sortie manque : une phrase, aucun chiffre': [A, 'const r = await o.releves(x.id); if (!r)', 'const r = await o.releves(x.id).catch(() => ({ ins: [] })); if (!r)'],
  'téléphone plein : lus quand même': [BE, 'o.DB.garderReleves(id, r, () => sorties.some(s => s.id === id)).catch(() => {});', 'await o.DB.garderReleves(id, r, () => true);'],
  'téléphone retiré : la liste et les relevés partent tout de suite': [BE, 'if (o.DB) o.DB.trierReleves([]).catch(() => {});', ''],
  'relevés arrivés après le retrait : pas écrits': ['index.html', 'if (encore()) s.put', 's.put'],
  'sortie effacée du service : ses relevés partent': [BE, 'if (o.DB) o.DB.trierReleves(sorties', 'if (0) o.DB.trierReleves(sorties'],
  'sans le calcul privé, le bloc n’existe pas': [A, '!!(root.PolaireReelle && root.PolaireReelle.apport)', 'true'],
  'avant : seulement les sorties plus anciennes du même bateau, hors polaire écartées': [A, 'x.bateau === s.bateau && ', ''],
  'une sortie plus récente ne fait rien refaire': [A, ' && temps(x) < temps(s)', ''],
  'une sortie plus ancienne qui arrive fait refaire le calcul': [A, 'l && l.cle === k &&', 'l &&'],
  'relevés illisibles : c’est dit, sans tourner en boucle, puis réessayé': [A, 'Date.now() - l.le < 30000', 'false'],
  'trois chiffres': [A, 'Math.round(a.enregistrees)', 'a.enregistrees'],
  'grille : TWA en lignes, TWS en colonnes, trois états et leur légende': [A, "fiable: 'f', enrichie: 'e'", "fiable: 'e', enrichie: 'f'"],
  'cases devenues fiables, avant → après': [A, '${c.avant} → ${c.apres}</span>', '${c.apres} → ${c.avant}</span>'],
  'à faire : le bord, les angles et le vent': [A, "plage(f.twa) + '°, par ' + plage(f.tws)", "plage(f.tws) + '°, par ' + plage(f.twa)"],
  'à faire, à défaut : ce qui manque à la case la plus avancée': [A, "join(', ') + ' et '", "join(', ') + ', '"],
  'sortie sans apport : une phrase dit pourquoi, sans grille': [A, 'if (a.rien) return', 'if (0) return'],
  'raison malveillante : du texte': [A, '<p>${esc(RIEN[a.rien]', '<p>${(x => x)(RIEN[a.rien]'],
  'O’Tacquet : le bloc est juste au-dessus de « Analyse de Claude »': [E, '    if (sortieDe(t, e)) h +=', '    if (sortieDe(t, e)) h = h.replace(/^/, "") && h + \'<span class="label">Analyse de Claude</span>\' +'],
  'O’Tacquet : la sortie est celle de l’avis affiché': [E, 'x.id === e.verif.action_id', 'x.id'],
  'liste des sorties arrivée après la tâche : le bloc se remplit, le reste de la page ne bouge pas': [E, 'synchro, apport, ajouterSortie', 'synchro, apport: () => {}, ajouterSortie'],
  'O’Tacquet : le tableau bateau contre modèle est dans l’analyse, au-dessus du texte': [N, 'M.html(Object.assign({}, s, r), true)', 'M.html(s)'],
  'sortie effacée du service, ou téléphone retiré : le tableau affiché part': [N, "mettre(o.apport, ''); mettre(o.modele, ''); return;", "mettre(o.apport, ''); return;"],
  'tâche sans sortie : pas de tableau': [E, "(sortieDe(t, e) ? '<div id=", "(true ? '<div id="],
  'tâche sans sortie : pas de bloc': [E, 'if (sortieDe(t, e)) h +=', 'if (!ctx.bord) h +='],
  'Bord : ni bloc, ni lien vers la sortie demandé': ['carnet.js', "(analyse ? ',sortie_id' : '')", "',sortie_id'"]
};
(async () => {
  let n = 0; const bon = await scenario(CODE);
  for (const q of Object.keys(bon)) {
    const [f, a, b] = FAUTES[q] || [], la = !!f && CODE[f].split(a).length === 2; let vue = false;
    if (la) try { vue = (await scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) })))[q] === false; } catch (e) { vue = 'plantée : ' + e.message; }
    const ok = bon[q] === true && vue === true; n += !ok; console.log((ok ? 'ok    ' : !bon[q] ? 'ÉCHEC ' : !la ? 'ÉCHEC, contre-épreuve introuvable : ' : 'ÉCHEC, contre-épreuve non vue (' + vue + ') : ') + q);
  }
  if (Object.keys(bon).length !== Object.keys(FAUTES).length) { n++; console.log('ÉCHEC : essais et contre-épreuves ne correspondent pas'); }
  process.exit(n ? 1 : 0);
})().catch(e => { console.log('ÉCHEC ' + (e.stack || e)); process.exit(1); });

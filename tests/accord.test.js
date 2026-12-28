/* L'accord unique : relevés du B&G, suivi en direct et traces ne partent qu'après un « oui » donné sur ce téléphone, et rien ne se perd en attendant.
   Les vrais modules de l'appli, un faux téléphone et un faux service. Positions de convention (48° N 3° O). */
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www');
const pause = () => new Promise(r => setTimeout(r, 25)), dit = m => console.log('ok    ' + m), SEULS = ['sorties', 'en_mer', 'traces'];
const rep = (status, corps) => ({ ok: status < 300, status, json: async () => corps, text: async () => JSON.stringify(corps), blob: async () => corps });
// un élément de page qui accepte tout : l'écran du carnet se dessine sans navigateur
const elements = () => { const l = {}; return id => l[id] || (l[id] = { hidden: false, textContent: '', innerHTML: '', value: '', classList: { contains: () => false, toggle() {} }, addEventListener() {}, querySelectorAll: () => [] }); };

// un téléphone : ses réglages gardés (ls) et son Journal (trips) survivent d'une ouverture à l'autre, comme sur l'iPhone
function ouvrir(tel, faute) {
  const $ = elements(), c = { console, setTimeout, clearTimeout, setInterval() {}, addEventListener() {}, crypto: globalThis.crypto, Blob, URL,
    document: { addEventListener() {}, getElementById: $, querySelectorAll: () => [], visibilityState: 'visible' },
    localStorage: { getItem: k => k in tel.ls ? tel.ls[k] : null, setItem: (k, v) => { if (tel.plein) throw new Error('plein'); tel.ls[k] = String(v); }, removeItem: k => { delete tel.ls[k]; } },
    indexedDB: { open() { throw new Error('pas de photos ici'); } } };
  c.self = c; c.fetch = async (u, o) => {
    const ch = u.replace('https://x.test', ''), m = o.method || 'GET', table = (/^\/rest\/v1\/([a-z_]+)/.exec(ch) || [])[1];
    if (!tel.reseau) throw new Error('réseau');
    if (ch.startsWith('/auth/')) return rep(200, { access_token: 'A', refresh_token: 'R', expires_in: 3600, user: { id: 'u' } });
    if (ch.includes('rpc/est_membre')) return rep(200, tel.membre);
    if (m !== 'GET') { if (tel.avant) await tel.avant(table); tel.envois.push(table); tel.corps.push([table, JSON.parse(o.body)]); if (table === 'sorties' && tel.recues) { const id = JSON.parse(o.body).id; if (tel.recues.length >= tel.limite) return rep(400, { code: 'P0001', message: 'limite atteinte : sorties' }); if (!tel.recues.includes(id)) tel.recues.push(id); } return rep(tel.refus === table ? 403 : 201, {}); }
    return rep(200, table === 'taches' ? [{ id: 'te', cle: 'trace-bg/enregistrement', titre: 'Enregistrer', genre: 'mesure', groupe: 'Toute la sortie', statut: 'a_faire', ordre: 1, cree_le: '1' }] : []);
  };
  vm.createContext(c);
  for (const f of ['accord.js', 'carnet.js', 'carnet-ecran.js', 'traces.js', 'traces-ecran.js']) { let code = fs.readFileSync(path.join(www, f), 'utf8'); if (faute && faute[0] === f) { assert.strictEqual(code.split(faute[1]).length, 2); code = code.replace(faute[1], () => faute[2]); } vm.runInContext(code, c); }
  const DB = { all: async () => tel.trips, get: async id => { if (tel.illisible === id) throw new Error('lecture du Journal'); return tel.trips.find(t => t.id === id); }, distantes: async () => (tel.autres || []).slice(), oublier: async id => { tel.autres = tel.autres.filter(x => x.id !== id); }, garderDistante: async () => {} };
  c.CarnetEcran.start({ config: { url: 'https://x.test', cle: 'k' }, bord: true, bg: () => ({}), tab() {}, visible: () => false, sortie: DB.get });
  c.TracesEcran.start({ service: c.CarnetEcran.service(), pret: c.CarnetEcran.pret(), DB, bord: true, bateau: () => 'b31' });
  c.$ = $; c.sync = async () => { await c.CarnetEcran.synchro(); await c.TracesEcran.synchro(true); await pause(); };
  c.finir = t => { tel.trips.push(t); c.CarnetEcran.ajouterSortie(t); };
  c.suivre = () => c.CarnetEcran.service().suivreMer({ rec: 1, bord: true, bateau: 'b31', etat: 'run', debut: 1000, duree_s: 60, milles: 0.5, mesures: { stw: 5 } });
  c.noter = () => { const f = c.CarnetEcran.etat().file; f.push(c.Carnet.nouvelleAction({ tacheId: 'n', genre: 'note', bord: true, note: 'note' })); };
  c.repondre = async v => { c.Accord.choisir(v); await c.sync(); };
  c.carte = () => c.Accord.carte({ attente: new Set(tel.trips.filter(c.TracesEcran.aEnvoyer).map(t => t.id).concat(c.CarnetEcran.sortiesEnFile())).size, envoyees: tel.trips.filter(t => c.TracesEcran.envoyee(t.id)).length, total: tel.trips.length, valide: c.CarnetEcran.service().membre }).replace(/\u00a0/g, ' ');
  return c;
}
const telephone = o => Object.assign({ ls: {}, trips: [], reseau: true, membre: true, envois: [], corps: [] }, o);
const sortie = n => ({ id: n * 1e6, name: 'Essai ' + n, start: n * 1e6, end: n * 1e6 + 60000, stats: { distanceNM: 1, durationS: 60 }, insKeys: ['stw'], ins: [[n * 1e6, 5], [n * 1e6 + 1000, 5.1]], pts: [[n * 1e6, 48, -3, 5], [n * 1e6 + 60000, 48.01, -3, 5]] });
const seuls = t => t.envois.filter(x => SEULS.includes(x)), combien = (t, x) => t.envois.filter(e => e === x).length;

(async () => {
  // retrait appris par le Carnet : les traces des autres partent aussitôt, sans attendre la vérification des traces (10 minutes) ; sans réseau, elles restent
  const retrait = async faute => { const t = telephone({ autres: [], trips: [sortie(1)] }), c = ouvrir(t, faute); await pause(); await c.sync(); t.autres = [{ id: 'd:x', sid: 'x', appareil: 'v', start: 5e6, bateau: 'b31', stats: {}, pts: [] }];
    t.membre = false; t.reseau = false; await c.CarnetEcran.synchro(); await pause(); const garde = t.autres.length; t.reseau = true; await c.CarnetEcran.synchro(); await pause(); return garde === 1 && t.autres.length === 0 && t.trips.length === 1; };
  assert.strictEqual(await retrait(), true); assert.strictEqual(await retrait(['carnet-ecran.js', 'if (root.TracesEcran) root.TracesEcran.synchro(true); return;', 'return;']), false); dit('retrait appris par le Carnet : les traces des autres partent aussitôt (contre-épreuve vue)');
  // jamais répondu
  let t = telephone(), a = ouvrir(t); await pause();
  a.finir(sortie(1)); a.noter(); await a.suivre(); await a.sync();
  assert.deepStrictEqual(seuls(t), []); assert.deepStrictEqual(t.envois, ['actions']); dit('jamais répondu : ni relevé, ni suivi, ni trace ; la note, envoyée par un geste, part');
  assert.strictEqual(a.CarnetEcran.etatSortie(1e6), 'accord'); assert(/attendent ta réponse à la question du Journal/.test(a.$('c-band').textContent)); assert(!/"ins":\[/.test(t.ls['carnet-file'])); dit('la sortie attend dans la file sans ses relevés, que le Journal garde ; le carnet dit ce qu’il attend');
  let h = a.carte(); for (const m of ['relevés du B&amp;G', 'suivi en direct', 'traces, avec les positions', 'Ton nom et celui de la sortie', 'y compris les anciennes : une sortie à ce jour', 'Claude', 'pas reprendre ce qui est parti', 'Garder ici', 'data-donnees']) assert(h.includes(m), m + ' absent : ' + h);
  assert(!/pas encore envoyées|Tes prochaines/.test(h)); dit('la question dit ce qui part, les anciennes et leur nombre, le nom, qui lit, et ce qu’on ne reprend pas');
  // chaque table, directement : le verrou tient même si un écran se trompe
  const S = a.CarnetEcran.service();
  for (const x of SEULS) await assert.rejects(() => S.appel('/rest/v1/' + x + '?on_conflict=id', { method: 'POST', body: '{}' }), e => e.accord === true);
  await assert.rejects(() => S.envoyer(a.Carnet.nouvelleSortie({ trip: sortie(9), bord: true }), async () => null), e => e.accord && !e.definitif); assert.deepStrictEqual(seuls(t), []);
  assert.strictEqual(new a.Carnet.Service({ url: 'https://x.test', cle: 'k' }, { store: { get() {}, set() {} } }).accord(), false); dit('verrou : un envoi direct vers les trois tables est refusé, et l’accord manque par défaut');
  // non, puis oui
  await a.repondre('non'); a.finir(sortie(2)); await a.suivre(); await a.sync(); assert.deepStrictEqual(seuls(t), []); assert.strictEqual(a.CarnetEcran.etatSortie(2e6), 'refus'); dit('après un non : rien ne part, la sortie suivante attend aussi');
  h = a.carte(); assert(/Tes sorties restent sur ce téléphone/.test(h) && /2 sorties à ce jour/.test(h) && !/Garder ici/.test(h));
  a = ouvrir(t); await a.sync(); assert.deepStrictEqual(seuls(t), []); assert.strictEqual(a.Accord.choix(), 'non'); dit('appli rouverte : le non tient');
  await a.repondre('oui'); assert.strictEqual(combien(t, 'sorties'), 2); assert.strictEqual(combien(t, 'traces'), 2);
  for (const [x, c] of t.corps) if (x === 'sorties') assert.deepStrictEqual(c.ins.length, 2); assert.strictEqual(a.CarnetEcran.etatSortie(1e6), 'envoyee'); dit('non puis oui : les deux sorties gardées partent, relevés complets et traces ; rien n’est perdu');
  await a.suivre(); assert.strictEqual(combien(t, 'en_mer'), 1); await a.sync(); assert.strictEqual(seuls(t).length, 5); dit('après un oui : le suivi part ; rien ne part deux fois');
  assert(/Arrêter l’envoi/.test(a.carte()) && /2 traces envoyées sur 2\./.test(a.carte()));
  // arrêt
  await a.repondre('non'); a.finir(sortie(3)); await a.suivre(); await a.sync(); assert.strictEqual(seuls(t).length, 5); h = a.carte(); assert(/Tes prochaines sorties restent/.test(h) && /pas encore envoyées partent aussi, y compris les anciennes : une sortie à ce jour/.test(h)); dit('arrêt : relevés, suivi et trace s’arrêtent ensemble');
  t.trips = []; a.CarnetEcran.sortieSupprimee(3e6); assert(/Tes prochaines sorties restent/.test(a.carte()) && /Ce qui est déjà parti reste/.test(a.carte()) && /aucune pour l’instant/.test(a.carte())); dit('sorties supprimées du téléphone : la carte sait encore que quelque chose est parti');
  await a.repondre('oui'); assert.strictEqual(seuls(t).length, 5); dit('sortie supprimée pendant l’attente : elle ne part plus, même après un oui');
  // arrêt au milieu d'un envoi : ce qui n'est pas parti reste
  t = telephone(); a = ouvrir(t); await pause(); a.finir(sortie(1)); a.finir(sortie(2)); t.avant = async x => { if (x === 'sorties') a.Accord.choisir('non'); }; await a.repondre('oui'); t.avant = null; await a.sync();
  assert.strictEqual(combien(t, 'sorties'), 1); assert.strictEqual(combien(t, 'traces'), 0); assert.strictEqual(a.CarnetEcran.etatSortie(2e6), 'refus'); await a.repondre('oui'); assert.strictEqual(combien(t, 'sorties'), 2); dit('arrêt pendant un envoi : la suite reste, et repart après un nouveau oui');
  // sans réseau
  t = telephone({ reseau: false }); a = ouvrir(t); await pause(); a.finir(sortie(1)); await a.repondre('oui'); assert.deepStrictEqual(t.envois, []); assert.strictEqual(a.CarnetEcran.etatSortie(1e6), 'attente');
  a = ouvrir(t); t.reseau = true; await a.sync(); assert.strictEqual(combien(t, 'sorties'), 1); assert.strictEqual(combien(t, 'traces'), 1); dit('oui sans réseau : tout part au retour du réseau, même après une fermeture');
  // venu de la V0.17 ou de la V0.18 d'essai : ancien oui pour les traces, une sortie avec ses relevés déjà en file, une note derrière
  const C = require('../www/carnet.js'), vieille = sortie(4), op = JSON.parse(JSON.stringify(C.nouvelleSortie({ trip: vieille, bord: true, nom: 'Essai', tacheId: 'te' })));
  t = telephone({ trips: [vieille, sortie(5)], ls: { 'traces-envoi': 'oui', 'carnet-session': JSON.stringify({ access: 'A', refresh: 'R', exp: Date.now() / 1000 + 3600, uid: 'u' }), 'carnet-file': JSON.stringify([op, C.nouvelleAction({ tacheId: 'n', genre: 'note', bord: true, note: 'derrière' })]) } });
  a = ouvrir(t); await pause(); await a.suivre(); await a.sync(); assert.deepStrictEqual(t.envois, ['actions']); assert.strictEqual(a.Accord.choix(), null); h = a.carte(); assert(/Envoyer tes sorties au service du bateau \?/.test(h) && /pas encore envoyées partent aussi, y compris les anciennes : 2 sorties à ce jour/.test(h)); dit('file et « oui » d’une version plus ancienne : la question est reposée, la sortie attend, la note derrière part');
  await a.repondre('oui'); const envoyee = t.corps.find(x => x[0] === 'sorties')[1]; assert.strictEqual(envoyee.id, op.sortie.id); assert.deepStrictEqual(envoyee.ins, op.sortie.ins); assert.strictEqual(combien(t, 'traces'), 2); dit('puis elle part telle quelle, sous le même numéro');
  // téléphone pas encore validé
  t = telephone({ membre: false }); a = ouvrir(t); await pause(); a.finir(sortie(1)); a.noter(); await a.repondre('oui'); await a.suivre(); assert.deepStrictEqual(t.envois, []); assert(/pas encore validé/.test(a.carte())); t.membre = true; await a.sync(); await a.suivre(); assert.deepStrictEqual([...new Set(t.envois)].sort(), ['actions', 'en_mer', 'sorties', 'traces']); dit('téléphone pas encore validé : tout attend, et part à la validation');
  // refus définitif du service : la sortie n'est pas annoncée envoyée
  t = telephone({ refus: 'sorties' }); a = ouvrir(t); await pause(); a.finir(sortie(1)); await a.repondre('oui'); assert.notStrictEqual(a.CarnetEcran.etatSortie(1e6), 'envoyee'); dit('sortie refusée par le service : pas annoncée comme envoyée');
  assert.strictEqual(a.CarnetEcran.etatSortie(1e6), 'sautee'); assert.deepStrictEqual(Array.from(a.CarnetEcran.sortiesEnFile()), [1e6]);
  // le service n'accepte que 10 sorties par téléphone et par 24 heures : les suivantes restent dans la file, sans bloquer les notes, et repartent à l'ouverture d'après
  t = telephone({ recues: [], limite: 10 }); a = ouvrir(t); await pause(); for (let n = 1; n <= 12; n++) a.finir(sortie(n)); a.noter(); await a.repondre('oui');
  assert.strictEqual(t.recues.length, 10); assert.deepStrictEqual(Array.from(a.CarnetEcran.sortiesEnFile()), [11e6, 12e6]); assert.strictEqual(t.corps.filter(x => x[0] === 'actions' && x[1].note === 'note').length, 1); assert.strictEqual(a.CarnetEcran.etat().hors, false);
  assert(/^2 sorties ne sont pas encore parties : elles restent sur le téléphone/.test(a.$('c-band').textContent), a.$('c-band').textContent); assert.strictEqual(a.CarnetEcran.etatSortie(12e6), 'sautee'); assert.strictEqual(a.CarnetEcran.etatSortie(10e6), 'envoyee'); dit('12 sorties, 10 acceptées : les 2 autres restent dans la file, la note derrière part, l’écran le dit');
  const essais = combien(t, 'sorties'); await a.sync(); await a.sync(); assert.strictEqual(combien(t, 'sorties'), essais); dit('pas de nouvel essai tant que l’appli reste ouverte');
  a = ouvrir(t); await a.sync(); assert.strictEqual(t.recues.length, 10); assert.strictEqual(a.CarnetEcran.sortiesEnFile().length, 2); dit('rouverte trop tôt : encore refusées, toujours gardées');
  t.limite = 99; a = ouvrir(t); await a.sync(); assert.strictEqual(t.recues.length, 12); assert.strictEqual(a.CarnetEcran.sortiesEnFile().length, 0); assert.strictEqual(a.CarnetEcran.etatSortie(12e6), 'envoyee');
  for (const n of [11, 12]) assert.strictEqual(t.corps.filter(x => x[0] === 'sorties' && x[1].nom === 'Essai ' + n).pop()[1].ins.length, 2); dit('le lendemain : les 2 dernières partent, relevés complets');
  // une sortie illisible dans le Journal : elle seule attend, et repart dès qu'elle se relit
  t = telephone({ illisible: 1e6 }); a = ouvrir(t); await pause(); a.finir(sortie(1)); a.finir(sortie(2)); a.noter(); await a.repondre('oui');
  assert.strictEqual(combien(t, 'sorties'), 1); assert.strictEqual(a.CarnetEcran.etat().hors, false); assert.strictEqual(t.corps.filter(x => x[0] === 'actions' && x[1].note === 'note').length, 1); assert.deepStrictEqual(Array.from(a.CarnetEcran.sortiesEnFile()), [1e6]); assert(!/Pas de réseau/.test(a.$('c-band').textContent));
  t.illisible = null; await a.sync(); assert.strictEqual(combien(t, 'sorties'), 2); assert.strictEqual(a.CarnetEcran.sortiesEnFile().length, 0); dit('sortie illisible dans le Journal : sautée seule, puis envoyée quand elle se relit');
  // stockage plein : un « non » tient quand même, et n'est jamais remplacé par l'ancien « oui »
  t = telephone(); a = ouvrir(t); await pause(); a.Accord.choisir('oui'); t.plein = true; a.Accord.choisir('non'); assert.strictEqual(a.Accord.donne(), false); assert.strictEqual(ouvrir(t).Accord.donne(), false); dit('téléphone plein : un arrêt reste un arrêt');
  for (const v of ['oui', '{"choix":"oui"}', '{"version":1,"choix":"oui"}', '{"version":2,"choix":"peut-être"}', '{']) { t = telephone({ ls: { 'accord-envoi': v } }); assert.strictEqual(ouvrir(t).Accord.donne(), false, v); } dit('réponse illisible ou d’une autre version : pas d’accord');
  console.log('tous les tests passent');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

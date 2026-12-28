// Tests du carnet de bord : node tests/carnet.test.js (service en ligne simulé, aucun appel réseau)
const C = require('../www/carnet.js');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) fail++; };

// mesures jointes : jamais de position
const m = C.mesuresBG({ tws: 14.26, twa: -42.04, xdr_heel: 12.35, lat: 48, lon: -3, stw: NaN });
ok(m.tws === 14.3 && m.twa === -42 && m.xdr_heel === 12.4 && !('lat' in m) && !('lon' in m) && !('stw' in m), 'mesures du B&G arrondies, sans position ni valeur illisible');
ok(C.mesuresBG({}) === null && C.mesuresBG(null) === null, 'sans B&G : pas de mesures');
ok(C.auteur(true, 'Anne') === 'Anne (Bord)' && C.auteur(false, 'Anne') === "Anne (O'Tacquet)" && C.auteur(true) === 'Équipier (Bord)', 'auteur : le nom du profil et l’appli');

// actions et ajouts
const a = C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: true, nom: 'Anne', note: 'x'.repeat(2500), v: { tws: 10 }, photos: ['p1'], now: 0 });
ok(a.id === a.action.id && a.action.id_client === a.id && a.action.appli === 'bord' && a.action.auteur === 'Anne (Bord)', 'action : identifiant créé sur le téléphone, auteur Bord');
ok(a.action.note.length === 2000 && a.photos[0] === 'p1' && a.action.mesures.tws === 10 && a.action.fait_le === '1970-01-01T00:00:00.000Z', 'action : note bornée, photos et mesures, heure à bord');
const aj = C.nouvelAjout({ titre: '  Le pilote décroche  ', genre: 'zz', detail: 'mer de l’arrière', bord: false, bateau: 'swan' });
ok(aj.tache.bateau === 'swan', 'ajout : bateau du profil');
ok(aj.tache.statut === 'propose' && aj.tache.origine === 'otacquet' && aj.tache.titre === 'Le pilote décroche' && aj.tache.genre === 'idee' && aj.action.tache_id === aj.tache.id && aj.action.genre === 'note', 'ajout : tâche proposée et note liée');
ok(C.lireFile('pas du json').length === 0 && C.lireFile(JSON.stringify([a, { id: 'z' }])).length === 1, 'file d’attente illisible ou incomplète écartée');

// sortie : relevés du B&G sans position, tâche cochée avec le lien vers la sortie
const trip = { name: 'Sortie du 7 nov.', start: 0, end: 3 * 3600e3, stats: { distanceNM: 12.345, durationS: 3 * 3600 + 5 * 60 },
  insKeys: ['stw', 'lat', 'tws', 'lon'], ins: [[1000, 5.1, 48.0, 14.2, -3.0], [6000, 5.3, 48.0, 14.8, -3.0]] };   // positions de convention (48° N 3° O)
const so = C.nouvelleSortie({ trip: Object.assign({ voilure: { ris: 1, genois: 'roule' } }, trip), bord: true, nom: 'Anne', bateau: 'swan', tacheId: 'tt' });
ok(so.sortie.bateau === 'swan' && so.sortie.ris === 1 && so.sortie.genois === 'roule', 'sortie : bateau du profil et voilure notée');
ok(so.sortie.ins_keys.join() === 'stw,tws' && so.sortie.ins[0].join() === '1000,5.1,14.2' && !JSON.stringify(so.sortie.ins).includes('48') && !JSON.stringify(so.sortie.ins_keys).includes('lat'), 'sortie : position retirée des relevés');
ok(so.action.tache_id === 'tt' && so.action.sortie_id === so.sortie.id && /2 relevés du B&G, 12,35 M en 3 h 05/.test(so.action.note) && so.sortie.auteur === 'Anne (Bord)', 'sortie : tâche cochée, résumé et lien vers la sortie');
const so2 = C.nouvelleSortie({ trip, bord: false });
ok(so2.sortie.bateau === 'b31' && so2.sortie.ris === null && so2.sortie.genois === null, 'sortie : voilure facultative');
const so3 = C.nouvelleSortie({ trip: Object.assign({ bg: { lues: 41250, rejetees: 3 } }, trip), bord: true });
ok(so3.sortie.phrases_lues === 41250 && so3.sortie.phrases_rejetees === 3 && so.sortie.phrases_lues === null, 'sortie : phrases du B&G lues et rejetées jointes');
ok(so2.action === null && so2.sortie.appli === 'otacquet' && C.lireFile(JSON.stringify([so2])).length === 1, 'sortie sans tâche connue : gardée dans la file quand même');

// difficulté et intérêt en clair
ok(C.effort({ difficulte: 3, duree: '10 minutes', interet: 3 }) === 'Difficile · 10 minutes · Intérêt fort' && C.effort({}) === '', 'difficulté, durée et intérêt en clair');

// état et groupes
const d = { taches: [
  { id: 't1', titre: 'Photo bordé', groupe: 'Au près', statut: 'a_faire', ordre: 30, cree_le: '1' },
  { id: 't2', titre: 'Photo choqué', groupe: 'Au près', statut: 'a_refaire', ordre: 40, cree_le: '1' },
  { id: 't3', titre: 'Étalonnage', groupe: 'À quai, avant de partir', statut: 'valide', ordre: 10, cree_le: '1' },
  { id: 't4', titre: 'Idée', groupe: 'Mouillage', statut: 'propose', ordre: 100, cree_le: '2' }],
  actions: [{ id: 'a2', tache_id: 't2', genre: 'fait', auteur: 'Papa (Bord)', fait_le: '2026-11-07T15:42:00Z' }, { id: 'a3', tache_id: 't3', genre: 'fait', auteur: 'Papa (Bord)', fait_le: '2026-11-07T10:00:00Z' }],
  verifications: [{ id: 'v1', action_id: 'a2', verdict: 'a_refaire', message: 'tête coupée', cree_le: '2026-11-07T15:51:00Z' }, { id: 'v2', action_id: 'a3', verdict: 'valide', message: 'bon', cree_le: '2' }] };
const e2 = C.etat(d.taches[1], d, []);
ok(e2.statut === 'a_refaire' && e2.verif.message === 'tête coupée' && !e2.fini && /Claude : à refaire/.test(e2.texte), 'à refaire : consigne de Claude, reste à faire');
ok(C.etat(d.taches[2], d, []).fini && /vérifié par Claude/.test(C.etat(d.taches[2], d, []).texte), 'vérifiée : finie');
ok(C.resteAFaire(d, []) === 2, 'deux tâches restent à faire');
const f = [C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: false })];
const e1 = C.etat(d.taches[0], d, f);
ok(e1.attente && e1.fini && e1.statut === 'envoye' && /Gardé sur le téléphone/.test(e1.texte), 'faite hors réseau : gardée sur le téléphone, comptée comme faite');
ok(C.resteAFaire(d, f) === 1, 'une seule reste à faire après l’action hors réseau');
ok(!C.etat(d.taches[1], d, [C.nouvelleAction({ tacheId: 't2', genre: 'pas_possible', bord: true })]).fini, 'pas possible : reste à faire');
const g = C.grouper(d, [], 'Tout');
ok(g.map(x => x.nom).join('|') === 'À quai, avant de partir|Au près|Mouillage', 'groupes dans l’ordre du bord, groupe inconnu à la fin');
ok(C.grouper(d, f, 'Au près')[0].items.map(x => x.t.id).join() === 't2,t1', 'filtre, tâches finies en bas');
ok(C.filtres(d).join('|') === 'Tout|À quai, avant de partir|Au près|Mouillage', 'filtres d’après les tâches');
// tâches en réserve : retirées du carnet de Papa, à part en dernier dans O'Tacquet, jamais comptées à faire
const dr = { taches: d.taches.concat([{ id: 't5', titre: 'Photo sous la bordure', groupe: 'Grand largue', statut: 'reserve', ordre: 5, cree_le: '1' }]), actions: d.actions, verifications: d.verifications };
const gr = C.grouper(dr, [], 'Tout');
ok(gr.map(x => x.nom).join('|') === 'À quai, avant de partir|Au près|Mouillage|En réserve' && gr[3].reserve && C.resteAFaire(dr, []) === 2, 'réserve : groupe à part en dernier, pas comptée à faire');
ok(C.filtres(dr).join('|') === 'Tout|À quai, avant de partir|Au près|Mouillage|En réserve' && C.grouper(dr, [], 'En réserve').length === 1, 'réserve : son propre filtre, son groupe d’origine caché');

// service simulé : connexion anonyme, relance du jeton, envoi, doublon
(async () => {
  const appels = [], mem = {};
  const store = { get: k => mem[k], set: (k, v) => { mem[k] = v; } };
  const rep = (status, corps) => ({ ok: status < 300, status, json: async () => corps, text: async () => JSON.stringify(corps), blob: async () => corps });
  let reponses = [];
  const fetch = async (url, o) => { appels.push([url.replace('https://x.supabase.co', ''), o && o.method || 'GET', o && o.headers]); return reponses.shift() || rep(201, {}); };
  const S = new C.Service({ url: 'https://x.supabase.co/', cle: 'cle' }, { fetch, store, accord: () => true });
  reponses = [rep(200, { access_token: 'A', refresh_token: 'R', expires_in: 3600, user: { id: 'u1' } }), rep(200, []), rep(200, []), rep(200, [])];
  const lu = await S.lire();
  ok(appels[0][0] === '/auth/v1/signup' && appels[1][2].Authorization === 'Bearer A' && S.session.uid === 'u1' && JSON.parse(mem['carnet-session']).refresh === 'R', 'première fois : connexion anonyme, session gardée');
  ok(Array.isArray(lu.taches) && appels.length === 4, 'lecture des trois tables');
  ok(!appels[3][0].includes('pour_jeremie'), 'Bord : l’analyse de Claude n’est pas lue');
  appels.length = 0; reponses = [rep(200, []), rep(200, []), rep(200, [])]; await S.lire(true);
  ok(appels[2][0].includes('pour_jeremie,prochaines'), 'O’Tacquet : analyse et prochaines étapes lues');
  S.session.exp = 0; appels.length = 0;
  reponses = [rep(200, { access_token: 'B', refresh_token: 'R2', expires_in: 3600, user: { id: 'u1' } }), rep(201, {}), rep(201, {})];
  const op = C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: true, photos: ['p9'] });
  await S.envoyer(op, async () => 'blob');
  ok(appels[0][0].startsWith('/auth/v1/token') && appels[1][0] === '/storage/v1/object/photos/u1/' + op.id + '-p9.jpg' && appels[2][0] === '/rest/v1/actions', 'jeton expiré : relancé ; photo dans le dossier du téléphone, puis l’action');
  appels.length = 0; reponses = [rep(201, {}), rep(201, {})];
  await S.envoyer(so, async () => null);
  ok(appels[0][0] === '/rest/v1/sorties?on_conflict=id' && /ignore-duplicates/.test(appels[0][2].Prefer) && appels[1][0] === '/rest/v1/actions', 'sortie : relevés envoyés avant la tâche cochée, sans doublon');
  appels.length = 0; reponses = [rep(201, {})];
  await S.envoyer(so2, async () => null);
  ok(appels.length === 1 && appels[0][0] === '/rest/v1/sorties?on_conflict=id', 'sortie sans tâche : seuls les relevés partent');
  reponses = [rep(409, {})];
  let err = null; try { await S.envoyer(C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: true }), async () => null); } catch (e) { err = e; }
  ok(!err, 'doublon d’un envoi interrompu : compté comme envoyé');
  reponses = [rep(403, {})];
  try { await S.envoyer(C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: true }), async () => null); } catch (e) { err = e; }
  ok(err && err.definitif, 'refus du service : erreur définitive (retirée de la file)');
  reponses = [rep(503, {})]; err = null;
  try { await S.envoyer(C.nouvelleAction({ tacheId: 't1', genre: 'fait', bord: true }), async () => null); } catch (e) { err = e; }
  ok(err && !err.definitif, 'service indisponible : on réessaiera');
  // validation de l'identité
  reponses = [rep(200, true)]; ok(await S.estMembre() === true, 'identité validée');
  reponses = [rep(200, false)]; ok(await S.estMembre() === false, 'identité en attente');
  reponses = [rep(404, {})]; ok(await S.estMembre() === true, 'service plus ancien : pas d\'attente');
  // suivi en direct : jamais la position
  let corpsMer = null; const S3 = new C.Service({ url: 'https://x.supabase.co/', cle: 'cle' }, { store: { get: () => JSON.stringify({ access: 'A', refresh: 'R', exp: Date.now() / 1000 + 3600, uid: 'u1' }), set() {} }, accord: () => true, fetch: async (u, o) => { corpsMer = JSON.parse(o.body); return rep(201, {}); } });
  await S3.suivreMer({ rec: 7, bord: true, bateau: 'b31', etat: 'run', debut: 1000, duree_s: 60, milles: 0.5, mesures: { tws: 10.26, stw: 4.5, lat: 48, lon: -2, heading: 100 } });
  ok(corpsMer.id === 'u1-7' && corpsMer.appli === 'bord' && corpsMer.mesures.tws === 10.3 && !('lat' in corpsMer.mesures) && !('lon' in corpsMer.mesures) && !/"lat|"lon/.test(JSON.stringify(corpsMer)), 'suivi en direct : mesures seules, sans position');
  // panne du service : l'identité du téléphone est gardée
  const mem2 = { 'carnet-session': JSON.stringify({ access: 'V', refresh: 'R', exp: 1, uid: 'u1' }) }, appels2 = [];
  const S2 = new C.Service({ url: 'https://x.supabase.co/', cle: 'cle' }, { store: { get: k => mem2[k], set: (k, v) => { mem2[k] = v; } }, fetch: async u => { appels2.push(u); return rep(503, {}); } });
  let panne = null; try { await S2.jeton(); } catch (e) { panne = e; }
  ok(panne && appels2.length === 1 && JSON.parse(mem2['carnet-session']).uid === 'u1', 'service en panne : pas de nouvelle identité');
  // notes de bord (02/11/2026) : jamais dans la liste ni dans le compte ; notes du bateau avec la réponse de Claude, celles du téléphone en tête
  const dn = { taches: [{ id: 'tn', cle: 'notes-bord/b31', titre: 'Notes de bord', groupe: 'Notes de bord', statut: 'a_faire', ordre: 0, cree_le: '1' }, { id: 'tx', titre: 'Autre', groupe: 'Au près', statut: 'a_faire', ordre: 30, cree_le: '1' }],
    actions: [{ id: 'n1', tache_id: 'tn', genre: 'note', auteur: 'Papa (Bord)', note: 'Le conseil saute', fait_le: '2026-11-02T10:00:00Z' }, { id: 'n2', tache_id: 'tn', genre: 'note', auteur: 'Papa (Bord)', note: 'Et la barre', fait_le: '2026-11-02T11:00:00Z' }],
    verifications: [{ id: 'v1', action_id: 'n1', verdict: 'a_completer', message: 'Sur quel écran ?', cree_le: '2026-11-02T10:02:00Z' }] };
  const fn = [C.nouvelleAction({ tacheId: 'tn', genre: 'note', bord: true, nom: 'Papa', note: 'Sans réseau', now: Date.parse('2026-11-02T12:00:00Z') })];
  ok(C.estNotes(dn.taches[0]) && !C.estNotes(dn.taches[1]), 'tâche des notes reconnue par sa clé');
  ok(C.resteAFaire(dn, []) === 1 && !C.grouper(dn, [], 'Tout').some(g => g.items.some(i => i.t.id === 'tn')) && !C.filtres(dn).includes('Notes de bord'), 'notes hors de la liste, du compte et des filtres');
  const h = 3600e3, maintenant = 100 * 864e5;
  ok(C.notesRestantes([], maintenant) === 20 && C.notesRestantes(Array(19).fill(maintenant - h), maintenant) === 1 &&
     C.notesRestantes(Array(20).fill(maintenant - h), maintenant) === 0 && C.notesRestantes(Array(20).fill(maintenant - 25 * h), maintenant) === 20,
     'notes : 20 par 24 heures, les plus anciennes ne comptent plus');
  const ln = C.notes(dn, fn, 'tn');
  ok(ln.length === 3 && ln[0].attente && ln[0].note === 'Sans réseau' && ln[1].note === 'Et la barre' && !ln[1].verif && ln[2].verif.message === 'Sur quel écran ?', 'notes : la plus récente en tête, réponse de Claude jointe');
  console.log(fail ? fail + ' échec(s)' : 'tous les tests passent'); process.exit(fail ? 1 : 0);
})();

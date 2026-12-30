/* Téléphone retiré dans la console, ou pas encore validé (30/12/2026) : le Carnet reçu du service s'en va sur un « non » clair, et sur lui seul ; ce qui est à ce téléphone reste et part à la validation.
   Le vrai écran du Carnet, un faux service, des textes inventés. Chaque faute remise dans le code doit être vue. */
const fs = require('fs'), vm = require('vm'), path = require('path'), lire = f => fs.readFileSync(path.join(__dirname, '../www', f), 'utf8');
const CODE = Object.fromEntries(['carnet.js', 'carnet-ecran.js'].map(f => [f, lire(f)])), pause = () => new Promise(r => setTimeout(r, 10)), T = Date.UTC(2026, 6, 1, 10), iso = n => new Date(T + n * 60000).toISOString();
const TABLES = { taches: [{ id: 'tn', cle: 'notes-bord/b31', titre: 'Notes', genre: 'idee', groupe: 'Notes', statut: 'a_faire', ordre: 0, cree_le: '1' }, { id: 'ts', cle: 'trace-bg/enregistrement', titre: 'TACHE-RECUE sortie', genre: 'mesure', groupe: 'En mer', statut: 'a_faire', ordre: 1, cree_le: '1' }, { id: 'tp', cle: 'x', titre: 'TACHE-RECUE photo', genre: 'photo', groupe: 'Au près', statut: 'a_faire', ordre: 2, cree_le: '1' }],
  actions: [{ id: 'an', tache_id: 'tn', genre: 'note', auteur: 'Autre', note: 'NOTE-RECUE', photos: [], fait_le: iso(1) }], verifications: [{ id: 'v', action_id: 'an', verdict: 'valide', message: 'REPONSE-RECUE', pour_jeremie: 'ANALYSE-RECUE', prochaines: '', cree_le: iso(2) }] };
const RECU = /TACHE-RECUE|NOTE-RECUE|REPONSE-RECUE|ANALYSE-RECUE/;

// un téléphone : son stockage survit à une fermeture de l'appli
function telephone(code, bord) {
  const ls = { 'carnet-profil': JSON.stringify({ nom: 'E', bateau: 'b31' }) }, photos = new Map(), t = { ls, photos, membre: true, envois: [], effaces: 0, refus: null, tables: JSON.parse(JSON.stringify(TABLES)), traces: 0, vues: [] };
  t.sortie = { id: 7, name: 'Balade', start: T, end: T + 3600000, stats: { distanceNM: 5, durationS: 3600 }, insKeys: ['stw'], ins: [[T, 5], [T + 1000, 5]] };
  t.ouvrir = async () => {
    const el = {}, q = v => { const x = { result: v }; return x; }, c = { console, setTimeout, clearTimeout, setInterval() {}, addEventListener() {}, crypto: globalThis.crypto, Blob, alert() {}, URL: { createObjectURL: () => 'blob:' + Math.random(), revokeObjectURL: () => { t.effaces++; } } };
    const $ = id => el[id] || (el[id] = { hidden: false, textContent: '', innerHTML: '', value: '', classList: { contains: k => k === 'on' && id === 'v-' + t.vue, toggle() {} }, addEventListener(n, f) { this[n] = f; }, focus() {}, querySelectorAll: () => [] }); t.$ = $; t.vue = 'car';
    const rep = (s, x) => ({ ok: s < 300, status: s, json: async () => { if (x === 'page') throw new Error('pas du JSON'); return x; }, text: async () => '', blob: async () => new Blob(['x']) });
    Object.assign(c, { document: { addEventListener() {}, getElementById: $, visibilityState: 'visible', querySelectorAll: s => /data-ph/.test(s) ? [...($('c-tache').innerHTML.matchAll(/data-ph="([^"]+)"/g))].map(m => ({ dataset: { ph: m[1] } })) : [] }, localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); } },
      indexedDB: { open: () => { const r = {}; setTimeout(() => { r.result = { transaction: () => { const x = { objectStore: () => ({ get: k => q(photos.get(k)), put: (v, k) => { photos.set(k, v); return q(k); }, delete: k => { photos.delete(k); return q(); } }) }; setTimeout(() => x.oncomplete()); return x; } }; r.onsuccess(); }); return r; } },
      fetch: async (u, o) => {
        if (u.includes('/auth/')) return rep(200, { access_token: 'A', refresh_token: 'R', expires_in: 1e9, user: { id: 'moi' } });
        if (t.membre === 'panne') throw new Error('réseau'); if (t.membre === 500) return rep(500, {});
        if (u.includes('est_membre')) return rep(200, t.membre);
        const table = (/v1\/([a-z_]+)/.exec(u) || [])[1]; if (!o || !o.method || o.method === 'GET') return rep(200, t.tables[table] || []);
        if (t.refus) { const f = t.refus; t.refus = null; f(); return rep(403, {}); }
        t.envois.push(u.includes('/storage/') ? ['photo', o.body] : [table, JSON.parse(o.body)]); return rep(201, {}); },
      Accord: { donne: () => true, parti() {}, choix: () => 'oui', premierPassage() {} }, BateauEcran: { nom: () => 'E', bateau: () => 'b31', sorties: () => [], lues: () => true }, TracesEcran: { synchro: () => { t.traces++; } }, AnalyseSortie: { texte: x => '<p>' + x + '</p>', suite: () => '', blocs() {} } });
    c.self = c; vm.createContext(c); for (const f of ['carnet.js', 'carnet-ecran.js']) vm.runInContext(code[f], c); t.C = c.Carnet; t.E = c.CarnetEcran;
    t.E.start({ config: { url: 'https://x.test', cle: 'k' }, bord, bg: () => ({}), tab: v => { t.vue = v; }, visible: () => false, sortie: async () => t.sortie }); await pause(); await t.passe();
  };
  t.passe = async () => { await t.E.synchro(); await pause(); };
  t.note = async x => { t.E.ouvrirNote(); t.$('n-texte').value = x; t.$('n-ok').onclick(); await pause(); };
  t.ajout = async x => { t.$('c-plus').onclick(); t.$('a-titre').value = x; t.$('a-detail').value = ''; t.$('a-ok').onclick(); await pause(); };
  t.tache = async id => { t.$('c-liste').click({ target: { closest: () => ({ dataset: { tache: id } }) } }); await pause(); };
  t.ecran = () => { t.E.ouvrirNote(); const h = ['c-liste', 'c-tache', 'c-filtres', 'n-liste'].map(k => t.$(k).innerHTML).join(''); t.vue = 'car'; return h; };
  t.file = () => JSON.parse(ls['carnet-file'] || '[]'); t.recu = () => RECU.test(JSON.stringify(ls)) || RECU.test(JSON.stringify(t.E.etat().d)) || RECU.test(t.$('c-liste').innerHTML + t.$('n-liste').innerHTML);
  return t;
}
async function scenario(code) {
  const R = {};
  for (const bord of [false, true]) {
    const ou = (bord ? 'Bord' : 'O’Tacquet') + ' : ', t = telephone(code, bord); await t.ouvrir(); t.ecran(); const avait = t.recu();
    // sans réseau : une note, un ajout, une photo et un texte en cours ; tout est à ce téléphone
    t.membre = 'panne'; await t.note('Ma note'); await t.ajout('Mon ajout'); await t.tache('tp'); t.$('c-note').oninput({ target: { value: 'Texte en cours' } }); t.ls['note-brouillon'] = 'Note en cours';
    const f = t.file(); f[1].photos = ['ph']; t.ls['carnet-file'] = JSON.stringify(f); t.photos.set('ph', 'image'); await t.ouvrir(); await t.tache('tp');
    const garde = () => t.file().length === 2 && t.photos.has('ph') && /Texte en cours/.test(t.ls['carnet-brouillons']) && t.ls['note-brouillon'] === 'Note en cours' && !t.envois.length;
    const douteux = []; for (const m of ['panne', 500, null, {}, 'page', '']) { t.membre = m; await t.passe(); douteux.push(t.recu() && RECU.test(t.ls['carnet-cache']) && garde()); }
    R[ou + 'panne ou réponse douteuse, rien n’est effacé'] = avait && douteux.every(Boolean);
    t.membre = false; const tr = t.traces; await t.passe(); const ecran = t.ecran();
    R[ou + 'téléphone retiré, le carnet reçu part de l’écran, de la mémoire et du téléphone'] = !t.recu() && !RECU.test(ecran + t.ls['carnet-cache']) && t.E.etat().d.actions.length === 0 && t.traces > tr;
    R[ou + 'téléphone retiré, file, photo à envoyer et brouillons restent'] = garde();
    R[ou + 'téléphone retiré, ses ajouts et ses notes en attente se voient encore'] = /Mon ajout/.test(ecran) && /Ma note/.test(ecran) && /dès la validation/.test(ecran);
    R[ou + 'téléphone retiré, l’écran dit pourquoi'] = /En attente de validation/.test(t.$('c-band').textContent) && /attend la validation de Jérémie/.test(t.$('n-etat').textContent);
    await t.ouvrir(); R[ou + 'appli rouverte après le retrait, le carnet ne revient pas'] = !t.recu() && garde() && /Mon ajout/.test(t.$('c-liste').innerHTML);
    // une sortie enregistrée pendant ce temps, puis le téléphone validé de nouveau : tout part, et la sortie coche sa tâche (sans quoi Claude ne l'analyserait pas)
    t.E.ajouterSortie(t.sortie); await pause(); const attend = t.file().length === 3 && !t.envois.length; t.membre = true; await t.passe();
    const parti = n => t.envois.filter(e => e[0] === n).map(e => e[1]), so = parti('sorties')[0], a = parti('actions').find(x => x.sortie_id);
    R[ou + 'validé de nouveau, tout ce qui attendait part une fois'] = attend && !t.file().length && parti('taches').map(x => x.titre).join() === 'Mon ajout' && parti('actions').filter(x => x.note === 'Ma note').length === 1 && parti('photo').join() === 'image' && parti('sorties').length === 1 && t.recu();
    R[ou + 'la sortie enregistrée entre-temps coche sa tâche'] = !!so && !!a && a.sortie_id === so.id && a.tache_id === 'ts' && a.genre === 'fait' && a.fait_le === so.fin && a.auteur === so.auteur && /« Balade » envoyée : 2 relevés du B&G, 5 M en 1 h 00/.test(a.note);
    // téléphone neuf, jamais validé
    const n = telephone(code, bord); n.membre = false; await n.ouvrir(); await n.ajout('Premier ajout'); n.E.ajouterSortie(n.sortie); await pause(); await n.passe(); await n.ouvrir(); await n.passe(); const seul = n.file().length === 2 && !n.envois.length && /Premier ajout/.test(n.$('c-liste').innerHTML);
    n.membre = true; await n.passe(); R[ou + 'téléphone neuf pas validé, rien ne part ni ne se perd, tout part à la validation'] = seul && !n.file().length && n.envois.map(e => e[0]).sort().join() === 'actions,actions,sorties,taches' && n.envois.some(e => e[1].sortie_id && e[1].tache_id === 'ts');
    // le retrait tombe au milieu d'un envoi : le refus ne jette rien
    const m = telephone(code, bord); await m.ouvrir(); await m.tache('tp'); m.membre = 'panne'; m.$('c-pas').onclick(); await pause(); m.membre = true; m.refus = () => { m.membre = false; }; await m.passe();
    R[ou + 'retiré pendant l’envoi, rien n’est jeté'] = m.file().length === 1 && !m.recu() && !/refusé/.test(m.$('c-band').textContent);
    // photo reçue, affichée puis retrait
    const p = telephone(code, bord); p.tables.actions.push({ id: 'ap', tache_id: 'tp', genre: 'fait', auteur: 'Autre', photos: ['autre/1.jpg'], fait_le: iso(3) }); await p.ouvrir(); await p.tache('tp'); await pause(); p.membre = false; await p.passe();
    R[ou + 'les photos reçues à l’écran partent aussi'] = p.effaces === 1 && p.vue === 'car';
  }
  return R;
}
const E = 'carnet-ecran.js', N = 'carnet.js', FAUTES = {
  'panne ou réponse douteuse, rien n’est effacé': [E, 'if (m === false) oublier();', 'oublier();'],
  'téléphone retiré, le carnet reçu part de l’écran, de la mémoire et du téléphone': [E, 'if (m === false) oublier();', ''],
  'téléphone retiré, file, photo à envoyer et brouillons restent': [E, "LS.set('carnet-cache', 'null'); ajoutsEnFile();", "LS.set('carnet-cache', 'null'); file = []; garderFile();"],
  'téléphone retiré, ses ajouts et ses notes en attente se voient encore': [N, "op.action.genre === 'note' && !op.tache", 'false'],
  'téléphone retiré, l’écran dit pourquoi': [E, "attente ? 'Ce téléphone attend la validation de Jérémie. La note reste ici en attendant.' : ", ''],
  'appli rouverte après le retrait, le carnet ne revient pas': [E, "LS.set('carnet-cache', 'null'); ", ''],
  'validé de nouveau, tout ce qui attendait part une fois': [E, 'C.cocher(C.completer(op, trip),', 'C.cocher(null,'],
  'la sortie enregistrée entre-temps coche sa tâche': [E, 'if (!d.le && file.some(', 'if (0 && file.some('],
  'téléphone neuf pas validé, rien ne part ni ne se perd, tout part à la validation': [E, 'if (!attente) return true;', 'return true;'],
  'retiré pendant l’envoi, rien n’est jeté': [E, 'if (!await valide()) return;   // retiré', '// retiré'],
  'les photos reçues à l’écran partent aussi': [E, "if (k.startsWith('s:'))", 'if (0)']
};
(async () => {
  let n = 0; const bon = await scenario(CODE), limite = p => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('sans fin')), 20000))]);
  const essais = {}; for (const [q, [f, a, b]] of Object.entries(FAUTES)) if (CODE[f].split(a).length === 2) essais[q] = limite(scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) }))).catch(e => 'plantée : ' + e.message);
  for (const q of Object.keys(bon)) {
    const x = await essais[q.split(' : ')[1]], la = !!x, vue = typeof x === 'string' ? x : la && x[q] === false;
    const ok = bon[q] === true && vue === true; n += !ok; console.log((ok ? 'ok    ' : !bon[q] ? 'ÉCHEC ' : !la ? 'ÉCHEC, contre-épreuve introuvable : ' : 'ÉCHEC, contre-épreuve non vue (' + vue + ') : ') + q);
  }
  console.log(n ? n + ' échec(s)' : 'tous les tests passent'); process.exit(n ? 1 : 0);
})();

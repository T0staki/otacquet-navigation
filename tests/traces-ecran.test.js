/* Envoi des traces : rien sans accord, un accord qui dit tout ce qui part, aucun effacement au service depuis un téléphone, une sortie supprimée qui ne revient pas,
   et un téléphone retiré qui perd les traces des autres, jamais les siennes. Positions fictives. */
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www');
const ls = {}, envois = [], recues = new Map(); let table = [], trips = [], membre = async () => true;
const c = { console, Date, JSON, Math, Set, Object, Array, Error, encodeURIComponent, isFinite, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, visibilityState: 'visible' },
  localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } };
c.self = c; vm.createContext(c);
for (const f of ['traces.js', 'traces-ecran.js']) vm.runInContext(fs.readFileSync(path.join(www, f), 'utf8'), c);
const service = { session: { uid: 'u' }, estMembre: () => membre(), jeton: async () => 'j',
  lecture: async ch => { const m = /^traces\?id=eq\.([^&]+)/.exec(ch); return m ? table.filter(x => x.id === m[1]) : table; },
  appel: async (ch, o) => { envois.push(o.method); if (o.method === 'POST') { const l = JSON.parse(o.body); table.push(Object.assign(l, { id: 'n' + table.length, appareil: 'u' })); } return { ok: true, status: 201 }; } };
const DB = { all: async () => trips, distantes: async () => [...recues.values()], oublier: async id => { recues.delete(id); }, garderDistante: async t => { recues.set(t.id, t); } };
const sortie = t => ({ id: t, name: 'x', start: t, end: t + 60000, stats: {}, pts: [[t, 48, -3, 5], [t + 60000, 48.01, -3, 5]] }), pause = () => new Promise(r => setTimeout(r, 20));
(async () => {
  trips = [sortie(1000000)]; c.TracesEcran.start({ service, pret: Promise.resolve(), DB, bord: true, bateau: () => 'b31' }); await pause();
  assert.deepStrictEqual(envois, []); console.log('ok    sans réponse, rien ne part');
  let txt = c.TracesEcran.texteAccord(trips); assert(/toutes les sorties de ce téléphone partent, y compris les anciennes : une sortie à ce jour/.test(txt), txt); assert(/seul Jérémie peut l’effacer/.test(txt)); console.log('ok    première question : dit que les anciennes partent aussi, et leur nombre');
  c.TracesEcran.choisir('non'); await pause(); assert.deepStrictEqual(envois, []); console.log('ok    après un non, rien ne part');
  // non, une sortie, puis oui : celle gardée pendant le refus part aussi, et la question l'a dit avant
  trips.push(sortie(1500000), Object.assign(sortie(1600000), { pts: [] })); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual(envois, []);
  txt = c.TracesEcran.texteAccord(trips); assert(/y compris les anciennes et celles gardées ici entre-temps : 2 sorties à ce jour/.test(txt), txt);
  c.TracesEcran.choisir('oui'); await pause(); assert.strictEqual(table.length, 2); assert(c.TracesEcran.envoyee(1500000)); assert(/: aucune pour l’instant, puis chaque nouvelle/.test(c.TracesEcran.texteAccord(trips)));
  console.log('ok    non, une sortie, oui : les deux partent, et le nombre annoncé est celui envoyé'); table.pop(); trips.length = 1;
  assert.strictEqual(table.length, 1); assert(c.TracesEcran.envoyee(1000000)); assert.strictEqual(recues.size, 0); console.log('ok    après un oui, la trace part, et ne revient pas en double');
  table.push(Object.assign({}, table[0], { id: 'autre', appareil: 'v', debut: new Date(3000000).toISOString() })); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    trace d\'un autre téléphone reçue');
  c.TracesEcran.supprimee(trips.pop()); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    sortie supprimée ici : elle ne revient pas parmi les reçues');
  c.TracesEcran.choisir('non'); assert(/toutes les sorties de ce téléphone pas encore envoyées partent, .* : une sortie à ce jour/.test(c.TracesEcran.texteAccord([sortie(1000000), sortie(1700000)]))); trips = [sortie(2000000)]; await c.TracesEcran.synchro(true); await pause(); assert.strictEqual(table.length, 2); console.log('ok    envoi arrêté : la sortie suivante ne part pas');
  // téléphone retiré : réseau absent, rien ne bouge ; « non validé » clair, les traces des autres partent, les sorties du téléphone restent
  membre = async () => { throw new Error('réseau'); }; await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    sans réseau : les traces reçues restent');
  membre = async () => false; await c.TracesEcran.synchro(true); await pause(); assert.strictEqual(recues.size, 0); assert.strictEqual(trips.length, 1); console.log('ok    téléphone retiré : les traces des autres sont oubliées, ses sorties restent');
  membre = async () => true; await c.TracesEcran.synchro(); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    téléphone de nouveau validé : elles reviennent aussitôt');
  assert(!envois.includes('DELETE')); console.log('ok    aucun effacement demandé au service');
  console.log('tous les tests passent');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

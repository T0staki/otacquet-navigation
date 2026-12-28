/* Envoi des traces : rien sans accord (la question elle-même : accord.test.js), aucun effacement au service depuis un téléphone, une sortie supprimée qui ne revient pas,
   et un téléphone retiré qui perd les traces des autres, jamais les siennes. Positions fictives. */
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www');
const ls = {}, envois = [], recues = new Map(); let table = [], trips = [], membre = async () => true;
const c = { console, Date, JSON, Math, Set, Object, Array, Error, encodeURIComponent, isFinite, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, visibilityState: 'visible' },
  localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } };
c.self = c; vm.createContext(c);
for (const f of ['accord.js', 'traces.js', 'traces-ecran.js']) vm.runInContext(fs.readFileSync(path.join(www, f), 'utf8'), c);
const service = { session: { uid: 'u' }, estMembre: () => membre(), jeton: async () => 'j',
  lecture: async ch => { const m = /^traces\?id=eq\.([^&]+)/.exec(ch); return m ? table.filter(x => x.id === m[1]) : table; },
  appel: async (ch, o) => { envois.push(o.method); if (o.method === 'POST') { const l = JSON.parse(o.body); table.push(Object.assign(l, { id: 'n' + table.length, appareil: 'u' })); } return { ok: true, status: 201 }; } };
const DB = { all: async () => trips, distantes: async () => [...recues.values()], oublier: async id => { recues.delete(id); }, garderDistante: async t => { recues.set(t.id, t); }, completerDistante: async t => { if (recues.has(t.id)) recues.set(t.id, t); } };
const choisir = v => { c.Accord.choisir(v); c.TracesEcran.synchro(true); };
const sortie = t => ({ id: t, name: 'x', start: t, end: t + 60000, stats: {}, pts: [[t, 48, -3, 5], [t + 60000, 48.01, -3, 5]] }), pause = () => new Promise(r => setTimeout(r, 20));
(async () => {
  trips = [sortie(1000000)]; c.TracesEcran.start({ service, pret: Promise.resolve(), DB, bord: true, bateau: () => 'b31' }); await pause();
  assert.deepStrictEqual(envois, []); console.log('ok    sans réponse, rien ne part');
  choisir('non'); await pause(); assert.deepStrictEqual(envois, []); console.log('ok    après un non, rien ne part');
  // non, une sortie, puis oui : celle gardée pendant le refus part aussi,
  trips.push(sortie(1500000), Object.assign(sortie(1600000), { pts: [] })); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual(envois, []);
  choisir('oui'); await pause(); assert.strictEqual(table.length, 2); assert(c.TracesEcran.envoyee(1500000));
  console.log('ok    non, une sortie, oui : les deux partent'); table.pop(); trips.length = 1;
  assert.strictEqual(table.length, 1); assert(c.TracesEcran.envoyee(1000000)); assert.strictEqual(recues.size, 0); console.log('ok    après un oui, la trace part, et ne revient pas en double');
  table.push(Object.assign({}, table[0], { id: 'autre', appareil: 'v', debut: new Date(3000000).toISOString() })); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    trace d\'un autre téléphone reçue');
  c.TracesEcran.supprimee(trips.pop()); await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    sortie supprimée ici : elle ne revient pas parmi les reçues');
  choisir('non'); trips = [sortie(2000000)]; await c.TracesEcran.synchro(true); await pause(); assert.strictEqual(table.length, 2); console.log('ok    envoi arrêté : la sortie suivante ne part pas');
  // téléphone retiré : réseau absent, rien ne bouge ; « non validé » clair, les traces des autres partent, les sorties du téléphone restent
  membre = async () => { throw new Error('réseau'); }; await c.TracesEcran.synchro(true); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    sans réseau : les traces reçues restent');
  membre = async () => false; await c.TracesEcran.synchro(true); await pause(); assert.strictEqual(recues.size, 0); assert.strictEqual(trips.length, 1); console.log('ok    téléphone retiré : les traces des autres sont oubliées, ses sorties restent');
  membre = async () => true; await c.TracesEcran.synchro(); await pause(); assert.deepStrictEqual([...recues.keys()], ['d:autre']); console.log('ok    téléphone de nouveau validé : elles reviennent aussitôt');
  assert(!envois.includes('DELETE')); console.log('ok    aucun effacement demandé au service');
  console.log('tous les tests passent');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

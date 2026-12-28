/* Envoi des traces : rien sans accord, et une sortie supprimée quitte le service même si la réponse à l'envoi s'était perdue. Positions fictives. */
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www');
const ls = {}, envois = []; let table = [], perdre = false, trips = [];
const c = { console, Date, JSON, Math, Set, Object, Array, Error, encodeURIComponent, isFinite, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, visibilityState: 'visible' },
  localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } };
c.self = c; vm.createContext(c);
for (const f of ['traces.js', 'traces-ecran.js']) vm.runInContext(fs.readFileSync(path.join(www, f), 'utf8'), c);
const service = { session: { uid: 'u' }, estMembre: async () => true, jeton: async () => 'j', lecture: async () => [],
  appel: async (ch, o) => { envois.push(o.method); if (o.method === 'POST') { table.push(JSON.parse(o.body).debut); if (perdre) throw new Error('réseau'); }
    else { const d = /debut=eq\.([^&]+)/.exec(ch); table = d ? table.filter(x => x !== decodeURIComponent(d[1])) : []; } return { ok: true, status: 201 }; } };
const DB = { all: async () => trips, distantes: async () => [], oublier: async () => {}, garderDistante: async () => {} };
const sortie = t => ({ id: t, name: 'x', start: t, end: t + 60000, stats: {}, pts: [[t, 48, -3, 5], [t + 60000, 48.01, -3, 5]] }), pause = () => new Promise(r => setTimeout(r, 20));
(async () => {
  trips = [sortie(1000000)]; c.TracesEcran.start({ service, pret: Promise.resolve(), DB, bord: true, bateau: () => 'b31' }); await pause();
  assert.deepStrictEqual(envois, []); console.log('ok    sans réponse, rien ne part');
  c.TracesEcran.choisir('non'); await pause(); assert.deepStrictEqual(envois, []); console.log('ok    après un non, rien ne part');
  perdre = true; c.TracesEcran.choisir('oui'); await pause(); assert.strictEqual(table.length, 1); assert(!c.TracesEcran.envoyee(1000000));
  perdre = false; const t = trips.pop(); c.TracesEcran.supprimee(t); await pause(); assert.strictEqual(table.length, 0); console.log('ok    réponse perdue puis sortie supprimée : plus de trace au service');
  trips = [sortie(2000000)]; await c.TracesEcran.synchro(true); await pause(); assert.strictEqual(table.length, 1);
  c.TracesEcran.choisir('non'); await pause(); assert.strictEqual(table.length, 0); console.log('ok    accord retiré : traces retirées du service');
  console.log('tous les tests passent');
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

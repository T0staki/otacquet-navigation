/* Bord, avec les heures de l'iPhone à fractions de milliseconde : une sortie envoyée ne revient pas en double, une sortie supprimée ne revient pas, et des relevés lus sont montrés même si le téléphone est plein.
   C'est le défaut qui a fait retenir Bord 1.0 (13), le 28/12/2026. Positions fictives. Contre-épreuves : le code faussé doit être vu. */
const fs = require('fs'), vm = require('vm'), path = require('path'), www = path.join(__dirname, '../www'), lire = f => fs.readFileSync(path.join(www, f), 'utf8'), F = 0.252, T0 = Date.UTC(2026, 6, 1, 8) + 176;
const CODE = { 'accord.js': lire('accord.js'), 'traces.js': lire('traces.js'), 'traces-ecran.js': lire('traces-ecran.js') }, pause = () => new Promise(r => setTimeout(r, 15));
async function scenario(code) {
  const ls = {}, R = {}, recues = new Map(), table = [], c = { console, setInterval() {}, addEventListener() {}, document: { addEventListener() {}, visibilityState: 'visible' }, localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } } };
  c.self = c; vm.createContext(c); for (const f in code) vm.runInContext(code[f], c);
  const trips = [0, 1].map(j => ({ id: j + 1, name: 'x', bateau: 'b31', start: T0 + j * 86400000 + F, end: T0 + j * 86400000 + 3600000 + F, stats: {}, pts: [[T0 + j * 86400000 + F, 48, -3, 5], [T0 + j * 86400000 + 3600000 + F, 48.1, -3, 5]] }));
  const service = { session: { uid: 'moi' }, estMembre: async () => true, jeton: async () => 'j', appel: async (ch, o) => { const l = JSON.parse(o.body); table.push(Object.assign(l, { id: 'n' + table.length, appareil: 'moi' })); return { ok: true, status: 201 }; },
    lecture: async ch => ch.startsWith('sorties') ? [{ ins_keys: ['stw'], ins: [[1, 5], [2, 6]], ris: 0, genois: 'deroule' }] : table.filter(x => !/id=eq\./.test(ch) || ch.includes('id=eq.' + x.id)) };
  const DB = { all: async () => trips, distantes: async () => [...recues.values()], oublier: async id => { recues.delete(id); }, garderDistante: async t => { recues.set(t.id, t); }, completerDistante: async () => { throw new Error('QuotaExceededError'); } };
  c.TracesEcran.start({ service, pret: Promise.resolve(), DB, bord: true, bateau: () => 'b31' }); c.Accord.choisir('oui'); await c.TracesEcran.synchro(true); await pause(); await c.TracesEcran.synchro(true); await pause();
  R['deux sorties envoyées, aucune ne revient en double'] = table.length === 2 && recues.size === 0;
  c.TracesEcran.supprimee(trips.pop()); await c.TracesEcran.synchro(true); await pause(); R['sortie supprimée de ce téléphone : elle ne revient pas'] = recues.size === 0;
  const t = { sid: 'x', start: T0, appareil: 'autre' }; R['téléphone plein : les relevés lus sont montrés, sans être gardés'] = await c.TracesEcran.releves(t) === true && t.ins.length === 2;
  return R;
}
const FAUTES = { 'deux sorties envoyées, aucune ne revient en double': ['traces.js', "const ms = t => Math.trunc(typeof t === 'string' ? Date.parse(t) : t);", "const ms = t => typeof t === 'string' ? Date.parse(t) : t;"], 'sortie supprimée de ce téléphone : elle ne revient pas': ['traces-ecran.js', "liste('traces-supprimees').map(ms)", "liste('traces-supprimees')"],
  'téléphone plein : les relevés lus sont montrés, sans être gardés': ['traces-ecran.js', 'try { await o.DB.completerDistante(t); } catch (e) {}', 'await o.DB.completerDistante(t);'] };
(async () => {
  let faux = 0; const bon = await scenario(CODE);
  for (const n in FAUTES) {
    const [f, a, b] = FAUTES[n], trouve = CODE[f].split(a).length === 2, vue = trouve && !(await scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) })))[n];
    if (!bon[n] || !vue) faux++; console.log((!bon[n] ? 'ÉCHEC ' : vue ? 'ok    ' : 'ÉCHEC contre-épreuve ' + (trouve ? 'non vue' : 'introuvable') + ' : ') + n);
  }
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

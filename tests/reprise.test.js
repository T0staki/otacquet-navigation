/* « Enregistrement interrompu retrouvé… » : le message s'efface à la reprise ou à la fin, jamais un autre message. Fonctions prises telles quelles dans index.html. */
const fs = require('fs'), vm = require('vm'), page = fs.readFileSync(require('path').join(__dirname, '../www/index.html'), 'utf8');
const prendre = re => { const m = re.exec(page); if (!m) { console.log('FAUX  introuvable dans index.html : ' + re); process.exit(1); } return m[0]; };
const CODE = [prendre(/^function signaler\(.*$/m), prendre(/^function finReprise\(.*$/m), prendre(/^function setState\([^]*?\n}\n/m), prendre(/const w = \$\('lock-warn'\); w\.hidden = false; w\.textContent = 'Enregistrement interrompu.*$/m).replace(/^/, 'function demarrer() { ') + ' setState("pause"); }'].join('\n');
function essai(code) {
  const el = {}, $ = i => el[i] || (el[i] = { hidden: true, textContent: '', dataset: {} }), c = { $, document: { getElementById: $ }, rec: {}, BORD: false, tr: { stats: () => ({ distanceNM: 0.32 }) }, lv: { start: 0 }, hm: () => '10:00', J: require('../www/trace.js') };
  vm.createContext(c); vm.runInContext(code, c); const w = $('lock-warn'), r = [];
  c.demarrer(); r.push(!w.hidden && /interrompu retrouvé \(0,32 M/.test(w.textContent)); c.setState('run'); r.push(w.hidden && !w.textContent);
  c.demarrer(); c.setState('end'); r.push(w.hidden);
  c.demarrer(); c.signaler('Erreur'); c.setState('run'); r.push(!w.hidden && w.textContent === 'Erreur');
  return r;
}
let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FAUX  ') + t); if (!b) faux++; }, r = essai(CODE);
['le message s’affiche au démarrage', 'il disparaît à la reprise', 'il disparaît aussi quand on termine', 'un autre message reste'].forEach((t, i) => ok(r[i], t));
const sans = CODE.replace("if (st !== 'pause') finReprise();", ''); ok(sans !== CODE && !essai(sans)[1], 'contre-épreuve : sans l’effacement, le message resté est vu');
console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);

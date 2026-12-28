/* La carte simple (www/carte-simple.js) : des lieux publics, loin des limites, sont du bon côté ; la même carte décalée de 2 km doit être vue. Et son poids. */
const fs = require('fs'), path = require('path'), f = path.join(__dirname, '../www/carte-simple.js'), d = require(f), { points } = require('../www/fond-carte.js');
const LIEUX = { terre: { 'cap Fréhel': [48.67, -2.32], 'Saint-Cast': [48.63, -2.261], 'Saint-Jacut': [48.598, -2.19], 'Saint-Malo': [48.64, -2.0], Jersey: [49.22, -2.13], Guernesey: [49.45, -2.58], 'Bréhat': [48.843, -3.001], Chausey: [48.872, -1.828] },
  estran: { 'baie de l’Arguenon': [48.6, -2.215], 'fond de la Fresnaye': [48.632, -2.305], 'sud-est de Jersey': [49.165, -2.02] },
  mer: { 'nord du cap Fréhel': [48.8, -2.4], 'ouest des Minquiers': [49, -2.5], 'entre Jersey et Guernesey': [49.3, -2.4] } };
const dedans = (r, la, lo) => { let n = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [e, g] = r[j]; if (a > la !== e > la && lo < (g - b) * (la - a) / (e - a) + b) n = !n; } return n; };
const deplie = l => l.map(p => p.map(r => points(d, r))), T = deplie(d.cote.terre), V = deplie(d.profondeurs.decouvre), touche = (l, la, lo) => l.some(p => dedans(p[0], la, lo) && !p.slice(1).some(t => dedans(t, la, lo)));
const nature = (la, lo) => touche(T, la, lo) ? 'terre' : touche(V, la, lo) ? 'estran' : 'mer';
const ecarts = (dla, dlo) => Object.entries(LIEUX).flatMap(([n, l]) => Object.entries(l).filter(([, p]) => nature(p[0] + dla, p[1] + dlo) !== n).map(([x, p]) => `${x} : ${nature(p[0] + dla, p[1] + dlo)} au lieu de ${n}`));
let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'ÉCHEC ') + t); if (!b) faux++; };
const e = ecarts(0, 0); ok(!e.length, 'terre, estran et mer : chaque lieu connu est du bon côté' + (e.length ? ' ; ' + e.join(' ; ') : ''));
for (const [n, a, o] of [['nord', 0.018, 0], ['sud', -0.018, 0], ['est', 0, 0.027], ['ouest', 0, -0.027]]) ok(ecarts(a, o).length > 0, 'contre-épreuve : la carte décalée de 2 km vers le ' + n + ' est vue');
const ko = fs.statSync(f).size / 1024; ok(ko < 250, `poids : ${Math.round(ko)} Ko, moins de 250`);
const t = fs.readFileSync(f, 'utf8').slice(0, 2400); ok(['EMODnet', 'CC BY 4.0', 'OpenStreetMap', 'ODbL 1.0', 'PAS POUR NAVIGUER'].every(m => t.includes(m)) && [d.profondeurs, d.cote].every(x => x.source && x.licence), 'deux ensembles, chacun avec sa source et sa licence ; avertissement en tête du fichier');
console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);

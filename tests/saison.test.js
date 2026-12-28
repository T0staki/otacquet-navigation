/* Bilan de saison partagé par O'Tacquet et la console (www/trace.js, season). Chaque règle a sa contre-épreuve : la même règle, volontairement faussée, doit être vue. */
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../www/trace.js'), 'utf8');
const charger = code => { const m = { exports: {} }; new Function('module', 'self', code)(m, {}); return m.exports.season; };
const H = 3600000, T = Date.UTC(2026, 6, 14, 8), so = (tel, h0, h1, nm, x) => Object.assign({ appareil: tel, start: T + h0 * H, end: T + h1 * H, durationS: (h1 - h0) * 3600, movingS: null, distanceNM: nm }, x);
const REGLES = {
  'un essai à quai ne compte pas, 0,1 mille compte': S => { const s = S([so('a', 0, 1, 0), so('a', 2, 3, 0.09), so('a', 4, 5, 0.0951), so('a', 6, 7, 5)]); return s.trips === 2 && Math.abs(s.totalNM - 5.0951) < 1e-9; },
  'deux téléphones en même temps : une sortie, la plus longue en milles': S => { const s = S([so('a', 0, 4, 18), so('b', 0.2, 4.1, 18.4)]); return s.trips === 1 && s.totalNM === 18.4 && s.gardees[0].appareil === 'b'; },
  'un second téléphone lancé tard, tout entier dans la même sortie : une seule': S => S([so('a', 0, 6, 30), so('b', 4, 6, 9)]).trips === 1,
  'deux vraies sorties qui se suivent, avec un court recouvrement : deux': S => { const s = S([so('a', 0, 4, 18), so('b', 3.8, 7, 14)]); return s.trips === 2 && s.totalNM === 32; },
  'un même téléphone n’est jamais fusionné avec lui-même': S => S([so('a', 0, 4, 18), so('a', 1, 4, 10)]).trips === 2,
  'temps en mouvement nul : c’est un temps connu, pas une durée totale': S => { const s = S([so('a', 0, 2, 0.3, { movingS: 0 })]); return s.movingS === 0 && s.enDuree === 0; },
  'temps en mouvement, sinon durée totale, en le disant': S => { const s = S([so('a', 0, 2, 10, { movingS: 6000 }), so('a', 3, 5, 9)]); return s.movingS === 6000 + 7200 && s.enDuree === 1; },
};
const FAUTES = {
  'un essai à quai ne compte pas, 0,1 mille compte': ['const MIN_NM = 0.1', 'const MIN_NM = 0'],
  'deux téléphones en même temps : une sortie, la plus longue en milles': ['centieme(b) - centieme(a) ||', 'centieme(a) - centieme(b) ||'],
  'un second téléphone lancé tard, tout entier dans la même sortie : une seule': ['Math.min(fin(a) - a.start, fin(b) - b.start) / 2', 'Math.max(fin(a) - a.start, fin(b) - b.start) / 2'],
  'deux vraies sorties qui se suivent, avec un court recouvrement : deux': ['Math.min(fin(a) - a.start, fin(b) - b.start) / 2', '0'],
  'un même téléphone n’est jamais fusionné avec lui-même': ['a.appareil !== b.appareil && ', ''],
  'temps en mouvement nul : c’est un temps connu, pas une durée totale': ['if (su(t.movingS))', 'if (n(t.movingS) > 0)'],
  'temps en mouvement, sinon durée totale, en le disant': ['s += n(t.durationS); enDuree++;', ''],
};
let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FAUX  ') + t); if (!b) faux++; };
const bon = charger(src);
for (const [nom, regle] of Object.entries(REGLES)) {
  ok(regle(bon), nom);
  const [a, b] = FAUTES[nom]; if (src.split(a).length !== 2) { ok(false, 'contre-épreuve introuvable dans trace.js : ' + a); continue; }
  ok(!regle(charger(src.replace(a, () => b))), '      contre-épreuve : la règle faussée est vue');
}
{ const s = bon([so('a', 0, 1, '<b>'), so('a', 2, 3, '7.5'), so('a', 4, 5, null)]); ok(s.trips === 1 && s.totalNM === 7.5, 'une valeur qui n’est pas un nombre n’entre pas dans le bilan'); }
{ const s = bon([]), v = bon(null); ok(s.trips === 0 && s.longestNM === 0 && v.trips === 0, 'aucune sortie : bilan vide'); }
{ const l = [0.0996, 0.1].map(nm => bon([so('a', 0, 1, nm)]).trips); ok(l.join() === '1,1', 'seuil au centième : le téléphone (0,0996) et le service (0,10) comptent la même sortie'); }
{ // un seul arrondi : la liste et le bilan d'une même sortie disent la même chose, et 67,65 donne 67,7
  const M = require('../www/trace.js').milles, faux1 = x => (Math.round(x * 100) / 100).toFixed(1).replace('.', ','), une = bon([so('a', 0, 1, 0.247)]);
  ok(M(0.247, 1) === '0,2' && M(une.totalNM, 1) === '0,2' && M(une.longestNM, 1) === '0,2', '0,247 mille : 0,2 dans la liste, au bilan et en plus longue sortie');
  ok(faux1(0.247) === '0,3', '      contre-épreuve : le double arrondi donnait 0,3');
  const l = [23.05, 14.6, 30], s = 67.65 - 1e-14; ok(M(67.65, 1) === '67,7' && M(s, 1) === '67,7' && M(bon(l.map((nm, i) => so('a', i * 2, i * 2 + 1, nm))).totalNM, 1) === '67,7', '67,65 milles : 67,7, même quand la somme tombe juste au-dessous');
  ok(s.toFixed(1) === '67.6', '      contre-épreuve : l’arrondi d’avant donnait 67,6');
  ok(M(67.649, 1) === '67,6' && M(0, 1) === '0,0' && M(null, 1) === '–' && M(99.5, 0) === '100', 'les autres valeurs : l’arrondi ordinaire, un tiret sans valeur'); }
{ const l = [so('a', 0, 1, 3), so('a', 2, 3, 9)]; bon(l); ok(l[0].distanceNM === 3, 'la liste reçue n’est pas réordonnée'); }
console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);

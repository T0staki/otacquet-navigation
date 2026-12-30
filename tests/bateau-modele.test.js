/* Tableau « bateau contre modèle » (30/12/2026) : ce qui s'affiche, dans quel ordre, et quand il n'y a rien à montrer. Le vrai calcul est privé : ici, un faux de la même forme.
   Aucune donnée réelle. Chaque faute remise dans le code doit être vue. */
const fs = require('fs'), vm = require('vm'), path = require('path'), CODE = fs.readFileSync(path.join(__dirname, '../www/bateau-modele.js'), 'utf8'), X = '<img src=x onerror=alert(1)>';
const k = (vent, allure, minutes, stw, modele, gite, giteModele) => ({ vent, allure, minutes, tws: vent[0] + 1, twa: 90, stw, modele, ecart: modele ? stw / modele - 1 : null, gite, giteLue: gite == null ? null : gite - 3, giteModele });
const CASES = [k([14, 18], 'largue', 16.4, 6, 6.6, 9, 4), k([6, 10], 'portant', 9, 3.2, 2.5, -0.4, 1), k([6, 10], 'près', 4.4, 3, 4, 5, 5), k([6, 10], 'travers', 10, 4.5, 6, 7.1, 4.8), k([6, 10], 'bon plein', 4.6, 3, 5, null, 4.6), k([22, 99], 'travers', 6, 7, 7, 20, 18), k([0, 6], 'largue', 7, 2, null, 1, null)];
const texte = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function scenario(code) {
  const R = {}, c = { console: { warn() {} } }; c.self = c; vm.createContext(c); vm.runInContext(code, c); const B = c.BateauModele, s = o => Object.assign({ id: 's', bateau: 'b31', hors_polaire: null, ins_keys: ['stw'], ins: [[1, 5]] }, o);
  let appels = 0, rendu = { giteAuRepos: -3, ecartGlobal: -0.2, cases: CASES }; const sans = B.html(s());
  c.Polaire = { gardee: b => b === 'b31' ? { version: 'E1' } : null }; c.OT_REPERES = { b31: { zMat: 20 } };
  let recu = null; c.ComparaisonModele = { comparer(...x) { appels++; recu = x; if (rendu === 'panne') throw new Error('panne'); return rendu; } };
  const large = B.html(s()), tel = B.html(s(), true), l = texte(large), t = texte(tel);
  R['le calcul reçoit la sortie, la polaire gardée et les repères du bateau'] = recu[0].id === 's' && recu[0].ins.length === 1 && recu[1].version === 'E1' && recu[2].zMat === 20 && B.html(s({ bateau: 'inconnu' })) === '';
  R['sans le calcul privé : pas de tableau'] = sans === '' && B.disponible() === true && large !== '';
  R['forces de vent croissantes, puis allures du près au portant'] = /Vent jusqu’à 6 nœuds Largue .*Vent de 6 à 10 nœuds Bon plein .*Travers .*Portant .*Vent de 14 à 18 nœuds Largue .*Vent de plus de 22 nœuds Travers /.test(l);
  R['moins de 5 minutes : l’allure n’y est pas'] = !/Près/.test(l) && !/Près/.test(t);
  R['minutes arrondies avant le seuil, comme dans le compte rendu'] = / Bon plein 5 /.test(l);
  R['console : sept colonnes dans l’ordre de la maquette'] = l.startsWith('STW, en nœuds Gîte Allure Minutes Bateau Modèle Écart Bateau Modèle ') && l.includes('Travers 10 4,50 6,00 −25 % 7,1° 4,8°');
  R['iPhone : quatre colonnes, le modèle sous le bateau'] = t.startsWith('Allure STW bateau / modèle Écart Gîte bateau / modèle ') && t.includes('Travers 10 minutes 4,50 6,00 −25 % 7,1° 4,8°') && tel.includes('<b>4,50</b><small>6,00</small>');
  R['bateau plus rapide : signe, couleur et mots à part'] = l.includes('Portant 9 3,20 2,50 +28 % plus rapide −0,4° 1,0°') && /class="bm-barre plus" style="width:50%"/.test(large) && (large.match(/plus rapide/g) || []).length === 1;
  R['barre proportionnelle à l’écart, aucune à zéro'] = /−25 %<i class="bm-barre" style="width:45%">/.test(large) && /<td>0 %<\/td>/.test(large);
  R['valeur absente : un tiret, jamais un faux zéro'] = l.includes('Bon plein 5 3,00 5,00 −40 % – 4,6°') && l.includes('Largue 7 2,00 – – 1,0° –');
  R['aucune abréviation hors termes du Vulcan'] = !/\bnds\b|\bmin\b/.test(l + t);
  const a = appels, r = s(); B.html(r); B.html(r, true); R['un seul calcul par sortie'] = appels === a + 1;
  R['relevés reçus comme du texte : rien, sans planter'] = (n => { try { return B.html(s({ ins: '[[1,5]]' })) === '' && appels === n; } catch (e) { return false; } })(appels);
  R['hors polaire ou sans relevé : rien, et rien n’est calculé'] = (n => B.html(s({ hors_polaire: 'spi seul' })) === '' && B.html(s({ ins: [] })) === '' && B.html(s({ ins: null })) === '' && B.html(null) === '' && appels === n)(appels);
  rendu = { cases: CASES.filter(x => Math.round(x.minutes) < 5) }; const court = B.html(s()); rendu = null; const nul = B.html(s()); rendu = 'panne'; let pl = null; try { pl = B.html(s()); } catch (e) {}
  R['aucune allure de 5 minutes, ou calcul en panne : le texte seul'] = court === '' && nul === '' && pl === '';
  rendu = { cases: [k([6, 10], X, 9, 3, 4, 5, 5)] }; const m = B.html(s()) + B.html(s(), true); R['texte malveillant : protégé'] = !/<img/i.test(m) && /&lt;img/.test(m);
  return R;
}
const FAUTES = {
  'sans le calcul privé : pas de tableau': ['|| !disponible()) return', "|| !disponible()) return 'x'; if (0) return"],
  'le calcul reçoit la sortie, la polaire gardée et les repères du bateau': ['return p && root', 'return root'],
  'forces de vent croissantes, puis allures du près au portant': ['.sort((a, b) => rang(a) - rang(b))', ''],
  'moins de 5 minutes : l’allure n’y est pas': ['MINUTES = 5', 'MINUTES = 4'],
  'minutes arrondies avant le seuil, comme dans le compte rendu': ['Math.round(c.minutes) >= MINUTES', 'c.minutes >= MINUTES'],
  'console : sept colonnes dans l’ordre de la maquette': ['<td><b>${v[0]}</b></td><td class="bm-gris">${v[1]}</td>', '<td><b>${v[1]}</b></td><td class="bm-gris">${v[0]}</td>'],
  'iPhone : quatre colonnes, le modèle sous le bateau': ['${deux(v[0], v[1])}', '${deux(v[1], v[0])}'],
  'bateau plus rapide : signe, couleur et mots à part': ["n > 0 ? ' plus' : ''", "''"],
  'barre proportionnelle à l’écart, aucune à zéro': ['Math.abs(n) * 1.8', '40'],
  'valeur absente : un tiret, jamais un faux zéro': ["x == null || !isFinite(x) ? '–' : (x < 0", "false ? '–' : (x < 0"],
  'aucune abréviation hors termes du Vulcan': ["' à ' + b + ' nœuds'", "' à ' + b + ' nds'"],
  'un seul calcul par sortie': ['if (!vus.has(s.ins))', 'if (true)'],
  'relevés reçus comme du texte : rien, sans planter': ['!Array.isArray(s.ins)', '!s.ins'],
  'hors polaire ou sans relevé : rien, et rien n’est calculé': ['s.hors_polaire || ', ''],
  'aucune allure de 5 minutes, ou calcul en panne : le texte seul': ["if (!C.length) return ''", 'if (0) return'],
  'texte malveillant : protégé': ['nom = esc(maj(String(c.allure)))', 'nom = maj(String(c.allure))']
};
let n = 0; const bon = scenario(CODE);
for (const q of Object.keys(bon)) {
  const [a, b] = FAUTES[q] || [], la = !!a && CODE.split(a).length === 2; let vue = false; if (la) try { vue = scenario(CODE.replace(a, () => b))[q] === false; } catch (e) { vue = 'plantée : ' + e.message; }
  const ok = bon[q] === true && vue === true; n += !ok; console.log((ok ? 'ok    ' : !bon[q] ? 'ÉCHEC ' : !la ? 'ÉCHEC, contre-épreuve introuvable : ' : 'ÉCHEC, contre-épreuve non vue (' + vue + ') : ') + q);
}
if (Object.keys(bon).length !== Object.keys(FAUTES).length) { n++; console.log('ÉCHEC : essais et contre-épreuves ne correspondent pas'); }
process.exit(n ? 1 : 0);

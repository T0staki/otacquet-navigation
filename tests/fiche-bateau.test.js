/* Fiche du bateau (29/12/2026) : une seule façon de compter les minutes stables, celle de la polaire réelle (dépôt privé, ici un faux), le vent ramené à 10 m comme celui du modèle,
   et jamais d'écart partiel sans le dire quand une sortie n'a pas pu être lue. Aucune donnée réelle. Chaque faute remise dans le code doit être vue. */
const fs = require('fs'), vm = require('vm'), path = require('path'), lire = f => fs.readFileSync(path.join(__dirname, '../www', f), 'utf8'), pause = () => new Promise(r => setTimeout(r, 5));
const FICHIERS = ['polaire.js', 'fiche-bateau.js', 'apport-polaire.js', 'polaire-reelle-ecran.js'], CODE = Object.fromEntries(FICHIERS.map(f => [f, lire(f)]));
const TWS = [6, 8, 10, 12, 15, 20], TWA = [40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170];
const texte = h => h.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function scenario(code) {
  const R = {}, minuteries = []; let t = 1e12, visible = true, redessins = 0, panne = [], lus = []; const recus = [];
  const c = { console, setTimeout: (f, ms) => { minuteries.push([f, ms]); return minuteries.length; }, clearTimeout: n => { if (n) minuteries[n - 1] = null; }, localStorage: { getItem: () => null, setItem() {} } }; c.window = c.self = c; vm.createContext(c);
  c.Date = class extends Date { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } };
  // modèle de 5 nds partout, sauf 1 nd de plus par nœud de vent au-dessus de 10 : l'écart dit quel vent a servi
  const V = {}; for (const w of TWS) V[w] = TWA.map(() => 5 + Math.max(0, w - 10));
  Object.assign(c, { OT_FLOTTE: { version: 'E1', fiches: { groupes: [], bateaux: {} }, plans: {}, polaires: [{ bateau: 'b31', version: 'E1', TWS, TWA, V }] }, OT_REPERES: { b31: { zMat: 20 } },
    // le faux calcul : des durées inégales, pour qu'un compte « une fenêtre = 30 s » se voie ; à 10 m, un nœud de moins
    PolaireReelle: { REGLES: { pas_s: 30 }, lignes: S => [S.id, S.ins], fenetres: ([id, f]) => f.map(x => Object.assign({ sortie: id }, x)), stables: F => F.reduce((s, f) => s + f.duree, 0), vers10m: (w, z) => z === 20 ? w - 1 : NaN },
    // le faux « bateau contre modèle » : il note ce qu'il reçoit et réunit tout dans une case
    ComparaisonModele: { ALLURES: [[0, 75, 'près'], [75, 181, 'travers']], lire: (p, champ, w) => champ === 'V' && w >= 6 && w <= 20 ? p.V[6][0] + Math.max(0, w - 10) : null,
      comparer: (S, p, r) => { recus.push([S.map(s => s.id).join(), p.version, r.zMat]); const F = S.flatMap(s => s.ins || []); return F.length ? { cases: [{ vent: [10, 14], allure: 'travers', minutes: F.reduce((t, f) => t + f.duree, 0), stw: 6.3, modele: 7, ecart: -0.1, gite: 13, giteLue: 10 }] } : null; } } });
  for (const f of FICHIERS) vm.runInContext(code[f], c);
  const f = (n, duree, o) => [...Array(n)].map(() => Object.assign({ tws: 13, twa: 90, stw: 6.3, gite: 10, duree }, o)), rel = { a: f(3, 1), b: f(2, 0.75), spi: f(9, 1, { stw: 1 }) };
  const so = (id, j, o) => Object.assign({ id, bateau: 'b31', nom: 'Sortie ' + id, debut: '2026-07-0' + j + 'T10:00:00Z', ris: 0, genois: 'deroule', hors_polaire: null }, o), liste = [so('b', 5), so('spi', 4, { hors_polaire: 'spi seul' }), so('a', 3)], bs = [{ id: 'b31', nom: 'Essai', simulateur: true }];
  const neuf = () => { const E = new c.FicheBateau.Ecran({ flotte: c.OT_FLOTTE, bateaux: () => bs, sorties: () => liste, releves: async id => { lus.push(id); if (panne.includes(id)) throw new Error('réseau'); return rel[id] ? { ins: rel[id] } : null; }, redessiner: () => { redessins++; }, theme: () => 'jour', visible: () => visible }); E.vents = [12]; return E; };
  const bout = (E, a, z) => { const h = texte(E.html(bs)), i = h.indexOf(a); return i < 0 ? '' : h.slice(i, z ? h.indexOf(z, i) : undefined); }, table = E => bout(E, 'par force de vent et par allure', 'Minutes stables,'), rejeu = E => bout(E, 'se rapproche-t-il', 'Écart médian');

  let E = neuf(); const avant = texte(E.html(bs)); await E.preparer(bs);
  R['pendant la lecture : c’est dit, aucun écart'] = /Lecture des relevés…/.test(avant) && !/rejouée/.test(avant);
  // vent mesuré 13 nds, 12 à 10 m : modèle 7 nds, écart −10 % ; sans le ramener, 8 nds et −21 %
  R['écart : vent ramené à 10 m, minutes d’après la durée de chaque fenêtre'] = /2 sorties rejouées/.test(rejeu(E)) && /E1 −10 % 5 minutes/.test(rejeu(E));
  R['tableau par allure : le calcul partagé, avec les relevés, la polaire et les repères du bateau'] = /10-14 nds travers 1,5 6,30 7,00 −10 % 10,0°/.test(table(E)) && recus.every(x => x.join('|') === 'b|E1|20');
  const nc = recus.length; E.surimp = ['b', 'a']; const deux = table(E); table(E); R['tableau par allure : refait seulement si le choix change'] = nc === 1 && recus.length === 2 && recus[1][0] === 'b,a' && /travers 4,5 /.test(deux);
  E.surimp = ['b', 'spi']; const avecSpi = table(E); E.surimp = ['spi']; R['sortie hors polaire en surimpression : jamais dans le tableau'] = /travers 1,5 /.test(avecSpi) && !recus.some(x => /spi/.test(x[0])) && table(E) === ''; E.surimp = null;
  const tous = c.Polaire.pointsMesures(E.fen.a), courts = c.Polaire.pointsMesures(E.fen.b), dessin = c.Polaire.dessin({ series: [], vents: [12], mesures: tous.map(m => Object.assign(m, { forme: 'rond', nom: 'a' })), theme: 'jour' });
  R['points mesurés : à partir de 2 minutes, avec leur durée et le vent à 10 m'] = tous.length === 1 && tous[0].minutes === 3 && courts.length === 0 && /6,3 nds à 90° par 12 nds \(3,0 minutes\)/.test(dessin);
  R['hauteur du capteur inconnue : vent gardé tel quel'] = c.Polaire.a10m('swan', rel.a)[0].tws === 13;
  R['relevés déjà en mémoire : pas relus'] = await (async () => { const n = lus.length; await E.preparer(bs); return lus.length === n && n === 3; })();

  R['gîte de la fiche : celle lue au Vulcan, et la phrase le dit'] = /10,0°/.test(table(E)) && !/13,0°/.test(table(E)) && /Gîte lue au Vulcan/.test(texte(E.html(bs)));
  // calcul en panne : pas de tableau, un seul avertissement, et le reste de la fiche s'affiche
  { const vrai = c.ComparaisonModele.comparer, avertis = [], cons = c.console; c.console = { warn: t => avertis.push(t) }; c.ComparaisonModele.comparer = () => { throw new Error('panne du calcul'); };
    let e2 = ''; try { E.comp = {}; e2 = texte(E.html(bs)) + texte(E.html(bs)); } catch (e) {} c.ComparaisonModele.comparer = vrai; c.console = cons; E.comp = {};
    R['calcul en panne : pas de tableau, et le reste de la fiche s’affiche'] = /se rapproche-t-il/.test(e2) && !/par force de vent et par allure/.test(e2) && avertis.length === 1; }

  // réseau coupé pendant la lecture : une seule sortie manque
  panne = ['a']; E = neuf(); minuteries.length = 0; redessins = 0; await E.preparer(bs); const h = texte(E.html(bs)), manque = /pas encore lus sur cet appareil/;
  R['une sortie non lue : c’est dit, sans écart partiel'] = manque.test(rejeu(E)) && !/rejouée|%/.test(rejeu(E)) && redessins === 1;
  E.surimp = ['b', 'a']; R['une sortie affichée non lue : ni point ni tableau partiels, une phrase'] = table(E) === '' && /Mesures : Relevés pas encore lus/.test(texte(E.html(bs))) && !/minutes\)<\/title>/.test(E.html(bs)); E.surimp = null;
  lus = []; await E.preparer(bs); const n1 = lus.length, r1 = redessins; t += 31000; await E.preparer(bs);
  R['réessai : pas avant 30 secondes, et sans redessiner pour rien'] = n1 === 0 && r1 === 1 && lus.join() === 'a' && redessins === 1;
  const m = () => minuteries.filter(Boolean); visible = false; t += 31000; lus = []; const seule = m().length === 1 && m()[0][1] === 31000; m()[0][0](); await pause(); const cache = lus.length; visible = true; panne = []; m()[0][0](); await pause();
  R['réseau revenu : les chiffres arrivent seuls, écran affiché seulement'] = seule && cache === 0 && lus.join() === 'a' && /2 sorties rejouées/.test(rejeu(E)) && Object.keys(E.rate).length === 0;
  delete rel.a; E = neuf(); await E.preparer(bs); R['sortie absente du service : traitée comme non lue, jamais comme vide'] = manque.test(rejeu(E));

  R['un seul compte : rien ne compte les fenêtres ailleurs'] = c.Polaire.fenetres === undefined && c.Polaire.cases === undefined && c.Polaire.interpoler === undefined && !FICHIERS.some(x => /pas_s|length \/ 2,|\.n \/ 2/.test(code[x]));
  return R;
}
const P = 'polaire.js', B = 'fiche-bateau.js', FAUTES = {
  'pendant la lecture : c’est dit, aucun écart': [B, "'Lecture des relevés…'", "''"],
  'écart : vent ramené à 10 m, minutes d’après la durée de chaque fenêtre': [B, 'root.Polaire.a10m(s.bateau, PR.fenetres(PR.lignes(Object.assign({}, r, { id: s.id }))))', 'PR.fenetres(PR.lignes(Object.assign({}, r, { id: s.id })))'],
  'tableau par allure : le calcul partagé, avec les relevés, la polaire et les repères du bateau': [B, 'mod, (root.OT_REPERES || {})[b.id])', 'mod, {})'],
  'gîte de la fiche : celle lue au Vulcan, et la phrase le dit': [B, "c.giteLue == null ? '–' : fr(c.giteLue)", "c.gite == null ? '–' : fr(c.gite)"],
  'calcul en panne : pas de tableau, et le reste de la fiche s’affiche': [B, "catch (e) { console.warn('Calcul en panne, bateau contre modèle : ' + (e && e.message)); }", 'finally {}'],
  'tableau par allure : refait seulement si le choix change': [B, ' || this.comp[b.id].cle !== cle', ''],
  'sortie hors polaire en surimpression : jamais dans le tableau': [B, 's.bateau === b.id && !s.hors_polaire); if (!this.fenDe', 's.bateau === b.id); if (!this.fenDe'],
  'points mesurés : à partir de 2 minutes, avec leur durée et le vent à 10 m': [P, 'stables(l) >= 2', 'l.length >= 2'],
  'hauteur du capteur inconnue : vent gardé tel quel': [P, 'return z ? F.map', 'return 1 ? F.map'],
  'relevés déjà en mémoire : pas relus': [B, 'if (this.fen[s.id] || Date', 'if (Date'],
  'une sortie non lue : c’est dit, sans écart partiel': [B, 'if (lecture) return', 'if (0) return'],
  'une sortie affichée non lue : ni point ni tableau partiels, une phrase': [B, '!this.fenDe(l).length || this.attente(l)', '!this.fenDe(l).length'],
  'réessai : pas avant 30 secondes, et sans redessiner pour rien': [B, '< 30000) continue', '< 0) continue'],
  'réseau revenu : les chiffres arrivent seuls, écran affiché seulement': [B, 'if (this.o.visible()) ', ''],
  'sortie absente du service : traitée comme non lue, jamais comme vide': [B, "if (!r) throw new Error('relevés absents'); return PR ?", 'return PR && r ?'],
  'un seul compte : rien ne compte les fenêtres ailleurs': ['polaire-reelle-ecran.js', 'PR().stables(c.F)', 'c.F.length * PR().REGLES.pas_s / 60']
};
(async () => {
  let faux = 0; const ok = (b, t) => { console.log((b ? 'ok    ' : 'FAUX  ') + t); if (!b) faux++; }, R = await scenario(CODE);
  for (const [n, b] of Object.entries(R)) ok(b === true && !!FAUTES[n], n);
  for (const [n, [f, a, b]] of Object.entries(FAUTES)) {
    if (CODE[f].split(a).length !== 2) { ok(false, 'contre-épreuve introuvable : ' + a); continue; }
    const r = await scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) })).catch(() => ({})); ok(r[n] === false, 'contre-épreuve vue : ' + n);
  }
  console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });

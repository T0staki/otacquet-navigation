/* Revoir et comparer les traces : positions fictives autour de 48° N 3° O. */
const T = require('../www/traces.js'); let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok    ' : 'ÉCHEC ') + m); if (!c) fail++; };
const K = ['stw', 'tws', 'twa', 'sog'], T0 = Date.UTC(2026, 5, 1, 10), mille = 1 / 60;
// une heure plein nord à 6 nds, un point toutes les 10 s, un relevé toutes les 5 s
const sortie = (o = {}) => { const pts = [], ins = []; for (let s = 0; s <= 3600; s += 10) pts.push([T0 + s * 1000, 48 + 6 * s / 3600 * mille, -3, 5]);
  for (let s = 0; s <= 3600; s += 5) ins.push([T0 + s * 1000, o.stw || 5.5, o.tws || 13, o.twa || 70, 6]); return { pts, ins, insKeys: K }; };
const s = sortie();
ok(Math.abs(T.positionA(s, T0 + 1805000)[0] - (48 + 6 * 1805 / 3600 * mille)) < 1e-7, 'position entre deux points');
ok(T.positionA(s, T0 - 1) === null && T.positionA(s, T0 + 3600001) === null, 'rien hors de la trace');
ok(T.mesuresA(s, T0 + 62000, ['stw', 'twa', 'depth']).stw === 5.5 && T.mesuresA(s, T0 + 62000, ['depth']).depth === null, 'mesures à cette heure, mesure absente à vide');
{ const t = { insKeys: K, ins: [[T0, 4, null, 60, 4], [T0 + 9000, 5, 12, 61, 4], [T0 + 60000, 6, 14, 62, 4]] };
  const m = T.mesuresA(t, T0 + 1000, K); ok(m.stw === 4 && m.tws === 12, 'valeur manquante : la plus proche, à 15 s près');
  ok(T.mesuresA(t, T0 + 35000, K).stw === null, 'plus de 15 s sans relevé : rien, pas une valeur inventée'); }
ok(Math.abs(T.vitesseGps(s, T0 + 600000) - 6) < 0.02, 'vitesse sur le fond d’après les positions : ' + T.vitesseGps(s, T0 + 600000).toFixed(2));
{ const p = T.instantPres(s, 48 + 3 * mille, -3 + 0.001); ok(Math.abs(p.t - (T0 + 1800000)) < 1000 && Math.abs(p.m - 74.4) < 1, 'point touché : bon instant, à ' + p.m.toFixed(0) + ' m'); }
{ const x = sortie(); x.ins.forEach((r, i) => { r[1] = i < 360 ? 2.5 : 5.5; }); const q = T.troncons(x);
  ok(q[0].k === 0 && q[q.length - 1].k === 3 && q.length <= 4, 'couleur par STW : ' + q.length + ' tronçons'); ok(q.reduce((n, z) => n + z.ll.length - 1, 0) === x.pts.length - 1, 'aucun morceau de trace perdu'); }
ok(T.troncons(Object.assign(sortie(), { ins: [] })).every(q => q.k === 4), 'sans B&G : couleur par vitesse sur le fond');
ok(T.troncons({ pts: [], ins: [] }).length === 0 && T.memesConditions([{ pts: [], ins: [], insKeys: K }]).length === 0, 'sortie vide');
{ const c = T.memesConditions([sortie({ stw: 5.2, twa: -70 }), sortie({ stw: 4.2, twa: 70 })]);
  ok(c.length === 1 && c[0].lignes[0].bord === 'babord' && Math.abs(c[0].lignes[0].stw - 5.2) < 1e-6 && c[0].lignes[1].bord === 'tribord', 'mêmes conditions : deux sorties, chacune son bord');
  ok(T.memesConditions([sortie({ tws: 10 }), sortie({ tws: 18 })]).length === 0, 'vents différents : pas comparés'); }
{ const x = sortie(); x.ins.forEach((r, i) => { r[3] = i % 2 ? 70 : -70; }); ok(T.minutes(x).length === 0, 'minutes instables écartées'); }
{ const v = T.versService({ name: 'Essai', start: T0, end: T0 + 1, pts: s.pts, ins: s.ins, stats: { distanceNM: 6 } }, { bord: true, bateau: 'b31' });
  ok(!('ins' in v) && v.pts.length === s.pts.length && v.appli === 'bord', 'envoi : la trace seule, les relevés partent à part');
  const r = T.duService({ id: 'x', nom: 'Essai', debut: v.debut, fin: v.fin, stats: { distanceNM: '<img>' }, pts: [[1, 48, -3, null], ['<b>', 1, 2], [2, 999, 0]] });
  ok(r.start === T0 && r.pts.length === 1 && r.stats.distanceNM === 0, 'réception : nombres seulement'); }
console.log(fail ? fail + ' échec(s)' : 'tous les tests passent'); process.exit(fail ? 1 : 0);

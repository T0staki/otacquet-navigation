/* Revoir et comparer les traces (28/12/2026) : calcul sans dépendance, partagé avec la console du Mac (copié par son construire.sh) et testé sous node.
   Une sortie : { id, name, start, end, pts: [[t (ms), lat, lon, précision]], insKeys, ins: [[t, …]] }. La trace GPS et les relevés du B&G portent chacun
   leur heure : c'est l'heure qui les rapproche. */
(function (root) {
  'use strict';
  const NM = 1852, R = 6371008.8, rad = d => d * Math.PI / 180;
  const distM = (a, b) => { const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[2] - a[2]) / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
  const COULEURS = ['#B83A0B', '#1F5FBF', '#0B7A55', '#7A2E9E'], MAX = COULEURS.length;   // au plus quatre traces ensemble : au-delà, illisible
  const ECART_MAX = 15000;   // un relevé à plus de 15 s du point visé ne le décrit plus
  // vitesses : cinq classes de 1 nd, du clair (lent) au sombre (rapide)
  const CLASSES = [[3, '#F7B733', 'moins de 3'], [4, '#EE7F1A', '3 à 4'], [5, '#D6431A', '4 à 5'], [6, '#9B1B30', '5 à 6'], [Infinity, '#3F0D3A', 'plus de 6']];
  const classe = v => CLASSES.findIndex(c => v < c[0]);

  const colonne = (s, k) => { const i = (s.insKeys || []).indexOf(k); return i < 0 ? -1 : i + 1; };
  const aDesReleves = s => !!(s.ins && s.ins.length);
  // premier indice dont l'heure est ≥ t
  function rang(l, t) { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m][0] < t) a = m + 1; else b = m; } return a; }

  // les mesures du B&G à l'instant t : pour chacune, la valeur gardée la plus proche, à 15 s près
  function mesuresA(s, t, cles) {
    const I = s.ins || [], out = {}, n = rang(I, t);
    for (const k of cles) {
      const c = colonne(s, k); let best = null, e = ECART_MAX + 1; out[k] = null; if (c < 0) continue;
      for (let i = n - 1; i >= 0 && t - I[i][0] <= ECART_MAX; i--) if (I[i][c] != null) { best = I[i][c]; e = t - I[i][0]; break; }
      for (let i = n; i < I.length && I[i][0] - t < e && I[i][0] - t <= ECART_MAX; i++) if (I[i][c] != null) { best = I[i][c]; break; }
      out[k] = best;
    }
    return out;
  }
  // position à l'instant t, entre les deux points voisins ; null hors de la trace
  function positionA(s, t) {
    const P = s.pts || []; if (!P.length || t < P[0][0] || t > P[P.length - 1][0]) return null;
    const i = rang(P, t); if (P[i][0] === t || !i) return [P[i][1], P[i][2]];
    const a = P[i - 1], b = P[i], f = (t - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  // vitesse sur le fond d'après les positions, sur une minute : sert quand la sortie n'a pas de relevés du B&G
  function vitesseGps(s, t) {
    const P = s.pts || [], t0 = Math.max(P[0][0], t - 30000), t1 = Math.min(P[P.length - 1][0], t + 30000), a = rang(P, t0), b = rang(P, t1);
    if (t1 - t0 < 10000) return null;
    const A = positionA(s, t0), B = positionA(s, t1); if (!A || !B) return null;
    let d = 0, av = [0, A[0], A[1]]; for (let i = a; i < b; i++) { d += distM(av, P[i]); av = P[i]; }
    return (d + distM(av, [0, B[0], B[1]])) / NM / ((t1 - t0) / 3600000);
  }
  // l'instant où la trace passe au plus près d'un point de la carte, et à quelle distance (m)
  function instantPres(s, lat, lon) {
    const P = s.pts || [], kx = Math.cos(rad(lat)) * R * Math.PI / 180, ky = R * Math.PI / 180; let best = { t: P.length ? P[0][0] : 0, m: Infinity };
    for (let i = 0; i < P.length; i++) {
      const bx = (P[i][2] - lon) * kx, by = (P[i][1] - lat) * ky; let m = Math.hypot(bx, by), t = P[i][0];
      if (i) { const ax = (P[i - 1][2] - lon) * kx, ay = (P[i - 1][1] - lat) * ky, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        if (L) { const f = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)); m = Math.hypot(ax + f * dx, ay + f * dy); t = P[i - 1][0] + f * (P[i][0] - P[i - 1][0]); } }
      if (m < best.m) best = { t, m };
    }
    return best;
  }

  // moyenne d'une mesure entre deux instants
  function moyenne(s, c, t0, t1) { const I = s.ins; let n = 0, x = 0; for (let i = rang(I, t0); i < I.length && I[i][0] <= t1; i++) if (I[i][c] != null) { x += I[i][c]; n++; } return n ? x / n : null; }
  // la trace en tronçons de même classe de vitesse, moyennée sur 30 s pour que la couleur ne clignote pas à chaque vague : STW du B&G, sinon vitesse sur le fond d'après les positions ; « –1 » : vitesse inconnue
  function troncons(s) {
    const P = s.pts || [], out = [], stw = aDesReleves(s) ? colonne(s, 'stw') : -1;
    for (let i = 1; i < P.length; i++) {
      const m = (P[i - 1][0] + P[i][0]) / 2, v = stw > 0 ? moyenne(s, stw, Math.min(P[i - 1][0], m - 15000), Math.max(P[i][0], m + 15000)) : vitesseGps(s, m), k = v == null ? -1 : classe(v), der = out[out.length - 1];
      if (der && der.k === k) der.ll.push([P[i][1], P[i][2]]); else out.push({ k, ll: [[P[i - 1][1], P[i - 1][2]], [P[i][1], P[i][2]]] });
    }
    return out;
  }

  /* Mêmes conditions : minutes stables (TWA d'un seul bord et à ±12° près, TWS à ±3 nds, au moins 4 relevés, STW ≥ 1,5 nd), rangées par bord, par
     tranche de 15° de TWA et de 3 nds de TWS. Une ligne n'est gardée que si deux sorties, ou les deux bords, y ont chacun 3 minutes au moins. */
  const PAS_A = 15, PAS_W = 3, MIN_MINUTES = 3;
  function minutes(s) {
    const cs = colonne(s, 'stw'), cw = colonne(s, 'tws'), ca = colonne(s, 'twa'), out = []; if (cs < 0 || cw < 0 || ca < 0) return out;
    let cur = [], cle = null;
    const fermer = () => {
      const l = cur.filter(r => r[cs] != null && r[cw] != null && r[ca] != null); cur = []; if (l.length < 4) return;
      const a = l.map(r => r[ca]), abs = a.map(Math.abs), w = l.map(r => r[cw]), moy = x => x.reduce((t, y) => t + y, 0) / x.length;
      const ma = moy(abs), mw = moy(w), ms = moy(l.map(r => r[cs]));
      if (!a.every(x => Math.sign(x) === Math.sign(a[0])) || ms < 1.5 || ma < 30) return;
      const tri = abs.slice().sort((x, y) => x - y), d = p => tri[Math.min(tri.length - 1, Math.floor(p * tri.length))], tw = w.slice().sort((x, y) => x - y);
      if (d(0.95) - d(0.05) > 24 || tw[Math.min(tw.length - 1, Math.floor(0.95 * tw.length))] - tw[Math.floor(0.05 * tw.length)] > 6) return;
      out.push({ bord: a[0] > 0 ? 'tribord' : 'babord', twa: ma, tws: mw, stw: ms });
    };
    for (const r of s.ins || []) { const k = Math.floor(r[0] / 60000); if (k !== cle) { fermer(); cle = k; } cur.push(r); }
    fermer(); return out;
  }
  function memesConditions(sorties) {
    const g = {};
    sorties.forEach((s, i) => { for (const m of minutes(s)) { const a = Math.floor(m.twa / PAS_A) * PAS_A, w = Math.floor(m.tws / PAS_W) * PAS_W, k = a + '/' + w; ((g[k] = g[k] || { twa: [a, a + PAS_A], tws: [w, w + PAS_W], par: {} }).par[i + m.bord] = g[k].par[i + m.bord] || { i, bord: m.bord, l: [] }).l.push(m); } });
    const moy = (l, k) => l.reduce((t, m) => t + m[k], 0) / l.length;
    return Object.values(g).map(c => ({ twa: c.twa, tws: c.tws, lignes: Object.values(c.par).filter(p => p.l.length >= MIN_MINUTES).map(p => ({ i: p.i, bord: p.bord, minutes: p.l.length, stw: moy(p.l, 'stw'), tws: moy(p.l, 'tws'), twa: moy(p.l, 'twa') })).sort((x, y) => y.stw - x.stw) }))
      .filter(c => c.lignes.length > 1).sort((x, y) => x.twa[0] - y.twa[0] || x.tws[0] - y.tws[0]);
  }

  /* L'iPhone donne l'heure du GPS avec des fractions de milliseconde ; le service la reçoit coupée à la milliseconde (toISOString). Deux heures de départ ne
     se comparent donc qu'à travers cette fonction, des deux côtés : sinon un téléphone ne reconnaît pas ses propres sorties (28/12/2026). */
  const ms = t => Math.trunc(typeof t === 'string' ? Date.parse(t) : t);

  /* Service en ligne : une trace envoyée, une trace reçue. Les positions vont dans leur propre table, jamais dans les relevés du B&G. */
  function versService(t, o) {
    const s = t.stats || {};
    return { appli: o.bord ? 'bord' : 'otacquet', auteur: '–', bateau: o.bateau || 'b31', nom: String(t.name || 'Sortie').slice(0, 200), debut: new Date(t.start).toISOString(), fin: new Date(t.end).toISOString(),
      stats: { distanceNM: s.distanceNM || 0, durationS: s.durationS || 0, movingS: s.movingS || 0, avgKn: s.avgKn || 0, peakKn: s.peakKn || 0 }, pts: t.pts };
  }
  function duService(l) {
    const n = x => isFinite(+x) ? +x : 0, st = l.stats || {};   // nombres seulement : rien d'autre ne peut entrer dans l'affichage
    return { id: 'd:' + l.id, sid: l.id, appareil: l.appareil, auteur: l.auteur, bateau: l.bateau, name: l.nom, start: Date.parse(l.debut), end: Date.parse(l.fin),
      stats: { distanceNM: n(st.distanceNM), durationS: n(st.durationS), movingS: st.movingS == null ? null : n(st.movingS), avgKn: n(st.avgKn), peakKn: n(st.peakKn) },
      pts: (l.pts || []).filter(p => Array.isArray(p) && isFinite(p[0]) && Math.abs(p[1]) <= 90 && Math.abs(p[2]) <= 180).map(p => [+p[0], +p[1], +p[2], p[3] == null ? null : +p[3]]) };
  }
  // sortie du carnet dont la trace n'est pas là : ses mesures d'ensemble, sans positions ; ses relevés se lisent à la première ouverture
  function duCarnet(l) {
    const n = x => x != null && isFinite(+x) ? +x : 0;
    return { id: 's:' + l.id, sid: l.id, appareil: l.appareil, auteur: l.auteur, bateau: l.bateau, name: l.nom, start: Date.parse(l.debut), end: Date.parse(l.fin), voilure: { ris: l.ris, genois: l.genois },
      stats: { distanceNM: n(l.distance_nm), durationS: n(l.duree_s), movingS: null, avgKn: null, peakKn: null }, pts: [] };
  }

  const api = { COULEURS, MAX, CLASSES, classe, colonne, aDesReleves, mesuresA, positionA, vitesseGps, instantPres, troncons, minutes, memesConditions, ms, versService, duService, duCarnet, distM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Traces = api;
})(typeof self !== 'undefined' ? self : this);

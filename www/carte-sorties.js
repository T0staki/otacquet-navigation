/* Carte d'ensemble des sorties (demande de Jérémie, 28/12/2026) : toutes les traces en pointillés gris sur la carte marine, celles qu'on choisit en bleu.
   Partagée par le Journal d'O'Tacquet, celui de Bord et l'écran Sorties de la console (copiée par son construire.sh). Lecture seulement : rien ne part, rien n'est écrit au service.
   En haut, le calcul (période, sélection, tracé allégé, cadrage), testé sous node ; en bas, l'affichage (Leaflet fourni par l'hôte).
   Une sortie : { id, start (ms), name, auteur, distanceNM, pts: [[t, lat, lon, …]] ou null (pas de trace), attendue: true (trace pas encore lue) }. */
(function (root) {
  'use strict';
  const T = typeof module !== 'undefined' && module.exports ? require('./traces.js') : root.Traces;

  /* ---------- Période : filtre la carte et la liste, jamais le bilan de saison ---------- */
  const PERIODES = [['tout', 'Toutes'], ['3mois', '3 derniers mois'], ['annee', 'Année en cours'], ['12mois', '12 derniers mois']];
  const connue = k => PERIODES.some(p => p[0] === k) ? k : 'tout';
  // le même jour, n mois plus tôt, à minuit ; un 31 mai moins trois mois donne le dernier jour de février, pas le 3 mars
  function moisAvant(now, n) {
    const d = new Date(now), j = d.getDate(), r = new Date(d.getFullYear(), d.getMonth() - n, 1);
    r.setDate(Math.min(j, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r.getTime();
  }
  function debutPeriode(k, now) {
    k = connue(k); if (k === 'tout') return -Infinity;
    return k === 'annee' ? new Date(new Date(now).getFullYear(), 0, 1).getTime() : moisAvant(now, k === '3mois' ? 3 : 12);
  }
  const filtrer = (l, k, now) => { const d = debutPeriode(k, now); return l.filter(s => s.start >= d); };

  /* ---------- Sélection : une liste d'identifiants, dans l'ordre où ils ont été touchés ---------- */
  const basculer = (sel, id) => sel.includes(id) ? sel.filter(x => x !== id) : sel.concat([id]);
  const tracee = s => !!s.pts && s.pts.length > 1;
  // une sortie qui n'est plus à l'écran (autre période, autre bateau, supprimée) quitte la sélection : rien d'invisible ne reste choisi
  const garder = (sel, l) => sel.filter(id => l.some(s => s.id === id && (tracee(s) || s.attendue)));
  const gestes = n => ({ ouvrir: n === 1, comparer: n >= 2 && n <= T.MAX, trop: n > T.MAX });

  /* ---------- Tracé ---------- */
  const R = 6371008.8, rad = Math.PI / 180, TOLERANCE = 4;   // mètres : invisible à l'échelle de la carte
  // Douglas-Peucker, sans récursion : une longue sortie garde ses virements et perd les points alignés
  function alleger(pts, tol) {
    const n = pts.length; if (n < 3) return pts.map(p => [p[1], p[2]]);
    const k = Math.cos(pts[0][1] * rad) * R * rad, x = pts.map(p => (p[2] - pts[0][2]) * k), y = pts.map(p => (p[1] - pts[0][1]) * R * rad);
    const garde = new Uint8Array(n), pile = [[0, n - 1]], t2 = (tol == null ? TOLERANCE : tol) ** 2; garde[0] = garde[n - 1] = 1;
    while (pile.length) {
      const [a, b] = pile.pop(), dx = x[b] - x[a], dy = y[b] - y[a], L2 = dx * dx + dy * dy; let m = -1, max = t2;
      for (let i = a + 1; i < b; i++) {
        const f = L2 ? Math.max(0, Math.min(1, ((x[i] - x[a]) * dx + (y[i] - y[a]) * dy) / L2)) : 0, ex = x[i] - x[a] - f * dx, ey = y[i] - y[a] - f * dy, d = ex * ex + ey * ey;
        if (d > max) { max = d; m = i; }
      }
      if (m > 0) { garde[m] = 1; pile.push([a, m], [m, b]); }
    }
    return pts.filter((_, i) => garde[i]).map(p => [p[1], p[2]]);
  }
  const boite = ll => { let a = 90, b = -90, c = 180, d = -180; for (const p of ll) { if (p[0] < a) a = p[0]; if (p[0] > b) b = p[0]; if (p[1] < c) c = p[1]; if (p[1] > d) d = p[1]; } return [[a, c], [b, d]]; };
  const cadre = boites => boites.length ? boite(boites.flat()) : null;
  // la trace la plus proche d'un point touché, à « max » mètres au plus ; traces : [{ id, ll, bo }]
  function plusProche(traces, lat, lon, max) {
    const my = max / (R * rad), mx = my / Math.max(0.01, Math.cos(lat * rad)); let id = null, best = max;
    for (const s of traces) {
      if (lat < s.bo[0][0] - my || lat > s.bo[1][0] + my || lon < s.bo[0][1] - mx || lon > s.bo[1][1] + mx) continue;
      const m = T.instantPres({ pts: s.ll.map(p => [0, p[0], p[1]]) }, lat, lon).m; if (m <= best) { best = m; id = s.id; }
    }
    return id;
  }

  /* ---------- Affichage ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pluriel = (n, un, des) => n + ' ' + (n > 1 ? des : un);
  // les traces non choisies : gros pointillés carrés, la même allure sur l'iPhone et le Mac (Jérémie, 28/12/2026 : on ne les voyait pas) ; VOILE : opacité du calque entier ; DOIGT : une trace se touche à 24 points d'écran près
  const GRIS = { color: '#455058', weight: 3.5, dashArray: '3.5 2.5', lineCap: 'butt', smoothFactor: 1.5 }, VOILE = 0.8, BLEU = '#0A5FE0', DOIGT = 24;
  /* Le fond : carte littorale SHOM et IGN (Géoplateforme, sans clé, niveaux 6 à 16), OpenStreetMap hors de sa couverture ; pâli par traces.css (.cs-fond).
     Écran fin (iPhone, Mac) : images du niveau suivant, affichées moitié plus petites, donc nettes et à la même place ; au-delà du niveau 16, il n'y en a pas d'autres. */
  const SHOM = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.COASTALMAPS&STYLE=normal&TILEMATRIXSET=PM_6_16&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
  const finesse = ecran => ecran >= 2 ? { tileSize: 128, zoomOffset: 1, maxNativeZoom: 15 } : { maxNativeZoom: 16 };
  function carteMarine(el, agrandir) {
    const L = root.L, c = L.map(el, { zoomControl: !agrandir, attributionControl: true, zoomSnap: 0.25 }).setView([48.64, -2.25], agrandir ? 13 : 12);   // un quart de niveau : cadrage au plus près des traces
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(c);
    L.tileLayer(SHOM, Object.assign({ minZoom: 6, maxZoom: 18, attribution: '© SHOM, © IGN' }, finesse(root.devicePixelRatio))).addTo(c);
    return c;
  }
  const ICONES = { plein: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', fermer: '<path d="M6 6l12 12M18 6L6 18"/>', cadrer: '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>' };
  const icone = k => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[k]}</svg>`;

  // la période vaut tant que l'appli reste ouverte, et la liste la lit comme la carte ; à l'ouverture de l'appli, « Toutes » (Jérémie, 28/12/2026)
  let choisie = 'tout';
  const periode = () => choisie, garderPeriode = k => { choisie = connue(k); };

  class Carte {
    /* o : { agrandir (vrai : bouton plein écran, et un doigt fait défiler la page tant qu'elle est petite),
             barre (où poser la barre de sélection), periode() (période changée : redessiner la liste), selection(ids) (marquer les lignes), geste (comment choisir depuis la liste), ouvrir(id), comparer(ids), date(sortie) } */
    constructor(o) {
      this.o = o; this.sorties = []; this.sel = []; this.legers = new Map(); this.cle = null; this.vue = null; this.bouge = false; this.plein = false;
      const el = this.el = document.createElement('div'); el.className = 'cs';
      el.innerHTML = `<div class="cs-periode" role="group" aria-label="Période affichée">${PERIODES.map(p => `<button type="button" data-cs="periode" data-v="${p[0]}">${p[1]}</button>`).join('')}</div>
        <div class="cs-carte"><div class="cs-fond"></div><div class="cs-btns">${o.agrandir ? `<button type="button" data-cs="plein" aria-label="Agrandir la carte">${icone('plein')}</button>` : ''}<button type="button" data-cs="cadrer" aria-label="Revoir toutes les traces" hidden>${icone('cadrer')}</button></div></div>
        <p class="cs-note" role="status"></p>`;
      this.barre = document.createElement('div'); this.barre.className = 'cs-barre'; this.barre.hidden = true;
      const clic = e => { const b = e.target.closest('[data-cs]'); if (b && !b.disabled) this.agir(b.dataset.cs, b.dataset.v); };
      el.addEventListener('click', clic); this.barre.addEventListener('click', clic);
    }
    // la carte se crée une fois l'élément posé à l'écran : Leaflet a besoin de sa taille
    creer() {
      const L = root.L, c = this.carte = carteMarine(this.el.querySelector('.cs-fond'), this.o.agrandir);
      const toile = (nom, z) => { c.createPane(nom).style.zIndex = z; c.getPane(nom).style.pointerEvents = 'none'; return L.canvas({ pane: nom, padding: 0.3 }); };
      this.grisToile = toile('cs-gris', 410); this.bleuToile = toile('cs-bleu', 420);   // deux toiles : choisir une trace ne redessine pas les deux cents autres
      c.getPane('cs-gris').style.opacity = VOILE;   // sur le calque entier : là où les traces se croisent, le gris ne s'assombrit pas
      this.gris = L.layerGroup().addTo(c); this.bleu = L.layerGroup().addTo(c);
      c.on('click', e => this.toucher(e.latlng));
      const suivi = () => { if (!this.auto) { this.bouge = true; this.el.querySelector('[data-cs=cadrer]').hidden = false; } };
      c.on('dragstart', suivi); c.on('zoomstart', suivi);
      if (this.o.agrandir) c.dragging.disable();
      else { c.scrollWheelZoom.disable(); c.on('focus', () => c.scrollWheelZoom.enable()); c.on('blur', () => c.scrollWheelZoom.disable()); }   // console : la molette fait défiler l'écran, sauf une fois la carte cliquée
    }
    agir(quoi, v) {
      if (quoi === 'periode') { if (v === periode()) return; garderPeriode(v); this.o.periode(); }
      else if (quoi === 'cadrer') this.cadrer();
      else if (quoi === 'plein') this.agrandir(!this.plein);
      else if (quoi === 'vider') { this.choisir([]); this.cadrer(); }
      else if (quoi === 'ouvrir' && this.sel.length === 1) { const id = this.sel[0]; this.agrandir(false); this.o.ouvrir(id); }
      else if (quoi === 'comparer' && gestes(this.sel.length).comparer) { const l = this.sel.slice(); this.agrandir(false); this.o.comparer(l); }
    }
    // sorties : toutes celles du ou des bateaux ; note : ce que l'hôte ajoute (lecture en cours)
    montrer(sorties, note) {
      if (!this.carte) this.creer();
      const l = this.sorties = filtrer(sorties, periode(), Date.now()), av = this.sel.length;
      this.traces = l.filter(tracee).map(s => this.leger(s));
      for (const id of [...this.legers.keys()]) if (!sorties.some(s => s.id === id)) this.legers.delete(id);
      this.sel = garder(this.sel, l);
      this.el.querySelectorAll('[data-cs=periode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === periode())));
      const sans = l.filter(s => !tracee(s) && !s.attendue).length, n = this.traces.length;
      this.el.querySelector('.cs-note').textContent = [note || '', !l.length ? 'Aucune sortie sur cette période.' : n ? pluriel(n, 'trace', 'traces') + (n < 2 ? '.' : '. Touche une trace, ou ' + this.o.geste + ', pour la choisir.') : note ? '' : 'Aucune trace sur cette période.',
        sans ? pluriel(sans, 'sortie sans trace n’est pas sur la carte.', 'sorties sans trace ne sont pas sur la carte.') : ''].filter(Boolean).join(' ');
      this.taille();
      const cle = this.traces.map(s => s.id + '/' + s.n).join(' ');
      if (cle !== this.cle) {
        this.cle = cle; this.gris.clearLayers();
        for (const s of this.traces) root.L.polyline(s.ll, Object.assign({ renderer: this.grisToile, interactive: false }, GRIS)).addTo(this.gris);
        // traces qui arrivent par lots, ou reçues pendant qu'on regarde : la carte déplacée à la main ne saute pas ; une autre période, si
        if (!this.bouge || this.vue !== periode()) this.cadrer();
        this.vue = periode();
      }
      this.dessinerSel(); if (av !== this.sel.length) this.o.selection(this.sel);
    }
    leger(s) {
      let x = this.legers.get(s.id);
      if (!x || x.n !== s.pts.length) { const ll = alleger(s.pts); x = { id: s.id, n: s.pts.length, ll, bo: boite(ll) }; this.legers.set(s.id, x); }
      return x;
    }
    taille() { this.sansSuivi(() => this.carte.invalidateSize({ animate: false })); }
    sansSuivi(f) { this.auto = true; try { f(); } finally { this.auto = false; } }
    cadrer() {
      const b = cadre(this.traces.map(s => s.bo)); this.bouge = false; this.el.querySelector('[data-cs=cadrer]').hidden = true;
      if (b) this.sansSuivi(() => this.carte.fitBounds(b, { padding: [18, 18], maxZoom: 15, animate: false }));
    }
    agrandir(oui) {
      if (!this.o.agrandir || oui === this.plein) return;
      this.plein = oui; this.el.classList.toggle('plein', oui);
      const b = this.el.querySelector('[data-cs=plein]'); b.innerHTML = icone(oui ? 'fermer' : 'plein'); b.setAttribute('aria-label', oui ? 'Fermer la grande carte' : 'Agrandir la carte');
      (oui ? this.el : this.o.barre()).appendChild(this.barre);
      this.carte.dragging[oui ? 'enable' : 'disable'](); this.taille(); if (!this.bouge || !oui) this.cadrer();
    }
    toucher(ll) {
      const c = this.carte, p = c.latLngToContainerPoint(ll), m = c.distance(ll, c.containerPointToLatLng(p.add([DOIGT, 0]))), id = plusProche(this.traces, ll.lat, ll.lng, m);
      if (id != null) this.basculer(id);
    }
    // l'état de départ : rien de choisi, tout en gris, cadré sur toutes les traces
    depart() { this.agrandir(false); if (!this.carte) return; this.taille(); this.agir('vider'); }
    basculer(id) { this.choisir(basculer(this.sel, id)); }
    choisir(ids) { this.sel = garder(ids, this.sorties); this.dessinerSel(); this.o.selection(this.sel); }
    dessinerSel() {
      const L = root.L, l = this.sel.map(id => this.traces.find(s => s.id === id)).filter(Boolean); this.bleu.clearLayers();
      // d'abord tous les liserés, puis tous les traits : une trace choisie n'en coupe pas une autre
      for (const s of l) L.polyline(s.ll, { renderer: this.bleuToile, interactive: false, color: '#FFFFFF', weight: this.o.agrandir ? 6.5 : 9, opacity: 0.95 }).addTo(this.bleu);
      for (const s of l) L.polyline(s.ll, { renderer: this.bleuToile, interactive: false, color: BLEU, weight: this.o.agrandir ? 3.5 : 5 }).addTo(this.bleu);
      const n = this.sel.length, g = gestes(n), b = this.barre, s = n === 1 && this.sorties.find(x => x.id === this.sel[0]);
      b.hidden = !n; if (!this.plein && b.parentNode !== this.o.barre()) this.o.barre().appendChild(b);
      b.innerHTML = !n ? '' : `<div class="cs-txt">${s ? `<b>${esc(s.name)}</b><span>${esc(this.o.date(s))}</span>` : `<b>${n} sorties choisies</b>${g.trop ? `<span>Comparer : ${T.MAX} sorties au plus.</span>` : ''}`}</div>
        <button type="button" data-cs="vider">Désélectionner</button>${s ? '<button type="button" class="fort" data-cs="ouvrir">Ouvrir</button>' : `<button type="button" class="fort" data-cs="comparer"${g.comparer ? '' : ' disabled'}>Comparer</button>`}`;
    }
  }

  const api = { PERIODES, debutPeriode, filtrer, basculer, garder, gestes, alleger, boite, cadre, plusProche, finesse, periode, garderPeriode, Carte };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CarteSorties = api;
})(typeof self !== 'undefined' ? self : this);

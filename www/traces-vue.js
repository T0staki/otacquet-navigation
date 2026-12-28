/* Revoir une trace, en comparer jusqu'à quatre (28/12/2026) : l'affichage, partagé par O'Tacquet, Bord et la console du Mac (copié par son construire.sh).
   La carte (Leaflet, fournie par l'hôte) et, dessous, les sorties affichées, le temps depuis le départ, les mesures à cet instant et les mêmes conditions. */
(function (root) {
  'use strict';
  const T = root.Traces, L = () => root.L;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fr = (x, n) => x == null || !isFinite(x) ? '–' : x.toFixed(n).replace('.', ',');
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], deux = n => String(n).padStart(2, '0');
  const heure = t => { const d = new Date(t); return deux(d.getHours()) + ':' + deux(d.getMinutes()); };
  const court = (s, tous) => { const d = new Date(s.start), j = d.getDate() + ' ' + MOIS[d.getMonth()]; return tous.some(x => x !== s && new Date(x.start).toDateString() === d.toDateString()) ? j + ' ' + heure(s.start) : j; };
  const depuis = ms => { const m = Math.floor(ms / 60000); return Math.floor(m / 60) + ' h ' + deux(m % 60); };
  const angle = a => a == null ? '–' : Math.abs(Math.round(a)) + '° ' + (a > 0 ? 'tribord' : a < 0 ? 'bâbord' : '');
  // une sortie peut n'avoir que ses relevés du B&G : le temps se lit alors sur eux, sans carte
  const tracee = s => !!s.pts && s.pts.length > 1, temps = s => tracee(s) ? s.pts : s.ins, debut = s => temps(s)[0][0], fin = s => temps(s)[temps(s).length - 1][0];
  const MESURES = ['stw', 'sog', 'tws', 'twa', 'xdr_heel', 'heading'];

  class Vue {
    // o : { carte (carte Leaflet), panneau (élément), ajouter (facultatif : ouvre le choix d'une autre sortie), retirer(sortie) }
    constructor(o) {
      this.o = o; this.sorties = []; this.t = 0; this.mode = null; this.calques = L().layerGroup().addTo(o.carte); this.points = L().layerGroup().addTo(o.carte);
      o.carte.on('click', e => this.toucher(e.latlng));
      o.panneau.addEventListener('input', e => { if (e.target.matches('[data-tv=temps]')) { this.t = +e.target.value * 1000; this.instant(); } });
      o.panneau.addEventListener('click', e => {
        const b = e.target.closest('[data-tv]'); if (!b) return;
        if (b.dataset.tv === 'mode') { this.mode = b.dataset.v; this.dessiner(); }
        else if (b.dataset.tv === 'ajouter') this.o.ajouter();
        else if (b.dataset.tv === 'retirer') this.o.retirer(this.sorties[+b.dataset.i]);
      });
    }
    // garder : même cadrage et même instant (une sortie ajoutée ou retirée, des relevés arrivés)
    montrer(sorties, garder) {
      this.sorties = sorties.filter(s => tracee(s) || (s.ins && s.ins.length > 1)).slice(0, T.MAX);
      if (!garder) { this.t = 0; this.mode = null; }
      this.t = Math.min(this.t, this.duree());
      this.conditions = this.sorties.some(T.aDesReleves) ? T.memesConditions(this.sorties) : [];
      this.dessiner(); this.cadrer();
    }
    cadrer() { const l = this.sorties.filter(tracee).flatMap(s => s.pts.map(p => [p[1], p[2]])); if (l.length) this.o.carte.fitBounds(L().latLngBounds(l), { padding: [22, 22], animate: false }); }
    duree() { return Math.max(0, ...this.sorties.map(s => fin(s) - debut(s))); }
    par() { return this.mode || (this.sorties.length > 1 ? 'sortie' : 'vitesse'); }

    dessiner() {
      const S = this.sorties, plusieurs = S.length > 1, carte = S.every(tracee), par = this.par(), g = this.calques; g.clearLayers();
      // un liseré blanc détache la trace des couleurs de la carte marine
      for (const s of S.filter(tracee)) L().polyline(s.pts.map(p => [p[1], p[2]]), { color: '#FFFFFF', weight: 7, opacity: 0.9, interactive: false }).addTo(g);
      S.forEach((s, i) => {
        if (!tracee(s)) return;
        if (par === 'sortie') { L().polyline(s.pts.map(p => [p[1], p[2]]), { color: T.COULEURS[i], weight: 4, interactive: false }).addTo(g); return; }
        for (const q of T.troncons(s)) L().polyline(q.ll, { color: q.k < 0 ? '#7B878C' : T.CLASSES[q.k][1], weight: 4, interactive: false }).addTo(g);
      });
      const bg = S.some(T.aDesReleves), pastille = i => `<i class="tv-pt" style="background:${T.COULEURS[i]}"></i>`;
      const puces = carte && (plusieurs || this.o.ajouter) ? `<div class="tv-puces">${plusieurs ? S.map((s, i) => `<span class="tv-puce">${pastille(i)}${esc(court(s, S))}<button type="button" data-tv="retirer" data-i="${i}" aria-label="Retirer ${esc(court(s, S))}">×</button></span>`).join('') : ''}${this.o.ajouter && S.length < T.MAX ? `<button type="button" class="tv-puce tv-plus" data-tv="ajouter">+ ${plusieurs ? 'Ajouter' : 'Comparer à une autre sortie'}</button>` : ''}</div>` : '';
      const choix = !carte ? '' : `<div class="tv-seg" role="group" aria-label="Couleur de la trace">${[['vitesse', 'Couleur par vitesse'], ['sortie', plusieurs ? 'Une par sortie' : 'Une seule couleur']].map(([k, n]) => `<button type="button" data-tv="mode" data-v="${k}" aria-pressed="${par === k}">${n}</button>`).join('')}</div>`;
      const legende = carte && par === 'vitesse' ? `<div class="tv-leg"><span>${bg ? 'STW' : 'Vitesse sur le fond'} en nds</span>${T.CLASSES.map(c => `<span><i style="background:${c[1]}"></i>${c[2]}</span>`).join('')}</div>` : '';
      const max = Math.floor(this.duree() / 1000);
      this.o.panneau.innerHTML = `<div class="tv">${puces}${choix}${legende}
        <div class="tv-temps"><input type="range" data-tv="temps" min="0" max="${max}" step="5" value="${Math.round(this.t / 1000)}" aria-label="Temps depuis le départ"><b data-tv-t></b></div>
        <p class="tv-note">${plusieurs ? 'Chaque point montre la position au même temps depuis le départ.' : carte ? 'Fais glisser, ou touche la trace, pour lire les mesures à cet instant.' : 'Fais glisser pour lire les mesures à cet instant.'}</p>
        <div data-tv-m></div>${this.blocConditions()}</div>`;
      this.instant();
    }
    toucher(ll) {
      let best = null; for (const s of this.sorties.filter(tracee)) { const p = T.instantPres(s, ll.lat, ll.lng); if (!best || p.m < best.m) best = { m: p.m, dt: p.t - s.pts[0][0] }; }
      if (!best) return;
      this.t = best.dt; const r = this.o.panneau.querySelector('[data-tv=temps]'); if (r) r.value = Math.round(this.t / 1000);
      this.instant();
    }
    // tout ce qui change avec le curseur, et rien d'autre
    instant() {
      const S = this.sorties, P = this.o.panneau, el = P.querySelector('[data-tv-m]'); if (!el) return;
      this.points.clearLayers();
      const lues = S.map((s, i) => {
        const t = debut(s) + this.t; if (!tracee(s)) return t > fin(s) + 5000 ? null : T.mesuresA(s, t, MESURES);
        const p = T.positionA(s, Math.min(t, this.t >= this.duree() - 5000 && S.length === 1 ? s.pts[s.pts.length - 1][0] : t)); if (!p) return null;
        L().circleMarker(p, { radius: 8, color: '#FFFFFF', weight: 3, fillColor: T.COULEURS[i], fillOpacity: 1, interactive: false }).addTo(this.points);
        const m = T.mesuresA(s, t, MESURES); if (m.sog == null) m.sog = T.vitesseGps(s, Math.min(t, s.pts[s.pts.length - 1][0])); return m;
      });
      P.querySelector('[data-tv-t]').textContent = depuis(this.t) + (S.length === 1 ? ' · ' + heure(debut(S[0]) + this.t) : '');
      const nds = x => x == null ? '–' : fr(x, 1) + ' <small>nds</small>';
      if (S.length === 1) {
        const m = lues[0] || {}, c = (n, v) => `<div class="tv-case"><span>${n}</span><b>${v}</b></div>`;
        el.innerHTML = `<div class="tv-cases">${c('STW', nds(m.stw))}${c('SOG', nds(m.sog))}${c('Cap', m.heading == null ? '–' : Math.round(m.heading) + '°')}${c('TWS', nds(m.tws))}${c('TWA', angle(m.twa))}${c('Gîte', m.xdr_heel == null ? '–' : fr(Math.abs(m.xdr_heel), 0) + '°')}</div>${T.aDesReleves(S[0]) ? '' : '<p class="tv-note">Sortie sans relevés du B&amp;G : la vitesse vient du GPS de l’iPhone.</p>'}`;
        return;
      }
      el.innerHTML = `<table class="tv-tab"><thead><tr><th scope="col">Sortie</th><th scope="col">STW</th><th scope="col">SOG</th><th scope="col">TWS</th><th scope="col">TWA</th></tr></thead><tbody>${S.map((s, i) => `<tr><th scope="row"><i class="tv-pt" style="background:${T.COULEURS[i]}"></i>${esc(court(s, S))}</th>${lues[i] ? `<td>${fr(lues[i].stw, 1)}</td><td>${fr(lues[i].sog, 1)}</td><td>${fr(lues[i].tws, 1)}</td><td>${angle(lues[i].twa)}</td>` : '<td colspan="4" class="tv-fini">Sortie terminée</td>'}</tr>`).join('')}</tbody></table>`;
    }
    blocConditions() {
      const S = this.sorties, C = this.conditions || []; if (!S.some(T.aDesReleves)) return '';
      const titre = '<h3 class="tv-titre">Mêmes conditions</h3>';
      if (!C.length) return S.length > 1 ? titre + '<p class="tv-note">Aucune force de vent ni allure communes, tenues trois minutes au moins.</p>' : '';
      const voil = s => { const v = s.voilure || {}, l = [v.ris != null ? (+v.ris ? v.ris + ' ris' : 'grand-voile pleine') : '', v.genois ? (v.genois === 'roule' ? 'génois roulé' : 'génois déroulé') : ''].filter(Boolean).join(', '); return l || 'voilure non notée'; };
      return titre + '<p class="tv-note">STW moyenne sur les minutes stables, à force de vent et angle proches.</p>' + C.map(c => {
        const max = c.lignes[0].stw;
        return `<div class="tv-cond"><b>TWA ${c.twa[0]}-${c.twa[1]}° · TWS ${c.tws[0]}-${c.tws[1]} nds</b>${c.lignes.map(l => `<div class="tv-l"><span><i class="tv-pt" style="background:${T.COULEURS[l.i]}"></i>${S.length > 1 ? esc(court(S[l.i], S)) + ', ' : ''}${l.bord === 'tribord' ? 'tribord' : 'bâbord'} amures</span><b>${fr(l.stw, 1)} nds</b><em><i style="width:${Math.round(l.stw / max * 100)}%;background:${T.COULEURS[l.i]}"></i></em><small>${l.minutes} min · TWS ${fr(l.tws, 1)} nds · ${esc(voil(S[l.i]))}</small></div>`).join('')}</div>`; }).join('');
    }
  }
  root.TracesVue = { Vue, esc, court };
})(typeof self !== 'undefined' ? self : this);

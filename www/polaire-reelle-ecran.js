/* Fenêtre « Polaire réelle » de l'onglet Bateau (O'Tacquet et Bord) : la polaire accumulée sortie après sortie, avec sa confiance case par case,
   comme l'écran « Polaire réelle » de la console du Mac. Ce fichier ne contient que l'affichage. Le calcul (window.PolaireReelle) et les repères
   du bord (window.OT_REPERES) viennent du dépôt privé, copiés à la compilation dans www/moteur/ (jamais publiés) ; sans eux, la fenêtre n'existe pas.
   Sur iPhone, la grille est couchée : les angles en lignes, les forces de vent en colonnes (décision de Jérémie du 13/12/2026). */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fr = (x, d) => x == null || !isFinite(x) ? '–' : Number(x).toFixed(d == null ? 1 : d).replace('.', ',').replace(/^-/, '−');
  const pc = x => x == null || !isFinite(x) ? '–' : (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(0) + ' %';
  const jour = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
  const BORDS = { babord: 'bâbord amures', tribord: 'tribord amures' };

  // o : bateaux() (ceux affichés dans l'onglet), sorties() (sans relevés), releves(id) → promesse, theme() → 'nuit' | 'jour'
  let o = null;
  const E = { ouvert: false, vue: 'confiance', bord: 'tous', modele: true, cachees: {}, choix: {}, allure: 90, depuis: 'tribord', calc: {}, err: {}, charge: false };
  const PR = () => root.PolaireReelle, REPERES = () => root.OT_REPERES || {};
  const disponible = () => !!(root.PolaireReelle && root.Polaire && root.OT_FLOTTE);

  /* ---------- Calcul : une fois par bateau, refait quand une sortie arrive ---------- */
  async function preparer() {
    if (E.charge) return;
    E.charge = true; let change = false;
    try {
      for (const b of o.bateaux()) {
        const so = o.sorties().filter(s => s.bateau === b.id && !s.hors_polaire), sig = so.map(s => s.id).join();   // hors_polaire : voilure qu'aucun modèle ne représente (spi seul…)
        if ((E.calc[b.id] && E.calc[b.id].sig === sig) || E.err[b.id] === sig) continue;
        try {
          const P = PR(), rel = [];
          for (const s of so) { const r = await o.releves(s.id); if (r) rel.push(Object.assign({ id: s.id }, r)); }
          const L = rel.map(r => P.lignes(r)), F = L.flatMap(l => P.fenetres(l)), lo = P.loch(L.flatMap(l => P.testsLoch(l)));
          E.calc[b.id] = { sig, F, lo, C: P.cases(F), par: {}, al: P.alertes(F, lo, REPERES()[b.id]), bords: P.comparerBords(F, 1), sorties: so.filter(s => rel.some(r => r.id === s.id)),
            minutes: L.reduce((t, l) => t + P.minutes(l), 0), jours: new Set(F.map(f => f.jour)).size };
          delete E.err[b.id];
        } catch (e) { E.err[b.id] = sig; }
        change = true;
      }
    } finally { E.charge = false; }
    if (change && E.ouvert) dessiner();
  }
  const casesDe = c => { const b = E.bord; if (b === 'tous') return c.C; return c.par[b] || (c.par[b] = PR().cases(c.F.filter(f => f.bord === b))); };
  const modeleDe = (id, x) => { const P = root.Polaire.gardee(id), z = (REPERES()[id] || {}).zMat; return P && x.stw != null ? PR().lirePolaire(P, z ? PR().vers10m(x.twsReel, z) : x.twsReel, x.twaReel) : null; };
  const puce = (act, v, on, nom) => `<button type="button" class="fb-puce" data-pr="${act}" data-v="${esc(v)}" aria-pressed="${on}">${nom}</button>`;

  /* ---------- Les blocs, dans l'ordre de la fenêtre ---------- */
  function statut(c) {
    const G = PR().progression(c.C), cell = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<small class="fb-note">${s}</small>` : ''}</div>`;
    return `<div class="fb-cases">${cell('Polaire acquise', G.total + ' %')}${cell('Cases fiables', G.fiables + ' sur ' + G.cases)}${cell('Sorties', c.sorties.length, `${c.jours} jour${c.jours > 1 ? 's' : ''}, ${fr(c.F.length * PR().REGLES.pas_s / 60, 0)} min stables`)}</div>`;
  }
  // grille couchée : une ligne par angle (TWA), une colonne par force de vent (TWS)
  function grille(b, c) {
    const P = PR(), C = casesDe(c), m = E.choix[b.id];
    const texte = x => { if (E.vue === 'vitesse') return x.stw != null ? fr(x.stw, 1) : ''; if (E.vue === 'ecart') { const mod = x.stw != null ? modeleDe(b.id, x) : null; return mod ? pc(x.stw / mod - 1) : ''; } return x.minutes ? x.score : ''; };
    const coul = x => !x.minutes ? '' : x.score >= 80 ? 'c3' : x.score >= 40 ? 'c2' : 'c1';
    const lignes = P.TWA.map(a => `<span>${a}°</span>` + P.TWS.map(w => { const k = w + '/' + a, x = C[k]; return `<button type="button" class="${coul(x)}${m === k ? ' on' : ''}" data-pr="case" data-b="${esc(b.id)}" data-v="${k}" aria-label="TWS ${w}, TWA ${a}, confiance ${x.score}">${texte(x)}</button>`; }).join('')).join('');
    return `<section class="fb-card"><h3 class="fb-lbl">Empreinte de la polaire</h3>
      <div class="fb-choix">${puce('vue', 'vitesse', E.vue === 'vitesse', 'STW mesurée')}${puce('vue', 'confiance', E.vue === 'confiance', 'Confiance')}${puce('vue', 'ecart', E.vue === 'ecart', 'Écart au modèle')}</div>
      <div class="fb-choix">${puce('bord', 'tous', E.bord === 'tous', 'Les deux bords')}${puce('bord', 'babord', E.bord === 'babord', 'Bâbord amures')}${puce('bord', 'tribord', E.bord === 'tribord', 'Tribord amures')}</div>
      <div class="pr-grille"><span>TWA / TWS</span>${P.TWS.map(w => `<span>${w} nds</span>`).join('')}${lignes}</div>
      <div class="pr-leg"><span><i></i>Rien</span><span><i style="background:var(--conf1)"></i>Moins de 40</span><span><i style="background:var(--conf2)"></i>40 à 79</span><span><i style="background:var(--conf3)"></i>Fiable, 80 et plus</span></div>
      <p class="fb-note">La couleur dit la confiance de la case, pour le choix de bord affiché. Touche une case pour son détail. Vent recalculé sur l'eau avec AWS, AWA et STW. Loch lu tel quel : aucune correction appliquée.</p></section>`;
  }
  function dessin(b, c) {
    const Po = root.Polaire, P = Po.gardee(b.id), C = casesDe(c);
    const vents = PR().TWS.filter(w => PR().TWA.some(a => C[w + '/' + a].minutes >= 2)), v = vents.length ? vents : [10];
    const F = c.F.filter(f => !E.cachees[f.sortie] && (E.bord === 'tous' || f.bord === E.bord));
    const me = bd => Po.pointsMesures(F.filter(f => f.bord === bd)).map(m => Object.assign(m, { forme: bd === 'babord' ? 'rond' : 'carre', nom: BORDS[bd] }));
    const series = E.modele && P ? [{ nom: esc(b.nom), mod: P }] : [];
    const sorties = c.sorties.map(s => `<button type="button" class="fb-puce" data-pr="sortie" data-v="${esc(s.id)}" aria-pressed="${!E.cachees[s.id]}">${esc(s.nom)}<small>${esc(jour(s.debut))}</small></button>`).join('');
    const leg = [series.length ? `Courbes : modèle V${esc(P.version)}, ${v.join(', ')} nds` : '', 'Rond : bâbord amures', 'Carré : tribord amures'].filter(Boolean).map(t => `<span>${t}</span>`).join('');
    return `<section class="fb-card"><h3 class="fb-lbl">Mesuré et modèle</h3>
      <div class="fb-choix">${P ? puce('modele', '', E.modele, 'Courbes du modèle') : '<span class="fb-gris">Pas de polaire du modèle pour ce bateau.</span>'}</div>
      <div class="fb-choix" role="group" aria-label="Sorties affichées"><span class="fb-note">Sorties</span>${puce('toutes', b.id, c.sorties.every(s => !E.cachees[s.id]), 'Toutes')}${sorties}</div>
      ${Po.dessin({ series, vents: v, mesures: me('babord').concat(me('tribord')), theme: o.theme() })}
      <div class="fb-legende">${leg}</div>
      <p class="fb-note">Les puces des sorties choisissent les points du dessin ; la grille compte toujours toutes les sorties. Au toucher long, chaque courbe et chaque point donnent leur valeur.</p></section>`;
  }
  function detailCase(b, c) {
    const C = casesDe(c), k = E.choix[b.id] || Object.keys(C).reduce((m, x) => C[x].minutes > C[m].minutes ? x : m), x = C[k], mod = modeleDe(b.id, x);
    const ligne = (l, v) => `<span class="fb-gris">${l}</span><span>${v}</span>`;
    const manque = x.manque.map(m => m.quoi === 'temps' ? `encore ${m.minutes} minutes` : m.quoi === 'bord' ? `${m.minutes} minutes sur ${BORDS[m.bord]}` : m.quoi === 'autre jour' ? 'un autre jour de navigation' : `plus de précision (aujourd'hui ± ${fr(m.plusOuMoins, 2)} nd)`).join(', ');
    return `<section class="fb-card"><h3 class="fb-lbl">TWS ${k.split('/')[0]} nds, TWA ${k.split('/')[1]}°</h3><div class="pr-infos">
      ${ligne('Confiance', x.score + ' sur 100')}${ligne('Mesuré', `${fr(x.minutes, 1)} min : ${fr(x.parBord.babord, 1)} bâbord amures, ${fr(x.parBord.tribord, 1)} tribord amures`)}
      ${x.stw != null ? ligne('STW médiane', `${fr(x.stw, 2)} nds (de ${fr(x.intervalle.bas, 2)} à ${fr(x.intervalle.haut, 2)})`) + ligne('10 % meilleurs', `${fr(x.stw90, 2)} nds`) + ligne('Par bord', `${fr(x.stw_babord, 2)} bâbord amures, ${fr(x.stw_tribord, 2)} tribord amures`) + ligne('Gîte lue', `${fr(x.gite, 1)}°`) : ''}
      ${mod ? ligne('Modèle', `${fr(mod, 2)} nds, écart ${pc(x.stw / mod - 1)} ; 10 % meilleurs ${pc(x.stw90 / mod - 1)}`) : ''}
      ${ligne('Il manque', manque || 'rien')}</div></section>`;
  }
  function prochaines(c) {
    const sg = E.depuis === 'tribord' ? 1 : -1;
    const l = PR().TWS.map(w => { const g = PR().prochaineMesure(c.C, w, sg * E.allure); return `<li><b>Par ${w} nds</b><small>${g.consigne ? esc(g.consigne) + ', ' + BORDS[g.bord] : esc(g.rien)}</small></li>`; }).join('');
    return `<section class="fb-card"><h3 class="fb-lbl">Prochaines mesures</h3><div class="fb-choix">${[[50, 'Depuis le près'], [90, 'Depuis le travers'], [130, 'Depuis le largue']].map(([a, n]) => puce('allure', a, E.allure === a, n)).join('')}</div><div class="fb-choix">${puce('depuis', 'babord', E.depuis === 'babord', 'Bâbord amures')}${puce('depuis', 'tribord', E.depuis === 'tribord', 'Tribord amures')}</div><ol class="pr-liste">${l}</ol><p class="fb-note">L'angle le plus proche qui apporte le plus. Jamais au-delà de TWA 160°. La sécurité et le plaisir de naviguer passent avant.</p></section>`;
  }
  function alertes(c) {
    const l = c.al.alertes.map(a => {
      if (a.genre === 'loch') return `<li><b>Loch</b><small>${esc(a.texte)} (${esc(a.source)}), mais les ${a.tests} changements de bord exploitables donnent un coefficient de ${fr(a.mesure, 2)}, soit ${pc(a.ecart)} : le loch lirait trop bas. Aucune correction appliquée : à vérifier par un aller-retour sur la même ligne.</small></li>`;
      if (a.genre === 'vitesse') return `<li><b>${esc(a.texte)}</b><small>${esc(a.source)}. Mesuré : ${fr(a.mesure, 2)} nds sur ${fr(a.minutes, 0)} minutes, soit ${pc(a.ecart)}. Il y a peut-être un problème quelque part.</small></li>`;
      const pire = a.cases.reduce((m, x) => Math.abs(x.ecart) > Math.abs(m.ecart) ? x : m);
      return `<li><b>${pire.ecart < 0 ? 'Tribord amures plus lent que bâbord amures' : 'Bâbord amures plus lent que tribord amures'}</b><small>Jusqu'à ${pc(Math.abs(pire.ecart) * -1)} à TWA ${pire.twa[0]}-${pire.twa[1]}° : ${fr(pire.babord.stw, 2)} nds bâbord amures, ${fr(pire.tribord.stw, 2)} nds tribord amures. Observé aussi à bord, à réglages égaux ; pas d'explication pour l'instant.</small></li>`;
    }).join('');
    const att = c.al.attente.map(a => `<li class="fb-gris">${esc(a.texte)}<small>${esc(a.source)}. Pas encore assez mesuré : ${fr(a.minutes, 0)} minute sur les 5 demandées.</small></li>`).join('');
    return l || att ? `<section class="fb-card"><h3 class="fb-lbl">À vérifier : loin des estimations</h3><ol class="pr-liste">${l}${att}</ol><p class="fb-note">Les estimations passent après les mesures. Ces écarts sont signalés, jamais corrigés.</p></section>` : '';
  }
  function tableBords(c) {
    if (!c.bords.length) return '';
    return `<section class="fb-card"><h3 class="fb-lbl">Les deux bords à angle égal</h3><div class="fb-tab"><table class="fb-num" style="min-width:340px"><thead><tr><th scope="col">TWA</th><th scope="col">TWS</th><th scope="col">Bâbord amures</th><th scope="col">Tribord amures</th><th scope="col">Écart de tribord</th></tr></thead><tbody>${c.bords.map(x => `<tr><td>${x.twa[0]}-${x.twa[1]}°</td><td>${x.tws[0]}-${x.tws[1]} nds</td><td>${fr(x.babord.stw, 2)} nds<small>${fr(x.babord.minutes, 1)} min</small></td><td>${fr(x.tribord.stw, 2)} nds<small>${fr(x.tribord.minutes, 1)} min</small></td><td>${pc(x.ecart)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function bloc(b) {
    const c = E.calc[b.id], h = `<h2 class="fb-nom">${esc(b.nom)}<small>${esc(b.modele || '')}</small></h2>`;
    if (!c) return `${h}<div class="fb-card"><p class="fb-gris">${E.err[b.id] != null ? 'Relevés illisibles : le service ne répond pas.' : 'Lecture des relevés des sorties…'}</p>${E.err[b.id] != null ? '<button type="button" class="fb-puce" data-pr="reessayer">Réessayer</button>' : ''}</div>`;
    if (!c.sorties.length) return `${h}<div class="fb-card"><p class="fb-gris">Aucune sortie reçue pour ce bateau : la polaire se remplira à la première.</p></div>`;
    return `${h}${statut(c)}${grille(b, c)}${detailCase(b, c)}${dessin(b, c)}${prochaines(c)}${alertes(c)}${tableBords(c)}`;
  }

  function dessiner() {
    if (!E.ouvert || !o) return;
    const corps = $('pr-corps'), haut = corps.scrollTop;
    corps.innerHTML = `<div class="fb">${o.bateaux().map(bloc).join('')}</div>`;
    corps.scrollTop = haut;
    preparer();
  }
  function ouvrir() { E.ouvert = true; $('pr-fen').hidden = false; $('pr-corps').scrollTop = 0; dessiner(); }
  function fermer() { E.ouvert = false; $('pr-fen').hidden = true; }

  const GESTES = {
    vue(el) { E.vue = el.dataset.v; },
    bord(el) { E.bord = el.dataset.v; },
    modele() { E.modele = !E.modele; },
    sortie(el) { const id = el.dataset.v; if (E.cachees[id]) delete E.cachees[id]; else E.cachees[id] = true; },
    toutes(el) { const l = (E.calc[el.dataset.v] || { sorties: [] }).sorties, toutes = l.every(s => !E.cachees[s.id]); for (const s of l) { if (toutes) E.cachees[s.id] = true; else delete E.cachees[s.id]; } },
    case(el) { E.choix[el.dataset.b] = el.dataset.v; },
    allure(el) { E.allure = Number(el.dataset.v); },
    depuis(el) { E.depuis = el.dataset.v; },
    reessayer() { E.err = {}; }
  };
  function start(c) {
    if (!disponible() || !$('pr-fen')) return false;
    o = c;
    $('b-pr').hidden = false;
    $('b-pr').onclick = ouvrir;
    $('pr-fermer').onclick = fermer;
    $('pr-corps').addEventListener('click', e => { const el = e.target.closest('[data-pr]'); if (!el || !GESTES[el.dataset.pr]) return; GESTES[el.dataset.pr](el); dessiner(); });
    if (root.matchMedia) root.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', dessiner);   // la polaire change de teintes avec l'iPhone
    return true;
  }
  root.PolaireReelleEcran = { start, dessiner, ouvrir, fermer };
})(typeof self !== 'undefined' ? self : this);

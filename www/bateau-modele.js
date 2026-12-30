/* Tableau « bateau contre modèle » (demande de Jérémie du 30/12/2026, sur maquette) : par force de vent et par allure, la STW et la gîte du bateau face à celles du modèle,
   dans « Analyse de Claude », console et O'Tacquet. Ce fichier ne contient que l'affichage. Le calcul (window.ComparaisonModele) vient du dépôt privé, copié à la compilation,
   jamais publié ; sans lui, pas de tableau. */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ORDRE = ['près', 'bon plein', 'travers', 'largue', 'portant'], MINUTES = 5;   // du près au portant ; en dessous de 5 minutes, arrondies comme à l'affichage et dans le compte rendu, une allure ne dit presque rien
  const rang = c => { const i = ORDRE.indexOf(c.allure); return i < 0 ? ORDRE.length : i; }, maj = t => t.charAt(0).toUpperCase() + t.slice(1);
  const nb = (x, d, u) => x == null || !isFinite(x) ? '–' : (x < 0 && +x.toFixed(d) ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',') + (u || '');
  const vent = ([a, b]) => a <= 0 ? 'Vent jusqu’à ' + b + ' nœuds' : b >= 60 ? 'Vent de plus de ' + a + ' nœuds' : 'Vent de ' + a + ' à ' + b + ' nœuds';
  // l'écart et sa barre. Bateau plus rapide que le modèle : autre couleur, et c'est écrit, pour ne pas le lire comme un retard
  function ecart(x) {
    if (x == null || !isFinite(x)) return '–';
    const n = Math.round(x * 100), barre = n ? `<i class="bm-barre${n > 0 ? ' plus' : ''}" style="width:${Math.min(100, Math.round(Math.abs(n) * 1.8))}%"></i>` : '';
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %' + barre + (n > 0 ? '<small>plus rapide</small>' : '');
  }
  const deux = (a, b) => `<b>${a}</b><small>${b}</small>`;
  // etroit : la mise en page de l'iPhone, quatre colonnes, la valeur du modèle sous celle du bateau
  function tableau(r, etroit) {
    const C = ((r && r.cases) || []).filter(c => Math.round(c.minutes) >= MINUTES), G = {}; if (!C.length) return '';
    for (const c of C) (G[c.vent.join('-')] = G[c.vent.join('-')] || []).push(c);
    const tete = etroit
      ? '<tr><th scope="col" class="bm-a">Allure</th><th scope="col">STW<small>bateau / modèle</small></th><th scope="col" class="bm-e">Écart</th><th scope="col">Gîte<small>bateau / modèle</small></th></tr>'
      : '<tr><td class="bm-a"></td><td class="bm-m"></td><th scope="colgroup" colspan="3" class="bm-g">STW, en nœuds</th><th scope="colgroup" colspan="2" class="bm-g">Gîte</th></tr><tr><th scope="col">Allure</th><th scope="col">Minutes</th><th scope="col">Bateau</th><th scope="col">Modèle</th><th scope="col" class="bm-e">Écart</th><th scope="col">Bateau</th><th scope="col">Modèle</th></tr>';
    const ligne = c => {
      const n = Math.round(c.minutes), nom = esc(maj(String(c.allure))), v = [nb(c.stw, 2), nb(c.modele, 2), nb(c.gite, 1, '°'), nb(c.giteModele, 1, '°')];
      return etroit ? `<tr><th scope="row">${nom}<small>${n} minutes</small></th><td>${deux(v[0], v[1])}</td><td>${ecart(c.ecart)}</td><td>${deux(v[2], v[3])}</td></tr>`
        : `<tr><th scope="row">${nom}</th><td class="bm-gris">${n}</td><td><b>${v[0]}</b></td><td class="bm-gris">${v[1]}</td><td>${ecart(c.ecart)}</td><td><b>${v[2]}</b></td><td class="bm-gris">${v[3]}</td></tr>`;
    };
    const corps = Object.values(G).sort((a, b) => a[0].vent[0] - b[0].vent[0]).map(l => `<tbody><tr><th scope="rowgroup" colspan="${etroit ? 4 : 7}" class="bm-vent">${esc(vent(l[0].vent))}</th></tr>${l.sort((a, b) => rang(a) - rang(b)).map(ligne).join('')}</tbody>`).join('');
    return `<table class="bm${etroit ? ' etroit' : ''}" aria-label="Le bateau et le modèle, par force de vent et par allure"><thead>${tete}</thead>${corps}</table>`;
  }
  // s : la sortie avec ses relevés (ins_keys, ins). Hors polaire, sans relevé ou sans allure assez longue : rien, le texte seul. Calculé une fois par sortie.
  const vus = new WeakMap(), disponible = () => !!(root.ComparaisonModele && root.Polaire);
  const comparer = s => { const p = root.Polaire.gardee(s.bateau); return p && root.ComparaisonModele.comparer(s, p, (root.OT_REPERES || {})[s.bateau]); };   // la polaire gardée de la version en cours du simulateur
  function html(s, etroit) {
    if (!s || s.hors_polaire || !Array.isArray(s.ins) || !s.ins.length || !disponible()) return '';
    if (!vus.has(s.ins)) { let r = null; try { r = comparer(s); } catch (e) { console.warn('Tableau bateau contre modèle : ' + (e && e.message)); } vus.set(s.ins, r); }
    return tableau(vus.get(s.ins), etroit);
  }
  root.BateauModele = { disponible, html, tableau };
})(typeof self !== 'undefined' ? self : this);

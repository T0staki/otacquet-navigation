/* Bloc « Apport à la polaire » (demande de Jérémie du 29/12/2026) : ce qu'une sortie ajoute à la polaire réelle de son bateau, sous son déroulé dans la console,
   au-dessus de l'analyse de Claude dans O'Tacquet. Ce fichier ne contient que la lecture des relevés et l'affichage, partagés par les deux. Le calcul (window.PolaireReelle)
   vient du dépôt privé, copié à la compilation, jamais publié ; sans lui, le bloc n'existe pas. */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NOMBRES = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'], BORDS = { babord: 'bâbord amures', tribord: 'tribord amures' };
  const maj = t => t.charAt(0).toUpperCase() + t.slice(1), plage = l => l[0] === l[1] ? l[0] : l[0] + ' à ' + l[1], disponible = () => !!(root.PolaireReelle && root.PolaireReelle.apport);

  const ILLISIBLES = 'Relevés pas encore lus sur cet appareil : le réseau manque ou le service ne répond pas. Les chiffres s’afficheront dès qu’ils seront arrivés.';   // la même phrase sur la fiche du bateau
  // o : sorties() (toutes, sans relevés), releves(id) → promesse. Un calcul par sortie, refait seulement si une sortie plus ancienne du même bateau arrive ou change.
  function lecteur(o) {
    const lus = {}, encours = {}, temps = s => new Date(s.debut).getTime();
    const cle = s => [s.id, s.hors_polaire || ''].concat(avant(s).map(x => x.id)).join('|');
    const avant = s => s.hors_polaire ? [] : o.sorties().filter(x => x.id !== s.id && x.bateau === s.bateau && !x.hors_polaire && temps(x) < temps(s));
    async function preparer(id) {   // vrai si l'affichage est à refaire
      const s = o.sorties().find(x => x.id === id); if (!s || !disponible()) return false;
      const k = cle(s), l = lus[id];
      if (encours[id] === k || (l && l.cle === k && (l.apport || Date.now() - l.le < 30000))) return false;   // relevés illisibles : nouvel essai après 30 s
      encours[id] = k;
      try {
        const S = await Promise.all([s].concat(avant(s)).map(async x => { const r = await o.releves(x.id); if (!r) throw new Error('relevés absents'); return Object.assign({}, x, r); }));   // une seule qui manque fausserait l'avant et l'après : pas de chiffres
        lus[id] = { cle: k, apport: root.PolaireReelle.apport(S, id) };
      } catch (e) { lus[id] = { cle: k, erreur: true, le: Date.now() }; }
      finally { delete encours[id]; }
      return true;
    }
    return { preparer, manque: id => !!(lus[id] && lus[id].erreur), html: (id, injoignable) => { const s = o.sorties().find(x => x.id === id); return html(lus[id] || { erreur: !s && injoignable }, s && s.hors_polaire); } };
  }

  const PLUS = { 'autre jour': () => 'un autre jour de navigation', temps: m => min(m.minutes) + ' au total', bord: m => min(m.minutes) + ' ' + BORDS[m.bord], 'précision': () => 'des mesures plus régulières' };
  function aFaire(f) {
    if (!f) return 'Rien de précis : toutes les cases déjà mesurées sont fiables.';
    const ou = 'TWA ' + plage(f.twa) + '°, par ' + plage(f.tws) + ' nœuds';
    if (f.bord) return maj(BORDS[f.bord]) + ', ' + ou + ' : il manque ce bord à ' + (NOMBRES[f.cases] || f.cases) + (f.cases > 1 ? ' cases déjà bien avancées.' : ' case déjà bien avancée.');
    const l = f.manque.map(m => PLUS[m.quoi](m)); return ou + ' : c’est la case la plus avancée. Il lui manque ' + (l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : l[0]) + '.';
  }
  const RIEN = {
    'hors polaire': (a, r) => 'Cette sortie ne compte pas dans la polaire : ' + r + '.',
    'sans relevé': () => 'Cette sortie n’a aucun relevé du B&G : elle n’apporte rien à la polaire.',
    'sans vent apparent': () => 'Le vent apparent (AWS et AWA) ou la STW manquent dans les relevés : sans eux, cette sortie n’apporte rien à la polaire.',
    'à quai': () => 'Le bateau est resté à quai ou presque arrêté : cette sortie n’apporte rien à la polaire.',
    'jamais stable': a => 'Aucun passage assez stable en ' + min(a.enregistrees) + ' : cette sortie n’apporte rien à la polaire.',
    'hors grille': a => min(a.minutes) + ' stables, mais avec un vent ou un angle hors de la grille : cette sortie n’apporte rien à la polaire.'
  };
  const min = x => Math.round(x) + (Math.round(x) > 1 ? ' minutes' : ' minute');
  // la grille : les angles en lignes, les forces de vent en colonnes, la confiance après la sortie
  function grille(a) {
    const C = Object.values(a.cases), W = [...new Set(C.map(c => c.tws))].sort((x, y) => x - y), A = [...new Set(C.map(c => c.twa))].sort((x, y) => x - y);
    const cl = { fiable: 'f', enrichie: 'e' }, dit = { fiable: ', devenue fiable', enrichie: ', enrichie' };
    const cellule = c => `<td class="${cl[c.etat] || ''}" aria-label="TWS ${c.tws}, TWA ${c.twa}, confiance ${c.apres}${dit[c.etat] || ''}">${c.apres || ''}</td>`;
    return `<table class="ap-grille"><thead><tr><th scope="col">TWA</th>${W.map(w => `<th scope="col">${w} nds</th>`).join('')}</tr></thead><tbody>${A.map(t => `<tr><th scope="row">${t}°</th>${W.map(w => cellule(a.cases[w + '/' + t])).join('')}</tr>`).join('')}</tbody></table>
      <div class="ap-leg"><span><i class="f"></i>Devenue fiable ce jour-là</span><span><i class="e"></i>Enrichie ce jour-là</span><span><i></i>Inchangée</span></div>`;
  }
  function html(l, raison) {
    const a = l.apport;
    if (!a) return `<p class="ap-note">${l.erreur ? ILLISIBLES : 'Lecture des relevés…'}</p>`;
    if (a.rien) return `<p>${esc(RIEN[a.rien](a, String(raison || '').replace(/[.\s]+$/, '')))}</p>`;
    const plus = a.apres.fiables - a.avant.fiables, cas = (n, v, s) => `<div><span>${n}</span><b>${v}</b><span>${s}</span></div>`;
    return `<div class="apport"><div class="ap-cas">${cas('Minutes utiles', Math.round(a.minutes), 'sur ' + Math.round(a.enregistrees) + ' enregistrées')}${cas('Polaire acquise', `${a.avant.total} → ${a.apres.total} %`, a.enrichies + (a.enrichies > 1 ? ' cases enrichies' : ' case enrichie'))}${cas('Cases fiables', `${a.avant.fiables} → ${a.apres.fiables}`, plus > 0 ? plus + ' de plus' : plus < 0 ? -plus + ' de moins' : 'aucune de plus')}</div>
      <div class="ap-deux"><div>${grille(a)}</div><div><h4>Devenues fiables (confiance sur 100)</h4>${a.fiables.length ? a.fiables.map(c => `<div class="ap-l"><span>TWS ${c.tws}, TWA ${c.twa}°</span><span>${c.avant} → ${c.apres}</span></div>`).join('') : '<p>Aucune case cette fois.</p>'}
      <h4>À faire la prochaine fois</h4><p>${esc(aFaire(a.aFaire))}</p></div></div></div>`;
  }
  root.ApportPolaire = { disponible, lecteur, html, ILLISIBLES };
})(typeof self !== 'undefined' ? self : this);

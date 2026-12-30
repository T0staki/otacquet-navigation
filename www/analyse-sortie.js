/* « Apport à la polaire » et « Analyse de Claude » d'une sortie : l'affichage partagé par l'écran Sortie d'O'Tacquet et de Bord, le Carnet d'O'Tacquet et la console du Mac
   (demande de Jérémie du 30/12/2026 : le même rendu partout). Aucun calcul ici : apport-polaire.js et bateau-modele.js font les deux blocs chiffrés. */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VERDICT = { valide: 'Valable', a_refaire: 'À refaire', a_completer: 'À compléter' }, ATTENTE = 'En attente de l’avis de Claude.';
  const texte = t => '<p class="an-texte">' + esc(t) + '</p>', suite = v => v.prochaines ? '<div class="an-suite"><span class="label an-titre">Prochaines étapes</span>' + texte(v.prochaines) + '</div>' : '';
  // v : l'avis (verdict, message, pour_jeremie, prochaines) ; tableau : « bateau contre modèle », ou sa place, sous le verdict et au-dessus du texte
  const corps = (v, tableau) => '<b class="an-verdict">' + esc(VERDICT[v.verdict] || v.verdict) + '</b>' + (tableau || '') + texte(v.pour_jeremie || v.message) + suite(v);

  /* Les deux blocs chiffrés d'une sortie, posés dans un écran de l'iPhone ; seuls ces blocs sont redessinés, le reste de l'écran ne bouge pas.
     o : ecran (« carnet » ou « sortie »), id de la sortie, apport et modele (leurs places, ou null), ici() : l'écran montre-t-il encore cette sortie, refaire() : reposer les blocs dans les places du moment. */
  let AP = null; const ecrans = {}, refaire = id => { for (const x of Object.values(ecrans)) if (x.id === id && x.ici()) x.refaire(); };   // le calcul finit pour tout écran qui montre cette sortie, même rouverte entre-temps
  function blocs(o) {
    ecrans[o.ecran] = o;
    const B = root.BateauEcran, A = root.ApportPolaire, M = root.BateauModele, id = o.id, mettre = (el, h) => { if (el) { el.innerHTML = h; el.hidden = !h; } };
    if (!id || !B || !B.sorties || (B.lues() && !B.sorties().some(s => s.id === id))) { mettre(o.apport, ''); mettre(o.modele, ''); return; }   // effacée du service, téléphone retiré : pas de bloc
    // relevés illisibles : le texte seul, et l'apport au-dessus réessaie
    if (!M || !M.disponible()) mettre(o.modele, '');
    else if (o.modele) B.releves(id).then(r => { const s = B.sorties().find(x => x.id === id); if (o.ici()) mettre(o.modele, s && r ? M.html(Object.assign({}, s, r), true) : ''); }, () => {});
    if (!A || !A.disponible()) { mettre(o.apport, ''); return; }
    AP = AP || A.lecteur({ sorties: B.sorties, releves: B.releves });
    mettre(o.apport, '<span class="label">Apport à la polaire</span>' + AP.html(id, B.lues() === false));
    AP.preparer(id).then(c => { if (!c) return; refaire(id); if (AP.manque(id)) setTimeout(() => refaire(id), 31000); });   // sans réseau : réessayé tant que l'écran est ouvert
  }
  root.AnalyseSortie = { VERDICT, ATTENTE, texte, suite, corps, blocs };
})(typeof self !== 'undefined' ? self : this);

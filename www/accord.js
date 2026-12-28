/* L'accord d'envoi, unique et donné sur ce téléphone (décision de Jérémie, 28/12/2026) : relevés du B&G, suivi en direct et traces partent seuls,
   donc seulement après un « oui » à la question du Journal. Sans réponse, ou après un « non », tout attend sur le téléphone. Le verrou lui-même est dans
   Service.appel (carnet.js) : aucun envoi vers ces trois tables sans donne(). Notes, photos et réponses aux tâches partent par un geste : pas concernées.
   VERSION : à augmenter dès que l'accord porte sur plus de choses ; un ancien « oui » ne vaut alors plus, et la question est reposée. */
(function (root) {
  'use strict';
  const VERSION = 2, CLE = 'accord-envoi', DEJA = 'envoi-deja', VU = 'accord-envoi-vu';   // version 1 : « traces-envoi », les traces seules
  const S = () => root.localStorage;
  const lire = k => { try { return S().getItem(k); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { if (v == null) S().removeItem(k); else S().setItem(k, v); } catch (e) {} };
  let dit = null;   // la réponse de cette ouverture : elle vaut même si le téléphone n'a pas pu l'écrire
  // « oui », « non », ou rien : pas encore répondu à cette question-ci
  function choix() {
    if (dit) return dit;
    try { const a = JSON.parse(lire(CLE) || 'null'); return a && a.version === VERSION && (a.choix === 'oui' || a.choix === 'non') ? a.choix : null; } catch (e) { return null; }
  }
  const donne = () => choix() === 'oui';
  function choisir(v) {
    dit = v === 'oui' ? 'oui' : 'non'; ecrire(CLE, null);   // l'ancienne réponse d'abord : un « oui » ne survit pas à un « non » mal écrit
    ecrire(CLE, JSON.stringify({ version: VERSION, choix: dit, le: new Date().toISOString() })); ecrire('traces-envoi', null);
  }
  // quelque chose est-il déjà parti de ce téléphone, même d'une sortie supprimée depuis ? Avant cette version, relevés et suivi partaient seuls : un téléphone déjà connu du service en a sans doute envoyé
  const deja = () => lire(DEJA) === '1', parti = () => { if (!deja()) ecrire(DEJA, '1'); };
  function premierPassage(connu) { if (lire(VU)) return; ecrire(VU, '1'); if (connu) parti(); }

  const n2 = n => n > 1 ? n + ' sorties' : 'une sortie';
  const P = t => '<p class="note">' + t + '</p>', LIEN = '<button class="lien" data-donnees="log">Tes données : ce qui part, qui le lit, comment l’effacer</button>';
  /* la carte du Journal. o : { attente : sorties dont quelque chose partirait ou reste à envoyer, envoyees et total : traces, valide : false si le téléphone n'est pas validé } */
  const insecables = h => h.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');   // pas de « : » seul en début de ligne
  const carte = o => insecables(dessin(o));
  function dessin(o) {
    const c = choix(), n = o.attente;
    if (c === 'oui') return '<div class="card" id="tr-choix"><b>Tes sorties partent au service du bateau</b>' +
      P('Relevés du B&amp;G, suivi en direct et traces partent seuls. ' + (o.valide === false ? 'Ce téléphone n’est pas encore validé par Jérémie : tout attend ici, et partira dès la validation.' : (o.envoyees > 1 ? o.envoyees + ' traces envoyées sur ' : o.envoyees + ' trace envoyée sur ') + o.total + (n ? ', ' + n2(n) + ' encore à envoyer.' : '.'))) +
      P('Les lisent : Jérémie, les téléphones qu’il a validés, et Claude, l’intelligence artificielle d’Anthropic.') + '<div class="liens"><button class="lien" data-accord="non">Arrêter l’envoi</button>' + LIEN + '</div></div>';
    const titre = !c ? 'Envoyer tes sorties au service du bateau ?' : deja() ? 'Tes prochaines sorties restent sur ce téléphone' : 'Tes sorties restent sur ce téléphone';
    const ici = 'Les sorties gardées sur ce téléphone' + (deja() ? ' et pas encore envoyées' : '') + ' partent aussi, y compris les anciennes : ';
    return '<div class="card" id="tr-choix"><b>' + titre + '</b>' +
      (c && deja() ? P('Ce qui est déjà parti reste dans le service privé : pour le faire effacer, demande à Jérémie.') : '') +
      P('Si tu touches « Envoyer mes sorties », ceci part tout seul :') +
      '<ul class="note"><li>les relevés du B&amp;G : vent, vitesses, cap, route, profondeur, gîte, barre, pilote, voilure, distance et durée ;</li><li>le suivi en direct, toutes les 30 secondes pendant un enregistrement ; dans Bord, le départ est annoncé sur les iPhone qui ont O’Tacquet ;</li><li>tes traces, avec les positions et les heures.</li></ul>' +
      P('Ton nom et celui de la sortie partent avec. ' + ici + (n ? n2(n) + ' à ce jour, puis chaque nouvelle.' : 'aucune pour l’instant, puis chaque nouvelle.')) +
      P('Les lisent : Jérémie, les téléphones qu’il a validés, et Claude, l’intelligence artificielle d’Anthropic.') +
      P('Sans ton accord, tout attend ici et rien ne se perd. Tu peux arrêter à tout moment, mais pas reprendre ce qui est parti : seul Jérémie peut l’effacer. Tes notes et tes photos ne partent que quand tu les envoies.') +
      '<div class="btns">' + (c ? '' : '<button class="btn" data-accord="non">Garder ici</button>') + '<button class="btn main" data-accord="oui"' + (c ? ' style="grid-column:1/-1"' : '') + '>Envoyer mes sorties</button></div><div class="liens">' + LIEN + '</div></div>';
  }
  root.Accord = { VERSION, choix, donne, choisir, deja, parti, premierPassage, carte };
})(typeof self !== 'undefined' ? self : this);

/* Écran d'une sortie, dans O'Tacquet et dans Bord (demande de Jérémie du 30/12/2026) : sous la carte, les courbes et les chiffres, « Apport à la polaire » puis « Analyse de Claude »,
   pour toute sortie connue du service, de ce téléphone ou d'un autre. Lecture seulement. Une seule requête, limitée aux analyses liées à une sortie : celles des notes de bord et des autres
   tâches n'arrivent pas par ici. Les analyses lues sont gardées sur le téléphone, pour rester lisibles sans réseau ; un téléphone retiré dans la console les perd. Site web : rien (pas de service). */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id), LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  let o = null, S = null, avis = [], lus = null, occupe = false, encore = false, tour = 0, le = 0;   // lus : null pas encore, true reçues, false service injoignable ; tour : change quand le téléphone est retiré
  let ouverte = null, relue = null, dessine = null;   // la sortie à l'écran ; relue : la liste du service, relue depuis son ouverture (null pas encore, false service injoignable)

  const ms = t => root.Traces.ms(t), B = () => root.BateauEcran, vue = () => !!ouverte && $('v-trip').classList.contains('on');
  // la sortie du service qui correspond à celle de l'écran : même départ et même téléphone ; pour une sortie d'ici, le départ suffit si l'identité du téléphone a changé
  function idDe(t) {
    if (/^s:/.test(t.id)) return t.sid;
    const l = B().sorties().filter(s => ms(s.debut) === ms(t.start)), qui = t.sid ? t.appareil : root.TracesEcran.uid(), s = l.find(x => x.appareil === qui) || l.find(x => !t.sid || !x.appareil);
    return s ? s.id : null;
  }
  const avisDe = id => avis.filter(a => a.sortie_id === id).flatMap(a => a.verifications || []).sort((x, y) => Date.parse(x.cree_le) - Date.parse(y.cree_le)).pop() || null;

  // sans analyse à montrer : une ligne qui dit pourquoi
  function raison(t, id) {
    const etat = t.sid ? null : root.CarnetEcran.etatSortie(t.id), injoignable = 'Analyse pas encore lue sur ce téléphone : le réseau manque ou le service ne répond pas.', lecture = 'Lecture de l’analyse…';
    if (!id && etat === 'accord') return 'Sortie pas encore envoyée : elle attend ta réponse à la question du Journal.';
    if (!id && etat === 'refus') return 'Sortie pas envoyée : tu as choisi de ne rien envoyer. Pour changer d’avis, ouvre le Journal.';
    if (!id && etat === 'sautee') return 'Sortie pas encore envoyée : nouvel essai quand l’appli aura été fermée puis rouverte.';
    if (S.membre === false) return (id || t.sid || etat !== 'attente' ? 'Analyse indisponible' : 'Sortie pas encore envoyée') + ' : ce téléphone n’est pas validé par Jérémie.';
    if (!id && etat === 'attente') return 'Sortie pas encore envoyée : elle partira dès que le téléphone aura du réseau.';
    if (id) return lus ? root.AnalyseSortie.ATTENTE : lus === null ? lecture : injoignable;
    if (!t.sid && !(t.ins && t.ins.length)) return 'Sortie sans relevés du B&amp;G : pas d’analyse.';
    if (!relue) return relue === null ? lecture : injoignable;
    return t.sid ? 'Aucun relevé du B&amp;G reçu pour cette sortie : pas d’analyse.' : etat === 'envoyee' ? 'Cette sortie n’est plus dans le service : pas d’analyse.' : 'Cette sortie n’est pas dans le service : pas d’analyse.';
  }
  const PLACE = '<div class="card c-apport" id="s-apport" hidden></div><div class="card c-analyse" id="s-analyse"></div>';
  function dessiner() {
    const t = ouverte, place = $('s-analyse'); if (!S || !vue() || !place) return;
    const id = idDe(t), v = id && avisDe(id), A = root.AnalyseSortie;
    const h = '<span class="label">Analyse de Claude</span>' + (v ? A.corps(v, '<div id="s-modele" hidden></div>') : '<p class="note">' + raison(t, id) + '</p>');
    if (h !== dessine) { place.innerHTML = h; dessine = h; }
    A.blocs({ ecran: 'sortie', id, apport: $('s-apport'), modele: v ? $('s-modele') : null, ici: () => ouverte === t && vue(), refaire: dessiner });
  }
  // la sortie ouverte n'a pas encore d'analyse alors qu'elle peut arriver : relue toutes les 30 secondes
  const attendue = () => { if (!vue()) return false; const id = idDe(ouverte); return id ? !avisDe(id) : !ouverte.sid && ['attente', 'envoyee'].includes(root.CarnetEcran.etatSortie(ouverte.id)); };
  async function synchro() {
    if (!S) return; if (occupe) { encore = true; return; }
    occupe = true; const n = tour, t = ouverte;
    try {
      await o.pret; const l = await S.lireAvis();
      if (n === tour) { avis = l; lus = true; le = Date.now(); LS.set('sorties-avis', JSON.stringify(l)); }
      if (t && !idDe(t)) { await B().relire(); if (ouverte === t) relue = true; }   // envoyée depuis la dernière lecture de la liste
    } catch (e) { if (!lus) lus = false; if (ouverte === t && !relue) relue = false; }
    finally { occupe = false; dessiner(); if (encore) { encore = false; synchro(); } }
  }
  // l'écran d'une sortie vient de s'ouvrir (index.html)
  function montrer(t) { ouverte = t; relue = null; dessine = null; dessiner(); if (S && (!idDe(t) || attendue() || Date.now() - le > 30000)) synchro(); }
  // téléphone retiré dans la console (traces-ecran.js) : les analyses partent avec les sorties reçues ; une lecture en cours n'est pas gardée
  function oublier() { if (!S) return; tour++; avis = []; lus = true; LS.set('sorties-avis', '[]'); dessiner(); }

  function start(x) {
    if (!x.service) return;
    o = x; S = x.service; try { const l = JSON.parse(LS.get('sorties-avis') || '[]'); if (Array.isArray(l)) avis = l; } catch (e) {}
    root.addEventListener('online', synchro);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchro(); });
    setInterval(() => { if (document.visibilityState === 'visible' && attendue()) synchro(); }, 30000);
    synchro();
  }
  root.SortieEcran = { start, place: () => S ? PLACE : '', montrer, dessiner, synchro, oublier };
})(typeof self !== 'undefined' ? self : this);

/* Traces dans O'Tacquet et Bord : l'envoi au service privé, la réception des autres téléphones, et le choix des sorties à comparer.
   O'Tacquet reçoit en plus toutes les sorties du bateau, même sans trace (demande de Jérémie, 28/12/2026) : lecture seulement. Bord garde les traces seules.
   Aucune position ne part sans un « oui » donné sur ce téléphone (accord.js, le même pour les relevés et le suivi), ni avant la validation du téléphone dans la console. Un téléphone n'efface
   jamais rien au service : c'est l'administrateur, depuis la console (décision de Jérémie, 28/12/2026). Un téléphone retiré perd les traces
   reçues des autres, jamais ses propres sorties. Site web : rien de tout cela (pas de service). */
(function (root) {
  'use strict';
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const liste = k => { try { const l = JSON.parse(LS.get(k) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  let o = null, S = null, occupe = false, encore = false, recu = 0; const refusees = new Set();

  const ms = t => root.Traces.ms(t);   // toute comparaison d'heures de départ passe par là
  const envoyees = () => liste('traces-envoyees'), supprimees = () => liste('traces-supprimees').map(ms);
  const connus = () => { try { return JSON.parse(LS.get('sorties-bateau') || '{}') || {}; } catch (e) { return {}; } };   // bateau de ses propres sorties, d'après le service
  const noter = (k, l) => LS.set(k, JSON.stringify(l));
  const sienne = x => x.appareil === uid() && supprimees().includes(ms(x.debut));
  const uid = () => S && S.session && S.session.uid;
  const aEnvoyer = t => !envoyees().includes(t.id) && !!t.pts && t.pts.length >= 2;
  const verifier = r => { if (!r.ok) throw Object.assign(new Error('service (' + r.status + ')'), { code: r.status }); return r; };

  async function envoyer() {
    for (const t of await o.DB.all()) {
      if (!aEnvoyer(t) || refusees.has(t.id)) continue;
      if (!root.Accord.donne()) return;
      const corps = root.Traces.versService(t, { bord: o.bord, bateau: t.bateau || o.bateau() });
      try { verifier(await S.appel('/rest/v1/traces?on_conflict=appareil,debut', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(corps) })); }
      catch (e) { if (e.accord) return; if (e.code >= 400 && e.code < 500 && e.code !== 401 && e.code !== 408 && e.code !== 429) { refusees.add(t.id); continue; } throw e; }   // refusée : réessayée à la prochaine ouverture, sans bloquer les autres
      noter('traces-envoyees', envoyees().concat([t.id]));
    }
  }
  const cle = x => x.appareil + ' ' + ms(x.start != null ? x.start : x.debut);
  async function recevoir() {
    const bat = o.bateau(), b = encodeURIComponent(bat), du = o.bord ? '&bateau=eq.' + b : '&or=(bateau.eq.' + b + ',appareil.eq.' + encodeURIComponent(uid()) + ')';   // les siennes, quel que soit le bateau : pour savoir où ranger une ancienne sortie sans bateau noté
    const traces = await S.lecture('traces?select=id,appareil,debut,fin,bateau,stats&order=debut.desc&limit=1000' + du);
    const sorties = o.bord ? [] : await S.lecture('sorties?select=id,appareil,auteur,bateau,nom,debut,fin,distance_nm,duree_s,ris,genois&order=debut.desc&limit=1000' + du);
    const gardees = await o.DB.distantes(), ici = new Set((await o.DB.all()).map(t => ms(t.start))), aPrendre = x => x.bateau === bat && !ici.has(ms(x.debut)) && !sienne(x);
    const voulues = traces.filter(aPrendre), avecTrace = new Set(gardees.filter(g => voulues.some(x => 'd:' + x.id === g.id)).map(cle)), sans = sorties.filter(x => aPrendre(x) && !avecTrace.has(cle(x)));
    for (const g of gardees) if (!voulues.some(x => 'd:' + x.id === g.id) && !sans.some(x => 's:' + x.id === g.id)) await o.DB.oublier(g.id);
    if (!o.bord) {
      const bats = connus(); for (const x of traces.concat(sorties)) if (x.appareil === uid()) bats[ms(x.debut)] = x.bateau;   // complétée, jamais remplacée : une sortie effacée du service garde son bateau ici
      noter('sorties-bateau', bats);
      const sup = {}; for (const x of sorties.map(root.Traces.duCarnet).concat(traces.map(root.Traces.duService))) if (x.bateau === bat && x.appareil === uid() && supprimees().includes(ms(x.start)) && !ici.has(ms(x.start))) sup[ms(x.start)] = { start: x.start, end: x.end, distanceNM: x.stats.distanceNM, durationS: x.stats.durationS, movingS: x.stats.movingS };
      noter('traces-supprimees-service', Object.values(sup));
    }
    // la liste d'abord, les traces ensuite : une sortie reste lisible pendant que la sienne arrive
    const nouvelles = sans.filter(x => !gardees.some(g => g.id === 's:' + x.id)); for (const x of nouvelles) await o.DB.garderDistante(root.Traces.duCarnet(x));
    if (nouvelles.length && o.change) o.change();
    for (const x of voulues) if (!gardees.some(g => g.id === 'd:' + x.id)) {
      const r = await S.lecture('traces?id=eq.' + encodeURIComponent(x.id) + '&select=id,appareil,auteur,bateau,nom,debut,fin,stats,pts'); if (!r[0]) continue;
      const t = root.Traces.duService(r[0]), avant = (await o.DB.distantes()).find(g => /^s:/.test(g.id) && cle(g) === cle(t));
      if (avant && avant.ins) Object.assign(t, { insKeys: avant.insKeys, ins: avant.ins, voilure: avant.voilure });   // relevés déjà lus : gardés
      await o.DB.garderDistante(t); if (avant) await o.DB.oublier(avant.id);
    }
    recu = Date.now();
  }
  // téléphone retiré dans la console (réponse claire du service, pas une absence de réseau) : les traces des autres, la liste des sorties et leurs relevés quittent ce téléphone ; ils reviennent s'il est de nouveau validé
  async function oublierRecues() {
    if (root.BateauEcran && root.BateauEcran.oublier) root.BateauEcran.oublier();
    const l = await o.DB.distantes(); recu = 0;
    for (const g of l) await o.DB.oublier(g.id);
    noter('traces-supprimees-service', []);
    if (l.length && o.change) o.change();
  }
  async function synchro(force) {
    if (!S) return; if (occupe) { encore = encore || !!force; return; }
    const reste = root.Accord.donne() && (await o.DB.all()).some(t => aEnvoyer(t) && !refusees.has(t.id));
    if (!force && !reste && Date.now() - recu < 600000) return;
    occupe = true;
    try { await o.pret; const membre = await S.estMembre(); if (membre === false) await oublierRecues(); if (!membre) return; await S.jeton(); if (root.Accord.donne()) await envoyer(); await recevoir(); if (o.change) o.change(); }
    catch (e) {}   // sans réseau : rien n'est perdu, le téléphone garde tout et réessaie
    finally { occupe = false; if (encore) { encore = false; synchro(true); } }
  }
  // sortie supprimée de ce téléphone : sa trace déjà envoyée reste au service (seul l'administrateur l'efface), mais ne revient pas ici parmi les reçues
  function supprimee(t) { if (S) noter('traces-supprimees', supprimees().concat([t.start])); }
  // trace d'un autre téléphone : ses relevés du B&G sont dans la sortie du carnet qui commence au même instant
  async function releves(t) {
    if (!S || !t.sid || (t.ins && t.ins.length)) return false;
    try {
      const l = await S.lecture('sorties?select=ins_keys,ins,ris,genois&debut=eq.' + encodeURIComponent(new Date(t.start).toISOString()) + '&appareil=eq.' + encodeURIComponent(t.appareil) + '&limit=1'); if (!l[0]) return false;
      t.insKeys = l[0].ins_keys; t.ins = l[0].ins; t.voilure = { ris: l[0].ris, genois: l[0].genois }; 
      try { await o.DB.completerDistante(t); } catch (e) {}   // téléphone plein : lus et montrés quand même, relus la prochaine fois
      return true;
    } catch (e) { return false; }
  }
  function start(x) {
    o = x; S = x.service; if (!S) return;
    root.addEventListener('online', () => synchro());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchro(); });
    setInterval(synchro, 60000); synchro(true);
  }
  /* Journal d'O'Tacquet : les sorties du téléphone et celles reçues, en une liste, la plus récente en premier. « bilan » : celles du bateau, au format de season().
     Une sortie du téléphone sans bateau noté prend celui du service, sinon celui du profil (comme à l'envoi). Celles faites sur un autre bateau sont à part, hors du bilan. */
  function duBateau(trips, distantes, bat) {
    const bats = connus(), moi = uid() || 'ici', recent = (x, y) => y.start - x.start;
    const l = trips.map(t => ({ t, bateau: t.bateau || bats[ms(t.start)] || bat, appareil: moi })).concat(distantes.filter(t => t.bateau === bat).map(t => ({ t, bateau: bat, appareil: t.appareil })))
      .map(x => Object.assign(x, { start: x.t.start, end: x.t.end, distanceNM: x.t.stats.distanceNM, durationS: x.t.stats.durationS, movingS: x.t.stats.movingS })).sort(recent);
    return { bateau: l.filter(x => x.bateau === bat), autres: l.filter(x => x.bateau !== bat), supprimees: S ? liste('traces-supprimees-service').map(x => Object.assign({ supprimee: true, appareil: moi }, x)) : [] };
  }
  root.TracesEcran = { start, duBateau, synchro, aEnvoyer, supprimee, releves, service: () => !!S, uid, envoyee: id => envoyees().includes(id) };
})(typeof self !== 'undefined' ? self : this);

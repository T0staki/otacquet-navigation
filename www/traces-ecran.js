/* Traces dans O'Tacquet et Bord : l'envoi au service privé, la réception des autres téléphones, et le choix des sorties à comparer.
   Aucune position ne part sans un « oui » donné sur ce téléphone, ni avant la validation du téléphone dans la console. Site web : rien de tout cela (pas de service). */
(function (root) {
  'use strict';
  const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  const liste = k => { try { const l = JSON.parse(LS.get(k) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  let o = null, S = null, occupe = false, encore = false, recu = 0; const refusees = new Set();

  const choix = () => LS.get('traces-envoi');   // « oui », « non », ou rien : pas encore demandé
  const envoyees = () => liste('traces-envoyees'), aEffacer = () => liste('traces-a-effacer');
  const noter = (k, l) => LS.set(k, JSON.stringify(l));
  const uid = () => S && S.session && S.session.uid;
  const verifier = r => { if (!r.ok) throw Object.assign(new Error('service (' + r.status + ')'), { code: r.status }); return r; };

  async function envoyer() {
    for (const t of await o.DB.all()) {
      if (envoyees().includes(t.id) || refusees.has(t.id) || !t.pts || t.pts.length < 2) continue;
      if (choix() !== 'oui') return;
      const corps = root.Traces.versService(t, { bord: o.bord, bateau: t.bateau || o.bateau() });
      try { verifier(await S.appel('/rest/v1/traces?on_conflict=appareil,debut', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(corps) })); }
      catch (e) { if (e.code >= 400 && e.code < 500 && e.code !== 401 && e.code !== 408 && e.code !== 429) { refusees.add(t.id); continue; } throw e; }   // refusée : réessayée à la prochaine ouverture, sans bloquer les autres
      noter('traces-envoyees', envoyees().concat([t.id]));
    }
  }
  async function effacer() {
    if (LS.get('traces-retrait')) { verifier(await S.appel('/rest/v1/traces?appareil=eq.' + encodeURIComponent(uid()), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })); LS.set('traces-retrait', null); noter('traces-a-effacer', []); noter('traces-envoyees', []); return; }
    for (const d of aEffacer()) { verifier(await S.appel('/rest/v1/traces?appareil=eq.' + encodeURIComponent(uid()) + '&debut=eq.' + encodeURIComponent(d), { method: 'DELETE', headers: { Prefer: 'return=minimal' } })); noter('traces-a-effacer', aEffacer().filter(x => x !== d)); }
  }
  async function recevoir() {
    const l = await S.lecture('traces?select=id,appareil,debut&order=debut.desc&limit=500&bateau=eq.' + encodeURIComponent(o.bateau()));
    const gardees = await o.DB.distantes(), ici = new Set((await o.DB.all()).map(t => t.start)), voulues = l.filter(x => !ici.has(Date.parse(x.debut)));
    for (const g of gardees) if (!voulues.some(x => 'd:' + x.id === g.id)) await o.DB.oublier(g.id);
    for (const x of voulues) if (!gardees.some(g => g.id === 'd:' + x.id)) {
      const r = await S.lecture('traces?id=eq.' + encodeURIComponent(x.id) + '&select=id,appareil,auteur,bateau,nom,debut,fin,stats,pts'); if (r[0]) await o.DB.garderDistante(root.Traces.duService(r[0]));
    }
    recu = Date.now();
  }
  async function synchro(force) {
    if (!S) return; if (occupe) { encore = encore || !!force; return; }
    const reste = LS.get('traces-retrait') || aEffacer().length || (choix() === 'oui' && (await o.DB.all()).some(t => !envoyees().includes(t.id) && !refusees.has(t.id)));
    if (!force && !reste && Date.now() - recu < 600000) return;
    occupe = true;
    try { await o.pret; if (!(await S.estMembre())) return; await S.jeton(); await effacer(); if (choix() === 'oui') await envoyer(); await recevoir(); if (o.change) o.change(); }
    catch (e) {}   // sans réseau : rien n'est perdu, le téléphone garde tout et réessaie
    finally { occupe = false; if (encore) { encore = false; synchro(true); } }
  }
  function choisir(v) {
    const avant = choix(); LS.set('traces-envoi', v);
    if (v === 'non' && avant === 'oui') LS.set('traces-retrait', '1'); else LS.set('traces-retrait', null);
    synchro(true);
  }
  // sortie supprimée du téléphone : sa trace part aussi du service, même si la réponse à l'envoi s'était perdue (le service l'a, ce téléphone ne le sait pas)
  function supprimee(t) { if (!S || (choix() !== 'oui' && !envoyees().includes(t.id))) return; noter('traces-envoyees', envoyees().filter(x => x !== t.id)); noter('traces-a-effacer', aEffacer().concat([new Date(t.start).toISOString()])); synchro(true); }
  // trace d'un autre téléphone : ses relevés du B&G sont dans la sortie du carnet qui commence au même instant
  async function releves(t) {
    if (!S || !t.sid || (t.ins && t.ins.length)) return false;
    try {
      const l = await S.lecture('sorties?select=ins_keys,ins,ris,genois&debut=eq.' + encodeURIComponent(new Date(t.start).toISOString()) + '&appareil=eq.' + encodeURIComponent(t.appareil) + '&limit=1'); if (!l[0]) return false;
      t.insKeys = l[0].ins_keys; t.ins = l[0].ins; t.voilure = { ris: l[0].ris, genois: l[0].genois }; await o.DB.garderDistante(t); return true;
    } catch (e) { return false; }
  }
  function start(x) {
    o = x; S = x.service; if (!S) return;
    root.addEventListener('online', () => synchro());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') synchro(); });
    setInterval(synchro, 60000); synchro(true);
  }
  root.TracesEcran = { start, synchro, choix, choisir, supprimee, releves, service: () => !!S, uid, envoyee: id => envoyees().includes(id) };
})(typeof self !== 'undefined' ? self : this);

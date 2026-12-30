/* Carnet de bord : choses à faire, vérifier, photographier pendant les sorties (onglet « Carnet », O'Tacquet et Bord).
   Les tâches viennent du service en ligne du carnet (Supabase) ; la liste reste lisible sans réseau (copie gardée sur le téléphone).
   Ce qu'on fait à bord (fait, pas possible, note, photos, ajout) part dans une file d'attente, envoyée dès que le réseau revient.
   Le téléphone se connecte sans compte (connexion anonyme) : son identifiant sert à attribuer les actions quand le profil existera.
   Jamais de position : les photos sont redessinées (ce qui efface leurs métadonnées, position comprise) et seules les mesures
   du B&G listées dans MESURES partent avec une action. Adresse et clé du service : www/moteur/carnet-config.js, écrit à la
   compilation par outillage/moteur.sh (jamais dans ce dépôt public) ; sans lui, l'onglet n'existe pas. */
(function (root) {
  const GROUPES = ['À quai, avant de partir', 'Au près', 'Génois enroulé', 'Toute la sortie'];
  const GENRES = { photo: 'Photo à faire', mesure: 'Mesure à faire', verifier: 'À vérifier', idee: 'Idée ou remarque' };
  const MESURES = ['tws', 'twa', 'twd', 'aws', 'awa', 'stw', 'sog', 'heading', 'xdr_heel', 'xdr_trim', 'depth'];   // jamais lat, lon
  // le nom vient du profil de l'utilisateur (bateau-ecran.js)
  const auteur = (bord, nom) => (nom || 'Équipier') + (bord ? ' (Bord)' : " (O'Tacquet)");
  const CLE_SORTIE = 'trace-bg/enregistrement';   // tâche « Enregistrer la sortie » : elle se coche à l'arrivée de la sortie, jamais à la main
  const uuid = () => (root.crypto && root.crypto.randomUUID) ? root.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });

  // mesures du B&G jointes à une action : valeurs fraîches seulement, arrondies au dixième, sans position
  function mesuresBG(v) {
    const o = {}; if (!v) return null;
    for (const k of MESURES) if (typeof v[k] === 'number' && isFinite(v[k])) o[k] = Math.round(v[k] * 10) / 10;
    return Object.keys(o).length ? o : null;
  }

  // file d'attente (gardée sur le téléphone) : { id, tache?: {...}, action: {...}, photos: [identifiants locaux] }
  const lireFile = txt => { try { const f = JSON.parse(txt); return Array.isArray(f) ? f.filter(x => x && x.id && (x.action || x.sortie)) : []; } catch (e) { return []; } };

  function nouvelleAction(o) {
    const id = uuid();
    return { id, action: { id, id_client: id, tache_id: o.tacheId, genre: o.genre, appli: o.bord ? 'bord' : 'otacquet', auteur: auteur(o.bord, o.nom),
      note: o.note ? String(o.note).slice(0, 2000) : null, mesures: mesuresBG(o.v), fait_le: new Date(o.now != null ? o.now : Date.now()).toISOString() }, photos: o.photos || [] };
  }
  // un ajout depuis l'appli : une tâche « proposée » et une note qui porte l'auteur, le B&G et les photos
  function nouvelAjout(o) {
    const tid = uuid(), op = nouvelleAction({ tacheId: tid, genre: 'note', bord: o.bord, nom: o.nom, note: o.detail, v: o.v, photos: o.photos, now: o.now });
    op.tache = { id: tid, titre: String(o.titre || '').trim().slice(0, 200) || 'Sans titre', genre: GENRES[o.genre] ? o.genre : 'idee',
      groupe: o.groupe || 'Toute la sortie', comment: o.detail || null, statut: 'propose', origine: o.bord ? 'bord' : 'otacquet', bateau: o.bateau || 'b31' };
    return op;
  }

  function resume(s) {
    const h = s.duree_s ? Math.floor(s.duree_s / 3600) + ' h ' + String(Math.round(s.duree_s / 60) % 60).padStart(2, '0') : '';
    return 'Sortie « ' + s.nom + ' » envoyée : ' + s.ins.length + (s.ins.length > 1 ? ' relevés' : ' relevé') + ' du B&G' + (s.distance_nm != null ? ', ' + String(s.distance_nm).replace('.', ',') + ' M' : '') + (h ? ' en ' + h : '') + '.';
  }
  // une sortie enregistrée : ses relevés du B&G (jamais de position), et la tâche « Enregistrer la sortie » cochée si on la connaît
  function nouvelleSortie(o) {
    const t = o.trip, keys = (t.insKeys || []).slice(), garder = keys.map(k => !/^(lat|lon|latitude|longitude)$/i.test(k));
    const v = t.voilure || {};
    const sortie = { id: uuid(), bateau: o.bateau || 'b31', ris: v.ris != null ? v.ris : null, genois: v.genois || null, appli: o.bord ? 'bord' : 'otacquet', auteur: auteur(o.bord, o.nom), nom: String(t.name || 'Sortie').slice(0, 200),
      debut: new Date(t.start).toISOString(), fin: new Date(t.end).toISOString(), distance_nm: t.stats ? Math.round(t.stats.distanceNM * 100) / 100 : null,
      duree_s: t.stats ? Math.round(t.stats.durationS) : null, ins_keys: keys.filter((_, i) => garder[i]),
      phrases_lues: t.bg && t.bg.lues >= 0 ? t.bg.lues : null, phrases_rejetees: t.bg && t.bg.rejetees >= 0 ? t.bg.rejetees : null, phrases_types: t.bg && t.bg.types ? t.bg.types : null,
      ins: (t.ins || []).map(r => [r[0]].concat(r.slice(1).filter((_, i) => garder[i]))) };
    const op = o.tacheId ? nouvelleAction({ tacheId: o.tacheId, genre: 'fait', bord: o.bord, nom: o.nom, now: o.now, note: resume(sortie) })
      : { id: uuid(), action: null, photos: [] };
    if (op.action) op.action.sortie_id = sortie.id;
    op.sortie = sortie; op.tripId = t.id;   // tripId : la sortie dans le journal du téléphone (écran Trace de Bord : envoyée ou en attente)
    return op;
  }

  // dans la file, une sortie attend sans ses relevés, que le Journal du téléphone garde déjà : elle peut attendre longtemps un accord ou du réseau sans remplir la file.
  // completer() les remet au moment de l'envoi ; null si la sortie a été supprimée du téléphone entre-temps : elle ne part plus
  const alleger = op => Object.assign({}, op, { sortie: Object.assign({}, op.sortie, { ins: null }) });
  function completer(op, trip) {
    if (!op.sortie || op.sortie.ins) return op;   // file d'une version plus ancienne : les relevés y sont encore
    if (!trip || !trip.ins || !trip.ins.length) return null;
    return Object.assign({}, op, { sortie: Object.assign({}, op.sortie, { ins: nouvelleSortie({ trip }).sortie.ins }) });
  }

  // sortie enregistrée quand le téléphone n'avait pas encore la liste (pas validé, ou retiré puis validé de nouveau) : la tâche est cochée au moment de l'envoi, sinon Claude n'analyserait jamais la sortie
  function cocher(op, tacheId) {
    if (!op || !op.sortie || op.action || !tacheId) return op;
    const s = op.sortie; return Object.assign({}, op, { action: { id: op.id, id_client: op.id, tache_id: tacheId, genre: 'fait', appli: s.appli, auteur: s.auteur, note: resume(s), mesures: null, fait_le: s.fin, sortie_id: s.id } });
  }

  // état d'une tâche vu du téléphone : statut du service, corrigé par ce qui attend dans la file
  function etat(t, d, file) {
    const acts = d.actions.filter(a => a.tache_id === t.id).sort((x, y) => x.fait_le < y.fait_le ? -1 : 1);
    const der = acts.filter(a => a.genre === 'fait' || a.genre === 'pas_possible' || a.genre === 'note').pop();
    const ver = der ? d.verifications.filter(v => v.action_id === der.id).sort((x, y) => x.cree_le < y.cree_le ? -1 : 1).pop() : null;
    const att = (file || []).filter(op => op.action && op.action.tache_id === t.id && op.action.genre !== 'photo').pop();
    const e = { statut: t.statut, par: der ? der.auteur : null, verif: ver || null, attente: !!att };
    if (att) { e.statut = att.action.genre === 'pas_possible' ? 'pas_possible' : att.tache ? 'propose' : 'envoye'; e.par = att.action.auteur; e.verif = null; }
    const par = e.par ? 'par ' + e.par : '';
    e.texte = e.attente ? (att.retenue ? 'Gardé sur le téléphone, selon ton choix dans le Journal' : 'Gardé sur le téléphone, envoyé au retour du réseau')
      : { a_faire: t.quand || '', envoye: 'Fait ' + par + ' · en attente de Claude', valide: 'Fait ' + par + ' · vérifié par Claude',
          a_refaire: 'Fait ' + par + ' · Claude : à refaire', pas_possible: 'Pas possible ' + par + ' · reste à faire',
          propose: 'Ajouté ' + par + ' · en attente de Claude', reserve: 'Retirée du carnet de Papa' + (t.quand ? ' · ' + t.quand : '') }[e.statut] || '';
    e.fini = e.statut === 'valide' || e.statut === 'envoye' || e.statut === 'propose' || e.statut === 'reserve';   // plus rien à faire à bord (Claude vérifie, ou tâche en réserve)
    return e;
  }
  // difficulté et intérêt évalués par Claude, en clair : « Facile · 10 minutes · Intérêt fort »
  const DIFF = { 1: 'Facile', 2: 'Moyenne', 3: 'Difficile' }, INTERET = { 1: 'Intérêt faible', 2: 'Intérêt moyen', 3: 'Intérêt fort' };
  const effort = t => [DIFF[t.difficulte], t.duree, INTERET[t.interet]].filter(Boolean).join(' · ');
  // notes de bord (02/11/2026) : une tâche permanente par bateau, « notes-bord/<bateau> », jamais dans la liste ni dans le compte : on y accède par le bouton Note
  const CLE_NOTES = 'notes-bord/', estNotes = t => String(t.cle || '').startsWith(CLE_NOTES);
  // les notes du bateau, plus récentes d'abord, avec la réponse de Claude ; celles encore sur le téléphone en tête. Sans la tâche (téléphone pas validé) : celles du téléphone seulement
  function notes(d, file, tacheId) {
    const enFile = (file || []).filter(op => op.action && (tacheId ? op.action.tache_id === tacheId : op.action.genre === 'note' && !op.tache)).map(op => ({ id: op.action.id, auteur: op.action.auteur, note: op.action.note, fait_le: op.action.fait_le, attente: true }));
    const envoyees = d.actions.filter(a => a.tache_id === tacheId && a.note && !enFile.some(x => x.id === a.id)).map(a => {
      const v = d.verifications.filter(x => x.action_id === a.id).sort((x, y) => x.cree_le < y.cree_le ? -1 : 1).pop();
      return { id: a.id, auteur: a.auteur, note: a.note, fait_le: a.fait_le, verif: v || null };
    });
    return enFile.concat(envoyees).sort((x, y) => x.fait_le < y.fait_le ? 1 : -1).slice(0, 30);
  }
  // 20 notes par téléphone et par 24 heures (décision du 02/11/2026) ; le service refuse la 21e, l'appli prévient avant
  const LIMITE_NOTES = 20;
  const notesRestantes = (envois, now) => Math.max(0, LIMITE_NOTES - (envois || []).filter(t => t > now - 864e5).length);
  const resteAFaire = (d, file) => d.taches.filter(t => !estNotes(t) && !etat(t, d, file).fini).length;

  // groupes dans l'ordre du bord (à quai, au près…), tâches finies en bas de leur groupe ; les tâches en réserve (retirées
  // après tri, lues par O'Tacquet seulement) à part, en dernier
  const RESERVE = 'En réserve', enReserve = t => t.statut === 'reserve';
  function grouper(d, file, filtre) {
    const out = [], actives = d.taches.filter(t => !enReserve(t) && !estNotes(t)), noms = GROUPES.concat([...new Set(actives.map(t => t.groupe))].filter(g => !GROUPES.includes(g)));
    for (const nom of noms) {
      if (filtre && filtre !== 'Tout' && filtre !== nom) continue;
      const items = actives.filter(t => t.groupe === nom).map(t => ({ t, e: etat(t, d, file) }))
        .sort((a, b) => (a.e.fini - b.e.fini) || (a.t.ordre - b.t.ordre) || (a.t.cree_le < b.t.cree_le ? -1 : 1));
      if (items.length) out.push({ nom, items });
    }
    const res = d.taches.filter(enReserve).map(t => ({ t, e: etat(t, d, file) })).sort((a, b) => (a.t.ordre - b.t.ordre) || (a.t.cree_le < b.t.cree_le ? -1 : 1));
    if (res.length && (!filtre || filtre === 'Tout' || filtre === RESERVE)) out.push({ nom: RESERVE, items: res, reserve: true });
    return out;
  }
  const filtres = d => { const a = d.taches.filter(t => !enReserve(t) && !estNotes(t));
    return ['Tout'].concat(GROUPES.filter(g => a.some(t => t.groupe === g)), [...new Set(a.map(t => t.groupe))].filter(g => !GROUPES.includes(g)), d.taches.some(enReserve) ? [RESERVE] : []); };

  const mesuresMer = v => { const o = {}; for (const k of ['tws', 'twa', 'stw', 'sog', 'xdr_heel', 'rudder']) if (v && v[k] != null && isFinite(v[k])) o[k] = Math.round(v[k] * 10) / 10; return o; };

  /* Service en ligne (Supabase, par son interface web) : fetch et stockage fournis, pour tourner aussi dans les tests.
     accord() : la réponse donnée dans le Journal (accord.js). Relevés, suivi en direct et traces partent seuls : sans « oui », appel() refuse tout envoi vers leurs tables. */
  const SOUS_ACCORD = /^\/rest\/v1\/(sorties|en_mer|traces)(?![a-z_])/;
  class Service {
    constructor(cfg, o) {
      this.url = cfg.url.replace(/\/$/, ''); this.cle = cfg.cle; this.fetch = o.fetch; this.store = o.store; this.accord = o.accord || (() => false); this.parti = o.parti || (() => {}); this.membre = null;
      this.session = null; try { this.session = JSON.parse(this.store.get('carnet-session') || 'null'); } catch (e) {}
    }
    garder(s) { this.session = s; this.store.set('carnet-session', JSON.stringify(s)); }
    // identité retrouvée dans le trousseau de l'iPhone : elle prime sur celle de la page
    restaurer(txt) { try { const s = JSON.parse(txt); if (s && s.uid && (!this.session || this.session.uid !== s.uid)) this.garder(s); } catch (e) {} }
    // un seul renouvellement à la fois : les lectures simultanées attendent le même jeton
    jeton() {
      const s = this.session;
      if (s && s.exp - 60 > Date.now() / 1000) return Promise.resolve(s.access);
      if (!this.enCours) this.enCours = this.renouveler().finally(() => { this.enCours = null; });
      return this.enCours;
    }
    async renouveler() {
      const s = this.session, now = Date.now() / 1000;
      const r = s && s.refresh
        ? await this.fetch(this.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: this.cle, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh }) })
        : null;
      if (r && r.status >= 500) throw new Error('service indisponible (' + r.status + ')');   // panne : on garde l'identité, on réessaiera
      let j = r && r.ok ? await r.json() : null;
      if (!j) {   // première fois, ou session refusée : nouvelle connexion anonyme
        const r2 = await this.fetch(this.url + '/auth/v1/signup', { method: 'POST', headers: { apikey: this.cle, 'Content-Type': 'application/json' }, body: '{}' });
        if (!r2.ok) throw new Error('connexion refusée (' + r2.status + ')');
        j = await r2.json();
      }
      this.garder({ access: j.access_token, refresh: j.refresh_token, exp: j.expires_at || (now + (j.expires_in || 3600)), uid: j.user && j.user.id });
      return j.access_token;
    }
    async appel(chemin, o) {
      o = o || {}; const seul = SOUS_ACCORD.test(chemin) && !!o.method && o.method !== 'GET';
      const verrou = () => { if (seul && this.accord() !== true) throw Object.assign(new Error('envoi sans accord'), { accord: true }); };
      verrou(); const h = Object.assign({ apikey: this.cle, Authorization: 'Bearer ' + await this.jeton() }, o.headers || {});
      verrou();   // l'accord a pu être retiré pendant l'attente du jeton
      const r = await this.fetch(this.url + chemin, Object.assign({}, o, { headers: h }));
      if (seul && r.ok) this.parti();
      return r;
    }
    // suivi en direct d'un enregistrement : durée, milles, quelques mesures du B&G, jamais la position
    async suivreMer(m) {
      if (this.accord() !== true || this.membre === false) return;   // pas d'accord, ou téléphone que la console n'a pas validé : rien ne part
      await this.jeton();
      const uid = this.session.uid, r = await this.appel('/rest/v1/en_mer?on_conflict=id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ id: uid + '-' + m.rec, appareil: uid, appli: m.bord ? 'bord' : 'otacquet', bateau: m.bateau, etat: m.etat, debut: new Date(m.debut).toISOString(), maj_le: new Date().toISOString(), fin: m.fin ? new Date(m.fin).toISOString() : null, duree_s: m.duree_s, milles: m.milles, mesures: mesuresMer(m.mesures) }) });
      if (!r.ok) throw new Error('suivi refusé (' + r.status + ')');
    }
    // identité validée dans la console ? Sinon le téléphone garde ce qui est fait, sans rien envoyer ; service plus ancien : pas d'attente
    async estMembre() {
      const r = await this.appel('/rest/v1/rpc/est_membre', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (r.status === 404) return this.membre = true;
      if (!r.ok) throw new Error('lecture refusée (' + r.status + ')');
      return this.membre = await r.json();
    }
    // analyse : l'analyse de Claude et les prochaines étapes de chaque tâche, dans le Carnet d'O'Tacquet seulement (celui de Bord n'a que le message court ; les analyses des sorties : lireAvis)
    async lire(analyse) {
      const get = async q => { const r = await this.appel('/rest/v1/' + q); if (!r.ok) throw new Error('lecture refusée (' + r.status + ')'); return r.json(); };
      const [taches, actions, verifications] = await Promise.all([
        get('taches?select=id,bateau,cle,chantier,titre,groupe,genre,comment,quand,pourquoi,statut,origine,ordre,cree_le,difficulte,interet,duree,effort&order=ordre,cree_le'),
        get('actions?select=id,tache_id,genre,auteur,appli,note,photos,mesures,fait_le' + (analyse ? ',sortie_id' : '') + '&order=fait_le'),
        get('verifications?select=id,action_id,verdict,message,' + (analyse ? 'pour_jeremie,prochaines,' : '') + 'cree_le&order=cree_le')]);
      return { taches, actions, verifications, le: Date.now() };
    }
    async lecture(q) { const r = await this.appel('/rest/v1/' + q); if (!r.ok) throw new Error('lecture refusée (' + r.status + ')'); return r.json(); }
    lireBateaux() { return this.lecture('bateaux?select=id,nom,modele,port,simulateur,ordre&order=ordre,cree_le'); }
    lireSorties() { return this.lecture('sorties?select=id,appareil,bateau,nom,debut,ris,genois,hors_polaire&order=debut.desc'); }
    // analyses de Claude liées à une sortie, et elles seules : la requête écarte les notes de bord et les autres tâches (O'Tacquet et Bord, Jérémie, 30/12/2026)
    lireAvis() { return this.lecture('actions?select=sortie_id,verifications(verdict,message,pour_jeremie,prochaines,cree_le)&sortie_id=not.is.null&order=fait_le'); }
    releves(id) { return this.lecture('sorties?id=eq.' + encodeURIComponent(id) + '&select=ins_keys,ins').then(l => l[0] || null); }
    async lireProfil() { await this.jeton(); const l = await this.lecture('profils?uid=eq.' + encodeURIComponent(this.session.uid) + '&select=nom,bateau'); return l[0] || null; }
    async ecrireProfil(p) {
      await this.jeton();
      const r = await this.appel('/rest/v1/profils?on_conflict=uid', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ uid: this.session.uid, nom: String(p.nom).trim().slice(0, 60), bateau: p.bateau, maj_le: new Date().toISOString() }) });
      if (!r.ok) throw new Error('profil refusé (' + r.status + ')');
    }
    // envoie une opération de la file ; « dejà là » (doublon d'un envoi interrompu) compte comme réussi
    async envoyer(op, photo) {
      const ok = r => r.ok || r.status === 409;
      const uid = this.session && this.session.uid || (await this.jeton(), this.session.uid);
      const chemins = [];
      for (const pid of op.photos) {
        const blob = await photo(pid); if (!blob) continue;
        const chemin = uid + '/' + op.id + '-' + pid + '.jpg';
        const r = await this.appel('/storage/v1/object/photos/' + chemin, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
        if (!ok(r) && !(r.status === 400 && /exist|Duplicate/i.test(await r.text()))) throw Object.assign(new Error('photo refusée (' + r.status + ')'), { definitif: r.status === 403 || r.status === 413 });
        chemins.push(chemin);
      }
      const poster = async (table, corps, prefer) => {
        const r = await this.appel('/rest/v1/' + table, { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: (prefer || '') + 'return=minimal' }, body: JSON.stringify(corps) });
        if (!ok(r)) throw Object.assign(new Error(table + ' refusé (' + r.status + ')'), { definitif: r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 408 && r.status !== 429 });
      };
      if (op.sortie) await poster('sorties?on_conflict=id', op.sortie, 'resolution=ignore-duplicates,');
      if (op.tache) await poster('taches', op.tache);
      if (op.action) await poster('actions', Object.assign({}, op.action, { photos: chemins }));
    }
    // O'Tacquet : adresse de cet iPhone pour les notifications ; déjà connue, l'envoi est ignoré
    async enregistrerAppareil(jeton, environnement) {
      const r = await this.appel('/rest/v1/appareils_notif?on_conflict=jeton', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ jeton, environnement, appli: 'otacquet' }) });
      if (!r.ok && r.status !== 409) throw new Error('adresse refusée (' + r.status + ')');
    }
    async photo(chemin) {
      const r = await this.appel('/storage/v1/object/authenticated/photos/' + chemin);
      return r.ok ? r.blob() : null;
    }
  }

  // photo prise ou choisie → JPEG redessiné (2048 px au plus) : la position et toutes les métadonnées disparaissent
  async function reduire(fichier, max) {
    max = max || 2048;
    const img = await createImageBitmap(fichier), k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); if (img.close) img.close();
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('photo illisible')), 'image/jpeg', 0.85));
  }

  const api = { CLE_NOTES, estNotes, notes, LIMITE_NOTES, notesRestantes,CLE_SORTIE, GROUPES, RESERVE, GENRES, MESURES, DIFF, INTERET, effort, auteur, uuid, mesuresBG, lireFile, nouvelleAction, nouvelAjout, nouvelleSortie, alleger, completer, cocher, etat, resteAFaire, grouper, filtres, Service, reduire };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Carnet = api;
})(typeof self !== 'undefined' ? self : this);

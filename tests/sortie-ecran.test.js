/* L'écran d'une sortie, dans O'Tacquet et Bord (30/12/2026) : « Apport à la polaire » et « Analyse de Claude » pour toute sortie connue du service, et une ligne qui dit pourquoi quand il n'y a rien.
   Le calcul est faux, les données inventées. Chaque faute remise dans le code doit être vue. */
const fs = require('fs'), vm = require('vm'), path = require('path'), lire = f => fs.readFileSync(path.join(__dirname, '../www', f), 'utf8');
const FICHIERS = ['traces.js', 'carnet.js', 'apport-polaire.js', 'analyse-sortie.js', 'sortie-ecran.js'], CODE = Object.fromEntries(FICHIERS.map(f => [f, lire(f)])), X = '<img src=x onerror=alert(1)>', pause = () => new Promise(r => setTimeout(r, 10));
const T0 = Date.UTC(2026, 6, 1, 8), H = 3600000, iso = t => new Date(t).toISOString();
const so = (id, tel, t, x) => Object.assign({ id, appareil: tel, bateau: 'b31', nom: id, debut: iso(t), hors_polaire: null }, x), avis = (id, texte, x) => ({ sortie_id: id, verifications: [Object.assign({ verdict: 'valide', message: 'Court', pour_jeremie: texte, prochaines: 'Suite ' + id, cree_le: iso(T0 + 9 * H) }, x)] });
const net = h => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function scenario(code) {
  const R = {}, ls = {}, el = {}, rythmes = [], vus = []; let html = '', etat = null, demandes = [], table = [], liste = [], lues = true, reseau = true, membre = true, relues = 0, attente = null, lent = null, ouvert = true, calculs = [];
  const $ = id => { if (/^s-/.test(id) && !html.includes(`id="${id}"`) && !((el['s-analyse'] || {}).innerHTML || '').includes(`id="${id}"`)) return null; return el[id] || (el[id] = { innerHTML: '', hidden: true, classList: { contains: () => ouvert } }); };
  const c = { console, setTimeout, clearTimeout, URL, Blob, crypto: globalThis.crypto, setInterval: (f, n) => { rythmes.push([f, n]); }, addEventListener() {}, document: { getElementById: $, addEventListener() {}, visibilityState: 'visible' }, localStorage: { getItem: k => k in ls ? ls[k] : null, setItem: (k, v) => { ls[k] = String(v); } } };
  c.self = c; vm.createContext(c); for (const f of FICHIERS) vm.runInContext(code[f], c);
  const rep = x => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(x)) });
  Object.assign(c, { TracesEcran: { uid: () => 'moi' }, CarnetEcran: { etatSortie: () => etat },
    BateauEcran: { sorties: () => liste, lues: () => lues, relire: async () => { relues++; if (!reseau) throw new Error('réseau'); if (arrive) liste = arrive; }, releves: async id => { if (lent) await lent; return { ins_keys: [], ins: [[1]] }; } },
    BateauModele: { disponible: () => true, html: (s, etroit) => `<table>TABLEAU ${s.id} ${!!s.ins} ${etroit}</table>` }, PolaireReelle: { apport: (S, id) => { calculs.push(id); return { rien: 'à quai' }; } } });
  let arrive = null; const nouveau = () => { const S = new c.Carnet.Service({ url: 'https://x.test', cle: 'k' }, { store: { get: () => JSON.stringify({ access: 'A', refresh: 'R', exp: 4e9, uid: 'moi' }), set() {} }, fetch: async (u, o) => { demandes.push([(o && o.method) || 'GET', u]); if (!reseau) throw new Error('réseau'); if (attente) await attente; return rep(table); } }); S.membre = membre; return S; };
  const E = c.SortieEcran, lancer = async () => { rythmes.length = 0; E.start({ service: nouveau(), pret: Promise.resolve() }); await pause(); };
  const ouvrir = async t => { for (const k of Object.keys(el)) if (/^s-/.test(k)) delete el[k]; html = E.place(); E.montrer(t); await pause(); return page(); };
  const page = () => [$('s-apport'), $('s-analyse'), $('s-modele')].map(e => e && !e.hidden || (e && e === el['s-analyse']) ? net(e.innerHTML) : '').join(' | '), ligne = () => net($('s-analyse').innerHTML).replace('Analyse de Claude ', '');
  const ici = (t, x) => Object.assign({ id: 7, start: t + 0.252, ins: [[1, 5]], insKeys: ['stw'] }, x), autre = (id, sid, tel, t) => ({ id: id + sid, sid, appareil: tel, start: t });

  R['site web : rien'] = E.place() === ''; E.montrer(ici(T0));
  liste = [so('b', 'pere', T0), so('a', 'moi', T0), so('q', 'pere', T0 + 24 * H)]; table = [avis('a', 'Texte a'), avis('b', 'Texte b', { verdict: 'a_completer' }), { sortie_id: 'q', verifications: [] }];
  await lancer(); let p = await ouvrir(ici(T0));
  R['sa sortie : l’apport, puis le verdict, le tableau, le texte et les prochaines étapes'] = p === 'Apport à la polaire Le bateau est resté à quai ou presque arrêté : cette sortie n’apporte rien à la polaire. | Analyse de Claude Valable Texte a Prochaines étapes Suite a | TABLEAU a true true'
    && E.place().indexOf('s-apport') < E.place().indexOf('s-analyse') && /<\/b><div id="s-modele" hidden><\/div><p class="an-texte">/.test($('s-analyse').innerHTML);
  R['trace d’un autre téléphone, partie au même instant : son analyse à lui'] = /À compléter Texte b Prochaines étapes Suite b \| TABLEAU b/.test(await ouvrir(autre('d:', 'trace', 'pere', T0)));
  R['sortie reçue sans trace : son analyse'] = /Texte b/.test(await ouvrir(autre('s:', 'b', 'pere', T0)));
  R['une seule requête, limitée aux actions liées à une sortie, sans les notes'] = demandes.length > 0 && demandes.every(([m, u]) => m === 'GET' && u.startsWith('https://x.test/rest/v1/actions?select=sortie_id,verifications(') && /&sortie_id=not\.is\.null(&|$)/.test(u) && !/[(,=]note[,)&]/.test(u));
  p = await ouvrir(autre('s:', 'q', 'pere', T0 + 24 * H)); const avant = ligne(); table[2] = avis('q', 'Texte q'); for (const [f, n] of rythmes) if (n === 30000) f(); await pause();
  R['pas encore analysée : c’est dit, puis l’analyse arrive toute seule'] = avant === 'En attente de l’avis de Claude.' && /Valable Texte q/.test(ligne());
  const n0 = demandes.length; for (const [f] of rythmes) f(); await pause(); R['déjà analysée : rien n’est relu en boucle'] = demandes.length === n0;
  // rouverte pendant le calcul : le bloc se remplit quand même
  liste = liste.concat(so('r', 'moi', T0 + 48 * H)); let finir; lent = new Promise(r => { finir = r; });
  await ouvrir(ici(T0 + 48 * H)); await ouvrir(ici(T0 + 48 * H)); const pendant = net($('s-apport').innerHTML); finir(); lent = null; await pause();
  R['rouverte pendant le calcul : l’apport s’affiche quand même'] = /Lecture des relevés/.test(pendant) && /resté à quai/.test($('s-apport').innerHTML);
  // l'identité du téléphone a changé : le départ suffit pour une sortie d'ici, jamais pour celle d'un autre
  liste = [so('v', 'ancien', T0)]; table = [avis('v', 'Texte v')]; await E.synchro(); const mienne = await ouvrir(ici(T0)), pas = await ouvrir(autre('d:', 'z', 'tiers', T0));
  R['identité du téléphone changée : sa sortie est reconnue, jamais celle d’un autre'] = /Texte v/.test(mienne) && /Aucun relevé du B&G reçu/.test(pas);
  // pas encore envoyée : une ligne, pas de bloc d'apport
  liste = []; const dit = async (e, t) => { etat = e; const x = await ouvrir(t || ici(T0)); return x.startsWith(' | Analyse de Claude ') ? ligne() : 'BLOC'; };
  const quatre = []; for (const e of ['attente', 'accord', 'refus', 'sautee']) quatre.push(await dit(e));
  R['pas encore envoyée : une ligne dit pourquoi, sans autre bloc'] = quatre.every(x => /^Sortie pas (encore )?envoyée : /.test(x)) && new Set(quatre).size === 4 && /réseau/.test(quatre[0]) && /question du Journal/.test(quatre[1]) && /choisi de ne rien envoyer/.test(quatre[2]);
  R['sans relevés du B&G : c’est dit'] = await dit(null, ici(T0, { ins: [] })) === 'Sortie sans relevés du B&G : pas d’analyse.' && await dit(null) === 'Cette sortie n’est pas dans le service : pas d’analyse.'; reseau = false; const coupee = await dit(null); reseau = true;
  R['sans réseau, sortie que le service n’a pas encore montrée : c’est dit'] = coupee === 'Analyse pas encore lue sur ce téléphone : le réseau manque ou le service ne répond pas.';
  relues = 0; arrive = [so('n', 'moi', T0)]; table = [avis('n', 'Texte n')]; etat = 'envoyee'; await ouvrir(ici(T0)); await pause();
  R['envoyée depuis la dernière lecture : la liste est relue, l’analyse s’affiche'] = relues === 1 && /Texte n/.test(ligne()); arrive = null; etat = null;
  // sans réseau : ce qui a déjà été lu reste, le reste est dit
  reseau = false; await lancer(); lues = false; const garde = await ouvrir(ici(T0)); liste = liste.concat(so('m', 'moi', T0 + 72 * H));
  R['sans réseau : l’analyse déjà lue reste'] = /Texte n/.test(garde);
  delete ls['sorties-avis']; vm.runInContext(code['sortie-ecran.js'], c); const E2 = c.SortieEcran; E2.start({ service: nouveau(), pret: Promise.resolve() }); await pause(); for (const k of Object.keys(el)) if (/^s-/.test(k)) delete el[k]; html = E2.place(); E2.montrer(ici(T0)); await pause();
  R['sans réseau, jamais lue : c’est dit'] = ligne() === 'Analyse pas encore lue sur ce téléphone : le réseau manque ou le service ne répond pas.';
  // téléphone retiré : tout part, même une lecture en cours
  reseau = true; lues = true; await E2.synchro(); const lu = /Texte n/.test(ligne()); let lacher; attente = new Promise(r => { lacher = r; }); const cours = E2.synchro(); await pause(); liste = []; E2.oublier(); const vide = ls['sorties-avis']; lacher(); await cours; attente = null; await pause();
  R['téléphone retiré : les analyses partent, une lecture en cours n’est pas gardée'] = lu && vide === '[]' && ls['sorties-avis'] === '[]' && !/Texte/.test($('s-analyse').innerHTML) && net($('s-apport').innerHTML) === '';
  membre = false; vm.runInContext(code['sortie-ecran.js'], c); table = []; c.SortieEcran.start({ service: nouveau(), pret: Promise.resolve() }); await pause(); for (const k of Object.keys(el)) if (/^s-/.test(k)) delete el[k]; html = c.SortieEcran.place(); c.SortieEcran.montrer(ici(T0)); await pause();
  R['téléphone pas validé : c’est dit'] = ligne() === 'Analyse indisponible : ce téléphone n’est pas validé par Jérémie.'; membre = true;
  const h = c.AnalyseSortie.corps({ verdict: X, message: X, pour_jeremie: X, prochaines: X }, ''); R['texte malveillant : du texte'] = !/<img/i.test(h) && h.split('&lt;img').length === 4;
  R['analyse absente : le message court'] = /<p class="an-texte">Court<\/p>/.test(c.AnalyseSortie.corps(avis('a', null).verifications[0], ''));
  return R;
}
const S = 'sortie-ecran.js', A = 'analyse-sortie.js', FAUTES = {
  'site web : rien': [S, "place: () => S ? PLACE : ''", 'place: () => PLACE'],
  'sa sortie : l’apport, puis le verdict, le tableau, le texte et les prochaines étapes': [A, "(tableau || '') + texte(v.pour_jeremie || v.message)", "texte(v.pour_jeremie || v.message) + (tableau || '')"],
  'trace d’un autre téléphone, partie au même instant : son analyse à lui': [S, 'l.find(x => x.appareil === qui)', 'l.find(x => x.appareil !== qui)'],
  'sortie reçue sans trace : son analyse': [S, 'return t.sid;', 'return t.id;'],
  'une seule requête, limitée aux actions liées à une sortie, sans les notes': ['carnet.js', '&sortie_id=not.is.null', ''],
  'pas encore analysée : c’est dit, puis l’analyse arrive toute seule': [S, 'return id ? !avisDe(id)', 'return id ? false'],
  'déjà analysée : rien n’est relu en boucle': [S, 'return id ? !avisDe(id)', 'return id ? true'],
  'rouverte pendant le calcul : l’apport s’affiche quand même': [A, 'if (!c) return; refaire(id);', 'if (!c || !o.ici()) return; o.refaire();'],
  'identité du téléphone changée : sa sortie est reconnue, jamais celle d’un autre': [S, '!t.sid || !x.appareil', 'true'],
  'pas encore envoyée : une ligne dit pourquoi, sans autre bloc': [S, "if (!id && etat === 'refus')", "if (etat === 'jamais')"],
  'sans relevés du B&G : c’est dit': [S, 'if (!t.sid && !(t.ins && t.ins.length))', 'if (false)'],
  'envoyée depuis la dernière lecture : la liste est relue, l’analyse s’affiche': [S, 'await B().relire();', ''],
  'sans réseau : l’analyse déjà lue reste': [S, "LS.set('sorties-avis', JSON.stringify(l));", ''],
  'sans réseau, jamais lue : c’est dit': [S, 'if (!lus) lus = false;', ''],
  'sans réseau, sortie que le service n’a pas encore montrée : c’est dit': [S, 'if (ouverte === t && !relue) relue = false;', ''],
  'téléphone retiré : les analyses partent, une lecture en cours n’est pas gardée': [S, 'if (n === tour)', 'if (true)'],
  'téléphone pas validé : c’est dit': [S, 'if (S.membre === false)', 'if (false)'],
  'texte malveillant : du texte': [A, "'<p class=\"an-texte\">' + esc(t)", "'<p class=\"an-texte\">' + t"],
  'analyse absente : le message court': [A, 'v.pour_jeremie || v.message', "v.pour_jeremie || ''"]
};
(async () => {
  let n = 0; const bon = await scenario(CODE);
  for (const q of Object.keys(bon)) {
    const [f, a, b] = FAUTES[q] || [], la = !!f && CODE[f].split(a).length === 2; let vue = false;
    if (la) try { vue = (await scenario(Object.assign({}, CODE, { [f]: CODE[f].replace(a, () => b) })))[q] === false; } catch (e) { vue = 'plantée : ' + e.message; }
    const ok = bon[q] === true && vue === true; n += !ok; console.log((ok ? 'ok    ' : !bon[q] ? 'ÉCHEC ' : !la ? 'ÉCHEC, contre-épreuve introuvable : ' : 'ÉCHEC, contre-épreuve non vue (' + vue + ') : ') + q);
  }
  if (Object.keys(bon).length !== Object.keys(FAUTES).length) { n++; console.log('ÉCHEC : essais et contre-épreuves ne correspondent pas'); }
  process.exit(n ? 1 : 0);
})().catch(e => { console.log('ÉCHEC ' + (e.stack || e)); process.exit(1); });

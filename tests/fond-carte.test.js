/* Les fonds de carte (www/fond-carte.js) : ce qui est demandé en ligne, et quand. Chaque règle a sa contre-épreuve. */
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../www/fond-carte.js'), 'utf8'), d = require('../www/carte-simple.js');
function poser(code, ecran, quoi) {
  const couches = [], pose = genre => (a, o) => ({ addTo(c) { couches.push({ genre, a, o }); return this; } });
  class TileLayer { constructor(a, o) { this.a = a; this.o = o; } addTo() { couches.push({ genre: 'images', a: this.a, o: this.o, couche: this }); return this; } _getZoomForUrl() { return this.z + (this.o.zoomOffset || 0); } getTileUrl() { return 'demande ' + this._getZoomForUrl(); } static extend(x) { class C extends TileLayer {} Object.assign(C.prototype, x); return C; } }
  const L = { tileLayer: pose('images'), TileLayer, canvas: o => o, polygon: pose('surface'), rectangle: pose('zone'), polyline: pose('ligne'), marker: pose('nom'), divIcon: o => o }, m = { exports: {} };
  new Function('module', 'self', code)(m, { L, devicePixelRatio: ecran }); const c = { createPane: () => ({ style: {} }) };
  m.exports[quoi](c, d); return { couches, api: m.exports };
}
const images = r => r.couches.filter(x => x.genre === 'images'), carreau = (la, lo, z) => { const n = 2 ** z, r = la * Math.PI / 180; return { x: Math.floor((lo + 180) / 360 * n), y: Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n), z }; };
// la même place, vue par un écran fin : le carreau est celui du niveau suivant
const url = (r, la, lo, z, fin) => { const p = carreau(la, lo, z + (fin ? 1 : 0)); const c = images(r)[0].couche; c.z = z; return c.getTileUrl({ x: p.x, y: p.y, z }); };
// la carte cadrée sur toutes les sorties à ce niveau (Leaflet arrondit au niveau d'images le plus proche)
const cadree = (k, e, niveau) => { const r = poser(k, e, 'ensemble'); images(r)[0].couche.ouvertA(niveau); return r; }, muet = u => u.startsWith('data:');
const REGLES = {
  'ouverte de près (grand écran du Mac) : la carte simple quand même, et rien n’est demandé en ligne': [k => [3, 1].every(e => [[12, 12], [12.25, 12], [12.5, 13], [13.25, 13], [15, 15]].every(([n, z]) => muet(url(cadree(k, e, n), 48.65, -2.25, z, e === 3)))), ['Math.round(niveau) + 1', 'Math.round(niveau)']],
  'ouverte de près : le SHOM revient au premier cran de zoom': [k => [3, 1].every(e => [[12, 13], [12.5, 14], [13.25, 14]].every(([n, z]) => !muet(url(cadree(k, e, n), 48.65, -2.25, z, e === 3)))), ['Math.round(niveau) + 1', 'Math.round(niveau) + 2']],
  'ouverte de loin (iPhone) : rien ne change, le SHOM vient toujours au niveau 12': [k => [3, 1].every(e => [8, 10, 11, 11.25].every(n => muet(url(cadree(k, e, n), 48.65, -2.25, 11, e === 3)) && !muet(url(cadree(k, e, n), 48.65, -2.25, 12, e === 3)))), ['Math.max(SEUIL, ', 'Math.min(SEUIL, ']],
  'ouverte de près puis de loin : le SHOM revient au niveau 12, et la carte sait quand se redessiner': [k => { const c = images(poser(k, 3, 'ensemble'))[0].couche; return !c.ouvertA(10) && c.ouvertA(12.5) && !c.ouvertA(13) && c.ouvertA(10) && c.seuil === 12; }, ['Math.max(SEUIL, ', 'Math.max(this.seuil, ']],
  'enregistrement et détail d’une sortie : OpenStreetMap et SHOM, sans carte simple': [k => { const r = poser(k, 3, 'marine'), i = images(r); return i.length === 2 && /openstreetmap/.test(i[0].a) && /COASTALMAPS/.test(i[1].a) && i[1].o.maxNativeZoom === 16 && !i[1].o.tileSize && r.couches.length === 2; }, ['maxNativeZoom: 16, maxZoom: 18, attribution: DROITS }).addTo', 'maxNativeZoom: 15, maxZoom: 18, attribution: DROITS }).addTo']],
  'carte de toutes les sorties : la carte simple et le SHOM, jamais OpenStreetMap en ligne': [k => { const r = poser(k, 3, 'ensemble'), i = images(r); return i.length === 1 && /COASTALMAPS/.test(i[0].a) && r.couches.filter(x => x.genre === 'surface').length === 4; }, ['simple(c, d);\n', 'marine(c);\n']],
  'vue large dans la zone : rien n’est demandé en ligne': [k => [3, 1].every(e => [8, 10, 11].every(z => url(poser(k, e, 'ensemble'), 48.65, -2.25, z, e === 3).startsWith('data:'))), ['p.z < this.seuil', 'p.z < 9']],
  'en zoomant, la carte SHOM vient': [k => [3, 1].every(e => [12, 14].every(z => url(poser(k, e, 'ensemble'), 48.65, -2.25, z, e === 3) === 'demande ' + (z + (e === 3 ? 1 : 0)))), ['SEUIL = 12', 'SEUIL = 13']],
  'hors de la zone, la carte SHOM vient à tous les niveaux': [k => [3, 1].every(e => [8, 10].every(z => url(poser(k, e, 'ensemble'), 47.5, -3.1, z, e === 3).startsWith('demande') && url(poser(k, e, 'ensemble'), 43.3, 5.3, z, e === 3).startsWith('demande'))), ['return dansZone(d, p.x, p.y, z) && (', 'return (']],
  'là où le SHOM n’a pas de carte (Guernesey, Jersey), son carreau blanc n’est pas demandé': [k => [3, 1].every(e => [12, 13, 15].every(z => url(poser(k, e, 'ensemble'), 49.45, -2.58, z, e === 3).startsWith('data:'))), [' || !imageShom(d.shom, p.x, p.y, z)', '']],
  'écran fin : images du niveau suivant, moitié plus petites, jamais au-delà du niveau 16 ; écran ordinaire : niveau normal': [k => { const f = images(poser(k, 2, 'ensemble'))[0].o, n = images(poser(k, 1, 'ensemble'))[0].o; return f.tileSize === 128 && f.zoomOffset === 1 && f.maxNativeZoom === 15 && !n.tileSize && !n.zoomOffset && n.maxNativeZoom === 16; }, ['maxNativeZoom: 15', 'maxNativeZoom: 16']],
};
let faux = 0;
for (const [n, [f, [a, b]]] of Object.entries(REGLES)) {
  const la = src.split(a).length === 2; let bon = false, vue = false; try { bon = f(src); } catch (e) { console.log(e.message); } if (la) try { vue = !f(src.replace(a, () => b)); } catch (e) { vue = true; }
  if (!bon || !vue) faux++; console.log((bon ? vue ? 'ok    ' : 'ÉCHEC contre-épreuve ' + (la ? 'non vue' : 'introuvable') + ' : ' : 'ÉCHEC ') + n);
}
console.log(faux ? faux + ' échec(s)' : 'tous les tests passent'); process.exit(faux ? 1 : 0);

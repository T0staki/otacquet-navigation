/* Les fonds de carte, écrits une seule fois pour l'iPhone, le site et la console (copié par son construire.sh). Leaflet est fourni par l'hôte.
   marine(carte) : l'enregistrement et le détail d'une sortie. Carte littorale SHOM et IGN (Géoplateforme, sans clé, niveaux 6 à 16, non destinée à la navigation), OpenStreetMap hors de sa couverture.
   ensemble(carte) : la carte de toutes les sorties. Dessous, toujours, la carte simple livrée avec l'appli (carte-simple.js) ; dessus, en zoomant, la carte SHOM là où elle existe. Pour revoir ses sorties, pas pour naviguer. */
(function (root) {
  'use strict';
  const SHOM = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.COASTALMAPS&STYLE=normal&TILEMATRIXSET=PM_6_16&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
  const DROITS = '© SHOM, © IGN', VIDE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  function marine(c) {
    const L = root.L;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(c);
    L.tileLayer(SHOM, { minZoom: 6, maxNativeZoom: 16, maxZoom: 18, attribution: DROITS }).addTo(c);
  }

  /* ---------- Carte simple ---------- */
  const SEUIL = 12;   // à partir de ce niveau, la carte SHOM recouvre la carte simple ; plus haut si la carte s'ouvre déjà de près (ouvertA)
  const NOMS = [['Saint-Cast', 48.63, -2.261], ['Cap Fréhel', 48.66, -2.33], ['Saint-Malo', 48.625, -1.99], ['Erquy', 48.615, -2.46], ['Bréhat', 48.83, -3.0], ['Jersey', 49.215, -2.13], ['Guernesey', 49.45, -2.585], ['Minquiers', 48.965, -2.1], ['Chausey', 48.865, -1.82]];
  // anneaux et lignes : écarts successifs, en entiers ; rendus en [latitude, longitude]
  function points(d, r) { let x = 0, y = 0; const o = []; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([d.coin[1] + y * d.pas, d.coin[0] + x * d.pas]); } return o; }
  const zone = d => [[d.coin[1], d.coin[0]], [d.coin[1] + d.taille[1] * d.pas, d.coin[0] + d.taille[0] * d.pas]];
  function simple(c, d) {
    const L = root.L, pose = (nom, z) => { const p = c.createPane(nom); p.style.zIndex = z; p.style.pointerEvents = 'none'; }; pose('fond-simple', 150); pose('fond-noms', 160);
    const renderer = L.canvas({ pane: 'fond-simple', padding: 0.3 }), trait = { renderer, interactive: false }, plein = (l, fillColor, color, weight) => L.polygon(l.map(p => p.map(r => points(d, r))), Object.assign({ fillColor, fillOpacity: 1, color, weight }, trait)).addTo(c);
    L.rectangle(zone(d), Object.assign({ fillColor: '#FFFFFF', fillOpacity: 1, stroke: false, attribution: '© EMODnet, © OpenStreetMap' }, trait)).addTo(c);
    L.polyline(d.profondeurs.lignes.map(r => points(d, r)), Object.assign({ color: '#D0D0D0', weight: 1 }, trait)).addTo(c);
    plein(d.profondeurs.moins10, '#C6E8F5', '#96AAB4', 0.6); plein(d.profondeurs.moins5, '#78CBE6', '#96AAB4', 0.6); plein(d.profondeurs.decouvre, '#60B09B', '#468278', 0.7); plein(d.cote.terre, '#F5CC78', '#785F3C', 1);
    for (const [n, la, lo] of NOMS) L.marker([la, lo], { pane: 'fond-noms', interactive: false, keyboard: false, icon: L.divIcon({ className: 'fond-nom', html: '<span>' + n + '</span>', iconSize: [0, 0] }) }).addTo(c);
  }

  /* ---------- Carte SHOM, limitée ---------- */
  // écran fin (iPhone, Mac) : images du niveau suivant, affichées moitié plus petites, donc nettes et à la même place ; au-delà du niveau 16, il n'y en a pas d'autres
  const finesse = ecran => ecran >= 2 ? { tileSize: 128, zoomOffset: 1, maxNativeZoom: 15 } : { maxNativeZoom: 16 };
  // le carreau (x, y) du niveau z touche-t-il la zone de la carte simple ?
  function dansZone(d, x, y, z) {
    const n = 2 ** z, lon = v => v / n * 360 - 180, lat = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / n))) * 180 / Math.PI, [[s, o], [h, e]] = zone(d);
    return lon(x) < e && lon(x + 1) > o && lat(y + 1) < h && lat(y) > s;
  }
  // la carte SHOM a-t-elle une image là ? Hors de sa couverture, le service rend un carreau blanc et opaque, qui cacherait la carte simple (relevé fait une fois, au niveau 13)
  function imageShom(s, x, y, z) {
    const k = 2 ** Math.abs(z - s.niveau), a = z < s.niveau ? [x * k, y * k, x * k + k - 1, y * k + k - 1] : [Math.floor(x / k), Math.floor(y / k), Math.floor(x / k), Math.floor(y / k)];
    for (let j = a[1]; j <= a[3]; j++) { const r = s.rangees[j - s.y] || []; for (let i = 0; i < r.length; i += 2) if (r[i] + s.x <= a[2] && r[i + 1] + s.x > a[0]) return true; }
    return false;
  }
  function ensemble(c, d) {
    const L = root.L, f = finesse(root.devicePixelRatio), C = L.TileLayer.extend({
      seuil: SEUIL,
      // la carte se cadre sur toutes les sorties à ce niveau : elle montre la carte simple, et le SHOM revient au premier cran de zoom (Jérémie, 29/12/2026). Rend vrai si les images déjà posées sont à refaire
      ouvertA(niveau) { const s = Math.max(SEUIL, Math.round(niveau) + 1), change = s !== this.seuil; this.seuil = s; return change; },
      getTileUrl(p) { const z = this._getZoomForUrl(); return dansZone(d, p.x, p.y, z) && (p.z < this.seuil || !imageShom(d.shom, p.x, p.y, z)) ? VIDE : L.TileLayer.prototype.getTileUrl.call(this, p); }
    });
    simple(c, d);
    return new C(SHOM, Object.assign({ minZoom: 6, maxZoom: 18, attribution: DROITS }, f)).addTo(c);
  }

  const api = { SHOM, SEUIL, marine, ensemble, finesse, points, zone, dansZone, imageShom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FondCarte = api;
})(typeof self !== 'undefined' ? self : this);

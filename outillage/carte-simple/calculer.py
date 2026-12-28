"""Calcule www/carte-simple.js, le fond simple de la carte des sorties (il faut numpy, scipy, contourpy et shapely).
   python3 calculer.py
   Fonds : la profondeur la moins forte de chaque maille (EMODnet). Terre : le trait de côte (OpenStreetMap), jamais une altitude.
   Coordonnées en entiers, comptés depuis le coin sud-ouest de la zone, par écarts successifs."""
import datetime, gzip, json, os
import contourpy, numpy as np
from scipy import ndimage
from shapely import make_valid
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree
from zone import ZONE, PAS
ICI = os.path.dirname(os.path.abspath(__file__)); O, E, S, N = ZONE
L, H = round((E - O) / PAS), round((N - S) / PAS); CADRE = box(0, 0, L, H)
KY = 111.2 * PAS; KX = KY * np.cos(np.radians((S + N) / 2))     # kilomètres par pas
TOLERANCE, COTE, ILOT, LIGNE = 5, 2, .012, 6                              # pas (fonds, puis côte) ; km² ; km : en dessous, la forme ne se verrait pas

b = gzip.open(os.path.join(ICI, 'source/profondeurs.gz')).read(); n = b.index(b'\n'); t = json.loads(b[:n])
z = np.frombuffer(b[n + 1:], '<i2').reshape(t['lignes'], t['colonnes']).astype(float) / 10
vide = z < -3000; z = z[tuple(ndimage.distance_transform_edt(vide, return_distances=False, return_indices=True))]   # sans mesure : la plus proche ; la terre, posée par-dessus, vient du trait de côte
x = t['coin_en_pas'][0] + np.arange(t['colonnes']) * t['maille_en_pas']; y = t['coin_en_pas'][1] + np.arange(t['lignes']) * t['maille_en_pas']
g = contourpy.contour_generator(x, y, ndimage.gaussian_filter(np.clip(z, -60, 20), .6), fill_type='OuterOffset')

km2 = lambda p: p.area * KX * KY
def morceaux(f): return [p for p in getattr(f, 'geoms', [f]) if p.geom_type == 'Polygon' and not p.is_empty]
def alleger(l, tol=TOLERANCE):
    r = []
    for p in l:
        if km2(p) < ILOT: continue
        q = Polygon(p.exterior, [t for t in p.interiors if km2(Polygon(t)) >= 3 * ILOT]).simplify(tol); r += [m for m in morceaux(make_valid(q).intersection(CADRE)) if km2(m) >= ILOT / 2]
    return sorted(r, key=lambda p: (-p.area, p.bounds))
def au_dessus(seuil):
    r = []
    for pts, c in zip(*g.filled(seuil, 1e6)):
        a = [pts[i:j] for i, j in zip(c[:-1], c[1:])]; r += morceaux(make_valid(Polygon(a[0], a[1:])))
    return alleger(r)
# la terre : OpenStreetMap trace la côte en laissant toujours la terre à gauche
def terre():
    lignes = [LineString(np.cumsum(np.array(l).reshape(-1, 2), axis=0)) for l in json.loads(gzip.open(os.path.join(ICI, 'source/cote.gz')).read())]
    cote = unary_union(lignes).intersection(CADRE.buffer(-.5)); arbre = [l for l in getattr(linemerge(cote), 'geoms', [cote]) if l.length]; r = []
    sens = STRtree(lignes)
    for p in polygonize(unary_union([cote, CADRE.buffer(-.5).exterior])):
        voix = 0
        for l in (lignes[i] for i in sens.query(p, predicate='intersects')):
            c = np.array(l.coords)
            for k in range(0, len(c) - 1, max(1, len(c) // 12)):
                a, d = c[k], c[k + 1] - c[k]; m = np.hypot(*d)
                if not m: continue
                q = (a + c[k + 1]) / 2; u = np.array([-d[1], d[0]]) / m * .3
                voix += p.contains(Point(q + u)); voix -= p.contains(Point(q - u))
        if voix > 0: r.append(p)
    return alleger(morceaux(unary_union(r)), COTE)
def anneau(c):
    p = np.round(np.array(c)).astype(int); p = p[np.r_[True, (np.diff(p, axis=0) != 0).any(1)]]; return [int(v) for v in np.vstack([p[:1], np.diff(p, axis=0)]).ravel()]
code = lambda l: [[anneau(r.coords) for r in (p.exterior, *p.interiors)] for p in l]
lignes = [l.simplify(TOLERANCE * 1.5) for s in (-30, -20) for l in map(LineString, g.lines(s)) if l.length * (KX + KY) / 2 > LIGNE]
lignes = [m for l in lignes for m in getattr(l.intersection(CADRE), 'geoms', [l.intersection(CADRE)]) if m.geom_type == 'LineString']

d = {'coin': [O, S], 'pas': PAS, 'taille': [L, H],
     'profondeurs': {'source': 'EMODnet Bathymetry Consortium, DTM 2024', 'licence': 'CC BY 4.0', 'moins10': code(au_dessus(-10)), 'moins5': code(au_dessus(-5)), 'decouvre': code(au_dessus(0)), 'lignes': [anneau(l.coords) for l in lignes]},
     'cote': {'source': '© les contributeurs d’OpenStreetMap', 'licence': 'ODbL 1.0', 'terre': code(terre())},
     'shom': json.load(open(os.path.join(ICI, 'source/shom.json')))}
tete = f"""/* Carte simple de la carte des sorties : fichier calculé par outillage/carte-simple/calculer.py, à ne pas modifier à la main. POUR REVOIR SES SORTIES, PAS POUR NAVIGUER.
   Deux ensembles distincts, chacun avec sa source et sa licence.
   « profondeurs » (10 m, 5 m, découvre, lignes de 20 et 30 m) : EMODnet Bathymetry Consortium (2024), EMODnet Digital Bathymetry (DTM 2024), https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1, licence CC BY 4.0. « This data product was created by EMODnet (https://emodnet.ec.europa.eu/en/), and is owned by the EU and licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) license. » Modifié : contours tirés de la profondeur la moins forte de chaque maille (environ 115 m), sous les plus basses mers, puis simplifiés.
   « cote » (la terre) : trait de côte © les contributeurs d'OpenStreetMap, https://www.openstreetmap.org/copyright, simplifié. Cet ensemble est mis à disposition sous la même licence : ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/
   « shom » : les carreaux de niveau 13 où la carte littorale SHOM et IGN a une image (relevé du 29/12/2026) ; par rangée, début et fin de chaque suite.
   Calculé le {datetime.date.today().isoformat()}. Coordonnées : entiers de « pas » degrés comptés depuis « coin », chaque point par écart avec le précédent (longitude, latitude). */
"""
texte = tete + '(function(r){const d=' + json.dumps(d, separators=(',', ':'), ensure_ascii=False) + ";if(typeof module!=='undefined'&&module.exports)module.exports=d;else r.CARTE_SIMPLE=d;})(typeof self!=='undefined'?self:this);\n"
with open(os.path.join(ICI, '../../www/carte-simple.js'), 'w', encoding='utf-8') as f: f.write(texte)
print('www/carte-simple.js', len(texte.encode()) // 1024, 'Ko,', len(gzip.compress(texte.encode())) // 1024, 'Ko compressés,', {k: (len(v), sum(len(r) // 2 for p in v for r in p)) for k, v in {**d['profondeurs'], **d['cote']}.items() if k in ('moins10', 'moins5', 'decouvre', 'terre')}, 'lignes', len(lignes))

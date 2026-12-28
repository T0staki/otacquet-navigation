"""Relève les carreaux de la carte littorale SHOM et IGN qui ont une image dans la zone, au niveau 13 : ailleurs, le service rend un carreau blanc et opaque, qui cacherait la carte simple. Le relevé fait foi pour les niveaux 12 à 16.
   python3 relever_shom.py     (il faut Pillow ; environ douze minutes, trois demandes par seconde ; à refaire seulement si la couverture change)
   Écrit source/shom.json : par rangée, du nord au sud, début et fin de chaque suite de carreaux, comptés depuis le premier."""
import io, json, math, os, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from zone import ZONE
ICI = os.path.dirname(os.path.abspath(__file__)); O, E, S, N = ZONE; Z = 13
U = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.COASTALMAPS&STYLE=normal&TILEMATRIXSET=PM_6_16&FORMAT=image/png&TILEMATRIX=%d&TILEROW=%d&TILECOL=%d'
def case(lon, lat): r = math.radians(lat); return int((lon + 180) / 360 * 2 ** Z), int((1 - math.asinh(math.tan(r)) / math.pi) / 2 * 2 ** Z)
COTES = {'haut': (0, 0, 256, 128), 'bas': (0, 128, 256, 256), 'gauche': (0, 0, 128, 256), 'droite': (128, 0, 256, 256)}; VOISIN = {'haut': (0, -1), 'bas': (0, 1), 'gauche': (-1, 0), 'droite': (1, 0)}
def lire(c):
    """None : pas d'image ; sinon, les moitiés toutes blanches."""
    time.sleep(1)
    try: b = urllib.request.urlopen(urllib.request.Request(U % (Z, c[1], c[0]), headers={'User-Agent': 'carte-simple/1.0'}), timeout=60).read()
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    im = Image.open(io.BytesIO(b)).convert('RGB'); uni = lambda i: len(i.getcolors(65536)) == 1
    return None if uni(im) else {k for k, b in COTES.items() if uni(im.crop(b))}
def pleines(r):
    """Au bord de la carte, un carreau à moitié vide du côté sans carte cacherait la carte simple : écarté."""
    return {c: v is not None and not any(r.get((c[0] + VOISIN[k][0], c[1] + VOISIN[k][1]), set()) is None for k in v) for c, v in r.items()}
def suites(l):
    r = []
    for i, v in enumerate(l + [False]):
        if v and not len(r) % 2 or not v and len(r) % 2: r.append(i)
    return r
def ecrire(ok):
    (x0, y0), (x1, y1) = case(O, N), case(E, S)
    with open(os.path.join(ICI, 'source/shom.json'), 'w') as f: json.dump({'niveau': Z, 'x': x0, 'y': y0, 'rangees': [suites([ok[(x, y)] for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)]}, f, separators=(',', ':'))
if __name__ == '__main__':
    (x0, y0), (x1, y1) = case(O, N), case(E, S); cases = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    with ThreadPoolExecutor(4) as p: ecrire(pleines(dict(zip(cases, p.map(lire, cases)))))

"""Extrait les deux sources de la carte simple, à refaire seulement si elles changent (il faut numpy et h5py).
   python3 extraire.py <E4_2024.nc> <cote.json>
   E4_2024.nc : EMODnet Bathymetry, DTM 2024, carreau E4 (https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1).
   cote.json  : lignes « natural=coastline » d'OpenStreetMap dans la zone, { identifiant: [[lon, lat], …] } (interface Overpass, « out geom »).
   Écrit source/profondeurs.gz et source/cote.gz : des entiers comptés depuis le coin sud-ouest de la zone."""
import gzip, json, os, sys
import h5py, numpy as np
from zone import ZONE, PAS
ICI = os.path.dirname(os.path.abspath(__file__)); O, E, S, N = ZONE

f = h5py.File(sys.argv[1], 'r'); lon, lat = f['lon'][:], f['lat'][:]
i = np.where((lon >= O - .01) & (lon <= E + .01))[0]; j = np.where((lat >= S - .01) & (lat <= N + .01))[0]
coupe = lambda n: f[n][j[0]:j[-1] + 1, i[0]:i[-1] + 1]
moyenne, forte = coupe('elevation'), coupe('elevation_max'); z = np.where(np.isnan(forte), moyenne, forte)   # hauteur la plus forte de la maille : la profondeur la moins forte
if lat[j[0]] > lat[j[-1]]: z = z[::-1]; j = j[::-1]
dm = np.where(np.isnan(z), -32768, np.clip(np.round(np.nan_to_num(z) * 10), -3000, 3000)).astype('<i2')      # décimètres au-dessus des plus basses mers ; -32768 : pas de mesure
tete = {'lignes': dm.shape[0], 'colonnes': dm.shape[1], 'coin_en_pas': [int(round((lon[i[0]] - O) / PAS)), int(round((lat[j[0]] - S) / PAS))], 'maille_en_pas': (lon[i[1]] - lon[i[0]]) / PAS}
with gzip.GzipFile(os.path.join(ICI, 'source/profondeurs.gz'), 'wb', 9, mtime=0) as g: g.write(json.dumps(tete).encode() + b'\n' + dm.tobytes())

cote = []
for l in json.load(open(sys.argv[2])).values():
    p = np.round((np.array(l) - [O, S]) / PAS).astype(int); cote.append([int(v) for v in np.vstack([p[:1], np.diff(p, axis=0)]).ravel()])
with gzip.GzipFile(os.path.join(ICI, 'source/cote.gz'), 'wb', 9, mtime=0) as g: g.write(json.dumps(sorted(cote), separators=(',', ':')).encode())
for n in ('profondeurs', 'cote'): print(n, os.path.getsize(os.path.join(ICI, f'source/{n}.gz')) // 1024, 'Ko')

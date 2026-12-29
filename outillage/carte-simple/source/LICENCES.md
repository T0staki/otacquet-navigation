# Sources et licences

Ces fichiers sont des extraits, pour la zone de Bréhat à Chausey et Guernesey. Ils servent à calculer `www/carte-simple.js`. Pour revoir ses sorties, pas pour naviguer.

- `cote.gz` : trait de côte © les contributeurs d'OpenStreetMap (https://www.openstreetmap.org/copyright), lignes `natural=coastline` relevées les 28 et 29 décembre 2026, positions arrondies à environ 10 mètres. Licence ODbL 1.0 : https://opendatacommons.org/licenses/odbl/1-0/
- `profondeurs.gz` : EMODnet Bathymetry Consortium (2024), EMODnet Digital Bathymetry (DTM 2024), https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1. Licence CC BY 4.0 : https://creativecommons.org/licenses/by/4.0/. Modifié : carreau E4 découpé sur la zone, profondeur la moins forte de chaque maille (à défaut, la moyenne), arrondie au décimètre, bornée à 300 mètres. « This data product was created by EMODnet (https://emodnet.ec.europa.eu/en/), and is owned by the EU and licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) license. »
- `shom.json` : relevé, fait pour cette appli le 29 décembre 2026, des carreaux où la carte littorale SHOM et IGN a une image. Il ne contient aucune image ni donnée de cette carte.

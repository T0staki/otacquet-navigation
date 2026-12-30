# O'Tacquet en mer

Navigation et journal de bord pour O'Tacquet (Bavaria 31 Cruiser), pensés pour l'iPhone tenu à la main. Trois formes d'un même code : le site web, l'appli iPhone O'Tacquet, et Bord, sa version simplifiée pour les autres équipiers.

- **Trace** : enregistrement de la trace GPS, carte littorale SHOM/IGN (OpenStreetMap hors de sa couverture), distance en milles, durée, vitesse, moyenne, pointe sur 30 s, route fond.
- **Journal** : sorties enregistrées sur le téléphone, cumul de la saison, export GPX. Chaque sortie se rouvre sur la carte, colorée selon la vitesse, avec les mesures à l'instant touché ; on en compare jusqu'à quatre. La carte de toutes les sorties s'ouvre sur une carte simple livrée avec l'appli, de Bréhat à Chausey et Guernesey ; la carte littorale prend le relais en zoomant. Pour revoir ses sorties, pas pour naviguer.
- **Carte de toutes les traces** : en tête du Journal, toutes les traces en gris, celles qu'on choisit en bleu, sur quatre périodes au choix. Toucher une ligne de la liste ouvre la sortie ; toucher la trace ou la vignette la choisit.
- **Sorties du bateau** (applis iPhone) : le Journal réunit les sorties de tous les téléphones du bateau, avec ou sans trace, et un seul bilan de saison. Chaque sortie dit ce qu'elle apporte à la polaire du bateau, avec l'analyse de Claude.

## Tes données

Les sorties restent sur le téléphone (IndexedDB). Le site web n'envoie aucune sortie.

Les applis iPhone peuvent en garder une copie dans un service privé, seulement après un « oui » à la question du Journal. Une seule réponse vaut pour les relevés des instruments, le suivi en direct et les traces, anciennes sorties comprises. Sans réponse, ou après un refus, tout attend sur le téléphone ; on arrête l'envoi au même endroit. Un téléphone n'efface rien au service.

Le détail, avec ce que reçoivent la météo et les cartes : [Tes données](https://t0staki.github.io/otacquet-navigation/confidentialite.html). Ce dépôt ne contient que le code : ni position réelle, ni adresse du service.

## Installer le site, lancer les tests

Sur iPhone : ouvrir le site dans Safari, puis Partager › Sur l'écran d'accueil. Pendant l'enregistrement, garder l'écran allumé : Safari coupe le GPS quand l'écran se verrouille.

Tests : `npm test`.

La carte simple (`www/carte-simple.js`) se recalcule avec `outillage/carte-simple/`. Ses données gardent leur licence : profondeurs EMODnet (DTM 2024), CC BY 4.0 ; trait de côte © les contributeurs d'OpenStreetMap, ODbL 1.0.

## Appli iPhone (Capacitor)

Elle ajoute au site la lecture des instruments du B&G par le Wi-Fi du bord et le GPS écran verrouillé. Les réglages conseillés, le carnet de bord et l'écran Bateau demandent des fichiers privés, absents de ce dépôt : sans eux, ces onglets n'existent pas.

Sur le Mac, une fois :
1. `git clone https://github.com/T0staki/otacquet-navigation && cd otacquet-navigation`
2. `npm install`
3. `npx cap sync ios && npx cap open ios`
4. Dans Xcode : cible **App** › **Signing & Capabilities** › **Team** : ton identifiant Apple (équipe personnelle).
5. iPhone branché, mode développeur activé (Réglages › Confidentialité et sécurité › Mode développeur), choisis l'iPhone en haut de Xcode, puis ▶︎.
6. Au premier lancement, sur l'iPhone : Réglages › Général › VPN et gestion de l'appareil › faire confiance au développeur.

Avec un identifiant Apple gratuit, l'appli reste installée 7 jours : relancer ▶︎ depuis Xcode pour la renouveler.

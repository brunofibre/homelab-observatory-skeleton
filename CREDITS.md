# Crédits & Licences

Ce dépôt est conçu pour rester **100 % autonome (zéro CDN)** et **100 % sous licence MIT pure**, sans aucun modèle 3D tiers ni texture externe redistribuée.

---

## 1. Composants inclus dans ce squelette

| Composant | Origine | Licence | Emplacement |
| :--- | :--- | :---: | :--- |
| Code du squelette (Observatoire 3D, Carte Sectorielle V2, validateur, plugins, collecteur exemple) | Création originale — **Construit avec l'aide d'IA** | **MIT** | [LICENSE](./LICENSE) |
| Textures planétaires & solaires (photosphères, géantes gazeuses/glacées, planètes rocheuses/terrestres, anneaux) | Générées à la volée en **Canvas 2D procédural** (aucun fichier image externe) | **MIT** | `js/procedural-textures.js` |
| Moteur 3D **Three.js `0.169.0`** (`three.module.js`, `OrbitControls.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`) | Projet [Three.js](https://threejs.org/) (embarqué en local, zéro CDN) | **MIT** | [vendor/three/LICENSE](./vendor/three/LICENSE) |
| Typographie HUD | Pile monospace système (`ui-monospace`, `Consolas`, `Menlo`, `monospace`) | Système | `css/observatory.css` |

- **Aucun modèle 3D tiers** (`.glb` / `.gltf`) n'est embarqué dans ce dépôt.
- **Aucune texture image externe** n'est embarquée dans ce dépôt.
- **Aucune télémétrie ni appel réseau externe** : l'interface ne mémorise que vos préférences locales d'affichage sous le préfixe `observatory_`.

---

## 2. Ce qui a été retiré et pourquoi

La version personnelle d'origine de cet observatoire comportait de nombreux décors, vaisseaux et équipements domestiques. **Tous ces éléments ont été retirés du squelette public** pour garantir une licence MIT pure, respecter strictement les droits d'auteur et protéger la vie privée :

- **Fan art Stargate / MGM** (`USS Daedalus`, `Puddle Jumper`, portes `Stargate` et `DHD`) : marques et œuvres dérivées soumises aux droits de leurs ayants droit et à des licences non commerciales/particulières — retirés intégralement du code, des menus et des assets.
- **Modèles ESA Science Satellite Fleet (`Rosetta` & `Philae`)** : modèles spatiaux soumis aux conditions de l'ESA (interdits de redistribution libre en dépôt MIT) — retirés intégralement.
- **Comète 67P/Tchouri & autres modèles tiers** (sondes spatiales, décors narratifs externes) : retirés pour ne garder que le cœur homelab et éviter toute dépendance de licence tierce.
- **Textures planétaires 2K externes** (ex. Solar System Scope / INOVE s.r.o., sous licence CC BY 4.0 à partir de données NASA) : non incluses ici afin de conserver un dépôt **100 % MIT sans dépendance CC BY**. Elles sont remplacées par nos textures procédurales Canvas 2D MIT.
- **Équipements personnels & télémétrie privée** (système home-cinéma/salon, matériel audio, smartphones, boîtiers/disques spécifiques, adresses IP réelles, noms d'hôtes, scripts de collecte privés) : purgés pour la vie privée.

---

## 3. Ajouter vos propres textures ou modèles 3D (usage privé)

Le squelette reste entièrement ouvert à la personnalisation **pour votre usage strictement privé** :

- **Textures personnalisées :** le champ optionnel `appearance.texture` dans `data/nodes.json` permet de pointer vers une image locale (ex. `assets/textures/ma-planete.jpg`). Si vous utilisez des textures externes (comme Solar System Scope sous CC BY 4.0), respectez impérativement leurs conditions d'attribution (mention « adapté par ») et ne les republiez pas sans vérifier leur licence.
- **Modèles `.glb` personnalisés :** le champ optionnel `appearance.model` dans `data/nodes.json` permet d'habiller un astre avec un `.glb` local chargé via `GLTFLoader`.
- **Objets additionnels :** le dossier [`plugins/`](./plugins/README.md) permet d'ajouter vaisseaux, comètes ou balises sans toucher au moteur 3D, en respectant les licences des assets que vous utilisez.

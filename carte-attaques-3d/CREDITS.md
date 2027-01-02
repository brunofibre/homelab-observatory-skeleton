# Crédits & Licences — Sentinel Defense-Grid (édition publique)

Ce document recense l'ensemble des composants externes et créations procédurales utilisés par [`map-3d.html`](./map-3d.html), leurs sources et leurs conditions de redistribution, dans l'esprit du dépôt `homelab-observatory-skeleton`.

---

## 1. Code original, géométries 3D procédurales, textures et audio (MIT)

Les éléments suivants sont générés intégralement par le code JavaScript / WebGL2 de [`map-3d.html`](./map-3d.html), sans aucun fichier binaire externe :

- **Architecture HTML/CSS/JS, moteur de comètes (`BurstEngine`) et interface tactique** — création originale redistribuable sous licence **MIT**.
- **Modèles 3D procéduraux** (aucun fichier `.glb`/`.gltf`, aucun usage de Three.js) :
  - Dôme / bouclier énergétique hexagonal 3D (`buildHexShieldDomeGeometry` + `createHexShieldCustomLayer`, shaders GLSL ES 3.00) — création originale (**MIT**).
  - Maillage 3D central de pot de miel (`buildHoneypot3DMeshes` + `createGlobeHoneypotCustomLayer`) — création originale (**MIT**).
- **Textures, sprites et icônes** :
  - Sprites générés à la volée via Canvas 2D (`createHoneypotDataURL`, `createHomePlaqueCanvas`) et icônes/favicon SVG inline — création originale (**MIT**), zéro image externe.
- **Audio** :
  - Bruitage d'impact électromagnétique sur le bouclier (`SentinelSFX.playShieldImpact`) généré mathématiquement en temps réel via l'API standard **Web Audio API** — création originale (**MIT**), zéro fichier `.mp3`/`.wav` embarqué.

---

## 2. Bibliothèques JavaScript externes (chargées via CDN `unpkg.com`, versions figées)

Aucun dossier `vendor/` n'est embarqué dans cette version : les deux bibliothèques de rendu sont chargées depuis `unpkg.com` avec versions figées et empreintes d'intégrité cryptographique (SRI SHA-384). Leurs licences libres autorisent également un hébergement local si souhaité (en conservant leurs notices de copyright respectives).

| Bibliothèque | Version figée | Source | Licence | Redistribution |
| :--- | :--- | :--- | :--- | :--- |
| **MapLibre GL JS** (`maplibre-gl.js` + `maplibre-gl.css`) | `5.7.3` | [maplibre.org](https://maplibre.org/) · `https://unpkg.com/maplibre-gl@5.7.3/dist/…` | **BSD-3-Clause** | Libre et compatible MIT (non embarquée ici, chargée via CDN avec SRI) |
| **deck.gl** (`dist.min.js`) | `9.1.15` | [deck.gl](https://deck.gl/) (OpenJS Foundation / vis.gl) · `https://unpkg.com/deck.gl@9.1.15/dist.min.js` | **MIT** | Libre et compatible MIT (non embarquée ici, chargée via CDN avec SRI) |

---

## 3. Données de carte, frontières et polices

Aucune tuile cartographique ni aucun fichier de police n'est redistribué dans ce dossier : ils sont interrogés en ligne à l'affichage.

| Ressource | Source appelée | Licence | Détails & attribution |
| :--- | :--- | :--- | :--- |
| **Tuiles vectorielles mondiales & frontières** | [OpenFreeMap](https://openfreemap.org/) (`https://tiles.openfreemap.org/planet`) | Service OpenFreeMap : **MIT**<br>Schéma [OpenMapTiles](https://openmaptiles.org/) : **CC BY 4.0**<br>Données : **ODbL 1.0** | Données cartographiques **© [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors** (ODbL 1.0). Remplace les serveurs raster `tile.openstreetmap.org` afin de respecter la *Tile Usage Policy* de l'OSMF. |
| **Glyphes cartographiques (`.pbf`, `Noto Sans Bold`)** | [OpenFreeMap](https://openfreemap.org/) (`https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf`) | **SIL Open Font License 1.1 (OFL-1.1)** | Police **Google Noto Sans** convertie en PBF pour le rendu WebGL des étiquettes et compteurs de clusters. |
| **Polices de l'interface (UI)** | Pile typographique système du système d'exploitation (`Segoe UI`, `system-ui`, `sans-serif`, `ui-monospace`, `SFMono-Regular`, `Menlo`, `monospace`) | Polices système de l'OS | Aucun appel réseau ni fichier de police embarqué. |

---

## 4. Données de démo et éléments exclus de la version publique

- **Générateur de démo synthétique (inclus, MIT) :** utilise exclusivement les trois plages IPv4 réservées à la documentation par l'IETF (**RFC 5737** : `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`), des numéros d'AS réservés à la documentation (**RFC 5398** : `64496`–`64501`) et 24 coordonnées publiques de grandes agglomérations mondiales.
- **Aucune base GeoIP tierce embarquée :** aucune base MaxMind GeoLite2 (soumise au contrat propriétaire *GeoLite2 EULA*, non redistribuable publiquement sous MIT) n'est incluse.
- **Aucune base de datacenters tierce embarquée :** aucun jeu de données externe à licence restrictive, non commerciale ou sans licence OSI (PeeringDB, RIPE Atlas, Data Center Atlas, etc.) n'est inclus.
- **Aucun fichier audio tiers :** aucun fichier musical ou bruitage sous licence commerciale / *royalty-free* non redistribuable sous MIT n'est inclus.

Si vous branchez votre propre fichier JSON d'attaques entrantes en local (voir [`README.md`](./README.md)), veillez à respecter les conditions d'utilisation de la source de géolocalisation IP que vous aurez choisie.

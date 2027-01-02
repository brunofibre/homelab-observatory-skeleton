> 🇫🇷 **Français** | [🇬🇧 **English version**](README.en.md)

# Observatoire Homelab 3D & Carte Sectorielle V2 (Squelette 100 % Dynamique)

Un squelette communautaire **léger, hors-ligne (zéro CDN), 100 % piloté par JSON et sous licence MIT pure** pour visualiser votre homelab sous forme de systèmes solaires 3D et de carte sectorielle astrométrique.

> **Construit avec l'aide d'IA** · **Licence MIT** · **Three.js `0.169.0` embarqué en local**

---

## Philosophie du projet

Ce projet est né d'une idée toute simple : partir d'un inventaire 2D classique de machines virtuelles et de conteneurs, puis le faire évoluer progressivement en un **observatoire 3D interactif** où :
- **1 hyperviseur = 1 soleil** (et *N* hyperviseurs = *N* systèmes solaires, sans aucun plafond codé en dur) ;
- **chaque VM, LXC, NAS, routeur ou poste = 1 planète** en orbite autour de son hyperviseur ;
- **chaque conteneur ou script planifié = 1 satellite** en orbite autour de son nœud ;
- **les échanges réseau = des flux lumineux animés** reliant les nœuds, y compris d'un secteur à l'autre.

Aucune donnée d'infrastructure n'est codée en dur dans le JavaScript : **tout se décrit dans deux fichiers JSON** (`data/config.json` et `data/nodes.json`).

---

## Démarrage rapide (zéro build, zéro Internet)

### Méthode recommandée (serveur HTTP local en 1 commande)
Ouvrez un terminal dans ce dossier et lancez :

```bash
python3 -m http.server 8000
```

L'option `--bind 127.0.0.1` est conseillée pour limiter l'écoute à votre machine :

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Sous Windows :

```bat
py -3 -m http.server 8000 --bind 127.0.0.1
```

Si `py` n'est pas reconnu, essayez `python -m http.server 8000 --bind 127.0.0.1`.

Puis ouvrez dans votre navigateur :
- **Observatoire Homelab 3D :** `http://localhost:8000/` (`index.html`)
- **Carte Sectorielle V2 :** `http://localhost:8000/carte-sectorielle.html`

### Ouverture directe en `file://`
Les navigateurs modernes (Firefox, Chrome, Edge) bloquent par défaut les modules JavaScript ES locaux et `fetch()` sur `file://` (politique CORS).
- Si vous ouvrez `index.html` directement en `file://`, un bandeau explicatif s'affiche avec la commande `python3 -m http.server 8000`.
- Une fois lancé en local, le bouton **« Importer JSON… »** permet également de charger et tester à la volée n'importe quel fichier `nodes.json` depuis votre ordinateur.

---

## Architecture 100 % dynamique

```text
homelab-observatory-skeleton/
├── index.html                   # Observatoire Homelab 3D
├── carte-sectorielle.html       # Carte Sectorielle V2 (vue multi-secteurs)
├── data/
│   ├── config.json              # Thème, échelles, vitesses, mode demo/live, plugins
│   ├── nodes.json               # Jeu de démo 100 % fictif (2 hyperviseurs)
│   ├── nodes.schema.json        # Schéma JSON officiel + validation au chargement
│   └── live-sample.json         # Exemple de flux pour le mode live
├── js/                          # Moteur 3D, textures procédurales MIT, validateur, plugins
├── css/observatory.css          # Interface HUD pilotée par variables CSS
├── vendor/three/                # Three.js 0.169.0 local (MIT, zéro CDN)
├── plugins/                     # Extensions locales par liste blanche
├── collectors/                  # Exemple de collecteur externe en lecture seule
└── docs/media/                  # Emplacement prévu pour captures/vidéo purgées
```

### 1. Personnaliser l'affichage (`data/config.json`)
`config.json` contrôle :
- `theme` : palette de couleurs spatiale, couleurs par statut (`online`, `degraded`, `offline`, `maintenance`) et couleurs par type de nœud ;
- `scales` et `orbital` : espacement entre systèmes solaires, rayons par défaut, vitesses orbitales ;
- `display` et `camera` : affichage par défaut des orbites, étiquettes, liens, satellites, champ d'étoiles ;
- `dataSource` : mode actif (`"demo"` ou `"live"`), chemin du jeu démo, endpoint live, intervalle de rafraîchissement ;
- `plugins` : **liste blanche** des plugins locaux autorisés dans `plugins/` ;
- `app.storagePrefix` : préfixe neutre `observatory_` utilisé pour mémoriser uniquement vos préférences locales (`localStorage`).

### 2. Décrire votre infrastructure (`data/nodes.json`)
`nodes.json` contient quatre sections principales :
- `meta` : titre, sous-titre, date de génération et source (`demo`, `live`, `custom`) ;
- `hypervisors` : un tableau d'hyperviseurs (ajoutez-en 1, 2, 5 ou 12 : chaque hyperviseur crée automatiquement son système solaire ; si `position` est omis, le moteur les dispose en cercle automatiquement) ;
- `nodes` : vos VMs, LXC, NAS, routeurs ou postes reliés à un `hypervisorId`, avec leurs `containers`, `scripts`, `metrics` et `appearance` ;
- `links` : liens réseau animés entre nœuds ou entre hyperviseurs.

**Validation automatique :** au chargement, l'interface vérifie `nodes.json` contre `data/nodes.schema.json`. Si un champ est mal orthographié, manquant ou référence un `hypervisorId` inexistant, un panneau clair liste précisément les champs à corriger.

**Textures et modèles optionnels :** par défaut, toutes les planètes et étoiles utilisent des **textures procédurales Canvas 100 % MIT** (`appearance.surface` : `star`, `gas_giant`, `ice_giant`, `terrestrial`, `oceanic`, `rocky`, `desert`, `lunar`). Vous pouvez optionnellement renseigner dans `nodes.json` :
- `appearance.texture` : chemin relatif local vers votre propre texture image ;
- `appearance.model` : chemin relatif local vers votre propre modèle `.glb`.

**Exemple minimal :** le fichier ci-dessous (1 hyperviseur, 2 nœuds, 1 lien ; adresses de documentation RFC 5737 uniquement) est conforme à `data/nodes.schema.json`. Vous pouvez l'enregistrer à la place de `data/nodes.json`, ou le tester avec le bouton **« Importer JSON… »**.

```json
{
  "$schema": "./nodes.schema.json",
  "schemaVersion": "1.0.0",
  "meta": {
    "title": "Mon observatoire",
    "subtitle": "Exemple minimal — données fictives",
    "generatedAt": "2026-11-28T19:00:00Z",
    "source": "custom"
  },
  "hypervisors": [
    {
      "id": "hypervisor-01",
      "name": "hypervisor-01",
      "sectorLabel": "Secteur principal",
      "role": "Hyperviseur de calcul",
      "address": "198.51.100.10",
      "status": "online",
      "appearance": {
        "color": "#f59e0b",
        "accentColor": "#fef08a",
        "radius": 6.0,
        "surface": "star"
      }
    }
  ],
  "nodes": [
    {
      "id": "vm-apps",
      "name": "vm-apps",
      "type": "vm",
      "hypervisorId": "hypervisor-01",
      "role": "Hôte applicatif",
      "address": "198.51.100.30",
      "status": "online",
      "appearance": {
        "color": "#10b981",
        "accentColor": "#6ee7b7",
        "radius": 2.4,
        "surface": "terrestrial"
      },
      "metrics": {
        "cpuPercent": 35,
        "ramPercent": 60,
        "storagePercent": 40,
        "uptimeDays": 12
      },
      "containers": [
        {
          "id": "ct-wiki",
          "name": "docs-wiki",
          "image": "wiki:stable",
          "status": "running",
          "color": "#34d399"
        }
      ],
      "scripts": [
        {
          "id": "job-backup",
          "name": "backup.sh",
          "schedule": "0 3 * * *",
          "status": "ok",
          "color": "#fbbf24"
        }
      ]
    },
    {
      "id": "nas-01",
      "name": "nas-01",
      "type": "nas",
      "hypervisorId": "hypervisor-01",
      "role": "Stockage partagé",
      "address": "198.51.100.40",
      "status": "online",
      "appearance": {
        "color": "#f97316",
        "accentColor": "#fed7aa",
        "radius": 3.0,
        "surface": "gas_giant",
        "rings": true
      }
    }
  ],
  "links": [
    {
      "from": "vm-apps",
      "to": "nas-01",
      "label": "Stockage NFS",
      "protocol": "NFSv4",
      "bandwidthMbps": 800,
      "color": "#fb923c",
      "bidirectional": true
    }
  ]
}
```

### 3. Passer en mode `live` (`collectors/`)
Le moteur 3D ne se connecte jamais à vos machines : il lit un simple JSON produit par un collecteur externe en lecture seule.
1. Testez l'exemple fictif fourni :
   ```bash
   python3 collectors/example-collector.py --output data/live-sample.json
   ```
2. Cliquez sur **Live** en haut de l'interface (ou réglez `"mode": "live"` dans `data/config.json`).
3. Consultez [collectors/README.md](./collectors/README.md) pour brancher votre propre script en lecture seule.

### 4. Ajouter un plugin local (`plugins/`)
Créez un fichier `./plugins/mon-objet.plugin.js` puis ajoutez son chemin dans le tableau `plugins` de `data/config.json`.
Un exemple complet prêt à l'emploi (`plugins/example-beacon.plugin.js`) et sa documentation sont fournis dans [plugins/README.md](./plugins/README.md).
Par sécurité, le chargeur n'accepte que des chemins locaux sous `./plugins/*.js` listés dans `config.json` (aucun `eval`, aucun `new Function`, aucune URL distante).

---

## Dépannage

| Symptôme | Que faire |
| :--- | :--- |
| Page blanche, ou bandeau **« Ouverture directe en file:// … »** | Vous avez ouvert le fichier par double-clic. Lancez le serveur local (voir **Démarrage rapide** plus haut) puis ouvrez `http://127.0.0.1:8000/`. Boutons du panneau : **Charger un fichier nodes.json local** ou **Réessayer**. |
| Panneau **« Impossible de charger data/config.json »** | Le serveur n'est pas lancé dans le **bon** dossier (celui qui contient `index.html` et `data/`). |
| Panneau **« Fichier d'infrastructure invalide »** ou **« Fichier JSON local invalide »** | Le JSON est cassé ou ne respecte pas le schéma. Le panneau liste chaque champ (`chemin — message`). Comparez avec `data/nodes.schema.json`, corrigez, puis **Réessayer** / réimportez. Un contrôle rapide : `python3 -m json.tool data/nodes.json`. |
| Le mode **Live** ne change rien, ou les métriques ne bougent pas | Vérifiez `dataSource.liveEndpoint` et relancez `python3 collectors/example-collector.py --output data/live-sample.json`. Le rafraîchissement suit `liveRefreshSeconds`. |
| Un plugin n'apparaît pas | Il doit être dans `plugins/`, se terminer par `.js`, et être **écrit en toutes lettres** dans le tableau `plugins` de `config.json`. Sinon il est rejeté (voir **© Crédits**). |
| Rien ne s'affiche, sans bandeau clair | Ouvrez la console du navigateur avec **F12**, onglet **Console**. Les erreurs apparaissent en rouge. Un rechargement forcé (Ctrl+Maj+R) aide parfois après une modification de fichier. |

---

## Complément : carte 3D des attaques entrantes

Le dossier [`carte-attaques-3d/`](./carte-attaques-3d/) contient une carte monde 3D des attaques entrantes (globe et carte inclinée à 45°, bouclier hexagonal, comètes), dans un seul fichier HTML. Elle démarre en mode démo avec des données fictives et peut lire vos propres fichiers JSON, y compris vos alertes CrowdSec. Tout est expliqué dans [son README](./carte-attaques-3d/README.md).

---

## Jusqu'où je suis allé

> *« Votre imagination est la seule limite. Voici ce que j'en ai fait : vaisseaux, comète, portes, carte sectorielle… Ces éléments ont été retirés du squelette public pour respecter les droits d'auteur (fan art Stargate/MGM, modèles tiers) et ma vie privée. À vous de créer ou récupérer les vôtres, pour un usage privé et en respectant leurs licences. »*

*Emplacement réservé dans [`docs/media/`](./docs/media/) pour ajouter des captures d'écran ou une courte vidéo préalablement purgées de toute adresse IP, nom d'hôte ou trace privée :*

![Aperçu Observatoire 3D](./docs/media/observatoire-apercu.png)
![Aperçu Carte Sectorielle](./docs/media/carte-sectorielle-apercu.png)

---

## Une base saine, à vous de jouer

Ce squelette a été rendu public pour une raison simple : poser une **base propre**, que chacun puisse reprendre sans mauvaise surprise.

Il est sous licence MIT. Il n'embarque aucun modèle, aucune texture ni aucune police sous licence douteuse : les planètes sont dessinées par le programme, et Three.js est présent en local, lui aussi sous MIT. Il ne contient aucune donnée privée. Rien de votre infrastructure n'est « en dur » dans le code : tout passe par le JSON et par un schéma qui dit clairement ce qui est accepté.

À partir de là, **chacun peut faire aussi bien, ou mieux** — avec une IA, ou entièrement à la main. Ce n'est pas un tour de passe-passe. Le code est découpé en petits fichiers lisibles (`js/`, `plugins/`, `collectors/`). On peut le lire, le copier, le modifier, le relancer, et voir le résultat tout de suite.

Si vous vous faites aider par une IA : gardez la main. Demandez-lui d'abord de lire et de proposer, puis de ne modifier qu'après votre accord. Relisez ce qu'elle écrit, testez dans le navigateur, avancez par petites étapes. Faites une copie de sauvegarde **en dehors** du dépôt avant une modification (`../bak/`, comme expliqué dans [GUIDE_IA.md](./GUIDE_IA.md)). Ne lui donnez jamais un mot de passe, un jeton, une vraie adresse IP, un journal brut, ni un dossier qui contient vos sources privées.

Si vous travaillez sans IA : vous avez le même point de départ. Les fichiers sont courts, les noms sont explicites, le validateur vous dit quel champ corriger. Vous n'avez pas à tout réécrire pour ajouter une machine, un lien ou une couleur.

La démo livrée n'est qu'un exemple. Les vaisseaux, les portes et les décors de la version personnelle d'origine n'ont pas été inclus, pour respecter les droits d'auteur et la vie privée. À vous d'inventer les vôtres, pour un usage privé et en respectant leurs licences.

Votre imagination est la limite.

---

## Support & personnalisation avec des IA

Je ne suis pas programmeur : j'ai conçu et assemblé ce projet en pilotant des IA. **Je n'assure donc pas de support individuel** (dépannage réseau, adaptation à des environnements spécifiques ou demandes de fonctionnalités sur mesure).

Le squelette est volontairement découpé en petits modules propres et documentés pour que vous puissiez le personnaliser facilement à l'aide de vos propres IA / assistants de code. Avant de vous lancer, lisez le guide pratique [GUIDE_IA.md](./GUIDE_IA.md).

---

## Liste de contrôle avant publication d'un fork / dépôt public

Si vous personnalisez ce projet et décidez de le publier :
1. Vérifiez qu'aucune donnée privée (IP LAN, domaine privé, mot de passe, jeton API, chemin personnel) ne figure dans vos fichiers.
2. **Audit de secrets recommandé :** exécutez [`gitleaks`](https://github.com/gitleaks/gitleaks) (`gitleaks dir .`, ou l'ancienne commande encore acceptée `gitleaks detect --no-git --source .`) ou [`trufflehog`](https://github.com/trufflesecurity/trufflehog) (`trufflehog filesystem .`) avant toute mise en ligne — ces scanners complètent utilement les vérifications manuelles et ne sont pas embarqués dans ce dépôt.
3. Consultez [CREDITS.md](./CREDITS.md) et vérifiez les licences de tout asset ajouté.
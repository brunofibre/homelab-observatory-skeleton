# Sentinel Defense-Grid — Carte des attaques 3D (édition publique)

Squelette communautaire mono-fichier ([`map-3d.html`](./map-3d.html)) permettant de visualiser en 3D des attaques réseau entrantes bloquées par un bouclier énergétique hexagonal. Cette version publique ne contient aucune donnée réelle, aucune coordonnée privée ni aucun mécanisme de piégeage serveur.

---

![Carte plate inclinée à 45°, panneau latéral ouvert, mode démo](./docs/media/apercu-carte-45.png)

![Globe 3D avec la zone protégée masquée sous le bouclier](./docs/media/apercu-globe.png)

*Captures en mode démo : adresses de documentation RFC 5737 et villes tirées au hasard, aucune donnée réelle.*

---

## 1. Ce que c'est

- **Double projection 3D temps réel :** bascule instantanée entre **Carte plate inclinée à 45°** (plateau tactique) et **Globe 3D à 0°**, propulsée par MapLibre GL JS, deck.gl et deux couches WebGL2 natives (shaders GLSL ES 3.00).
- **Bouclier hexagonal 3D & masquage cible :** la position protégée est entourée d'un disque opaque de `1,5 km` sous un dôme énergétique hexagonal 3D qui intercepte les comètes entrantes (scans, rafales « Banger », couloirs chauds) avec onde de choc et son d'impact synthétisé en Web Audio API.
- **Mode démo RFC 5737 automatique :** à l'ouverture, un bandeau **« DÉMO, données fictives »** s'affiche et un générateur autonome anime la carte à partir des seules plages IPv4 réservées à la documentation (**RFC 5737** : `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) et de 24 villes mondiales ancrées à terre.

---

## 2. Comment la lancer

Un navigateur récent compatible **WebGL2** et un accès Internet (pour charger MapLibre GL JS et deck.gl depuis `unpkg.com` ainsi que le fond vectoriel et les glyphes depuis `tiles.openfreemap.org`) suffisent.

### Option A — Ouverture directe sans serveur (`file://`)

Ouvrez simplement [`map-3d.html`](./map-3d.html) dans votre navigateur (double-clic ou `Fichier > Ouvrir`). Le générateur de démo démarre immédiatement et vous pouvez importer vos propres fichiers JSON via le bouton **« 📂 Charger un JSON… »** du panneau latéral.

### Option B — Petit serveur HTTP local

Utile si vous souhaitez que la page lise automatiquement un fichier JSON local via `CUSTOM_DATA_URL` ou `CUSTOM_LIVE_URL` :

```bash
cd public
python3 -m http.server 8000 --bind 127.0.0.1
```

Ouvrez ensuite `http://127.0.0.1:8000/map-3d.html`.

---

## 3. Régler la cible et brancher ses propres données

### 3.1. Régler la position du bouclier

Modifiez la constante unique tout en haut de la balise `<script>` dans [`map-3d.html`](./map-3d.html) (par défaut `[0, 0]`) :

```js
const TARGET_COORDS = [0, 0]; // [latitude, longitude]
```

Toutes les heures affichées utilisent automatiquement le fuseau horaire local du navigateur.

### 3.2. Charger un fichier JSON à la main (fonctionne même en `file://`)

1. Ouvrez le panneau latéral (bouton à gauche ou touche `P`).
2. Cliquez sur **« 📂 Charger un JSON… »** et sélectionnez votre fichier `.json`.
3. Le mode démo et le bandeau « DÉMO, données fictives » se coupent automatiquement (recocher *Mode démo RFC 5737* permet d'y revenir à tout moment).

### 3.3. Brancher une source JSON automatique (avec serveur HTTP local)

Renseignez l'une ou les deux constantes situées juste sous `TARGET_COORDS` dans [`map-3d.html`](./map-3d.html) :

```js
const CUSTOM_DATA_URL = './attaques-index.json'; // index complet (rafraîchi toutes les 60 s)
const CUSTOM_LIVE_URL = './attaques-live.json';  // optionnel : nouveaux hits (rafraîchi toutes les 15 s)
```

### 3.4. Formats JSON acceptés

Deux formats simples sont reconnus aussi bien par **« 📂 Charger un JSON… »** que par `CUSTOM_DATA_URL` :

1. **Format index agrégé par IP (`ips`) :**

```json
{
  "generated": "2027-01-02T12:00:00Z",
  "total": 18,
  "ips": [
    {
      "ip": "192.0.2.10",
      "n": 12,
      "first": "2027-01-02T10:15:00Z",
      "last": "2027-01-02T11:58:00Z",
      "cc": "DE",
      "country": "Allemagne",
      "city": "Francfort",
      "lat": 50.1700,
      "lon": 8.6500,
      "acc": 10,
      "asn": 64496,
      "as_org": "EXAMPLE-CLOUD",
      "infra": "cloud",
      "tor": 0
    },
    {
      "ip": "198.51.100.42",
      "n": 6,
      "last": "2027-01-02T11:59:30Z",
      "cc": "JP",
      "country": "Japon",
      "city": "Tokyo",
      "lat": 35.6950,
      "lon": 139.5600,
      "acc": 15,
      "asn": 64498,
      "as_org": "EXAMPLE-SCANNER",
      "infra": "scanner"
    }
  ]
}
```

2. **Format liste d'événements (`hits` ou tableau racine `[...]`), également utilisé par `CUSTOM_LIVE_URL` :**

```json
{
  "hits": [
    {
      "event_id": "demo-0001",
      "ts": "2027-01-02T12:01:05Z",
      "ip": "203.0.113.77",
      "count": 1,
      "cc": "CA",
      "country": "Canada",
      "city": "Montréal",
      "lat": 45.5080,
      "lon": -73.6350,
      "acc": 10,
      "asn": 64497,
      "as_org": "EXAMPLE-HOSTING",
      "infra": "hosting"
    }
  ]
}
```

*(Valeurs reconnues pour `infra` : `cloud`, `hosting`, `cdn`, `scanner`, `other` ; `tor: 1` signale un nœud de sortie Tor.)*

### 3.5. Brancher CrowdSec (lecture seule)

Si vous utilisez [CrowdSec](https://www.crowdsec.net/), ses alertes contiennent déjà l'IP, le pays, l'ASN et des coordonnées (grâce à l'enrichissement GeoIP installé par défaut). Le petit filtre [`outils/crowdsec-vers-carte.jq`](./outils/crowdsec-vers-carte.jq) les convertit au format `ips` ci-dessus. Il ne fait que **lire** : aucune décision, aucun ban n'est modifié.

Il faut `jq` sur la machine qui lance la commande.

```bash
# CrowdSec installé directement sur la machine
cscli alerts list -o json --since 24h --limit 0 | jq -f outils/crowdsec-vers-carte.jq > attaques-index.json

# CrowdSec en conteneur Docker (nom du conteneur : crowdsec)
docker exec crowdsec cscli alerts list -o json --since 24h --limit 0 | jq -f outils/crowdsec-vers-carte.jq > attaques-index.json

# CrowdSec sur une autre machine (serveur, NAS…), filtre lancé depuis votre PC
ssh mon-serveur 'docker exec crowdsec cscli alerts list -o json --since 24h --limit 0' | jq -f outils/crowdsec-vers-carte.jq > attaques-index.json
```

Dans ce dernier cas, seul le PC a besoin de `jq` et du filtre : le serveur ne fait qu'exporter ses alertes.

Ensuite, soit vous chargez `attaques-index.json` avec **« 📂 Charger un JSON… »**, soit vous le placez à côté de `map-3d.html` et vous renseignez `CUSTOM_DATA_URL = './attaques-index.json'` (section 3.3). Pour une carte qui se met à jour seule, relancez la commande toutes les quelques minutes avec une tâche planifiée (`cron` ou un timer systemd).

Quelques précisions :

- Seules les alertes visant une **IP** et portant des coordonnées sont gardées ; les alertes sur une plage entière ou sans GeoIP sont ignorées.
- `n` additionne les événements de toutes les alertes d'une même IP ; `first` et `last` viennent des dates de début et de fin des alertes.
- La position GeoIP est approximative (souvent la ville, parfois seulement le pays) : le filtre indique une précision de `50` (champ `acc`), à ajuster si besoin.
- `country`, `city`, `infra` et `tor` ne sont pas fournis par CrowdSec : la carte affiche alors le code pays seul.
- **Le fichier produit contient de vraies IP d'attaquants.** Gardez-le chez vous et ne le publiez pas avec votre version.

---

## 4. Raccourcis clavier

| Touche | Action |
| :--- | :--- |
| `R` | Revenir à la vue monde 45° (ou recentrer le globe) |
| `P` | Ouvrir / fermer le panneau latéral |
| `H` | Masquer / afficher l'habillage et les étiquettes |
| `Espace` | Mettre en pause / reprendre l'animation |
| `M` | Activer / couper le son d'impact du bouclier |
| `+` / `−` | Zoomer / dézoomer |
| `B` | Lancer une rafale « Banger » (en mode démo) |
| `Échap` | Fermer la légende, les crédits ou la popup active |

---

## 5. Crédits

- Voir [`CREDITS.md`](./CREDITS.md) pour l'inventaire complet des bibliothèques, fonds cartographiques, polices et licences.

---

## 6. Comment le fichier est rangé : des blocs

Tout tient dans un seul fichier, [`map-3d.html`](./map-3d.html), mais le script est découpé en **blocs**. Chaque bloc commence par un bandeau de commentaire `// ====…` suivi de son titre. Pour trouver un bloc, cherchez son titre avec `Ctrl+F` (les numéros de ligne bougent à chaque modification, les titres non).

| Bloc (titre à chercher) | À quoi il sert | Faut-il y toucher ? |
| :--- | :--- | :--- |
| `Configuration publique` | `TARGET_COORDS`, `CUSTOM_DATA_URL`, `CUSTOM_LIVE_URL` | **Oui, c'est le seul endroit prévu pour vos réglages** |
| `Pot de miel 3D procédural` | Forme 3D du pot au centre | Seulement pour changer son apparence |
| `CustomLayer WebGL natif MapLibre pour le pot de miel 3D en mode GLOBE` | Affichage du pot sur le globe | Non, sauf si vous savez ce que vous faites |
| `Bouclier énergétique hexagonal 3D` | Dôme hexagonal et ondes d'impact (shaders) | Non, sauf si vous savez ce que vous faites |
| `Style de Neon web adapté au schéma OpenMapTiles` | Couleurs du fond de carte | Oui, pour changer l'ambiance visuelle |
| `Gestionnaire des comètes 3D + Banger` | Moteur des comètes et des rafales | **Non, c'est le cœur du moteur** |
| `État global` | Données chargées en mémoire | Non |
| `Popups, filtres, compteurs et tableaux` | Fiches IP, tableaux AS et opérateurs | Oui, pour les textes et les colonnes |
| `Rendu deck.gl 3D` | Dessin des arcs et points 3D | Non, sauf si vous savez ce que vous faites |
| `Générateur de démo RFC 5737` | Démo fictive et lecture de vos JSON | Oui, pour brancher une autre source |
| `Bascule Plat / Globe` | Passage carte 45° et globe | **Non, réglage fin et fragile** |
| `Panneau rétractable` | Panneau latéral et ses options | Oui, pour les libellés |
| `Initialisation MapLibre GL JS` | Démarrage de la page | Non |

Les blocs marqués « Non » fonctionnent ensemble au millimètre : une petite modification peut faire disparaître le pot pendant une bascule ou figer les comètes. Si vous les modifiez, faites-le un par un et testez aussitôt.

---

## 7. Avec ou sans IA

Je ne suis pas programmeur : cette carte a été conçue et assemblée **en pilotant des IA et des bots**, étape par étape, avec relecture et tests à chaque fois. Si vous savez coder, vous n'en aurez pas besoin : les blocs sont commentés et le fichier se lit de haut en bas. Sinon, une IA ou un assistant de code sera nécessaire pour aller au-delà des réglages de la section 3.

Si vous vous faites aider par une IA, gardez la main :

1. **Sauvegarde d'abord.** Avant toute modification, copiez le fichier **en dehors** du dossier du dépôt, avec la date dans le nom :
   ```bash
   mkdir -p ../bak
   cp map-3d.html "../bak/map-3d.html.$(date +%Y%m%d-%H%M%S).bak"
   ```
2. **Lecture avant écriture.** Demandez à l'IA de lire le fichier et de vous dire quel bloc elle compte modifier, et comment. Ne la laissez écrire qu'après votre accord.
3. **Un seul bloc à la fois.** Nommez-lui le bloc visé (par son titre) et interdisez-lui explicitement de toucher aux autres, surtout au moteur des comètes, à la boucle de rendu et à la bascule Plat / Globe. Les IA ont tendance à « optimiser » ce qu'on ne leur a pas demandé.
4. **Demandez le diff.** Faites-vous montrer uniquement les lignes changées, pas le fichier entier réécrit.
5. **Testez tout de suite.** Rechargez la page, basculez plusieurs fois entre carte et globe, lancez une rafale (`B`). Si quelque chose casse, revenez à votre sauvegarde.
6. **Aucun secret dans un prompt.** Ni mot de passe, ni jeton, ni vraie adresse IP, ni journal brut, ni coordonnées de votre domicile. Utilisez les plages de documentation (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`).

---

## 8. Jusqu'où je suis allé

> *« Votre imagination est la seule limite. »*

Ma version personnelle est branchée sur de vrais journaux et contient des éléments qui ont été retirés de cette édition, pour des raisons de vie privée et de sécurité. Ce qui reste ici est une base propre : aucune donnée réelle, aucun fichier son ou image externe, tout est dessiné par le programme. À vous d'y ajouter vos propres idées, pour un usage privé et en respectant les licences de ce que vous ajoutez.

---

## 9. Support

**Je n'assure pas de support individuel** (dépannage réseau, adaptation à un environnement précis, fonctionnalités sur mesure). Le fichier est volontairement commenté et découpé en blocs pour que vous puissiez le faire évoluer vous-même, à la main ou avec vos propres IA.

---

## 10. Avant de publier votre propre version

1. Vérifiez qu'aucune donnée privée ne figure dans le fichier : IP réelles, domaine privé, mot de passe, jeton, chemin personnel, et surtout **les vraies coordonnées de `TARGET_COORDS`** si elles pointent chez vous.
2. Passez un scanner de secrets avant la mise en ligne, par exemple [`gitleaks`](https://github.com/gitleaks/gitleaks) (`gitleaks dir .`) ou [`trufflehog`](https://github.com/trufflesecurity/trufflehog) (`trufflehog filesystem .`).
3. Relisez [`CREDITS.md`](./CREDITS.md) et vérifiez la licence de tout ce que vous ajoutez.

# Collecteur externe (`collectors/`)

L'Observatoire 3D et la Carte Sectorielle ne se connectent jamais directement à vos serveurs : ils se contentent de lire un fichier JSON conforme à `data/nodes.schema.json`.

## Principe en mode `live`
1. Un script externe en **lecture seule** collecte l'état de votre infrastructure (API hyperviseur, métriques, inventaire conteneurs) et écrit un fichier JSON propre, sans mots de passe ni jetons.
2. Dans `data/config.json`, réglez :
   - `"mode": "live"`
   - `"liveEndpoint": "./data/live-sample.json"` (ou le chemin/URL locale servie par votre serveur HTTP interne).
3. L'interface recharge automatiquement ce JSON toutes les `liveRefreshSeconds` secondes, sans aucune modification du moteur 3D.

## Tester l'exemple fourni

```bash
python3 collectors/example-collector.py --output data/live-sample.json
```

Le script `example-collector.py` ne lit aucune ressource système réelle : il produit uniquement des valeurs fictives pour démontrer le format attendu.

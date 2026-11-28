# Guide « Garde-fous & Bonnes pratiques IA »

Ce guide résume les réflexes simples et efficaces pour faire évoluer ce squelette avec l'aide d'IA **sans casser votre projet ni exposer vos données privées**, même sans être programmeur.

---

## 1. Sauvegarde `.bak` horodatée avant toute modification

Avant de demander à une IA de modifier un fichier qui fonctionne, faites **toujours** une copie de sauvegarde horodatée **en dehors** du dossier du projet (par exemple dans `../bak/`) :

```bash
mkdir -p ../bak
cp js/observatory-app.js "../bak/observatory-app.js.$(date +%Y%m%d-%H%M%S).bak"
```

- Si une modification introduit une régression, vous revenez à l'état précédent en une seconde.
- Garder les `.bak` **hors du dépôt** évite de publier accidentellement d'anciennes versions.

---

## 2. Travailler en lecture seule d'abord (`mode=ro`)

Avant d'écrire la moindre ligne de code :
1. Demandez à l'IA d'**inspecter** les fichiers existants en lecture seule et de vous présenter son plan ou son inventaire.
2. Validez explicitement (« go ») avant de l'autoriser à créer ou modifier des fichiers.
3. Pour vos scripts de collecte en mode `live`, privilégiez toujours des comptes/jetons d'API strictement en **lecture seule** (`mode=ro`) : l'observatoire n'a jamais besoin de droits d'écriture ou d'administration sur vos serveurs.

---

## 3. Ne jamais coller de secrets ou d'infos privées dans un prompt

Interdiction stricte de copier-coller dans une conversation IA :
- mots de passe, clés SSH, jetons API, certificats privés (`-----BEGIN …`) ;
- adresses IP réelles (LAN ou publiques), adresses MAC, noms de domaines privés ;
- noms d'hôtes réels, chemins personnels contenant votre prénom ou identifiant système ;
- journaux bruts contenant des alertes sécurité ou des identifiants clients.

**Bon réflexe :** remplacez toujours vos valeurs réelles par des exemples génériques (`hypervisor-01`, `vm-apps`, `198.51.100.10`, `203.0.113.20` — plages réservées RFC 5737 pour la documentation).

---

## 4. Avancer par petites étapes validées

Plutôt que de demander « refais toute l'interface et ajoute 10 fonctionnalités d'un coup » :
- découpez en **petites étapes indépendantes** (1 module = 1 objectif clair) ;
- testez dans le navigateur après chaque étape ;
- demandez à l'IA de vous montrer le `diff` (les lignes réellement modifiées) afin de garder la maîtrise.

---

## 5. Valider la syntaxe et les données après chaque édition

Après chaque modification, lancez ces vérifications locales simples :

```bash
# 1. Syntaxe de tous les fichiers JavaScript
for f in js/*.js plugins/*.js; do node --check "$f" && echo "OK: $f"; done

# 2. Syntaxe du collecteur Python (sans laisser de cache local)
python3 -B -m py_compile collectors/example-collector.py

# 3. Validation JSON rapide
python3 -m json.tool data/config.json > /dev/null && echo "config.json OK"
python3 -m json.tool data/nodes.json > /dev/null && echo "nodes.json OK"
```

---

## 6. Auditer avant tout partage public

Avant de partager un dossier ou de publier un dépôt :
- vérifiez qu'aucune IP LAN, nom personnel ou donnée réelle n'a glissé dans le code ou les commentaires (`grep`) ;
- vérifiez qu'aucune donnée d'infrastructure n'est écrite en dur dans `js/` (tout doit rester dans `data/*.json`) ;
- nettoyez les métadonnées EXIF de vos captures d'écran (ex. `exiftool -all=`) avant de les placer dans `docs/media/` ;
- **scan de secrets recommandé :** exécutez **`gitleaks`** (`gitleaks detect --no-git --source .`) ou **`trufflehog`** (`trufflehog filesystem .`) avant toute publication.

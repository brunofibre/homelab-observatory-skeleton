# Extensions locales (`plugins/`)

Ce dossier permet d'ajouter vos propres objets 3D (balises, vaisseaux, comètes, portails ou indicateurs personnalisés) **sans modifier le moteur principal**.

## Règles de sécurité
- Seuls les fichiers explicitement inscrits dans le tableau `plugins` de `data/config.json` sont chargés (**liste blanche**).
- Seuls les chemins locaux relatifs de la forme `./plugins/<nom>.js` sont acceptés.
- Aucune URL distante (`http://`, `https://`, `//`), aucun parcours de dossier (`..`), aucun `eval` ni `new Function`.

## Contrat minimal d'un plugin

Créez un fichier `./plugins/mon-objet.plugin.js` qui exporte un objet par défaut :

```js
export default {
  id: 'mon-objet',
  name: 'Mon Objet 3D',
  version: '1.0.0',
  description: 'Description courte affichée dans la fenêtre Crédits.',

  init(ctx) {
    // ctx contient : THREE, scene, camera, group, config, data, sceneState, viewMode
    // Ajoutez vos maillages dans ctx.group
  },

  update(ctx, dt, elapsed) {
    // Appelé à chaque image (optionnel)
  },

  dispose(ctx) {
    // Libération mémoire lors d'un rechargement de données (optionnel)
  }
};
```

Puis déclarez-le dans `data/config.json` :

```json
"plugins": [
  "./plugins/example-beacon.plugin.js",
  "./plugins/mon-objet.plugin.js"
]
```

Pour désactiver tous les plugins, laissez simplement `"plugins": []`.

/**
 * Chargeur de plugins strictement restreint par liste blanche (config.json).
 * Sécurité : fichiers locaux sous ./plugins/*.js uniquement, aucun eval,
 * aucun new Function, aucune URL distante, aucun parcours de répertoire.
 */

const SAFE_PLUGIN_PATH = /^(?:\.\/)?plugins\/[a-zA-Z0-9._-]+\.js$/;
const FORBIDDEN_SCHEME = /(?:^[a-zA-Z][a-zA-Z0-9+.-]*:|^\/\/|\.\.|\\|\?|#)/;

export function isAllowedLocalPluginPath(entry) {
  if (typeof entry !== 'string') return false;
  const trimmed = entry.trim();
  if (!trimmed || FORBIDDEN_SCHEME.test(trimmed)) return false;
  return SAFE_PLUGIN_PATH.test(trimmed);
}

export class PluginManager {
  constructor() {
    this.loaded = [];
    this.rejected = [];
  }

  async loadFromConfig(config, context) {
    this.disposeAll(context);
    this.loaded = [];
    this.rejected = [];

    const allowlist = Array.isArray(config?.plugins) ? config.plugins : [];
    for (const rawPath of allowlist) {
      if (!isAllowedLocalPluginPath(rawPath)) {
        this.rejected.push({
          path: String(rawPath),
          reason: 'Chemin refusé (seuls les fichiers locaux ./plugins/<nom>.js sont autorisés).'
        });
        continue;
      }

      const normalized = rawPath.startsWith('./') ? `../${rawPath.slice(2)}` : `../${rawPath}`;
      try {
        const mod = await import(normalized);
        const plugin = mod?.default || mod?.plugin;
        if (!plugin || typeof plugin !== 'object' || typeof plugin.init !== 'function') {
          this.rejected.push({
            path: rawPath,
            reason: 'Le module ne fournit pas un export par défaut avec une méthode init(ctx).'
          });
          continue;
        }

        const pluginGroup = new context.THREE.Group();
        pluginGroup.name = `plugin_${plugin.id || rawPath}`;
        context.scene.add(pluginGroup);

        const pluginContext = {
          ...context,
          group: pluginGroup
        };

        await plugin.init(pluginContext);
        this.loaded.push({
          id: plugin.id || rawPath,
          name: plugin.name || rawPath,
          version: plugin.version || '1.0.0',
          description: plugin.description || '',
          path: rawPath,
          plugin,
          context: pluginContext
        });
      } catch (err) {
        this.rejected.push({
          path: rawPath,
          reason: `Échec du chargement : ${err.message}`
        });
      }
    }

    return { loaded: this.loaded, rejected: this.rejected };
  }

  update(dt, elapsed) {
    for (const entry of this.loaded) {
      if (typeof entry.plugin.update === 'function') {
        try {
          entry.plugin.update(entry.context, dt, elapsed);
        } catch {
          // Un plugin en erreur n'interrompt pas la boucle 3D
        }
      }
    }
  }

  disposeAll(context) {
    for (const entry of this.loaded) {
      try {
        if (typeof entry.plugin.dispose === 'function') {
          entry.plugin.dispose(entry.context);
        }
      } catch {
        // Nettoyage tolérant aux erreurs
      }
      if (entry.context?.group && context?.scene) {
        context.scene.remove(entry.context.group);
      }
    }
    this.loaded = [];
  }
}

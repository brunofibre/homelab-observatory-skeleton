/**
 * Couche « source de données » interchangeable (demo / live / fichier local).
 * Aucune donnée d'infrastructure n'est codée en dur dans ce module.
 */

import { validateInfrastructureData } from './schema-validator.js';

const DEFAULT_CONFIG_PATH = './data/config.json';

function storageKey(config, suffix) {
  const prefix = config?.app?.storagePrefix || 'observatory_';
  return `${prefix}${suffix}`;
}

export function getStoredMode(config) {
  try {
    const saved = window.localStorage.getItem(storageKey(config, 'source_mode'));
    if (saved === 'demo' || saved === 'live') {
      return saved;
    }
  } catch {
    // Stockage local indisponible (mode privé strict)
  }
  return config?.dataSource?.mode === 'live' ? 'live' : 'demo';
}

export function setStoredMode(config, mode) {
  if (mode !== 'demo' && mode !== 'live') return;
  try {
    window.localStorage.setItem(storageKey(config, 'source_mode'), mode);
  } catch {
    // Ignoré si stockage indisponible
  }
}

export function getStoredPrefs(config) {
  try {
    const raw = window.localStorage.getItem(storageKey(config, 'prefs'));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function setStoredPrefs(config, patch) {
  try {
    const current = getStoredPrefs(config);
    const merged = { ...current, ...patch };
    window.localStorage.setItem(storageKey(config, 'prefs'), JSON.stringify(merged));
  } catch {
    // Ignoré si stockage indisponible
  }
}

async function fetchJsonStrict(url) {
  let response;
  try {
    response = await fetch(url, { cache: 'no-store' });
  } catch (err) {
    const isFileProto = window.location.protocol === 'file:';
    const error = new Error(
      isFileProto
        ? `Lecture impossible en file:// sur « ${url} » (restriction CORS du navigateur). Lancez « python3 -m http.server 8000 » ou chargez votre JSON manuellement.`
        : `Impossible de contacter la source « ${url} » (${err.message}).`
    );
    error.isFileProtocolError = isFileProto;
    throw error;
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} lors du chargement de « ${url} ».`);
  }

  try {
    return await response.json();
  } catch (err) {
    throw new Error(`Syntaxe JSON invalide dans « ${url} » : ${err.message}`);
  }
}

export async function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  const cfg = await fetchJsonStrict(configPath);
  if (!cfg || typeof cfg !== 'object' || !cfg.dataSource) {
    throw new Error(`Le fichier de configuration « ${configPath} » est incomplet (section dataSource manquante).`);
  }
  return cfg;
}

export async function loadSchema(config) {
  const schemaPath = config?.dataSource?.schemaPath;
  if (!schemaPath) return null;
  try {
    return await fetchJsonStrict(schemaPath);
  } catch {
    return null;
  }
}

export async function loadInfrastructureData(config, modeOverride = null) {
  const activeMode = modeOverride || getStoredMode(config);
  const endpoint = activeMode === 'live'
    ? config.dataSource.liveEndpoint
    : config.dataSource.demoPath;

  if (!endpoint) {
    return {
      ok: false,
      mode: activeMode,
      sourceLabel: '(non configuré)',
      errors: [{ path: 'config.dataSource', message: `Aucun chemin défini pour le mode « ${activeMode} ».` }]
    };
  }

  const schema = await loadSchema(config);

  let rawData;
  try {
    rawData = await fetchJsonStrict(endpoint);
  } catch (err) {
    return {
      ok: false,
      mode: activeMode,
      sourceLabel: endpoint,
      isFileProtocolError: Boolean(err.isFileProtocolError),
      errors: [{ path: '$', message: err.message }]
    };
  }

  const validation = validateInfrastructureData(rawData, schema);
  return {
    ok: validation.valid,
    mode: activeMode,
    sourceLabel: endpoint,
    data: validation.valid ? rawData : null,
    errors: validation.errors,
    warnings: validation.warnings
  };
}

export function loadLocalJsonFile(file, schema = null) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const validation = validateInfrastructureData(parsed, schema);
        resolve({
          ok: validation.valid,
          mode: 'custom',
          sourceLabel: file.name,
          data: validation.valid ? parsed : null,
          errors: validation.errors,
          warnings: validation.warnings
        });
      } catch (err) {
        resolve({
          ok: false,
          mode: 'custom',
          sourceLabel: file.name,
          errors: [{ path: '$', message: `JSON illisible : ${err.message}` }]
        });
      }
    };
    reader.onerror = () => {
      resolve({
        ok: false,
        mode: 'custom',
        sourceLabel: file.name,
        errors: [{ path: '$', message: 'Impossible de lire le fichier sélectionné.' }]
      });
    };
    reader.readAsText(file, 'utf-8');
  });
}

export function applyThemeVariables(config) {
  const theme = config?.theme;
  if (!theme) return;
  const root = document.documentElement.style;
  if (theme.background) root.setProperty('--bg-space', theme.background);
  if (theme.nebulaTint) root.setProperty('--bg-nebula', theme.nebulaTint);
  if (theme.panelBackground) root.setProperty('--panel-bg', theme.panelBackground);
  if (theme.panelBorder) root.setProperty('--panel-border', theme.panelBorder);
  if (theme.textPrimary) root.setProperty('--text-primary', theme.textPrimary);
  if (theme.textMuted) root.setProperty('--text-muted', theme.textMuted);
  if (theme.accent) root.setProperty('--accent', theme.accent);
  if (theme.accentWarm) root.setProperty('--accent-warm', theme.accentWarm);
}

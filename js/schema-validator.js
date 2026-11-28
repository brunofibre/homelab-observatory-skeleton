/**
 * Validateur autonome pour les fichiers d'infrastructure (nodes.json)
 * conforme au schéma nodes.schema.json, avec messages d'erreur lisibles en français.
 */

const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const SEMVER_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const UNSAFE_PATH_PATTERN = /(^https?:|^\/\/|^data:|^blob:|^javascript:|\.\.|\\)/i;

const DEFAULT_ENUMS = {
  sources: ['demo', 'live', 'custom'],
  hostStatuses: ['online', 'degraded', 'offline', 'maintenance'],
  nodeTypes: ['vm', 'lxc', 'nas', 'router', 'workstation', 'service'],
  containerStatuses: ['running', 'stopped', 'degraded'],
  scriptStatuses: ['ok', 'warning', 'error', 'idle'],
  surfaces: ['star', 'gas_giant', 'ice_giant', 'rocky', 'terrestrial', 'oceanic', 'desert', 'lunar']
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function extractEnums(schema) {
  if (!isPlainObject(schema)) {
    return DEFAULT_ENUMS;
  }
  const props = schema.properties || {};
  const defs = schema.$defs || {};
  return {
    sources: props.meta?.properties?.source?.enum || DEFAULT_ENUMS.sources,
    hostStatuses: props.hypervisors?.items?.properties?.status?.enum || DEFAULT_ENUMS.hostStatuses,
    nodeTypes: props.nodes?.items?.properties?.type?.enum || DEFAULT_ENUMS.nodeTypes,
    containerStatuses: props.nodes?.items?.properties?.containers?.items?.properties?.status?.enum || DEFAULT_ENUMS.containerStatuses,
    scriptStatuses: props.nodes?.items?.properties?.scripts?.items?.properties?.status?.enum || DEFAULT_ENUMS.scriptStatuses,
    surfaces: defs.appearance?.properties?.surface?.enum || DEFAULT_ENUMS.surfaces
  };
}

function checkUnknownKeys(obj, allowed, path, errors) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      errors.push({
        path: `${path}.${key}`,
        message: `Champ non reconnu « ${key} ». Champs autorisés : ${allowed.join(', ')}.`
      });
    }
  }
}

function validateAppearance(appearance, path, enums, errors) {
  if (appearance === undefined) return;
  if (!isPlainObject(appearance)) {
    errors.push({ path, message: 'Doit être un objet.' });
    return;
  }
  checkUnknownKeys(
    appearance,
    ['color', 'accentColor', 'radius', 'surface', 'texture', 'model', 'rings'],
    path,
    errors
  );

  if (appearance.color !== undefined && (typeof appearance.color !== 'string' || !HEX_COLOR_PATTERN.test(appearance.color))) {
    errors.push({ path: `${path}.color`, message: 'Doit être une couleur hexadécimale au format #RRGGBB.' });
  }
  if (appearance.accentColor !== undefined && (typeof appearance.accentColor !== 'string' || !HEX_COLOR_PATTERN.test(appearance.accentColor))) {
    errors.push({ path: `${path}.accentColor`, message: 'Doit être une couleur hexadécimale au format #RRGGBB.' });
  }
  if (appearance.radius !== undefined && (!isFiniteNumber(appearance.radius) || appearance.radius < 0.4 || appearance.radius > 30)) {
    errors.push({ path: `${path}.radius`, message: 'Doit être un nombre compris entre 0.4 et 30.' });
  }
  if (appearance.surface !== undefined && !enums.surfaces.includes(appearance.surface)) {
    errors.push({ path: `${path}.surface`, message: `Surface invalide. Valeurs acceptées : ${enums.surfaces.join(', ')}.` });
  }
  if (appearance.texture !== undefined) {
    if (typeof appearance.texture !== 'string' || appearance.texture.trim() === '' || UNSAFE_PATH_PATTERN.test(appearance.texture)) {
      errors.push({ path: `${path}.texture`, message: 'Doit être un chemin relatif local sûr (aucune URL distante ni "..").' });
    }
  }
  if (appearance.model !== undefined) {
    if (typeof appearance.model !== 'string' || appearance.model.trim() === '' || UNSAFE_PATH_PATTERN.test(appearance.model)) {
      errors.push({ path: `${path}.model`, message: 'Doit être un chemin relatif local sûr vers un fichier .glb (aucune URL distante ni "..").' });
    }
  }
  if (appearance.rings !== undefined && typeof appearance.rings !== 'boolean') {
    errors.push({ path: `${path}.rings`, message: 'Doit être un booléen (true ou false).' });
  }
}

function validateMetrics(metrics, path, errors) {
  if (metrics === undefined) return;
  if (!isPlainObject(metrics)) {
    errors.push({ path, message: 'Doit être un objet.' });
    return;
  }
  checkUnknownKeys(metrics, ['cpuPercent', 'ramPercent', 'storagePercent', 'uptimeDays'], path, errors);
  for (const field of ['cpuPercent', 'ramPercent', 'storagePercent']) {
    if (metrics[field] !== undefined && (!isFiniteNumber(metrics[field]) || metrics[field] < 0 || metrics[field] > 100)) {
      errors.push({ path: `${path}.${field}`, message: 'Doit être un nombre entre 0 et 100.' });
    }
  }
  if (metrics.uptimeDays !== undefined && (!isFiniteNumber(metrics.uptimeDays) || metrics.uptimeDays < 0)) {
    errors.push({ path: `${path}.uptimeDays`, message: 'Doit être un nombre positif ou nul.' });
  }
}

export function validateInfrastructureData(data, schema = null) {
  const errors = [];
  const warnings = [];
  const enums = extractEnums(schema);

  if (!isPlainObject(data)) {
    errors.push({ path: '$', message: 'La racine du fichier JSON doit être un objet.' });
    return { valid: false, errors, warnings };
  }

  checkUnknownKeys(data, ['$schema', 'schemaVersion', 'meta', 'hypervisors', 'nodes', 'links'], '$', errors);

  if (typeof data.schemaVersion !== 'string' || !SEMVER_PATTERN.test(data.schemaVersion)) {
    errors.push({ path: '$.schemaVersion', message: 'Champ obligatoire au format sémantique (ex. "1.0.0").' });
  }

  if (!isPlainObject(data.meta)) {
    errors.push({ path: '$.meta', message: 'Section "meta" obligatoire (title, generatedAt, source).' });
  } else {
    checkUnknownKeys(data.meta, ['title', 'subtitle', 'generatedAt', 'source'], '$.meta', errors);
    if (typeof data.meta.title !== 'string' || data.meta.title.trim().length === 0) {
      errors.push({ path: '$.meta.title', message: 'Champ obligatoire non vide.' });
    }
    if (typeof data.meta.generatedAt !== 'string' || data.meta.generatedAt.trim().length < 10) {
      errors.push({ path: '$.meta.generatedAt', message: 'Horodatage ISO-8601 obligatoire.' });
    }
    if (!enums.sources.includes(data.meta.source)) {
      errors.push({ path: '$.meta.source', message: `Valeur obligatoire parmi : ${enums.sources.join(', ')}.` });
    }
  }

  const hypervisorIds = new Set();
  const allEntityIds = new Set();

  if (!Array.isArray(data.hypervisors) || data.hypervisors.length === 0) {
    errors.push({ path: '$.hypervisors', message: 'Doit être un tableau contenant au moins un hyperviseur (1 hyperviseur = 1 soleil).' });
  } else {
    data.hypervisors.forEach((hv, idx) => {
      const base = `$.hypervisors[${idx}]`;
      if (!isPlainObject(hv)) {
        errors.push({ path: base, message: 'Chaque hyperviseur doit être un objet.' });
        return;
      }
      checkUnknownKeys(
        hv,
        ['id', 'name', 'sectorLabel', 'role', 'address', 'status', 'position', 'appearance', 'metrics', 'tags'],
        base,
        errors
      );

      if (typeof hv.id !== 'string' || !ID_PATTERN.test(hv.id)) {
        errors.push({ path: `${base}.id`, message: 'Identifiant obligatoire (2 à 64 caractères minuscules, chiffres, "-" ou "_").' });
      } else if (hypervisorIds.has(hv.id)) {
        errors.push({ path: `${base}.id`, message: `Identifiant dupliqué « ${hv.id} ».` });
      } else {
        hypervisorIds.add(hv.id);
        allEntityIds.add(hv.id);
      }

      if (typeof hv.name !== 'string' || hv.name.trim().length === 0) {
        errors.push({ path: `${base}.name`, message: 'Nom obligatoire.' });
      }
      if (!enums.hostStatuses.includes(hv.status)) {
        errors.push({ path: `${base}.status`, message: `Statut invalide. Valeurs acceptées : ${enums.hostStatuses.join(', ')}.` });
      }
      if (hv.position !== undefined) {
        if (!Array.isArray(hv.position) || hv.position.length !== 3 || !hv.position.every(isFiniteNumber)) {
          errors.push({ path: `${base}.position`, message: 'Doit être un tableau de 3 nombres [x, y, z].' });
        }
      }
      validateAppearance(hv.appearance, `${base}.appearance`, enums, errors);
      validateMetrics(hv.metrics, `${base}.metrics`, errors);
    });
  }

  if (!Array.isArray(data.nodes)) {
    errors.push({ path: '$.nodes', message: 'Champ obligatoire de type tableau (peut être vide).' });
  } else {
    data.nodes.forEach((node, idx) => {
      const base = `$.nodes[${idx}]`;
      if (!isPlainObject(node)) {
        errors.push({ path: base, message: 'Chaque nœud doit être un objet.' });
        return;
      }
      checkUnknownKeys(
        node,
        ['id', 'name', 'type', 'hypervisorId', 'role', 'address', 'status', 'orbit', 'appearance', 'metrics', 'containers', 'scripts', 'tags'],
        base,
        errors
      );

      if (typeof node.id !== 'string' || !ID_PATTERN.test(node.id)) {
        errors.push({ path: `${base}.id`, message: 'Identifiant obligatoire (2 à 64 caractères minuscules, chiffres, "-" ou "_").' });
      } else if (allEntityIds.has(node.id)) {
        errors.push({ path: `${base}.id`, message: `Identifiant dupliqué « ${node.id} ».` });
      } else {
        allEntityIds.add(node.id);
      }

      if (typeof node.name !== 'string' || node.name.trim().length === 0) {
        errors.push({ path: `${base}.name`, message: 'Nom obligatoire.' });
      }
      if (!enums.nodeTypes.includes(node.type)) {
        errors.push({ path: `${base}.type`, message: `Type invalide. Valeurs acceptées : ${enums.nodeTypes.join(', ')}.` });
      }
      if (typeof node.hypervisorId !== 'string' || !hypervisorIds.has(node.hypervisorId)) {
        errors.push({
          path: `${base}.hypervisorId`,
          message: `Référence inconnue « ${node.hypervisorId ?? ''} ». Doit correspondre à un hyperviseur déclaré.`
        });
      }
      if (!enums.hostStatuses.includes(node.status)) {
        errors.push({ path: `${base}.status`, message: `Statut invalide. Valeurs acceptées : ${enums.hostStatuses.join(', ')}.` });
      }

      if (node.orbit !== undefined) {
        if (!isPlainObject(node.orbit)) {
          errors.push({ path: `${base}.orbit`, message: 'Doit être un objet.' });
        } else {
          checkUnknownKeys(node.orbit, ['radius', 'speed', 'inclinationDeg', 'phaseDeg'], `${base}.orbit`, errors);
          if (node.orbit.radius !== undefined && (!isFiniteNumber(node.orbit.radius) || node.orbit.radius < 4 || node.orbit.radius > 500)) {
            errors.push({ path: `${base}.orbit.radius`, message: 'Rayon orbital compris entre 4 et 500.' });
          }
          if (node.orbit.speed !== undefined && (!isFiniteNumber(node.orbit.speed) || node.orbit.speed < 0 || node.orbit.speed > 2)) {
            errors.push({ path: `${base}.orbit.speed`, message: 'Vitesse orbitale comprise entre 0 et 2.' });
          }
          if (node.orbit.inclinationDeg !== undefined && (!isFiniteNumber(node.orbit.inclinationDeg) || node.orbit.inclinationDeg < -85 || node.orbit.inclinationDeg > 85)) {
            errors.push({ path: `${base}.orbit.inclinationDeg`, message: 'Inclinaison comprise entre -85 et 85 degrés.' });
          }
          if (node.orbit.phaseDeg !== undefined && (!isFiniteNumber(node.orbit.phaseDeg) || node.orbit.phaseDeg < 0 || node.orbit.phaseDeg > 360)) {
            errors.push({ path: `${base}.orbit.phaseDeg`, message: 'Phase comprise entre 0 et 360 degrés.' });
          }
        }
      }

      validateAppearance(node.appearance, `${base}.appearance`, enums, errors);
      validateMetrics(node.metrics, `${base}.metrics`, errors);

      if (node.containers !== undefined) {
        if (!Array.isArray(node.containers)) {
          errors.push({ path: `${base}.containers`, message: 'Doit être un tableau.' });
        } else {
          node.containers.forEach((ct, cIdx) => {
            const cPath = `${base}.containers[${cIdx}]`;
            if (!isPlainObject(ct)) {
              errors.push({ path: cPath, message: 'Doit être un objet.' });
              return;
            }
            checkUnknownKeys(ct, ['id', 'name', 'image', 'status', 'color'], cPath, errors);
            if (typeof ct.id !== 'string' || !ct.id.trim()) errors.push({ path: `${cPath}.id`, message: 'Champ obligatoire.' });
            if (typeof ct.name !== 'string' || !ct.name.trim()) errors.push({ path: `${cPath}.name`, message: 'Champ obligatoire.' });
            if (!enums.containerStatuses.includes(ct.status)) {
              errors.push({ path: `${cPath}.status`, message: `Valeurs acceptées : ${enums.containerStatuses.join(', ')}.` });
            }
            if (ct.color !== undefined && (typeof ct.color !== 'string' || !HEX_COLOR_PATTERN.test(ct.color))) {
              errors.push({ path: `${cPath}.color`, message: 'Format attendu : #RRGGBB.' });
            }
          });
        }
      }

      if (node.scripts !== undefined) {
        if (!Array.isArray(node.scripts)) {
          errors.push({ path: `${base}.scripts`, message: 'Doit être un tableau.' });
        } else {
          node.scripts.forEach((sc, sIdx) => {
            const sPath = `${base}.scripts[${sIdx}]`;
            if (!isPlainObject(sc)) {
              errors.push({ path: sPath, message: 'Doit être un objet.' });
              return;
            }
            checkUnknownKeys(sc, ['id', 'name', 'schedule', 'status', 'color'], sPath, errors);
            if (typeof sc.id !== 'string' || !sc.id.trim()) errors.push({ path: `${sPath}.id`, message: 'Champ obligatoire.' });
            if (typeof sc.name !== 'string' || !sc.name.trim()) errors.push({ path: `${sPath}.name`, message: 'Champ obligatoire.' });
            if (!enums.scriptStatuses.includes(sc.status)) {
              errors.push({ path: `${sPath}.status`, message: `Valeurs acceptées : ${enums.scriptStatuses.join(', ')}.` });
            }
            if (sc.color !== undefined && (typeof sc.color !== 'string' || !HEX_COLOR_PATTERN.test(sc.color))) {
              errors.push({ path: `${sPath}.color`, message: 'Format attendu : #RRGGBB.' });
            }
          });
        }
      }
    });
  }

  if (data.links !== undefined) {
    if (!Array.isArray(data.links)) {
      errors.push({ path: '$.links', message: 'Doit être un tableau.' });
    } else {
      data.links.forEach((link, idx) => {
        const lPath = `$.links[${idx}]`;
        if (!isPlainObject(link)) {
          errors.push({ path: lPath, message: 'Chaque lien doit être un objet.' });
          return;
        }
        checkUnknownKeys(link, ['from', 'to', 'label', 'protocol', 'bandwidthMbps', 'color', 'bidirectional'], lPath, errors);
        if (typeof link.from !== 'string' || !allEntityIds.has(link.from)) {
          errors.push({ path: `${lPath}.from`, message: `Identifiant source inconnu « ${link.from ?? ''} ».` });
        }
        if (typeof link.to !== 'string' || !allEntityIds.has(link.to)) {
          errors.push({ path: `${lPath}.to`, message: `Identifiant cible inconnu « ${link.to ?? ''} ».` });
        }
        if (link.from && link.to && link.from === link.to) {
          warnings.push({ path: lPath, message: `Lien circulaire ignoré sur « ${link.from} ».` });
        }
        if (link.color !== undefined && (typeof link.color !== 'string' || !HEX_COLOR_PATTERN.test(link.color))) {
          errors.push({ path: `${lPath}.color`, message: 'Format attendu : #RRGGBB.' });
        }
      });
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function renderValidationErrorOverlay(container, { title, sourceLabel, errors, hint, onPickLocalFile, onRetry }) {
  container.innerHTML = '';
  container.classList.remove('hidden');

  const card = document.createElement('div');
  card.className = 'error-card';

  const heading = document.createElement('h2');
  heading.textContent = title || 'Erreur de validation du fichier JSON';
  card.appendChild(heading);

  const sub = document.createElement('p');
  sub.className = 'error-subtitle';
  sub.textContent = `Source inspectée : ${sourceLabel || 'inconnue'}`;
  card.appendChild(sub);

  if (hint) {
    const hintBox = document.createElement('div');
    hintBox.className = 'error-hint';
    hintBox.textContent = hint;
    card.appendChild(hintBox);
  }

  if (Array.isArray(errors) && errors.length > 0) {
    const list = document.createElement('ul');
    list.className = 'error-list';
    for (const err of errors.slice(0, 25)) {
      const li = document.createElement('li');
      const code = document.createElement('code');
      code.textContent = err.path;
      const msg = document.createElement('span');
      msg.textContent = ` — ${err.message}`;
      li.appendChild(code);
      li.appendChild(msg);
      list.appendChild(li);
    }
    if (errors.length > 25) {
      const more = document.createElement('li');
      more.textContent = `… et ${errors.length - 25} autre(s) erreur(s).`;
      list.appendChild(more);
    }
    card.appendChild(list);
  }

  const actions = document.createElement('div');
  actions.className = 'error-actions';

  if (typeof onPickLocalFile === 'function') {
    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    pickBtn.className = 'btn btn-primary';
    pickBtn.textContent = 'Charger un fichier nodes.json local';
    pickBtn.addEventListener('click', onPickLocalFile);
    actions.appendChild(pickBtn);
  }

  if (typeof onRetry === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'btn';
    retryBtn.textContent = 'Réessayer';
    retryBtn.addEventListener('click', onRetry);
    actions.appendChild(retryBtn);
  }

  card.appendChild(actions);
  container.appendChild(card);
}

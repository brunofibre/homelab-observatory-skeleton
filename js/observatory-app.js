/**
 * Contrôleur principal de l'Observatoire Homelab 3D (index.html).
 * 100 % dynamique : lit config.json + nodes.json (demo/live/fichier local),
 * valide contre nodes.schema.json et construit N systèmes solaires sans donnée en dur.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import {
  applyThemeVariables,
  getStoredMode,
  getStoredPrefs,
  loadConfig,
  loadInfrastructureData,
  loadLocalJsonFile,
  loadSchema,
  setStoredMode,
  setStoredPrefs
} from './data-source.js';
import { renderValidationErrorOverlay } from './schema-validator.js';
import { buildInfrastructureScene } from './scene-builder.js';
import { PluginManager } from './plugin-loader.js';
import { setupCreditsModal } from './ui-credits.js';

window.__OBSERVATORY_BOOTED__ = true;

const els = {
  canvas: document.getElementById('viewport'),
  labelLayer: document.getElementById('label-layer'),
  title: document.getElementById('app-title'),
  subtitle: document.getElementById('app-subtitle'),
  btnDemo: document.getElementById('btn-mode-demo'),
  btnLive: document.getElementById('btn-mode-live'),
  btnLoadFile: document.getElementById('btn-load-file'),
  fileInput: document.getElementById('file-input'),
  btnCredits: document.getElementById('btn-credits'),
  creditsModal: document.getElementById('credits-modal'),
  creditsClose: document.getElementById('credits-close'),
  searchInput: document.getElementById('search-input'),
  filterPills: document.getElementById('filter-pills'),
  entityList: document.getElementById('entity-list'),
  statHypervisors: document.getElementById('stat-hypervisors'),
  statNodes: document.getElementById('stat-nodes'),
  statSatellites: document.getElementById('stat-satellites'),
  inspector: document.getElementById('inspector'),
  inspectorContent: document.getElementById('inspector-content'),
  inspectorClose: document.getElementById('inspector-close'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  speedRange: document.getElementById('speed-range'),
  speedValue: document.getElementById('speed-value'),
  btnToggleOrbits: document.getElementById('btn-toggle-orbits'),
  btnToggleLabels: document.getElementById('btn-toggle-labels'),
  btnToggleLinks: document.getElementById('btn-toggle-links'),
  btnToggleSatellites: document.getElementById('btn-toggle-satellites'),
  btnResetCamera: document.getElementById('btn-reset-camera'),
  tooltip: document.getElementById('tooltip'),
  errorOverlay: document.getElementById('error-overlay')
};

let config = null;
let cachedSchema = null;
let currentData = null;
let currentMode = 'demo';
let sceneState = null;
let refreshTimer = null;

const pluginManager = new PluginManager();

const uiState = {
  paused: false,
  speedMultiplier: 1.0,
  showOrbits: true,
  showLabels: true,
  showLinks: true,
  showSatellites: true,
  activeFilter: 'all',
  searchQuery: '',
  selectedId: null
};

const renderer = new THREE.WebGLRenderer({ canvas: els.canvas, antialias: true, alpha: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.2, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 900;
controls.minDistance = 4;

scene.add(new THREE.AmbientLight(0x94a3b8, 0.55));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.65);
dirLight.position.set(80, 120, 60);
scene.add(dirLight);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const labelElements = new Map();
const clock = new THREE.Clock();

let cameraFlight = null;

function statusColorFor(status) {
  return config?.theme?.statusColors?.[status] || config?.theme?.accent || '#38bdf8';
}

function startCameraFlight(targetPos, distance) {
  const offsetDir = camera.position.clone().sub(controls.target);
  if (offsetDir.lengthSq() < 0.01) offsetDir.set(0.4, 0.5, 1);
  offsetDir.normalize();
  const desiredCamPos = targetPos.clone().addScaledVector(offsetDir, Math.max(10, distance));
  desiredCamPos.y = Math.max(desiredCamPos.y, targetPos.y + distance * 0.35);

  cameraFlight = {
    startCam: camera.position.clone(),
    endCam: desiredCamPos,
    startTarget: controls.target.clone(),
    endTarget: targetPos.clone(),
    progress: 0,
    duration: 0.75
  };
}

function resetCameraToOverview() {
  const pos = config?.camera?.observatoryPosition || [0, 68, 128];
  const target = new THREE.Vector3(0, 0, 0);
  if (sceneState && sceneState.systemCenters.size > 0) {
    const avg = new THREE.Vector3();
    sceneState.systemCenters.forEach((vec) => avg.add(vec));
    avg.divideScalar(sceneState.systemCenters.size);
    target.copy(avg);
  }
  cameraFlight = {
    startCam: camera.position.clone(),
    endCam: new THREE.Vector3(target.x + pos[0], target.y + pos[1], target.z + pos[2]),
    startTarget: controls.target.clone(),
    endTarget: target,
    progress: 0,
    duration: 0.75
  };
}

function focusEntityById(entityId) {
  if (!sceneState) return;
  const entry = sceneState.entityMap.get(entityId);
  if (!entry) return;

  uiState.selectedId = entityId;
  const worldPos = entry.getWorldPosition(new THREE.Vector3());
  startCameraFlight(worldPos, entry.focusRadius * 2.2);
  renderInspector(entry.kind, entry.data);
  renderEntityList();
}

function applyDisplayToggles() {
  if (!sceneState) return;
  sceneState.orbitsGroup.visible = uiState.showOrbits;
  sceneState.linksGroup.visible = uiState.showLinks;
  sceneState.satellitesGroup.visible = uiState.showSatellites;
  els.labelLayer.style.display = uiState.showLabels ? 'block' : 'none';

  els.btnToggleOrbits.classList.toggle('btn-active', uiState.showOrbits);
  els.btnToggleLabels.classList.toggle('btn-active', uiState.showLabels);
  els.btnToggleLinks.classList.toggle('btn-active', uiState.showLinks);
  els.btnToggleSatellites.classList.toggle('btn-active', uiState.showSatellites);
  els.btnPlayPause.textContent = uiState.paused ? '▶ Reprendre' : '⏸ Pause';
  els.speedRange.value = String(uiState.speedMultiplier);
  els.speedValue.textContent = `${uiState.speedMultiplier.toFixed(1)}×`;
}

function rebuildLabels() {
  els.labelLayer.innerHTML = '';
  labelElements.clear();
  if (!sceneState) return;

  sceneState.labelTargets.forEach((item) => {
    const div = document.createElement('div');
    div.className = `space-label space-label--${item.kind}`;

    const dot = document.createElement('span');
    dot.className = 'status-dot';
    dot.style.backgroundColor = statusColorFor(item.status);
    div.appendChild(dot);

    const text = document.createElement('span');
    text.textContent = item.label;
    div.appendChild(text);

    els.labelLayer.appendChild(div);
    labelElements.set(item.id, div);
  });
}

function updateProjectedLabels() {
  if (!sceneState || !uiState.showLabels) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const proj = new THREE.Vector3();

  sceneState.labelTargets.forEach((item) => {
    const el = labelElements.get(item.id);
    if (!el) return;
    item.getWorldPosition(proj);
    proj.y += item.yOffset;
    proj.project(camera);

    const visible = proj.z >= -1 && proj.z <= 1;
    if (!visible) {
      el.style.display = 'none';
      return;
    }

    const x = (proj.x * 0.5 + 0.5) * width;
    const y = (-proj.y * 0.5 + 0.5) * height;
    el.style.display = 'inline-flex';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  });
}

function renderFilterPills() {
  els.filterPills.innerHTML = '';
  if (!currentData) return;

  const filters = [{ id: 'all', label: 'Tous' }];
  currentData.hypervisors.forEach((hv) => {
    filters.push({ id: hv.id, label: hv.sectorLabel || hv.name });
  });

  filters.forEach((f) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pill${uiState.activeFilter === f.id ? ' is-active' : ''}`;
    btn.textContent = f.label;
    btn.addEventListener('click', () => {
      uiState.activeFilter = f.id;
      renderFilterPills();
      renderEntityList();
      if (f.id !== 'all') focusEntityById(f.id);
    });
    els.filterPills.appendChild(btn);
  });
}

function renderEntityList() {
  els.entityList.innerHTML = '';
  if (!currentData) return;

  const query = uiState.searchQuery.trim().toLowerCase();
  const items = [];

  currentData.hypervisors.forEach((hv) => {
    if (uiState.activeFilter !== 'all' && uiState.activeFilter !== hv.id) return;
    items.push({ id: hv.id, name: hv.name, tag: 'SOLEIL', status: hv.status, role: hv.role || '' });
  });

  currentData.nodes.forEach((node) => {
    if (uiState.activeFilter !== 'all' && uiState.activeFilter !== node.hypervisorId) return;
    items.push({ id: node.id, name: node.name, tag: node.type, status: node.status, role: node.role || '' });
  });

  const filtered = items.filter((item) => {
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.tag.toLowerCase().includes(query) ||
      item.role.toLowerCase().includes(query)
    );
  });

  filtered.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `entity-item${uiState.selectedId === item.id ? ' is-selected' : ''}`;

    const left = document.createElement('span');
    left.className = 'entity-item__main';

    const dot = document.createElement('span');
    dot.className = 'status-dot';
    dot.style.backgroundColor = statusColorFor(item.status);
    left.appendChild(dot);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'entity-item__name';
    nameSpan.textContent = item.name;
    left.appendChild(nameSpan);

    const tag = document.createElement('span');
    tag.className = 'entity-item__tag';
    tag.textContent = item.tag;

    btn.appendChild(left);
    btn.appendChild(tag);
    btn.addEventListener('click', () => focusEntityById(item.id));
    els.entityList.appendChild(btn);
  });
}

function appendMetricsSection(parent, metrics) {
  if (!metrics) return;
  const sec = document.createElement('div');
  sec.className = 'inspector-section';
  const title = document.createElement('h3');
  title.textContent = 'Ressources';
  sec.appendChild(title);

  const bars = [
    ['CPU', metrics.cpuPercent],
    ['RAM', metrics.ramPercent],
    ['Stockage', metrics.storagePercent]
  ];

  bars.forEach(([label, val]) => {
    if (typeof val !== 'number') return;
    const row = document.createElement('div');
    row.className = 'metric-row';

    const top = document.createElement('div');
    top.className = 'metric-row__top';
    const labelSpan = document.createElement('span');
    labelSpan.textContent = label;
    const valSpan = document.createElement('span');
    valSpan.textContent = `${val}%`;
    top.appendChild(labelSpan);
    top.appendChild(valSpan);
    row.appendChild(top);

    const track = document.createElement('div');
    track.className = 'metric-bar';
    const fill = document.createElement('div');
    fill.className = 'metric-bar__fill';
    fill.style.width = `${Math.max(0, Math.min(100, val))}%`;
    track.appendChild(fill);
    row.appendChild(track);
    sec.appendChild(row);
  });

  if (typeof metrics.uptimeDays === 'number') {
    const up = document.createElement('div');
    up.className = 'inspector-meta';
    up.textContent = `Disponibilité : ${metrics.uptimeDays} jour(s)`;
    sec.appendChild(up);
  }
  parent.appendChild(sec);
}

function renderInspector(kind, entity, parentNode = null) {
  els.inspectorContent.innerHTML = '';
  els.inspector.classList.remove('hidden');

  const kindLabel = document.createElement('div');
  kindLabel.className = 'inspector-kind';
  kindLabel.textContent =
    kind === 'hypervisor'
      ? 'Hyperviseur · Soleil'
      : kind === 'container'
        ? `Conteneur sur ${parentNode?.name || 'nœud'}`
        : kind === 'script'
          ? `Script sur ${parentNode?.name || 'nœud'}`
          : `Nœud · ${entity.type}`;
  els.inspectorContent.appendChild(kindLabel);

  const heading = document.createElement('h2');
  heading.textContent = entity.name;
  els.inspectorContent.appendChild(heading);

  const meta = document.createElement('div');
  meta.className = 'inspector-meta';
  const lines = [];
  if (entity.role) lines.push(entity.role);
  if (entity.sectorLabel) lines.push(`Secteur : ${entity.sectorLabel}`);
  if (entity.address) lines.push(`Adresse : ${entity.address}`);
  if (entity.image) lines.push(`Image : ${entity.image}`);
  if (entity.schedule) lines.push(`Planification : ${entity.schedule}`);
  lines.push(`Statut : ${entity.status}`);
  meta.textContent = lines.join(' · ');
  els.inspectorContent.appendChild(meta);

  appendMetricsSection(els.inspectorContent, entity.metrics);

  if (Array.isArray(entity.containers) && entity.containers.length > 0) {
    const sec = document.createElement('div');
    sec.className = 'inspector-section';
    const h3 = document.createElement('h3');
    h3.textContent = `Conteneurs (${entity.containers.length})`;
    sec.appendChild(h3);

    const ul = document.createElement('ul');
    ul.className = 'detail-list';
    entity.containers.forEach((ct) => {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = ct.name;
      const right = document.createElement('span');
      right.textContent = ct.status;
      right.style.color = statusColorFor(ct.status);
      li.appendChild(left);
      li.appendChild(right);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    els.inspectorContent.appendChild(sec);
  }

  if (Array.isArray(entity.scripts) && entity.scripts.length > 0) {
    const sec = document.createElement('div');
    sec.className = 'inspector-section';
    const h3 = document.createElement('h3');
    h3.textContent = `Scripts & Tâches (${entity.scripts.length})`;
    sec.appendChild(h3);

    const ul = document.createElement('ul');
    ul.className = 'detail-list';
    entity.scripts.forEach((sc) => {
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = sc.name;
      const right = document.createElement('span');
      right.textContent = sc.schedule || sc.status;
      right.style.color = statusColorFor(sc.status);
      li.appendChild(left);
      li.appendChild(right);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    els.inspectorContent.appendChild(sec);
  }

  const relatedLinks = (currentData?.links || []).filter(
    (l) => l.from === entity.id || l.to === entity.id
  );
  if (relatedLinks.length > 0) {
    const sec = document.createElement('div');
    sec.className = 'inspector-section';
    const h3 = document.createElement('h3');
    h3.textContent = `Liens réseau (${relatedLinks.length})`;
    sec.appendChild(h3);

    const ul = document.createElement('ul');
    ul.className = 'detail-list';
    relatedLinks.forEach((lnk) => {
      const peer = lnk.from === entity.id ? lnk.to : lnk.from;
      const li = document.createElement('li');
      const left = document.createElement('span');
      left.textContent = `${lnk.bidirectional ? '↔' : '→'} ${peer}`;
      const right = document.createElement('span');
      right.textContent = lnk.protocol || lnk.label || 'lien';
      li.appendChild(left);
      li.appendChild(right);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    els.inspectorContent.appendChild(sec);
  }
}

async function mountInfrastructure(data, modeLabel) {
  els.errorOverlay.classList.add('hidden');
  currentData = data;

  if (sceneState) {
    sceneState.dispose();
    sceneState = null;
  }

  document.title = `${data.meta.title} — ${config.app.name}`;
  els.title.textContent = data.meta.title;
  els.subtitle.textContent = `${data.meta.subtitle || ''} · Source : ${modeLabel}`;

  els.btnDemo.classList.toggle('is-active', currentMode === 'demo');
  els.btnLive.classList.toggle('is-active', currentMode === 'live');

  sceneState = buildInfrastructureScene({
    THREE,
    GLTFLoader,
    scene,
    config,
    data,
    viewMode: 'observatory'
  });

  const satTotal = data.nodes.reduce(
    (acc, n) => acc + (n.containers?.length || 0) + (n.scripts?.length || 0),
    0
  );
  els.statHypervisors.textContent = String(data.hypervisors.length);
  els.statNodes.textContent = String(data.nodes.length);
  els.statSatellites.textContent = String(satTotal);

  rebuildLabels();
  applyDisplayToggles();
  renderFilterPills();
  renderEntityList();

  await pluginManager.loadFromConfig(config, {
    THREE,
    scene,
    camera,
    config,
    data,
    sceneState,
    viewMode: 'observatory'
  });

  const params = new URLSearchParams(window.location.search);
  const focusId = params.get('focus');
  if (focusId && sceneState.entityMap.has(focusId)) {
    focusEntityById(focusId);
  } else {
    resetCameraToOverview();
  }
}

function scheduleLiveRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
  const intervalSec = config?.dataSource?.liveRefreshSeconds || 0;
  if (currentMode === 'live' && intervalSec > 0) {
    refreshTimer = setInterval(() => {
      refreshActiveSource(true);
    }, intervalSec * 1000);
  }
}

async function refreshActiveSource(silentOnError = false) {
  const result = await loadInfrastructureData(config, currentMode);
  if (result.ok) {
    await mountInfrastructure(result.data, result.sourceLabel);
    scheduleLiveRefresh();
  } else if (!silentOnError) {
    renderValidationErrorOverlay(els.errorOverlay, {
      title: result.isFileProtocolError
        ? 'Ouverture directe en file:// détectée'
        : 'Fichier d’infrastructure invalide',
      sourceLabel: result.sourceLabel,
      errors: result.errors,
      hint: result.isFileProtocolError
        ? 'Utilisez le bouton ci-dessous pour charger un fichier nodes.json local, ou démarrez un serveur local avec : python3 -m http.server 8000'
        : 'Corrigez les champs signalés ci-dessous d’après data/nodes.schema.json puis cliquez sur Réessayer.',
      onPickLocalFile: () => els.fileInput.click(),
      onRetry: () => refreshActiveSource(false)
    });
  }
}

function bindInteractions() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  els.btnDemo.addEventListener('click', () => {
    currentMode = 'demo';
    setStoredMode(config, 'demo');
    refreshActiveSource(false);
  });

  els.btnLive.addEventListener('click', () => {
    currentMode = 'live';
    setStoredMode(config, 'live');
    refreshActiveSource(false);
  });

  els.btnLoadFile.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', async () => {
    const file = els.fileInput.files?.[0];
    if (!file) return;
    const res = await loadLocalJsonFile(file, cachedSchema);
    els.fileInput.value = '';
    if (res.ok) {
      currentMode = 'custom';
      if (refreshTimer) clearInterval(refreshTimer);
      await mountInfrastructure(res.data, `fichier local (${res.sourceLabel})`);
    } else {
      renderValidationErrorOverlay(els.errorOverlay, {
        title: 'Fichier JSON local invalide',
        sourceLabel: res.sourceLabel,
        errors: res.errors,
        hint: 'Vérifiez la structure de votre fichier par rapport à data/nodes.schema.json.',
        onPickLocalFile: () => els.fileInput.click(),
        onRetry: () => els.errorOverlay.classList.add('hidden')
      });
    }
  });

  els.searchInput.addEventListener('input', () => {
    uiState.searchQuery = els.searchInput.value;
    renderEntityList();
  });

  els.inspectorClose.addEventListener('click', () => {
    els.inspector.classList.add('hidden');
    uiState.selectedId = null;
    renderEntityList();
  });

  els.btnPlayPause.addEventListener('click', () => {
    uiState.paused = !uiState.paused;
    setStoredPrefs(config, { paused: uiState.paused });
    applyDisplayToggles();
  });

  els.speedRange.addEventListener('input', () => {
    uiState.speedMultiplier = parseFloat(els.speedRange.value) || 1;
    setStoredPrefs(config, { speedMultiplier: uiState.speedMultiplier });
    applyDisplayToggles();
  });

  const toggleHandlers = [
    [els.btnToggleOrbits, 'showOrbits'],
    [els.btnToggleLabels, 'showLabels'],
    [els.btnToggleLinks, 'showLinks'],
    [els.btnToggleSatellites, 'showSatellites']
  ];
  toggleHandlers.forEach(([btn, key]) => {
    btn.addEventListener('click', () => {
      uiState[key] = !uiState[key];
      setStoredPrefs(config, { [key]: uiState[key] });
      applyDisplayToggles();
    });
  });

  els.btnResetCamera.addEventListener('click', resetCameraToOverview);

  let pointerDownPos = { x: 0, y: 0 };
  els.canvas.addEventListener('pointerdown', (ev) => {
    pointerDownPos = { x: ev.clientX, y: ev.clientY };
  });

  els.canvas.addEventListener('pointerup', (ev) => {
    const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
    if (moved > 6 || !sceneState) return;
    pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(ev.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(sceneState.pickables, false);
    if (hits.length === 0) return;

    const info = hits[0].object.userData;
    if (info.entityKind === 'hypervisor' || info.entityKind === 'node') {
      focusEntityById(info.entityId);
    } else if (info.entityKind === 'container' || info.entityKind === 'script') {
      renderInspector(info.entityKind, info.entity, info.parentNode);
    }
  });

  els.canvas.addEventListener('pointermove', (ev) => {
    if (!sceneState) return;
    pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(ev.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(sceneState.pickables, false);
    if (hits.length === 0) {
      els.tooltip.classList.add('hidden');
      els.canvas.style.cursor = 'grab';
      return;
    }

    const info = hits[0].object.userData;
    els.canvas.style.cursor = 'pointer';
    els.tooltip.textContent = `${info.entity.name} (${info.entity.status})`;
    els.tooltip.style.left = `${ev.clientX + 14}px`;
    els.tooltip.style.top = `${ev.clientY + 14}px`;
    els.tooltip.classList.remove('hidden');
  });
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  if (cameraFlight) {
    cameraFlight.progress = Math.min(1, cameraFlight.progress + dt / cameraFlight.duration);
    const eased = 1 - Math.pow(1 - cameraFlight.progress, 3);
    camera.position.lerpVectors(cameraFlight.startCam, cameraFlight.endCam, eased);
    controls.target.lerpVectors(cameraFlight.startTarget, cameraFlight.endTarget, eased);
    if (cameraFlight.progress >= 1) {
      cameraFlight = null;
    }
  }

  controls.update();

  if (sceneState) {
    sceneState.update(dt, elapsed, {
      paused: uiState.paused,
      speedMultiplier: uiState.speedMultiplier
    });
    pluginManager.update(dt, elapsed);
    updateProjectedLabels();
  }

  renderer.render(scene, camera);
}

async function bootstrap() {
  try {
    config = await loadConfig('./data/config.json');
  } catch (err) {
    renderValidationErrorOverlay(els.errorOverlay, {
      title: 'Impossible de charger data/config.json',
      sourceLabel: './data/config.json',
      errors: [{ path: 'config.json', message: err.message }],
      hint: 'Lancez un serveur HTTP local dans ce dossier (python3 -m http.server 8000) puis ouvrez http://localhost:8000/.',
      onRetry: () => window.location.reload()
    });
    return;
  }

  applyThemeVariables(config);
  cachedSchema = await loadSchema(config);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.display?.maxPixelRatio || 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  camera.fov = config.camera?.observatoryFov || 50;
  camera.near = config.camera?.near || 0.2;
  camera.far = config.camera?.far || 3000;
  camera.updateProjectionMatrix();

  const savedPrefs = getStoredPrefs(config);
  uiState.showOrbits = savedPrefs.showOrbits ?? config.display?.showOrbits ?? true;
  uiState.showLabels = savedPrefs.showLabels ?? config.display?.showLabels ?? true;
  uiState.showLinks = savedPrefs.showLinks ?? config.display?.showLinks ?? true;
  uiState.showSatellites = savedPrefs.showSatellites ?? config.display?.showSatellites ?? true;
  uiState.paused = savedPrefs.paused ?? false;
  uiState.speedMultiplier = savedPrefs.speedMultiplier ?? 1.0;

  currentMode = getStoredMode(config);

  setupCreditsModal({
    buttonEl: els.btnCredits,
    modalEl: els.creditsModal,
    closeEl: els.creditsClose,
    pluginManager,
    config
  });

  bindInteractions();
  await refreshActiveSource(false);
  animate();
}

bootstrap();

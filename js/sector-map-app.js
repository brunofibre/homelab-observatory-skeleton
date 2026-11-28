/**
 * Contrôleur de la Carte Sectorielle V2 (carte-sectorielle.html).
 * Vue astrométrique multi-secteurs 100 % pilotée par config.json et nodes.json.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import {
  applyThemeVariables,
  getStoredMode,
  loadConfig,
  loadInfrastructureData,
  loadLocalJsonFile,
  loadSchema,
  setStoredMode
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
  sectorList: document.getElementById('sector-list'),
  statSectors: document.getElementById('stat-sectors'),
  statNodes: document.getElementById('stat-nodes'),
  statLinks: document.getElementById('stat-links'),
  inspector: document.getElementById('inspector'),
  inspectorContent: document.getElementById('inspector-content'),
  inspectorClose: document.getElementById('inspector-close'),
  btnViewOverview: document.getElementById('btn-view-overview'),
  btnViewTop: document.getElementById('btn-view-top'),
  btnToggleLinks: document.getElementById('btn-toggle-links'),
  btnToggleOrbits: document.getElementById('btn-toggle-orbits'),
  scaleReadout: document.getElementById('scale-readout'),
  tooltip: document.getElementById('tooltip'),
  errorOverlay: document.getElementById('error-overlay')
};

let config = null;
let cachedSchema = null;
let currentData = null;
let currentMode = 'demo';
let sceneState = null;

const pluginManager = new PluginManager();
const uiState = {
  showLinks: true,
  showOrbits: true,
  selectedId: null
};

const renderer = new THREE.WebGLRenderer({ canvas: els.canvas, antialias: true, alpha: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxDistance = 900;
controls.minDistance = 8;

scene.add(new THREE.AmbientLight(0x94a3b8, 0.6));
const topLight = new THREE.DirectionalLight(0xffffff, 0.6);
topLight.position.set(40, 140, 40);
scene.add(topLight);

// Grille astrométrique de référence sur le plan écliptique
const gridHelper = new THREE.GridHelper(320, 32, 0x1e3a5f, 0x0f223d);
gridHelper.position.y = -6;
scene.add(gridHelper);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const labelElements = new Map();
const clock = new THREE.Clock();

let cameraFlight = null;

function statusColorFor(status) {
  return config?.theme?.statusColors?.[status] || config?.theme?.accent || '#38bdf8';
}

function getAllSystemsCentroid() {
  const avg = new THREE.Vector3();
  if (!sceneState || sceneState.systemCenters.size === 0) return avg;
  sceneState.systemCenters.forEach((vec) => avg.add(vec));
  avg.divideScalar(sceneState.systemCenters.size);
  return avg;
}

function flyCamera(endCam, endTarget) {
  cameraFlight = {
    startCam: camera.position.clone(),
    endCam,
    startTarget: controls.target.clone(),
    endTarget,
    progress: 0,
    duration: 0.7
  };
}

function setOverviewCamera() {
  const center = getAllSystemsCentroid();
  const pos = config?.camera?.sectorMapPosition || [0, 95, 130];
  flyCamera(new THREE.Vector3(center.x + pos[0], center.y + pos[1], center.z + pos[2]), center);
}

function setTopDownCamera() {
  const center = getAllSystemsCentroid();
  flyCamera(new THREE.Vector3(center.x, center.y + 165, center.z + 0.1), center);
}

function focusEntity(entityId) {
  if (!sceneState) return;
  const entry = sceneState.entityMap.get(entityId);
  if (!entry) return;
  uiState.selectedId = entityId;
  const target = entry.getWorldPosition(new THREE.Vector3());
  const dist = Math.max(24, entry.focusRadius * 2.2);
  flyCamera(new THREE.Vector3(target.x + dist * 0.45, target.y + dist * 0.85, target.z + dist), target);
  renderInspector(entry.kind, entry.data);
  renderSectorList();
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
  if (!sceneState) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const proj = new THREE.Vector3();

  sceneState.labelTargets.forEach((item) => {
    const el = labelElements.get(item.id);
    if (!el) return;
    item.getWorldPosition(proj);
    proj.y += item.yOffset;
    proj.project(camera);

    if (proj.z < -1 || proj.z > 1) {
      el.style.display = 'none';
      return;
    }

    el.style.display = 'inline-flex';
    el.style.left = `${(proj.x * 0.5 + 0.5) * width}px`;
    el.style.top = `${(-proj.y * 0.5 + 0.5) * height}px`;
  });
}

function renderSectorList() {
  els.sectorList.innerHTML = '';
  if (!currentData) return;

  currentData.hypervisors.forEach((hv) => {
    const childNodes = currentData.nodes.filter((n) => n.hypervisorId === hv.id);

    const hvBtn = document.createElement('button');
    hvBtn.type = 'button';
    hvBtn.className = `entity-item${uiState.selectedId === hv.id ? ' is-selected' : ''}`;

    const left = document.createElement('span');
    left.className = 'entity-item__main';

    const dot = document.createElement('span');
    dot.className = 'status-dot';
    dot.style.backgroundColor = statusColorFor(hv.status);
    left.appendChild(dot);

    const nameSpan = document.createElement('span');
    nameSpan.className = 'entity-item__name';
    nameSpan.textContent = hv.sectorLabel || hv.name;
    nameSpan.title = hv.sectorLabel ? `${hv.sectorLabel} (${hv.name})` : hv.name;
    left.appendChild(nameSpan);

    const tag = document.createElement('span');
    tag.className = 'entity-item__tag';
    tag.textContent = `${childNodes.length} nœud(s)`;

    hvBtn.appendChild(left);
    hvBtn.appendChild(tag);
    hvBtn.addEventListener('click', () => focusEntity(hv.id));
    els.sectorList.appendChild(hvBtn);

    childNodes.forEach((node) => {
      const nBtn = document.createElement('button');
      nBtn.type = 'button';
      nBtn.className = `entity-item${uiState.selectedId === node.id ? ' is-selected' : ''}`;
      nBtn.style.marginLeft = '12px';
      nBtn.style.width = 'calc(100% - 12px)';

      const nLeft = document.createElement('span');
      nLeft.className = 'entity-item__main';
      const nDot = document.createElement('span');
      nDot.className = 'status-dot';
      nDot.style.backgroundColor = statusColorFor(node.status);
      nLeft.appendChild(nDot);

      const nName = document.createElement('span');
      nName.className = 'entity-item__name';
      nName.textContent = node.name;
      nLeft.appendChild(nName);

      const nTag = document.createElement('span');
      nTag.className = 'entity-item__tag';
      nTag.textContent = node.type;

      nBtn.appendChild(nLeft);
      nBtn.appendChild(nTag);
      nBtn.addEventListener('click', () => focusEntity(node.id));
      els.sectorList.appendChild(nBtn);
    });
  });
}

function renderInspector(kind, entity) {
  els.inspectorContent.innerHTML = '';
  els.inspector.classList.remove('hidden');

  const kLabel = document.createElement('div');
  kLabel.className = 'inspector-kind';
  kLabel.textContent = kind === 'hypervisor' ? 'Secteur · Hyperviseur' : `Nœud · ${entity.type}`;
  els.inspectorContent.appendChild(kLabel);

  const heading = document.createElement('h2');
  heading.textContent = entity.sectorLabel ? `${entity.sectorLabel} — ${entity.name}` : entity.name;
  els.inspectorContent.appendChild(heading);

  const meta = document.createElement('div');
  meta.className = 'inspector-meta';
  const info = [];
  if (entity.role) info.push(entity.role);
  if (entity.address) info.push(`Adresse : ${entity.address}`);
  info.push(`Statut : ${entity.status}`);
  meta.textContent = info.join(' · ');
  els.inspectorContent.appendChild(meta);

  if (kind === 'hypervisor') {
    const members = currentData.nodes.filter((n) => n.hypervisorId === entity.id);
    const sec = document.createElement('div');
    sec.className = 'inspector-section';
    const h3 = document.createElement('h3');
    h3.textContent = `Nœuds du secteur (${members.length})`;
    sec.appendChild(h3);

    const ul = document.createElement('ul');
    ul.className = 'detail-list';
    members.forEach((m) => {
      const li = document.createElement('li');
      const nameEl = document.createElement('span');
      nameEl.textContent = m.name;
      const typeEl = document.createElement('span');
      typeEl.textContent = String(m.type || '').toUpperCase();
      li.appendChild(nameEl);
      li.appendChild(typeEl);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    els.inspectorContent.appendChild(sec);
  }

  const jumpLink = document.createElement('a');
  jumpLink.className = 'btn btn-primary';
  jumpLink.href = `./index.html?focus=${encodeURIComponent(entity.id)}`;
  jumpLink.textContent = 'Ouvrir dans l’Observatoire 3D →';
  jumpLink.style.marginTop = '12px';
  els.inspectorContent.appendChild(jumpLink);
}

async function mountSectorMap(data, sourceLabel) {
  els.errorOverlay.classList.add('hidden');
  currentData = data;

  if (sceneState) {
    sceneState.dispose();
    sceneState = null;
  }

  document.title = `Carte Sectorielle — ${data.meta.title}`;
  els.title.textContent = `Carte Sectorielle · ${data.meta.title}`;
  els.subtitle.textContent = `${data.hypervisors.length} secteur(s) actif(s) · Source : ${sourceLabel}`;
  els.btnDemo.classList.toggle('is-active', currentMode === 'demo');
  els.btnLive.classList.toggle('is-active', currentMode === 'live');

  sceneState = buildInfrastructureScene({
    THREE,
    GLTFLoader,
    scene,
    config,
    data,
    viewMode: 'sector'
  });

  sceneState.orbitsGroup.visible = uiState.showOrbits;
  sceneState.linksGroup.visible = uiState.showLinks;
  els.btnToggleLinks.classList.toggle('btn-active', uiState.showLinks);
  els.btnToggleOrbits.classList.toggle('btn-active', uiState.showOrbits);

  els.statSectors.textContent = String(data.hypervisors.length);
  els.statNodes.textContent = String(data.nodes.length);
  els.statLinks.textContent = String(data.links?.length || 0);

  rebuildLabels();
  renderSectorList();

  await pluginManager.loadFromConfig(config, {
    THREE,
    scene,
    camera,
    config,
    data,
    sceneState,
    viewMode: 'sector'
  });

  setOverviewCamera();
}

async function refreshActiveSource() {
  const result = await loadInfrastructureData(config, currentMode);
  if (result.ok) {
    await mountSectorMap(result.data, result.sourceLabel);
  } else {
    renderValidationErrorOverlay(els.errorOverlay, {
      title: result.isFileProtocolError
        ? 'Ouverture directe en file:// détectée'
        : 'Fichier d’infrastructure invalide',
      sourceLabel: result.sourceLabel,
      errors: result.errors,
      hint: result.isFileProtocolError
        ? 'Chargez un fichier nodes.json local avec le bouton ci-dessous ou lancez : python3 -m http.server 8000'
        : 'Corrigez les champs signalés selon data/nodes.schema.json.',
      onPickLocalFile: () => els.fileInput.click(),
      onRetry: refreshActiveSource
    });
  }
}

function bindEvents() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  els.btnDemo.addEventListener('click', () => {
    currentMode = 'demo';
    setStoredMode(config, 'demo');
    refreshActiveSource();
  });

  els.btnLive.addEventListener('click', () => {
    currentMode = 'live';
    setStoredMode(config, 'live');
    refreshActiveSource();
  });

  els.btnLoadFile.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', async () => {
    const file = els.fileInput.files?.[0];
    if (!file) return;
    const res = await loadLocalJsonFile(file, cachedSchema);
    els.fileInput.value = '';
    if (res.ok) {
      currentMode = 'custom';
      await mountSectorMap(res.data, `fichier local (${res.sourceLabel})`);
    } else {
      renderValidationErrorOverlay(els.errorOverlay, {
        title: 'Fichier JSON local invalide',
        sourceLabel: res.sourceLabel,
        errors: res.errors,
        onPickLocalFile: () => els.fileInput.click(),
        onRetry: () => els.errorOverlay.classList.add('hidden')
      });
    }
  });

  els.inspectorClose.addEventListener('click', () => {
    els.inspector.classList.add('hidden');
    uiState.selectedId = null;
    renderSectorList();
  });

  els.btnViewOverview.addEventListener('click', setOverviewCamera);
  els.btnViewTop.addEventListener('click', setTopDownCamera);

  els.btnToggleLinks.addEventListener('click', () => {
    uiState.showLinks = !uiState.showLinks;
    if (sceneState) sceneState.linksGroup.visible = uiState.showLinks;
    els.btnToggleLinks.classList.toggle('btn-active', uiState.showLinks);
  });

  els.btnToggleOrbits.addEventListener('click', () => {
    uiState.showOrbits = !uiState.showOrbits;
    if (sceneState) sceneState.orbitsGroup.visible = uiState.showOrbits;
    els.btnToggleOrbits.classList.toggle('btn-active', uiState.showOrbits);
  });

  let downPos = { x: 0, y: 0 };
  els.canvas.addEventListener('pointerdown', (ev) => {
    downPos = { x: ev.clientX, y: ev.clientY };
  });

  els.canvas.addEventListener('pointerup', (ev) => {
    if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 6 || !sceneState) return;
    pointer.x = (ev.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(ev.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(sceneState.pickables, false);
    if (hits.length === 0) return;
    const info = hits[0].object.userData;
    if (info.entityKind === 'hypervisor' || info.entityKind === 'node') {
      focusEntity(info.entityId);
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
    if (cameraFlight.progress >= 1) cameraFlight = null;
  }

  controls.update();

  const camDist = camera.position.distanceTo(controls.target);
  const uaScale = (camDist * 0.08).toFixed(1);
  els.scaleReadout.textContent = `Échelle : ${uaScale} UA`;

  if (sceneState) {
    sceneState.update(dt, elapsed, { paused: false, speedMultiplier: 0.45 });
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
      hint: 'Lancez un serveur local avec : python3 -m http.server 8000',
      onRetry: () => window.location.reload()
    });
    return;
  }

  applyThemeVariables(config);
  cachedSchema = await loadSchema(config);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.display?.maxPixelRatio || 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  camera.fov = config.camera?.sectorMapFov || 46;
  camera.near = config.camera?.near || 0.2;
  camera.far = config.camera?.far || 3000;
  camera.updateProjectionMatrix();

  currentMode = getStoredMode(config);

  setupCreditsModal({
    buttonEl: els.btnCredits,
    modalEl: els.creditsModal,
    closeEl: els.creditsClose,
    pluginManager,
    config
  });

  bindEvents();
  await refreshActiveSource();
  animate();
}

bootstrap();

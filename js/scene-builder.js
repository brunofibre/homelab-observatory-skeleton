/**
 * Moteur de construction 3D 100 % piloté par les fichiers JSON (config.json + nodes.json).
 * Scalabilité native : 1 hyperviseur = 1 soleil ; N hyperviseurs = N systèmes solaires.
 * Aucune donnée d'infrastructure n'est codée en dur dans ce fichier.
 */

import {
  applyOptionalLocalTexture,
  createGlowSpriteTexture,
  createProceduralSurfaceTexture,
  createRingTexture
} from './procedural-textures.js';

const SAFE_LOCAL_MODEL = /^(?!https?:|\/\/|data:|blob:|javascript:)(?!.*\.\.)[a-zA-Z0-9_./-]+\.glb$/i;

function resolveNodeColor(config, kind, explicit) {
  if (explicit) return explicit;
  return config?.theme?.defaultNodeColors?.[kind] || config?.theme?.accent || '#38bdf8';
}

function resolveStatusColor(config, status) {
  return config?.theme?.statusColors?.[status] || config?.theme?.accent || '#38bdf8';
}

function computeHypervisorPosition(hv, index, total, config, scale) {
  if (Array.isArray(hv.position) && hv.position.length === 3) {
    return [hv.position[0] * scale, hv.position[1] * scale, hv.position[2] * scale];
  }
  const spacing = (config?.scales?.systemSpacing || 130) * scale;
  if (total <= 1) return [0, 0, 0];
  if (total === 2) {
    return [index === 0 ? -spacing * 0.5 : spacing * 0.5, 0, 0];
  }
  const angle = (index / total) * Math.PI * 2;
  const ringRadius = (spacing * total) / (Math.PI * 2);
  return [
    Math.cos(angle) * ringRadius,
    ((index % 3) - 1) * spacing * 0.08,
    Math.sin(angle) * ringRadius
  ];
}

function createStarfield(THREE, config) {
  const count = config?.display?.starCount || 2200;
  const maxRadius = config?.display?.starfieldRadius || 650;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#cfe7ff'),
    new THREE.Color('#fef3c7'),
    new THREE.Color('#bae6fd')
  ];

  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i += 1) {
    const u = nextRand();
    const v = nextRand();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const radius = maxRadius * (0.45 + nextRand() * 0.55);

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const tint = palette[Math.floor(nextRand() * palette.length)];
    const intensity = 0.55 + nextRand() * 0.45;
    colors[i * 3] = tint.r * intensity;
    colors[i * 3 + 1] = tint.g * intensity;
    colors[i * 3 + 2] = tint.b * intensity;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 1.5,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  return new THREE.Points(geometry, material);
}

function createOrbitLine(THREE, radius, colorHex, opacity = 0.24) {
  const segments = 96;
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity
  });
  return new THREE.Line(geometry, material);
}

function createProceduralContainerSatellite(THREE, size, colorHex, statusColorHex) {
  const grp = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(size, size, size);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    metalness: 0.45,
    roughness: 0.35
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  grp.add(body);

  const wingGeo = new THREE.BoxGeometry(size * 2.5, size * 0.08, size * 0.72);
  const wingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d4ed8'),
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.28,
    metalness: 0.6,
    roughness: 0.25
  });
  const wings = new THREE.Mesh(wingGeo, wingMat);
  grp.add(wings);

  const ledGeo = new THREE.SphereGeometry(size * 0.22, 8, 8);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(statusColorHex) });
  const led = new THREE.Mesh(ledGeo, ledMat);
  led.position.y = size * 0.68;
  grp.add(led);

  return grp;
}

function createProceduralScriptDrone(THREE, size, colorHex, statusColorHex) {
  const grp = new THREE.Group();
  const coreGeo = new THREE.OctahedronGeometry(size * 0.68, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(statusColorHex),
    emissiveIntensity: 0.35,
    metalness: 0.5,
    roughness: 0.3
  });
  grp.add(new THREE.Mesh(coreGeo, coreMat));

  const ringGeo = new THREE.TorusGeometry(size * 0.95, size * 0.08, 8, 24);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(statusColorHex),
    transparent: true,
    opacity: 0.72
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI * 0.5;
  grp.add(ring);

  return grp;
}

function tryMountOptionalGlb(THREE, GLTFLoader, holderGroup, modelPath, targetSize) {
  if (!GLTFLoader || !modelPath || !SAFE_LOCAL_MODEL.test(modelPath.trim())) return;
  const loader = new GLTFLoader();
  loader.load(
    modelPath.trim(),
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const dims = new THREE.Vector3();
      box.getSize(dims);
      const maxDim = Math.max(dims.x, dims.y, dims.z, 0.001);
      const ratio = (targetSize * 2) / maxDim;
      model.scale.setScalar(ratio);
      const center = new THREE.Vector3();
      box.getCenter(center);
      model.position.sub(center.multiplyScalar(ratio));

      holderGroup.children.forEach((child) => {
        if (child.userData?.isProceduralFallback) {
          child.visible = false;
        }
      });
      holderGroup.add(model);
    },
    undefined,
    () => {
      // Conserve silencieusement la géométrie procédurale si le .glb local est absent
    }
  );
}

export function buildInfrastructureScene({ THREE, GLTFLoader, scene, config, data, viewMode = 'observatory' }) {
  const isSector = viewMode === 'sector';
  const scale = isSector ? (config?.scales?.sectorMapScale || 0.42) : 1.0;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'infrastructure_root';
  scene.add(rootGroup);

  const orbitsGroup = new THREE.Group();
  orbitsGroup.name = 'orbits_layer';
  rootGroup.add(orbitsGroup);

  const satellitesGroup = new THREE.Group();
  satellitesGroup.name = 'satellites_layer';
  rootGroup.add(satellitesGroup);

  const linksGroup = new THREE.Group();
  linksGroup.name = 'links_layer';
  rootGroup.add(linksGroup);

  const starfield = createStarfield(THREE, config);
  rootGroup.add(starfield);

  const pickables = [];
  const entityMap = new Map();
  const systemCenters = new Map();
  const rotatingBodies = [];
  const orbitingNodes = [];
  const orbitingSatellites = [];
  const dynamicLinks = [];
  const labelTargets = [];

  const hypervisors = data.hypervisors || [];
  const nodes = data.nodes || [];
  const links = data.links || [];

  // 1. Construction de N systèmes solaires (1 hyperviseur = 1 soleil)
  hypervisors.forEach((hv, idx) => {
    const posArr = computeHypervisorPosition(hv, idx, hypervisors.length, config, scale);
    const centerVec = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
    systemCenters.set(hv.id, centerVec);

    const systemGroup = new THREE.Group();
    systemGroup.name = `system_${hv.id}`;
    systemGroup.position.copy(centerVec);
    rootGroup.add(systemGroup);

    const baseColor = resolveNodeColor(config, 'hypervisor', hv.appearance?.color);
    const accentColor = hv.appearance?.accentColor || '#fef08a';
    const sunRadius = (hv.appearance?.radius || config?.scales?.defaultSunRadius || 5.5) * scale;

    const sunTexture = createProceduralSurfaceTexture(THREE, {
      seed: hv.id,
      surface: hv.appearance?.surface || 'star',
      color: baseColor,
      accentColor
    });

    const sunMat = new THREE.MeshBasicMaterial({ map: sunTexture });
    applyOptionalLocalTexture(THREE, sunMat, hv.appearance?.texture);

    const sunHolder = new THREE.Group();
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(sunRadius, 40, 32), sunMat);
    sunMesh.userData = {
      isProceduralFallback: true,
      entityKind: 'hypervisor',
      entityId: hv.id,
      entity: hv
    };
    sunHolder.add(sunMesh);
    tryMountOptionalGlb(THREE, GLTFLoader, sunHolder, hv.appearance?.model, sunRadius);
    systemGroup.add(sunHolder);
    pickables.push(sunMesh);
    rotatingBodies.push({ mesh: sunHolder, speed: 0.12 });

    // Halo / couronne solaire
    const glowTex = createGlowSpriteTexture(THREE, baseColor);
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.85
      })
    );
    glowSprite.scale.setScalar(sunRadius * 4.4);
    systemGroup.add(glowSprite);

    // Lumière locale émise par le soleil
    const sunLight = new THREE.PointLight(new THREE.Color(baseColor), isSector ? 1.8 : 2.6, 260 * scale, 1.2);
    systemGroup.add(sunLight);

    // En mode Carte Sectorielle : anneau de démarcation du secteur
    if (isSector) {
      const sectorNodes = nodes.filter((n) => n.hypervisorId === hv.id);
      const maxOrbit = sectorNodes.reduce(
        (acc, n, nIdx) => Math.max(acc, (n.orbit?.radius || ((config?.orbital?.defaultOrbitBaseRadius || 16) + nIdx * (config?.orbital?.defaultOrbitRadiusStep || 11))) * scale),
        sunRadius * 3.5
      );
      const boundary = createOrbitLine(THREE, maxOrbit + 4 * scale, baseColor, 0.36);
      boundary.position.copy(centerVec);
      orbitsGroup.add(boundary);
    }

    const record = {
      kind: 'hypervisor',
      id: hv.id,
      data: hv,
      group: systemGroup,
      focusRadius: sunRadius * (isSector ? 6.5 : 4.2),
      getWorldPosition: (target = new THREE.Vector3()) => systemGroup.getWorldPosition(target)
    };
    entityMap.set(hv.id, record);
    labelTargets.push({
      id: hv.id,
      label: isSector && hv.sectorLabel ? `${hv.sectorLabel} · ${hv.name}` : hv.name,
      sublabel: hv.role || 'Hyperviseur',
      kind: 'hypervisor',
      status: hv.status,
      getWorldPosition: record.getWorldPosition,
      yOffset: sunRadius + 1.6 * scale
    });
  });

  // 2. Construction des nœuds (VMs, LXC, NAS, routeurs, postes) par hyperviseur
  const perHypervisorCounter = new Map();

  nodes.forEach((node) => {
    const center = systemCenters.get(node.hypervisorId);
    if (!center) return;

    const indexInSystem = perHypervisorCounter.get(node.hypervisorId) || 0;
    perHypervisorCounter.set(node.hypervisorId, indexInSystem + 1);

    const orbitBase = config?.orbital?.defaultOrbitBaseRadius || 16;
    const orbitStep = config?.orbital?.defaultOrbitRadiusStep || 11;
    const orbitRadius = (node.orbit?.radius || (orbitBase + indexInSystem * orbitStep)) * scale;
    const orbitSpeed = node.orbit?.speed ?? (config?.orbital?.defaultNodeSpeed || 0.18);
    const inclinationRad = ((node.orbit?.inclinationDeg || 0) * Math.PI) / 180;
    const initialPhase = ((node.orbit?.phaseDeg ?? indexInSystem * 72) * Math.PI) / 180;

    const baseColor = resolveNodeColor(config, node.type, node.appearance?.color);
    const accentColor = node.appearance?.accentColor || '#e2e8f0';
    const statusColor = resolveStatusColor(config, node.status);
    const planetRadius = (node.appearance?.radius || config?.scales?.defaultPlanetRadius || 2.0) * scale;

    // Plan orbital incliné centré sur l'hyperviseur parent
    const orbitPlane = new THREE.Group();
    orbitPlane.position.copy(center);
    orbitPlane.rotation.z = inclinationRad;
    rootGroup.add(orbitPlane);

    const orbitLine = createOrbitLine(THREE, orbitRadius, baseColor, isSector ? 0.28 : 0.22);
    orbitLine.position.copy(center);
    orbitLine.rotation.z = inclinationRad;
    orbitsGroup.add(orbitLine);

    const nodeAnchor = new THREE.Group();
    nodeAnchor.name = `node_${node.id}`;
    orbitPlane.add(nodeAnchor);

    const planetTexture = createProceduralSurfaceTexture(THREE, {
      seed: node.id,
      surface: node.appearance?.surface || 'terrestrial',
      color: baseColor,
      accentColor
    });

    const planetMat = new THREE.MeshStandardMaterial({
      map: planetTexture,
      roughness: 0.72,
      metalness: 0.12
    });
    applyOptionalLocalTexture(THREE, planetMat, node.appearance?.texture);

    const planetHolder = new THREE.Group();
    const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(planetRadius, 32, 24), planetMat);
    planetMesh.userData = {
      isProceduralFallback: true,
      entityKind: 'node',
      entityId: node.id,
      entity: node
    };
    planetHolder.add(planetMesh);
    tryMountOptionalGlb(THREE, GLTFLoader, planetHolder, node.appearance?.model, planetRadius);
    nodeAnchor.add(planetHolder);
    pickables.push(planetMesh);
    rotatingBodies.push({ mesh: planetHolder, speed: 0.32 });

    // Atmosphère légère / aura de statut
    const statusRing = new THREE.Mesh(
      new THREE.RingGeometry(planetRadius * 1.24, planetRadius * 1.38, 36),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(statusColor),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65
      })
    );
    statusRing.rotation.x = Math.PI * 0.5;
    nodeAnchor.add(statusRing);

    // Anneaux planétaires optionnels
    if (node.appearance?.rings) {
      const ringTex = createRingTexture(THREE, baseColor, accentColor);
      const ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(planetRadius * 1.55, planetRadius * 2.55, 64),
        new THREE.MeshBasicMaterial({
          map: ringTex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        })
      );
      ringMesh.rotation.x = Math.PI * 0.44;
      nodeAnchor.add(ringMesh);
    }

    // Satellites : conteneurs & scripts (dans la couche satellitesGroup via ancres liées)
    const satRoot = new THREE.Group();
    satellitesGroup.add(satRoot);

    const containers = Array.isArray(node.containers) ? node.containers : [];
    const ctSize = (config?.scales?.containerSize || 0.42) * scale;
    const ctBaseSpeed = config?.orbital?.containerOrbitSpeed || 0.9;

    containers.forEach((ct, cIdx) => {
      const satColor = resolveNodeColor(config, 'container', ct.color);
      const satStatusColor = resolveStatusColor(config, ct.status);
      const satMesh = createProceduralContainerSatellite(THREE, ctSize, satColor, satStatusColor);
      satMesh.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData = {
            entityKind: 'container',
            entityId: `${node.id}:${ct.id}`,
            entity: ct,
            parentNode: node
          };
          pickables.push(obj);
        }
      });
      satRoot.add(satMesh);

      orbitingSatellites.push({
        anchorGroup: satRoot,
        parentAnchor: nodeAnchor,
        mesh: satMesh,
        radius: planetRadius * (1.8 + (cIdx % 2) * 0.45) + 0.9 * scale,
        speed: ctBaseSpeed * (0.85 + (cIdx % 3) * 0.2),
        phase: (cIdx / Math.max(1, containers.length)) * Math.PI * 2,
        tilt: ((cIdx % 3) - 1) * 0.35
      });
    });

    const scripts = Array.isArray(node.scripts) ? node.scripts : [];
    const scSize = (config?.scales?.scriptSize || 0.36) * scale;
    const scBaseSpeed = config?.orbital?.scriptOrbitSpeed || 1.35;

    scripts.forEach((sc, sIdx) => {
      const drColor = resolveNodeColor(config, 'script', sc.color);
      const drStatusColor = resolveStatusColor(config, sc.status);
      const drone = createProceduralScriptDrone(THREE, scSize, drColor, drStatusColor);
      drone.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData = {
            entityKind: 'script',
            entityId: `${node.id}:${sc.id}`,
            entity: sc,
            parentNode: node
          };
          pickables.push(obj);
        }
      });
      satRoot.add(drone);

      orbitingSatellites.push({
        anchorGroup: satRoot,
        parentAnchor: nodeAnchor,
        mesh: drone,
        radius: planetRadius * 2.55 + 1.5 * scale,
        speed: -scBaseSpeed * (0.9 + (sIdx % 2) * 0.22),
        phase: (sIdx / Math.max(1, scripts.length)) * Math.PI * 2 + 0.7,
        tilt: 0.55 - (sIdx % 2) * 0.95
      });
    });

    const orbitEntry = {
      anchor: nodeAnchor,
      satRoot,
      radius: orbitRadius,
      speed: orbitSpeed,
      angle: initialPhase
    };
    nodeAnchor.position.set(Math.cos(initialPhase) * orbitRadius, 0, Math.sin(initialPhase) * orbitRadius);
    orbitingNodes.push(orbitEntry);

    const record = {
      kind: 'node',
      id: node.id,
      data: node,
      group: nodeAnchor,
      focusRadius: planetRadius * (isSector ? 6.0 : 5.2),
      getWorldPosition: (target = new THREE.Vector3()) => nodeAnchor.getWorldPosition(target)
    };
    entityMap.set(node.id, record);
    labelTargets.push({
      id: node.id,
      label: node.name,
      sublabel: node.type.toUpperCase(),
      kind: 'node',
      status: node.status,
      getWorldPosition: record.getWorldPosition,
      yOffset: planetRadius + 1.1 * scale
    });
  });

  // 3. Construction des liens réseau 3D dynamiques (intra et inter-systèmes)
  const pulseGeo = new THREE.SphereGeometry(0.45 * scale, 10, 10);
  const defaultFlowSpeed = config?.orbital?.flowPulseSpeed || 0.45;

  links.forEach((link) => {
    const src = entityMap.get(link.from);
    const dst = entityMap.get(link.to);
    if (!src || !dst || link.from === link.to) return;

    const linkColor = resolveNodeColor(config, 'link', link.color);
    const curvePoints = new Array(25).fill(null).map(() => new THREE.Vector3());
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(linkColor),
      transparent: true,
      opacity: 0.42
    });
    const lineMesh = new THREE.Line(lineGeo, lineMat);
    linksGroup.add(lineMesh);

    const pulseA = new THREE.Mesh(
      pulseGeo,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(linkColor) })
    );
    linksGroup.add(pulseA);

    let pulseB = null;
    if (link.bidirectional) {
      pulseB = new THREE.Mesh(
        pulseGeo,
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff') })
      );
      linksGroup.add(pulseB);
    }

    dynamicLinks.push({
      link,
      src,
      dst,
      lineMesh,
      pulseA,
      pulseB,
      phase: Math.random(),
      speed: defaultFlowSpeed
    });
  });

  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpMid = new THREE.Vector3();
  const tmpCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());

  function updateLinks(dt) {
    for (const item of dynamicLinks) {
      item.src.getWorldPosition(tmpA);
      item.dst.getWorldPosition(tmpB);
      tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
      const dist = tmpA.distanceTo(tmpB);
      tmpMid.y += Math.min(26 * scale, dist * 0.16);

      tmpCurve.v0.copy(tmpA);
      tmpCurve.v1.copy(tmpMid);
      tmpCurve.v2.copy(tmpB);

      const pts = tmpCurve.getPoints(24);
      item.lineMesh.geometry.setFromPoints(pts);

      item.phase = (item.phase + dt * item.speed) % 1;
      item.pulseA.position.copy(tmpCurve.getPoint(item.phase));
      if (item.pulseB) {
        item.pulseB.position.copy(tmpCurve.getPoint(1 - item.phase));
      }
    }
  }

  // Synchronise les positions initiales avant le premier rendu
  rootGroup.updateMatrixWorld(true);
  orbitingNodes.forEach((item) => {
    item.anchor.getWorldPosition(tmpA);
    item.satRoot.position.copy(tmpA);
  });
  updateLinks(0);

  function update(dt, elapsed, opts = {}) {
    const speedFactor = opts.paused ? 0 : (opts.speedMultiplier ?? 1) * (config?.orbital?.globalSpeed ?? 1);
    const effectiveDt = dt * speedFactor;

    for (const body of rotatingBodies) {
      body.mesh.rotation.y += effectiveDt * body.speed;
    }

    for (const item of orbitingNodes) {
      item.angle += effectiveDt * item.speed;
      item.anchor.position.set(
        Math.cos(item.angle) * item.radius,
        0,
        Math.sin(item.angle) * item.radius
      );
      item.anchor.getWorldPosition(tmpA);
      item.satRoot.position.copy(tmpA);
    }

    if (satellitesGroup.visible) {
      for (const sat of orbitingSatellites) {
        const theta = sat.phase + elapsed * sat.speed * (opts.paused ? 0 : 1);
        sat.mesh.position.set(
          Math.cos(theta) * sat.radius,
          Math.sin(theta) * Math.sin(sat.tilt) * sat.radius,
          Math.sin(theta) * Math.cos(sat.tilt) * sat.radius
        );
        sat.mesh.rotation.y = -theta;
      }
    }

    if (linksGroup.visible) {
      updateLinks(opts.paused ? 0 : dt);
    }
  }

  function dispose() {
    rootGroup.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (mat.map && typeof mat.map.dispose === 'function') mat.map.dispose();
          if (typeof mat.dispose === 'function') mat.dispose();
        });
      }
    });
    scene.remove(rootGroup);
  }

  return {
    rootGroup,
    orbitsGroup,
    satellitesGroup,
    linksGroup,
    pickables,
    entityMap,
    systemCenters,
    labelTargets,
    update,
    dispose
  };
}

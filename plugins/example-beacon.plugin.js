/**
 * Exemple minimal de plugin local (licence MIT).
 * Ajoute une balise orbitale procédurale autour du premier hyperviseur chargé
 * sans modifier le moteur 3D principal ni coder de nom d'hôte en dur.
 */

export default {
  id: 'example-beacon',
  name: 'Balise Orbitale (Exemple)',
  version: '1.0.0',
  description: 'Ajoute une balise procédurale générique en orbite périphérique.',

  init(ctx) {
    const { THREE, group, sceneState, viewMode } = ctx;
    const scale = viewMode === 'sector' ? 0.5 : 1.0;

    // Positionne la balise autour du premier système solaire présent dans les données
    const firstCenter = sceneState.systemCenters.values().next().value || new THREE.Vector3(0, 0, 0);
    const orbitRadius = 46 * scale;

    const beacon = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1 * scale, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        metalness: 0.6,
        roughness: 0.25
      })
    );
    beacon.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9 * scale, 0.12 * scale, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.8
      })
    );
    ring.rotation.x = Math.PI * 0.5;
    beacon.add(ring);

    group.add(beacon);

    ctx._state = {
      beacon,
      ring,
      center: firstCenter.clone(),
      orbitRadius
    };
  },

  update(ctx, dt, elapsed) {
    const state = ctx._state;
    if (!state) return;

    const angle = elapsed * 0.22;
    state.beacon.position.set(
      state.center.x + Math.cos(angle) * state.orbitRadius,
      state.center.y + Math.sin(elapsed * 0.6) * 2.5,
      state.center.z + Math.sin(angle) * state.orbitRadius
    );
    state.beacon.rotation.y += dt * 0.8;
    state.ring.rotation.z -= dt * 1.1;
  },

  dispose(ctx) {
    if (!ctx._state) return;
    ctx._state.beacon.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    ctx._state = null;
  }
};

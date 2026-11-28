/**
 * Générateur de textures planétaires et stellaires 100 % procédurales (Canvas 2D, licence MIT).
 * Prend également en charge le champ optionnel appearance.texture (chemin local relatif)
 * avec repli automatique sur la texture procédurale.
 */

const SAFE_LOCAL_ASSET = /^(?!https?:|\/\/|data:|blob:|javascript:)(?!.*\.\.)[a-zA-Z0-9_./-]+$/i;

function createSeededRandom(seedText) {
  let hash = 2166136261;
  const text = String(seedText || 'seed');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return function next() {
    hash += 0x6d2b79f5;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = String(hex || '#38bdf8').replace('#', '');
  const value = parseInt(clean.length === 6 ? clean : '38bdf8', 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

function mixRgb(colorA, colorB, ratio) {
  const t = Math.max(0, Math.min(1, ratio));
  return {
    r: Math.round(colorA.r + (colorB.r - colorA.r) * t),
    g: Math.round(colorA.g + (colorB.g - colorA.g) * t),
    b: Math.round(colorA.b + (colorB.b - colorA.b) * t)
  };
}

function rgbStr(rgb, alpha = 1) {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function drawStarSurface(ctx, width, height, baseRgb, accentRgb, rand) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, rgbStr(accentRgb));
  grad.addColorStop(0.5, rgbStr(baseRgb));
  grad.addColorStop(1, rgbStr(accentRgb));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Granulation solaire et cellules convectives
  for (let i = 0; i < 420; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const rad = 6 + rand() * 34;
    const bright = rand() > 0.42 ? mixRgb(baseRgb, accentRgb, 0.55 + rand() * 0.45) : mixRgb(baseRgb, { r: 90, g: 24, b: 8 }, 0.45);
    const cell = ctx.createRadialGradient(x, y, 0, x, y, rad);
    cell.addColorStop(0, rgbStr(bright, 0.42));
    cell.addColorStop(1, rgbStr(bright, 0));
    ctx.fillStyle = cell;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bandes lumineuses subtiles
  for (let i = 0; i < 24; i += 1) {
    const y = rand() * height;
    const bandH = 3 + rand() * 14;
    ctx.fillStyle = rgbStr(accentRgb, 0.08 + rand() * 0.14);
    ctx.fillRect(0, y, width, bandH);
  }
}

function drawBandedPlanet(ctx, width, height, baseRgb, accentRgb, rand, icy = false) {
  const darkRgb = mixRgb(baseRgb, { r: 10, g: 16, b: 30 }, icy ? 0.35 : 0.5);
  ctx.fillStyle = rgbStr(baseRgb);
  ctx.fillRect(0, 0, width, height);

  const bands = icy ? 18 : 28;
  for (let i = 0; i < bands; i += 1) {
    const y = (i / bands) * height;
    const h = (height / bands) * (0.7 + rand() * 0.9);
    const tint = i % 3 === 0 ? accentRgb : i % 2 === 0 ? baseRgb : darkRgb;
    ctx.fillStyle = rgbStr(mixRgb(baseRgb, tint, 0.35 + rand() * 0.5), 0.72);
    ctx.fillRect(0, y, width, h);
  }

  // Ondulations atmosphériques
  for (let i = 0; i < 160; i += 1) {
    const y = rand() * height;
    const amp = 2 + rand() * 7;
    const freq = 1 + Math.floor(rand() * 3);
    const phase = rand() * Math.PI * 2;
    ctx.strokeStyle = rgbStr(rand() > 0.5 ? accentRgb : darkRgb, 0.16 + rand() * 0.18);
    ctx.lineWidth = 1 + rand() * 3;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const wy = y + Math.sin((x / width) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Ovales anticycloniques
  const stormCount = icy ? 2 : 5;
  for (let i = 0; i < stormCount; i += 1) {
    const cx = rand() * width;
    const cy = height * (0.2 + rand() * 0.6);
    const rx = 14 + rand() * 26;
    const ry = 6 + rand() * 11;
    const storm = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    storm.addColorStop(0, rgbStr(accentRgb, 0.75));
    storm.addColorStop(0.6, rgbStr(baseRgb, 0.45));
    storm.addColorStop(1, rgbStr(baseRgb, 0));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = storm;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawTerrestrialSurface(ctx, width, height, baseRgb, accentRgb, rand, oceanic = false) {
  const oceanRgb = oceanic
    ? mixRgb(baseRgb, { r: 10, g: 52, b: 92 }, 0.45)
    : mixRgb(baseRgb, { r: 14, g: 48, b: 88 }, 0.55);
  ctx.fillStyle = rgbStr(oceanRgb);
  ctx.fillRect(0, 0, width, height);

  // Continents / archipels
  const massCount = oceanic ? 16 : 38;
  for (let i = 0; i < massCount; i += 1) {
    const cx = rand() * width;
    const cy = height * (0.12 + rand() * 0.76);
    const rad = (oceanic ? 12 : 20) + rand() * (oceanic ? 24 : 52);
    const landColor = mixRgb(baseRgb, accentRgb, 0.25 + rand() * 0.55);
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
    grad.addColorStop(0, rgbStr(landColor, 0.85));
    grad.addColorStop(0.75, rgbStr(baseRgb, 0.48));
    grad.addColorStop(1, rgbStr(baseRgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calottes polaires
  const poleH = height * 0.11;
  const north = ctx.createLinearGradient(0, 0, 0, poleH);
  north.addColorStop(0, 'rgba(235, 246, 255, 0.72)');
  north.addColorStop(1, 'rgba(235, 246, 255, 0)');
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, width, poleH);

  const south = ctx.createLinearGradient(0, height - poleH, 0, height);
  south.addColorStop(0, 'rgba(235, 246, 255, 0)');
  south.addColorStop(1, 'rgba(235, 246, 255, 0.72)');
  ctx.fillStyle = south;
  ctx.fillRect(0, height - poleH, width, poleH);

  // Voiles nuageux
  for (let i = 0; i < 45; i += 1) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rx = 20 + rand() * 58;
    const ry = 4 + rand() * 12;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCrateredSurface(ctx, width, height, baseRgb, accentRgb, rand, desert = false) {
  const darkRgb = mixRgb(baseRgb, { r: 16, g: 14, b: 18 }, 0.48);
  ctx.fillStyle = rgbStr(baseRgb);
  ctx.fillRect(0, 0, width, height);

  // Variations minérales ou dunes
  for (let i = 0; i < 110; i += 1) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rad = 14 + rand() * 44;
    const col = rand() > 0.5 ? accentRgb : darkRgb;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    grad.addColorStop(0, rgbStr(col, desert ? 0.32 : 0.24));
    grad.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cratères ombrés
  const craters = desert ? 35 : 85;
  for (let i = 0; i < craters; i += 1) {
    const cx = rand() * width;
    const cy = rand() * height;
    const rad = 3 + rand() * (desert ? 14 : 20);
    ctx.fillStyle = rgbStr(darkRgb, 0.35 + rand() * 0.25);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgbStr(accentRgb, 0.28);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx - rad * 0.12, cy - rad * 0.12, rad * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function createProceduralSurfaceTexture(THREE, { seed, surface = 'terrestrial', color = '#38bdf8', accentColor = '#e2e8f0' }) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const rand = createSeededRandom(`${seed}_${surface}_${color}`);
  const baseRgb = hexToRgb(color);
  const accentRgb = hexToRgb(accentColor);

  switch (surface) {
    case 'star':
      drawStarSurface(ctx, width, height, baseRgb, accentRgb, rand);
      break;
    case 'gas_giant':
      drawBandedPlanet(ctx, width, height, baseRgb, accentRgb, rand, false);
      break;
    case 'ice_giant':
      drawBandedPlanet(ctx, width, height, baseRgb, accentRgb, rand, true);
      break;
    case 'oceanic':
      drawTerrestrialSurface(ctx, width, height, baseRgb, accentRgb, rand, true);
      break;
    case 'desert':
      drawCrateredSurface(ctx, width, height, baseRgb, accentRgb, rand, true);
      break;
    case 'rocky':
    case 'lunar':
      drawCrateredSurface(ctx, width, height, baseRgb, accentRgb, rand, false);
      break;
    case 'terrestrial':
    default:
      drawTerrestrialSurface(ctx, width, height, baseRgb, accentRgb, rand, false);
      break;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function applyOptionalLocalTexture(THREE, material, texturePath) {
  if (!texturePath || typeof texturePath !== 'string') return;
  const clean = texturePath.trim();
  if (!SAFE_LOCAL_ASSET.test(clean)) return;

  const loader = new THREE.TextureLoader();
  loader.load(
    clean,
    (loadedTex) => {
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      const previous = material.map;
      material.map = loadedTex;
      material.needsUpdate = true;
      if (previous && typeof previous.dispose === 'function') {
        previous.dispose();
      }
    },
    undefined,
    () => {
      // En cas d'absence du fichier local, on conserve silencieusement la texture procédurale
    }
  );
}

export function createGlowSpriteTexture(THREE, hexColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rgb = hexToRgb(hexColor);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, rgbStr({ r: 255, g: 255, b: 255 }, 0.95));
  grad.addColorStop(0.22, rgbStr(rgb, 0.72));
  grad.addColorStop(0.55, rgbStr(rgb, 0.22));
  grad.addColorStop(1, rgbStr(rgb, 0));

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRingTexture(THREE, colorHex, accentHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const baseRgb = hexToRgb(colorHex);
  const accentRgb = hexToRgb(accentHex || '#e2e8f0');

  for (let x = 0; x < size; x += 1) {
    const t = x / size;
    const wave = 0.5 + 0.5 * Math.sin(t * 42) * Math.cos(t * 17);
    const edgeFade = Math.sin(t * Math.PI);
    const alpha = Math.max(0, Math.min(0.82, edgeFade * (0.28 + 0.52 * wave)));
    const mixed = mixRgb(baseRgb, accentRgb, wave * 0.6);
    ctx.fillStyle = rgbStr(mixed, alpha);
    ctx.fillRect(x, 0, 1, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

import * as THREE from 'three';
import type { SurfaceType } from '../types/scene';
import {
  PLAYABLE_MAX_X,
  PLAYABLE_MAX_Z,
  PLAYABLE_MIN_Z,
  isInParkZone,
  isOnExpandedRoad,
  shoreXAt,
} from './cityLayout';

/**
 * Real-geography Üsküdar & Salacak spatial ground system:
 * - Curved Anatolian coastline x = shoreXAt(z) (Bosphorus water lies west at x < shoreXAt(z))
 * - Üsküdar Meydanı civic stone plaza at y = SIDEWALK_HEIGHT (0.16 m)
 * - Mihrimah Sultan Camii raised küfeki courtyard at y = MIHRIMAH_COURTYARD_Y (0.64 m)
 *   with walkable stone stairs on West (facing III. Ahmet Çeşmesi) and South (facing Hâkimiyet-i Milliye)
 * - Single-story enterable Tarihi Üsküdar Kahvecisi & Çay Ocağı at x in [18.0, 28.2], z in [20.2, 29.6]
 * - Salacak Sahili stepped sunset seating terraces along the western seawall facing Kız Kulesi
 */
export const ROAD_HALF_WIDTH = 4.4;
export const SIDEWALK_HEIGHT = 0.16;

export const WALK_Z_MIN = PLAYABLE_MIN_Z; // -110
export const WALK_Z_MAX = PLAYABLE_MAX_Z; // +124
export const WALK_X_MIN = -46; // Dynamic coastline shoreXAt(z) enforces exact west sea edge
export const WALK_X_MAX = PLAYABLE_MAX_X; // +96

/** Single-story enterable Tarihi Üsküdar Kahvecisi & Çay Ocağı */
export const CAFE_BOUNDS = {
  minX: 18.0,
  maxX: 28.2,
  minZ: 20.2,
  maxZ: 29.6,
} as const;

export const CAFE_FLOOR2_Y = 3.66; // Legacy export kept for type compatibility (single-story cafe never climbs)

/** Mihrimah Sultan Camii raised küfeki stone courtyard terrace */
export const MIHRIMAH_COURTYARD = {
  minX: 15.0,
  maxX: 50.5,
  minZ: -24.0,
  maxZ: 16.5,
  height: 0.64,
} as const;

/** Walkable stone stair ramps entering Mihrimah Sultan Camii courtyard */
export const MIHRIMAH_WEST_STAIRS = {
  minX: 12.2,
  maxX: 15.0,
  minZ: -5.5,
  maxZ: 5.5,
} as const;

export const MIHRIMAH_SOUTH_STAIRS = {
  minX: 20.0,
  maxX: 28.0,
  minZ: 16.5,
  maxZ: 19.2,
} as const;

export function isInsideCafe(x: number, z: number): boolean {
  return (
    x >= CAFE_BOUNDS.minX &&
    x <= CAFE_BOUNDS.maxX &&
    z >= CAFE_BOUNDS.minZ &&
    z <= CAFE_BOUNDS.maxZ
  );
}

export function isOnCafeStairs(_x: number, _z: number): boolean {
  return false;
}

export function stairStepIndexAt(x: number, z: number): number {
  if (
    x >= MIHRIMAH_WEST_STAIRS.minX &&
    x <= MIHRIMAH_WEST_STAIRS.maxX &&
    z >= MIHRIMAH_WEST_STAIRS.minZ &&
    z <= MIHRIMAH_WEST_STAIRS.maxZ
  ) {
    const t = (x - MIHRIMAH_WEST_STAIRS.minX) / (MIHRIMAH_WEST_STAIRS.maxX - MIHRIMAH_WEST_STAIRS.minX);
    return Math.min(4, Math.max(0, Math.floor(t * 4 + 0.5)));
  }
  if (
    x >= MIHRIMAH_SOUTH_STAIRS.minX &&
    x <= MIHRIMAH_SOUTH_STAIRS.maxX &&
    z >= MIHRIMAH_SOUTH_STAIRS.minZ &&
    z <= MIHRIMAH_SOUTH_STAIRS.maxZ
  ) {
    const t =
      (MIHRIMAH_SOUTH_STAIRS.maxZ - z) / (MIHRIMAH_SOUTH_STAIRS.maxZ - MIHRIMAH_SOUTH_STAIRS.minZ);
    return Math.min(4, Math.max(0, Math.floor(t * 4 + 0.5)));
  }
  return -1;
}

export function isInUskudarPlaza(x: number, z: number): boolean {
  return x >= shoreXAt(z) && x <= 18.0 && z >= -34 && z <= 31.5 && !isOnExpandedRoad(x, z);
}

export function isInMihrimahCourtyard(x: number, z: number): boolean {
  return (
    x >= MIHRIMAH_COURTYARD.minX &&
    x <= MIHRIMAH_COURTYARD.maxX &&
    z >= MIHRIMAH_COURTYARD.minZ &&
    z <= MIHRIMAH_COURTYARD.maxZ
  );
}

export function supportHeightAt(x: number, z: number, _currentFeetY?: number): number {
  if (isInsideCafe(x, z)) {
    return SIDEWALK_HEIGHT;
  }
  if (isInMihrimahCourtyard(x, z)) {
    return MIHRIMAH_COURTYARD.height;
  }
  // Walkable stone stairs up to Mihrimah Sultan Camii courtyard (West axis from III. Ahmet Çeşmesi)
  if (
    x >= MIHRIMAH_WEST_STAIRS.minX &&
    x <= MIHRIMAH_WEST_STAIRS.maxX &&
    z >= MIHRIMAH_WEST_STAIRS.minZ &&
    z <= MIHRIMAH_WEST_STAIRS.maxZ
  ) {
    const t = (x - MIHRIMAH_WEST_STAIRS.minX) / (MIHRIMAH_WEST_STAIRS.maxX - MIHRIMAH_WEST_STAIRS.minX);
    return SIDEWALK_HEIGHT + Math.max(0, Math.min(1, t)) * (MIHRIMAH_COURTYARD.height - SIDEWALK_HEIGHT);
  }
  // Walkable stone stairs up to Mihrimah Sultan Camii courtyard (South axis from Hâkimiyet-i Milliye)
  if (
    x >= MIHRIMAH_SOUTH_STAIRS.minX &&
    x <= MIHRIMAH_SOUTH_STAIRS.maxX &&
    z >= MIHRIMAH_SOUTH_STAIRS.minZ &&
    z <= MIHRIMAH_SOUTH_STAIRS.maxZ
  ) {
    const t =
      (MIHRIMAH_SOUTH_STAIRS.maxZ - z) / (MIHRIMAH_SOUTH_STAIRS.maxZ - MIHRIMAH_SOUTH_STAIRS.minZ);
    return SIDEWALK_HEIGHT + Math.max(0, Math.min(1, t)) * (MIHRIMAH_COURTYARD.height - SIDEWALK_HEIGHT);
  }
  if (isOnExpandedRoad(x, z)) {
    return 0;
  }
  return SIDEWALK_HEIGHT;
}

export function surfaceTypeAt(x: number, z: number): SurfaceType {
  if (isInsideCafe(x, z)) {
    return 'wood';
  }
  if (isInMihrimahCourtyard(x, z) || stairStepIndexAt(x, z) >= 0) {
    return 'stone';
  }
  if (isOnExpandedRoad(x, z)) {
    return 'asphalt';
  }
  if (isInParkZone(x, z)) {
    return 'park';
  }
  if (isInUskudarPlaza(x, z)) {
    return 'plaza';
  }
  return 'sidewalk';
}

export function isWalkable(x: number, z: number): boolean {
  if (z < WALK_Z_MIN || z > WALK_Z_MAX || x > WALK_X_MAX) {
    return false;
  }
  // Strictly enforce curved Anatolian Bosphorus seawall so player never walks into the sea
  return x >= shoreXAt(z) + 0.85;
}

/**
 * Procedural asphalt road texture with aggregate speckle and subtle tire wear.
 */
export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#47494b';
  ctx.fillRect(0, 0, size, size);

  let seed = 314;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 16000; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const shade = 52 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade + 2}, 0.42)`;
    ctx.fillRect(px, py, 1 + rand() * 2.2, 1 + rand() * 2.2);
  }

  // Subtle weathered wheel tracks
  ctx.fillStyle = 'rgba(32, 34, 36, 0.14)';
  ctx.fillRect(size * 0.18, 0, size * 0.14, size);
  ctx.fillRect(size * 0.68, 0, size * 0.14, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 24);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Procedural warm limestone/concrete sidewalk slab paving texture.
 */
export function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c0b1';
  ctx.fillRect(0, 0, size, size);

  let seed = 91;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const grid = 4;
  const cell = size / grid;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const tone = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgb(${198 + tone}, ${190 + tone * 0.95}, ${175 + tone * 0.88})`;
      ctx.fillRect(gx * cell + 3, gy * cell + 3, cell - 6, cell - 6);
    }
  }

  // Fine mineral grain
  for (let i = 0; i < 6500; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const v = 160 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgba(${v}, ${v - 5}, ${v - 14}, 0.16)`;
    ctx.fillRect(px, py, 2, 2);
  }

  // Mortar joints
  ctx.strokeStyle = 'rgba(92, 86, 76, 0.36)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= grid; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * cell);
    ctx.lineTo(size, i * cell);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Cobblestone texture for the sunny north pedestrian plaza.
 */
export function createCobbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9b9181';
  ctx.fillRect(0, 0, size, size);

  let seed = 404;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const rows = 12;
  const cols = 8;
  const rh = size / rows;
  const cw = size / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 165 + Math.floor((rand() - 0.5) * 34);
      ctx.fillStyle = `rgb(${shade + 8}, ${shade}, ${shade - 13})`;
      ctx.fillRect(c * cw + off + 2.5, r * rh + 2.5, cw - 5, rh - 5);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Subtle warm plaster stucco texture for sunlit urban facades.
 */
export function createPlasterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, size, size);

  let seed = 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 4200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const v = 212 + Math.floor((rand() - 0.5) * 38);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 5}, 0.25)`;
    ctx.fillRect(px, py, 2 + rand() * 5, 2 + rand() * 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createClockFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#f3eee2';
  ctx.beginPath();
  ctx.arc(c, c, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2d2b28';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 114, 0, Math.PI * 2);
  ctx.stroke();

  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#242220';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(romans[i], c + Math.cos(a) * 86, c + Math.sin(a) * 86);
  }

  // Hands at 10:10
  ctx.strokeStyle = '#1f1e1c';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c - 34, c - 26);
  ctx.stroke();

  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(c, c);
  ctx.lineTo(c + 48, c - 36);
  ctx.stroke();

  ctx.fillStyle = '#b98b3e';
  ctx.beginPath();
  ctx.arc(c, c, 7, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(18, 20, 22, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 20, 22, 0.2)');
  grad.addColorStop(1, 'rgba(18, 20, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Handcrafted procedural shopfront signboard texture with warm typography and border trim.
 */
export function createShopSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = '#f5f0e4';
  ctx.font = '700 44px "Plus Jakarta Sans", Georgia, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h * 0.43, w - 56);

  ctx.fillStyle = accentHex;
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, w / 2, h * 0.77, w - 56);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Warm oak hardwood plank floor texture for the enterable café interior.
 */
export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8d6744';
  ctx.fillRect(0, 0, size, size);

  let seed = 212;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const planks = 8;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const tone = (rand() - 0.5) * 24;
    ctx.fillStyle = `rgb(${142 + tone}, ${103 + tone * 0.8}, ${68 + tone * 0.6})`;
    ctx.fillRect(0, y0 + 2, size, ph - 4);

    for (let g = 0; g < 36; g++) {
      const gy = y0 + 4 + rand() * (ph - 8);
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(68, 44, 24, 0.16)' : 'rgba(216, 178, 134, 0.12)';
      ctx.lineWidth = 1 + rand() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(size, gy + (rand() - 0.5) * 4);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(46, 30, 17, 0.6)';
    ctx.fillRect(0, y0, size, 2.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 5);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Circular Ottoman-burgundy & antique-gold emblem for Tarihi Galata Kahvecisi · 1924
 * featuring a stylized copper cezve, tulip motif, and curved lettering (transparent corners).
 */
export function createStarbucksLogoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer Ottoman burgundy disc
  ctx.fillStyle = '#6b2025';
  ctx.beginPath();
  ctx.arc(c, c, 248, 0, Math.PI * 2);
  ctx.fill();

  // Antique gold outer & inner ornate rings
  ctx.strokeStyle = '#e5bd73';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(c, c, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 152, 0, Math.PI * 2);
  ctx.stroke();

  // Deep walnut-burgundy inner disc for warm contrast
  ctx.fillStyle = '#481519';
  ctx.beginPath();
  ctx.arc(c, c, 148, 0, Math.PI * 2);
  ctx.fill();

  // Subtle Iznik turquoise accent ring inside
  ctx.strokeStyle = '#2d8a9e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 138, 0, Math.PI * 2);
  ctx.stroke();

  // Helper for crisp 8-point Ottoman star rosette
  const drawStar = (cx: number, cy: number, rOuter: number, rInner: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const r = i % 2 === 0 ? rOuter : rInner;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  };

  // Curved text helper along circular arc
  const drawArcText = (text: string, radius: number, startAngle: number, stepAngle: number, flip = false) => {
    ctx.save();
    ctx.fillStyle = '#fbf2de';
    ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const total = (text.length - 1) * stepAngle;
    const base = startAngle - total / 2;
    for (let i = 0; i < text.length; i++) {
      const a = base + i * stepAngle;
      ctx.save();
      ctx.translate(c + Math.cos(a) * radius, c + Math.sin(a) * radius);
      ctx.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2));
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };

  drawArcText('ÜSKÜDAR KAHVECİSİ', 192, -Math.PI / 2, 0.155, false);
  drawArcText('BOĞAZ · SALACAK', 194, Math.PI / 2, -0.16, true);
  drawStar(c - 190, c + 4, 14, 7, '#e5bd73');
  drawStar(c + 190, c + 4, 14, 7, '#e5bd73');

  // Centerpiece: Golden Turkish coffee cup + rising aromatic steam + Ottoman tulip motif
  ctx.fillStyle = '#e8c176';
  // Cup saucer
  ctx.beginPath();
  ctx.ellipse(c, c + 66, 76, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cup body
  ctx.beginPath();
  ctx.moveTo(c - 54, c - 4);
  ctx.lineTo(c + 54, c - 4);
  ctx.quadraticCurveTo(c + 48, c + 56, c, c + 58);
  ctx.quadraticCurveTo(c - 48, c + 56, c - 54, c - 4);
  ctx.closePath();
  ctx.fill();
  // Cup handle
  ctx.strokeStyle = '#e8c176';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(c + 54, c + 24, 20, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Tulip emblem carved inside cup in deep burgundy
  ctx.fillStyle = '#6b2025';
  ctx.beginPath();
  ctx.moveTo(c, c + 44);
  ctx.bezierCurveTo(c - 22, c + 36, c - 20, c + 12, c - 8, c + 6);
  ctx.lineTo(c, c + 18);
  ctx.lineTo(c + 8, c + 6);
  ctx.bezierCurveTo(c + 20, c + 12, c + 22, c + 36, c, c + 44);
  ctx.closePath();
  ctx.fill();

  // Three graceful golden steam wisps rising from the hot Turkish coffee
  ctx.strokeStyle = '#f8e5ba';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const sx of [-28, 0, 28]) {
    ctx.beginPath();
    ctx.moveTo(c + sx, c - 18);
    ctx.bezierCurveTo(c + sx - 12, c - 44, c + sx + 14, c - 64, c + sx - 2, c - 92);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Historic Ottoman-burgundy & antique-gold storefront fascia for Tarihi Üsküdar Kahvecisi & Çay Ocağı.
 */
export function createStarbucksFasciaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c1719';
  ctx.fillRect(0, 0, w, h);

  // Burgundy inner field with antique-gold and Iznik turquoise ornamental bands
  ctx.fillStyle = '#5e1d22';
  ctx.fillRect(0, 12, w, h - 28);

  ctx.fillStyle = '#d9ae62';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillRect(0, h - 14, w, 8);

  ctx.fillStyle = '#258094';
  ctx.fillRect(0, h - 6, w, 6);

  // Ornamental corner flourishes
  ctx.strokeStyle = 'rgba(232, 193, 118, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 44);

  ctx.fillStyle = '#fbf2de';
  ctx.font = '800 60px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ü S K Ü D A R   K A H V E C İ S İ', w / 2, h * 0.44);

  ctx.fillStyle = '#ecd093';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TARİHİ ÇAY OCAĞI  ·  KUMDA TÜRK KAHVESİ  ·  SEMAVER ÇAY', w / 2, h * 0.77);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Warm walnut & antique-gold illuminated menu board for Tarihi Üsküdar Kahvecisi & Çay Ocağı.
 */
export function createCafeMenuTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 440;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm deep walnut background
  ctx.fillStyle = '#241410';
  ctx.fillRect(0, 0, w, h);

  // Top Ottoman burgundy header bar
  ctx.fillStyle = '#6b2025';
  ctx.fillRect(0, 0, w, 58);

  // Gold & Iznik turquoise hairline rule
  ctx.fillStyle = '#d9ae62';
  ctx.fillRect(0, 58, w, 4);

  ctx.fillStyle = '#fbf2de';
  ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ÜSKÜDAR KAHVECİSİ MENÜ', 32, 30);

  ctx.fillStyle = '#edd196';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('KUMDA KAHVE  ·  SEMAVER ÇAY  ·  ŞERBET', w - 32, 30);

  const columns: Array<{ title: string; items: Array<[string, string]> }> = [
    {
      title: 'KAHVE & ÇAY OCAĞI',
      items: [
        ['Kumda Türk Kahvesi', '75 ₺'],
        ['İnce Belli Çay', '35 ₺'],
        ['Semaver Çayı', '50 ₺'],
      ],
    },
    {
      title: 'MEVSİM & ŞERBET',
      items: [
        ['Tarçınlı Salep', '95 ₺'],
        ['Karadut Şerbeti', '85 ₺'],
      ],
    },
  ];

  const colW = (w - 84) / 2;
  columns.forEach((col, ci) => {
    const x0 = 42 + ci * (colW + 24);
    const xRight = x0 + colW - 18;

    if (ci > 0) {
      ctx.fillStyle = 'rgba(229, 189, 115, 0.22)';
      ctx.fillRect(x0 - 16, 84, 2, h - 114);
    }

    ctx.fillStyle = '#e8c176';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(col.title, x0, 108);

    ctx.fillStyle = '#258094';
    ctx.fillRect(x0, 128, colW - 18, 3);

    col.items.forEach(([name, price], i) => {
      const y = 184 + i * 74;
      ctx.fillStyle = '#faf3e4';
      ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(name, x0, y);

      ctx.fillStyle = '#e8c176';
      ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(price, xRight, y);
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Classic Istanbul municipal red-and-white street sign plaque texture.
 */
export function createIstanbulStreetSignTexture(
  streetName: string,
  districtLabel: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Signature Istanbul crimson-red plaque field
  ctx.fillStyle = '#c42126';
  ctx.fillRect(0, 0, w, h);

  // Crisp white rounded inner frame
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Subtle top district bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(districtLabel.toUpperCase(), w / 2, 42);

  // Bold white street name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(streetName.toUpperCase(), w / 2, 100);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Warm radial light pool decal placed beneath streetlamps at night.
 */
export function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    2,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(255, 206, 128, 0.55)');
  grad.addColorStop(0.45, 'rgba(255, 184, 96, 0.22)');
  grad.addColorStop(1, 'rgba(255, 168, 76, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Procedural sunlit botanical park lawn texture with organic grass blade variation.
 */
export function createGrassParkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5a7e46';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 14000; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 74 + Math.floor(rand() * 34);
    const g = 108 + Math.floor(rand() * 42);
    const b = 52 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
    ctx.fillRect(px, py, 2 + rand() * 3, 2 + rand() * 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Procedural Mediterranean coastal sea texture with subtle sunlit wave bands.
 */
export function createWaterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#2a7d8f');
  grad.addColorStop(0.5, '#226b82');
  grad.addColorStop(1, '#1c5a74');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 5509;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 54;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(145, 218, 232, 0.16)' : 'rgba(18, 66, 86, 0.18)';
    ctx.fillRect(x, y, w, 2 + rand() * 2.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(12, 6);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

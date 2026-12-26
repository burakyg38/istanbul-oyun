import * as THREE from 'three';
import {
  CARSI_AVE_X,
  COASTLINE_POINTS,
  COASTAL_ROAD_POINTS,
  HAKIMIYET_ROAD_Z,
  PASALIMANI_LOOP_Z,
  SALACAK_LOOP_Z,
  coastalRoadXAt,
  shoreXAt,
} from './cityLayout';
import {
  SIDEWALK_HEIGHT,
  createGrassParkTexture,
  createIstanbulStreetSignTexture,
  createShopSignTexture,
  createWaterTexture,
} from './terrain';
import type { BoxCollider, CircleCollider, InteractiveSeat } from './worldBuilder';

export interface UskudarBosphorusDeps {
  asphaltMat: THREE.Material;
  sidewalkMat: THREE.Material;
  curbMat: THREE.Material;
  cobbleMat: THREE.Material;
  plasterTex: THREE.CanvasTexture;
  darkWoodMat: THREE.Material;
  warmWoodMat: THREE.Material;
  ironMat: THREE.Material;
  brassMat: THREE.Material;
  marbleMat: THREE.Material;
  lampGlassMat: THREE.Material;
  lightPoolMat: THREE.Material;
  barkMat: THREE.Material;
  leafMat: THREE.Material;
  stripeMat: THREE.Material;
  litWindowMat: THREE.Material;
  maxAnisotropy: number;
  extraTextures: THREE.Texture[];
  onFerryHorn?: () => void;
}

export interface UskudarBosphorusResult {
  group: THREE.Group;
  boxColliders: BoxCollider[];
  circleColliders: CircleCollider[];
  seats: InteractiveSeat[];
  update: (elapsed: number, dt: number, nightFactor: number) => void;
}

/**
 * Create a colorful Anatolian woven Turkish kilim rug texture for Salacak Sahili terraces.
 */
function createKilimTexture(
  primaryHex: string,
  accentHex: string,
  borderHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Outer geometric border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.strokeStyle = '#f5e8cc';
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  // Repeating Anatolian diamond medallions ("göbek")
  for (let i = 0; i < 4; i++) {
    const cy = 84 + i * 112;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, cy - 40);
    ctx.lineTo(w * 0.5 + 52, cy);
    ctx.lineTo(w * 0.5, cy + 40);
    ctx.lineTo(w * 0.5 - 52, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f6ecd7';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, cy - 18);
    ctx.lineTo(w * 0.5 + 22, cy);
    ctx.lineTo(w * 0.5, cy + 18);
    ctx.lineTo(w * 0.5 - 22, cy);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Helper: Build a classic white-and-black Şehir Hatları Vapuru (Istanbul Bosphorus Ferry).
 */
function createSehirHatlariVapuru(ironMat: THREE.Material, brassMat: THREE.Material): {
  group: THREE.Group;
  steamPuffs: THREE.Mesh[];
} {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x1c252e, roughness: 0.55 });
  const redTrimMat = new THREE.MeshStandardMaterial({ color: 0xb82b27, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.46 });
  const funnelMat = new THREE.MeshStandardMaterial({ color: 0xeba925, roughness: 0.36 });
  const cabinWinMat = new THREE.MeshStandardMaterial({
    color: 0x263f4f,
    emissive: 0xffc873,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  // Tapered classic hull oriented along local Z
  const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.75, 22.0), hullMat);
  hull.position.y = 0.65;
  hull.castShadow = true;
  g.add(hull);

  const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 2.75, 4.2, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.42);
  bow.position.set(0, 0.65, 13.0);
  g.add(bow);

  const waterline = new THREE.Mesh(new THREE.BoxGeometry(5.76, 0.36, 22.4), redTrimMat);
  waterline.position.y = 0.05;
  g.add(waterline);

  // Lower & Upper passenger cabins
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.9, 17.5), whiteMat);
  lowerDeck.position.y = 2.4;
  lowerDeck.castShadow = true;
  g.add(lowerDeck);

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.55, 12.6), whiteMat);
  upperDeck.position.set(0, 4.05, -0.5);
  upperDeck.castShadow = true;
  g.add(upperDeck);

  // Glowing passenger windows along both flanks
  for (const sx of [-2.58, 2.58]) {
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 14.8), cabinWinMat);
    winBand.position.set(sx, 2.5, 0);
    g.add(winBand);
  }
  for (const sx of [-2.24, 2.24]) {
    const winBandUp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 10.4), cabinWinMat);
    winBandUp.position.set(sx, 4.12, -0.5);
    g.add(winBandUp);
  }

  // Wheelhouse bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 2.8), whiteMat);
  bridge.position.set(0, 5.25, 4.2);
  g.add(bridge);

  // Signature yellow Şehir Hatları funnel with black top & red band
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 2.8, 14), funnelMat);
  funnel.position.set(0, 6.0, -1.6);
  funnel.castShadow = true;
  g.add(funnel);
  const funnelTop = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.55, 14), ironMat);
  funnelTop.position.set(0, 7.25, -1.6);
  g.add(funnelTop);
  const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 0.34, 14), redTrimMat);
  funnelBand.position.set(0, 6.55, -1.6);
  g.add(funnelBand);

  // Mast + brass lantern
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 8), whiteMat);
  mast.position.set(0, 7.2, 6.8);
  g.add(mast);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), brassMat);
  lantern.position.set(0, 9.5, 6.8);
  g.add(lantern);

  // Animated rising white steam puffs
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xf4f4f2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42 + i * 0.14, 8, 8), steamMat);
    puff.position.set(0, 7.8 + i * 0.9, -1.6 - i * 0.5);
    g.add(puff);
    steamPuffs.push(puff);
  }

  return { group: g, steamPuffs };
}

/**
 * Helper: Build a traditional red-and-gold Istanbul Simitçi cart.
 */
function createSimitCart(
  ironMat: THREE.Material,
  brassMat: THREE.Material,
  maxAnisotropy: number,
  extraTextures: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc2252a, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2f5,
    roughness: 0.14,
    transparent: true,
    opacity: 0.38,
  });
  const simitMat = new THREE.MeshStandardMaterial({ color: 0xc97b32, roughness: 0.78 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.68, 0.86), redMat);
  base.position.y = 0.68;
  base.castShadow = true;
  g.add(base);

  const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.66, 0.82), glassMat);
  glassCase.position.y = 1.35;
  g.add(glassCase);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.98), redMat);
  roof.position.y = 1.74;
  roof.castShadow = true;
  g.add(roof);

  // Stacked sesame simit rings inside glass display
  const simitGeo = new THREE.TorusGeometry(0.082, 0.026, 7, 14);
  simitGeo.rotateX(Math.PI / 2);
  for (let sx = -0.42; sx <= 0.42; sx += 0.28) {
    for (let stack = 0; stack < 5; stack++) {
      const s = new THREE.Mesh(simitGeo, simitMat);
      s.position.set(sx, 1.08 + stack * 0.055, 0);
      g.add(s);
    }
  }

  // Wheels + brass corner rods
  for (const wx of [-0.52, 0.52]) {
    for (const wz of [-0.46, 0.46]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), ironMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.24, wz);
      g.add(w);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), brassMat);
      rod.position.set(wx * 1.24, 1.36, wz * 0.82);
      g.add(rod);
    }
  }

  const signTex = createShopSignTexture('TAZE SİMİT', 'ÇITIR · SUSAMLI', '#8c1a1e', '#f2cf7e', maxAnisotropy);
  extraTextures.push(signTex);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.36),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
  );
  sign.position.set(0, 0.68, 0.44);
  g.add(sign);

  return g;
}

/**
 * Helper: Build a glowing Közde Mısırcı (grilled corn & chestnut) cart for Salacak Sahili.
 */
function createMisirCart(
  ironMat: THREE.Material,
  brassMat: THREE.Material,
  maxAnisotropy: number,
  extraTextures: THREE.Texture[],
): THREE.Group {
  const g = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb82924, roughness: 0.55 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xff4512,
    emissiveIntensity: 1.4,
    roughness: 0.8,
  });
  const cornMat = new THREE.MeshStandardMaterial({ color: 0xf0be32, roughness: 0.65 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.9), creamMat);
  body.position.y = 0.68;
  body.castShadow = true;
  g.add(body);

  // Glowing ember charcoal brazier + golden corn cobs on top
  const grill = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.62), ironMat);
  grill.position.set(-0.18, 1.15, 0);
  g.add(grill);
  const embers = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.52), emberMat);
  embers.position.set(-0.18, 1.22, 0);
  g.add(embers);

  for (let i = 0; i < 5; i++) {
    const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.24, 8), cornMat);
    cob.rotation.z = Math.PI / 2;
    cob.position.set(-0.42 + i * 0.12, 1.29, (i % 2 === 0 ? -0.1 : 0.1));
    g.add(cob);
  }

  // Boiled corn copper pot beside grill
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 14), brassMat);
  pot.position.set(0.45, 1.24, 0);
  g.add(pot);

  // Striped red-and-cream sun umbrella
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.35, 8), ironMat);
  pole.position.set(0, 1.4, 0);
  g.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.45, 10), redMat);
  canopy.position.set(0, 2.55, 0);
  canopy.castShadow = true;
  g.add(canopy);

  const signTex = createShopSignTexture('KÖZDE MISIR', 'SÜT MISIR · KESTANE', '#6e201b', '#f5cf6e', maxAnisotropy);
  extraTextures.push(signTex);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.42),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
  );
  sign.position.set(0, 0.68, 0.46);
  g.add(sign);

  return g;
}

/**
 * Helper: Animated Istanbul fisherman ("oltacı") casting a slender fishing rod into the Bosphorus.
 */
function createFisherman(shirtColor: number, capColor: number, ironMat: THREE.Material): {
  group: THREE.Group;
  rodPivot: THREE.Group;
} {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b692, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2d3845, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.75 });
  const bucketMat = new THREE.MeshStandardMaterial({ color: 0x2c7ea8, roughness: 0.45 });

  // Legs
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.86, 8), pantsMat);
    leg.position.set(lx, 0.43, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // Torso & head
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.24), shirtMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
  head.position.y = 1.62;
  g.add(head);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 10), capMat);
  cap.position.y = 1.72;
  g.add(cap);

  // Tackle bucket beside boots
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 10), bucketMat);
  bucket.position.set(0.42, 0.17, 0.15);
  bucket.castShadow = true;
  g.add(bucket);

  // Pivoting fishing rod extending outward along local +Z
  const rodPivot = new THREE.Group();
  rodPivot.position.set(0.16, 1.15, 0.22);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.022, 4.2, 6), ironMat);
  rod.rotation.x = Math.PI * 0.34;
  rod.position.set(0, 1.0, 1.85);
  rodPivot.add(rod);

  // Subtle taut nylon fishing line dropping into the Bosphorus
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ec, transparent: true, opacity: 0.48 });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 3.6, 4), lineMat);
  line.position.set(0, 0.2, 3.7);
  rodPivot.add(line);

  g.add(rodPivot);
  return { group: g, rodPivot };
}

/**
 * Helper: Build Kız Kulesi (Maiden's Tower) on our Anatolian Salacak side at (-86, 88)!
 */
function buildKizKulesi(
  plasterTex: THREE.CanvasTexture,
  darkWoodMat: THREE.Material,
  brassMat: THREE.Material,
): { group: THREE.Group; nightLights: THREE.PointLight[]; lanternMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.position.set(-86.0, -0.52, 88.0);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x676661, roughness: 0.94 });
  const quayMat = new THREE.MeshStandardMaterial({ color: 0xcbc2b1, roughness: 0.85 });
  const whiteWallMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    map: plasterTex,
    roughness: 0.72,
  });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0x4c5864, roughness: 0.44, metalness: 0.52 });
  const redRoofMat = new THREE.MeshStandardMaterial({ color: 0xa14432, roughness: 0.8 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffbd52,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  // Craggy rocky Bosphorus islet + octagonal stone quay apron
  const islet = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 14.5, 1.9, 12), rockMat);
  islet.position.y = 0.65;
  islet.receiveShadow = true;
  g.add(islet);

  const quayDeck = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 11.2, 1.35, 10), quayMat);
  quayDeck.position.y = 1.65;
  quayDeck.receiveShadow = true;
  quayDeck.castShadow = true;
  g.add(quayDeck);

  // Outer fortified terrace wall + low red-tiled service annex
  const fortBase = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.8, 10.8), whiteWallMat);
  fortBase.position.y = 4.1;
  fortBase.castShadow = true;
  fortBase.receiveShadow = true;
  g.add(fortBase);

  const annexRoof = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.35, 11.3), redRoofMat);
  annexRoof.position.y = 6.12;
  g.add(annexRoof);

  // Iconic square-to-octagonal central white tower rising cleanly
  const mainTower = new THREE.Mesh(new THREE.BoxGeometry(6.2, 9.6, 6.2), whiteWallMat);
  mainTower.position.y = 10.6;
  mainTower.castShadow = true;
  g.add(mainTower);

  // Cantilevered dark-timber Ottoman observation gallery ("köşk balkonu")
  const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.7, 0.55, 8), darkWoodMat);
  galleryDeck.position.y = 15.6;
  g.add(galleryDeck);

  const upperOctagon = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 3.6, 8), whiteWallMat);
  upperOctagon.position.y = 17.55;
  upperOctagon.castShadow = true;
  g.add(upperOctagon);

  // Glowing lighthouse lantern ring + steep lead conical spire + brass finial
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.75, 1.45, 8), lanternMat);
  lantern.position.y = 20.0;
  g.add(lantern);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.45, 5.4, 8), leadMat);
  spire.position.y = 23.3;
  spire.castShadow = true;
  g.add(spire);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.0, 6), brassMat);
  finial.position.y = 26.8;
  g.add(finial);

  // Warm golden floodlight illuminating Kız Kulesi at sunset & night
  const floodLight = new THREE.PointLight(0xffcf82, 0, 58, 1.35);
  floodLight.position.set(11.5, 12.0, 4.0);
  g.add(floodLight);

  return { group: g, nightLights: [floodLight], lanternMat };
}

/**
 * Build the iconic European Side Skyline across the Bosphorus (west of x = -215):
 * 1. 15 Temmuz Şehitler (Boğaz) Köprüsü (North, z = -188)
 * 2. Beşiktaş & Dolmabahçe Sarayı (Northwest, x = -226, z = -124)
 * 3. Karaköy & Galata Kulesi (West, x = -224, z = -26)
 * 4. Tarihi Yarımada: Topkapı Sarayı, Ayasofya, Sultanahmet Camii (6 minarets) (Southwest, z = +76..+164)
 */
function buildEuropeanSkyline(): {
  group: THREE.Group;
  bridgeGlowMat: THREE.MeshStandardMaterial;
  cityGlowMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x76856e, roughness: 0.96 });
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.86 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xd9c7ad, roughness: 0.88 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc98a72, roughness: 0.86 });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0x5c6874, roughness: 0.5, metalness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.42, metalness: 0.62 });
  const bridgeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe6f0ff,
    emissive: 0x4ca8ff,
    emissiveIntensity: 0.25,
    roughness: 0.28,
  });
  const cityGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf7dca4,
    emissive: 0xffbc5c,
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });

  // European Landmass Hills (North of Golden Horn: Beşiktaş/Karaköy, South of Golden Horn: Historic Peninsula)
  const northShore = new THREE.Mesh(new THREE.BoxGeometry(62, 16, 210), hillMat);
  northShore.position.set(-252, 6.5, -88);
  g.add(northShore);

  const peninsulaHill = new THREE.Mesh(new THREE.BoxGeometry(66, 18, 170), hillMat);
  peninsulaHill.position.set(-254, 7.5, 134);
  g.add(peninsulaHill);

  // Stone European waterfront promenade embankments
  const embNorth = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 210), warmStoneMat);
  embNorth.position.set(-220, 0.9, -88);
  g.add(embNorth);
  const embSouth = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 166), warmStoneMat);
  embSouth.position.set(-220, 0.9, 134);
  g.add(embSouth);

  // 1. 15 TEMMUZ ŞEHİTLER (BOĞAZ) KÖPRÜSÜ spanning East-West at z = -188
  // Anchored cleanly between European Ortaköy hill (x = -220) and Anatolian Beylerbeyi hillside (x = +46)
  const bridgeZ = -188;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(272, 2.4, 8.2), steelMat);
  deck.position.set(-87, 24.0, bridgeZ);
  g.add(deck);

  const deckGlow = new THREE.Mesh(new THREE.BoxGeometry(268, 0.75, 8.6), bridgeGlowMat);
  deckGlow.position.set(-87, 23.0, bridgeZ);
  g.add(deckGlow);

  // Anatolian Beylerbeyi north abutment hillside so the east bridge end rests naturally on land
  const beylerbeyiHill = new THREE.Mesh(new THREE.BoxGeometry(84, 24, 34), hillMat);
  beylerbeyiHill.position.set(66, 11.5, bridgeZ - 2);
  g.add(beylerbeyiHill);
  for (const ax of [-220, 44]) {
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(6, 25, 11), warmStoneMat);
    abutment.position.set(ax, 12.0, bridgeZ);
    g.add(abutment);
  }

  // Two monumental H-frame suspension towers (European side x = -196, Anatolian Beylerbeyi side x = +24)
  for (const tx of [-196, 24]) {
    for (const tz of [-4.2, 4.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3.2, 74, 2.6), steelMat);
      leg.position.set(tx, 36.5, bridgeZ + tz);
      g.add(leg);
    }
    for (const cy of [38, 56, 71]) {
      const portal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 10.6), steelMat);
      portal.position.set(tx, cy, bridgeZ);
      g.add(portal);
    }
  }

  // Parabolic suspension cables + vertical suspenders across the Bosphorus
  for (const cz of [-4.1, 4.1]) {
    const spanPts = 18;
    for (let i = 0; i < spanPts; i++) {
      const t0 = i / spanPts;
      const t1 = (i + 1) / spanPts;
      const x0 = -196 + t0 * 220;
      const x1 = -196 + t1 * 220;
      const y0 = 26 + 46 * Math.pow((t0 - 0.5) * 2, 2);
      const y1 = 26 + 46 * Math.pow((t1 - 0.5) * 2, 2);
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, segLen, 6), bridgeGlowMat);
      cable.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, bridgeZ + cz);
      cable.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
      g.add(cable);

      if (i > 0 && i < spanPts) {
        const suspH = y0 - 24.5;
        const susp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, suspH, 4), steelMat);
        susp.position.set(x0, 24.5 + suspH * 0.5, bridgeZ + cz);
        g.add(susp);
      }
    }
  }

  // 2. BEŞİKTAŞ & DOLMABAHÇE SARAYI (x = -224, z = -124)
  const dolmaGroup = new THREE.Group();
  dolmaGroup.position.set(-224, 1.8, -124);
  const mainPalace = new THREE.Mesh(new THREE.BoxGeometry(11, 11.5, 68), limestoneMat);
  mainPalace.position.y = 5.75;
  dolmaGroup.add(mainPalace);
  // Central Ceremonial Hall (Muayede Salonu) rising above wings
  const muayede = new THREE.Mesh(new THREE.BoxGeometry(14, 17.5, 22), limestoneMat);
  muayede.position.y = 8.75;
  dolmaGroup.add(muayede);
  const palaceDome = new THREE.Mesh(new THREE.SphereGeometry(7.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), leadMat);
  palaceDome.position.y = 17.4;
  dolmaGroup.add(palaceDome);
  // Dolmabahçe Clock Tower & Mosque just south of the palace
  const clockTower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 21, 3.4), limestoneMat);
  clockTower.position.set(2.5, 10.5, 42);
  dolmaGroup.add(clockTower);
  g.add(dolmaGroup);

  // 3. KARAKÖY & GALATA KULESİ (x = -232, z = -26)
  const galataGroup = new THREE.Group();
  galataGroup.position.set(-234, 15.0, -26);
  const gShaft = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 34, 16), warmStoneMat);
  gShaft.position.y = 17;
  galataGroup.add(gShaft);
  const gRoof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 14.5, 16), leadMat);
  gRoof.position.y = 41.2;
  galataGroup.add(gRoof);
  const gGlowRing = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 1.6, 16), cityGlowMat);
  gGlowRing.position.y = 32.5;
  galataGroup.add(gGlowRing);
  g.add(galataGroup);

  // 4. TARİHİ YARIMADA (Sarayburnu → Topkapı Sarayı → Ayasofya → Sultanahmet Camii)
  // 4a. Topkapı Sarayı (x = -226, z = 76)
  const topkapi = new THREE.Group();
  topkapi.position.set(-226, 15.0, 76);
  const surWall = new THREE.Mesh(new THREE.BoxGeometry(10, 9, 44), warmStoneMat);
  surWall.position.set(4, 3, 0);
  topkapi.add(surWall);
  const adaletKulesi = new THREE.Mesh(new THREE.BoxGeometry(4.2, 22, 4.2), limestoneMat);
  adaletKulesi.position.set(-2, 11, -4);
  topkapi.add(adaletKulesi);
  const adaletSpire = new THREE.Mesh(new THREE.ConeGeometry(3.0, 11.5, 8), leadMat);
  adaletSpire.position.set(-2, 27.5, -4);
  topkapi.add(adaletSpire);
  g.add(topkapi);

  // 4b. Ayasofya (Hagia Sophia, x = -238, z = 116) — terracotta-ochre basilica + 4 minarets
  const ayasofya = new THREE.Group();
  ayasofya.position.set(-238, 16.0, 116);
  const ayaBody = new THREE.Mesh(new THREE.BoxGeometry(24, 18, 28), terracottaMat);
  ayaBody.position.y = 9;
  ayasofya.add(ayaBody);
  const ayaDome = new THREE.Mesh(new THREE.SphereGeometry(11.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), leadMat);
  ayaDome.position.y = 17.6;
  ayasofya.add(ayaDome);
  for (const [mx, mz] of [[-12, -14], [-12, 14], [12, -14], [12, 14]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 38, 10), limestoneMat);
    m.position.set(mx, 19, mz);
    ayasofya.add(m);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.95, 6.5, 10), leadMat);
    sp.position.set(mx, 41, mz);
    ayasofya.add(sp);
  }
  g.add(ayasofya);

  // 4c. Sultanahmet Camii (Blue Mosque, x = -238, z = 156) — cascading domes + iconic 6 minarets!
  const blueMosque = new THREE.Group();
  blueMosque.position.set(-238, 16.0, 156);
  const bmBody = new THREE.Mesh(new THREE.BoxGeometry(24, 16, 26), limestoneMat);
  bmBody.position.y = 8;
  blueMosque.add(bmBody);
  const bmDome = new THREE.Mesh(new THREE.SphereGeometry(10.8, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), leadMat);
  bmDome.position.y = 15.8;
  blueMosque.add(bmDome);
  for (const [dx, dz] of [[-9, 0], [9, 0], [0, -9], [0, 9]]) {
    const hd = new THREE.Mesh(new THREE.SphereGeometry(5.5, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), leadMat);
    hd.position.set(dx, 13.8, dz);
    blueMosque.add(hd);
  }
  // 6 signature minarets
  for (const [mx, mz] of [[-13, -15], [-13, 0], [-13, 15], [13, -15], [13, 0], [13, 15]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 41, 10), limestoneMat);
    m.position.set(mx, 20.5, mz);
    blueMosque.add(m);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.85, 6.8, 10), leadMat);
    sp.position.set(mx, 44.2, mz);
    blueMosque.add(sp);
  }
  g.add(blueMosque);

  // Twinkling European hillside city lights (InstancedMesh)
  const lightCount = 96;
  const lightGeo = new THREE.BoxGeometry(1.4, 1.2, 2.2);
  const cityLightsInst = new THREE.InstancedMesh(lightGeo, cityGlowMat, lightCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < lightCount; i++) {
    const south = i >= 48;
    const zBase = south ? 58 + (i - 48) * 3.1 : -180 + i * 3.9;
    const xBase = -219 - ((i * 17) % 18);
    const yBase = 4.5 + ((i * 11) % 16);
    dummy.position.set(xBase, yBase, zBase);
    dummy.updateMatrix();
    cityLightsInst.setMatrixAt(i, dummy.matrix);
  }
  cityLightsInst.instanceMatrix.needsUpdate = true;
  g.add(cityLightsInst);

  return { group: g, bridgeGlowMat, cityGlowMat };
}

/**
 * Build the curved Anatolian coastline, Bosphorus water, curved Sahil Yolu roads,
 * Üsküdar Vapur & Motor İskeleleri, animated Şehir Hatları Vapurları,
 * Salacak Sahili stepped terraces + kilims + cushions + semaver tea garden + simitçi + mısırcı + fishermen + cats + seagulls,
 * Kız Kulesi on our side, and full European Side Skyline.
 */
export function buildUskudarBosphorus(deps: UskudarBosphorusDeps): UskudarBosphorusResult {
  const group = new THREE.Group();
  const boxColliders: BoxCollider[] = [];
  const circleColliders: CircleCollider[] = [];
  const seats: InteractiveSeat[] = [];

  // 1. Curved Anatolian Landmass Base Polygon following real COASTLINE_POINTS
  // Shape lives in XY, rotated -PI/2 around X so Shape(x, y) -> World(x, 0, -y)
  const landShape = new THREE.Shape();
  landShape.moveTo(210, 190); // Far East, North (z = -190)
  for (let i = 0; i < COASTLINE_POINTS.length; i++) {
    const [cx, cz] = COASTLINE_POINTS[i];
    landShape.lineTo(cx, -cz);
  }
  landShape.lineTo(210, -190); // Far East, South (z = +190)
  landShape.closePath();

  const landGeo = new THREE.ExtrudeGeometry(landShape, {
    depth: 1.16,
    bevelEnabled: false,
  });
  landGeo.rotateX(-Math.PI / 2);
  // Extrude goes +Y from 0..1.16; shift down so top sits flush at SIDEWALK_HEIGHT (0.16)
  landGeo.translate(0, SIDEWALK_HEIGHT - 1.16, 0);
  const landMesh = new THREE.Mesh(landGeo, deps.sidewalkMat);
  landMesh.receiveShadow = true;
  group.add(landMesh);

  // 2. Curved Bosphorus Stone Seawall Coping & Continuous Taxi Seawall Colliders!
  for (let i = 0; i < COASTLINE_POINTS.length - 1; i++) {
    const [ax, az] = COASTLINE_POINTS[i];
    const [bx, bz] = COASTLINE_POINTS[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const segLen = Math.hypot(dx, dz);
    const midX = (ax + bx) * 0.5;
    const midZ = (az + bz) * 0.5;
    const yaw = Math.atan2(dx, dz);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, segLen + 0.3), deps.curbMat);
    wall.position.set(midX + 0.15, -0.32, midZ);
    wall.rotation.y = yaw;
    wall.receiveShadow = true;
    wall.castShadow = true;
    group.add(wall);
  }

  // Stepped axis-aligned seawall BoxColliders every 6m along Z so Sarı İstanbul Taksisi
  // collides & bounces off the curved waterfront and NEVER enters the Bosphorus!
  for (let z = -126; z <= 138; z += 6) {
    const sx = Math.max(shoreXAt(z), shoreXAt(z + 6));
    boxColliders.push({
      minX: sx - 8.0,
      maxX: sx + 0.55,
      minZ: z,
      maxZ: z + 6.2,
    });
  }

  // 3. Curved Üsküdar–Salacak Coastal Asphalt Avenue & Hâkimiyet-i Milliye Road Network
  const addRoadSegment = (x0: number, z0: number, x1: number, z1: number, width: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, len + 2.4), deps.asphaltMat);
    road.position.set((x0 + x1) * 0.5, SIDEWALK_HEIGHT + 0.01, (z0 + z1) * 0.5);
    road.rotation.y = yaw;
    road.receiveShadow = true;
    group.add(road);

    // Dashed white center lane divider
    const dashes = Math.max(1, Math.floor(len / 5.5));
    for (let d = 0; d < dashes; d++) {
      const t = (d + 0.5) / dashes;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.6), deps.stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = -yaw;
      dash.position.set(x0 + dx * t, SIDEWALK_HEIGHT + 0.06, z0 + dz * t);
      group.add(dash);
    }
  };

  for (let i = 0; i < COASTAL_ROAD_POINTS.length - 1; i++) {
    const [p0x, p0z] = COASTAL_ROAD_POINTS[i];
    const [p1x, p1z] = COASTAL_ROAD_POINTS[i + 1];
    addRoadSegment(p0x, p0z, p1x, p1z, 7.2);
  }
  // Hâkimiyet-i Milliye Caddesi (East-West from Coastal Road to Çarşı Avenue)
  addRoadSegment(coastalRoadXAt(HAKIMIYET_ROAD_Z), HAKIMIYET_ROAD_Z, CARSI_AVE_X, HAKIMIYET_ROAD_Z, 7.6);
  // Üsküdar Çarşısı Avenue (North-South at x = 68)
  addRoadSegment(CARSI_AVE_X, PASALIMANI_LOOP_Z, CARSI_AVE_X, SALACAK_LOOP_Z, 7.4);
  // Paşalimanı North Loop (z = -48)
  addRoadSegment(coastalRoadXAt(PASALIMANI_LOOP_Z), PASALIMANI_LOOP_Z, CARSI_AVE_X, PASALIMANI_LOOP_Z, 7.2);
  // Salacak South Loop (z = 104)
  addRoadSegment(coastalRoadXAt(SALACAK_LOOP_Z), SALACAK_LOOP_Z, CARSI_AVE_X, SALACAK_LOOP_Z, 7.2);

  // Decorative Anatolian cobblestone apron around Üsküdar Meydanı & III. Ahmet Çeşmesi
  const meydanCobble = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), deps.cobbleMat);
  meydanCobble.rotation.x = -Math.PI / 2;
  meydanCobble.position.set(-2.5, SIDEWALK_HEIGHT + 0.015, 3.0);
  meydanCobble.receiveShadow = true;
  group.add(meydanCobble);

  // Paşalimanı & Salacak green lawn patches
  const grassTex = createGrassParkTexture(deps.maxAnisotropy);
  deps.extraTextures.push(grassTex);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 });
  for (const [gx, gz, gw, gd] of [
    [-2.5, -56, 18, 22],
    [-10, 62, 16, 18],
    [32, -38, 18, 18],
  ]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(gx, SIDEWALK_HEIGHT + 0.018, gz);
    lawn.receiveShadow = true;
    group.add(lawn);
  }

  // 4. Expansive Animated Bosphorus Sea Plane (y = -0.52)
  const waterTex = createWaterTexture(deps.maxAnisotropy);
  waterTex.repeat.set(22, 22);
  deps.extraTextures.push(waterTex);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    roughness: 0.22,
    metalness: 0.36,
    envMapIntensity: 1.25,
  });
  const bosphorus = new THREE.Mesh(new THREE.PlaneGeometry(340, 560), waterMat);
  bosphorus.rotation.x = -Math.PI / 2;
  bosphorus.position.set(-140, -0.52, 0);
  group.add(bosphorus);

  // 5. Üsküdar Şehir Hatları Vapur İskelesi (-31.0, -3.5) + Motor İskelesi (-27.0, -24.5)
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-31.0, SIDEWALK_HEIGHT, -3.5);
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.95, 19.0), deps.curbMat);
  pierDeck.position.set(-2.5, -0.45, 0);
  pierDeck.receiveShadow = true;
  pierGroup.add(pierDeck);

  const terminalMat = new THREE.MeshStandardMaterial({
    color: 0xf2e9d6,
    map: deps.plasterTex,
    roughness: 0.78,
  });
  const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x1b6d7c, roughness: 0.56 });
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 14.2), terminalMat);
  terminal.position.set(-1.5, 2.2, 0);
  terminal.castShadow = true;
  terminal.receiveShadow = true;
  pierGroup.add(terminal);

  const terminalRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.42, 15.6), turquoiseMat);
  terminalRoof.position.set(-1.5, 4.55, 0);
  terminalRoof.castShadow = true;
  pierGroup.add(terminalRoof);

  const pierSignTex = createShopSignTexture(
    'ÜSKÜDAR VAPUR İSKELESİ',
    'ŞEHİR HATLARI · EMİNÖNÜ · KARAKÖY · BEŞİKTAŞ',
    '#123c4c',
    '#f2cb77',
    deps.maxAnisotropy,
  );
  deps.extraTextures.push(pierSignTex);
  const pierSignMat = new THREE.MeshStandardMaterial({
    map: pierSignTex,
    emissiveMap: pierSignTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.28,
    roughness: 0.4,
  });
  const pierSignEast = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.1), pierSignMat);
  pierSignEast.rotation.y = Math.PI / 2;
  pierSignEast.position.set(2.15, 3.85, 0);
  pierGroup.add(pierSignEast);

  // Arched illuminated terminal windows
  for (let i = -2; i <= 2; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 1.65), deps.litWindowMat);
    win.position.set(2.14, 1.85, i * 2.55);
    pierGroup.add(win);
  }
  group.add(pierGroup);
  boxColliders.push({ minX: -36.5, maxX: -28.8, minZ: -11.2, maxZ: 4.2 });

  // Motor İskelesi canopy north of Vapur İskelesi (-26.8, -24.5)
  const motorCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 9.6), turquoiseMat);
  motorCanopy.position.set(-26.8, SIDEWALK_HEIGHT + 3.2, -24.5);
  motorCanopy.castShadow = true;
  group.add(motorCanopy);
  for (const mz of [-28.5, -20.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8), deps.ironMat);
    col.position.set(-25.4, SIDEWALK_HEIGHT + 1.6, mz);
    group.add(col);
  }

  // 2 Animated Şehir Hatları Vapurları
  const dockedFerry = createSehirHatlariVapuru(deps.ironMat, deps.brassMat);
  dockedFerry.group.position.set(-43.0, -0.52, -4.5);
  group.add(dockedFerry.group);

  const cruisingFerry = createSehirHatlariVapuru(deps.ironMat, deps.brassMat);
  cruisingFerry.group.position.set(-124.0, -0.52, 0);
  group.add(cruisingFerry.group);

  // 6. SALACAK SAHİLİ: Stepped Sunset Seating Terraces, Turkish Kilims, Interactive Cushions & Semaver Tea Garden!
  const terraceStepMat = new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.85 });
  const kilimTextures = [
    createKilimTexture('#8f2428', '#d99e3e', '#243c54', deps.maxAnisotropy),
    createKilimTexture('#1f4b6e', '#c95232', '#e2b659', deps.maxAnisotropy),
    createKilimTexture('#753028', '#227a82', '#e8c474', deps.maxAnisotropy),
  ];
  kilimTextures.forEach((t) => deps.extraTextures.push(t));
  const kilimMats = kilimTextures.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
  const cushionColors = [0xb82d2d, 0x246d7a, 0xd48e2c, 0x6b2847];
  const cushionMats = cushionColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 }));
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc9763c, roughness: 0.28, metalness: 0.84 });
  const stringBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3cc,
    emissive: 0xffba54,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  // 3 stepped sunset seating ledges along Salacak coast (z = 68..102), facing Kız Kulesi directly West!
  for (let i = 0; i < 6; i++) {
    const zMid = 70.5 + i * 5.6;
    const sx = shoreXAt(zMid);

    // Lower & upper white-stone sunset steps facing the sea
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 4.9), terraceStepMat);
    step1.position.set(sx + 1.4, SIDEWALK_HEIGHT + 0.18, zMid);
    step1.receiveShadow = true;
    group.add(step1);

    const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.7, 4.9), terraceStepMat);
    step2.position.set(sx + 2.75, SIDEWALK_HEIGHT + 0.35, zMid);
    step2.receiveShadow = true;
    group.add(step2);

    // Woven Anatolian Kilim draped over the steps
    const rug = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.04, 3.4), kilimMats[i % kilimMats.length]);
    rug.position.set(sx + 2.75, SIDEWALK_HEIGHT + 0.72, zMid);
    group.add(rug);

    // Pair of plump Turkish floor cushions ("Salacak Sahil Minderi")
    for (const dz of [-0.9, 0.9]) {
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.18, 0.78),
        cushionMats[(i + (dz > 0 ? 1 : 0)) % cushionMats.length],
      );
      cushion.position.set(sx + 2.82, SIDEWALK_HEIGHT + 0.81, zMid + dz);
      cushion.castShadow = true;
      group.add(cushion);

      const bolster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10),
        cushionMats[(i + 2) % cushionMats.length],
      );
      bolster.rotation.x = Math.PI / 2;
      bolster.position.set(sx + 3.22, SIDEWALK_HEIGHT + 0.92, zMid + dz);
      group.add(bolster);
    }

    // Low wooden tea table ("sehpa") + brass samovar + two tulip tea glasses
    const sehpa = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.82), deps.warmWoodMat);
    sehpa.position.set(sx + 1.65, SIDEWALK_HEIGHT + 0.54, zMid);
    sehpa.castShadow = true;
    group.add(sehpa);

    const semaver = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 12), copperMat);
    semaver.position.set(sx + 1.65, SIDEWALK_HEIGHT + 0.92, zMid);
    group.add(semaver);

    // Interactive Seat facing West (+PI/2) directly toward Kız Kulesi & Tarihi Yarımada!
    seats.push({
      id: `salacak-minder-${i}`,
      name: 'Salacak Sahil Minderi (Kız Kulesi Manzarası)',
      x: sx + 2.82,
      y: SIDEWALK_HEIGHT + 0.42,
      z: zMid - 0.9,
      seatHeightOffset: 0.48,
      facingYaw: Math.PI / 2,
      standX: sx + 4.35,
      standZ: zMid - 0.9,
      maxY: 3.0,
    });

    // Warm string-light wooden pergola posts with overhead timber beam & suspended bulb
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8), deps.darkWoodMat);
    post.position.set(sx + 3.65, SIDEWALK_HEIGHT + 1.6, zMid - 2.3);
    group.add(post);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 5.7), deps.darkWoodMat);
    beam.position.set(sx + 3.65, SIDEWALK_HEIGHT + 3.18, zMid + 0.4);
    group.add(beam);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), deps.ironMat);
    cord.position.set(sx + 3.65, SIDEWALK_HEIGHT + 3.04, zMid);
    group.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), stringBulbMat);
    bulb.position.set(sx + 3.65, SIDEWALK_HEIGHT + 2.91, zMid);
    group.add(bulb);
  }
  // Closing end post for last Salacak pergola bay
  const endPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8), deps.darkWoodMat);
  endPost.position.set(shoreXAt(101.8) + 3.65, SIDEWALK_HEIGHT + 1.6, 101.8);
  group.add(endPost);

  // Salacak Çay Bahçesi wooden tea kiosk set cleanly inland behind the promenade walkway
  const teaKioskX = -28.6;
  const teaKioskZ = 84.5;
  const teaKiosk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.75, 4.6), deps.darkWoodMat);
  teaKiosk.position.set(teaKioskX, SIDEWALK_HEIGHT + 1.38, teaKioskZ);
  teaKiosk.castShadow = true;
  group.add(teaKiosk);
  const kioskSignTex = createShopSignTexture(
    'SALACAK ÇAY BAHÇESİ',
    'SEMAVER ÇAY · KIZ KULESİ MANZARASI',
    '#4a1d19',
    '#f2cb77',
    deps.maxAnisotropy,
  );
  deps.extraTextures.push(kioskSignTex);
  const kioskSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.72),
    new THREE.MeshStandardMaterial({ map: kioskSignTex, roughness: 0.4 }),
  );
  kioskSign.rotation.y = -Math.PI / 2;
  kioskSign.position.set(teaKioskX - 1.64, SIDEWALK_HEIGHT + 2.32, teaKioskZ);
  group.add(kioskSign);
  boxColliders.push({ minX: teaKioskX - 1.7, maxX: teaKioskX + 1.7, minZ: teaKioskZ - 2.4, maxZ: teaKioskZ + 2.4 });

  // 7. Simitçi Carts (Üsküdar Meydanı & Salacak) + Közde Mısırcı Cart (Salacak)
  const simitCoords: Array<[number, number, number]> = [
    [-11.8, 12.2, 0.4],
    [-35.0, 64.0, -Math.PI / 2],
  ];
  for (const [sx, sz, rot] of simitCoords) {
    const cart = createSimitCart(deps.ironMat, deps.brassMat, deps.maxAnisotropy, deps.extraTextures);
    cart.position.set(sx, SIDEWALK_HEIGHT, sz);
    cart.rotation.y = rot;
    group.add(cart);
    circleColliders.push({ x: sx, z: sz, radius: 0.92 });
  }

  const misirCart = createMisirCart(deps.ironMat, deps.brassMat, deps.maxAnisotropy, deps.extraTextures);
  misirCart.position.set(-34.6, SIDEWALK_HEIGHT, 92.5);
  misirCart.rotation.y = -Math.PI / 2;
  group.add(misirCart);
  circleColliders.push({ x: -34.6, z: 92.5, radius: 0.95 });

  // 8. 3 Animated Fishermen (Oltacılar) casting into the Bosphorus
  const fishermen: Array<{ rodPivot: THREE.Group; phase: number }> = [];
  const fisherSpecs: Array<[number, number, number, number]> = [
    [shoreXAt(-16.0) + 1.0, -16.0, 0x2d587a, 0xb83028],
    [shoreXAt(54.0) + 1.0, 54.0, 0x3b694a, 0xd49c36],
    [shoreXAt(108.0) + 1.0, 108.0, 0x6b3230, 0x264b6b],
  ];
  fisherSpecs.forEach(([fx, fz, shirt, cap], idx) => {
    const f = createFisherman(shirt, cap, deps.ironMat);
    f.group.position.set(fx, SIDEWALK_HEIGHT, fz);
    f.group.rotation.y = -Math.PI / 2; // Facing West directly into the Bosphorus
    group.add(f.group);
    circleColliders.push({ x: fx, z: fz, radius: 0.45 });
    fishermen.push({ rodPivot: f.rodPivot, phase: idx * 1.9 });
  });

  // 9. 6 Animated Istanbul Sahil Kedileri (Street Cats)
  const catColors = [0xd9893d, 0x272a2e, 0xe8ddc8, 0xb56834, 0x6c6e72, 0xe29b4a];
  const catSpecs: Array<[number, number, number]> = [
    [-5.5, 4.2, 0.8],
    [16.8, 17.5, -1.2],
    [-28.5, 22.0, 1.4],
    [-37.5, 73.5, -1.6],
    [-39.2, 87.5, 2.2],
    [20.2, 1.8, -0.5], // Mihrimah Courtyard cat!
  ];
  const cats: Array<{ group: THREE.Group; tail: THREE.Mesh; head: THREE.Mesh; phase: number }> = [];
  catSpecs.forEach(([cx, cz, yaw], i) => {
    const catG = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: catColors[i % catColors.length], roughness: 0.86 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.42), furMat);
    body.position.y = 0.16;
    body.castShadow = true;
    catG.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), furMat);
    head.position.set(0, 0.28, 0.22);
    catG.add(head);
    for (const ex of [-0.055, 0.055]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.075, 4), furMat);
      ear.position.set(ex, 0.38, 0.23);
      catG.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.34, 6), furMat);
    tail.position.set(0, 0.28, -0.24);
    tail.rotation.x = -0.65;
    catG.add(tail);

    const catY = i === 5 ? 0.64 : SIDEWALK_HEIGHT;
    catG.position.set(cx, catY, cz);
    catG.rotation.y = yaw;
    group.add(catG);
    cats.push({ group: catG, tail, head, phase: i * 1.3 });
  });

  // 10. 14 Gliding Bosphorus Seagulls (Martılar)
  const gullWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.55 });
  const gullTipMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.6 });
  const seagulls: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    y: number;
    speed: number;
    offset: number;
  }> = [];
  for (let i = 0; i < 14; i++) {
    const sg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.54, 6), gullWhiteMat);
    body.rotation.x = Math.PI / 2;
    sg.add(body);
    const wingGeo = new THREE.BoxGeometry(0.68, 0.03, 0.18);
    const lw = new THREE.Mesh(wingGeo, i % 2 === 0 ? gullWhiteMat : gullTipMat);
    lw.position.set(-0.34, 0.03, 0);
    const rw = new THREE.Mesh(wingGeo, i % 2 === 0 ? gullWhiteMat : gullTipMat);
    rw.position.set(0.34, 0.03, 0);
    sg.add(lw, rw);
    group.add(sg);
    seagulls.push({
      group: sg,
      leftWing: lw,
      rightWing: rw,
      cx: i < 7 ? -42 : -76,
      cz: i < 7 ? -4 + (i - 3) * 14 : 78 + (i - 10) * 12,
      rx: 14 + (i % 4) * 5,
      rz: 18 + (i % 3) * 6,
      y: 12.5 + (i % 5) * 3.2,
      speed: 0.26 + (i % 3) * 0.06,
      offset: (i / 14) * Math.PI * 2,
    });
  }

  // 11. Kız Kulesi on our Salacak side (-86, 88)
  const kizKulesi = buildKizKulesi(deps.plasterTex, deps.darkWoodMat, deps.brassMat);
  group.add(kizKulesi.group);

  // 12. Full Avrupa Yakası Karşı Kıyı Silüeti
  const europe = buildEuropeanSkyline();
  group.add(europe.group);

  // 13. Instanced Plane & Mediterranean Cypress Trees
  const treeCoords: Array<[number, number, number, boolean]> = [
    // Paşalimanı park & shore
    [-6, -54, 1.15, false], [4, -58, 1.25, true], [12, -52, 1.1, false], [-2, -38, 1.1, true],
    // Mihrimah courtyard perimeter greenery
    [18, -20, 1.15, true], [47, -20, 1.2, true], [47, 13, 1.15, true], [12, -16, 1.05, false],
    // Üsküdar Meydanı & Hâkimiyet-i Milliye shade plane trees
    [4, 21, 1.1, false], [12, 28, 1.0, false], [-8, 28, 1.05, false], [56, 28, 1.15, false],
    // Salacak coastal park & hillside cypresses
    [-12, 56, 1.15, false], [-8, 66, 1.25, true], [-14, 78, 1.1, false], [-10, 92, 1.2, true],
    [14, 62, 1.2, true], [14, 92, 1.15, true], [34, 92, 1.2, false], [56, 92, 1.15, false],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 3.6, 7);
  const planeCrownGeo = new THREE.DodecahedronGeometry(1.85, 1);
  const cypressCrownGeo = new THREE.ConeGeometry(0.95, 6.2, 8);
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x355934, roughness: 0.88 });

  const trunksInst = new THREE.InstancedMesh(trunkGeo, deps.barkMat, treeCoords.length);
  const planeCount = treeCoords.filter((t) => !t[3]).length;
  const cypressCount = treeCoords.length - planeCount;
  const planesInst = new THREE.InstancedMesh(planeCrownGeo, deps.leafMat, planeCount);
  const cypressInst = new THREE.InstancedMesh(cypressCrownGeo, cypressMat, cypressCount);
  trunksInst.castShadow = true;
  planesInst.castShadow = true;
  cypressInst.castShadow = true;

  const dummy = new THREE.Object3D();
  let pi = 0;
  let ci = 0;
  treeCoords.forEach(([tx, tz, sc, isCypress], i) => {
    const baseY = tx > 15 && tx < 50 && tz > -24 && tz < 16 ? 0.64 : SIDEWALK_HEIGHT;
    dummy.position.set(tx, baseY + 1.8 * sc, tz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    if (isCypress) {
      dummy.position.set(tx, baseY + 4.8 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      cypressInst.setMatrixAt(ci++, dummy.matrix);
    } else {
      dummy.position.set(tx, baseY + 4.4 * sc, tz);
      dummy.scale.set(sc * 1.1, sc * 0.85, sc * 1.1);
      dummy.updateMatrix();
      planesInst.setMatrixAt(pi++, dummy.matrix);
    }
    circleColliders.push({ x: tx, z: tz, radius: 0.42 * sc });
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  planesInst.instanceMatrix.needsUpdate = true;
  cypressInst.instanceMatrix.needsUpdate = true;
  group.add(trunksInst, planesInst, cypressInst);

  // 14. Instanced Ottoman Waterfront Streetlamps + Night Ground Light Pools
  const lampCoords: Array<[number, number]> = [
    [shoreXAt(-46) + 2.2, -46], [shoreXAt(-28) + 2.2, -28], [shoreXAt(12) + 2.2, 12],
    [shoreXAt(48) + 2.2, 48], [shoreXAt(64) + 2.2, 64], [shoreXAt(84) + 2.2, 84],
    [shoreXAt(104) + 2.2, 104],
    [-4, 14], [10, 12], [12, -10], [8, 31], [28, 31], [48, 31],
    [62, 10], [62, 54], [62, 88],
  ];
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.095, 4.4, 8);
  const headGeo = new THREE.CylinderGeometry(0.19, 0.14, 0.44, 6);
  const poolGeo = new THREE.PlaneGeometry(6.2, 6.2);
  poolGeo.rotateX(-Math.PI / 2);

  const lampPoles = new THREE.InstancedMesh(poleGeo, deps.ironMat, lampCoords.length);
  const lampHeads = new THREE.InstancedMesh(headGeo, deps.lampGlassMat, lampCoords.length);
  const lampPools = new THREE.InstancedMesh(poolGeo, deps.lightPoolMat, lampCoords.length);
  lampPoles.castShadow = true;

  lampCoords.forEach(([lx, lz], i) => {
    dummy.position.set(lx, SIDEWALK_HEIGHT + 2.2, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, SIDEWALK_HEIGHT + 4.55, lz);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, SIDEWALK_HEIGHT + 0.03, lz);
    dummy.updateMatrix();
    lampPools.setMatrixAt(i, dummy.matrix);
    circleColliders.push({ x: lx, z: lz, radius: 0.24 });
  });
  lampPoles.instanceMatrix.needsUpdate = true;
  lampHeads.instanceMatrix.needsUpdate = true;
  lampPools.instanceMatrix.needsUpdate = true;
  group.add(lampPoles, lampHeads, lampPools);

  // 15. Red-and-White Authentic Üsküdar Municipal Street Signposts
  const streetSigns: Array<{ x: number; z: number; rotY: number; street: string; district: string }> = [
    { x: -13.5, z: 6.5, rotY: Math.PI * 0.45, street: 'ÜSKÜDAR MEYDANI', district: 'ÜSKÜDAR · İSTANBUL' },
    { x: -10.5, z: -30.0, rotY: Math.PI * 0.5, street: 'PAŞALİMANI CAD.', district: 'ÜSKÜDAR · BOĞAZ' },
    { x: 14.5, z: 31.2, rotY: Math.PI, street: 'HÂKİMİYET-İ MİLLİYE', district: 'ÜSKÜDAR ÇARŞISI' },
    { x: -29.5, z: 66.5, rotY: Math.PI * 0.5, street: 'SALACAK SAHİL YOLU', district: 'KIZ KULESİ SAHİLİ' },
  ];
  for (const ss of streetSigns) {
    const sg = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.1, 8), deps.ironMat);
    post.position.y = 1.55;
    sg.add(post);
    const tex = createIstanbulStreetSignTexture(ss.street, ss.district, deps.maxAnisotropy);
    deps.extraTextures.push(tex);
    const plaqueMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36 });
    const plaqueF = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.44), plaqueMat);
    plaqueF.position.set(0, 2.86, 0.05);
    sg.add(plaqueF);
    const plaqueB = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.44), plaqueMat);
    plaqueB.rotation.y = Math.PI;
    plaqueB.position.set(0, 2.86, -0.05);
    sg.add(plaqueB);
    sg.position.set(ss.x, SIDEWALK_HEIGHT, ss.z);
    sg.rotation.y = ss.rotY;
    group.add(sg);
    circleColliders.push({ x: ss.x, z: ss.z, radius: 0.2 });
  }

  let hornCooldown = 8;

  const update = (elapsed: number, dt: number, nightFactor: number) => {
    // 1. Bosphorus current UV shimmer
    waterTex.offset.y = (elapsed * 0.022) % 1;
    waterTex.offset.x = Math.sin(elapsed * 0.3) * 0.018;

    // 2. Docked Üsküdar Vapur gentle sea heave + rising funnel steam
    dockedFerry.group.position.y = -0.52 + Math.sin(elapsed * 1.45) * 0.11;
    dockedFerry.group.rotation.z = Math.sin(elapsed * 1.1) * 0.018;
    dockedFerry.steamPuffs.forEach((p, i) => {
      const cycle = (elapsed * 0.45 + i * 0.25) % 1;
      p.position.y = 7.7 + cycle * 2.8;
      p.position.x = Math.sin(elapsed + i) * 0.22;
      const sc = 0.42 + cycle * 0.72;
      p.scale.set(sc, sc, sc);
    });

    // 3. Cruising Bosphorus Vapur gliding smoothly between Beşiktaş & Kadıköy
    const cruiseZ = Math.sin(elapsed * 0.055) * 130;
    const cruiseDir = Math.cos(elapsed * 0.055) >= 0 ? 0 : Math.PI;
    cruisingFerry.group.position.set(-122 + Math.sin(elapsed * 0.09) * 8, -0.52 + Math.sin(elapsed * 1.7) * 0.1, cruiseZ);
    cruisingFerry.group.rotation.y = cruiseDir;
    cruisingFerry.steamPuffs.forEach((p, i) => {
      const cycle = (elapsed * 0.52 + i * 0.25) % 1;
      p.position.y = 7.7 + cycle * 2.8;
      const sc = 0.42 + cycle * 0.72;
      p.scale.set(sc, sc, sc);
    });

    hornCooldown -= dt;
    if (hornCooldown <= 0 && Math.abs(cruiseZ) < 12 && deps.onFerryHorn) {
      deps.onFerryHorn();
      hornCooldown = 26;
    }

    // 4. Fishermen rod bobbing
    for (let i = 0; i < fishermen.length; i++) {
      const f = fishermen[i];
      f.rodPivot.rotation.x = Math.sin(elapsed * 1.9 + f.phase) * 0.065;
    }

    // 5. Sahil Kedileri swishing tails & curious head nods
    for (let i = 0; i < cats.length; i++) {
      const c = cats[i];
      c.tail.rotation.z = Math.sin(elapsed * 3.2 + c.phase) * 0.36;
      c.head.rotation.y = Math.sin(elapsed * 0.9 + c.phase) * 0.38;
    }

    // 6. Gliding Bosphorus Seagulls
    const showGulls = nightFactor < 0.72;
    for (let i = 0; i < seagulls.length; i++) {
      const s = seagulls[i];
      s.group.visible = showGulls;
      if (!showGulls) continue;
      const a = elapsed * s.speed + s.offset;
      s.group.position.set(
        s.cx + Math.cos(a) * s.rx,
        s.y + Math.sin(elapsed * 0.9 + s.offset) * 1.1,
        s.cz + Math.sin(a) * s.rz,
      );
      s.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 6.5 + s.offset * 3) * 0.42;
      s.leftWing.rotation.z = flap;
      s.rightWing.rotation.z = -flap;
    }

    // 7. Kız Kulesi, Salacak Fairy Lights & 15 Temmuz Bridge Night Illumination
    stringBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0.45, 2.6, nightFactor);
    kizKulesi.lanternMat.emissiveIntensity = THREE.MathUtils.lerp(0.6, 2.8, nightFactor);
    for (const l of kizKulesi.nightLights) {
      l.intensity = THREE.MathUtils.lerp(4.0, 42.0, nightFactor);
    }
    europe.cityGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.8, nightFactor);
    europe.bridgeGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.15, 2.1, nightFactor);
    // Iconic slow-shifting Bosphorus Bridge LED hue at night (cobalt → turquoise → crimson → violet)
    if (nightFactor > 0.25) {
      europe.bridgeGlowMat.emissive.setHSL((elapsed * 0.035) % 1, 0.85, 0.55);
    } else {
      europe.bridgeGlowMat.emissive.setHex(0x8bbbe8);
    }
  };

  return { group, boxColliders, circleColliders, seats, update };
}

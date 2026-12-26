import * as THREE from 'three';
import { type NpcAnimationHandle, createCafeNpc } from './npcBuilder';
import { CASHIER_WORLD_POS } from './starbucksMenu';
import {
  CAFE_BOUNDS,
  MIHRIMAH_COURTYARD,
  MIHRIMAH_SOUTH_STAIRS,
  MIHRIMAH_WEST_STAIRS,
  SIDEWALK_HEIGHT,
  createShopSignTexture,
} from './terrain';
import type {
  BoxCollider,
  CircleCollider,
  InteractiveDoor,
  InteractiveSeat,
} from './worldBuilder';

export interface UskudarArchitectureDeps {
  plasterTex: THREE.CanvasTexture;
  sidewalkTex: THREE.CanvasTexture;
  woodFloorTex: THREE.CanvasTexture;
  cafeMenuTex: THREE.CanvasTexture;
  sbLogoTex: THREE.CanvasTexture;
  sbFasciaTex: THREE.CanvasTexture;
  dayWindowMat: THREE.Material;
  litWindowMat: THREE.Material;
  darkWoodMat: THREE.Material;
  warmWoodMat: THREE.Material;
  ironMat: THREE.Material;
  brassMat: THREE.Material;
  marbleMat: THREE.Material;
  lampGlassMat: THREE.Material;
  leafMat: THREE.Material;
  maxAnisotropy: number;
  extraTextures: THREE.Texture[];
}

export interface UskudarArchitectureResult {
  group: THREE.Group;
  boxColliders: BoxCollider[];
  circleColliders: CircleCollider[];
  doors: InteractiveDoor[];
  seats: InteractiveSeat[];
  cashierMeshes: THREE.Object3D[];
  update: (elapsed: number, dt: number, nightFactor: number) => void;
}

/**
 * Helper: crisp painted canvas signboard texture for Metro/Marmaray totems and mosque plaques.
 */
function createSignPanelTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  badgeText: string | null,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 10, w, 10);

  let textCenterX = w * 0.5;
  if (badgeText) {
    ctx.fillStyle = '#d62828';
    ctx.beginPath();
    ctx.arc(82, h * 0.5, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 82, h * 0.52);
    textCenterX = w * 0.6;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, textCenterX, h * 0.42);

  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, textCenterX, h * 0.74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Helper: slender Ottoman mosque minaret with square plinth, chamfered transition,
 * fluted limestone shaft, single carved şerefe balcony, steep lead spire, and brass alem.
 */
function createOttomanMinaret(
  stoneMat: THREE.Material,
  leadMat: THREE.Material,
  brassMat: THREE.Material,
  heightScale = 1.0,
): THREE.Group {
  const g = new THREE.Group();
  const s = heightScale;

  // Square plinth base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3 * s, 4.6 * s, 2.3 * s), stoneMat);
  base.position.y = 2.3 * s;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Chamfered transition ("pabuç")
  const pabuc = new THREE.Mesh(new THREE.CylinderGeometry(0.95 * s, 1.42 * s, 2.2 * s, 8), stoneMat);
  pabuc.position.y = 5.7 * s;
  pabuc.castShadow = true;
  g.add(pabuc);

  // Slender fluted shaft ("gövde")
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72 * s, 0.9 * s, 13.5 * s, 14), stoneMat);
  shaft.position.y = 13.55 * s;
  shaft.castShadow = true;
  g.add(shaft);

  // Carved muqarnas corbel + şerefe balcony
  const corbel = new THREE.Mesh(new THREE.CylinderGeometry(1.18 * s, 0.74 * s, 0.85 * s, 14), stoneMat);
  corbel.position.y = 20.6 * s;
  g.add(corbel);

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.24 * s, 1.2 * s, 0.82 * s, 16), stoneMat);
  balcony.position.y = 21.4 * s;
  balcony.castShadow = true;
  g.add(balcony);

  // Upper drum ("petek")
  const petek = new THREE.Mesh(new THREE.CylinderGeometry(0.58 * s, 0.64 * s, 3.6 * s, 12), stoneMat);
  petek.position.y = 23.6 * s;
  petek.castShadow = true;
  g.add(petek);

  // Steep conical lead spire ("külah")
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.64 * s, 4.4 * s, 14), leadMat);
  spire.position.y = 27.6 * s;
  spire.castShadow = true;
  g.add(spire);

  // Brass alem finial
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 1.3 * s, 6), brassMat);
  rod.position.y = 30.35 * s;
  g.add(rod);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 8, 8), brassMat);
  orb.position.y = 30.2 * s;
  g.add(orb);
  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.22 * s, 0.045 * s, 6, 12, Math.PI * 1.45),
    brassMat,
  );
  crescent.position.y = 30.92 * s;
  crescent.rotation.z = Math.PI * 0.78;
  g.add(crescent);

  return g;
}

/**
 * Helper: Dome + gilded brass alem finial.
 */
function addOttomanDome(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  leadMat: THREE.Material,
  brassMat: THREE.Material,
  addDrum = true,
  stoneMat?: THREE.Material,
) {
  if (addDrum && stoneMat) {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.02, radius * 1.06, radius * 0.34, 24),
      stoneMat,
    );
    drum.position.set(x, y + radius * 0.14, z);
    drum.castShadow = true;
    drum.receiveShadow = true;
    parent.add(drum);
  }
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    leadMat,
  );
  dome.position.set(x, y + (addDrum ? radius * 0.28 : 0), z);
  dome.castShadow = true;
  dome.receiveShadow = true;
  parent.add(dome);

  const topY = y + (addDrum ? radius * 0.28 : 0) + radius;
  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.06, Math.max(0.75, radius * 0.26), 6),
    brassMat,
  );
  finial.position.set(x, topY + Math.max(0.35, radius * 0.12), z);
  parent.add(finial);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.11, radius * 0.038), 8, 8), brassMat);
  orb.position.set(x, topY + Math.max(0.24, radius * 0.08), z);
  parent.add(orb);
}

/**
 * Build Mihrimah Sultan Camii (İskele Camii, Mimar Sinan 1548) with:
 * - Raised walkable limestone courtyard (y = 0.64) + west & south stone stairs
 * - Octagonal marble şadırvan with animated central water jet
 * - Double portico (çift son cemaat yeri) with marble columns, 5 lead domes & overhanging eaves
 * - Main prayer hall with central dome, 3 half-domes (N, S, E), clerestory windows, and 2 minarets
 */
function buildMihrimahSultanCamii(
  deps: UskudarArchitectureDeps,
  kufekiMat: THREE.Material,
  darkStoneMat: THREE.Material,
  leadMat: THREE.Material,
  courtyardPaverMat: THREE.Material,
  waterGlowMat: THREE.MeshStandardMaterial,
  boxColliders: BoxCollider[],
  circleColliders: CircleCollider[],
  seats: InteractiveSeat[],
  warmNightLights: THREE.PointLight[],
): { group: THREE.Group; sadyWater: THREE.Mesh } {
  const g = new THREE.Group();
  const cy = MIHRIMAH_COURTYARD.height; // 0.64

  // 1. Raised Courtyard Platform
  const platW = MIHRIMAH_COURTYARD.maxX - MIHRIMAH_COURTYARD.minX; // 35.5
  const platD = MIHRIMAH_COURTYARD.maxZ - MIHRIMAH_COURTYARD.minZ; // 40.5
  const platCX = (MIHRIMAH_COURTYARD.minX + MIHRIMAH_COURTYARD.maxX) * 0.5; // 32.75
  const platCZ = (MIHRIMAH_COURTYARD.minZ + MIHRIMAH_COURTYARD.maxZ) * 0.5; // -3.75

  const platform = new THREE.Mesh(new THREE.BoxGeometry(platW, cy, platD), courtyardPaverMat);
  platform.position.set(platCX, cy * 0.5, platCZ);
  platform.receiveShadow = true;
  platform.castShadow = true;
  g.add(platform);

  // Decorative limestone retaining plinth along west & south faces
  const plinthWest = new THREE.Mesh(new THREE.BoxGeometry(0.42, cy + 0.06, platD + 0.2), kufekiMat);
  plinthWest.position.set(MIHRIMAH_COURTYARD.minX - 0.1, (cy + 0.06) * 0.5, platCZ);
  plinthWest.receiveShadow = true;
  g.add(plinthWest);

  // 2. Western Stone Staircase (rising from plaza y = 0.16 to courtyard y = 0.64)
  const westSteps = 5;
  const westSpanX = MIHRIMAH_WEST_STAIRS.maxX - MIHRIMAH_WEST_STAIRS.minX;
  const westSpanZ = MIHRIMAH_WEST_STAIRS.maxZ - MIHRIMAH_WEST_STAIRS.minZ;
  const westCZ = (MIHRIMAH_WEST_STAIRS.minZ + MIHRIMAH_WEST_STAIRS.maxZ) * 0.5;
  for (let i = 0; i < westSteps; i++) {
    const t = (i + 1) / westSteps;
    const h = SIDEWALK_HEIGHT + (cy - SIDEWALK_HEIGHT) * t;
    const stepW = westSpanX / westSteps;
    const sx = MIHRIMAH_WEST_STAIRS.minX + (i + 0.5) * stepW;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepW + 0.06, h, westSpanZ), kufekiMat);
    step.position.set(sx, h * 0.5, westCZ);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }
  // Low stone cheek walls flanking the western stairs
  for (const sz of [MIHRIMAH_WEST_STAIRS.minZ - 0.32, MIHRIMAH_WEST_STAIRS.maxZ + 0.32]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(westSpanX + 0.4, 0.92, 0.55), kufekiMat);
    cheek.position.set(MIHRIMAH_WEST_STAIRS.minX + westSpanX * 0.5, 0.46, sz);
    cheek.castShadow = true;
    cheek.receiveShadow = true;
    g.add(cheek);
  }

  // 3. Southern Stone Staircase (from Üsküdar Kahvecisi side up into courtyard)
  const southSteps = 5;
  const southSpanZ = MIHRIMAH_SOUTH_STAIRS.maxZ - MIHRIMAH_SOUTH_STAIRS.minZ;
  const southSpanX = MIHRIMAH_SOUTH_STAIRS.maxX - MIHRIMAH_SOUTH_STAIRS.minX;
  const southCX = (MIHRIMAH_SOUTH_STAIRS.minX + MIHRIMAH_SOUTH_STAIRS.maxX) * 0.5;
  for (let i = 0; i < southSteps; i++) {
    const t = (i + 1) / southSteps;
    const h = SIDEWALK_HEIGHT + (cy - SIDEWALK_HEIGHT) * t;
    const stepD = southSpanZ / southSteps;
    const sz = MIHRIMAH_SOUTH_STAIRS.maxZ - (i + 0.5) * stepD;
    const step = new THREE.Mesh(new THREE.BoxGeometry(southSpanX, h, stepD + 0.06), kufekiMat);
    step.position.set(southCX, h * 0.5, sz);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }

  // 4. Low Carved Courtyard Perimeter Walls (leaving West & South stair gates completely open!)
  const addWallSegment = (minX: number, maxX: number, minZ: number, maxZ: number, wallH = 1.2) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), kufekiMat);
    mesh.position.set((minX + maxX) * 0.5, cy + wallH * 0.5, (minZ + maxZ) * 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14), darkStoneMat);
    cap.position.set((minX + maxX) * 0.5, cy + wallH + 0.07, (minZ + maxZ) * 0.5);
    g.add(cap);

    boxColliders.push({ minX, maxX, minZ, maxZ });
  };

  // West courtyard wall (split around western stair gate z = -7..3)
  addWallSegment(15.0, 15.65, -24.0, -7.2);
  addWallSegment(15.0, 15.65, 3.2, 16.5);
  // North courtyard wall
  addWallSegment(15.0, 50.5, -24.0, -23.35);
  // East courtyard wall
  addWallSegment(49.85, 50.5, -24.0, 16.5);
  // South courtyard wall (split around southern stair gate x = 22..30)
  addWallSegment(15.0, 21.8, 15.85, 16.5);
  addWallSegment(30.2, 50.5, 15.85, 16.5);

  // Ornamental Ottoman Gate Arch framing the main West entrance to Mihrimah Courtyard
  for (const pz of [-7.1, 3.1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.2, 0.95), kufekiMat);
    pillar.position.set(15.35, cy + 1.6, pz);
    pillar.castShadow = true;
    g.add(pillar);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), deps.marbleMat);
    finial.position.set(15.35, cy + 3.45, pz);
    g.add(finial);
  }

  // 5. Octagonal Marble Şadırvan (Walkable courtyard fountain at x = 22.5, z = -2.0)
  const sadX = 22.5;
  const sadZ = -2.0;
  const sadGroup = new THREE.Group();
  sadGroup.position.set(sadX, cy, sadZ);

  // Raised octagonal marble plinth + water basin
  const sadBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.34, 8), deps.marbleMat);
  sadBase.position.y = 0.17;
  sadBase.receiveShadow = true;
  sadBase.castShadow = true;
  sadGroup.add(sadBase);

  const basinRim = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.65, 0.88, 8), deps.marbleMat);
  basinRim.position.y = 0.72;
  basinRim.castShadow = true;
  sadGroup.add(basinRim);

  const sadyWater = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.48, 0.08, 16), waterGlowMat);
  sadyWater.position.y = 1.12;
  sadGroup.add(sadyWater);

  // Central carved marble fountain pedestal + brass taps
  const spoutCol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.35, 10), deps.marbleMat);
  spoutCol.position.y = 1.68;
  sadGroup.add(spoutCol);
  const spoutBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.28, 0.24, 12), deps.marbleMat);
  spoutBowl.position.y = 2.05;
  sadGroup.add(spoutBowl);
  const spoutJet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.65, 8), waterGlowMat);
  spoutJet.position.y = 2.45;
  sadGroup.add(spoutJet);

  // 8 slender marble columns supporting wide octagonal lead eaves ("saçak")
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.05, 10), deps.marbleMat);
    col.position.set(Math.cos(a) * 2.18, 1.85, Math.sin(a) * 2.18);
    col.castShadow = true;
    sadGroup.add(col);

    // Ablution stool (stone tabure) outside each facet
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.38, 8), darkStoneMat);
    stool.position.set(Math.cos(a) * 2.75, 0.19, Math.sin(a) * 2.75);
    sadGroup.add(stool);
  }

  // Wide overhanging wooden soffit + conical lead roof + brass alem
  const sadEaves = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.65, 0.18, 8), deps.darkWoodMat);
  sadEaves.position.y = 3.45;
  sadEaves.castShadow = true;
  sadGroup.add(sadEaves);

  const sadRoof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 1.75, 8), leadMat);
  sadRoof.position.y = 4.42;
  sadRoof.castShadow = true;
  sadGroup.add(sadRoof);

  const sadAlem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.72, 6), deps.brassMat);
  sadAlem.position.y = 5.6;
  sadGroup.add(sadAlem);

  g.add(sadGroup);
  circleColliders.push({ x: sadX, z: sadZ, radius: 2.95 });

  // Courtyard stone benches facing the şadırvan & Mihrimah facade
  const courtBenches: Array<{ x: number; z: number; yaw: number }> = [
    { x: 18.2, z: -13.5, yaw: Math.PI / 2 },
    { x: 18.2, z: 9.8, yaw: Math.PI / 2 },
  ];
  courtBenches.forEach((cb, i) => {
    const bench = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.56), deps.marbleMat);
    top.position.y = 0.48;
    top.castShadow = true;
    bench.add(top);
    for (const lx of [-0.62, 0.62]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.48), kufekiMat);
      leg.position.set(lx, 0.23, 0);
      bench.add(leg);
    }
    bench.position.set(cb.x, cy, cb.z);
    bench.rotation.y = cb.yaw;
    g.add(bench);
    circleColliders.push({ x: cb.x, z: cb.z, radius: 0.75 });
    seats.push({
      id: `mihrimah-bench-${i}`,
      name: 'Mihrimah Avlu Taş Bankı',
      x: cb.x,
      y: cy,
      z: cb.z,
      facingYaw: cb.yaw,
      standX: cb.x + Math.sin(cb.yaw) * 1.2,
      standZ: cb.z + Math.cos(cb.yaw) * 1.2,
      maxY: 3.0,
    });
  });

  // 6. Mihrimah Sultan Camii Main Monumental Building (centered at x = 40.2, z = -3.0, facing West)
  const mGroup = new THREE.Group();
  mGroup.position.set(40.2, cy, -3.0);

  // 6a. Double Portico ("Çift Son Cemaat Yeri") on the West Facade (local x = -11.6 .. -7.2)
  const porticoSteps = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.42, 18.2), deps.marbleMat);
  porticoSteps.position.set(-9.4, 0.21, 0);
  porticoSteps.receiveShadow = true;
  mGroup.add(porticoSteps);

  // Inner colonnade (6 marble columns supporting 5 pointed arches & 5 lead domes)
  for (let i = 0; i < 6; i++) {
    const cz = -8.0 + i * 3.2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.6, 12), deps.marbleMat);
    col.position.set(-8.6, 2.7, cz);
    col.castShadow = true;
    mGroup.add(col);

    // Outer eaves columns ("dış son cemaat sütunları")
    const outCol = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 3.65, 10), deps.marbleMat);
    outCol.position.set(-11.2, 2.2, cz);
    outCol.castShadow = true;
    mGroup.add(outCol);
  }
  // 5 portico domes + architrave beam
  const innerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.65, 16.8), kufekiMat);
  innerBeam.position.set(-8.6, 5.2, 0);
  mGroup.add(innerBeam);
  for (let i = 0; i < 5; i++) {
    const dz = -6.4 + i * 3.2;
    addOttomanDome(mGroup, -7.8, 5.45, dz, 1.48, leadMat, deps.brassMat, false);
  }
  // Signature sweeping sloped outer lead eaves ("geniş dış saçak") of Mihrimah Sultan Camii
  const outerEaves = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 18.6), leadMat);
  outerEaves.position.set(-10.1, 4.35, 0);
  outerEaves.rotation.z = 0.22;
  outerEaves.castShadow = true;
  mGroup.add(outerEaves);

  // Carved marble main portal ("taç kapı") centered on the west wall
  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.8, 3.4), deps.marbleMat);
  portalFrame.position.set(-6.95, 2.8, 0);
  mGroup.add(portalFrame);
  const portalRecess = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.7, 2.2), deps.darkWoodMat);
  portalRecess.position.set(-7.22, 2.2, 0);
  mGroup.add(portalRecess);

  // 6b. Monumental Prayer Hall ("Harim", local x = -7.0 .. +7.0, z = -9.2 .. +9.2)
  const harimLower = new THREE.Mesh(new THREE.BoxGeometry(14.0, 9.2, 18.4), kufekiMat);
  harimLower.position.set(0, 4.6, 0);
  harimLower.castShadow = true;
  harimLower.receiveShadow = true;
  mGroup.add(harimLower);

  // Upper cubic tambour ("kasnak altı")
  const harimUpper = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.2, 11.6), kufekiMat);
  harimUpper.position.set(0.2, 11.2, 0);
  harimUpper.castShadow = true;
  mGroup.add(harimUpper);

  // 4 octagonal corner weight towers ("ağırlık kuleleri") around main dome
  for (const [tx, tz] of [[-5.6, -5.6], [-5.6, 5.6], [6.0, -5.6], [6.0, 5.6]]) {
    const wt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 4.6, 8), kufekiMat);
    wt.position.set(tx, 11.4, tz);
    wt.castShadow = true;
    mGroup.add(wt);
    addOttomanDome(mGroup, tx, 13.7, tz, 1.08, leadMat, deps.brassMat, false);
  }

  // Grand Central Dome (radius 5.85m, soaring to y ~ 20.5m)
  addOttomanDome(mGroup, 0.2, 13.1, 0, 5.85, leadMat, deps.brassMat, true, kufekiMat);

  // Signature 3 Half-Domes (North, South, East — authentic Mimar Sinan 1548 plan!)
  addOttomanDome(mGroup, 0.2, 9.1, -6.2, 3.6, leadMat, deps.brassMat, false);
  addOttomanDome(mGroup, 0.2, 9.1, 6.2, 3.6, leadMat, deps.brassMat, false);
  addOttomanDome(mGroup, 6.4, 9.1, 0, 3.55, leadMat, deps.brassMat, false);

  // Secondary flanking aisle domes on NW and SW corners
  addOttomanDome(mGroup, -4.6, 9.0, -6.9, 2.05, leadMat, deps.brassMat, false);
  addOttomanDome(mGroup, -4.6, 9.0, 6.9, 2.05, leadMat, deps.brassMat, false);

  // Arched Clerestory & Facade Windows (West, North, South facades)
  for (let i = -3; i <= 3; i++) {
    // North & South lower + upper windows
    for (const side of [-1, 1]) {
      const wLow = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.1, 0.14), deps.litWindowMat);
      wLow.position.set(i * 1.85, 3.1, side * 9.24);
      mGroup.add(wLow);
      const wHigh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.14), deps.litWindowMat);
      wHigh.position.set(i * 1.85, 6.8, side * 9.24);
      mGroup.add(wHigh);
    }
    // West upper clerestory windows above portico
    if (Math.abs(i) <= 2) {
      const wWest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 1.05), deps.litWindowMat);
      wWest.position.set(-7.04, 7.3, i * 2.6);
      mGroup.add(wWest);
    }
  }

  // 6c. Two Slender Single-Balcony Minarets (NW & SW corners of Mihrimah Sultan Camii)
  const minaretN = createOttomanMinaret(kufekiMat, leadMat, deps.brassMat, 1.04);
  minaretN.position.set(-7.2, 0, -9.8);
  mGroup.add(minaretN);

  const minaretS = createOttomanMinaret(kufekiMat, leadMat, deps.brassMat, 1.04);
  minaretS.position.set(-7.2, 0, 9.8);
  mGroup.add(minaretS);

  // Warm courtyard floodlight illuminating Mihrimah facade & şadırvan at sunset/night
  const mosqueLight = new THREE.PointLight(0xffcf88, 0, 38, 1.5);
  mosqueLight.position.set(27.5, cy + 7.5, -2.5);
  g.add(mosqueLight);
  warmNightLights.push(mosqueLight);

  g.add(mGroup);

  // Solid colliders for main prayer hall & minarets (keep outer courtyard & portico edge walkable!)
  boxColliders.push({
    minX: 31.8,
    maxX: 48.2,
    minZ: -13.6,
    maxZ: 7.6,
  });

  return { group: g, sadyWater };
}

/**
 * Build III. Ahmet Çeşmesi (1728) — Iconic Lale Devri white marble octagonal monument
 * standing right in Üsküdar Meydanı at (5.5, 1.5) between Mihrimah Sultan Camii and the Bosphorus.
 */
function buildAhmetCesmesi(
  deps: UskudarArchitectureDeps,
  leadMat: THREE.Material,
  darkStoneMat: THREE.Material,
  circleColliders: CircleCollider[],
  warmNightLights: THREE.PointLight[],
): THREE.Group {
  const g = new THREE.Group();
  const cx = 5.5;
  const cz = 1.5;
  g.position.set(cx, SIDEWALK_HEIGHT, cz);

  // Two-stepped octagonal stone plinth
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.45, 0.24, 8), darkStoneMat);
  step1.position.y = 0.12;
  step1.receiveShadow = true;
  g.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.95, 0.24, 8), deps.marbleMat);
  step2.position.y = 0.36;
  step2.receiveShadow = true;
  g.add(step2);

  // Main white marble carved octagonal fountain body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.42, 4.15, 8), deps.marbleMat);
  body.position.y = 2.55;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Gilded Lale Devri calligraphy frieze band around top of marble body
  const goldFrieze = new THREE.Mesh(new THREE.CylinderGeometry(2.43, 2.43, 0.42, 8), deps.brassMat);
  goldFrieze.position.y = 4.25;
  g.add(goldFrieze);

  // 4 cardinal carved arched water niches + marble basins + brass taps
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const niche = new THREE.Group();
    niche.rotation.y = a;

    const arch = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.15, 0.16), darkStoneMat);
    arch.position.set(0, 1.95, 2.34);
    niche.add(arch);

    const basin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 0.62), deps.marbleMat);
    basin.position.set(0, 0.72, 2.52);
    basin.castShadow = true;
    niche.add(basin);

    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 6), deps.brassMat);
    tap.rotation.x = Math.PI / 2;
    tap.position.set(0, 1.38, 2.46);
    niche.add(tap);

    g.add(niche);
  }

  // Wide overhanging Lale Devri eaves ("geniş saçak")
  const eaves = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.24, 6.6), deps.darkWoodMat);
  eaves.position.y = 4.72;
  eaves.castShadow = true;
  g.add(eaves);

  const eavesTrim = new THREE.Mesh(new THREE.BoxGeometry(6.75, 0.12, 6.75), deps.brassMat);
  eavesTrim.position.y = 4.86;
  g.add(eavesTrim);

  // Lead hipped roof + central dome + 4 corner mini-domes
  const roofPyr = new THREE.Mesh(new THREE.ConeGeometry(4.5, 1.55, 4), leadMat);
  roofPyr.rotation.y = Math.PI / 4;
  roofPyr.position.y = 5.65;
  roofPyr.castShadow = true;
  g.add(roofPyr);

  addOttomanDome(g, 0, 6.25, 0, 1.15, leadMat, deps.brassMat, false);

  const cesmeLight = new THREE.PointLight(0xffd796, 0, 22, 1.6);
  cesmeLight.position.set(0, 4.3, 0);
  g.add(cesmeLight);
  warmNightLights.push(cesmeLight);

  circleColliders.push({ x: cx, z: cz, radius: 3.3 });
  return g;
}

/**
 * Build contemporary Marmaray Üsküdar glass-and-steel station entrance canopy + glowing M totem.
 */
function buildMarmarayEntrance(
  x: number,
  z: number,
  rotY: number,
  labelSubtitle: string,
  deps: UskudarArchitectureDeps,
  boxColliders: BoxCollider[],
  circleColliders: CircleCollider[],
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, SIDEWALK_HEIGHT, z);
  g.rotation.y = rotY;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.3,
    metalness: 0.78,
  });
  const glassCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x7cb8cc,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.56,
  });
  const darkShaftMat = new THREE.MeshStandardMaterial({ color: 0x1e2832, roughness: 0.8 });

  // Stone parapet surround around descending escalator/stair shaft
  const shaftFloor = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.12, 4.6), darkShaftMat);
  shaftFloor.position.set(0, 0.04, 0);
  g.add(shaftFloor);

  // Descending steps illusion inside shaft
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 3.6), steelMat);
    st.position.set(-2.6 + i * 0.85, 0.08 - i * 0.04, 0);
    g.add(st);
  }

  // Side glass balustrades
  for (const sz of [-2.25, 2.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.0, 1.15, 0.14), glassCanopyMat);
    rail.position.set(0, 0.62, sz);
    g.add(rail);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.09, 0.18), steelMat);
    topBar.position.set(0, 1.22, sz);
    g.add(topBar);
  }

  // Rear glass wall
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.1, 4.6), glassCanopyMat);
  rearGlass.position.set(3.95, 1.58, 0);
  g.add(rearGlass);

  // Curved brushed-steel arched ribs + glass roof canopy
  for (let i = 0; i < 5; i++) {
    const rx = -3.8 + i * 1.9;
    const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 0.16), steelMat);
    archLeft.position.set(rx, 1.65, -2.25);
    g.add(archLeft);
    const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 0.16), steelMat);
    archRight.position.set(rx, 1.65, 2.25);
    g.add(archRight);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 5.1), steelMat);
    crossBar.position.set(rx, 3.38, 0);
    g.add(crossBar);
  }
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.12, 5.2), glassCanopyMat);
  canopyRoof.position.set(0, 3.48, 0);
  canopyRoof.castShadow = true;
  g.add(canopyRoof);

  // Glowing Marmaray fascia sign above entrance
  const marmarayTex = createSignPanelTexture(
    'MARMARAY',
    labelSubtitle,
    '#0f2f4d',
    '#66c2e8',
    'M',
    deps.maxAnisotropy,
  );
  deps.extraTextures.push(marmarayTex);
  const signMat = new THREE.MeshStandardMaterial({
    map: marmarayTex,
    emissiveMap: marmarayTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });

  const fasciaBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 4.7), steelMat);
  fasciaBox.position.set(-4.0, 3.35, 0);
  g.add(fasciaBox);
  const fasciaFront = new THREE.Mesh(new THREE.PlaneGeometry(4.55, 0.96), signMat);
  fasciaFront.rotation.y = -Math.PI / 2;
  fasciaFront.position.set(-4.16, 3.35, 0);
  g.add(fasciaFront);

  // Tall freestanding red-and-blue Istanbul Metro/Marmaray Totem beside entrance
  const totemPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.9, 0.82), new THREE.MeshStandardMaterial({
    color: 0x153554,
    roughness: 0.38,
    metalness: 0.45,
  }));
  totemPost.position.set(-4.8, 2.45, -3.1);
  totemPost.castShadow = true;
  g.add(totemPost);

  const mDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.38, 20),
    new THREE.MeshStandardMaterial({
      color: 0xd62828,
      emissive: 0xa61c1c,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );
  mDisc.rotation.z = Math.PI / 2;
  mDisc.position.set(-4.8, 4.45, -3.1);
  g.add(mDisc);

  // Collider covering the station canopy footprint
  const halfW = rotY === 0 || Math.abs(rotY - Math.PI) < 0.2 ? 4.3 : 2.7;
  const halfD = rotY === 0 || Math.abs(rotY - Math.PI) < 0.2 ? 2.7 : 4.3;
  boxColliders.push({
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
  });
  circleColliders.push({ x: x - Math.cos(rotY) * 4.8 + Math.sin(rotY) * 3.1, z: z + Math.sin(rotY) * 4.8 - Math.cos(rotY) * 3.1, radius: 0.6 });

  return g;
}

/**
 * Brand-new single-story enterable Tarihi Üsküdar Kahvecisi & Çay Ocağı at CAFE_BOUNDS:
 * x in [18.0, 28.2], z in [20.2, 29.6], facing West onto Üsküdar Meydanı.
 */
function buildUskudarKahvecisi(
  deps: UskudarArchitectureDeps,
  kufekiMat: THREE.Material,
  boxColliders: BoxCollider[],
  circleColliders: CircleCollider[],
  doors: InteractiveDoor[],
  seats: InteractiveSeat[],
  cashierMeshes: THREE.Object3D[],
  warmNightLights: THREE.PointLight[],
): {
  group: THREE.Group;
  npcs: NpcAnimationHandle[];
  pendantGlowMat: THREE.MeshStandardMaterial;
  logoGlowMat: THREE.MeshStandardMaterial;
  menuGlowMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const npcs: NpcAnimationHandle[] = [];
  const floorY = SIDEWALK_HEIGHT; // 0.16
  const ceilY = 3.85;
  const wallH = ceilY - floorY;

  const { minX, maxX, minZ, maxZ } = CAFE_BOUNDS; // 18.0..28.2, 20.2..29.6
  const w = maxX - minX; // 10.2
  const d = maxZ - minZ; // 9.4
  const cx = (minX + maxX) * 0.5; // 23.1
  const cz = (minZ + maxZ) * 0.5; // 24.9

  const burgundyMat = new THREE.MeshStandardMaterial({
    color: 0x6b2025,
    roughness: 0.56,
    metalness: 0.08,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xf0e6d2,
    map: deps.plasterTex,
    roughness: 0.85,
  });
  const iznikTileMat = new THREE.MeshStandardMaterial({
    color: 0x1d7c8f,
    roughness: 0.34,
    metalness: 0.14,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc9763c,
    roughness: 0.26,
    metalness: 0.86,
  });
  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: deps.woodFloorTex,
    roughness: 0.68,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdaf0f5,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.32,
  });

  // 1. Interior warm walnut floor & timber ceiling + tiled Ottoman hipped roof
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.12, d - 0.1), woodFloorMat);
  floor.position.set(cx, floorY - 0.04, cz);
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.24, d + 0.2), deps.darkWoodMat);
  ceiling.position.set(cx, ceilY + 0.1, cz);
  ceiling.castShadow = true;
  g.add(ceiling);

  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x9b4632, roughness: 0.84 });
  const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.25, 4), roofTileMat);
  hipRoof.rotation.y = Math.PI / 4;
  hipRoof.scale.set(1.04, 1, d / w);
  hipRoof.position.set(cx, ceilY + 1.32, cz);
  hipRoof.castShadow = true;
  g.add(hipRoof);

  // 2. Solid East, North & South walls
  const addWall = (x0: number, x1: number, z0: number, z1: number, mat: THREE.Material = plasterMat) => {
    const ww = x1 - x0;
    const dd = z1 - z0;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, dd), mat);
    mesh.position.set((x0 + x1) * 0.5, floorY + wallH * 0.5, (z0 + z1) * 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    boxColliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };

  // East back wall
  addWall(maxX - 0.28, maxX, minZ, maxZ, plasterMat);
  // North wall
  addWall(minX, maxX, minZ, minZ + 0.28, kufekiMat);
  // South wall
  addWall(minX, maxX, maxZ - 0.28, maxZ, kufekiMat);

  // West facade wall (split around wide entrance door z = 24.4..26.0!)
  // North storefront section (z = 20.2..24.38) with wide cafe window
  addWall(minX, minX + 0.28, minZ, 24.38, burgundyMat);
  const winNorth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.85, 2.65), glassMat);
  winNorth.position.set(minX + 0.14, floorY + 1.72, 22.3);
  g.add(winNorth);

  // South storefront section (z = 26.02..29.6) with wide cafe window
  addWall(minX, minX + 0.28, 26.02, maxZ, burgundyMat);
  const winSouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.85, 2.2), glassMat);
  winSouth.position.set(minX + 0.14, floorY + 1.72, 27.8);
  g.add(winSouth);

  // Transom lintel above entrance door
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.34, wallH - 2.38, 1.8), burgundyMat);
  lintel.position.set(minX + 0.14, floorY + 2.38 + (wallH - 2.38) * 0.5, 25.2);
  g.add(lintel);

  // 3. Hinged Entrance Door (pivot at x = 18.14, z = 24.45, opens cleanly inward!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(minX + 0.14, floorY, 24.44);
  const doorMeshes: THREE.Object3D[] = [];
  const tagDoor = (m: THREE.Mesh) => {
    m.userData.doorId = 'uskudar-cafe-door';
    doorPivot.add(m);
    doorMeshes.push(m);
  };
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.32, 1.48), deps.darkWoodMat);
  doorSlab.position.set(0, 1.16, 0.76);
  doorSlab.castShadow = true;
  tagDoor(doorSlab);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.26, 0.92), glassMat);
  doorGlass.position.set(0, 1.52, 0.76);
  tagDoor(doorGlass);
  const doorHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), deps.brassMat);
  doorHandle.position.set(-0.08, 1.06, 1.32);
  tagDoor(doorHandle);
  g.add(doorPivot);

  doors.push({
    id: 'uskudar-cafe-door',
    name: 'Tarihi Üsküdar Kahvecisi Kapısı',
    pivot: doorPivot,
    isOpen: false,
    currentAngle: 0,
    openAngle: Math.PI * 0.54,
    closedCollider: { minX: minX - 0.1, maxX: minX + 0.36, minZ: 24.38, maxZ: 26.02 },
    meshes: doorMeshes,
  });

  // 4. Fascia Signboard, Golden Circular Medallion & Striped Ottoman Awning
  const fasciaGlowMat = new THREE.MeshStandardMaterial({
    map: deps.sbFasciaTex,
    emissiveMap: deps.sbFasciaTex,
    emissive: new THREE.Color(0xfff1d2),
    emissiveIntensity: 0.25,
    roughness: 0.36,
  });
  const fascia = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.4, 1.12), fasciaGlowMat);
  fascia.rotation.y = -Math.PI / 2;
  fascia.position.set(minX - 0.04, ceilY - 0.12, cz);
  g.add(fascia);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, d + 0.3), burgundyMat);
  awning.position.set(minX - 0.85, floorY + 2.86, cz);
  awning.rotation.z = 0.24;
  awning.castShadow = true;
  g.add(awning);

  const logoGlowMat = new THREE.MeshStandardMaterial({
    map: deps.sbLogoTex,
    emissiveMap: deps.sbLogoTex,
    emissive: new THREE.Color(0xffe7ba),
    emissiveIntensity: 0.26,
    roughness: 0.3,
  });
  const logoDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 24), logoGlowMat);
  logoDisc.rotation.z = Math.PI / 2;
  logoDisc.position.set(minX - 0.22, ceilY + 0.72, cz);
  g.add(logoDisc);

  // 5. Interior Çay Ocağı Counter, Bakır Semaver, Kumda Kahve Ocağı & Menu Board
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.02, 4.9), deps.darkWoodMat);
  counter.position.set(24.15, floorY + 0.51, 23.6);
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 5.02), deps.marbleMat);
  counterTop.position.set(24.15, floorY + 1.04, 23.6);
  g.add(counterTop);
  boxColliders.push({ minX: 23.58, maxX: 24.75, minZ: 21.1, maxZ: 26.1 });

  // Iznik turquoise tile accent wall behind the bar
  const tilePanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 5.6), iznikTileMat);
  tilePanel.position.set(maxX - 0.36, floorY + 1.4, 23.6);
  g.add(tilePanel);

  // Hammered Copper Samovar ("Bakır Semaver") & Sand Coffee Brazier ("Kumda Türk Kahvesi")
  const samovar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.68, 14), copperMat);
  samovar.position.set(24.15, floorY + 1.42, 22.3);
  g.add(samovar);
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), deps.marbleMat);
  teapot.position.set(24.15, floorY + 1.88, 22.3);
  g.add(teapot);

  const sandTray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.95), copperMat);
  sandTray.position.set(24.15, floorY + 1.18, 24.75);
  g.add(sandTray);
  const hotSand = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.06, 0.82),
    new THREE.MeshStandardMaterial({
      color: 0xd9a86c,
      emissive: 0xc2541c,
      emissiveIntensity: 0.35,
      roughness: 0.9,
    }),
  );
  hotSand.position.set(24.15, floorY + 1.28, 24.75);
  g.add(hotSand);

  // Illuminated Menu Board on back East wall
  const menuGlowMat = new THREE.MeshStandardMaterial({
    map: deps.cafeMenuTex,
    emissiveMap: deps.cafeMenuTex,
    emissive: new THREE.Color(0xfff1d6),
    emissiveIntensity: 0.32,
    roughness: 0.38,
  });
  const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.48), menuGlowMat);
  menuBoard.rotation.y = -Math.PI / 2;
  menuBoard.position.set(maxX - 0.46, floorY + 2.55, 23.6);
  g.add(menuBoard);

  // Warm brass hanging pendant lanterns inside the kahvehane
  const pendantGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffbc5e,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  for (const [lx, lz] of [[21.0, 22.5], [21.0, 27.2], [25.0, 27.4]]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6), deps.ironMat);
    cord.position.set(lx, ceilY - 0.45, lz);
    g.add(cord);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), pendantGlowMat);
    globe.position.set(lx, ceilY - 0.95, lz);
    g.add(globe);
  }
  const cafeLight = new THREE.PointLight(0xffcf88, 12.0, 15, 1.5);
  cafeLight.position.set(22.4, ceilY - 0.6, 24.8);
  g.add(cafeLight);
  warmNightLights.push(cafeLight);

  // 6. Kahveci Ustası NPC (interactive cashier) + 1 seated patron NPC
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x8f2d32, roughness: 0.78 });
  const cashier = createCafeNpc(
    {
      x: CASHIER_WORLD_POS.x,
      y: floorY,
      z: CASHIER_WORLD_POS.z,
      rotationY: -Math.PI / 2,
      role: 'barista-cashier',
      shirtColor: 0x5c1d22,
      pantsColor: 0x26292e,
      hairColor: 0x2b1e16,
      skinColor: 0xe6b896,
      hairStyle: 'short',
      phase: 0.4,
    },
    apronMat,
  );
  cashier.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.userData.cashierId = 'starbucks-cashier';
      cashierMeshes.push(obj);
    }
  });
  g.add(cashier.group);
  npcs.push(cashier);

  // 7. Cozy Interior & Outdoor Tea Tables with Interactive Chairs
  const teaTables: Array<{ x: number; z: number; label: string; seats: Array<{ dx: number; dz: number; yaw: number }> }> = [
    {
      x: 20.6,
      z: 22.1,
      label: 'Kahvehane Pencere Masası',
      seats: [
        { dx: -0.78, dz: 0, yaw: Math.PI / 2 },
        { dx: 0.78, dz: 0, yaw: -Math.PI / 2 },
      ],
    },
    {
      x: 20.8,
      z: 27.6,
      label: 'Kahvehane Köşe Masası',
      seats: [{ dx: 0.78, dz: 0, yaw: -Math.PI / 2 }],
    },
    {
      x: 25.4,
      z: 27.8,
      label: 'Ocakbaşı Masası',
      seats: [{ dx: -0.78, dz: 0, yaw: Math.PI / 2 }],
    },
    // Outdoor Üsküdar Meydanı sidewalk tea tables
    {
      x: 15.8,
      z: 22.2,
      label: 'Meydan Çay Masası',
      seats: [{ dx: -0.82, dz: 0, yaw: Math.PI / 2 }],
    },
    {
      x: 15.8,
      z: 27.8,
      label: 'Meydan Çay Masası',
      seats: [{ dx: -0.82, dz: 0, yaw: Math.PI / 2 }],
    },
  ];

  teaTables.forEach((tbl, ti) => {
    const tg = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), deps.warmWoodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    tg.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 10), deps.ironMat);
    leg.position.y = 0.36;
    tg.add(leg);
    // Tiny Turkish tea glass on table
    const teaGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.09, 10),
      new THREE.MeshStandardMaterial({ color: 0xa6341c, roughness: 0.2 }),
    );
    teaGlass.position.set(0.12, 0.82, -0.08);
    tg.add(teaGlass);
    tg.position.set(tbl.x, floorY, tbl.z);
    g.add(tg);
    circleColliders.push({ x: tbl.x, z: tbl.z, radius: 0.56 });

    tbl.seats.forEach((s, si) => {
      const sx = tbl.x + s.dx;
      const sz = tbl.z + s.dz;
      const chair = new THREE.Group();
      const seatTop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), deps.warmWoodMat);
      seatTop.position.y = 0.45;
      chair.add(seatTop);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.06), deps.darkWoodMat);
      back.position.set(0, 0.68, -0.2);
      chair.add(back);
      chair.position.set(sx, floorY, sz);
      chair.rotation.y = s.yaw;
      g.add(chair);

      seats.push({
        id: `uskudar-cafe-seat-${ti}-${si}`,
        name: tbl.label,
        x: sx,
        y: floorY,
        z: sz,
        facingYaw: s.yaw,
        standX: sx - Math.sin(s.yaw) * 0.75,
        standZ: sz - Math.cos(s.yaw) * 0.75,
        maxY: 3.5,
      });
    });
  });

  // One seated guest inside kahvehane reading & sipping tea
  const guest = createCafeNpc(
    {
      x: 20.8 - 0.78,
      y: floorY + 0.04,
      z: 27.6,
      rotationY: Math.PI / 2,
      role: 'customer-seated',
      shirtColor: 0x2c4d63,
      pantsColor: 0x3a3228,
      hairColor: 0x3b2d22,
      skinColor: 0xebc29e,
      hairStyle: 'short',
      phase: 2.1,
    },
    apronMat,
  );
  g.add(guest.group);
  npcs.push(guest);

  return { group: g, npcs, pendantGlowMat, logoGlowMat, menuGlowMat: menuGlowMat };
}

/**
 * Build Şemsi Paşa (Kuşkonmaz) Camii (Mimar Sinan, 1580) perched right on the Bosphorus
 * seawall at (-32.4, 34.0) with projecting stone sea quay, single lead dome & delicate minaret.
 */
function buildSemsiPasaCamii(
  deps: UskudarArchitectureDeps,
  kufekiMat: THREE.Material,
  darkStoneMat: THREE.Material,
  leadMat: THREE.Material,
  boxColliders: BoxCollider[],
  warmNightLights: THREE.PointLight[],
): THREE.Group {
  const g = new THREE.Group();
  const sx = -32.4;
  const sz = 34.0;
  g.position.set(sx, SIDEWALK_HEIGHT, sz);

  // Stone sea quay apron projecting right into the Bosphorus water
  const seaDeck = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.05, 13.6), darkStoneMat);
  seaDeck.position.set(-0.6, -0.42, 0);
  seaDeck.receiveShadow = true;
  seaDeck.castShadow = true;
  g.add(seaDeck);

  // Low seawall parapet around the coastal courtyard
  const parapetW = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, 13.6), kufekiMat);
  parapetW.position.set(-5.7, 0.45, 0);
  g.add(parapetW);

  // Main cube prayer hall ("harim")
  const hall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.2, 6.8), kufekiMat);
  hall.position.set(-0.2, 3.1, 0.4);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Single iconic lead dome + octagonal drum + brass alem
  addOttomanDome(g, -0.2, 6.2, 0.4, 3.15, leadMat, deps.brassMat, true, kufekiMat);

  // L-shaped columned revak porch facing East & North
  const porchEavesE = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 8.2), leadMat);
  porchEavesE.position.set(4.1, 3.4, 0.1);
  porchEavesE.rotation.z = -0.18;
  porchEavesE.castShadow = true;
  g.add(porchEavesE);

  for (let i = 0; i < 4; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.25, 10), deps.marbleMat);
    col.position.set(4.85, 1.62, -3.2 + i * 2.15);
    col.castShadow = true;
    g.add(col);
  }

  // Arched mosque windows glowing gently at sunset/night
  for (const dz of [-1.4, 1.8]) {
    const winW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 1.05), deps.litWindowMat);
    winW.position.set(-3.64, 2.5, dz);
    g.add(winW);
    const winE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 1.05), deps.litWindowMat);
    winE.position.set(3.24, 2.5, dz);
    g.add(winE);
  }

  // Delicate single-balcony minaret on SE corner
  const minaret = createOttomanMinaret(kufekiMat, leadMat, deps.brassMat, 0.72);
  minaret.position.set(3.2, 0, 3.9);
  g.add(minaret);

  const spLight = new THREE.PointLight(0xffce84, 0, 22, 1.6);
  spLight.position.set(2.2, 4.5, 0);
  g.add(spLight);
  warmNightLights.push(spLight);

  boxColliders.push({
    minX: sx - 5.9,
    maxX: sx + 4.9,
    minZ: sz - 6.6,
    maxZ: sz + 6.6,
  });

  return g;
}

/**
 * Build Yeni Valide Camii (1710) landmark rising above Üsküdar Çarşısı at (48, 62).
 */
function buildYeniValideCamii(
  deps: UskudarArchitectureDeps,
  kufekiMat: THREE.Material,
  leadMat: THREE.Material,
  boxColliders: BoxCollider[],
): THREE.Group {
  const g = new THREE.Group();
  const vx = 48.0;
  const vz = 62.0;
  g.position.set(vx, SIDEWALK_HEIGHT, vz);

  const body = new THREE.Mesh(new THREE.BoxGeometry(15.5, 9.6, 15.5), kufekiMat);
  body.position.y = 4.8;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  addOttomanDome(g, 0, 9.5, 0, 6.1, leadMat, deps.brassMat, true, kufekiMat);
  for (const [dx, dz] of [[-5.2, 0], [5.2, 0], [0, -5.2], [0, 5.2]]) {
    addOttomanDome(g, dx, 8.2, dz, 2.6, leadMat, deps.brassMat, false);
  }
  const min1 = createOttomanMinaret(kufekiMat, leadMat, deps.brassMat, 1.0);
  min1.position.set(-8.2, 0, -7.8);
  g.add(min1);
  const min2 = createOttomanMinaret(kufekiMat, leadMat, deps.brassMat, 1.0);
  min2.position.set(-8.2, 0, 7.8);
  g.add(min2);

  boxColliders.push({ minX: vx - 9.2, maxX: vx + 9.2, minZ: vz - 9.2, maxZ: vz + 9.2 });
  return g;
}

interface ShopBuildingSpec {
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  wallColor: number;
  trimColor: number;
  awningColor: number;
  facing: 'west' | 'north' | 'south' | 'east';
  signTitle?: string;
  signSubtitle?: string;
  signBg?: string;
  signAccent?: string;
  isYali?: boolean;
}

function createUskudarBuilding(
  spec: ShopBuildingSpec,
  deps: UskudarArchitectureDeps,
): THREE.Group {
  const g = new THREE.Group();
  const floorH = 3.25;
  const groundH = spec.isYali ? 3.5 : 3.85;
  const totalH = groundH + (spec.floors - 1) * floorH;
  const isEW = spec.facing === 'west' || spec.facing === 'east';
  const faceLen = isEW ? spec.depth : spec.width;

  const wallMat = new THREE.MeshStandardMaterial({
    color: spec.wallColor,
    map: deps.plasterTex,
    roughness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.72 });
  const awningMat = new THREE.MeshStandardMaterial({ color: spec.awningColor, roughness: 0.75 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, totalH, spec.depth), wallMat);
  body.position.y = totalH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Ottoman hipped clay-tile roof for wooden yalıs and historic Üsküdar houses
  if (spec.isYali) {
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(spec.width, spec.depth) * 0.76, 2.6, 4),
      new THREE.MeshStandardMaterial({ color: 0x9b4734, roughness: 0.86 }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = totalH + 1.25;
    roof.castShadow = true;
    g.add(roof);
  } else {
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.45, 0.36, spec.depth + 0.45),
      trimMat,
    );
    cornice.position.y = totalH + 0.18;
    g.add(cornice);
  }

  // Facade group in local +Z
  const facade = new THREE.Group();
  const faceDist = isEW ? spec.width * 0.5 : spec.depth * 0.5;
  if (spec.facing === 'west') {
    facade.rotation.y = -Math.PI / 2;
    facade.position.set(-faceDist, 0, 0);
  } else if (spec.facing === 'east') {
    facade.rotation.y = Math.PI / 2;
    facade.position.set(faceDist, 0, 0);
  } else if (spec.facing === 'north') {
    facade.rotation.y = Math.PI;
    facade.position.set(0, 0, -faceDist);
  } else {
    facade.position.set(0, 0, faceDist);
  }

  // Shopfront window, door, awning & Turkish signboard
  if (spec.signTitle) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.25, 0.1), deps.darkWoodMat);
    door.position.set(-faceLen * 0.24, SIDEWALK_HEIGHT + 1.12, 0.08);
    facade.add(door);

    const winW = Math.min(faceLen * 0.48, 4.6);
    const shopWin = new THREE.Mesh(new THREE.BoxGeometry(winW, 2.1, 0.08), deps.litWindowMat);
    shopWin.position.set(faceLen * 0.14, 1.9, 0.08);
    facade.add(shopWin);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.8, 0.14, 1.45), awningMat);
    awning.position.set(faceLen * 0.14, 3.12, 0.72);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    facade.add(awning);

    const signTex = createShopSignTexture(
      spec.signTitle,
      spec.signSubtitle ?? 'ÜSKÜDAR ÇARŞISI',
      spec.signBg ?? '#341c1a',
      spec.signAccent ?? '#e8c176',
      deps.maxAnisotropy,
    );
    deps.extraTextures.push(signTex);
    const signW = Math.min(faceLen * 0.74, 5.8);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, 0.82),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.22,
        roughness: 0.42,
      }),
    );
    signFace.position.set(0, 3.62, 0.14);
    facade.add(signFace);
  } else if (spec.isYali) {
    // Classic cantilevered Ottoman wooden bay window ("cumba") on 2nd floor
    const cumba = new THREE.Mesh(new THREE.BoxGeometry(faceLen * 0.44, 3.0, 1.15), wallMat);
    cumba.position.set(0, groundH + 1.65, 0.52);
    cumba.castShadow = true;
    facade.add(cumba);
  }

  // Upper floor windows
  const cols = Math.max(2, Math.floor(faceLen / 3.4));
  const spacing = faceLen / (cols + 0.5);
  const startX = -((cols - 1) * spacing) / 2;
  for (let f = 1; f < spec.floors; f++) {
    const wy = groundH + (f - 0.5) * floorH + 0.15;
    for (let c = 0; c < cols; c++) {
      const wx = startX + c * spacing;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.78, 0.08), trimMat);
      frame.position.set(wx, wy, 0.05);
      facade.add(frame);
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 1.58, 0.04),
        (f + c) % 2 === 0 ? deps.litWindowMat : deps.dayWindowMat,
      );
      pane.position.set(wx, wy, 0.11);
      facade.add(pane);
    }
  }

  g.add(facade);
  g.position.set(spec.x, 0, spec.z);
  return g;
}

/**
 * Assemble all Anatolian Side architectural monuments & Üsküdar buildings:
 * Mihrimah Sultan Camii, III. Ahmet Çeşmesi, Marmaray Üsküdar entrances,
 * enterable Tarihi Üsküdar Kahvecisi, Şemsi Paşa Camii, Yeni Valide Camii,
 * Hâkimiyet-i Milliye Çarşı shopfronts, and Paşalimanı & Salacak wooden yalıs.
 */
export function buildUskudarArchitecture(deps: UskudarArchitectureDeps): UskudarArchitectureResult {
  const group = new THREE.Group();
  const boxColliders: BoxCollider[] = [];
  const circleColliders: CircleCollider[] = [];
  const doors: InteractiveDoor[] = [];
  const seats: InteractiveSeat[] = [];
  const cashierMeshes: THREE.Object3D[] = [];
  const warmNightLights: THREE.PointLight[] = [];

  const kufekiMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    map: deps.plasterTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0xbcb29f,
    roughness: 0.88,
    metalness: 0.03,
  });
  const leadMat = new THREE.MeshStandardMaterial({
    color: 0x5c6873,
    roughness: 0.42,
    metalness: 0.56,
  });
  const courtyardPaverMat = new THREE.MeshStandardMaterial({
    color: 0xded5c4,
    map: deps.sidewalkTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const waterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3ea8bd,
    emissive: 0x1e6073,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.45,
  });

  // 1. Mihrimah Sultan Camii (1548, Mimar Sinan) + walkable courtyard & şadırvan
  const mihrimah = buildMihrimahSultanCamii(
    deps,
    kufekiMat,
    darkStoneMat,
    leadMat,
    courtyardPaverMat,
    waterGlowMat,
    boxColliders,
    circleColliders,
    seats,
    warmNightLights,
  );
  group.add(mihrimah.group);

  // 2. III. Ahmet Çeşmesi (1728) right in Üsküdar Meydanı
  group.add(buildAhmetCesmesi(deps, leadMat, darkStoneMat, circleColliders, warmNightLights));

  // 3. Marmaray Üsküdar İstasyonu Girişleri (Meydan North & M5/Çarşı)
  group.add(
    buildMarmarayEntrance(
      -4.5,
      -19.5,
      Math.PI / 2,
      'ÜSKÜDAR İSTASYONU · M5',
      deps,
      boxColliders,
      circleColliders,
    ),
  );
  group.add(
    buildMarmarayEntrance(
      43.0,
      25.5,
      0,
      'ÜSKÜDAR MEYDAN · ÇARŞI',
      deps,
      boxColliders,
      circleColliders,
    ),
  );

  // 4. İçine Girilebilir Tarihi Üsküdar Kahvecisi & Çay Ocağı
  const cafe = buildUskudarKahvecisi(
    deps,
    kufekiMat,
    boxColliders,
    circleColliders,
    doors,
    seats,
    cashierMeshes,
    warmNightLights,
  );
  group.add(cafe.group);

  // 5. Şemsi Paşa (Kuşkonmaz) Camii right on the Bosphorus edge
  group.add(buildSemsiPasaCamii(deps, kufekiMat, darkStoneMat, leadMat, boxColliders, warmNightLights));

  // 6. Yeni Valide Camii rising over Üsküdar Çarşısı
  group.add(buildYeniValideCamii(deps, kufekiMat, leadMat, boxColliders));

  // 7. Authentic Hâkimiyet-i Milliye Çarşısı, Paşalimanı & Salacak Yalıs
  // Strictly clear of coastal road, Hâkimiyet-i Milliye (z=36), Çarşı Ave (x=68), and Salacak Loop (z=104)
  const buildingSpecs: ShopBuildingSpec[] = [
    // Hâkimiyet-i Milliye Caddesi (South side z = 47.5, facing North onto road z = 36)
    {
      x: 5.5,
      z: 47.5,
      width: 13,
      depth: 10,
      floors: 3,
      wallColor: 0xe8d9c0,
      trimColor: 0xc2b095,
      awningColor: 0x7b2926,
      facing: 'north',
      signTitle: 'KANAAT LOKANTASI',
      signSubtitle: '1933 · EV YEMEKLERİ · SÜTLAÇ',
      signBg: '#471a18',
      signAccent: '#ecc378',
    },
    {
      x: 20.0,
      z: 47.5,
      width: 12,
      depth: 10,
      floors: 3,
      wallColor: 0xdec2a2,
      trimColor: 0xb79b7d,
      awningColor: 0x245668,
      facing: 'north',
      signTitle: 'ÜSKÜDAR BÖREKÇİSİ',
      signSubtitle: 'SU BÖREĞİ · SİMİT · POĞAÇA',
      signBg: '#1b3844',
      signAccent: '#f0c778',
    },
    {
      x: 34.0,
      z: 47.5,
      width: 12,
      depth: 10,
      floors: 3,
      wallColor: 0xd9c7b2,
      trimColor: 0x8f7a64,
      awningColor: 0x5c3624,
      facing: 'north',
      signTitle: 'MİMAR SİNAN SAHAF',
      signSubtitle: 'TARİH · NADİR KİTAP · HARİTA',
      signBg: '#362118',
      signAccent: '#e6b86a',
    },
    // Üsküdar Çarşısı East Row (x = 80, facing West onto Çarşı Avenue x = 68)
    {
      x: 80.5,
      z: 18.0,
      width: 11,
      depth: 13,
      floors: 3,
      wallColor: 0xe3d1b8,
      trimColor: 0xbfa98b,
      awningColor: 0x26634d,
      facing: 'west',
      signTitle: 'ÜSKÜDAR AKTAR',
      signSubtitle: 'BAHARAT · BİTKİ ÇAYI · LOKUM',
      signBg: '#163b2d',
      signAccent: '#ebd082',
    },
    {
      x: 80.5,
      z: 48.0,
      width: 11,
      depth: 13,
      floors: 3,
      wallColor: 0xe6c4aa,
      trimColor: 0xc29e84,
      awningColor: 0x7c2e2c,
      facing: 'west',
      signTitle: 'KUZGUNCUK PASTANE',
      signSubtitle: 'BAKLAVA · DONDURMA · ŞERBET',
      signBg: '#421918',
      signAccent: '#f2c879',
    },
    {
      x: 80.5,
      z: 74.0,
      width: 11,
      depth: 14,
      floors: 3,
      wallColor: 0xd7d2c4,
      trimColor: 0x56646e,
      awningColor: 0x1e4c6b,
      facing: 'west',
      signTitle: 'SALACAK BALIKÇISI',
      signSubtitle: 'BOĞAZ LÜFERİ · TAZE BALIK',
      signBg: '#152e42',
      signAccent: '#82d0eb',
    },
    // Salacak Hillside Ottoman Wooden Yalıs (facing West toward Kız Kulesi!)
    {
      x: 4.5,
      z: 67.0,
      width: 12,
      depth: 13,
      floors: 3,
      wallColor: 0xc97654, // Terracotta-ochre Çürüksulu Yalısı palette
      trimColor: 0xf2e8d8,
      awningColor: 0x6b2c25,
      facing: 'west',
      isYali: true,
    },
    {
      x: 4.5,
      z: 84.5,
      width: 12,
      depth: 13,
      floors: 2,
      wallColor: 0xeadbc2,
      trimColor: 0x7a593e,
      awningColor: 0x2c5669,
      facing: 'west',
      isYali: true,
    },
    {
      x: 24.0,
      z: 78.0,
      width: 14,
      depth: 16,
      floors: 3,
      wallColor: 0xdccbb2,
      trimColor: 0x8f7458,
      awningColor: 0x593a29,
      facing: 'west',
      isYali: true,
    },
    // Paşalimanı Historic Wooden Waterfront Mansions (North of Üsküdar Meydanı)
    {
      x: 16.0,
      z: -36.0,
      width: 13,
      depth: 14,
      floors: 3,
      wallColor: 0xe6d4bc,
      trimColor: 0x6f533e,
      awningColor: 0x7b2d26,
      facing: 'west',
      isYali: true,
    },
    {
      x: 34.0,
      z: -62.0,
      width: 15,
      depth: 14,
      floors: 3,
      wallColor: 0xd4a482,
      trimColor: 0xf0e4d2,
      awningColor: 0x2a4f63,
      facing: 'south',
      isYali: true,
    },
    {
      x: 56.0,
      z: -62.0,
      width: 15,
      depth: 14,
      floors: 3,
      wallColor: 0xdfceb6,
      trimColor: 0x765e48,
      awningColor: 0x612b26,
      facing: 'south',
      isYali: true,
    },
    {
      x: 80.5,
      z: -24.0,
      width: 12,
      depth: 16,
      floors: 4,
      wallColor: 0xe2d4bf,
      trimColor: 0xa6947c,
      awningColor: 0x3b4d5e,
      facing: 'west',
    },
    // Anatolian hillside backdrop blocks far inland (x = 104) framing Üsküdar hills
    {
      x: 105.0,
      z: -40.0,
      width: 16,
      depth: 24,
      floors: 4,
      wallColor: 0xd9cbb7,
      trimColor: 0xb6a58e,
      awningColor: 0x4e5964,
      facing: 'west',
    },
    {
      x: 105.0,
      z: 6.0,
      width: 16,
      depth: 26,
      floors: 5,
      wallColor: 0xe0c8b0,
      trimColor: 0xb89f86,
      awningColor: 0x5c3c34,
      facing: 'west',
    },
    {
      x: 105.0,
      z: 56.0,
      width: 16,
      depth: 26,
      floors: 4,
      wallColor: 0xd7cebe,
      trimColor: 0x9b9283,
      awningColor: 0x344a5c,
      facing: 'west',
    },
    {
      x: 105.0,
      z: 96.0,
      width: 16,
      depth: 20,
      floors: 4,
      wallColor: 0xdcb99c,
      trimColor: 0xa68970,
      awningColor: 0x6b3a30,
      facing: 'west',
    },
  ];

  for (const spec of buildingSpecs) {
    group.add(createUskudarBuilding(spec, deps));
    boxColliders.push({
      minX: spec.x - spec.width * 0.5,
      maxX: spec.x + spec.width * 0.5,
      minZ: spec.z - spec.depth * 0.5,
      maxZ: spec.z + spec.depth * 0.5,
    });
  }

  const update = (elapsed: number, dt: number, nightFactor: number) => {
    // Animate Mihrimah şadırvan gentle water ripple
    mihrimah.sadyWater.position.y = 1.12 + Math.sin(elapsed * 3.1) * 0.018;

    // Warm sunset/night lighting for mosques, fountain, and kahvehane
    const monumentIntensity = THREE.MathUtils.lerp(0.0, 22.0, nightFactor);
    for (let i = 0; i < warmNightLights.length; i++) {
      // Last light is kahvehane interior light (stays warmly lit day & night)
      if (i === warmNightLights.length - 1) {
        warmNightLights[i].intensity = THREE.MathUtils.lerp(11.0, 22.0, nightFactor);
      } else {
        warmNightLights[i].intensity = monumentIntensity;
      }
    }
    cafe.pendantGlowMat.emissiveIntensity = THREE.MathUtils.lerp(1.2, 2.5, nightFactor);
    cafe.logoGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.24, 0.95, nightFactor);
    cafe.menuGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.26, 0.72, nightFactor);

    for (let i = 0; i < cafe.npcs.length; i++) {
      cafe.npcs[i].update(elapsed);
    }

    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      const targetAngle = d.isOpen ? d.openAngle : 0;
      if (Math.abs(d.currentAngle - targetAngle) > 0.002) {
        d.currentAngle = THREE.MathUtils.damp(d.currentAngle, targetAngle, 7.5, dt);
        d.pivot.rotation.y = d.currentAngle;
      }
    }
  };

  return {
    group,
    boxColliders,
    circleColliders,
    doors,
    seats,
    cashierMeshes,
    update,
  };
}

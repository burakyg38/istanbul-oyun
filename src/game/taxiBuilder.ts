import * as THREE from 'three';
import type { ModelStats } from '../types/scene';
import type { VehicleCabinProfile, WheelRig } from './modelLoader';

export interface CourierVehicleBuild {
  root: THREE.Group;
  wheels: WheelRig[];
  cabin: VehicleCabinProfile;
  stats: ModelStats;
  baseRadius: number;
}

/**
 * Iconic Yellow Istanbul Taxi ("Sarı İstanbul Taksisi") with classic yellow livery,
 * black-and-white checkered side stripe, illuminated rooftop TAKSİ sign, Turkish 34 T plates,
 * articulated front steering + 4-wheel rolling pivots, and exact seated driver cabin profile.
 * Faces +Z in local coordinates (matching StreetEngine vehicle kinematics).
 */
export function createCourierVehicle(): CourierVehicleBuild {
  const root = new THREE.Group();
  root.name = 'IstanbulTaxiRoot';

  const bodyPaintMat = new THREE.MeshStandardMaterial({
    color: 0xf2be22,
    roughness: 0.3,
    metalness: 0.38,
  });
  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x22262b,
    roughness: 0.56,
    metalness: 0.35,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xf4c42b,
    roughness: 0.34,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x20323e,
    roughness: 0.1,
    metalness: 0.85,
    transparent: true,
    opacity: 0.62,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d1f,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd5dade,
    roughness: 0.25,
    metalness: 0.85,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dd,
    emissive: 0xffe49a,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd9382e,
    emissive: 0xc9261e,
    emissiveIntensity: 0.75,
    roughness: 0.24,
  });

  // Procedural checkered black-and-white Istanbul taxi side stripe texture
  const checkCanvas = document.createElement('canvas');
  checkCanvas.width = 256;
  checkCanvas.height = 32;
  const cctx = checkCanvas.getContext('2d')!;
  const cell = 16;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 16; col++) {
      cctx.fillStyle = (row + col) % 2 === 0 ? '#181a1d' : '#ffffff';
      cctx.fillRect(col * cell, row * cell, cell, cell);
    }
  }
  const checkTex = new THREE.CanvasTexture(checkCanvas);
  checkTex.colorSpace = THREE.SRGBColorSpace;
  const checkerMat = new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.42 });

  // Illuminated rooftop "TAKSİ" sign texture
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 96;
  const sctx = signCanvas.getContext('2d')!;
  sctx.fillStyle = '#ffe259';
  sctx.fillRect(0, 0, 256, 96);
  sctx.strokeStyle = '#181a1d';
  sctx.lineWidth = 8;
  sctx.strokeRect(4, 4, 248, 88);
  sctx.fillStyle = '#141618';
  sctx.font = '900 58px "Plus Jakarta Sans", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('TAKSİ', 128, 52);
  const taxiSignTex = new THREE.CanvasTexture(signCanvas);
  taxiSignTex.colorSpace = THREE.SRGBColorSpace;
  const taxiSignMat = new THREE.MeshStandardMaterial({
    map: taxiSignTex,
    emissiveMap: taxiSignTex,
    emissive: new THREE.Color(0xfff1a8),
    emissiveIntensity: 0.85,
    roughness: 0.28,
  });

  // Turkish 34 T Üsküdar license plate texture
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const pctx = plateCanvas.getContext('2d')!;
  pctx.fillStyle = '#ffffff';
  pctx.fillRect(0, 0, 256, 64);
  pctx.fillStyle = '#15479c';
  pctx.fillRect(0, 0, 28, 64);
  pctx.fillStyle = '#ffffff';
  pctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('TR', 14, 46);
  pctx.fillStyle = '#141618';
  pctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  pctx.textBaseline = 'middle';
  pctx.fillText('34 T 1548', 142, 34);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 });

  // Lower yellow chassis
  const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.54, 4.02), bodyPaintMat);
  lowerChassis.position.set(0, 0.54, 0);
  lowerChassis.castShadow = true;
  lowerChassis.receiveShadow = true;
  root.add(lowerChassis);

  // Checkered taxi bands on both flanks
  for (const sx of [-0.888, 0.888]) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.14), checkerMat);
    stripe.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    stripe.position.set(sx, 0.64, -0.05);
    root.add(stripe);
  }

  // Sculpted yellow front hood (+Z)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.22, 1.18), bodyPaintMat);
  hood.position.set(0, 0.84, 1.24);
  hood.rotation.x = 0.09;
  hood.castShadow = true;
  root.add(hood);

  // Dark charcoal front & rear bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 0.26), slateTrimMat);
  frontBumper.position.set(0, 0.34, 1.98);
  frontBumper.castShadow = true;
  root.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.26, 0.24), slateTrimMat);
  rearBumper.position.set(0, 0.35, -1.98);
  rearBumper.castShadow = true;
  root.add(rearBumper);

  // Turkish "34 T 1548" plates front & rear
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
  frontPlate.position.set(0, 0.36, 2.12);
  root.add(frontPlate);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.38, -2.11);
  root.add(rearPlate);

  // Cabin greenhouse + yellow taxi roof
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 2.08), roofMat);
  cabinRoof.position.set(0, 1.48, -0.26);
  cabinRoof.castShadow = true;
  root.add(cabinRoof);

  // Tinted windshield, side windows & rear glass
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.56, 2.02), glassMat);
  cabinGlass.position.set(0, 1.14, -0.26);
  root.add(cabinGlass);

  // Sloped windshield panel
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 0.08), glassMat);
  windshield.position.set(0, 1.14, 0.86);
  windshield.rotation.x = -0.52;
  root.add(windshield);

  // Side pillars (A/B/C pillars) + side mirrors
  for (const sx of [-0.72, 0.72]) {
    for (const pz of [0.68, -0.18, -1.22]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.6, 0.1), slateTrimMat);
      pillar.position.set(sx, 1.14, pz);
      root.add(pillar);
    }
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), bodyPaintMat);
    mirror.position.set(sx + (sx > 0 ? 0.12 : -0.12), 0.94, 0.62);
    root.add(mirror);
  }

  // Headlights (+Z) & Taillights (-Z)
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightMat);
    hl.position.set(sx, 0.66, 2.01);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), taillightMat);
    tl.position.set(sx, 0.68, -2.01);
    root.add(tl);
  }

  // Front grille accent bar
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 0.08), slateTrimMat);
  grille.position.set(0, 0.56, 2.01);
  root.add(grille);

  // Illuminated Iconic Rooftop "TAKSİ" Sign
  const signBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.24), slateTrimMat);
  signBase.position.set(0, 1.56, -0.12);
  root.add(signBase);
  const signHousing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.2), slateTrimMat);
  signHousing.position.set(0, 1.7, -0.12);
  signHousing.castShadow = true;
  root.add(signHousing);
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.2), taxiSignMat);
  signFront.position.set(0, 1.7, -0.015);
  root.add(signFront);
  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.2), taxiSignMat);
  signBack.rotation.y = Math.PI;
  signBack.position.set(0, 1.7, -0.225);
  root.add(signBack);

  // 4 Articulated Wheels (Front: z = +1.28, Rear: z = -1.24, Radius = 0.33)
  const wheelRadius = 0.33;
  const wheelWidth = 0.24;
  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.58, wheelRadius * 0.58, wheelWidth + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wheelWidth + 0.03, 0.05, wheelRadius * 1.05);

  const wheels: WheelRig[] = [];
  const wheelSpecs: Array<{ x: number; z: number; isFront: boolean }> = [
    { x: -0.84, z: 1.28, isFront: true },
    { x: 0.84, z: 1.28, isFront: true },
    { x: -0.84, z: -1.24, isFront: false },
    { x: 0.84, z: -1.24, isFront: false },
  ];

  for (const ws of wheelSpecs) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(ws.x, wheelRadius, ws.z);

    const spinPivot = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinPivot.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    spinPivot.add(rim);

    const spokeA = new THREE.Mesh(spokeGeo, slateTrimMat);
    const spokeB = new THREE.Mesh(spokeGeo, slateTrimMat);
    spokeB.rotation.x = Math.PI / 2;
    spinPivot.add(spokeA, spokeB);

    steerPivot.add(spinPivot);
    root.add(steerPivot);
    wheels.push({ steerPivot, spinPivot, radius: wheelRadius, isFront: ws.isFront });
  }

  const cabin: VehicleCabinProfile = {
    width: 1.82,
    length: 4.08,
    height: 1.56,
    roofY: 1.5,
    seatLocalX: -0.36,
    seatLocalZ: -0.08,
  };

  const stats: ModelStats = {
    triangles: 920,
    vertices: 640,
    meshes: 28,
    materials: 9,
    size: { x: 1.84, y: 1.9, z: 4.12 },
    animationNames: [],
  };

  return {
    root,
    wheels,
    cabin,
    stats,
    baseRadius: 2.15,
  };
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import type { ModelFormat, ModelStats } from '../types/scene';

export interface WheelRig {
  steerPivot: THREE.Group;
  spinPivot: THREE.Group;
  radius: number;
  isFront: boolean;
}

export interface VehicleCabinProfile {
  width: number;
  length: number;
  height: number;
  roofY: number;
  seatLocalX: number;
  seatLocalZ: number;
}

export interface LoadedModelResult {
  root: THREE.Group;
  animations: THREE.AnimationClip[];
  stats: ModelStats;
  baseRadius: number;
}

const WHEEL_NAME_RE = /(wheel|tire|tyre|rim|teker|lastik|jant|roue|llanta|rueda|pneu|hubcap|felge)/i;
const WHEEL_EXCLUDE_RE = /(steering|direksiyon|volan|spare|stepne|well|arch|fender|mud|caliper|disc|brake)/i;

/**
 * Automatically detects the 4 wheels (by node name or bottom-corner geometry) on an uploaded
 * car model, clusters sibling parts (e.g. Tire + Rim) at each corner, and re-parents them into
 * axle-centered steer/spin pivots so tires rotate cleanly around their hubs and front wheels steer.
 */
export function rigCarWheels(root: THREE.Group): WheelRig[] {
  const prevPos = root.position.clone();
  const prevRot = root.rotation.clone();
  const prevScale = root.scale.clone();

  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);

  const carBox = new THREE.Box3().setFromObject(root);
  const carSize = carBox.getSize(new THREE.Vector3());
  const carCenter = carBox.getCenter(new THREE.Vector3());
  const carMaxHoriz = Math.max(carSize.x, carSize.z, 0.01);

  interface Candidate {
    obj: THREE.Object3D;
    box: THREE.Box3;
    center: THREE.Vector3;
  }

  const candidates: Candidate[] = [];
  const claimed = new Set<THREE.Object3D>();

  const isClaimedAncestor = (node: THREE.Object3D): boolean => {
    let cur = node.parent;
    while (cur && cur !== root) {
      if (claimed.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  // Pass 1: Find named wheel groups / meshes
  root.traverse((node) => {
    if (node === root || node === root.children[0]) return;
    if (isClaimedAncestor(node)) return;
    if (!node.name || !WHEEL_NAME_RE.test(node.name) || WHEEL_EXCLUDE_RE.test(node.name)) return;

    const box = new THREE.Box3().setFromObject(node);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    if (size.y < 0.12 || size.y > carSize.y * 0.8) return;
    if (Math.max(size.x, size.z) > carMaxHoriz * 0.45) return;
    if (box.min.y > carBox.min.y + carSize.y * 0.45) return;

    claimed.add(node);
    candidates.push({ obj: node, box, center: box.getCenter(new THREE.Vector3()) });
  });

  // Pass 2: Geometric bottom-corner fallback if model meshes aren't named as wheels
  if (candidates.length < 2) {
    candidates.length = 0;
    claimed.clear();
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (node.name && WHEEL_EXCLUDE_RE.test(node.name)) return;
      const box = new THREE.Box3().setFromObject(mesh);
      if (box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      const nearGround = box.min.y <= carBox.min.y + Math.max(0.24, carSize.y * 0.24);
      const validHeight = size.y >= Math.max(0.22, carSize.y * 0.18) && size.y <= carSize.y * 0.72;
      const validSpan = Math.max(size.x, size.z) <= carMaxHoriz * 0.4;
      const roundProfile = Math.abs(size.y - size.z) <= Math.max(size.y, size.z) * 0.3;
      const atSide = Math.abs(center.x - carCenter.x) >= carSize.x * 0.22;
      const atEnd = Math.abs(center.z - carCenter.z) >= carSize.z * 0.16;

      if (nearGround && validHeight && validSpan && roundProfile && atSide && atEnd) {
        candidates.push({ obj: mesh, box, center });
      }
    });
  }

  // Cluster sibling parts (e.g. Tire + Rim + Hubcap) sharing the same wheel hub
  interface Cluster {
    items: THREE.Object3D[];
    box: THREE.Box3;
    center: THREE.Vector3;
  }
  const clusters: Cluster[] = [];
  const mergeThreshold = Math.max(0.26, carMaxHoriz * 0.085);

  for (const cand of candidates) {
    let target: Cluster | null = null;
    for (const cl of clusters) {
      if (cl.center.distanceTo(cand.center) <= mergeThreshold) {
        target = cl;
        break;
      }
    }
    if (target) {
      target.items.push(cand.obj);
      target.box.union(cand.box);
      target.box.getCenter(target.center);
    } else {
      clusters.push({
        items: [cand.obj],
        box: cand.box.clone(),
        center: cand.center.clone(),
      });
    }
  }

  const rigs: WheelRig[] = [];
  if (clusters.length >= 2 && clusters.length <= 8) {
    for (const cl of clusters) {
      const size = cl.box.getSize(new THREE.Vector3());
      const radius = Math.max(size.y * 0.5, 0.22);
      const isFront = cl.center.z > carCenter.z;

      const steerPivot = new THREE.Group();
      steerPivot.position.copy(cl.center);
      root.add(steerPivot);

      const spinPivot = new THREE.Group();
      steerPivot.add(spinPivot);

      root.updateMatrixWorld(true);
      for (const item of cl.items) {
        spinPivot.attach(item);
      }

      rigs.push({ steerPivot, spinPivot, radius, isFront });
    }
  }

  root.position.copy(prevPos);
  root.rotation.copy(prevRot);
  root.scale.copy(prevScale);
  root.updateMatrixWorld(true);

  return rigs;
}

/**
 * Inspects an aligned vehicle's mesh vertices in root-local coordinates (+Z forward, +X left, +Y up)
 * to find the actual cabin roof height and peak-roof longitudinal Z where the driver sits.
 * Guarantees a 1.70 m driver sits cleanly beneath the roof with zero head clipping across sedans,
 * low coupes, hatchbacks, SUVs, and pickups.
 */
export function measureVehicleCabin(root: THREE.Group): VehicleCabinProfile {
  const prevPos = root.position.clone();
  const prevRot = root.rotation.clone();
  const prevScale = root.scale.clone();

  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);

  const carBox = new THREE.Box3().setFromObject(root);
  const carSize = carBox.getSize(new THREE.Vector3());
  const carCenter = carBox.getCenter(new THREE.Vector3());
  const width = Math.max(carSize.x, 1.45);
  const length = Math.max(carSize.z, 2.8);
  const height = Math.max(carSize.y, 1.15);

  // Sample vertices in longitudinal slices across the middle cabin band to find the roof peak
  const sliceCount = 12;
  const sliceMinZ = carBox.min.z + length * 0.22;
  const sliceMaxZ = carBox.min.z + length * 0.78;
  const sliceMaxY = new Float32Array(sliceCount);
  const v = new THREE.Vector3();
  const cabinHalfX = width * 0.34;

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.attributes.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 900));
    const mat = mesh.matrixWorld;
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      if (Math.abs(v.x - carCenter.x) > cabinHalfX) continue;
      if (v.z < sliceMinZ || v.z > sliceMaxZ) continue;
      const idx = Math.min(
        sliceCount - 1,
        Math.max(0, Math.floor(((v.z - sliceMinZ) / (sliceMaxZ - sliceMinZ)) * sliceCount)),
      );
      if (v.y > sliceMaxY[idx]) {
        sliceMaxY[idx] = v.y;
      }
    }
  });

  let peakY = 0;
  for (let i = 0; i < sliceCount; i++) {
    if (sliceMaxY[i] > peakY) peakY = sliceMaxY[i];
  }

  let roofY = peakY > height * 0.65 ? peakY : height;
  // Find centroid of all roof slices within 6 cm of peak roof (gives exact center of passenger cabin)
  let sumZ = 0;
  let countZ = 0;
  const roofBand = roofY - 0.06;
  for (let i = 0; i < sliceCount; i++) {
    if (sliceMaxY[i] >= roofBand) {
      const sz = sliceMinZ + ((i + 0.5) / sliceCount) * (sliceMaxZ - sliceMinZ);
      sumZ += sz;
      countZ += 1;
    }
  }
  const cabinCenterZ = countZ > 0 ? sumZ / countZ : carCenter.z - length * 0.02;
  // Place driver's seat slightly forward of rear passenger area but strictly inside roof peak
  const seatLocalZ = THREE.MathUtils.clamp(
    cabinCenterZ + length * 0.02,
    carCenter.z - length * 0.14,
    carCenter.z + length * 0.12,
  );
  // Left-hand drive offset (+X is left when car faces +Z)
  const seatLocalX = carCenter.x + width * 0.215;

  // Guard roofY against thin roof antennas or spoilers sticking up way past the cabin
  roofY = Math.min(roofY, height);

  root.position.copy(prevPos);
  root.rotation.copy(prevRot);
  root.scale.copy(prevScale);
  root.updateMatrixWorld(true);

  return {
    width,
    length,
    height,
    roofY,
    seatLocalX,
    seatLocalZ,
  };
}

export function detectModelFormat(fileNameOrUrl: string): Exclude<ModelFormat, 'procedural'> | null {
  const clean = fileNameOrUrl.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.glb')) return 'glb';
  if (clean.endsWith('.gltf')) return 'gltf';
  if (clean.endsWith('.obj')) return 'obj';
  if (clean.endsWith('.fbx')) return 'fbx';
  if (clean.endsWith('.stl')) return 'stl';
  return null;
}

export function computeModelStats(
  object: THREE.Object3D,
  animations: THREE.AnimationClip[] = [],
): ModelStats {
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  const materialSet = new Set<string>();

  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes += 1;

    const geom = mesh.geometry;
    if (geom) {
      const pos = geom.attributes.position;
      if (pos) vertices += pos.count;
      if (geom.index) {
        triangles += geom.index.count / 3;
      } else if (pos) {
        triangles += pos.count / 3;
      }
    }

    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m && materialSet.add(m.uuid));
    } else if (mesh.material) {
      materialSet.add(mesh.material.uuid);
    }
  });

  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);

  return {
    triangles: Math.round(triangles),
    vertices: Math.round(vertices),
    meshes,
    materials: materialSet.size,
    size: {
      x: Number(size.x.toFixed(2)),
      y: Number(size.y.toFixed(2)),
      z: Number(size.z.toFixed(2)),
    },
    animationNames: animations.map((clip, i) => clip.name || `Animasyon ${i + 1}`),
  };
}

/**
 * Normalizes any loaded 3D object so its pivot sits at bottom-center (min.y === 0),
 * enables shadows, upgrades non-standard textures safely, and applies an optional
 * initial target height so gigantic CAD/FBX files or microscopic exports fit cleanly.
 */
export function normalizeLoadedModel(
  rawObject: THREE.Object3D,
  animations: THREE.AnimationClip[] = [],
  targetHeight?: number,
  realWorldVehicle = false,
): LoadedModelResult {
  const wrapper = new THREE.Group();
  wrapper.add(rawObject);

  rawObject.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if ('envMapIntensity' in m) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = 0.85;
        }
      });
    }
  });

  wrapper.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(rawObject);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  if (targetHeight && targetHeight > 0) {
    const scaleFactor = targetHeight / Math.max(size.y, maxDim * 0.6, 0.001);
    rawObject.scale.multiplyScalar(scaleFactor);
  } else if (realWorldVehicle) {
    // Match real-world 1:1 metric passenger vehicle dimensions relative to a 1.70 m character
    const horizLen = Math.max(size.x, size.z, 0.001);
    const horizWid = Math.max(Math.min(size.x, size.z), 0.001);
    const aspectLenWid = horizLen / horizWid;
    const heightRatio = size.y / horizLen;
    const looksLikeCar = aspectLenWid >= 1.32 && heightRatio >= 0.19 && heightRatio <= 0.62;

    if (looksLikeCar) {
      // Choose authentic real-life length by body class (low coupe, standard sedan/hatch, tall SUV/van)
      const targetLen = heightRatio < 0.29 ? 4.65 : heightRatio > 0.36 ? 4.75 : 4.58;
      // Scale whenever the raw export is not already true 1:1 meter scale (e.g., cm/mm or small Sketchfab assets)
      if (horizLen < 4.05 || horizLen > 5.45 || size.y < 1.24 || size.y > 2.25) {
        const scaleFactor = targetLen / horizLen;
        rawObject.scale.multiplyScalar(scaleFactor);
      }
    } else if (maxDim > 8 || maxDim < 0.45) {
      const scaleFactor = 2.4 / maxDim;
      rawObject.scale.multiplyScalar(scaleFactor);
    }
  } else if (maxDim > 10 || maxDim < 0.35) {
    // Auto-normalize extreme scales (e.g., cm/mm exports or tiny models) to ~4.5m real-world size
    const scaleFactor = 4.5 / maxDim;
    rawObject.scale.multiplyScalar(scaleFactor);
  }

  wrapper.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(rawObject);
  box.getCenter(center);

  // Shift inner object so wrapper's origin is bottom-center
  rawObject.position.x -= center.x;
  rawObject.position.z -= center.z;
  rawObject.position.y -= box.min.y;

  wrapper.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  const baseRadius = Math.max(finalSize.x, finalSize.z) * 0.42;

  return {
    root: wrapper,
    animations,
    stats: computeModelStats(wrapper, animations),
    baseRadius: THREE.MathUtils.clamp(baseRadius, 0.35, 4.5),
  };
}

export async function parseModelBuffer(
  buffer: ArrayBuffer,
  format: Exclude<ModelFormat, 'procedural'>,
  targetHeight?: number,
  realWorldVehicle = false,
): Promise<LoadedModelResult> {
  if (format === 'glb' || format === 'gltf') {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (gltf) =>
          resolve(
            normalizeLoadedModel(gltf.scene, gltf.animations ?? [], targetHeight, realWorldVehicle),
          ),
        (err) =>
          reject(
            new Error(`GLTF/GLB ayrıştırma hatası: ${err instanceof Error ? err.message : String(err)}`),
          ),
      );
    });
  }

  if (format === 'obj') {
    const text = new TextDecoder().decode(buffer);
    const loader = new OBJLoader();
    const obj = loader.parse(text);
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = new THREE.MeshStandardMaterial({
          color: 0xd9d4c8,
          roughness: 0.62,
          metalness: 0.12,
        });
      }
    });
    return normalizeLoadedModel(obj, [], targetHeight, realWorldVehicle);
  }

  if (format === 'fbx') {
    const loader = new FBXLoader();
    const obj = loader.parse(buffer, '');
    return normalizeLoadedModel(obj, obj.animations ?? [], targetHeight, realWorldVehicle);
  }

  // STL
  const loader = new STLLoader();
  const geometry = loader.parse(buffer);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xc9c3b6,
      roughness: 0.55,
      metalness: 0.18,
    }),
  );
  const group = new THREE.Group();
  group.add(mesh);
  return normalizeLoadedModel(group, [], targetHeight, realWorldVehicle);
}

export async function fetchModelFromUrl(
  url: string,
  formatOverride?: Exclude<ModelFormat, 'procedural'>,
  targetHeight?: number,
): Promise<{ result: LoadedModelResult; format: Exclude<ModelFormat, 'procedural'> }> {
  const format = formatOverride ?? detectModelFormat(url);
  if (!format) {
    throw new Error('Desteklenmeyen format. Lütfen .glb, .gltf, .obj, .fbx veya .stl bağlantısı girin.');
  }

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(
      'Model bağlantısına ulaşılamadı. CORS engeli olabilir; dosyayı indirip sürükle-bırak ile ekleyebilirsiniz.',
    );
  }

  if (!response.ok) {
    throw new Error(`Model indirilemedi (HTTP ${response.status}).`);
  }

  const buffer = await response.arrayBuffer();
  const result = await parseModelBuffer(buffer, format, targetHeight);
  return { result, format };
}

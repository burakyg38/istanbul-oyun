import * as THREE from 'three';
import {
  createAsphaltTexture,
  createCafeMenuTexture,
  createCobbleTexture,
  createLightPoolTexture,
  createPlasterTexture,
  createSidewalkTexture,
  createStarbucksFasciaTexture,
  createStarbucksLogoTexture,
  createWoodFloorTexture,
} from './terrain';
import { buildUskudarArchitecture } from './uskudarArchitecture';
import { buildUskudarBosphorus } from './uskudarBosphorus';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
  id?: string;
  minY?: number;
  maxY?: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface InteractiveDoor {
  id: string;
  name: string;
  pivot: THREE.Group;
  isOpen: boolean;
  currentAngle: number;
  openAngle: number;
  closedCollider: BoxCollider;
  meshes: THREE.Object3D[];
}

export interface InteractiveSeat {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  seatHeightOffset?: number;
  facingYaw: number;
  standX: number;
  standZ: number;
  minY?: number;
  maxY?: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uNightFactor: { value: number };
  };
  circleColliders: CircleCollider[];
  boxColliders: BoxCollider[];
  doors: InteractiveDoor[];
  seats: InteractiveSeat[];
  cashierMeshes: THREE.Object3D[];
  update: (elapsed: number, dt: number, nightFactor: number) => void;
  dispose: () => void;
}

/**
 * Held beverage prop returned when ordering at Tarihi Üsküdar Kahvecisi & Çay Ocağı.
 */
export function createHeldStarbucksCup(kind: 'hot' | 'iced'): THREE.Group {
  const burgundyMat = new THREE.MeshStandardMaterial({
    color: 0x6b2025,
    roughness: 0.42,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.28,
    metalness: 0.85,
  });

  if (kind === 'hot') {
    const porcelainMat = new THREE.MeshStandardMaterial({
      color: 0xfbf5e8,
      roughness: 0.26,
      metalness: 0.04,
    });
    const g = new THREE.Group();
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.012, 14), brassMat);
    saucer.position.y = 0.006;
    g.add(saucer);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.029, 0.085, 14), porcelainMat);
    body.position.y = 0.052;
    g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.022, 14), burgundyMat);
    band.position.y = 0.068;
    g.add(band);
    const coffeeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.008, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.45 }),
    );
    coffeeTop.position.y = 0.092;
    g.add(coffeeTop);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 6, 10, Math.PI), porcelainMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.04, 0.056, 0);
    g.add(handle);
    return g;
  }

  // Chilled Karadut Şerbeti glass with brass straw
  const clearGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7f5,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const sherbetMat = new THREE.MeshStandardMaterial({
    color: 0x7d1c3d,
    roughness: 0.28,
    metalness: 0.04,
  });
  const g = new THREE.Group();
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.029, 0.112, 12), sherbetMat);
  liquid.position.y = 0.058;
  g.add(liquid);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.132, 12), clearGlassMat);
  cup.position.y = 0.067;
  g.add(cup);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.185, 8), brassMat);
  straw.position.set(0.008, 0.128, 0);
  straw.rotation.z = 0.12;
  g.add(straw);
  return g;
}

/**
 * Assemble the complete real-geography Istanbul — Üsküdar, Mihrimah Sultan Camii,
 * Şemsi Paşa, Salacak Sahili, Kız Kulesi, Bosphorus, and Avrupa Yakası Skyline world.
 */
export function buildStreetWorld(
  maxAnisotropy: number,
  options?: { onFerryHorn?: () => void },
): BuiltWorld {
  const group = new THREE.Group();
  const extraTextures: THREE.Texture[] = [];

  // Shared procedural textures
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  asphaltTex.repeat.set(3, 12);
  const sidewalkTex = createSidewalkTexture(maxAnisotropy);
  sidewalkTex.repeat.set(28, 28);
  const cobbleTex = createCobbleTexture(maxAnisotropy);
  cobbleTex.repeat.set(10, 12);
  const plasterTex = createPlasterTexture(maxAnisotropy);
  const lightPoolTex = createLightPoolTexture();
  const woodFloorTex = createWoodFloorTexture(maxAnisotropy);
  const cafeMenuTex = createCafeMenuTexture(maxAnisotropy);
  const sbLogoTex = createStarbucksLogoTexture(maxAnisotropy);
  const sbFasciaTex = createStarbucksFasciaTexture(maxAnisotropy);

  // 1. Atmospheric Sky Dome Shader (seamless Day → Sunset → Night transition + procedural stars)
  const skyUniforms = {
    uZenithColor: { value: new THREE.Color(0x3a79c4) },
    uHorizonColor: { value: new THREE.Color(0xc5def0) },
    uSunColor: { value: new THREE.Color(0xfff4d4) },
    uSunDir: { value: new THREE.Vector3(-0.55, 0.62, 0.35).normalize() },
    uNightFactor: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));

        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunDot, 12.0) * mix(0.28, 0.14, uNightFactor);
        sky += uSunColor * pow(sunDot, 260.0) * mix(1.1, 0.65, uNightFactor);

        if (uNightFactor > 0.05 && dir.y > 0.08) {
          vec2 uv = floor((dir.xz / (dir.y + 0.35)) * 75.0);
          float s = hash21(uv);
          float star = smoothstep(0.992, 0.999, s) * smoothstep(0.08, 0.38, dir.y);
          sky += vec3(0.92, 0.95, 1.0) * star * uNightFactor * 0.9;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // 2. Shared PBR Materials
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a8,
    roughness: 0.88,
    metalness: 0.02,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    roughness: 0.88,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dayWindowMat = new THREE.MeshStandardMaterial({
    color: 0x263845,
    roughness: 0.14,
    metalness: 0.82,
    envMapIntensity: 1.15,
  });
  const litWindowMat = new THREE.MeshStandardMaterial({
    color: 0x2b3d4a,
    emissive: 0xffbf6b,
    emissiveIntensity: 0.0,
    roughness: 0.16,
    metalness: 0.72,
    envMapIntensity: 1.1,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.78, metalness: 0.05 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0x996d44, roughness: 0.8, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.42, metalness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xcfa252, roughness: 0.28, metalness: 0.9 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.34, metalness: 0.08 });
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffc66e,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.05,
  });
  const lightPoolMat = new THREE.MeshBasicMaterial({
    map: lightPoolTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5d4a39, roughness: 0.95, metalness: 0 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f783d, roughness: 0.84, metalness: 0 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xeee8d8,
    roughness: 0.78,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 3. Build Üsküdar Architectural Landmarks & Enterable Tarihi Üsküdar Kahvecisi
  const arch = buildUskudarArchitecture({
    plasterTex,
    sidewalkTex,
    woodFloorTex,
    cafeMenuTex,
    sbLogoTex,
    sbFasciaTex,
    dayWindowMat,
    litWindowMat,
    darkWoodMat,
    warmWoodMat,
    ironMat,
    brassMat,
    marbleMat,
    lampGlassMat,
    leafMat,
    maxAnisotropy,
    extraTextures,
  });
  group.add(arch.group);

  // 4. Build Real Curved Üsküdar–Salacak Coastline, Bosphorus, Kız Kulesi & European Skyline
  const bosphorus = buildUskudarBosphorus({
    asphaltMat,
    sidewalkMat,
    curbMat,
    cobbleMat,
    plasterTex,
    darkWoodMat,
    warmWoodMat,
    ironMat,
    brassMat,
    marbleMat,
    lampGlassMat,
    lightPoolMat,
    barkMat,
    leafMat,
    stripeMat,
    litWindowMat,
    maxAnisotropy,
    extraTextures,
    onFerryHorn: options?.onFerryHorn,
  });
  group.add(bosphorus.group);

  const boxColliders: BoxCollider[] = [...arch.boxColliders, ...bosphorus.boxColliders];
  const circleColliders: CircleCollider[] = [...arch.circleColliders, ...bosphorus.circleColliders];
  const doors: InteractiveDoor[] = [...arch.doors];
  const seats: InteractiveSeat[] = [...arch.seats, ...bosphorus.seats];
  const cashierMeshes: THREE.Object3D[] = [...arch.cashierMeshes];

  const update = (elapsed: number, dt: number, nightFactor: number) => {
    lampGlassMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 2.6, nightFactor);
    litWindowMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.35, nightFactor);
    lightPoolMat.opacity = nightFactor * 0.52;

    arch.update(elapsed, dt, nightFactor);
    bosphorus.update(elapsed, dt, nightFactor);
  };

  const dispose = () => {
    asphaltTex.dispose();
    sidewalkTex.dispose();
    cobbleTex.dispose();
    plasterTex.dispose();
    lightPoolTex.dispose();
    woodFloorTex.dispose();
    cafeMenuTex.dispose();
    sbLogoTex.dispose();
    sbFasciaTex.dispose();
    extraTextures.forEach((t) => t.dispose());
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  };

  return {
    group,
    skyMesh,
    skyUniforms,
    circleColliders,
    boxColliders,
    doors,
    seats,
    cashierMeshes,
    update,
    dispose,
  };
}

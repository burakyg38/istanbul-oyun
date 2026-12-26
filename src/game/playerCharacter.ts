import * as THREE from 'three';
import type { HeldDrinkInfo } from '../types/scene';
import { createHeldStarbucksCup } from './worldBuilder';

/** Exact 1:1 metric stature constants (1 Three.js unit = 1 meter). */
export const PLAYER_HEIGHT = 1.7;
export const PLAYER_EYE_HEIGHT = 1.58;
export const PLAYER_CROUCH_EYE_HEIGHT = 1.12;
export const DRIVER_SEATED_CROWN_HEIGHT = 0.9;

/**
 * Modular character appearance config.
 * Ships with a single ready-made young male street outfit now,
 * and allows future hair/outfit/accessory customization without rebuilding the rig.
 */
export interface CharacterAppearance {
  hoodieColor: number;
  hoodieTrimColor: number;
  hoodieDrawstringColor: number;
  undershirtColor: number;
  jeansColor: number;
  beltColor: number;
  sneakerMainColor: number;
  sneakerAccentColor: number;
  sneakerSoleColor: number;
  skinColor: number;
  hairColor: number;
}

export const DEFAULT_STREET_APPEARANCE: CharacterAppearance = {
  hoodieColor: 0x2f3e3a, // Deep urban sage-charcoal hoodie
  hoodieTrimColor: 0x222d2a, // Slightly darker ribbed hem & cuffs
  hoodieDrawstringColor: 0xeae4d6, // Warm cream drawstrings
  undershirtColor: 0xefece4, // Clean layered off-white tee peek
  jeansColor: 0x2c425b, // Classic indigo denim
  beltColor: 0x231d19, // Matte dark leather belt
  sneakerMainColor: 0x23272b, // Slate-black sneaker upper
  sneakerAccentColor: 0xe2a44f, // Warm amber street accent stripe
  sneakerSoleColor: 0xf2efe7, // Clean cream rubber sole
  skinColor: 0xe0b592, // Natural warm skin tone
  hairColor: 0x241c17, // Deep espresso brown hair
};

export type CharacterPosture = 'standing' | 'sitting' | 'driving';

export interface CharacterAnimState {
  posture: CharacterPosture;
  horizSpeed: number;
  sprinting: boolean;
  crouching: boolean;
  grounded: boolean;
  verticalVel: number;
  turnRate: number; // rad/s signed character turn rate for banking lean & cloth sway
  slideProgress: number; // 0 = none, 0..1 = sprint slide
  rollProgress: number; // 0 = none, 0..1 = parkour forward roll
  landingImpact: number; // 0 = none, 0..1 = impulse applied on touchdown
  onStairs: boolean;
  stairClimbingUp: boolean;
  hasDrink: boolean;
  sipProgress: number; // 0 = idle, 0..1 = raise cup to mouth and sip
  waveProgress: number; // 0 = idle, 0..1 = friendly overhead wave
  steerAngle: number; // front wheel steer angle (rad) while driving
  lookYawDelta: number; // camera yaw minus character yaw (rad)
  lookPitch: number; // camera pitch (rad)
  elapsed: number;
}

export interface CharacterAnimEvents {
  footstep: boolean;
  stepFoot: 'left' | 'right' | null;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

/** Procedural heather cotton fleece texture for the hoodie */
function createHoodieTexture(hexColor: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle knit weave + heather speckles
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.022)';
    ctx.fillRect(x, 0, 1, 128);
  }
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const px = Math.floor(rand() * 128);
    const py = Math.floor(rand() * 128);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(px, py, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/** Procedural diagonal indigo denim twill texture for the jeans */
function createDenimTexture(hexColor: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 128, 128);

  // Diagonal denim twill lines
  ctx.strokeStyle = 'rgba(220,235,255,0.075)';
  ctx.lineWidth = 1;
  for (let i = -128; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(10,16,28,0.08)';
  for (let i = -128; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 130, 128);
    ctx.stroke();
  }

  // Subtle vertical denim warp fade
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.07)');
  grad.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 2.5);
  return tex;
}

/**
 * Articulated multi-part 3D street character (exact 1.70 m tall, bottom-center pivot at y = 0).
 * Local +Z is forward, +Y is up, +X is character's left, -X is character's right.
 */
export class PlayerCharacter {
  public readonly root = new THREE.Group();
  public readonly appearance: CharacterAppearance;

  private readonly bodyRollPivot = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly neck = new THREE.Group();
  private readonly head = new THREE.Group();

  private readonly leftCordPivot = new THREE.Group();
  private readonly rightCordPivot = new THREE.Group();
  private readonly leftLid: THREE.Mesh;
  private readonly rightLid: THREE.Mesh;
  private readonly leftBrow: THREE.Mesh;
  private readonly rightBrow: THREE.Mesh;

  private readonly leftShoulder = new THREE.Group();
  private readonly leftElbow = new THREE.Group();
  private readonly leftWrist = new THREE.Group();
  private readonly rightShoulder = new THREE.Group();
  private readonly rightElbow = new THREE.Group();
  private readonly rightWrist = new THREE.Group();
  private readonly rightHandCupAnchor = new THREE.Group();

  private readonly leftHip = new THREE.Group();
  private readonly leftKnee = new THREE.Group();
  private readonly leftAnkle = new THREE.Group();
  private readonly rightHip = new THREE.Group();
  private readonly rightKnee = new THREE.Group();
  private readonly rightAnkle = new THREE.Group();

  private readonly contactShadow: THREE.Mesh;
  private readonly proceduralTextures: THREE.Texture[] = [];
  private heldCupMesh: THREE.Group | null = null;
  private heldCupKind: 'hot' | 'iced' | null = null;

  // Procedural animation state
  private walkPhase = 0;
  private lastStepIndex = 0;
  private wasGrounded = true;
  private landingBounce = 0;
  private landingVelocity = 0;
  private prevHorizSpeed = 0;
  private cordSwingX = 0;
  private cordSwingZ = 0;
  private cordVelX = 0;
  private cordVelZ = 0;
  private blinkTimer = 3.2;
  private blinkAmount = 0;
  private idleTime = 0;

  constructor(
    contactShadowTex: THREE.CanvasTexture,
    appearance: CharacterAppearance = DEFAULT_STREET_APPEARANCE,
  ) {
    this.appearance = { ...appearance };
    this.root.rotation.order = 'YXZ';

    const hoodieTex = createHoodieTexture(this.appearance.hoodieColor);
    const denimTex = createDenimTexture(this.appearance.jeansColor);
    this.proceduralTextures.push(hoodieTex, denimTex);

    const hoodieMat = new THREE.MeshStandardMaterial({
      map: hoodieTex,
      roughness: 0.88,
      metalness: 0.02,
    });
    const hoodieTrimMat = new THREE.MeshStandardMaterial({
      color: this.appearance.hoodieTrimColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const undershirtMat = new THREE.MeshStandardMaterial({
      color: this.appearance.undershirtColor,
      roughness: 0.84,
      metalness: 0.01,
    });
    const stringMat = new THREE.MeshStandardMaterial({
      color: this.appearance.hoodieDrawstringColor,
      roughness: 0.72,
    });
    const jeansMat = new THREE.MeshStandardMaterial({
      map: denimTex,
      roughness: 0.82,
      metalness: 0.04,
    });
    const jeansCuffMat = new THREE.MeshStandardMaterial({
      color: 0x3b536e,
      roughness: 0.86,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: this.appearance.beltColor,
      roughness: 0.54,
      metalness: 0.08,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xc2c7cd,
      roughness: 0.24,
      metalness: 0.86,
    });
    const watchStrapMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e21,
      roughness: 0.45,
      metalness: 0.25,
    });
    const watchFaceMat = new THREE.MeshStandardMaterial({
      color: 0x121820,
      roughness: 0.14,
      metalness: 0.55,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: this.appearance.skinColor,
      roughness: 0.62,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: this.appearance.hairColor,
      roughness: 0.8,
      metalness: 0.05,
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8f6f2,
      roughness: 0.2,
    });
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x36241a,
      roughness: 0.14,
      metalness: 0.12,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x111315,
      roughness: 0.1,
      metalness: 0.15,
    });
    const mouthMat = new THREE.MeshStandardMaterial({
      color: 0xb0725c,
      roughness: 0.68,
    });
    const sneakerMainMat = new THREE.MeshStandardMaterial({
      color: this.appearance.sneakerMainColor,
      roughness: 0.66,
      metalness: 0.06,
    });
    const sneakerMeshMat = new THREE.MeshStandardMaterial({
      color: 0x31373d,
      roughness: 0.82,
      metalness: 0.04,
    });
    const sneakerAccentMat = new THREE.MeshStandardMaterial({
      color: this.appearance.sneakerAccentColor,
      roughness: 0.46,
      metalness: 0.08,
    });
    const sneakerSoleMat = new THREE.MeshStandardMaterial({
      color: this.appearance.sneakerSoleColor,
      roughness: 0.44,
      metalness: 0.02,
    });
    const soleTreadMat = new THREE.MeshStandardMaterial({
      color: 0x26292d,
      roughness: 0.85,
    });

    // Soft grounded contact shadow beneath character feet
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.88),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.46,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.022;
    this.root.add(this.contactShadow);

    // Body roll pivot centered around torso center of mass (used during athletic parkour roll)
    this.bodyRollPivot.position.set(0, 0.85, 0);
    this.root.add(this.bodyRollPivot);

    // --- HIPS / PELVIS (standing world y = 0.850 -> exact 50% of 1.70 m height) ---
    this.hips.position.set(0, 0, 0);
    this.bodyRollPivot.add(this.hips);

    const pelvisCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.16, 0.135, 14),
      jeansMat,
    );
    pelvisCore.scale.set(1.06, 1, 0.64);
    pelvisCore.position.set(0, -0.01, 0);
    pelvisCore.castShadow = true;
    pelvisCore.receiveShadow = true;
    this.hips.add(pelvisCore);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.036, 14), beltMat);
    belt.scale.set(1.06, 1, 0.66);
    belt.position.set(0, 0.048, 0);
    this.hips.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.038, 0.016), metalMat);
    buckle.position.set(0, 0.048, 0.105);
    this.hips.add(buckle);

    // --- LOWER SPINE / WAIST (y = 0.850 + 0.055 = 0.905) ---
    this.spine.position.set(0, 0.055, 0);
    this.hips.add(this.spine);

    // Layered white streetwear tee peeking neatly under the hoodie hem
    const teePeek = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.174, 0.034, 14),
      undershirtMat,
    );
    teePeek.scale.set(1.05, 1, 0.66);
    teePeek.position.set(0, 0.002, 0);
    teePeek.castShadow = true;
    this.spine.add(teePeek);

    const hoodieHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.172, 0.168, 0.064, 14),
      hoodieTrimMat,
    );
    hoodieHem.scale.set(1.06, 1, 0.68);
    hoodieHem.position.set(0, 0.042, 0);
    hoodieHem.castShadow = true;
    this.spine.add(hoodieHem);

    const lowerTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.178, 0.172, 0.165, 14),
      hoodieMat,
    );
    lowerTorso.scale.set(1.06, 1, 0.66);
    lowerTorso.position.set(0, 0.145, 0);
    lowerTorso.castShadow = true;
    lowerTorso.receiveShadow = true;
    this.spine.add(lowerTorso);

    // Kangaroo pocket with contoured top seam
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.242, 0.125, 0.028), hoodieTrimMat);
    pocket.position.set(0, 0.132, 0.112);
    pocket.castShadow = true;
    this.spine.add(pocket);

    const pocketLip = new THREE.Mesh(new THREE.BoxGeometry(0.212, 0.013, 0.012), hoodieMat);
    pocketLip.position.set(0, 0.193, 0.124);
    this.spine.add(pocketLip);

    // --- UPPER CHEST (y = 0.905 + 0.195 = 1.100, neck at +0.300 -> exact 1.400) ---
    this.chest.position.set(0, 0.195, 0);
    this.spine.add(this.chest);

    const chestUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.194, 0.176, 0.255, 16),
      hoodieMat,
    );
    chestUpper.scale.set(1.08, 1, 0.64);
    chestUpper.position.set(0, 0.125, 0);
    chestUpper.castShadow = true;
    chestUpper.receiveShadow = true;
    this.chest.add(chestUpper);

    const shoulderYoke = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.098, 0.25, 8, 14),
      hoodieMat,
    );
    shoulderYoke.rotation.z = Math.PI / 2;
    shoulderYoke.scale.set(1, 1, 0.92);
    shoulderYoke.position.set(0, 0.228, 0);
    shoulderYoke.castShadow = true;
    this.chest.add(shoulderYoke);

    // Subtle white tee crew collar inside hoodie opening
    const teeCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.015, 8, 14),
      undershirtMat,
    );
    teeCollar.rotation.x = Math.PI * 0.48;
    teeCollar.position.set(0, 0.285, 0.01);
    this.chest.add(teeCollar);

    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.032, 10, 18),
      hoodieTrimMat,
    );
    collarRing.rotation.x = Math.PI * 0.44;
    collarRing.position.set(0, 0.292, -0.012);
    collarRing.castShadow = true;
    this.chest.add(collarRing);

    // Sculpted double-layer draped hood at back of shoulders
    const drapedHoodOuter = new THREE.Mesh(new THREE.SphereGeometry(0.126, 14, 12), hoodieMat);
    drapedHoodOuter.scale.set(1.14, 0.58, 0.94);
    drapedHoodOuter.position.set(0, 0.252, -0.106);
    drapedHoodOuter.castShadow = true;
    this.chest.add(drapedHoodOuter);

    const drapedHoodInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.022, 8, 16, Math.PI * 1.15),
      hoodieTrimMat,
    );
    drapedHoodInner.rotation.set(Math.PI * 0.35, 0, Math.PI * 0.92);
    drapedHoodInner.position.set(0, 0.268, -0.084);
    this.chest.add(drapedHoodInner);

    // Dynamic physics-swaying hoodie drawstrings
    const buildCord = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.272, 0.112);
      this.chest.add(pivot);

      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0025, 6, 10), metalMat);
      pivot.add(eyelet);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0048, 0.155, 6), stringMat);
      cord.position.set(0, -0.078, 0.004);
      pivot.add(cord);

      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.022, 6), metalMat);
      aglet.position.set(0, -0.16, 0.004);
      pivot.add(aglet);
    };
    buildCord(this.leftCordPivot, 0.04);
    buildCord(this.rightCordPivot, -0.04);

    // --- NECK & HEAD (neck at 1.400, head at 1.468, eyes at 1.580, crown at 1.700 exact) ---
    this.neck.position.set(0, 0.3, 0);
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.055, 0.088, 12), skinMat);
    neckMesh.position.y = 0.028;
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    this.head.position.set(0, 0.068, 0);
    this.neck.add(this.head);

    // Sculpted head: upper cranium + tapered lower jaw/chin
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.104, 18, 14), skinMat);
    cranium.scale.set(0.92, 1.04, 0.97);
    cranium.position.set(0, 0.112, -0.002);
    cranium.castShadow = true;
    cranium.receiveShadow = true;
    this.head.add(cranium);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.076, 14, 10), skinMat);
    jaw.scale.set(0.94, 0.88, 0.96);
    jaw.position.set(0, 0.066, 0.02);
    jaw.castShadow = true;
    this.head.add(jaw);

    for (const sx of [-0.096, 0.096]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
      ear.scale.set(0.5, 1.12, 0.84);
      ear.position.set(sx, 0.104, -0.006);
      this.head.add(ear);
    }

    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.02, 4, 8), skinMat);
    noseBridge.position.set(0, 0.096, 0.102);
    noseBridge.rotation.x = -0.22;
    this.head.add(noseBridge);

    // Expressive eyes with iris, specular pupil, animated blink lids & brows
    const buildEye = (sx: number): { lid: THREE.Mesh; brow: THREE.Mesh } => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 12, 8), eyeWhiteMat);
      sclera.scale.set(1.16, 0.86, 0.56);
      sclera.position.set(sx, 0.114, 0.093);
      this.head.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 10, 8), irisMat);
      iris.scale.set(1.0, 1.0, 0.55);
      iris.position.set(sx, 0.114, 0.099);
      this.head.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 8, 6), pupilMat);
      pupil.position.set(sx, 0.114, 0.103);
      this.head.add(pupil);

      // Eyelid shell sits slightly in front of sclera and scales Y from 0.05 (open) to 1.05 (closed)
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0156, 10, 8), skinMat);
      lid.scale.set(1.18, 0.08, 0.62);
      lid.position.set(sx, 0.124, 0.095);
      this.head.add(lid);

      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.026, 4, 6), hairMat);
      brow.rotation.z = Math.PI / 2 + (sx > 0 ? 0.08 : -0.08);
      brow.position.set(sx, 0.138, 0.097);
      this.head.add(brow);

      return { lid, brow };
    };
    const leftEye = buildEye(0.036);
    const rightEye = buildEye(-0.036);
    this.leftLid = leftEye.lid;
    this.rightLid = rightEye.lid;
    this.leftBrow = leftEye.brow;
    this.rightBrow = rightEye.brow;

    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.03, 4, 6), mouthMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, 0.06, 0.095);
    this.head.add(mouth);

    // Layered sculpted modern short hair (crown top exact y = 1.468 + 0.232 = 1.700 m)
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.111, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairCrown.scale.set(0.97, 1.04, 1.02);
    hairCrown.position.set(0, 0.116, -0.01);
    hairCrown.castShadow = true;
    this.head.add(hairCrown);

    // Swept layered front hair tufts (softer silhouette than a single box)
    const quiffMain = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.085, 6, 10), hairMat);
    quiffMain.rotation.set(-0.24, -0.14, Math.PI * 0.46);
    quiffMain.position.set(0.012, 0.204, 0.044);
    quiffMain.castShadow = true;
    this.head.add(quiffMain);

    const quiffSide = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.062, 6, 8), hairMat);
    quiffSide.rotation.set(-0.12, 0.2, Math.PI * 0.56);
    quiffSide.position.set(-0.042, 0.194, 0.052);
    quiffSide.castShadow = true;
    this.head.add(quiffSide);

    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.11, 12), hairMat);
    hairBack.scale.set(0.95, 1, 0.55);
    hairBack.position.set(0, 0.104, -0.072);
    hairBack.castShadow = true;
    this.head.add(hairBack);

    for (const sx of [-0.092, 0.092]) {
      const sideFade = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 4, 8), hairMat);
      sideFade.scale.set(0.75, 1, 1.4);
      sideFade.position.set(sx, 0.136, -0.015);
      this.head.add(sideFade);
    }

    // --- ARTICULATED ARMS WITH WRISTS & SCULPTED HANDS ---
    const buildArm = (
      shoulderPivot: THREE.Group,
      elbowPivot: THREE.Group,
      wristPivot: THREE.Group,
      side: 1 | -1,
      attachCupAnchor: boolean,
    ) => {
      // Attached to upper chest (+X = character LEFT, -X = character RIGHT)
      shoulderPivot.position.set(side * 0.22, 0.23, 0);
      this.chest.add(shoulderPivot);

      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), hoodieMat);
      shoulderCap.castShadow = true;
      shoulderPivot.add(shoulderCap);

      const upperArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.045, 0.245, 12),
        hoodieMat,
      );
      upperArm.position.y = -0.125;
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      elbowPivot.position.set(0, -0.245, 0);
      shoulderPivot.add(elbowPivot);

      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), hoodieMat);
      elbowPivot.add(elbowJoint);

      const forearmSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.038, 0.2, 12),
        hoodieMat,
      );
      forearmSleeve.position.y = -0.102;
      forearmSleeve.castShadow = true;
      elbowPivot.add(forearmSleeve);

      const wristCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.041, 0.036, 0.038, 12),
        hoodieTrimMat,
      );
      wristCuff.position.y = -0.21;
      elbowPivot.add(wristCuff);

      wristPivot.position.set(0, -0.232, 0);
      elbowPivot.add(wristPivot);

      // Matte urban wristwatch on left wrist
      if (side === 1) {
        const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 12), watchStrapMat);
        strap.position.y = -0.005;
        wristPivot.add(strap);

        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.01, 12), metalMat);
        bezel.rotation.z = Math.PI / 2;
        bezel.position.set(0.032, -0.005, 0.006);
        wristPivot.add(bezel);

        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 12), watchFaceMat);
        dial.rotation.z = Math.PI / 2;
        dial.position.set(0.033, -0.005, 0.006);
        wristPivot.add(dial);
      }

      // Contoured palm + tapered finger cluster + opposable thumb
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.056, 0.064), skinMat);
      palm.position.set(0, -0.03, 0.006);
      palm.castShadow = true;
      wristPivot.add(palm);

      const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.034, 4, 8), skinMat);
      fingers.scale.set(0.82, 1, 1.35);
      fingers.position.set(0, -0.072, 0.012);
      fingers.rotation.x = 0.14;
      fingers.castShadow = true;
      wristPivot.add(fingers);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 4, 6), skinMat);
      thumb.position.set(side * -0.024, -0.032, 0.032);
      thumb.rotation.set(-0.42, 0, side * 0.25);
      wristPivot.add(thumb);

      if (attachCupAnchor) {
        this.rightHandCupAnchor.position.set(0, -0.052, 0.05);
        this.rightHandCupAnchor.rotation.set(Math.PI * 0.44, 0, 0);
        wristPivot.add(this.rightHandCupAnchor);
      }
    };

    buildArm(this.leftShoulder, this.leftElbow, this.leftWrist, 1, false);
    buildArm(this.rightShoulder, this.rightElbow, this.rightWrist, -1, true);

    // --- ARTICULATED LEGS (total drop 0.02 + 0.39 + 0.365 + 0.075 = 0.850 = hips world y) ---
    const buildLeg = (
      hipPivot: THREE.Group,
      kneePivot: THREE.Group,
      anklePivot: THREE.Group,
      side: 1 | -1,
    ) => {
      hipPivot.position.set(side * 0.094, -0.02, 0);
      this.hips.add(hipPivot);

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.062, 0.39, 12),
        jeansMat,
      );
      thigh.position.y = -0.195;
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      hipPivot.add(thigh);

      kneePivot.position.set(0, -0.39, 0);
      hipPivot.add(kneePivot);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.061, 10, 8), jeansMat);
      kneePivot.add(kneeCap);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.049, 0.355, 12),
        jeansMat,
      );
      calf.position.y = -0.178;
      calf.castShadow = true;
      calf.receiveShadow = true;
      kneePivot.add(calf);

      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.054, 0.054, 0.036, 12),
        jeansCuffMat,
      );
      cuff.position.y = -0.346;
      kneePivot.add(cuff);

      anklePivot.position.set(0, -0.365, 0);
      kneePivot.add(anklePivot);

      // Multi-part sculpted street sneaker (EU 42: 25 cm long, bottom flush at y = -0.075)
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.008, 0.244), soleTreadMat);
      tread.position.set(0, -0.071, 0.04);
      anklePivot.add(tread);

      const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.024, 0.248), sneakerSoleMat);
      midsole.position.set(0, -0.055, 0.04);
      midsole.castShadow = true;
      midsole.receiveShadow = true;
      anklePivot.add(midsole);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.054, 0.2), sneakerMainMat);
      upper.position.set(0, -0.02, 0.028);
      upper.castShadow = true;
      anklePivot.add(upper);

      const heelCounter = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.058, 0.052), sneakerMeshMat);
      heelCounter.position.set(0, -0.018, -0.056);
      anklePivot.add(heelCounter);

      const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.02, 0.01), sneakerAccentMat);
      heelTab.position.set(0, 0.016, -0.076);
      heelTab.rotation.x = -0.35;
      anklePivot.add(heelTab);

      const toeBox = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 8), sneakerMainMat);
      toeBox.scale.set(1.0, 0.56, 1.16);
      toeBox.position.set(0, -0.032, 0.118);
      anklePivot.add(toeBox);

      const laceTongue = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.02, 0.088), sneakerMeshMat);
      laceTongue.position.set(0, 0.004, 0.058);
      laceTongue.rotation.x = 0.3;
      anklePivot.add(laceTongue);

      // Subtle lace bars across tongue
      for (let i = 0; i < 3; i++) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.005, 0.007), sneakerSoleMat);
        lace.position.set(0, 0.008 - i * 0.006, 0.038 + i * 0.024);
        anklePivot.add(lace);
      }

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.017, 0.114), sneakerAccentMat);
      stripe.position.set(side * 0.05, -0.024, 0.034);
      anklePivot.add(stripe);
    };

    buildLeg(this.leftHip, this.leftKnee, this.leftAnkle, 1);
    buildLeg(this.rightHip, this.rightKnee, this.rightAnkle, -1);
  }

  public setHeldDrink(drink: HeldDrinkInfo | null): void {
    const nextKind = drink ? drink.kind : null;
    if (nextKind === this.heldCupKind) return;

    if (this.heldCupMesh) {
      this.rightHandCupAnchor.remove(this.heldCupMesh);
      this.heldCupMesh.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.heldCupMesh = null;
    }

    this.heldCupKind = nextKind;
    if (nextKind) {
      // Exact 1:1 real-world Starbucks Grande cup (~14.5 cm tall)
      const cup = createHeldStarbucksCup(nextKind);
      cup.scale.setScalar(1.0);
      this.rightHandCupAnchor.add(cup);
      this.heldCupMesh = cup;
    }
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public update(state: CharacterAnimState, dt: number): CharacterAnimEvents {
    const {
      posture,
      horizSpeed,
      sprinting,
      crouching,
      grounded,
      verticalVel,
      turnRate,
      slideProgress,
      rollProgress,
      landingImpact,
      onStairs,
      stairClimbingUp,
      hasDrink,
      sipProgress,
      waveProgress,
      steerAngle,
      lookYawDelta,
      lookPitch,
      elapsed,
    } = state;

    const events: CharacterAnimEvents = { footstep: false, stepFoot: null };

    this.contactShadow.visible = posture === 'standing' && grounded;
    const shadowScale = slideProgress > 0 ? 1.35 : crouching ? 1.12 : 1.0;
    this.contactShadow.scale.setScalar(damp(this.contactShadow.scale.x, shadowScale, 12, dt));

    // Spring-damped landing absorption scaled by real fall impact
    if ((!this.wasGrounded && grounded && posture === 'standing') || landingImpact > 0.05) {
      const impulse = Math.max(landingImpact, 0.35);
      this.landingVelocity += impulse * 1.45;
      if (impulse > 0.65) {
        this.blinkTimer = 0; // Subtle reflex blink on heavy drop
      }
    }
    this.wasGrounded = grounded;
    const springF = -135 * this.landingBounce - 17 * this.landingVelocity;
    this.landingVelocity += springF * dt;
    this.landingBounce = THREE.MathUtils.clamp(this.landingBounce + this.landingVelocity * dt, -0.02, 0.22);

    // Natural periodic eye blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= -0.14) {
      this.blinkTimer = 2.6 + ((Math.sin(elapsed * 13.7) * 0.5 + 0.5) * 2.8);
    }
    const targetBlink = this.blinkTimer < 0 ? Math.sin((-this.blinkTimer / 0.14) * Math.PI) : 0;
    this.blinkAmount = damp(this.blinkAmount, targetBlink, 35, dt);
    const lidScaleY = 0.08 + this.blinkAmount * 0.96;
    const lidY = 0.124 - this.blinkAmount * 0.01;
    this.leftLid.scale.y = lidScaleY;
    this.rightLid.scale.y = lidScaleY;
    this.leftLid.position.y = lidY;
    this.rightLid.position.y = lidY;

    // Subtle eyebrow expressions
    const browHeight = waveProgress > 0 ? 0.142 : sprinting || crouching ? 0.135 : 0.138;
    const browTilt = sprinting ? 0.14 : crouching ? 0.12 : 0.08;
    this.leftBrow.position.y = damp(this.leftBrow.position.y, browHeight, 10, dt);
    this.rightBrow.position.y = damp(this.rightBrow.position.y, browHeight, 10, dt);
    this.leftBrow.rotation.z = damp(this.leftBrow.rotation.z, Math.PI / 2 + browTilt, 10, dt);
    this.rightBrow.rotation.z = damp(this.rightBrow.rotation.z, Math.PI / 2 - browTilt, 10, dt);

    // Track idle time for natural micro-glances
    if (posture === 'standing' && grounded && horizSpeed < 0.2 && slideProgress === 0 && rollProgress === 0) {
      this.idleTime += dt;
    } else {
      this.idleTime = 0;
    }

    // Target joint poses (relative to bodyRollPivot at y = 0.85)
    let bodyPivotY = 0.85;
    let bodyRollX = 0;
    let bodyRollZ = 0;

    let hipsY = 0; // offset from bodyRollPivot
    let hipsX = 0;
    let hipsZ = 0;
    let hipsRotY = 0;
    let hipsRotZ = 0;

    let spineX = 0;
    let spineY = 0;
    let spineZ = 0;
    let chestX = 0;
    let chestY = 0;
    let chestZ = 0;

    const idleLookOffset =
      this.idleTime > 2.2
        ? Math.sin(elapsed * 0.55) * 0.16 * THREE.MathUtils.clamp((this.idleTime - 2.2) / 1.5, 0, 1)
        : 0;
    let headX = THREE.MathUtils.clamp(-lookPitch * 0.45, -0.35, 0.35);
    let headY = THREE.MathUtils.clamp(lookYawDelta + idleLookOffset, -0.72, 0.72);
    let headZ = 0;

    let lHipX = 0;
    let lHipZ = 0;
    let lKneeX = 0;
    let lAnkleX = 0;
    let rHipX = 0;
    let rHipZ = 0;
    let rKneeX = 0;
    let rAnkleX = 0;

    let lShoulderX = 0;
    let lShoulderZ = 0.08;
    let lElbowX = -0.15;
    let lElbowZ = 0;
    let lWristX = 0;

    let rShoulderX = 0;
    let rShoulderZ = -0.08;
    let rElbowX = -0.15;
    let rElbowZ = 0;
    let rWristX = 0;

    let dampK = 15;

    if (posture === 'driving') {
      // Root sits directly on the driver's seat cushion surface (world hips y = 0.08, crown at +0.90 m).
      bodyPivotY = 0.08;
      hipsZ = -0.04;
      spineX = -0.14;
      chestX = -0.12;
      chestZ = THREE.MathUtils.clamp(steerAngle * 0.14, -0.08, 0.08);
      headY = THREE.MathUtils.clamp(steerAngle * 0.4, -0.28, 0.28);
      headX = 0.14;

      lHipX = -1.42;
      lKneeX = 1.05;
      lAnkleX = 0.25;
      rHipX = -1.38;
      rKneeX = 0.96;
      rAnkleX = 0.3;

      const wheelTurn = THREE.MathUtils.clamp(steerAngle * 0.95, -0.5, 0.5);
      lShoulderX = -0.96 - wheelTurn * 0.3;
      lShoulderZ = -0.12 + wheelTurn * 0.12;
      lElbowX = -0.56;

      rShoulderX = -0.96 + wheelTurn * 0.3;
      rShoulderZ = 0.12 + wheelTurn * 0.12;
      rElbowX = -0.56;
    } else if (posture === 'sitting') {
      const breath = Math.sin(elapsed * 1.9) * 0.006;
      bodyPivotY = 0.455 + breath;
      hipsZ = 0.02;
      spineX = -0.05;
      chestX = -0.03 + breath * 1.2;

      lHipX = -1.52;
      lHipZ = 0.04;
      lKneeX = 1.48;
      lAnkleX = 0.04;
      rHipX = -1.5;
      rHipZ = -0.04;
      rKneeX = 1.46;
      rAnkleX = 0.04;

      lShoulderX = -0.34;
      lShoulderZ = 0.12;
      lElbowX = -0.58;

      rShoulderX = -0.34;
      rShoulderZ = -0.12;
      rElbowX = -0.58;
    } else if (rollProgress > 0) {
      // Full 360° athletic parkour shoulder-roll!
      const p = THREE.MathUtils.clamp(rollProgress, 0, 1);
      const tuck = Math.sin(p * Math.PI);
      bodyPivotY = THREE.MathUtils.lerp(0.85, 0.46, tuck);
      bodyRollX = p * Math.PI * 2;
      bodyRollZ = tuck * 0.24; // Subtle shoulder-roll diagonal tilt

      spineX = tuck * 0.52;
      chestX = tuck * 0.48;
      headX = tuck * 0.5;
      headY = 0;

      lHipX = -1.45 * tuck;
      lKneeX = 2.05 * tuck;
      lAnkleX = 0.2 * tuck;
      rHipX = -1.25 * tuck;
      rKneeX = 1.9 * tuck;
      rAnkleX = 0.2 * tuck;

      lShoulderX = -1.15 * tuck;
      lShoulderZ = -0.18 * tuck;
      lElbowX = -1.35 * tuck;
      rShoulderX = -1.15 * tuck;
      rShoulderZ = 0.18 * tuck;
      rElbowX = -1.35 * tuck;
      dampK = 24;
    } else if (slideProgress > 0) {
      // Dynamic low athletic sprint-slide posture
      const p = THREE.MathUtils.clamp(slideProgress, 0, 1);
      const env = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5) * (1 - Math.max(0, (p - 0.72) / 0.28));
      bodyPivotY = THREE.MathUtils.lerp(0.85, 0.34, env);
      hipsZ = -0.08 * env;
      hipsRotY = 0.34 * env;

      spineX = -0.32 * env;
      chestX = -0.22 * env;
      chestY = -0.28 * env;
      chestZ = -0.12 * env;
      headX = 0.42 * env;
      headY = THREE.MathUtils.clamp(lookYawDelta * 0.5, -0.35, 0.35);

      // Lead right leg extended forward, trailing left leg tucked underneath
      rHipX = -1.22 * env;
      rKneeX = 0.24 * env;
      rAnkleX = -0.35 * env;

      lHipX = -0.45 * env;
      lHipZ = 0.26 * env;
      lKneeX = 1.78 * env;
      lAnkleX = 0.35 * env;

      // Left arm out back for low ground balance, right arm counter-balanced
      lShoulderX = 0.55 * env;
      lShoulderZ = 0.46 * env;
      lElbowX = -0.35 * env;

      rShoulderX = -0.62 * env;
      rShoulderZ = -0.38 * env;
      rElbowX = -0.78 * env;
      dampK = 19;
    } else if (!grounded) {
      const riseFactor = THREE.MathUtils.clamp(verticalVel / 6.4, -1, 1);
      const fallFactor = THREE.MathUtils.clamp(-verticalVel / 8.0, 0, 1);
      bodyPivotY = 0.87;
      spineX = 0.08 - riseFactor * 0.05;
      chestX = 0.06 - riseFactor * 0.04;

      // Athletic split-knee jump rise transitioning to landing-brace on descent
      lHipX = -0.58 * Math.max(0, riseFactor) - 0.32 * (1 - Math.max(0, riseFactor));
      lKneeX = 0.96 - fallFactor * 0.34;
      lAnkleX = 0.22 - fallFactor * 0.14;

      rHipX = 0.16 * Math.max(0, riseFactor) - 0.22 * fallFactor;
      rKneeX = 0.48 + fallFactor * 0.12;
      rAnkleX = 0.24 - fallFactor * 0.14;

      lShoulderX = -0.46 - riseFactor * 0.3;
      lShoulderZ = 0.3 + fallFactor * 0.22;
      lElbowX = -0.58;

      rShoulderX = -0.3 - riseFactor * 0.28;
      rShoulderZ = -0.3 - fallFactor * 0.22;
      rElbowX = -0.58;
      dampK = 13;
    } else if (horizSpeed > 0.2) {
      const speedNorm = THREE.MathUtils.clamp(horizSpeed / 4.6, 0.15, 1.85);
      const strideFreq = crouching
        ? 6.4 + speedNorm * 1.4
        : onStairs
          ? 7.9 + speedNorm * 2.1
          : sprinting
            ? 11.4
            : 7.4 + speedNorm * 1.5;

      this.walkPhase += dt * strideFreq;

      // Trigger exact footstep on every half-cycle zero-crossing (when planted foot bears weight)
      const stepIndex = Math.floor((this.walkPhase + Math.PI * 0.5) / Math.PI);
      if (stepIndex !== this.lastStepIndex) {
        this.lastStepIndex = stepIndex;
        events.footstep = true;
        events.stepFoot = stepIndex % 2 === 0 ? 'left' : 'right';
      }

      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);
      const doubleWave = Math.cos(this.walkPhase * 2);

      // Banking lean into sharp turns (real athletic cornering!)
      const turnBank = THREE.MathUtils.clamp(
        -turnRate * (sprinting ? 0.055 : 0.032) * Math.min(1.2, speedNorm),
        -0.18,
        0.18,
      );

      if (crouching) {
        bodyPivotY = 0.58 - this.landingBounce * 0.6 + Math.abs(c) * 0.018;
        hipsRotY = s * 0.08;
        spineX = 0.24;
        chestX = 0.16;
        chestY = -s * 0.08;
        chestZ = turnBank * 0.6;
        headX = THREE.MathUtils.clamp(-lookPitch * 0.45 - 0.26, -0.45, 0.35);

        const crouchSwing = 0.46;
        lHipX = -0.68 - s * crouchSwing;
        lKneeX = 1.05 + Math.max(0, -c) * 0.48;
        lAnkleX = -0.26 + s * 0.15;

        rHipX = -0.68 + s * crouchSwing;
        rKneeX = 1.05 + Math.max(0, c) * 0.48;
        rAnkleX = -0.26 - s * 0.15;

        lShoulderX = -0.15 + s * 0.32;
        lShoulderZ = 0.16;
        lElbowX = -0.68;

        rShoulderX = -0.15 - s * 0.32;
        rShoulderZ = -0.16;
        rElbowX = -0.68;
      } else if (onStairs) {
        const climbDir = stairClimbingUp ? 1 : 0.68;
        bodyPivotY = 0.84 - this.landingBounce + Math.abs(c) * 0.034;
        spineX = stairClimbingUp ? 0.12 : 0.05;
        chestX = stairClimbingUp ? 0.09 : 0.04;
        chestY = -s * 0.09;
        hipsRotY = s * 0.06;

        const lLift = Math.max(0, s);
        const rLift = Math.max(0, -s);
        lHipX = -0.2 - lLift * 0.88 * climbDir + rLift * 0.24;
        lKneeX = 0.18 + lLift * 1.18 * climbDir;
        lAnkleX = -lLift * 0.22;

        rHipX = -0.2 - rLift * 0.88 * climbDir + lLift * 0.24;
        rKneeX = 0.18 + rLift * 1.18 * climbDir;
        rAnkleX = -rLift * 0.22;

        lShoulderX = s * 0.46;
        lElbowX = -0.46 - Math.max(0, -s) * 0.34;
        rShoulderX = -s * 0.46;
        rElbowX = -0.46 - Math.max(0, s) * 0.34;
      } else {
        const legSwing = sprinting ? 0.88 : Math.min(0.62, 0.26 + speedNorm * 0.32);
        const armSwing = sprinting ? 0.92 : Math.min(0.54, 0.18 + speedNorm * 0.3);
        const bounceAmp = sprinting ? 0.044 : 0.024 * Math.min(1, speedNorm);

        bodyPivotY = 0.85 - this.landingBounce + Math.abs(c) * bounceAmp - (sprinting ? 0.028 : 0);
        // Subtle lateral pelvic sway toward weight-bearing foot + pelvic counter-twist
        hipsX = -s * (sprinting ? 0.022 : 0.016);
        hipsRotY = s * (sprinting ? 0.13 : 0.085);
        hipsRotZ = s * (sprinting ? 0.035 : 0.025) + turnBank * 0.45;

        // Contrapposto upper-body counter-rotation & athletic forward lean
        spineX = sprinting ? 0.12 : 0.035 * Math.min(1, speedNorm);
        chestX = sprinting ? 0.1 + doubleWave * 0.02 : 0.025 + doubleWave * 0.01;
        spineY = -s * (sprinting ? 0.08 : 0.045);
        chestY = -s * (sprinting ? 0.1 : 0.055);
        spineZ = turnBank * 0.55;
        chestZ = c * (sprinting ? 0.028 : 0.014) + turnBank * 0.7;

        // Realistic heel-strike -> stance roll -> toe-off leg & ankle cycle
        lHipX = -s * legSwing - (sprinting ? 0.08 : 0);
        lKneeX =
          Math.max(0, -c) * (sprinting ? 1.24 : 0.72) +
          Math.max(0, s) * 0.08 +
          (sprinting ? 0.15 : 0.06);
        lAnkleX = s * 0.22 - Math.max(0, -c) * 0.16;

        rHipX = s * legSwing - (sprinting ? 0.08 : 0);
        rKneeX =
          Math.max(0, c) * (sprinting ? 1.24 : 0.72) +
          Math.max(0, -s) * 0.08 +
          (sprinting ? 0.15 : 0.06);
        rAnkleX = -s * 0.22 - Math.max(0, c) * 0.16;

        // Expressive arm pump with natural wrist lag
        lShoulderX = s * armSwing;
        lShoulderZ = 0.08 + (sprinting ? 0.065 : 0);
        lElbowX = (sprinting ? -1.04 : -0.26) - Math.max(0, -s) * (sprinting ? 0.44 : 0.22);
        lWristX = -c * (sprinting ? 0.14 : 0.08);

        rShoulderX = -s * armSwing;
        rShoulderZ = -0.08 - (sprinting ? 0.065 : 0);
        rElbowX = (sprinting ? -1.04 : -0.26) - Math.max(0, s) * (sprinting ? 0.44 : 0.22);
        rWristX = c * (sprinting ? 0.14 : 0.08);
      }
    } else if (crouching) {
      // Stealthy crouched idle
      const breath = Math.sin(elapsed * 2.4);
      bodyPivotY = 0.56 - this.landingBounce * 0.6 + breath * 0.008;
      spineX = 0.26 + breath * 0.01;
      chestX = 0.16;
      headX = THREE.MathUtils.clamp(-lookPitch * 0.45 - 0.28, -0.45, 0.35);

      lHipX = -0.82;
      lHipZ = 0.08;
      lKneeX = 1.28;
      lAnkleX = -0.42;

      rHipX = -0.74;
      rHipZ = -0.08;
      rKneeX = 1.22;
      rAnkleX = -0.42;

      lShoulderX = -0.2;
      lShoulderZ = 0.16;
      lElbowX = -0.66;
      rShoulderX = -0.2;
      rShoulderZ = -0.16;
      rElbowX = -0.66;
    } else {
      // Natural relaxed standing idle with weight-shift contrapposto & landing bounce
      const breath = Math.sin(elapsed * 2.05);
      const weightShift = Math.sin(elapsed * 0.72);
      const bounceKnee = Math.max(0, this.landingBounce);

      bodyPivotY = 0.85 - bounceKnee + breath * 0.008;
      hipsX = weightShift * 0.016;
      hipsRotZ = -weightShift * 0.018;
      hipsRotY = weightShift * 0.03;

      spineX = 0.015 + breath * 0.01 + bounceKnee * 1.1;
      chestX = 0.01 + breath * 0.012;
      chestZ = weightShift * 0.016;

      lHipZ = 0.028;
      rHipZ = -0.028;
      lHipX = -bounceKnee * 2.4 + Math.max(0, weightShift) * 0.03;
      rHipX = -bounceKnee * 2.4 + Math.max(0, -weightShift) * 0.03;
      lKneeX = bounceKnee * 4.8 + Math.max(0, -weightShift) * 0.05;
      rKneeX = bounceKnee * 4.8 + Math.max(0, weightShift) * 0.05;
      lAnkleX = -bounceKnee * 2.2;
      rAnkleX = -bounceKnee * 2.2;

      lShoulderZ = 0.085 + breath * 0.012;
      rShoulderZ = -0.085 - breath * 0.012;
      lElbowX = -0.16 - bounceKnee * 1.2;
      rElbowX = -0.16 - bounceKnee * 1.2;
    }

    // --- SECONDARY PHYSICS: Hoodie drawstrings sway with inertia ---
    const accelFwd = THREE.MathUtils.clamp((horizSpeed - this.prevHorizSpeed) / Math.max(dt, 0.001), -12, 12);
    this.prevHorizSpeed = horizSpeed;
    const targetCordX = THREE.MathUtils.clamp(
      -accelFwd * 0.035 + (sprinting ? 0.22 : 0.04) - verticalVel * 0.045,
      -0.38,
      0.55,
    );
    const targetCordZ = THREE.MathUtils.clamp(turnRate * 0.08 + Math.sin(this.walkPhase) * (horizSpeed > 0.3 ? 0.08 : 0), -0.4, 0.4);
    this.cordVelX += (-72 * (this.cordSwingX - targetCordX) - 9.5 * this.cordVelX) * dt;
    this.cordVelZ += (-72 * (this.cordSwingZ - targetCordZ) - 9.5 * this.cordVelZ) * dt;
    this.cordSwingX = THREE.MathUtils.clamp(this.cordSwingX + this.cordVelX * dt, -0.45, 0.65);
    this.cordSwingZ = THREE.MathUtils.clamp(this.cordSwingZ + this.cordVelZ * dt, -0.48, 0.48);

    this.leftCordPivot.rotation.set(this.cordSwingX, 0, -0.05 + this.cordSwingZ);
    this.rightCordPivot.rotation.set(this.cordSwingX * 0.94, 0, 0.05 + this.cordSwingZ * 0.94);

    // --- OVERLAY 1: Holding & Sipping Starbucks Coffee (right arm) ---
    if (hasDrink && posture !== 'driving' && rollProgress === 0 && slideProgress === 0) {
      const carrySway = horizSpeed > 0.3 ? Math.sin(this.walkPhase) * 0.045 : 0;
      if (sipProgress > 0) {
        const sipCurve = Math.sin(THREE.MathUtils.clamp(sipProgress, 0, 1) * Math.PI);
        rShoulderX = THREE.MathUtils.lerp(-0.56, -1.24, sipCurve);
        rShoulderZ = THREE.MathUtils.lerp(-0.08, 0.22, sipCurve);
        rElbowX = THREE.MathUtils.lerp(-0.98, -1.46, sipCurve);
        rWristX = THREE.MathUtils.lerp(0, -0.26, sipCurve);
        headX = THREE.MathUtils.lerp(headX, -0.22, sipCurve * 0.85);
      } else {
        rShoulderX = -0.56 + carrySway;
        rShoulderZ = -0.09;
        rElbowX = -0.98;
        rElbowZ = 0;
        rWristX = 0;
      }
    }

    // --- OVERLAY 2: Friendly Waving Animation (G key) ---
    if (waveProgress > 0 && posture !== 'driving' && rollProgress === 0 && slideProgress === 0) {
      const env = Math.sin(THREE.MathUtils.clamp(waveProgress, 0, 1) * Math.PI);
      const waveOsc = Math.sin(waveProgress * Math.PI * 6.0) * 0.4 * env;
      if (hasDrink) {
        lShoulderX = THREE.MathUtils.lerp(lShoulderX, -0.28, env);
        lShoulderZ = THREE.MathUtils.lerp(lShoulderZ, 2.38 + waveOsc * 0.35, env);
        lElbowX = THREE.MathUtils.lerp(lElbowX, -0.22, env);
        lElbowZ = THREE.MathUtils.lerp(lElbowZ, -0.35 + waveOsc, env);
        headZ = THREE.MathUtils.lerp(headZ, -0.1, env);
      } else {
        rShoulderX = THREE.MathUtils.lerp(rShoulderX, -0.28, env);
        rShoulderZ = THREE.MathUtils.lerp(rShoulderZ, -2.38 - waveOsc * 0.35, env);
        rElbowX = THREE.MathUtils.lerp(rElbowX, -0.22, env);
        rElbowZ = THREE.MathUtils.lerp(rElbowZ, 0.35 - waveOsc, env);
        headZ = THREE.MathUtils.lerp(headZ, 0.1, env);
      }
    }

    // Apply silky-smooth exponential damping to all articulated joints
    this.bodyRollPivot.position.y = damp(this.bodyRollPivot.position.y, bodyPivotY, dampK, dt);
    if (rollProgress > 0) {
      // Exact continuous rotation through full 360° roll without shortest-arc snapping back
      this.bodyRollPivot.rotation.x = bodyRollX;
      this.bodyRollPivot.rotation.z = damp(this.bodyRollPivot.rotation.z, bodyRollZ, 18, dt);
    } else {
      // Normalize back to 0 cleanly after roll finishes
      if (this.bodyRollPivot.rotation.x > Math.PI) {
        this.bodyRollPivot.rotation.x -= Math.PI * 2;
      }
      this.bodyRollPivot.rotation.x = damp(this.bodyRollPivot.rotation.x, 0, 18, dt);
      this.bodyRollPivot.rotation.z = damp(this.bodyRollPivot.rotation.z, 0, 14, dt);
    }

    this.hips.position.x = damp(this.hips.position.x, hipsX, dampK, dt);
    this.hips.position.y = damp(this.hips.position.y, hipsY, dampK, dt);
    this.hips.position.z = damp(this.hips.position.z, hipsZ, dampK, dt);
    this.hips.rotation.y = damp(this.hips.rotation.y, hipsRotY, dampK, dt);
    this.hips.rotation.z = damp(this.hips.rotation.z, hipsRotZ, dampK, dt);

    this.spine.rotation.x = damp(this.spine.rotation.x, spineX, dampK, dt);
    this.spine.rotation.y = damp(this.spine.rotation.y, spineY, dampK, dt);
    this.spine.rotation.z = damp(this.spine.rotation.z, spineZ, dampK, dt);

    this.chest.rotation.x = damp(this.chest.rotation.x, chestX, dampK, dt);
    this.chest.rotation.y = damp(this.chest.rotation.y, chestY, dampK, dt);
    this.chest.rotation.z = damp(this.chest.rotation.z, chestZ, dampK, dt);

    this.head.rotation.x = damp(this.head.rotation.x, headX, 12, dt);
    this.head.rotation.y = damp(this.head.rotation.y, headY, 12, dt);
    this.head.rotation.z = damp(this.head.rotation.z, headZ, 12, dt);

    this.leftHip.rotation.x = damp(this.leftHip.rotation.x, lHipX, dampK, dt);
    this.leftHip.rotation.z = damp(this.leftHip.rotation.z, lHipZ, dampK, dt);
    this.leftKnee.rotation.x = damp(this.leftKnee.rotation.x, lKneeX, dampK, dt);
    this.leftAnkle.rotation.x = damp(this.leftAnkle.rotation.x, lAnkleX, dampK, dt);

    this.rightHip.rotation.x = damp(this.rightHip.rotation.x, rHipX, dampK, dt);
    this.rightHip.rotation.z = damp(this.rightHip.rotation.z, rHipZ, dampK, dt);
    this.rightKnee.rotation.x = damp(this.rightKnee.rotation.x, rKneeX, dampK, dt);
    this.rightAnkle.rotation.x = damp(this.rightAnkle.rotation.x, rAnkleX, dampK, dt);

    this.leftShoulder.rotation.x = damp(this.leftShoulder.rotation.x, lShoulderX, dampK, dt);
    this.leftShoulder.rotation.z = damp(this.leftShoulder.rotation.z, lShoulderZ, dampK, dt);
    this.leftElbow.rotation.x = damp(this.leftElbow.rotation.x, lElbowX, dampK, dt);
    this.leftElbow.rotation.z = damp(this.leftElbow.rotation.z, lElbowZ, dampK, dt);
    this.leftWrist.rotation.x = damp(this.leftWrist.rotation.x, lWristX, dampK, dt);

    this.rightShoulder.rotation.x = damp(this.rightShoulder.rotation.x, rShoulderX, dampK, dt);
    this.rightShoulder.rotation.z = damp(this.rightShoulder.rotation.z, rShoulderZ, dampK, dt);
    this.rightElbow.rotation.x = damp(this.rightElbow.rotation.x, rElbowX, dampK, dt);
    this.rightElbow.rotation.z = damp(this.rightElbow.rotation.z, rElbowZ, dampK, dt);
    this.rightWrist.rotation.x = damp(this.rightWrist.rotation.x, rWristX, dampK, dt);

    return events;
  }

  public dispose(): void {
    this.setHeldDrink(null);
    for (const tex of this.proceduralTextures) {
      tex.dispose();
    }
    this.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        mat?.dispose();
      }
    });
  }
}

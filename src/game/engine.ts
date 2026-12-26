import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraViewMode,
  DrivingInfo,
  EngineSnapshot,
  GameMode,
  HeldDrinkInfo,
  ModelStats,
  PlacedModelInfo,
  SurfaceType,
  TargetHint,
  TimePreset,
  Vec3,
} from '../types/scene';
import { StreetAudio } from './audio';
import { getDistrictAt, shoreXAt } from './cityLayout';
import { PERMANENT_MODELS } from './modelCatalog';
import { createCourierVehicle } from './taxiBuilder';
import {
  type VehicleCabinProfile,
  type WheelRig,
  detectModelFormat,
  fetchModelFromUrl,
  measureVehicleCabin,
  normalizeLoadedModel,
  parseModelBuffer,
  rigCarWheels,
} from './modelLoader';
import {
  DRIVER_SEATED_CROWN_HEIGHT,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PlayerCharacter,
} from './playerCharacter';
import {
  BASE_FOV,
  CROUCH_SPEED,
  SLIDE_INIT_SPEED,
  bleedMomentumOnCollision,
  computeDynamicFov,
  computeSlideJumpBoost,
  stepCharacterMomentum,
} from './playerMomentum';
import {
  type BoxObstacle,
  type CircleObstacle,
  type VehicleBounds,
  type VehicleObstacles,
  buildVehicleFootprint,
  resolveVehicleAt,
  stepVehicleMotion,
} from './vehicleCollision';
import { buildProceduralShowcase } from './showcaseModels';
import { CASHIER_TRIGGER_POS, CASHIER_WORLD_POS } from './starbucksMenu';
import {
  deleteSavedCustomModel,
  loadSavedCustomModels,
  saveCustomModel,
  savePrefs,
  updateSavedCustomModelTransform,
} from './storage';
import {
  WALK_X_MAX,
  WALK_X_MIN,
  WALK_Z_MAX,
  WALK_Z_MIN,
  createContactShadowTexture,
  isInsideCafe,
  isOnCafeStairs,
  isWalkable,
  stairStepIndexAt,
  supportHeightAt,
  surfaceTypeAt,
} from './terrain';
import {
  type BoxCollider,
  type BuiltWorld,
  type CircleCollider,
  type InteractiveSeat,
  buildStreetWorld,
  createHeldStarbucksCup,
} from './worldBuilder';

// Pre-allocated math helpers (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camPivot = new THREE.Vector3();
const _camIdeal = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpColor = new THREE.Color();

const WAVE_DURATION = 1.65;
const SIP_DURATION = 1.15;

function shortestAngleDiff(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const EYE_HEIGHT = PLAYER_EYE_HEIGHT;
const CROUCH_EYE_HEIGHT = PLAYER_CROUCH_EYE_HEIGHT;
const PLAYER_RADIUS = 0.34;
const GRAVITY = 20.5;
const JUMP_VELOCITY = 6.35;

const SLIDE_DURATION = 0.62;
const SLIDE_COOLDOWN = 0.55;
const ROLL_DURATION = 0.52;
const ROLL_SPEED = 7.4;
const ROLL_COOLDOWN = 0.82;

const SPAWN_POS = { x: -8.5, z: 6.5 };
const SPAWN_YAW = -1.18;
const SPAWN_PITCH = 0.03;

const SADIRVAN_POS = { x: 22.5, z: -2.0 };
const CESME_POS = { x: 5.5, z: 1.5 };

interface TimeConfig {
  sunPos: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  fogColor: number;
  fogDensity: number;
  zenith: number;
  horizon: number;
  exposure: number;
  nightFactor: number;
}

const TIME_CONFIGS: Record<TimePreset, TimeConfig> = {
  sabah: {
    sunPos: [26, 28, 34],
    sunColor: 0xffebd1,
    sunIntensity: 2.3,
    hemiSky: 0xa4cbf0,
    hemiGround: 0x7a7160,
    hemiIntensity: 1.05,
    rimColor: 0x9cbfe8,
    rimIntensity: 0.52,
    fogColor: 0xd8e2e6,
    fogDensity: 0.0022,
    zenith: 0x3e7ec2,
    horizon: 0xebe4d8,
    exposure: 1.08,
    nightFactor: 0.0,
  },
  oglen: {
    sunPos: [28, 52, 20],
    sunColor: 0xfff3d9,
    sunIntensity: 2.75,
    hemiSky: 0x98c8f5,
    hemiGround: 0x827762,
    hemiIntensity: 1.12,
    rimColor: 0x95bce6,
    rimIntensity: 0.48,
    fogColor: 0xdce4e6,
    fogDensity: 0.0018,
    zenith: 0x2b6eb8,
    horizon: 0xe3e7e8,
    exposure: 1.1,
    nightFactor: 0.0,
  },
  gunbatimi: {
    sunPos: [-65, 16, 28],
    sunColor: 0xffaa64,
    sunIntensity: 2.55,
    hemiSky: 0xc99c92,
    hemiGround: 0x5c4b3e,
    hemiIntensity: 0.94,
    rimColor: 0x7588b8,
    rimIntensity: 0.64,
    fogColor: 0xdeaa8a,
    fogDensity: 0.0026,
    zenith: 0x324b7c,
    horizon: 0xeba372,
    exposure: 1.06,
    nightFactor: 0.28,
  },
  gece: {
    sunPos: [-48, 34, -22],
    sunColor: 0x9db8e8,
    sunIntensity: 0.56,
    hemiSky: 0x293b5c,
    hemiGround: 0x24201c,
    hemiIntensity: 0.48,
    rimColor: 0x4b6391,
    rimIntensity: 0.3,
    fogColor: 0x152033,
    fogDensity: 0.0032,
    zenith: 0x091122,
    horizon: 0x1d2d47,
    exposure: 0.98,
    nightFactor: 1.0,
  },
};

interface SceneModelInstance {
  id: string;
  name: string;
  description?: string;
  format: PlacedModelInfo['format'];
  position: Vec3;
  rotationY: number;
  scale: number;
  isCustom?: boolean;
  isDriveable?: boolean;
  headingOffsetDeg: number;
  root: THREE.Group;
  wheels: WheelRig[];
  cabin: VehicleCabinProfile | null;
  shadowPlane: THREE.Mesh;
  mixer: THREE.AnimationMixer | null;
  clips: THREE.AnimationClip[];
  activeAction: THREE.AnimationAction | null;
  activeAnimationIndex: number;
  animationPlaying: boolean;
  stats: ModelStats;
  baseRadius: number;
  collider: CircleCollider | null;
  animate?: (elapsed: number) => void;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      const m = mat as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.normalMap?.dispose();
      m.roughnessMap?.dispose();
      m.metalnessMap?.dispose();
      m.emissiveMap?.dispose();
      m.aoMap?.dispose();
      mat.dispose();
    }
  });
}

export interface EngineCallbacks {
  onSnapshot: (snap: EngineSnapshot) => void;
  onNotify: (kind: 'info' | 'success' | 'error', message: string) => void;
  onOpenInspector: (modelId: string) => void;
  onOpenCashier: () => void;
  onLeaveCashier: () => void;
  onCashierBubbleFrame: (visible: boolean, x: number, y: number) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class StreetEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremEnv: THREE.WebGLRenderTarget;
  private world: BuiltWorld;
  private audio: StreetAudio;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private contactShadowTex: THREE.CanvasTexture;
  private character: PlayerCharacter;
  private modelsGroup = new THREE.Group();
  private heldCupAnchor = new THREE.Group();
  private heldCupMesh: THREE.Group | null = null;
  private heldDrink: HeldDrinkInfo | null = null;
  private doorMeshes: THREE.Object3D[] = [];
  private cashierMeshes: THREE.Object3D[] = [];
  private sunOffset = new THREE.Vector3();
  private instances = new Map<string, SceneModelInstance>();
  private raycaster = new THREE.Raycaster();
  private rayCenter = new THREE.Vector2(0, 0);

  // Playable character & 3rd/1st-person camera state
  private cameraMode: CameraViewMode;
  private charYaw = SPAWN_YAW + Math.PI;
  private charTurnRate = 0;
  private thirdCamPos = new THREE.Vector3();
  private thirdCamLook = new THREE.Vector3();
  private thirdCamInitialized = false;
  private sittingSeat: InteractiveSeat | null = null;
  private waveTimer = 0;
  private sipTimer = 0;
  private sipSoundPlayed = false;

  // Enhanced locomotion states (crouch, sprint-slide, parkour roll, landing spring)
  private crouching = false;
  private currentEyeHeight = EYE_HEIGHT;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = 0;
  private slideStartSpeed = SLIDE_INIT_SPEED;
  private pendingSlideJumpBoost = false;
  private sprintBuild = 0;
  private momentumCarryTimer = 0;
  private rollTimer = 0;
  private rollCooldown = 0;
  private rollDirX = 0;
  private rollDirZ = 0;
  private pendingLandingImpact = 0;
  private camLandingDip = 0;
  private camLandingDipVel = 0;
  private camStrafeRoll = 0;

  // Vehicle driving state
  private drivingModelId: string | null = null;
  private driveSpeed = 0;
  private driveWheelSpeed = 0;
  private driveSteerAngle = 0;
  private drivePitchVisual = 0;
  private driveRollVisual = 0;
  private driveImpactShake = 0;
  private driveImpactCooldown = 0;
  private driveCameraMode: 'chase' | 'hood' = 'chase';
  private driveOrbitYaw = 0;
  private driveOrbitPitch = 0.22;
  private driveMouseIdleTimer = 0;
  private driveCamPos = new THREE.Vector3();
  private driveCamLook = new THREE.Vector3();
  private vehicleBoxObstacles: BoxObstacle[] = [];
  private vehicleCircleScratch: CircleObstacle[] = [];
  private vehicleBounds: VehicleBounds = {
    minX: WALK_X_MIN + 0.5,
    maxX: WALK_X_MAX - 0.5,
    minZ: WALK_Z_MIN + 0.5,
    maxZ: WALK_Z_MAX - 0.5,
  };

  private mode: GameMode = 'title';
  private timePreset: TimePreset;
  private targetTimeConfig: TimeConfig;
  private currentNightFactor = 0;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private contextLost = false;
  private cashierMenuOpen = false;

  // Cashier proximity state
  private nearCashier = false;
  private lastBubbleVisible = false;

  // Stair-stepping cadence
  private lastStairStep = -1;
  private stairStepKick = 0;

  // Zoom state (C toggle only)
  private zoomToggled = false;
  private currentFov = BASE_FOV;

  // Player kinematics
  private playerPos = new THREE.Vector3(SPAWN_POS.x, 0, SPAWN_POS.z);
  private velocity = new THREE.Vector3();
  private yaw = SPAWN_YAW;
  private pitch = SPAWN_PITCH;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private bobTime = 0;
  private lastStepPhase = 0;
  private currentSurface: SurfaceType = 'asphalt';

  // Held inputs
  private keys = new Set<string>();
  private selectedId: string | null = null;
  private targetHint: TargetHint | null = null;

  // Loop & pacing
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private lastSnapshotTime = 0;
  private lastRaycastTime = 0;
  private nextFerryHornTime = 9.5;
  private nextSeagullTime = 5.0;
  private sunDirTarget = new THREE.Vector3();

  // Bound listeners
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handlePointerLockChangeBound: () => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleContextMenuBound: (e: MouseEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialPrefs: { timePreset: TimePreset; muted: boolean; cameraMode: CameraViewMode },
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.timePreset = initialPrefs.timePreset;
    this.cameraMode = initialPrefs.cameraMode;
    this.targetTimeConfig = TIME_CONFIGS[this.timePreset];
    this.currentNightFactor = this.targetTimeConfig.nightFactor;
    this.isSoftwareGl = detectSoftwareGl();
    this.audio = new StreetAudio(initialPrefs.muted);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.targetTimeConfig.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(this.targetTimeConfig.fogColor, this.targetTimeConfig.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(this.targetTimeConfig.horizon);

    this.camera = new THREE.PerspectiveCamera(
      BASE_FOV,
      (container.clientWidth || window.innerWidth) / Math.max(container.clientHeight || window.innerHeight, 1),
      0.1,
      720,
    );
    this.heldCupAnchor.position.set(0.24, -0.25, -0.44);
    this.heldCupAnchor.rotation.set(0.08, -0.25, 0.06);
    this.camera.add(this.heldCupAnchor);
    this.scene.add(this.camera);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnv = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremEnv.texture;
    pmremGenerator.dispose();

    this.hemiLight = new THREE.HemisphereLight(
      this.targetTimeConfig.hemiSky,
      this.targetTimeConfig.hemiGround,
      this.targetTimeConfig.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      this.targetTimeConfig.sunColor,
      this.targetTimeConfig.sunIntensity,
    );
    this.sunOffset.set(...this.targetTimeConfig.sunPos);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 190;
    const d = 64;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(
      this.targetTimeConfig.rimColor,
      this.targetTimeConfig.rimIntensity,
    );
    this.rimLight.position.set(-22, 20, -30);
    this.scene.add(this.rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildStreetWorld(maxAniso, {
      onFerryHorn: () => {
        if (this.mode !== 'playing') return;
        const distToShore = Math.max(0, this.playerPos.x - shoreXAt(this.playerPos.z));
        this.audio.playFerryHorn(distToShore + 35);
      },
    });
    this.doorMeshes = this.world.doors.flatMap((d) => d.meshes);
    this.cashierMeshes = this.world.cashierMeshes;
    this.scene.add(this.world.group);
    this.scene.add(this.modelsGroup);

    // Expose a minimal debug teleport hook for automated visual inspection
    (window as unknown as { __uskudarDebug?: Record<string, unknown> }).__uskudarDebug = {
      teleport: (x: number, z: number, yaw: number, pitch = 0.04) => {
        const gy = supportHeightAt(x, z, 0.16);
        this.playerPos.set(x, gy + EYE_HEIGHT, z);
        this.yaw = yaw;
        this.charYaw = yaw + Math.PI;
        this.pitch = pitch;
        this.thirdCamInitialized = false;
        this.velocity.set(0, 0, 0);
        this.grounded = true;
        this.emitSnapshot(true);
      },
      setTime: (preset: TimePreset) => this.setTimePreset(preset),
    };

    this.applyTimeInstant(this.targetTimeConfig);

    this.contactShadowTex = createContactShadowTexture();
    this.character = new PlayerCharacter(this.contactShadowTex);
    this.scene.add(this.character.root);

    this.registerBuiltInCourierVehicle();
    this.resetPlayerPosition(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = this.onBlur.bind(this);
    this.handlePointerLockChangeBound = this.onPointerLockChange.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleContextMenuBound = (e: MouseEvent) => {
      if (this.mode === 'playing') e.preventDefault();
    };
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.emitSnapshot(true);
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
      this.emitSnapshot(true);
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    document.addEventListener('mousemove', this.handleMouseMoveBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    void this.loadPermanentModels();

    this.lastTime = performance.now();
    this.emitSnapshot(true);
    this.tick();
  }

  private async loadPermanentModels(): Promise<void> {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    for (const entry of PERMANENT_MODELS) {
      if (this.disposed) return;
      try {
        if (entry.sourceKind === 'procedural' && entry.proceduralKey) {
          const raw = buildProceduralShowcase(entry.proceduralKey, maxAniso);
          const customAnimate =
            typeof raw.userData.animate === 'function'
              ? (raw.userData.animate as (elapsed: number) => void)
              : undefined;
          const norm = normalizeLoadedModel(raw);
          this.registerInstance(
            entry.id,
            entry.name,
            entry.description,
            entry.format,
            entry.defaultPosition,
            entry.defaultRotationY,
            entry.defaultScale,
            norm.root,
            norm.animations,
            norm.stats,
            entry.collisionRadius,
            customAnimate,
          );
        } else if (entry.url && entry.format !== 'procedural') {
          const { result } = await fetchModelFromUrl(entry.url, entry.format, entry.targetHeight);
          this.registerInstance(
            entry.id,
            entry.name,
            entry.description,
            entry.format,
            entry.defaultPosition,
            entry.defaultRotationY,
            entry.defaultScale,
            result.root,
            result.animations,
            result.stats,
            entry.collisionRadius,
          );
        }
      } catch (err) {
        console.warn(`Permanent model failed to load (${entry.id}):`, err);
      }
    }

    // Hydrate user-uploaded 3D models saved locally in IndexedDB
    try {
      const savedModels = await loadSavedCustomModels();
      for (const saved of savedModels) {
        if (this.disposed) return;
        try {
          const parsed = await parseModelBuffer(
            saved.buffer.slice(0),
            saved.format,
            undefined,
            true,
          );
          const inferredHeading =
            saved.headingOffsetDeg !== undefined
              ? saved.headingOffsetDeg
              : parsed.stats.size.x > parsed.stats.size.z * 1.15
                ? 90
                : 0;
          this.registerInstance(
            saved.id,
            saved.name,
            'Yüklenen 3D model',
            saved.format,
            saved.position,
            saved.rotationY,
            saved.scale,
            parsed.root,
            parsed.animations,
            parsed.stats,
            parsed.baseRadius,
            undefined,
            true,
            inferredHeading,
          );
        } catch (err) {
          console.warn(`Saved custom model failed to load (${saved.id}):`, err);
        }
      }
    } catch {
      // Ignore IndexedDB hydration errors
    }

    this.emitSnapshot(true);
  }

  private computeFrontPlacement(radius: number): { position: Vec3; rotationY: number } {
    const dist = Math.max(radius + 2.4, 3.8);
    const px = THREE.MathUtils.clamp(
      this.playerPos.x - Math.sin(this.yaw) * dist,
      WALK_X_MIN + 1.2,
      WALK_X_MAX - 1.2,
    );
    const pz = THREE.MathUtils.clamp(
      this.playerPos.z - Math.cos(this.yaw) * dist,
      WALK_Z_MIN + 1.2,
      WALK_Z_MAX - 1.2,
    );
    const feetY = this.playerPos.y - EYE_HEIGHT;
    const py = supportHeightAt(px, pz, feetY);
    const rawDeg = Math.round(THREE.MathUtils.radToDeg(this.yaw) + 180);
    const rotationY = ((rawDeg % 360) + 360) % 360;
    return {
      position: { x: px, y: py, z: pz },
      rotationY,
    };
  }

  public async addCustomModelFromFile(file: File, customName?: string): Promise<string> {
    const format = detectModelFormat(file.name);
    if (!format) {
      throw new Error('Desteklenmeyen format. Lütfen .glb, .gltf, .fbx, .obj veya .stl seçin.');
    }

    const buffer = await file.arrayBuffer();
    const bufferCopy = buffer.slice(0);
    const result = await parseModelBuffer(buffer, format, undefined, true);
    if (this.disposed) return '';

    const cleanName =
      customName?.trim() ||
      file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
      '3D Model';
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const { position, rotationY } = this.computeFrontPlacement(result.baseRadius);
    const autoHeadingOffset = result.stats.size.x > result.stats.size.z * 1.15 ? 90 : 0;

    this.registerInstance(
      id,
      cleanName,
      'Yüklenen 3D model',
      format,
      position,
      rotationY,
      1,
      result.root,
      result.animations,
      result.stats,
      result.baseRadius,
      undefined,
      true,
      autoHeadingOffset,
    );

    void saveCustomModel({
      id,
      name: cleanName,
      format,
      buffer: bufferCopy,
      position,
      rotationY,
      scale: 1,
      headingOffsetDeg: autoHeadingOffset,
      createdAt: Date.now(),
    });

    this.selectModel(id);
    this.audio.playSelectClick();
    this.callbacks.onNotify('success', `${cleanName} sahneye eklendi. Yanına gidip E ile binebilirsin.`);
    return id;
  }

  public updateCustomModelTransform(
    id: string,
    patch: { scale?: number },
  ): void {
    const inst = this.instances.get(id);
    if (!inst || !inst.isCustom) return;

    if (patch.scale !== undefined) {
      const clampedScale = THREE.MathUtils.clamp(patch.scale, 0.2, 4.0);
      inst.scale = clampedScale;
      inst.root.scale.setScalar(clampedScale);
      inst.shadowPlane.scale.setScalar(clampedScale);
      if (inst.collider) {
        inst.collider.radius = inst.baseRadius * clampedScale;
      }
    }

    this.emitSnapshot(true);
    void updateSavedCustomModelTransform(id, {
      scale: inst.scale,
    });
  }

  public moveCustomModelToFront(id: string): void {
    const inst = this.instances.get(id);
    if (!inst || !inst.isCustom) return;

    if (this.drivingModelId === id) {
      this.exitVehicle(false);
    }

    const { position, rotationY } = this.computeFrontPlacement(inst.baseRadius * inst.scale);
    inst.position = { ...position };
    inst.rotationY = rotationY;
    inst.root.position.set(position.x, position.y, position.z);
    inst.root.rotation.set(0, THREE.MathUtils.degToRad(rotationY), 0);
    inst.shadowPlane.position.set(position.x, position.y + 0.025, position.z);
    if (inst.collider) {
      inst.collider.x = position.x;
      inst.collider.z = position.z;
    }

    this.audio.playSelectClick();
    this.emitSnapshot(true);
    this.callbacks.onNotify('info', `${inst.name} önünüze taşındı.`);
    void updateSavedCustomModelTransform(id, { position, rotationY });
  }

  public removeCustomModel(id: string): void {
    const inst = this.instances.get(id);
    if (!inst || !inst.isCustom) return;

    if (this.drivingModelId === id) {
      this.exitVehicle(false);
    }

    inst.mixer?.stopAllAction();
    this.modelsGroup.remove(inst.root);
    disposeObject3D(inst.root);
    this.scene.remove(inst.shadowPlane);
    inst.shadowPlane.geometry.dispose();
    (inst.shadowPlane.material as THREE.Material).dispose();
    this.instances.delete(id);

    if (this.selectedId === id) {
      this.selectedId = null;
    }

    void deleteSavedCustomModel(id);
    this.emitSnapshot(true);
    this.callbacks.onNotify('info', `${inst.name} sahneden kaldırıldı.`);
  }

  private findNearbyDriveableModel(): SceneModelInstance | null {
    if (this.targetHint?.kind === 'model') {
      const targeted = this.instances.get(this.targetHint.id);
      if (targeted?.isDriveable) {
        const d = Math.hypot(
          this.playerPos.x - targeted.position.x,
          this.playerPos.z - targeted.position.z,
        );
        if (d <= targeted.baseRadius * targeted.scale + 4.8) {
          return targeted;
        }
      }
    }

    let closest: SceneModelInstance | null = null;
    let bestDist = Infinity;
    for (const inst of this.instances.values()) {
      if (!inst.isDriveable) continue;
      const d = Math.hypot(
        this.playerPos.x - inst.position.x,
        this.playerPos.z - inst.position.z,
      );
      const maxReach = inst.baseRadius * inst.scale + 2.8;
      if (d <= maxReach && d < bestDist) {
        bestDist = d;
        closest = inst;
      }
    }
    return closest;
  }

  public enterVehicle(id: string): void {
    const inst = this.instances.get(id);
    if (!inst || !inst.isDriveable) return;

    this.sittingSeat = null;
    this.waveTimer = 0;
    this.crouching = false;
    this.slideTimer = 0;
    this.pendingSlideJumpBoost = false;
    this.sprintBuild = 0;
    this.momentumCarryTimer = 0;
    this.rollTimer = 0;
    this.drivingModelId = id;
    this.driveSpeed = 0;
    this.driveWheelSpeed = 0;
    this.driveSteerAngle = 0;
    this.drivePitchVisual = 0;
    this.driveRollVisual = 0;
    this.driveImpactShake = 0;
    this.driveImpactCooldown = 0;
    this.driveOrbitYaw = 0;
    this.driveOrbitPitch = 0.22;
    this.driveMouseIdleTimer = 0;
    this.zoomToggled = false;
    this.targetHint = null;
    this.heldCupAnchor.visible = false;
    this.character.setVisible(this.driveCameraMode === 'chase');

    const headingRad = THREE.MathUtils.degToRad(inst.rotationY);
    const camDist = Math.max(inst.baseRadius * inst.scale * 2.55, 5.4);
    const camH = Math.max(inst.stats.size.y * inst.scale * 1.15, 2.35);
    this.driveCamPos.set(
      inst.position.x - Math.sin(headingRad) * camDist,
      inst.position.y + camH,
      inst.position.z - Math.cos(headingRad) * camDist,
    );
    this.driveCamLook.set(inst.position.x, inst.position.y + 1.0, inst.position.z);

    this.audio.unlock();
    this.audio.playCarDoor();
    this.audio.setEngineState(true, 0);
    this.mode = 'playing';
    this.requestPointerLockSafe();
    this.emitSnapshot(true);
    this.callbacks.onNotify('info', `${inst.name} sürüş modunda · İnmek için E`);
  }

  public exitVehicle(playSound = true): void {
    if (!this.drivingModelId) return;
    const inst = this.instances.get(this.drivingModelId);
    this.drivingModelId = null;
    this.driveSpeed = 0;
    this.driveWheelSpeed = 0;
    this.drivePitchVisual = 0;
    this.driveRollVisual = 0;
    this.audio.setEngineState(false, 0);
    this.character.root.scale.setScalar(1);
    this.syncCharacterAndCupVisibility();
    this.thirdCamInitialized = false;

    if (inst) {
      const headingRad = THREE.MathUtils.degToRad(inst.rotationY);
      inst.root.rotation.set(0, headingRad, 0);

      // Step out cleanly beside the driver's side door (or right/rear fallback if wall is close)
      const sideDist = Math.max(inst.baseRadius * inst.scale + 1.05, 1.8);
      const candidates: Array<[number, number]> = [
        [inst.position.x + Math.cos(headingRad) * sideDist, inst.position.z - Math.sin(headingRad) * sideDist],
        [inst.position.x - Math.cos(headingRad) * sideDist, inst.position.z + Math.sin(headingRad) * sideDist],
        [inst.position.x - Math.sin(headingRad) * sideDist, inst.position.z - Math.cos(headingRad) * sideDist],
      ];
      let exitX = inst.position.x;
      let exitZ = inst.position.z + sideDist;
      for (const [cx, cz] of candidates) {
        if (!isWalkable(cx, cz) || isInsideCafe(cx, cz)) continue;
        const [rx, rz] = this.resolveCollisions(cx, cz, 0);
        if (Math.hypot(rx - cx, rz - cz) < 0.25) {
          exitX = rx;
          exitZ = rz;
          break;
        }
      }
      const exitY = supportHeightAt(exitX, exitZ, 0);
      this.playerPos.set(exitX, exitY + EYE_HEIGHT, exitZ);
      this.velocity.set(0, 0, 0);
      this.grounded = true;
      this.yaw = Math.atan2(-Math.sin(headingRad), -Math.cos(headingRad));
      this.charYaw = headingRad;
      this.pitch = 0;

      if (inst.isCustom) {
        void updateSavedCustomModelTransform(inst.id, {
          position: { ...inst.position },
          rotationY: Math.round(inst.rotationY),
        });
      }
    }

    if (playSound) {
      this.audio.playCarDoor();
    }
    this.emitSnapshot(true);
  }

  public toggleDriveCamera(): void {
    if (!this.drivingModelId) return;
    this.driveCameraMode = this.driveCameraMode === 'chase' ? 'hood' : 'chase';
    this.driveOrbitYaw = 0;
    this.character.setVisible(this.driveCameraMode === 'chase');
    this.audio.playSelectClick();
    this.emitSnapshot(true);
  }

  public toggleCameraMode(): void {
    if (this.drivingModelId) {
      this.toggleDriveCamera();
      return;
    }
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    if (this.cameraMode === 'third') {
      this.zoomToggled = false;
      this.thirdCamInitialized = false;
    }
    this.syncCharacterAndCupVisibility();
    savePrefs({ cameraMode: this.cameraMode });
    this.audio.playSelectClick();
    this.callbacks.onNotify(
      'info',
      this.cameraMode === 'third' ? '3. şahıs kamera' : '1. şahıs kamera',
    );
    this.emitSnapshot(true);
  }

  public triggerWave(): void {
    if (this.mode !== 'playing' || this.drivingModelId || this.cashierMenuOpen) return;
    if (this.waveTimer > 0.25) return;
    this.waveTimer = WAVE_DURATION;
    this.audio.playSelectClick();
  }

  private syncCharacterAndCupVisibility(): void {
    if (this.mode === 'title') {
      this.character.setVisible(true);
      this.heldCupAnchor.visible = false;
      return;
    }
    if (this.drivingModelId) {
      this.character.setVisible(this.driveCameraMode === 'chase');
      this.heldCupAnchor.visible = false;
      return;
    }
    const showBody = this.cameraMode === 'third';
    this.character.setVisible(showBody);
    this.heldCupAnchor.visible = !showBody && Boolean(this.heldDrink);
  }

  private findNearbySeat(): InteractiveSeat | null {
    const feetY = this.playerPos.y - EYE_HEIGHT;
    const lookX = -Math.sin(this.yaw);
    const lookZ = -Math.cos(this.yaw);

    let bestSeat: InteractiveSeat | null = null;
    let bestScore = Infinity;

    for (const seat of this.world.seats) {
      if (seat.minY !== undefined && feetY < seat.minY) continue;
      if (seat.maxY !== undefined && feetY >= seat.maxY) continue;

      const dx = seat.x - this.playerPos.x;
      const dz = seat.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.25) continue;

      const dot = dist > 0.05 ? (dx * lookX + dz * lookZ) / dist : 1;
      // Gently favor seats the player is looking toward while still catching adjacent benches
      const score = dist - dot * 0.65;
      if (score < bestScore) {
        bestScore = score;
        bestSeat = seat;
      }
    }
    return bestSeat;
  }

  private sitOnSeat(seat: InteractiveSeat): void {
    this.sittingSeat = seat;
    this.crouching = false;
    this.slideTimer = 0;
    this.pendingSlideJumpBoost = false;
    this.sprintBuild = 0;
    this.momentumCarryTimer = 0;
    this.rollTimer = 0;
    this.velocity.set(0, 0, 0);
    this.grounded = true;
    this.playerPos.set(seat.x, seat.y + EYE_HEIGHT, seat.z);
    this.charYaw = seat.facingYaw;
    this.yaw = seat.facingYaw + Math.PI;
    this.pitch = -0.06;
    this.targetHint = null;
    this.audio.playSelectClick();
    this.emitSnapshot(true);
  }

  public standUpFromSeat(silent = false): void {
    if (!this.sittingSeat) return;
    const seat = this.sittingSeat;
    this.sittingSeat = null;

    const floorY = seat.y;
    const [rx, rz] = this.resolveCollisions(seat.standX, seat.standZ, floorY);
    const safeY = supportHeightAt(rx, rz, floorY);
    this.playerPos.set(rx, safeY + EYE_HEIGHT, rz);
    this.velocity.set(0, 0, 0);
    this.grounded = true;
    this.charYaw = seat.facingYaw;

    if (!silent) {
      this.audio.playSelectClick();
    }
    this.emitSnapshot(true);
  }

  private registerBuiltInCourierVehicle(): void {
    const id = 'courier-car';
    const built = createCourierVehicle();
    const position: Vec3 = { x: -16.5, y: 0.16, z: 18.0 };
    const rotationY = 0; // Parked on Üsküdar Sahil Yolu facing South toward Şemsi Paşa & Salacak

    built.root.userData.instanceId = id;
    built.root.traverse((child) => {
      child.userData.instanceId = id;
    });
    built.root.position.set(position.x, position.y, position.z);
    built.root.rotation.order = 'YXZ';
    built.root.rotation.set(0, THREE.MathUtils.degToRad(rotationY), 0);
    this.modelsGroup.add(built.root);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.2), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(position.x, position.y + 0.025, position.z);
    this.scene.add(shadowPlane);

    this.instances.set(id, {
      id,
      name: 'Sarı İstanbul Taksisi',
      description: 'Üsküdar ve Salacak sahil yolunda serbest sürüş için klasik sarı taksi (E ile bin / in)',
      format: 'procedural',
      isCustom: false,
      isDriveable: true,
      headingOffsetDeg: 0,
      position: { ...position },
      rotationY,
      scale: 1,
      root: built.root,
      wheels: built.wheels,
      cabin: built.cabin,
      shadowPlane,
      mixer: null,
      clips: [],
      activeAction: null,
      activeAnimationIndex: 0,
      animationPlaying: false,
      stats: built.stats,
      baseRadius: built.baseRadius,
      collider: { id, x: position.x, z: position.z, radius: 1.45 },
    });
  }

  public summonCourierCar(): void {
    const inst = this.instances.get('courier-car');
    if (!inst) return;
    if (this.drivingModelId === 'courier-car') {
      this.callbacks.onNotify('info', 'Zaten Sarı Taksi’desin.');
      return;
    }
    const { position, rotationY } = this.computeFrontPlacement(2.6);
    const headingRad = THREE.MathUtils.degToRad(rotationY);
    const carWidth = inst.cabin ? inst.cabin.width * inst.scale : Math.max(inst.stats.size.x * inst.scale, 1.65);
    const carLength = inst.cabin ? inst.cabin.length * inst.scale : Math.max(inst.stats.size.z * inst.scale, 4.1);
    const resolved = resolveVehicleAt(
      position.x,
      position.z,
      headingRad,
      buildVehicleFootprint(carWidth, carLength),
      this.collectVehicleObstacles(inst.id),
      this.vehicleBounds,
    );
    const safeY = Math.min(supportHeightAt(resolved.x, resolved.z, 0), 0.16);
    inst.position = { x: resolved.x, y: safeY, z: resolved.z };
    inst.rotationY = rotationY;
    inst.root.position.set(resolved.x, safeY, resolved.z);
    inst.root.rotation.set(0, headingRad, 0);
    inst.shadowPlane.position.set(resolved.x, safeY + 0.025, resolved.z);
    if (inst.collider) {
      inst.collider.x = resolved.x;
      inst.collider.z = resolved.z;
    }
    this.audio.playSelectClick();
    this.callbacks.onNotify('success', 'Sarı İstanbul Taksisi yanına çağrıldı (E ile bin).');
    this.emitSnapshot(true);
  }

  private registerInstance(
    id: string,
    name: string,
    description: string,
    format: PlacedModelInfo['format'],
    position: Vec3,
    rotationY: number,
    scale: number,
    root: THREE.Group,
    clips: THREE.AnimationClip[],
    stats: ModelStats,
    collisionRadius: number,
    animate?: (elapsed: number) => void,
    isCustom = false,
    headingOffsetDeg = 0,
  ): void {
    root.userData.instanceId = id;
    root.traverse((child) => {
      child.userData.instanceId = id;
    });

    let wheels: WheelRig[] = [];
    let cabin: VehicleCabinProfile | null = null;
    if (isCustom) {
      if (headingOffsetDeg !== 0 && root.children[0]) {
        const inner = root.children[0];
        const alignPivot = new THREE.Group();
        alignPivot.rotation.y = THREE.MathUtils.degToRad(headingOffsetDeg);
        alignPivot.add(inner);
        root.add(alignPivot);
      }
      wheels = rigCarWheels(root);
      cabin = measureVehicleCabin(root);
      root.traverse((child) => {
        child.userData.instanceId = id;
      });
    }

    root.position.set(position.x, position.y, position.z);
    root.rotation.order = 'YXZ';
    root.rotation.set(0, THREE.MathUtils.degToRad(rotationY), 0);
    root.scale.setScalar(scale);
    this.modelsGroup.add(root);

    const shadowSize = Math.max(stats.size.x, stats.size.z, 0.9) * 1.45;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize, shadowSize), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(position.x, position.y + 0.025, position.z);
    shadowPlane.scale.setScalar(scale);
    this.scene.add(shadowPlane);

    let mixer: THREE.AnimationMixer | null = null;
    let activeAction: THREE.AnimationAction | null = null;
    if (clips.length > 0) {
      mixer = new THREE.AnimationMixer(root);
      activeAction = mixer.clipAction(clips[0]);
      activeAction.play();
    }

    const collider: CircleCollider | null =
      collisionRadius > 0
        ? { id, x: position.x, z: position.z, radius: collisionRadius * scale }
        : null;

    this.instances.set(id, {
      id,
      name,
      description,
      format,
      isCustom,
      isDriveable: isCustom,
      headingOffsetDeg,
      position: { ...position },
      rotationY,
      scale,
      root,
      wheels,
      cabin,
      shadowPlane,
      mixer,
      clips,
      activeAction,
      activeAnimationIndex: 0,
      animationPlaying: clips.length > 0,
      stats,
      baseRadius: Math.max(collisionRadius, 0.5),
      collider,
      animate,
    });
  }

  public setModelAnimation(id: string, index: number, playing: boolean): void {
    const inst = this.instances.get(id);
    if (!inst || !inst.mixer || inst.clips.length === 0) return;

    const clamped = THREE.MathUtils.clamp(index, 0, inst.clips.length - 1);
    if (clamped !== inst.activeAnimationIndex || !inst.activeAction) {
      inst.activeAction?.stop();
      inst.activeAction = inst.mixer.clipAction(inst.clips[clamped]);
      inst.activeAction.play();
      inst.activeAnimationIndex = clamped;
    }
    inst.animationPlaying = playing;
    if (inst.activeAction) {
      inst.activeAction.paused = !playing;
    }
    this.emitSnapshot(true);
  }

  public selectModel(id: string | null): void {
    this.selectedId = id && this.instances.has(id) ? id : null;
    this.emitSnapshot(true);
  }

  public focusPlayerOnModel(id: string): void {
    const inst = this.instances.get(id);
    if (!inst) return;
    if (this.drivingModelId) {
      this.exitVehicle(false);
    }
    const p = inst.position;
    const dist = Math.max(inst.baseRadius * inst.scale * 2.8, 3.8);
    const angle = THREE.MathUtils.degToRad(inst.rotationY);
    let px = p.x + Math.sin(angle) * dist;
    let pz = p.z + Math.cos(angle) * dist;
    if (!isWalkable(px, pz)) {
      px = THREE.MathUtils.clamp(p.x, -4, 4);
      pz = p.z + dist;
    }
    const py = supportHeightAt(px, pz);

    this.playerPos.set(px, py + EYE_HEIGHT, pz);
    this.velocity.set(0, 0, 0);
    this.yaw = Math.atan2(-(p.x - px), -(p.z - pz));
    this.pitch = -0.08;
    this.selectModel(id);
    this.audio.playSelectClick();
    this.emitSnapshot(true);
  }

  public startExploration(): void {
    this.audio.unlock();
    this.mode = 'playing';
    this.cashierMenuOpen = false;
    this.thirdCamInitialized = false;
    this.syncCharacterAndCupVisibility();
    this.requestPointerLockSafe();
    this.emitSnapshot(true);
  }

  public resumeExploration(): void {
    this.audio.unlock();
    this.mode = 'playing';
    this.cashierMenuOpen = false;
    this.syncCharacterAndCupVisibility();
    this.requestPointerLockSafe();
    this.emitSnapshot(true);
  }

  public pauseExploration(): void {
    this.mode = 'paused';
    this.keys.clear();
    this.audio.setEngineState(false, 0);
    this.exitPointerLockSafe();
    this.emitSnapshot(true);
  }

  public releasePointerForUi(): void {
    this.keys.clear();
    this.audio.setEngineState(false, 0);
    this.exitPointerLockSafe();
    this.emitSnapshot(true);
  }

  public setCashierMenuOpen(open: boolean): void {
    this.cashierMenuOpen = open;
    if (open) {
      this.isDraggingLook = false;
      this.exitPointerLockSafe();
    }
    this.emitSnapshot(true);
  }

  public givePlayerDrink(drink: HeldDrinkInfo): void {
    this.clearHeldCupMesh();
    const cup = createHeldStarbucksCup(drink.kind);
    cup.scale.setScalar(1.08);
    this.heldCupAnchor.add(cup);
    this.heldCupMesh = cup;
    this.heldDrink = drink;
    this.sipTimer = 0;
    this.sipSoundPlayed = false;
    this.character.setHeldDrink(drink);
    this.syncCharacterAndCupVisibility();
    this.audio.playCashRegister();
    this.emitSnapshot(true);
  }

  public finishHeldDrink(): void {
    if (!this.heldDrink || this.sipTimer > 0) return;
    this.sipTimer = SIP_DURATION;
    this.sipSoundPlayed = false;
  }

  private completeHeldDrink(): void {
    if (!this.heldDrink) return;
    const finishedName = this.heldDrink.name;
    this.clearHeldCupMesh();
    this.character.setHeldDrink(null);
    this.heldDrink = null;
    this.sipTimer = 0;
    this.sipSoundPlayed = false;
    this.syncCharacterAndCupVisibility();
    this.callbacks.onNotify('info', `${finishedName} içildi.`);
    this.emitSnapshot(true);
  }

  private clearHeldCupMesh(): void {
    if (!this.heldCupMesh) return;
    this.heldCupAnchor.remove(this.heldCupMesh);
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

  public setTimePreset(preset: TimePreset): void {
    this.timePreset = preset;
    this.targetTimeConfig = TIME_CONFIGS[preset];
    savePrefs({ timePreset: preset });
    this.emitSnapshot(true);
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    savePrefs({ muted });
    this.emitSnapshot(true);
  }

  public toggleZoom(): void {
    this.zoomToggled = !this.zoomToggled;
    this.emitSnapshot(true);
  }

  public resetPlayerPosition(silent = false): void {
    if (this.drivingModelId) {
      this.exitVehicle(false);
    }
    this.sittingSeat = null;
    this.waveTimer = 0;
    this.crouching = false;
    this.currentEyeHeight = EYE_HEIGHT;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.pendingSlideJumpBoost = false;
    this.sprintBuild = 0;
    this.momentumCarryTimer = 0;
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.charTurnRate = 0;
    this.pendingLandingImpact = 0;
    this.camLandingDip = 0;
    this.camLandingDipVel = 0;
    this.camStrafeRoll = 0;
    this.driveImpactShake = 0;
    this.driveImpactCooldown = 0;
    const groundY = supportHeightAt(SPAWN_POS.x, SPAWN_POS.z);
    this.playerPos.set(SPAWN_POS.x, groundY + EYE_HEIGHT, SPAWN_POS.z);
    this.velocity.set(0, 0, 0);
    this.yaw = SPAWN_YAW;
    this.charYaw = SPAWN_YAW + Math.PI;
    this.pitch = SPAWN_PITCH;
    this.grounded = true;
    this.zoomToggled = false;
    this.nearCashier = false;
    this.lastStairStep = -1;
    this.stairStepKick = 0;
    this.thirdCamInitialized = false;
    this.currentSurface = surfaceTypeAt(SPAWN_POS.x, SPAWN_POS.z);
    this.character.root.position.set(SPAWN_POS.x, groundY, SPAWN_POS.z);
    this.character.root.rotation.set(0, this.charYaw, 0);
    this.character.root.scale.setScalar(1);
    this.syncCharacterAndCupVisibility();
    if (!silent) {
      this.audio.playSelectClick();
      this.callbacks.onNotify('info', 'İstiklal Caddesi başlangıcına dönüldü.');
      this.emitSnapshot(true);
    }
  }

  private requestPointerLockSafe(): void {
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock && document.pointerLockElement !== el) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Fallback click-drag look remains active
    }
  }

  private exitPointerLockSafe(): void {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  private applyTimeInstant(cfg: TimeConfig): void {
    this.sunOffset.set(...cfg.sunPos);
    this.sunLight.position.set(
      this.playerPos.x + this.sunOffset.x,
      this.sunOffset.y,
      this.playerPos.z + this.sunOffset.z,
    );
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.rimLight.color.setHex(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;
    this.fog.color.setHex(cfg.fogColor);
    this.fog.density = cfg.fogDensity;
    (this.scene.background as THREE.Color).setHex(cfg.horizon);
    this.renderer.toneMappingExposure = cfg.exposure;
    this.currentNightFactor = cfg.nightFactor;

    this.world.skyUniforms.uZenithColor.value.setHex(cfg.zenith);
    this.world.skyUniforms.uHorizonColor.value.setHex(cfg.horizon);
    this.world.skyUniforms.uSunColor.value.setHex(cfg.sunColor);
    this.world.skyUniforms.uSunDir.value.set(...cfg.sunPos).normalize();
    this.world.skyUniforms.uNightFactor.value = cfg.nightFactor;
  }

  private dampLighting(dt: number): void {
    const cfg = this.targetTimeConfig;
    const k = 3.8;
    this.sunOffset.set(
      THREE.MathUtils.damp(this.sunOffset.x, cfg.sunPos[0], k, dt),
      THREE.MathUtils.damp(this.sunOffset.y, cfg.sunPos[1], k, dt),
      THREE.MathUtils.damp(this.sunOffset.z, cfg.sunPos[2], k, dt),
    );
    // Keep shadow frustum centered around the player across the expanded city
    this.sunLight.position.set(
      this.playerPos.x + this.sunOffset.x,
      this.sunOffset.y,
      this.playerPos.z + this.sunOffset.z,
    );
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.sunLight.target.updateMatrixWorld();

    const alpha = 1 - Math.exp(-k * dt);
    this.sunLight.color.lerp(_tmpColor.setHex(cfg.sunColor), alpha);
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, cfg.sunIntensity, k, dt);
    this.hemiLight.color.lerp(_tmpColor.setHex(cfg.hemiSky), alpha);
    this.hemiLight.groundColor.lerp(_tmpColor.setHex(cfg.hemiGround), alpha);
    this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, cfg.hemiIntensity, k, dt);
    this.rimLight.color.lerp(_tmpColor.setHex(cfg.rimColor), alpha);
    this.rimLight.intensity = THREE.MathUtils.damp(this.rimLight.intensity, cfg.rimIntensity, k, dt);
    this.fog.color.lerp(_tmpColor.setHex(cfg.fogColor), alpha);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, cfg.fogDensity, k, dt);
    (this.scene.background as THREE.Color).lerp(_tmpColor.setHex(cfg.horizon), alpha);
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(this.renderer.toneMappingExposure, cfg.exposure, k, dt);
    this.currentNightFactor = THREE.MathUtils.damp(this.currentNightFactor, cfg.nightFactor, k, dt);

    this.world.skyUniforms.uZenithColor.value.lerp(_tmpColor.setHex(cfg.zenith), alpha);
    this.world.skyUniforms.uHorizonColor.value.lerp(_tmpColor.setHex(cfg.horizon), alpha);
    this.world.skyUniforms.uSunColor.value.lerp(_tmpColor.setHex(cfg.sunColor), alpha);
    this.sunDirTarget.set(...cfg.sunPos).normalize();
    this.world.skyUniforms.uSunDir.value.lerp(this.sunDirTarget, alpha).normalize();
    this.world.skyUniforms.uNightFactor.value = this.currentNightFactor;
  }

  private onResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(this.container.clientHeight || window.innerHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (this.mode === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startExploration();
      }
      return;
    }

    if (e.code === 'Escape') {
      if (this.cashierMenuOpen) {
        return;
      }
      if (this.mode === 'playing') {
        this.pauseExploration();
      } else if (this.mode === 'paused') {
        this.resumeExploration();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.setMuted(!this.audio.isMuted());
      return;
    }

    if (e.code === 'KeyC' && this.mode === 'playing' && !this.drivingModelId && !e.repeat) {
      this.toggleZoom();
      return;
    }

    if (e.code === 'KeyV' && this.mode === 'playing' && !this.cashierMenuOpen && !e.repeat) {
      e.preventDefault();
      this.toggleCameraMode();
      return;
    }

    if (e.code === 'KeyG' && this.mode === 'playing' && !this.drivingModelId && !this.cashierMenuOpen && !e.repeat) {
      e.preventDefault();
      this.triggerWave();
      return;
    }

    if (e.code === 'KeyX' && this.mode === 'playing' && !this.drivingModelId && !this.cashierMenuOpen && !e.repeat) {
      e.preventDefault();
      if (this.sittingSeat) {
        this.standUpFromSeat();
        return;
      }
      if (this.rollTimer > 0 || this.slideTimer > 0) return;

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const isSprintingFast =
        this.grounded &&
        (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
        horizSpeed > 4.9 &&
        !isOnCafeStairs(this.playerPos.x, this.playerPos.z);

      if (isSprintingFast && this.slideCooldown <= 0) {
        this.slideTimer = SLIDE_DURATION;
        this.slideCooldown = SLIDE_DURATION + SLIDE_COOLDOWN;
        this.slideDirX = this.velocity.x / horizSpeed;
        this.slideDirZ = this.velocity.z / horizSpeed;
        this.slideStartSpeed = Math.min(10.2, Math.max(SLIDE_INIT_SPEED, horizSpeed * 1.07));
        this.pendingSlideJumpBoost = false;
        this.crouching = true;
        this.audio.playSlide();
        this.emitSnapshot(true);
      } else {
        this.crouching = !this.crouching;
        this.audio.playSelectClick();
        this.emitSnapshot(true);
      }
      return;
    }

    if (e.code === 'KeyQ' && this.mode === 'playing' && !this.drivingModelId && !this.cashierMenuOpen && !e.repeat) {
      e.preventDefault();
      if (this.sittingSeat) {
        this.standUpFromSeat();
        return;
      }
      if (this.grounded && this.rollTimer <= 0 && this.rollCooldown <= 0 && this.slideTimer <= 0) {
        const moveZ =
          (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
          (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
        const moveX =
          (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
          (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

        let dx = Math.sin(this.charYaw);
        let dz = Math.cos(this.charYaw);
        if (moveZ !== 0 || moveX !== 0) {
          _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
          _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
          _v1.set(0, 0, 0).addScaledVector(_forward, moveZ).addScaledVector(_right, moveX).normalize();
          dx = _v1.x;
          dz = _v1.z;
        }
        this.rollDirX = dx;
        this.rollDirZ = dz;
        this.charYaw = Math.atan2(dx, dz);
        this.rollTimer = ROLL_DURATION;
        this.rollCooldown = ROLL_DURATION + ROLL_COOLDOWN;
        this.crouching = false;
        this.audio.playDashRoll();
        this.emitSnapshot(true);
      }
      return;
    }

    if (e.code === 'KeyF' && this.mode === 'playing' && !this.drivingModelId && !e.repeat) {
      if (this.heldDrink) {
        e.preventDefault();
        this.finishHeldDrink();
        return;
      }
    }

    if (e.code === 'KeyE' && this.mode === 'playing' && !e.repeat) {
      if (this.drivingModelId) {
        e.preventDefault();
        this.exitVehicle(true);
        return;
      }
      if (this.sittingSeat) {
        e.preventDefault();
        this.standUpFromSeat();
        return;
      }
      if (this.nearCashier && (!this.targetHint || this.targetHint.kind === 'cashier')) {
        e.preventDefault();
        this.audio.playSelectClick();
        this.callbacks.onOpenCashier();
        return;
      }
      if (this.targetHint?.kind === 'cashier') {
        e.preventDefault();
        this.audio.playSelectClick();
        this.callbacks.onOpenCashier();
        return;
      }
      if (this.targetHint?.kind === 'door') {
        e.preventDefault();
        const door = this.world.doors.find((d) => d.id === this.targetHint?.id);
        if (door) {
          door.isOpen = !door.isOpen;
          this.audio.playDoorToggle(door.isOpen);
          this.targetHint = {
            ...this.targetHint,
            name: door.isOpen ? `${door.name} (Kapat)` : `${door.name} (Aç)`,
          };
          this.emitSnapshot(true);
        }
        return;
      }
      if (this.targetHint?.kind === 'seat') {
        const seat = this.world.seats.find((s) => s.id === this.targetHint?.id);
        if (seat) {
          e.preventDefault();
          this.sitOnSeat(seat);
          return;
        }
      }
      if (this.targetHint?.kind === 'model') {
        const targeted = this.instances.get(this.targetHint.id);
        if (targeted?.isDriveable) {
          e.preventDefault();
          this.enterVehicle(targeted.id);
          return;
        }
      }
      const nearbyCar = this.findNearbyDriveableModel();
      if (nearbyCar) {
        e.preventDefault();
        this.enterVehicle(nearbyCar.id);
        return;
      }
      const nearbySeat = this.findNearbySeat();
      if (nearbySeat) {
        e.preventDefault();
        this.sitOnSeat(nearbySeat);
        return;
      }
      if (!this.targetHint) return;
      e.preventDefault();
      this.selectModel(this.targetHint.id);
      this.audio.playSelectClick();
      this.exitPointerLockSafe();
      this.callbacks.onOpenInspector(this.targetHint.id);
      return;
    }

    if (e.code === 'Space' && this.mode === 'playing') {
      e.preventDefault();
      if (this.sittingSeat) {
        this.standUpFromSeat();
      } else if (!this.drivingModelId && this.rollTimer <= 0) {
        if (this.slideTimer > 0) {
          this.slideTimer = 0;
          this.pendingSlideJumpBoost = true;
        }
        if (this.crouching) {
          this.crouching = false;
          this.emitSnapshot(true);
        }
        this.jumpBufferTimer = 0.15;
      }
    }

    this.keys.add(e.code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
    // Variable jump height: releasing Space early trims upward velocity for crisp short hops
    if (e.code === 'Space' && !this.grounded && !this.drivingModelId && this.velocity.y > 2.4) {
      this.velocity.y *= 0.56;
    }
  }

  private onBlur(): void {
    this.keys.clear();
    this.isDraggingLook = false;
  }

  private onPointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.keys.clear();
    }
    this.emitSnapshot(true);
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.mode !== 'playing') return;
    this.audio.unlock();

    if (e.button === 0 && !this.pointerLocked) {
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.button === 0) {
      this.isDraggingLook = false;
    }
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.mode !== 'playing') return;
    const sens = this.zoomToggled ? 0.00105 : 0.0022;

    if (this.drivingModelId) {
      let dx = 0;
      let dy = 0;
      if (this.pointerLocked) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.isDraggingLook) {
        dx = (e.clientX - this.lastPointerX) * 1.4;
        dy = (e.clientY - this.lastPointerY) * 1.4;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      if (dx !== 0 || dy !== 0) {
        this.driveOrbitYaw -= dx * sens;
        this.driveOrbitPitch = THREE.MathUtils.clamp(
          this.driveOrbitPitch + dy * sens,
          -0.08,
          0.72,
        );
        this.driveMouseIdleTimer = 0;
      }
      return;
    }

    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.35, 1.35);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.4, -1.35, 1.35);
    }
  }

  private resolveCollisions(
    nx: number,
    nz: number,
    feetY: number,
    radius = PLAYER_RADIUS,
    ignoreModelId?: string,
  ): [number, number] {
    let x = nx;
    let z = nz;

    const pushCircle = (col: CircleCollider) => {
      if (ignoreModelId && col.id === ignoreModelId) return;
      if (col.minY !== undefined && feetY < col.minY) return;
      if (col.maxY !== undefined && feetY >= col.maxY) return;
      const dx = x - col.x;
      const dz = z - col.z;
      const minDist = col.radius + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      }
    };

    const pushBox = (b: BoxCollider) => {
      if (b.minY !== undefined && feetY < b.minY) return;
      if (b.maxY !== undefined && feetY >= b.maxY) return;
      const cx = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const push = radius - d;
        x += (dx / d) * push;
        z += (dz / d) * push;
      }
    };

    for (const b of this.world.boxColliders) pushBox(b);
    for (const door of this.world.doors) {
      if (ignoreModelId || (feetY < 2.2 && Math.abs(door.currentAngle) < 0.55)) {
        pushBox(door.closedCollider);
      }
    }
    for (const c of this.world.circleColliders) pushCircle(c);
    for (const inst of this.instances.values()) {
      if (inst.collider) pushCircle(inst.collider);
    }

    return [x, z];
  }

  private collectVehicleObstacles(ignoreModelId: string): VehicleObstacles {
    if (this.vehicleBoxObstacles.length === 0) {
      for (const b of this.world.boxColliders) {
        this.vehicleBoxObstacles.push(b);
      }
      // Keep doorway colliders always solid for vehicles so cars never enter Starbucks
      for (const door of this.world.doors) {
        this.vehicleBoxObstacles.push(door.closedCollider);
      }
    }

    const circles = this.vehicleCircleScratch;
    circles.length = 0;
    for (let i = 0; i < this.world.circleColliders.length; i++) {
      circles.push(this.world.circleColliders[i]);
    }
    for (const other of this.instances.values()) {
      if (other.collider && other.id !== ignoreModelId) {
        circles.push(other.collider);
      }
    }

    return {
      boxes: this.vehicleBoxObstacles,
      circles,
      ignoreCircleId: ignoreModelId,
    };
  }

  private updateCashierBubble(): void {
    const currentFeetY = this.playerPos.y - EYE_HEIGHT;
    const dist = Math.hypot(
      this.playerPos.x - CASHIER_TRIGGER_POS.x,
      this.playerPos.z - CASHIER_TRIGGER_POS.z,
    );
    const showRange =
      this.mode === 'playing' && currentFeetY < 2.0 && (dist < 3.1 || this.cashierMenuOpen);

    if (!showRange) {
      if (this.lastBubbleVisible) {
        this.lastBubbleVisible = false;
        this.callbacks.onCashierBubbleFrame(false, 0, 0);
      }
      return;
    }

    this.camera.updateMatrixWorld();
    _projVec.set(CASHIER_WORLD_POS.x, CASHIER_WORLD_POS.y + 1.9, CASHIER_WORLD_POS.z);
    _projVec.project(this.camera);

    const inFront = _projVec.z >= -1 && _projVec.z <= 1;
    if (!inFront) {
      if (this.lastBubbleVisible) {
        this.lastBubbleVisible = false;
        this.callbacks.onCashierBubbleFrame(false, 0, 0);
      }
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = ((_projVec.x + 1) * 0.5) * w;
    const sy = ((-_projVec.y + 1) * 0.5) * h;

    const onViewport = sx > -80 && sx < w + 80 && sy > 20 && sy < h + 40;
    if (onViewport) {
      this.lastBubbleVisible = true;
      this.callbacks.onCashierBubbleFrame(true, sx, sy);
    } else if (this.lastBubbleVisible) {
      this.lastBubbleVisible = false;
      this.callbacks.onCashierBubbleFrame(false, 0, 0);
    }
  }

  /**
   * Pulls the third-person camera inward whenever a solid building or wall sits
   * between the character's shoulder pivot and the ideal camera position.
   */
  private clipThirdPersonCamera(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    feetY: number,
  ): boolean {
    const dx = target.x - origin.x;
    const dz = target.z - origin.z;
    let bestT = 1.0;
    const margin = 0.24;

    for (const b of this.world.boxColliders) {
      if (b.minY !== undefined && feetY < b.minY) continue;
      if (b.maxY !== undefined && feetY >= b.maxY) continue;
      const bw = b.maxX - b.minX;
      const bd = b.maxZ - b.minZ;
      // Only clip against actual walls & solid buildings (skip low café tables/chairs)
      const isWall = Math.min(bw, bd) < 0.55 && Math.max(bw, bd) >= 1.4;
      const isBuilding = bw >= 2.8 && bd >= 2.8;
      if (!isWall && !isBuilding) continue;

      const minX = b.minX - margin;
      const maxX = b.maxX + margin;
      const minZ = b.minZ - margin;
      const maxZ = b.maxZ + margin;

      let tMin = 0;
      let tMax = bestT;

      if (Math.abs(dx) < 1e-6) {
        if (origin.x < minX || origin.x > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - origin.x) * inv;
        let t2 = (maxX - origin.x) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (origin.z < minZ || origin.z > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - origin.z) * inv;
        let t2 = (maxZ - origin.z) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin > 0.06 && tMin < bestT) {
        bestT = tMin;
      }
    }

    if (bestT < 0.999) {
      const clampedT = Math.max(0.18, bestT);
      target.lerpVectors(origin, target, clampedT);
      return true;
    }
    return false;
  }

  private updatePlayer(dt: number): void {
    // Advance one-shot character gestures & athletic cooldowns
    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - dt);
    }
    if (this.slideCooldown > 0) {
      this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    }
    if (this.rollCooldown > 0) {
      this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    }
    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.slideTimer === 0 && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'))) {
        this.crouching = false;
        this.emitSnapshot(true);
      }
    }
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    if (this.sipTimer > 0) {
      this.sipTimer = Math.max(0, this.sipTimer - dt);
      const sipProg = 1 - this.sipTimer / SIP_DURATION;
      if (!this.sipSoundPlayed && sipProg >= 0.35) {
        this.sipSoundPlayed = true;
        this.audio.playSip();
      }
      if (this.sipTimer === 0) {
        this.completeHeldDrink();
      }
    }

    const moveZ =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const moveX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Pressing Shift while moving forward in crouch smoothly transitions back to sprinting
    if (this.crouching && this.slideTimer === 0 && shiftHeld && (moveZ !== 0 || moveX !== 0)) {
      this.crouching = false;
      this.emitSnapshot(true);
    }
    const sprinting = shiftHeld && !this.crouching && this.slideTimer === 0 && this.rollTimer === 0;

    // Automatically stand up smoothly when pressing WASD while seated
    if (this.sittingSeat && (moveZ !== 0 || moveX !== 0)) {
      this.standUpFromSeat(true);
    }

    let onStairs = false;
    let climbingUp = true;
    let horizSpeed = 0;
    let bobOffset = 0;
    let landingImpactThisFrame = this.pendingLandingImpact;
    this.pendingLandingImpact = 0;

    if (this.sittingSeat) {
      this.velocity.set(0, 0, 0);
      this.grounded = true;
      this.charTurnRate = 0;
      this.playerPos.set(this.sittingSeat.x, this.sittingSeat.y + EYE_HEIGHT, this.sittingSeat.z);
      this.currentSurface = surfaceTypeAt(this.sittingSeat.x, this.sittingSeat.z);
      this.charYaw = this.sittingSeat.facingYaw;
    } else {
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      _v1.set(0, 0, 0);
      if (moveZ !== 0) _v1.addScaledVector(_forward, moveZ);
      if (moveX !== 0) _v1.addScaledVector(_right, moveX);
      const hasMoveInput = _v1.lengthSq() > 0;
      if (hasMoveInput) _v1.normalize();

      onStairs = isOnCafeStairs(this.playerPos.x, this.playerPos.z);
      const insideCafeNow = isInsideCafe(this.playerPos.x, this.playerPos.z);
      if (onStairs) {
        climbingUp = _v1.x > 0.12;
      }

      if (this.rollTimer > 0) {
        const rollProg = 1 - this.rollTimer / ROLL_DURATION;
        const rollSpeedNow = ROLL_SPEED * (0.68 + 0.48 * Math.sin(rollProg * Math.PI));
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, this.rollDirX * rollSpeedNow, 18, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, this.rollDirZ * rollSpeedNow, 18, dt);
        this.sprintBuild = Math.max(0, this.sprintBuild - 0.65 * dt);
      } else if (this.slideTimer > 0) {
        const slideProg = 1 - this.slideTimer / SLIDE_DURATION;
        // High-momentum burst smoothly decaying via surface friction, with subtle lateral steer
        const slideSpeedNow = THREE.MathUtils.lerp(
          this.slideStartSpeed,
          CROUCH_SPEED * 0.95,
          slideProg * slideProg,
        );
        const steerX = hasMoveInput ? _v1.x * 0.14 : 0;
        const steerZ = hasMoveInput ? _v1.z * 0.14 : 0;
        const targetVx = (this.slideDirX + steerX) * slideSpeedNow;
        const targetVz = (this.slideDirZ + steerZ) * slideSpeedNow;
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, 11, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, 11, dt);
      } else {
        const nextMomentum = stepCharacterMomentum(
          {
            vx: this.velocity.x,
            vz: this.velocity.z,
            sprintBuild: this.sprintBuild,
            carryBoostTimer: this.momentumCarryTimer,
          },
          {
            inputX: _v1.x,
            inputZ: _v1.z,
            hasInput: hasMoveInput,
            sprinting,
            crouching: this.crouching,
            grounded: this.grounded,
            onStairs,
            climbingUp,
            insideCafe: insideCafeNow,
            dt,
          },
        );
        this.velocity.x = nextMomentum.vx;
        this.velocity.z = nextMomentum.vz;
        this.sprintBuild = nextMomentum.sprintBuild;
        this.momentumCarryTimer = nextMomentum.carryBoostTimer;
      }

      if (this.grounded) {
        this.coyoteTimer = 0.13;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        if (this.jumpBufferTimer === 0) {
          this.pendingSlideJumpBoost = false;
        }
      }
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && this.rollTimer <= 0) {
        if (this.pendingSlideJumpBoost) {
          const boosted = computeSlideJumpBoost({
            vx: this.velocity.x,
            vz: this.velocity.z,
            slideDirX: this.slideDirX,
            slideDirZ: this.slideDirZ,
            inputX: _v1.x,
            inputZ: _v1.z,
            hasInput: hasMoveInput,
            sprintBuild: this.sprintBuild,
          });
          this.velocity.x = boosted.vx;
          this.velocity.z = boosted.vz;
          this.sprintBuild = boosted.sprintBuild;
          this.momentumCarryTimer = boosted.carryBoostTimer;
          this.velocity.y = JUMP_VELOCITY * 1.04;
          this.pendingSlideJumpBoost = false;
        } else {
          this.velocity.y = JUMP_VELOCITY;
        }
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.audio.playJump();
      }

      const prevPosX = this.playerPos.x;
      const prevPosZ = this.playerPos.z;
      const expectedHorizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const currentFeetY = this.playerPos.y - EYE_HEIGHT;
      let nextX = this.playerPos.x + this.velocity.x * dt;
      let nextZ = this.playerPos.z + this.velocity.z * dt;
      [nextX, nextZ] = this.resolveCollisions(nextX, nextZ, currentFeetY);

      if (isWalkable(nextX, nextZ)) {
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;
      } else if (isWalkable(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
        this.velocity.z = 0;
      } else if (isWalkable(this.playerPos.x, nextZ)) {
        this.playerPos.z = nextZ;
        this.velocity.x = 0;
      } else {
        this.velocity.x *= 0.2;
        this.velocity.z *= 0.2;
      }

      const actualHorizSpeed =
        Math.hypot(this.playerPos.x - prevPosX, this.playerPos.z - prevPosZ) / Math.max(dt, 0.001);
      this.sprintBuild = bleedMomentumOnCollision(
        this.sprintBuild,
        expectedHorizSpeed,
        actualHorizSpeed,
      );

      const groundY = supportHeightAt(this.playerPos.x, this.playerPos.z, currentFeetY);
      const feetY = this.playerPos.y - EYE_HEIGHT;
      const wasGrounded = this.grounded;

      if (!this.grounded || this.velocity.y > 0) {
        // Subtle apex hang-time + snappy fall gravity for responsive athletic jumps
        const gravScale =
          Math.abs(this.velocity.y) < 1.35 ? 0.78 : this.velocity.y < 0 ? 1.18 : 1.0;
        this.velocity.y -= GRAVITY * gravScale * dt;
        const nextFeet = feetY + this.velocity.y * dt;
        if (nextFeet <= groundY) {
          const fallSpeed = Math.abs(this.velocity.y);
          this.playerPos.y = groundY + EYE_HEIGHT;
          this.velocity.y = 0;
          this.grounded = true;
          if (!wasGrounded) {
            const impactNorm = THREE.MathUtils.clamp((fallSpeed - 2.0) / 8.2, 0.3, 1.35);
            landingImpactThisFrame = impactNorm;
            this.camLandingDipVel -= impactNorm * 1.15;
            this.audio.playLand(surfaceTypeAt(this.playerPos.x, this.playerPos.z), impactNorm);
          }
        } else {
          this.playerPos.y = nextFeet + EYE_HEIGHT;
        }
      } else {
        const yDamp = onStairs ? 23 : 18;
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, groundY + EYE_HEIGHT, yDamp, dt);
      }

      this.currentSurface = surfaceTypeAt(this.playerPos.x, this.playerPos.z);
      horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);

      // Smoothly turn character body & track signed turnRate for banking lean
      const prevCharYaw = this.charYaw;
      if (this.rollTimer > 0) {
        const targetCharYaw = Math.atan2(this.rollDirX, this.rollDirZ);
        const diff = shortestAngleDiff(this.charYaw, targetCharYaw);
        this.charYaw += diff * (1 - Math.exp(-18 * dt));
      } else if (this.slideTimer > 0) {
        const targetCharYaw = Math.atan2(this.slideDirX, this.slideDirZ);
        const diff = shortestAngleDiff(this.charYaw, targetCharYaw);
        this.charYaw += diff * (1 - Math.exp(-14 * dt));
      } else if (horizSpeed > 0.3) {
        const targetCharYaw = Math.atan2(this.velocity.x, this.velocity.z);
        const diff = shortestAngleDiff(this.charYaw, targetCharYaw);
        const turnLambda = sprinting ? 11.5 : 13.5;
        this.charYaw += diff * (1 - Math.exp(-turnLambda * dt));
      } else if (this.cameraMode === 'first') {
        const targetCharYaw = this.yaw + Math.PI;
        const diff = shortestAngleDiff(this.charYaw, targetCharYaw);
        this.charYaw += diff * (1 - Math.exp(-10 * dt));
      } else {
        // Classic 3rd-person idle turn-in-place when camera orbits past character's shoulders
        const idleDiff = shortestAngleDiff(this.charYaw, this.yaw + Math.PI);
        if (Math.abs(idleDiff) > 1.25) {
          this.charYaw += (idleDiff - Math.sign(idleDiff) * 1.1) * (1 - Math.exp(-7.5 * dt));
        }
      }

      const instantTurnRate = shortestAngleDiff(prevCharYaw, this.charYaw) / Math.max(dt, 0.001);
      this.charTurnRate = THREE.MathUtils.damp(
        this.charTurnRate,
        THREE.MathUtils.clamp(instantTurnRate, -8, 8),
        12,
        dt,
      );

      // Smooth stair step kick & subtle 1st-person head-bob
      const currentStep =
        onStairs && this.grounded ? stairStepIndexAt(this.playerPos.x, this.playerPos.z) : -1;
      if (currentStep >= 0) {
        if (this.lastStairStep >= 0 && currentStep !== this.lastStairStep) {
          const goingUp = currentStep > this.lastStairStep;
          this.stairStepKick = goingUp ? 0.038 : -0.028;
        }
        this.lastStairStep = currentStep;
        this.stairStepKick = THREE.MathUtils.damp(this.stairStepKick, 0, 14, dt);
        bobOffset = this.stairStepKick;
        this.bobTime = 0;
        this.lastStepPhase = 0;
      } else {
        this.lastStairStep = -1;
        this.stairStepKick = THREE.MathUtils.damp(this.stairStepKick, 0, 16, dt);
        if (this.grounded && horizSpeed > 0.4 && this.slideTimer === 0 && this.rollTimer === 0) {
          const bobRate = this.crouching ? 6.6 : sprinting ? 11.6 : 8.2;
          const bobAmp = this.crouching ? 0.018 : sprinting ? 0.048 : 0.028;
          this.bobTime += dt * bobRate;
          bobOffset = Math.sin(this.bobTime) * bobAmp + this.stairStepKick;
        } else {
          this.bobTime = 0;
          this.lastStepPhase = 0;
          bobOffset = this.stairStepKick;
        }
      }
    }

    // Damped spring for tactile camera landing dip
    const dipForce = -110 * this.camLandingDip - 16 * this.camLandingDipVel;
    this.camLandingDipVel += dipForce * dt;
    this.camLandingDip = THREE.MathUtils.clamp(this.camLandingDip + this.camLandingDipVel * dt, -0.18, 0.06);

    // Subtle 1st-person strafe/slide banking roll
    const targetRoll =
      this.slideTimer > 0
        ? -0.048
        : this.grounded && !this.sittingSeat
          ? -moveX * (sprinting ? 0.018 : 0.011)
          : 0;
    this.camStrafeRoll = THREE.MathUtils.damp(this.camStrafeRoll, targetRoll, 11, dt);

    const activeFeetY = this.sittingSeat
      ? this.sittingSeat.y + (this.sittingSeat.seatHeightOffset ?? 0)
      : this.playerPos.y - EYE_HEIGHT;

    // Proximity to Starbucks cashier (speech bubble + E to order, no forced popup!)
    const cashierDist = Math.hypot(
      this.playerPos.x - CASHIER_TRIGGER_POS.x,
      this.playerPos.z - CASHIER_TRIGGER_POS.z,
    );
    const nextNearCashier = !this.sittingSeat && activeFeetY < 2.0 && cashierDist < 2.55;
    if (!nextNearCashier && cashierDist > 2.95 && this.cashierMenuOpen) {
      this.cashierMenuOpen = false;
      this.callbacks.onLeaveCashier();
    }
    if (nextNearCashier !== this.nearCashier) {
      this.nearCashier = nextNearCashier;
      this.emitSnapshot(true);
    }

    // Spatial water murmur based on proximity to Mihrimah Şadırvan or III. Ahmet Çeşmesi
    const sadyDist = Math.hypot(
      this.playerPos.x - SADIRVAN_POS.x,
      this.playerPos.z - SADIRVAN_POS.z,
    );
    const cesmeDist = Math.hypot(
      this.playerPos.x - CESME_POS.x,
      this.playerPos.z - CESME_POS.z,
    );
    this.audio.updateFountainDistance(Math.min(sadyDist, cesmeDist));

    // Continuous speed-proportional dynamic FOV (zoom overrides momentum FOV)
    const targetFov = computeDynamicFov({
      horizSpeed,
      zoomed: this.zoomToggled,
      sliding: this.slideTimer > 0,
    });
    const nextFov = THREE.MathUtils.damp(this.currentFov, targetFov, 8.5, dt);
    if (Math.abs(nextFov - this.currentFov) > 0.01) {
      this.currentFov = nextFov;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Update 3D playable character transform & procedural animation
    this.character.root.position.set(this.playerPos.x, activeFeetY, this.playerPos.z);
    this.character.root.rotation.set(0, this.charYaw, 0);
    this.character.root.scale.setScalar(1);

    const sipProgress = this.sipTimer > 0 ? 1 - this.sipTimer / SIP_DURATION : 0;
    const waveProgress = this.waveTimer > 0 ? 1 - this.waveTimer / WAVE_DURATION : 0;
    const slideProgress = this.slideTimer > 0 ? 1 - this.slideTimer / SLIDE_DURATION : 0;
    const rollProgress = this.rollTimer > 0 ? 1 - this.rollTimer / ROLL_DURATION : 0;
    const lookYawDelta = shortestAngleDiff(this.charYaw, this.yaw + Math.PI);

    const animEvents = this.character.update(
      {
        posture: this.sittingSeat ? 'sitting' : 'standing',
        horizSpeed,
        sprinting,
        crouching: this.crouching,
        grounded: this.grounded,
        verticalVel: this.velocity.y,
        turnRate: this.charTurnRate,
        slideProgress,
        rollProgress,
        landingImpact: landingImpactThisFrame,
        onStairs,
        stairClimbingUp: climbingUp,
        hasDrink: Boolean(this.heldDrink),
        sipProgress,
        waveProgress,
        steerAngle: 0,
        lookYawDelta,
        lookPitch: this.pitch,
        elapsed: this.elapsed,
      },
      dt,
    );

    // Footstep audio synced directly to character's actual sneaker ground-strike frame
    if (
      animEvents.footstep &&
      this.grounded &&
      !this.sittingSeat &&
      this.slideTimer === 0 &&
      this.rollTimer === 0
    ) {
      const stepSurface = onStairs ? 'wood' : this.currentSurface;
      const volScale = this.crouching ? 0.55 : 1.0;
      this.audio.playFootstep(stepSurface, sprinting, volScale);
    }

    // Smooth eye/pivot stature transition for stand / crouch / slide / roll
    const targetEyeOffset = this.sittingSeat
      ? 1.18
      : this.slideTimer > 0
        ? 0.78
        : this.rollTimer > 0
          ? 1.02
          : this.crouching
            ? CROUCH_EYE_HEIGHT
            : EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEyeOffset, 13, dt);

    // Gentle sway + animated sip lift on first-person held Starbucks cup
    if (this.heldCupMesh) {
      const swayX = Math.cos(this.bobTime * 0.5) * (horizSpeed > 0.5 ? 0.008 : 0.0015);
      const swayY = Math.abs(Math.sin(this.bobTime * 0.5)) * (horizSpeed > 0.5 ? 0.009 : 0.0015);
      const sipLift = sipProgress > 0 ? Math.sin(sipProgress * Math.PI) : 0;
      this.heldCupAnchor.position.set(
        0.24 + swayX - sipLift * 0.14,
        -0.25 - swayY + bobOffset * 0.25 + this.camLandingDip * 0.22 + Math.sin(this.elapsed * 1.8) * 0.002 + sipLift * 0.14,
        -0.44 + sipLift * 0.12,
      );
      this.heldCupAnchor.rotation.set(0.08 + sipLift * 0.48, -0.25, 0.06 + sipLift * 0.18);
    }

    // Position camera for either 3rd-person (default) or 1st-person mode
    if (this.cameraMode === 'third') {
      const cosP = Math.cos(this.pitch);
      const sinP = Math.sin(this.pitch);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      // Camera forward direction matches 1st-person look direction exactly
      _v3.set(-sinY * cosP, sinP, -cosY * cosP);

      const pivotHeight = this.sittingSeat
        ? 1.1
        : Math.max(0.74, this.currentEyeHeight - 0.18) + this.camLandingDip * 0.55;
      const shoulderOffset = 0.22;
      _camPivot.set(
        this.playerPos.x + cosY * shoulderOffset,
        activeFeetY + pivotHeight,
        this.playerPos.z - sinY * shoulderOffset,
      );

      const insideCafe = isInsideCafe(this.playerPos.x, this.playerPos.z);
      const speedPull =
        !insideCafe && !this.sittingSeat
          ? THREE.MathUtils.clamp((horizSpeed - 4.4) * 0.088, 0, 0.54)
          : 0;
      const baseDist = this.sittingSeat
        ? 2.35
        : insideCafe
          ? 2.35
          : this.crouching
            ? 2.75
            : 3.12;
      const camDist = baseDist + speedPull;

      _camIdeal.set(
        _camPivot.x - _v3.x * camDist,
        _camPivot.y - _v3.y * camDist + (this.slideTimer > 0 ? 0.04 : 0.14),
        _camPivot.z - _v3.z * camDist,
      );

      // Keep camera safely above floor and beneath Starbucks ceilings
      const camGround = supportHeightAt(_camIdeal.x, _camIdeal.z, activeFeetY);
      _camIdeal.y = Math.max(_camIdeal.y, camGround + 0.35);
      if (insideCafe) {
        _camIdeal.y = Math.min(_camIdeal.y, 3.35);
      }

      const clipped = this.clipThirdPersonCamera(_camPivot, _camIdeal, activeFeetY);

      if (!this.thirdCamInitialized || clipped) {
        this.thirdCamPos.copy(_camIdeal);
        this.thirdCamInitialized = true;
      } else {
        const camFollow = this.slideTimer > 0 || this.rollTimer > 0 ? 18 : 15;
        this.thirdCamPos.x = THREE.MathUtils.damp(this.thirdCamPos.x, _camIdeal.x, camFollow, dt);
        this.thirdCamPos.y = THREE.MathUtils.damp(this.thirdCamPos.y, _camIdeal.y, camFollow, dt);
        this.thirdCamPos.z = THREE.MathUtils.damp(this.thirdCamPos.z, _camIdeal.z, camFollow, dt);
      }

      this.thirdCamLook.set(
        _camPivot.x + _v3.x * 6.0,
        _camPivot.y + _v3.y * 6.0,
        _camPivot.z + _v3.z * 6.0,
      );

      this.camera.position.copy(this.thirdCamPos);
      this.camera.lookAt(this.thirdCamLook);
    } else {
      _camEuler.set(this.pitch, this.yaw, this.camStrafeRoll, 'YXZ');
      this.camera.quaternion.setFromEuler(_camEuler);
      const eyeY = activeFeetY + this.currentEyeHeight + bobOffset + this.camLandingDip;
      this.camera.position.set(this.playerPos.x, eyeY, this.playerPos.z);
    }

    this.updateCashierBubble();

    // Throttled crosshair raycast against cashier, doors, models & nearby seats
    const now = performance.now();
    if (!this.cashierMenuOpen && !this.sittingSeat && now - this.lastRaycastTime > 90) {
      this.lastRaycastTime = now;
      this.raycaster.setFromCamera(this.rayCenter, this.camera);
      const camExtra =
        this.cameraMode === 'third' ? this.camera.position.distanceTo(this.playerPos) : 0;

      // 0. Check Starbucks cashier within reach
      this.raycaster.far = 3.8 + camExtra;
      const cashierHits =
        this.cashierMeshes.length > 0
          ? this.raycaster.intersectObjects(this.cashierMeshes, false)
          : [];
      const closestCashierHit = cashierHits.find(
        (h) => h.point.distanceTo(this.playerPos) <= 4.0,
      );

      // 1. Check interactive shop doors within arm's reach
      this.raycaster.far = 4.5 + camExtra;
      const doorHits =
        this.doorMeshes.length > 0 ? this.raycaster.intersectObjects(this.doorMeshes, false) : [];
      const closestDoorHit = doorHits.find((h) => h.point.distanceTo(this.playerPos) <= 4.6);

      // 2. Check showcase/permanent models & drivable vehicles
      this.raycaster.far = (this.zoomToggled ? 24 : 14) + camExtra;
      const modelHits = this.raycaster.intersectObjects(this.modelsGroup.children, true);
      const closestModelHit = modelHits[0];

      if (
        closestCashierHit &&
        (!closestDoorHit || closestCashierHit.distance <= closestDoorHit.distance) &&
        (!closestModelHit || closestCashierHit.distance <= closestModelHit.distance)
      ) {
        this.targetHint = {
          id: 'starbucks-cashier',
          kind: 'cashier',
          name: 'Sipariş Ver',
          distance: Number(closestCashierHit.point.distanceTo(this.playerPos).toFixed(1)),
        };
      } else if (
        closestDoorHit &&
        (!closestModelHit || closestDoorHit.distance <= closestModelHit.distance)
      ) {
        const doorId = closestDoorHit.object.userData.doorId as string | undefined;
        const door = doorId ? this.world.doors.find((d) => d.id === doorId) : undefined;
        if (door) {
          this.targetHint = {
            id: door.id,
            kind: 'door',
            name: door.isOpen ? `${door.name} (Kapat)` : `${door.name} (Aç)`,
            distance: Number(closestDoorHit.point.distanceTo(this.playerPos).toFixed(1)),
          };
        } else {
          this.targetHint = null;
        }
      } else if (closestModelHit) {
        const hitId = closestModelHit.object.userData.instanceId as string | undefined;
        const inst = hitId ? this.instances.get(hitId) : undefined;
        if (inst) {
          this.targetHint = {
            id: inst.id,
            kind: 'model',
            name: inst.name,
            distance: Number(closestModelHit.point.distanceTo(this.playerPos).toFixed(1)),
            canDrive: Boolean(inst.isDriveable),
          };
        } else {
          this.targetHint = null;
        }
      } else if (this.nearCashier) {
        this.targetHint = {
          id: 'starbucks-cashier',
          kind: 'cashier',
          name: 'Sipariş Ver',
          distance: Number(cashierDist.toFixed(1)),
        };
      } else {
        const nearbyDrive = this.findNearbyDriveableModel();
        if (nearbyDrive) {
          const dist = Math.hypot(
            this.playerPos.x - nearbyDrive.position.x,
            this.playerPos.z - nearbyDrive.position.z,
          );
          this.targetHint = {
            id: nearbyDrive.id,
            kind: 'model',
            name: nearbyDrive.name,
            distance: Number(dist.toFixed(1)),
            canDrive: true,
          };
        } else {
          const nearbySeat = this.findNearbySeat();
          if (nearbySeat) {
            const dist = Math.hypot(
              this.playerPos.x - nearbySeat.x,
              this.playerPos.z - nearbySeat.z,
            );
            this.targetHint = {
              id: nearbySeat.id,
              kind: 'seat',
              name: nearbySeat.name,
              distance: Number(dist.toFixed(1)),
            };
          } else {
            this.targetHint = null;
          }
        }
      }
    } else if (this.sittingSeat) {
      this.targetHint = null;
    }
  }

  private updateVehicle(dt: number): void {
    if (!this.drivingModelId) return;
    const inst = this.instances.get(this.drivingModelId);
    if (!inst) {
      this.exitVehicle(false);
      return;
    }

    const throttle =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const handbrake = this.keys.has('Space');

    const prevSpeed = this.driveSpeed;
    const MAX_FWD = 25.0;
    const MAX_REV = -9.0;

    // Tire-first automotive drivetrain:
    // Engine torque spins the tires first; chassis accelerates strictly via rolling tire traction.
    if (handbrake) {
      this.driveWheelSpeed = THREE.MathUtils.damp(this.driveWheelSpeed, 0, 18, dt);
      this.driveSpeed = THREE.MathUtils.damp(this.driveSpeed, 0, 7.2, dt);
      if (Math.abs(this.driveSpeed) < 0.06) this.driveSpeed = 0;
      if (Math.abs(this.driveWheelSpeed) < 0.06) this.driveWheelSpeed = 0;
    } else if (throttle > 0) {
      if (this.driveSpeed < -0.25) {
        // Service brakes when reversing
        this.driveWheelSpeed = Math.min(0, this.driveWheelSpeed + 26 * dt);
        this.driveSpeed = Math.min(0, this.driveSpeed + 24 * dt);
      } else {
        // Torque curve: punchy launch spooling up the tires, tapering smoothly near top speed
        const speedRatio = THREE.MathUtils.clamp(this.driveWheelSpeed / MAX_FWD, 0, 1);
        const engineTorque = 13.5 * (1 - 0.62 * speedRatio) + 2.4;
        this.driveWheelSpeed = Math.min(MAX_FWD, this.driveWheelSpeed + engineTorque * dt);

        // Tires must visibly spin up before grip bites and accelerates the car
        if (this.driveWheelSpeed > 0.72) {
          const targetChassisSpeed = Math.max(0, this.driveWheelSpeed - 0.55);
          const gripPull = 5.4 + speedRatio * 4.2;
          this.driveSpeed = THREE.MathUtils.damp(this.driveSpeed, targetChassisSpeed, gripPull, dt);
        }
      }
    } else if (throttle < 0) {
      if (this.driveSpeed > 0.25) {
        // Smooth service braking
        this.driveWheelSpeed = Math.max(0, this.driveWheelSpeed - 26 * dt);
        this.driveSpeed = Math.max(0, this.driveSpeed - 24 * dt);
      } else {
        // Reverse gear spins tires backward first, then pulls car in reverse
        const revRatio = THREE.MathUtils.clamp(-this.driveWheelSpeed / -MAX_REV, 0, 1);
        const revTorque = 9.5 * (1 - 0.5 * revRatio) + 1.8;
        this.driveWheelSpeed = Math.max(MAX_REV, this.driveWheelSpeed - revTorque * dt);

        if (this.driveWheelSpeed < -0.58) {
          const targetRevSpeed = Math.min(0, this.driveWheelSpeed + 0.42);
          this.driveSpeed = THREE.MathUtils.damp(this.driveSpeed, targetRevSpeed, 5.2, dt);
        }
      }
    } else {
      // Natural coasting rolling resistance + air drag; tires roll in lockstep with ground speed
      const speedAbsNow = Math.abs(this.driveSpeed);
      const coastDecel = 1.65 + speedAbsNow * 0.085;
      if (speedAbsNow <= coastDecel * dt) {
        this.driveSpeed = 0;
      } else {
        this.driveSpeed -= Math.sign(this.driveSpeed) * coastDecel * dt;
      }
      this.driveWheelSpeed = THREE.MathUtils.damp(this.driveWheelSpeed, this.driveSpeed, 11, dt);
      if (Math.abs(this.driveWheelSpeed) < 0.04 && this.driveSpeed === 0) {
        this.driveWheelSpeed = 0;
      }
    }

    const speedAbs = Math.abs(this.driveSpeed);

    // Progressive front-wheel steering with speed sensitivity & natural caster self-centering
    const maxSteerAngle = 0.52 / (1 + speedAbs * 0.042);
    const targetSteer = steerInput * maxSteerAngle;
    const steerRate = steerInput !== 0 ? 7.8 : 4.2 + Math.min(5.5, speedAbs * 0.45);
    this.driveSteerAngle = THREE.MathUtils.damp(this.driveSteerAngle, targetSteer, steerRate, dt);

    // Ackermann wheelbase kinematics (car turns naturally only while rolling)
    const wheelbase = Math.max(inst.stats.size.z * inst.scale * 0.62, 2.25);
    const yawRate =
      speedAbs > 0.05 ? (this.driveSpeed / wheelbase) * Math.tan(this.driveSteerAngle) : 0;
    let headingRad = THREE.MathUtils.degToRad(inst.rotationY);
    if (Math.abs(yawRate) > 0.0001) {
      headingRad += yawRate * dt;
      inst.rotationY = ((THREE.MathUtils.radToDeg(headingRad) % 360) + 360) % 360;
    }

    // Spin all tires proportionally to wheel surface speed & steer front tires visibly
    for (const w of inst.wheels) {
      const scaledRadius = Math.max(w.radius * inst.scale, 0.18);
      w.spinPivot.rotation.x += (this.driveWheelSpeed / scaledRadius) * dt;
      if (w.isFront) {
        w.steerPivot.rotation.y = this.driveSteerAngle;
      }
    }

    const fwdX = Math.sin(headingRad);
    const fwdZ = Math.cos(headingRad);

    const cabin = inst.cabin;
    const carWidth = cabin
      ? cabin.width * inst.scale
      : Math.max(inst.stats.size.x * inst.scale, 1.65);
    const carLength = cabin
      ? cabin.length * inst.scale
      : Math.max(inst.stats.size.z * inst.scale, 4.2);
    const carHeight = cabin
      ? cabin.height * inst.scale
      : Math.max(inst.stats.size.y * inst.scale, 1.35);
    const roofTop = cabin ? cabin.roofY * inst.scale : carHeight;

    // Full 3-sphere oriented vehicle collision against all buildings, Starbucks, trees, poles, benches & models
    this.driveImpactCooldown = Math.max(0, this.driveImpactCooldown - dt);
    const footprint = buildVehicleFootprint(carWidth, carLength);
    const motion = stepVehicleMotion({
      x: inst.position.x,
      z: inst.position.z,
      headingRad,
      speed: this.driveSpeed,
      dt,
      footprint,
      obstacles: this.collectVehicleObstacles(inst.id),
      bounds: this.vehicleBounds,
    });

    const finalX = motion.x;
    const finalZ = motion.z;
    if (motion.hit) {
      const wasForward = this.driveSpeed >= 0;
      this.driveSpeed = motion.nextSpeed;
      this.driveWheelSpeed = motion.nextSpeed;
      if (motion.impactIntensity > 0) {
        this.drivePitchVisual = THREE.MathUtils.clamp(
          this.drivePitchVisual + (wasForward ? 1 : -1) * motion.impactIntensity * 0.048,
          -0.075,
          0.08,
        );
        if (this.driveImpactCooldown <= 0) {
          this.audio.playVehicleImpact(motion.impactIntensity);
          this.driveImpactShake = Math.min(1, Math.max(this.driveImpactShake, motion.impactIntensity));
          this.driveImpactCooldown = 0.28;
        }
      }
    }
    this.driveImpactShake = THREE.MathUtils.damp(this.driveImpactShake, 0, 12, dt);
    if (this.driveImpactShake < 0.005) this.driveImpactShake = 0;

    const targetY = Math.min(supportHeightAt(finalX, finalZ, 0), 0.16);

    inst.position.x = finalX;
    inst.position.z = finalZ;
    inst.position.y = THREE.MathUtils.damp(inst.position.y, targetY, 12, dt);

    // Realistic suspension pitch (launch squat / brake dive) & cornering body roll
    const longAccel = motion.hit ? 0 : (this.driveSpeed - prevSpeed) / Math.max(dt, 0.001);
    const targetPitch = THREE.MathUtils.clamp(-longAccel * 0.0044, -0.048, 0.056);
    const targetRoll = THREE.MathUtils.clamp(this.driveSpeed * yawRate * 0.0095, -0.065, 0.065);
    this.drivePitchVisual = THREE.MathUtils.damp(this.drivePitchVisual, targetPitch, 7.5, dt);
    this.driveRollVisual = THREE.MathUtils.damp(this.driveRollVisual, targetRoll, 7.5, dt);

    inst.root.position.set(inst.position.x, inst.position.y, inst.position.z);
    inst.root.rotation.set(this.drivePitchVisual, headingRad, this.driveRollVisual);

    inst.shadowPlane.position.set(inst.position.x, inst.position.y + 0.025, inst.position.z);
    if (inst.collider) {
      inst.collider.x = inst.position.x;
      inst.collider.z = inst.position.z;
    }

    // Keep player position & spatial audio synced with the vehicle
    this.playerPos.set(inst.position.x, inst.position.y + EYE_HEIGHT, inst.position.z);
    this.currentSurface = surfaceTypeAt(inst.position.x, inst.position.z);
    const sadyDist = Math.hypot(
      inst.position.x - SADIRVAN_POS.x,
      inst.position.z - SADIRVAN_POS.z,
    );
    const cesmeDist = Math.hypot(
      inst.position.x - CESME_POS.x,
      inst.position.z - CESME_POS.z,
    );
    this.audio.updateFountainDistance(Math.min(sadyDist, cesmeDist));
    const postSpeedAbs = Math.abs(this.driveSpeed);
    const wheelRpmNorm = Math.max(Math.abs(this.driveWheelSpeed), postSpeedAbs) / MAX_FWD;
    this.audio.setEngineState(true, wheelRpmNorm + (throttle !== 0 ? 0.1 : 0));

    // Smooth camera orbit recentering while driving
    this.driveMouseIdleTimer += dt;
    if (postSpeedAbs > 1.2 && this.driveMouseIdleTimer > 1.2) {
      this.driveOrbitYaw = THREE.MathUtils.damp(this.driveOrbitYaw, 0, 2.8, dt);
      this.driveOrbitPitch = THREE.MathUtils.damp(this.driveOrbitPitch, 0.22, 2.2, dt);
    }

    const viewYaw = headingRad + this.driveOrbitYaw;

    // Seat our 1.70 m character cleanly beneath the measured cabin roof (zero head clipping!)
    const headroom = Math.max(0.17, roofTop * 0.13);
    const fitScale =
      roofTop < 1.18 ? THREE.MathUtils.clamp((roofTop - 0.15) / 1.03, 0.55, 1.0) : 1.0;
    const seatLocalX = cabin ? cabin.seatLocalX * inst.scale : carWidth * 0.215;
    const seatLocalZ = cabin ? cabin.seatLocalZ * inst.scale : -carLength * 0.02;
    const seatLocalY = Math.max(
      0.1 * inst.scale,
      roofTop - headroom - DRIVER_SEATED_CROWN_HEIGHT * fitScale,
    );
    const cosH = Math.cos(headingRad);
    const sinH = Math.sin(headingRad);
    this.character.root.position.set(
      inst.position.x + seatLocalX * cosH + seatLocalZ * sinH,
      inst.position.y + seatLocalY,
      inst.position.z - seatLocalX * sinH + seatLocalZ * cosH,
    );
    this.character.root.rotation.set(this.drivePitchVisual, headingRad, this.driveRollVisual);
    this.character.root.scale.setScalar(fitScale);
    this.character.setVisible(this.driveCameraMode === 'chase');
    this.character.update(
      {
        posture: 'driving',
        horizSpeed: postSpeedAbs,
        sprinting: false,
        crouching: false,
        grounded: true,
        verticalVel: 0,
        turnRate: 0,
        slideProgress: 0,
        rollProgress: 0,
        landingImpact: 0,
        onStairs: false,
        stairClimbingUp: false,
        hasDrink: false,
        sipProgress: 0,
        waveProgress: 0,
        steerAngle: this.driveSteerAngle,
        lookYawDelta: 0,
        lookPitch: 0,
        elapsed: this.elapsed,
      },
      dt,
    );

    const shakeAmp = this.driveImpactShake;
    const shakeX = shakeAmp > 0 ? Math.sin(this.elapsed * 62) * 0.11 * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? Math.cos(this.elapsed * 78) * 0.08 * shakeAmp : 0;

    if (this.driveCameraMode === 'chase') {
      const camDist = Math.max(carLength * 1.35, 5.6);
      const idealY = Math.max(
        inst.position.y + 1.0,
        inst.position.y + roofTop * 1.12 + Math.sin(this.driveOrbitPitch) * 2.4 + 0.5,
      );
      const idealX = inst.position.x - Math.sin(viewYaw) * camDist;
      const idealZ = inst.position.z - Math.cos(viewYaw) * camDist;

      this.driveCamPos.x = THREE.MathUtils.damp(this.driveCamPos.x, idealX, 8.5, dt);
      this.driveCamPos.y = THREE.MathUtils.damp(this.driveCamPos.y, idealY, 8.5, dt);
      this.driveCamPos.z = THREE.MathUtils.damp(this.driveCamPos.z, idealZ, 8.5, dt);

      const lookX = inst.position.x + fwdX * 1.8;
      const lookY = inst.position.y + roofTop * 0.56;
      const lookZ = inst.position.z + fwdZ * 1.8;
      this.driveCamLook.x = THREE.MathUtils.damp(this.driveCamLook.x, lookX, 12, dt);
      this.driveCamLook.y = THREE.MathUtils.damp(this.driveCamLook.y, lookY, 12, dt);
      this.driveCamLook.z = THREE.MathUtils.damp(this.driveCamLook.z, lookZ, 12, dt);

      this.camera.position.set(
        this.driveCamPos.x + shakeX,
        this.driveCamPos.y + shakeY,
        this.driveCamPos.z,
      );
      this.camera.lookAt(this.driveCamLook);
    } else {
      const hoodY = inst.position.y + roofTop * 0.78;
      const hoodX = inst.position.x + fwdX * (carLength * 0.1);
      const hoodZ = inst.position.z + fwdZ * (carLength * 0.1);
      this.camera.position.set(hoodX + shakeX * 0.45, hoodY + shakeY * 0.45, hoodZ);
      _v2.set(
        hoodX + Math.sin(viewYaw) * 14,
        hoodY - Math.sin(this.driveOrbitPitch - 0.14) * 5,
        hoodZ + Math.cos(viewYaw) * 14,
      );
      this.camera.lookAt(_v2);
    }

    // Dynamic speed FOV feel
    const targetFov = BASE_FOV + Math.min(12, postSpeedAbs * 0.45);
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.lastBubbleVisible) {
      this.lastBubbleVisible = false;
      this.callbacks.onCashierBubbleFrame(false, 0, 0);
    }
  }

  private updateTitleCamera(dt: number): void {
    const groundY = supportHeightAt(SPAWN_POS.x, SPAWN_POS.z);
    this.character.setVisible(true);
    this.character.root.position.set(SPAWN_POS.x, groundY, SPAWN_POS.z);
    this.character.root.rotation.set(0, SPAWN_YAW + Math.PI, 0);
    this.character.root.scale.setScalar(1);
    this.character.update(
      {
        posture: 'standing',
        horizSpeed: 0,
        sprinting: false,
        crouching: false,
        grounded: true,
        verticalVel: 0,
        turnRate: 0,
        slideProgress: 0,
        rollProgress: 0,
        landingImpact: 0,
        onStairs: false,
        stairClimbingUp: false,
        hasDrink: false,
        sipProgress: 0,
        waveProgress: 0,
        steerAngle: 0,
        lookYawDelta: Math.sin(this.elapsed * 0.5) * 0.25,
        lookPitch: 0,
        elapsed: this.elapsed,
      },
      dt,
    );

    const sway = Math.sin(this.elapsed * 0.18) * 1.6;
    const z = 15.2 + Math.cos(this.elapsed * 0.14) * 1.4;
    this.camera.position.set(-21.2 + sway, 4.45 + Math.sin(this.elapsed * 0.16) * 0.25, z);
    _v2.set(14.5, 4.8, -1.8);
    this.camera.lookAt(_v2);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    this.dampLighting(dt);
    this.world.update(this.elapsed, dt, this.currentNightFactor);

    for (const inst of this.instances.values()) {
      if (inst.mixer && inst.animationPlaying) {
        inst.mixer.update(dt);
      }
      if (inst.animate) {
        inst.animate(this.elapsed);
      }
    }

    if (this.mode === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.mode === 'playing') {
      if (this.drivingModelId) {
        this.updateVehicle(dt);
      } else {
        this.updatePlayer(dt);
      }

      // Spatial Istanbul Bosphorus atmosphere: wave swell, distant ferry horn & gliding seagulls
      const distToShore = Math.max(0, this.playerPos.x - shoreXAt(this.playerPos.z));
      this.audio.updateBosphorusProximity(distToShore);
      if (this.elapsed >= this.nextFerryHornTime) {
        this.audio.playFerryHorn(distToShore + 32);
        this.nextFerryHornTime = this.elapsed + 26 + Math.random() * 14;
      }
      if (this.elapsed >= this.nextSeagullTime) {
        if (this.currentNightFactor < 0.72 && distToShore < 55) {
          this.audio.playSeagullCry(distToShore + 10);
        }
        this.nextSeagullTime = this.elapsed + 11 + Math.random() * 8;
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (now - this.lastSnapshotTime > 120 && this.mode === 'playing') {
      this.emitSnapshot(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotTime < 110) return;
    this.lastSnapshotTime = now;

    const models: PlacedModelInfo[] = Array.from(this.instances.values())
      .map((inst) => ({
        id: inst.id,
        name: inst.name,
        description: inst.description,
        format: inst.format,
        isCustom: Boolean(inst.isCustom),
        isDriveable: Boolean(inst.isDriveable),
        position: {
          x: Number(inst.position.x.toFixed(2)),
          y: Number(inst.position.y.toFixed(2)),
          z: Number(inst.position.z.toFixed(2)),
        },
        rotationY: Math.round(inst.rotationY),
        scale: Number(inst.scale.toFixed(2)),
        stats: inst.stats,
        activeAnimationIndex: inst.activeAnimationIndex,
        animationPlaying: inst.animationPlaying,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'));

    let driving: DrivingInfo | null = null;
    let headingFwdX = -Math.sin(this.yaw);
    let headingFwdZ = -Math.cos(this.yaw);

    if (this.drivingModelId) {
      const driven = this.instances.get(this.drivingModelId);
      if (driven) {
        const headingRad = THREE.MathUtils.degToRad(driven.rotationY);
        headingFwdX = Math.sin(headingRad);
        headingFwdZ = Math.cos(headingRad);
        const speedKmh = Math.round(Math.abs(this.driveSpeed) * 3.6);
        const gear: 'P' | 'D' | 'R' =
          this.driveSpeed > 0.15 || this.driveWheelSpeed > 0.25
            ? 'D'
            : this.driveSpeed < -0.15 || this.driveWheelSpeed < -0.25
              ? 'R'
              : 'P';
        driving = {
          modelId: driven.id,
          name: driven.name,
          speedKmh,
          gear,
          cameraMode: this.driveCameraMode,
        };
      }
    }

    const playerYaw = Math.atan2(headingFwdX, -headingFwdZ);
    const districtName = getDistrictAt(this.playerPos.x, this.playerPos.z).name;
    const courierInst = this.instances.get('courier-car');
    const courierCarPos = courierInst
      ? { x: Number(courierInst.position.x.toFixed(1)), z: Number(courierInst.position.z.toFixed(1)) }
      : null;

    this.callbacks.onSnapshot({
      mode: this.mode,
      pointerLocked: this.pointerLocked,
      timePreset: this.timePreset,
      muted: this.audio.isMuted(),
      zoomed: this.zoomToggled,
      crouching: this.crouching,
      cameraMode: this.cameraMode,
      sittingSeatName: this.sittingSeat ? this.sittingSeat.name : null,
      playerPos: {
        x: Number(this.playerPos.x.toFixed(1)),
        y: Number((this.playerPos.y - EYE_HEIGHT).toFixed(1)),
        z: Number(this.playerPos.z.toFixed(1)),
      },
      playerYaw,
      districtName,
      surface: this.currentSurface,
      targetHint:
        this.mode === 'playing' && !this.cashierMenuOpen && !this.drivingModelId
          ? this.targetHint
          : null,
      nearCashier: this.nearCashier,
      heldDrink: this.heldDrink,
      driving,
      courierCarPos,
      selectedId: this.selectedId,
      models,
      contextLost: this.contextLost,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    document.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.exitPointerLockSafe();
    this.clearHeldCupMesh();
    this.character.dispose();
    this.world.dispose();
    this.contactShadowTex.dispose();
    this.pmremEnv.dispose();
    this.audio.dispose();

    for (const inst of this.instances.values()) {
      inst.mixer?.stopAllAction();
      disposeObject3D(inst.root);
      inst.shadowPlane.geometry.dispose();
      (inst.shadowPlane.material as THREE.Material).dispose();
    }
    this.instances.clear();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

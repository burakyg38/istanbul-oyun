export type GameMode = 'title' | 'playing' | 'paused';

export type TimePreset = 'sabah' | 'oglen' | 'gunbatimi' | 'gece';

export type SurfaceType = 'asphalt' | 'sidewalk' | 'plaza' | 'stone' | 'wood' | 'park';

export type ModelFormat = 'procedural' | 'glb' | 'gltf' | 'obj' | 'fbx' | 'stl';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ModelStats {
  triangles: number;
  vertices: number;
  meshes: number;
  materials: number;
  size: Vec3;
  animationNames: string[];
}

export interface PlacedModelInfo {
  id: string;
  name: string;
  description?: string;
  format: ModelFormat;
  isCustom?: boolean;
  isDriveable?: boolean;
  position: Vec3;
  rotationY: number;
  scale: number;
  stats: ModelStats;
  activeAnimationIndex: number;
  animationPlaying: boolean;
}

/**
 * Declarative entry for permanent models baked into the codebase.
 */
export interface PermanentModelEntry {
  id: string;
  name: string;
  description: string;
  sourceKind: 'permanent' | 'procedural';
  format: ModelFormat;
  url?: string;
  proceduralKey?: 'clock' | 'fountain' | 'astrolabe';
  defaultPosition: Vec3;
  defaultRotationY: number;
  defaultScale: number;
  collisionRadius: number;
  targetHeight?: number;
}

export interface HudNotification {
  id: number;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export type CameraViewMode = 'third' | 'first';

export interface TargetHint {
  id: string;
  kind: 'model' | 'door' | 'cashier' | 'seat';
  name: string;
  distance: number;
  canDrive?: boolean;
}

export interface HeldDrinkInfo {
  id: string;
  name: string;
  kind: 'hot' | 'iced';
}

export interface DrivingInfo {
  modelId: string;
  name: string;
  speedKmh: number;
  gear: 'P' | 'D' | 'R';
  cameraMode: 'chase' | 'hood';
}

export interface EngineSnapshot {
  mode: GameMode;
  pointerLocked: boolean;
  timePreset: TimePreset;
  muted: boolean;
  zoomed: boolean;
  crouching: boolean;
  cameraMode: CameraViewMode;
  sittingSeatName: string | null;
  playerPos: Vec3;
  playerYaw: number;
  districtName: string;
  surface: SurfaceType;
  targetHint: TargetHint | null;
  nearCashier: boolean;
  heldDrink: HeldDrinkInfo | null;
  driving: DrivingInfo | null;
  courierCarPos: { x: number; z: number } | null;
  selectedId: string | null;
  models: PlacedModelInfo[];
  contextLost: boolean;
  isSoftwareGl: boolean;
}

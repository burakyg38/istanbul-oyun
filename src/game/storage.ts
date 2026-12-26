import type { CameraViewMode, ModelFormat, TimePreset, Vec3 } from '../types/scene';
import { ADMIN_INITIAL_BALANCE } from './starbucksMenu';

const PREFS_KEY = 'sokak-3d-prefs-v1';
const CUSTOM_MODELS_DB = 'sokak-3d-custom-models-v1';
const CUSTOM_MODELS_STORE = 'models';

export interface UserPrefs {
  timePreset: TimePreset;
  muted: boolean;
  dockOpen: boolean;
  balance: number;
  cameraMode: CameraViewMode;
  completedMissionIds: string[];
}

export interface SavedCustomModel {
  id: string;
  name: string;
  format: Exclude<ModelFormat, 'procedural'>;
  buffer: ArrayBuffer;
  position: Vec3;
  rotationY: number;
  scale: number;
  headingOffsetDeg?: number;
  createdAt: number;
}

export function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        timePreset: 'oglen',
        muted: false,
        dockOpen: true,
        balance: ADMIN_INITIAL_BALANCE,
        cameraMode: 'third',
        completedMissionIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    const timePreset: TimePreset =
      parsed.timePreset === 'sabah' ||
      parsed.timePreset === 'oglen' ||
      parsed.timePreset === 'gunbatimi' ||
      parsed.timePreset === 'gece'
        ? parsed.timePreset
        : 'oglen';
    const balance =
      typeof parsed.balance === 'number' && Number.isFinite(parsed.balance) && parsed.balance >= 0
        ? Math.floor(parsed.balance)
        : ADMIN_INITIAL_BALANCE;
    const cameraMode: CameraViewMode = parsed.cameraMode === 'first' ? 'first' : 'third';
    const completedMissionIds = Array.isArray(parsed.completedMissionIds)
      ? parsed.completedMissionIds.filter((id): id is string => typeof id === 'string')
      : [];
    return {
      timePreset,
      muted: Boolean(parsed.muted),
      dockOpen: parsed.dockOpen !== false,
      balance,
      cameraMode,
      completedMissionIds,
    };
  } catch {
    return {
      timePreset: 'oglen',
      muted: false,
      dockOpen: true,
      balance: ADMIN_INITIAL_BALANCE,
      cameraMode: 'third',
      completedMissionIds: [],
    };
  }
}

export function savePrefs(prefs: Partial<UserPrefs>): void {
  try {
    const current = loadPrefs();
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...current, ...prefs }));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

function openModelsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(CUSTOM_MODELS_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CUSTOM_MODELS_STORE)) {
          db.createObjectStore(CUSTOM_MODELS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSavedCustomModels(): Promise<SavedCustomModel[]> {
  const db = await openModelsDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readonly');
      const store = tx.objectStore(CUSTOM_MODELS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedCustomModel[] | undefined) ?? [];
        resolve(rows.sort((a, b) => a.createdAt - b.createdAt));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveCustomModel(model: SavedCustomModel): Promise<void> {
  const db = await openModelsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readwrite');
      tx.objectStore(CUSTOM_MODELS_STORE).put(model);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function updateSavedCustomModelTransform(
  id: string,
  patch: { position?: Vec3; rotationY?: number; scale?: number; headingOffsetDeg?: number },
): Promise<void> {
  const db = await openModelsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readwrite');
      const store = tx.objectStore(CUSTOM_MODELS_STORE);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as SavedCustomModel | undefined;
        if (!existing) {
          resolve();
          return;
        }
        store.put({
          ...existing,
          ...(patch.position ? { position: { ...patch.position } } : {}),
          ...(patch.rotationY !== undefined ? { rotationY: patch.rotationY } : {}),
          ...(patch.scale !== undefined ? { scale: patch.scale } : {}),
          ...(patch.headingOffsetDeg !== undefined
            ? { headingOffsetDeg: patch.headingOffsetDeg }
            : {}),
        });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteSavedCustomModel(id: string): Promise<void> {
  const db = await openModelsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readwrite');
      tx.objectStore(CUSTOM_MODELS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface WorldRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export type DistrictId =
  | 'uskudar-meydani'
  | 'mihrimah-kulliyesi'
  | 'pasalimani'
  | 'semsi-pasa'
  | 'salacak'
  | 'carsi';

export interface DistrictInfo {
  id: DistrictId;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  accentColor: string;
}

export interface MapLandmarkInfo {
  id: string;
  name: string;
  subtitle: string;
  side: 'anadolu' | 'bogaz' | 'avrupa';
  x: number;
  z: number;
  color: string;
}

/**
 * Real-geography Istanbul coordinate system centered on Üsküdar Meydanı (Anadolu Yakası):
 * - +X = East (Inland Üsküdar / Hâkimiyet-i Milliye Çarşısı)
 * - -X = West (İstanbul Boğazı, Kız Kulesi on our shore, and European skyline across the strait)
 * - -Z = North (Paşalimanı / Kuzguncuk / 15 Temmuz Şehitler Köprüsü)
 * - +Z = South (Şemsi Paşa / Salacak Sahili / Kız Kulesi / Tarihi Yarımada)
 */
export const CITY_MIN_X = -110;
export const CITY_MAX_X = 104;
export const CITY_MIN_Z = -124;
export const CITY_MAX_Z = 136;

export const PLAYABLE_MAX_X = 96;
export const PLAYABLE_MIN_Z = -110;
export const PLAYABLE_MAX_Z = 124;

export const AVENUE_HALF_WIDTH = 4.4;

/**
 * Curved Anatolian coastline polyline (west edge of playable land, east edge of Bosphorus water).
 * Mirrors real Google Maps geometry from Paşalimanı -> Üsküdar Pier -> Şemsi Paşa Point -> Salacak Bay.
 */
export const COASTLINE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-12, -135], // Paşalimanı far north
  [-15, -110], // Paşalimanı north quay
  [-21, -66],  // Paşalimanı waterfront
  [-27, -28],  // Dentur / Motor pier
  [-28.5, -4], // Şehir Hatları Üsküdar Vapur İskelesi
  [-29.5, 16], // Üsküdar waterfront south edge
  [-34.5, 34], // Şemsi Paşa (Kuşkonmaz) Camii headland
  [-36.5, 58], // Salacak promenade north
  [-40.5, 92], // Salacak Kız Kulesi sunset terraces & floor cushions
  [-44.0, 138], // Salacak south / Harem approach
];

/**
 * Returns the exact world X coordinate of the Anatolian stone seawall at any Z along the Bosphorus.
 * Water lies at x < shoreXAt(z); playable Anatolian shore lies at x >= shoreXAt(z).
 */
export function shoreXAt(z: number): number {
  if (z <= COASTLINE_POINTS[0][1]) return COASTLINE_POINTS[0][0];
  const last = COASTLINE_POINTS[COASTLINE_POINTS.length - 1];
  if (z >= last[1]) return last[0];

  for (let i = 0; i < COASTLINE_POINTS.length - 1; i++) {
    const [x0, z0] = COASTLINE_POINTS[i];
    const [x1, z1] = COASTLINE_POINTS[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0);
      return x0 + (x1 - x0) * t;
    }
  }
  return -28.5;
}

/**
 * Drivable coastal avenue centerline (Paşalimanı Cd. -> Üsküdar Sahil Yolu -> Salacak Sahil Yolu).
 * Stays cleanly inland of the waterfront promenade so pedestrians & sunset cushions have a wide safe shore.
 */
export const COASTAL_ROAD_POINTS: ReadonlyArray<readonly [number, number]> = [
  [-2.5, -118],
  [-6.5, -72],
  [-13.5, -34],
  [-17.5, -12],
  [-17.5, 24],
  [-20.5, 52],
  [-22.5, 92],
  [-24.5, 132],
];

export function coastalRoadXAt(z: number): number {
  if (z <= COASTAL_ROAD_POINTS[0][1]) return COASTAL_ROAD_POINTS[0][0];
  const last = COASTAL_ROAD_POINTS[COASTAL_ROAD_POINTS.length - 1];
  if (z >= last[1]) return last[0];

  for (let i = 0; i < COASTAL_ROAD_POINTS.length - 1; i++) {
    const [x0, z0] = COASTAL_ROAD_POINTS[i];
    const [x1, z1] = COASTAL_ROAD_POINTS[i + 1];
    if (z >= z0 && z <= z1) {
      const t = (z - z0) / (z1 - z0);
      return x0 + (x1 - x0) * t;
    }
  }
  return -17.5;
}

/** Main inland boulevard: Hâkimiyet-i Milliye Caddesi (East-West from Üsküdar Meydanı to Çarşı) */
export const HAKIMIYET_ROAD_Z = 36.0;
/** Inland connector avenue: Selmani Pak / Üsküdar Çarşı Caddesi (North-South) */
export const CARSI_AVE_X = 68.0;
/** Southern Salacak inland connector (Salacak -> Çarşı loop) */
export const SALACAK_LOOP_Z = 104.0;
/** Northern Paşalimanı inland connector */
export const PASALIMANI_LOOP_Z = -48.0;

export const DISTRICTS: ReadonlyArray<DistrictInfo> = [
  {
    id: 'uskudar-meydani',
    name: 'Üsküdar Meydanı',
    subtitle: 'Vapur İskelesi · Marmaray · III. Ahmet Çeşmesi',
    centerX: -6,
    centerZ: 0,
    accentColor: '#4eb8c2',
  },
  {
    id: 'mihrimah-kulliyesi',
    name: 'Mihrimah Sultan Camii',
    subtitle: 'Mimar Sinan (1548) · Avlu · Şadırvan',
    centerX: 34,
    centerZ: -4,
    accentColor: '#e2a44f',
  },
  {
    id: 'pasalimani',
    name: 'Paşalimanı Sahili',
    subtitle: 'Tarihi Yalılar · Boğaz Köprüsü Manzarası',
    centerX: -6,
    centerZ: -74,
    accentColor: '#68a9d8',
  },
  {
    id: 'semsi-pasa',
    name: 'Şemsi Paşa Sahili',
    subtitle: 'Kuşkonmaz Camii (1580) · Deniz Kıyısı',
    centerX: -32,
    centerZ: 34,
    accentColor: '#d98a5b',
  },
  {
    id: 'salacak',
    name: 'Salacak Sahili',
    subtitle: 'Kız Kulesi · Gün Batımı Basamakları · Minderler',
    centerX: -34,
    centerZ: 88,
    accentColor: '#e06a52',
  },
  {
    id: 'carsi',
    name: 'Üsküdar Çarşısı',
    subtitle: 'Hâkimiyet-i Milliye Cd. · Üsküdar Kahvecisi',
    centerX: 46,
    centerZ: 36,
    accentColor: '#75b878',
  },
];

export const USKUDAR_LANDMARKS: ReadonlyArray<MapLandmarkInfo> = [
  {
    id: 'mihrimah',
    name: 'Mihrimah Sultan Camii',
    subtitle: 'Mimar Sinan (1548) · Çift revaklı avlu ve mermer şadırvan',
    side: 'anadolu',
    x: 34,
    z: -4,
    color: '#e2a44f',
  },
  {
    id: 'ahmet-cesmesi',
    name: 'III. Ahmet Çeşmesi',
    subtitle: 'Lale Devri (1728) · Üsküdar Meydanı merkez çeşmesi',
    side: 'anadolu',
    x: 5.5,
    z: 1.5,
    color: '#f2c879',
  },
  {
    id: 'marmaray',
    name: 'Marmaray Üsküdar',
    subtitle: 'Cam kubbeli meydan metro & Marmaray çıkışı',
    side: 'anadolu',
    x: -4,
    z: -19,
    color: '#e05a47',
  },
  {
    id: 'vapur-iskelesi',
    name: 'Üsküdar Vapur İskelesi',
    subtitle: 'Şehir Hatları Boğaz vapur ve motor iskeleleri',
    side: 'anadolu',
    x: -28.5,
    z: -4,
    color: '#4eb8c2',
  },
  {
    id: 'uskudar-kahvecisi',
    name: 'Tarihi Üsküdar Kahvecisi',
    subtitle: 'İçine girilebilir çay ocağı, semaver ve közde kahve',
    side: 'anadolu',
    x: 23,
    z: 25,
    color: '#c95a49',
  },
  {
    id: 'semsi-pasa',
    name: 'Şemsi Paşa Camii',
    subtitle: 'Kuşkonmaz Camii (1580) · Boğaz’a sıfır taş avlu',
    side: 'anadolu',
    x: -33.5,
    z: 34,
    color: '#e5a365',
  },
  {
    id: 'salacak-minder',
    name: 'Salacak Sahili & Minderler',
    subtitle: 'Gün batımı basamakları, kilimler, semaverli çay bahçesi',
    side: 'anadolu',
    x: -36.5,
    z: 88,
    color: '#38cf96',
  },
  {
    id: 'yeni-valide',
    name: 'Yeni Valide Camii',
    subtitle: 'Hâkimiyet-i Milliye Caddesi · Tarihi Üsküdar Çarşısı',
    side: 'anadolu',
    x: 46,
    z: 62,
    color: '#d9a45b',
  },
  {
    id: 'kiz-kulesi',
    name: 'Kız Kulesi',
    subtitle: 'Salacak açıkları · Anadolu Yakası kıyımızdaki ikonik kule',
    side: 'bogaz',
    x: -86,
    z: 88,
    color: '#f2be22',
  },
  {
    id: 'bogaz-koprusu',
    name: '15 Temmuz Şehitler Köprüsü',
    subtitle: 'Kuzey Boğaz ufuk hattı · İki kıtayı bağlayan asma köprü',
    side: 'bogaz',
    x: -70,
    z: -188,
    color: '#93c5fd',
  },
  {
    id: 'dolmabahce',
    name: 'Beşiktaş & Dolmabahçe',
    subtitle: 'Karşı kıyı (Avrupa Yakası kuzeybatı silüeti)',
    side: 'avrupa',
    x: -228,
    z: -124,
    color: '#cbd5e1',
  },
  {
    id: 'galata',
    name: 'Karaköy & Galata Kulesi',
    subtitle: 'Karşı kıyı (Avrupa Yakası batı silüeti)',
    side: 'avrupa',
    x: -222,
    z: -26,
    color: '#cbd5e1',
  },
  {
    id: 'tarihi-yarimada',
    name: 'Topkapı · Ayasofya · Sultanahmet',
    subtitle: 'Tarihi Yarımada (Avrupa Yakası güneybatı silüeti)',
    side: 'avrupa',
    x: -226,
    z: 112,
    color: '#cbd5e1',
  },
];

export const PARK_ZONES: ReadonlyArray<WorldRect> = [
  // Şemsi Paşa & Salacak coastal green strips
  { x0: -35, x1: -28, z0: 42, z1: 58 },
  // Paşalimanı waterside garden terrace
  { x0: 4, x1: 28, z0: -98, z1: -58 },
];

export function isInsideRect(x: number, z: number, r: WorldRect): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

export function isOnCoastalRoad(x: number, z: number): boolean {
  if (z < PLAYABLE_MIN_Z - 6 || z > PLAYABLE_MAX_Z + 6) return false;
  const cx = coastalRoadXAt(z);
  return Math.abs(x - cx) <= AVENUE_HALF_WIDTH;
}

export function isOnExpandedRoad(x: number, z: number): boolean {
  if (isOnCoastalRoad(x, z)) return true;
  // Hâkimiyet-i Milliye Caddesi (East-West from coastal road into Üsküdar Çarşısı)
  if (Math.abs(z - HAKIMIYET_ROAD_Z) <= AVENUE_HALF_WIDTH && x >= coastalRoadXAt(z) - 2 && x <= PLAYABLE_MAX_X) {
    return true;
  }
  // Inland Çarşı North-South connector (Selmani Pak Cd.)
  if (Math.abs(x - CARSI_AVE_X) <= AVENUE_HALF_WIDTH && z >= PASALIMANI_LOOP_Z - 4 && z <= SALACAK_LOOP_Z + 4) {
    return true;
  }
  // Southern Salacak inland connector
  if (Math.abs(z - SALACAK_LOOP_Z) <= AVENUE_HALF_WIDTH && x >= coastalRoadXAt(z) - 2 && x <= CARSI_AVE_X + 4.4) {
    return true;
  }
  // Northern Paşalimanı inland connector
  if (Math.abs(z - PASALIMANI_LOOP_Z) <= AVENUE_HALF_WIDTH && x >= coastalRoadXAt(z) - 2 && x <= CARSI_AVE_X + 4.4) {
    return true;
  }
  return false;
}

export function isInParkZone(x: number, z: number): boolean {
  for (let i = 0; i < PARK_ZONES.length; i++) {
    if (isInsideRect(x, z, PARK_ZONES[i])) return true;
  }
  return false;
}

export function getDistrictAt(x: number, z: number): DistrictInfo {
  if (x >= 13 && x <= 56 && z >= -28 && z <= 20) {
    return DISTRICTS[1]; // Mihrimah Sultan Camii
  }
  if (z < -36) {
    return DISTRICTS[2]; // Paşalimanı Sahili
  }
  if (z > 48 && x < 14) {
    return DISTRICTS[4]; // Salacak Sahili
  }
  if (z >= 22 && z <= 48 && x < -20) {
    return DISTRICTS[3]; // Şemsi Paşa Sahili
  }
  if (x >= 26 && z >= 20) {
    return DISTRICTS[5]; // Üsküdar Çarşısı
  }
  return DISTRICTS[0]; // Üsküdar Meydanı
}

/**
 * Normalizes a world (x, z) coordinate into [0..1] minimap UV coordinates.
 * Covers our playable Anatolian shore plus Kız Kulesi on the west.
 */
export function worldToMinimapUv(x: number, z: number): { u: number; v: number } {
  const u = (x - CITY_MIN_X) / (CITY_MAX_X - CITY_MIN_X);
  const v = (z - CITY_MIN_Z) / (CITY_MAX_Z - CITY_MIN_Z);
  return {
    u: Math.max(0, Math.min(1, u)),
    v: Math.max(0, Math.min(1, v)),
  };
}

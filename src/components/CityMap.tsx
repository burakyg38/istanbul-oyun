import React from 'react';
import { Car, Compass, Map as MapIcon, MapPin, Waves, X } from 'lucide-react';
import {
  CARSI_AVE_X,
  COASTLINE_POINTS,
  COASTAL_ROAD_POINTS,
  DISTRICTS,
  HAKIMIYET_ROAD_Z,
  PASALIMANI_LOOP_Z,
  SALACAK_LOOP_Z,
  USKUDAR_LANDMARKS,
  coastalRoadXAt,
  worldToMinimapUv,
} from '../game/cityLayout';
import { MIHRIMAH_COURTYARD } from '../game/terrain';

interface MapDataProps {
  playerPos: { x: number; z: number };
  playerYaw: number;
  districtName: string;
  courierCarPos: { x: number; z: number } | null;
  driving: boolean;
}

interface CornerMinimapProps extends MapDataProps {
  onOpenFullMap: () => void;
}

interface FullCityMapModalProps extends MapDataProps {
  onSummonCourierCar: () => void;
  onClose: () => void;
}

type ProjectFn = (x: number, z: number, width: number, height: number) => { sx: number; sy: number };

function toSvg(x: number, z: number, width: number, height: number): { sx: number; sy: number } {
  const { u, v } = worldToMinimapUv(x, z);
  return { sx: u * width, sy: v * height };
}

/**
 * Full-geography projection for the Istanbul Strait modal map:
 * Shows Avrupa Yakası (Beşiktaş, Karaköy, Galata, Haliç, Tarihi Yarımada) on the West,
 * İstanbul Boğazı + 15 Temmuz Köprüsü + Kız Kulesi in the center, and Anadolu Yakası (Üsküdar & Salacak) on the East!
 */
const FULL_MAP_MIN_X = -270;
const FULL_MAP_MAX_X = 110;
const FULL_MAP_MIN_Z = -214;
const FULL_MAP_MAX_Z = 186;

function toFullMapSvg(x: number, z: number, width: number, height: number): { sx: number; sy: number } {
  const u = Math.max(0, Math.min(1, (x - FULL_MAP_MIN_X) / (FULL_MAP_MAX_X - FULL_MAP_MIN_X)));
  const v = Math.max(0, Math.min(1, (z - FULL_MAP_MIN_Z) / (FULL_MAP_MAX_Z - FULL_MAP_MIN_Z)));
  return { sx: u * width, sy: v * height };
}

function buildAnatoliaPolygon(width: number, height: number, project: ProjectFn = toSvg): string {
  const pts: string[] = [];
  pts.push(`${width.toFixed(1)},0`);
  const northShore = project(-10, -214, width, height);
  pts.push(`${northShore.sx.toFixed(1)},0`);
  for (const [x, z] of COASTLINE_POINTS) {
    const p = project(x, z, width, height);
    pts.push(`${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
  }
  const southShore = project(-46, 186, width, height);
  pts.push(`${southShore.sx.toFixed(1)},${height.toFixed(1)}`);
  pts.push(`${width.toFixed(1)},${height.toFixed(1)}`);
  return pts.join(' ');
}

function buildCoastalPolyline(width: number, height: number, project: ProjectFn = toSvg): string {
  return COASTLINE_POINTS.map(([x, z]) => {
    const p = project(x, z, width, height);
    return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
  }).join(' ');
}

function buildCoastalRoadPolyline(width: number, height: number, project: ProjectFn = toSvg): string {
  return COASTAL_ROAD_POINTS.map(([x, z]) => {
    const p = project(x, z, width, height);
    return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
  }).join(' ');
}

/**
 * European Side (Avrupa Yakası) landmass polygons on the left of the Bosphorus strait,
 * split cleanly at the Golden Horn (Haliç) inlet between Karaköy and Tarihi Yarımada!
 */
function buildEuropeNorthPolygon(width: number, height: number, project: ProjectFn = toSvg): string {
  const raw: Array<[number, number]> = [
    [-270, -214],
    [-198, -214],
    [-204, -134],
    [-202, -48],
    [-206, 10],
    [-270, 26],
  ];
  return raw
    .map(([x, z]) => {
      const p = project(x, z, width, height);
      return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
    })
    .join(' ');
}

function buildEuropePeninsulaPolygon(width: number, height: number, project: ProjectFn = toSvg): string {
  const raw: Array<[number, number]> = [
    [-270, 46],
    [-208, 56],
    [-196, 84],
    [-204, 128],
    [-212, 186],
    [-270, 186],
  ];
  return raw
    .map(([x, z]) => {
      const p = project(x, z, width, height);
      return `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`;
    })
    .join(' ');
}

export const CornerMinimap: React.FC<CornerMinimapProps> = ({
  playerPos,
  playerYaw,
  districtName,
  courierCarPos,
  driving,
  onOpenFullMap,
}) => {
  const w = 138;
  const h = 138;
  const playerSvg = toSvg(playerPos.x, playerPos.z, w, h);
  // Three.js yaw: 0 faces -Z (North = up on map), +PI/2 faces -X (West = left), -PI/2 faces +X (East = right)
  const playerDeg = (-playerYaw * 180) / Math.PI;
  const carSvg = courierCarPos && !driving ? toSvg(courierCarPos.x, courierCarPos.z, w, h) : null;
  const kizSvg = toSvg(-86, 88, w, h);
  const bridgeL = toSvg(-210, -188, w, h);
  const bridgeR = toSvg(24, -188, w, h);

  const mih0 = toSvg(MIHRIMAH_COURTYARD.minX, MIHRIMAH_COURTYARD.minZ, w, h);
  const mih1 = toSvg(MIHRIMAH_COURTYARD.maxX, MIHRIMAH_COURTYARD.maxZ, w, h);

  const hakL = toSvg(coastalRoadXAt(HAKIMIYET_ROAD_Z), HAKIMIYET_ROAD_Z, w, h);
  const hakR = toSvg(CARSI_AVE_X, HAKIMIYET_ROAD_Z, w, h);
  const carsiTop = toSvg(CARSI_AVE_X, PASALIMANI_LOOP_Z, w, h);
  const carsiBot = toSvg(CARSI_AVE_X, SALACAK_LOOP_Z, w, h);

  return (
    <div className="pointer-events-auto fixed bottom-4 left-4 z-20 hidden sm:block">
      <button
        type="button"
        onClick={onOpenFullMap}
        title="Gerçek İstanbul Haritasını Aç (N)"
        className="group block overflow-hidden rounded-xl border border-[#f4f1ea]/16 bg-[#131a1f]/94 text-left transition-colors hover:border-[#e2a44f]/55 cursor-pointer"
      >
        <div className="relative" style={{ width: w, height: h }}>
          <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="block" aria-label="Üsküdar & Boğaz Mini Haritası">
            {/* Bosphorus sea background */}
            <rect x={0} y={0} width={w} height={h} fill="#143c52" />

            {/* Avrupa Yakası silhouettes (West) */}
            <polygon points={buildEuropeNorthPolygon(w, h)} fill="#222a27" />
            <polygon points={buildEuropePeninsulaPolygon(w, h)} fill="#222a27" />

            {/* Anadolu Yakası — Üsküdar & Salacak (East) */}
            <polygon points={buildAnatoliaPolygon(w, h)} fill="#252d26" />
            <polyline
              points={buildCoastalPolyline(w, h)}
              fill="none"
              stroke="#67b3c9"
              strokeWidth={1.6}
            />

            {/* 15 Temmuz Şehitler Köprüsü (North) */}
            <line
              x1={bridgeL.sx}
              y1={bridgeL.sy}
              x2={bridgeR.sx}
              y2={bridgeR.sy}
              stroke="#f2be22"
              strokeWidth={1.5}
              strokeDasharray="3 2"
            />

            {/* Mihrimah Sultan Camii Courtyard */}
            <rect
              x={mih0.sx}
              y={mih0.sy}
              width={Math.max(4, mih1.sx - mih0.sx)}
              height={Math.max(4, mih1.sy - mih0.sy)}
              rx={2}
              fill="#4d493b"
              stroke="#e2a44f"
              strokeWidth={0.8}
            />

            {/* Roads */}
            <polyline
              points={buildCoastalRoadPolyline(w, h)}
              fill="none"
              stroke="#4d5552"
              strokeWidth={3.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1={hakL.sx} y1={hakL.sy} x2={hakR.sx} y2={hakR.sy} stroke="#4d5552" strokeWidth={3.2} />
            <line x1={carsiTop.sx} y1={carsiTop.sy} x2={carsiBot.sx} y2={carsiBot.sy} stroke="#4d5552" strokeWidth={3.2} />

            {/* Kız Kulesi on our Salacak side! */}
            <circle cx={kizSvg.sx} cy={kizSvg.sy} r={3.6} fill="#f4eee2" stroke="#c84336" strokeWidth={1.4} />

            {/* Sarı İstanbul Taksisi marker */}
            {carSvg && (
              <rect
                x={carSvg.sx - 3.2}
                y={carSvg.sy - 3.2}
                width={6.4}
                height={6.4}
                rx={1.5}
                fill="#f2be22"
                stroke="#141916"
                strokeWidth={1}
              />
            )}

            {/* Live Player directional arrow */}
            <g transform={`translate(${playerSvg.sx}, ${playerSvg.sy}) rotate(${playerDeg.toFixed(1)})`}>
              <polygon
                points="0,-6.5 4.8,5.2 0,2.6 -4.8,5.2"
                fill="#f4f1ea"
                stroke="#141916"
                strokeWidth={1.1}
                strokeLinejoin="round"
              />
            </g>
          </svg>

          <span className="pointer-events-none absolute right-2 top-1.5 font-mono text-[10px] font-bold text-[#e2a44f]">
            K
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#f4f1ea]/10 bg-[#181d1a] px-2.5 py-1.5">
          <span className="truncate text-[11px] font-semibold text-[#f4f1ea]">{districtName}</span>
          <span className="shrink-0 font-mono text-[10px] text-[#b2baa9] group-hover:text-[#e2a44f]">
            Harita (N)
          </span>
        </div>
      </button>
    </div>
  );
};

export const FullCityMapModal: React.FC<FullCityMapModalProps> = ({
  playerPos,
  playerYaw,
  districtName,
  courierCarPos,
  driving,
  onSummonCourierCar,
  onClose,
}) => {
  const w = 480;
  const h = 480;
  const playerSvg = toFullMapSvg(playerPos.x, playerPos.z, w, h);
  const playerDeg = (-playerYaw * 180) / Math.PI;
  const carSvg = courierCarPos ? toFullMapSvg(courierCarPos.x, courierCarPos.z, w, h) : null;

  const bridgeL = toFullMapSvg(-204, -188, w, h);
  const bridgeR = toFullMapSvg(28, -188, w, h);
  const mih0 = toFullMapSvg(MIHRIMAH_COURTYARD.minX, MIHRIMAH_COURTYARD.minZ, w, h);
  const mih1 = toFullMapSvg(MIHRIMAH_COURTYARD.maxX, MIHRIMAH_COURTYARD.maxZ, w, h);

  const hakL = toFullMapSvg(coastalRoadXAt(HAKIMIYET_ROAD_Z), HAKIMIYET_ROAD_Z, w, h);
  const hakR = toFullMapSvg(CARSI_AVE_X, HAKIMIYET_ROAD_Z, w, h);
  const pasaL = toFullMapSvg(coastalRoadXAt(PASALIMANI_LOOP_Z), PASALIMANI_LOOP_Z, w, h);
  const pasaR = toFullMapSvg(CARSI_AVE_X, PASALIMANI_LOOP_Z, w, h);
  const salaL = toFullMapSvg(coastalRoadXAt(SALACAK_LOOP_Z), SALACAK_LOOP_Z, w, h);
  const salaR = toFullMapSvg(CARSI_AVE_X, SALACAK_LOOP_Z, w, h);
  const carsiTop = toFullMapSvg(CARSI_AVE_X, PASALIMANI_LOOP_Z, w, h);
  const carsiBot = toFullMapSvg(CARSI_AVE_X, SALACAK_LOOP_Z, w, h);

  const playableLandmarks = USKUDAR_LANDMARKS.filter((l) => l.side !== 'avrupa');
  const skylineLandmarks = USKUDAR_LANDMARKS.filter((l) => l.side === 'avrupa');

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0e1418]/80 p-4">
      <div className="flex max-h-[90vh] w-[min(940px,96vw)] flex-col overflow-hidden rounded-2xl border border-[#f4f1ea]/16 bg-[#151b1a] text-[#f4f1ea] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#f4f1ea]/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-4 w-4 text-[#e2a44f]" />
            <h2 className="text-base font-semibold tracking-tight text-[#f4f1ea]">
              İstanbul Boğazı &amp; Üsküdar Haritası
            </h2>
            <span aria-hidden="true" className="text-[#f4f1ea]/25">·</span>
            <span className="text-xs text-[#b2baa9]">{districtName}</span>
          </div>
          <div className="flex items-center gap-2">
            {!driving && (
              <button
                type="button"
                onClick={() => {
                  onSummonCourierCar();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#f2be22]/45 bg-[#262519] px-3 py-1.5 text-xs font-medium text-[#f4f1ea] hover:bg-[#333120] transition-colors cursor-pointer"
              >
                <Car className="h-3.5 w-3.5 text-[#f2be22]" />
                Sarı Taksiyi Çağır
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#b2baa9] hover:bg-[#232a26] hover:text-[#f4f1ea] cursor-pointer"
              aria-label="Haritayı kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body: Real-Geography Istanbul Map + Üsküdar & Salacak Exploration Guide */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1.25fr_1fr]">
          {/* SVG Map */}
          <div className="flex flex-col items-center justify-center border-b border-[#f4f1ea]/10 bg-[#10181d] p-4 md:border-b-0 md:border-r">
            <svg
              viewBox={`0 0 ${w} ${h}`}
              className="h-auto w-full max-w-[460px] rounded-xl border border-[#f4f1ea]/12 bg-[#143d54]"
              aria-label="Gerçek İstanbul Haritası: Avrupa Yakası, Boğaz, Kız Kulesi ve Üsküdar"
            >
              {/* Bosphorus Strait Water */}
              <rect x={0} y={0} width={w} height={h} fill="#143d54" />

              {/* Avrupa Yakası (West — Beşiktaş/Karaköy & Tarihi Yarımada split by Haliç) */}
              <polygon points={buildEuropeNorthPolygon(w, h, toFullMapSvg)} fill="#222a27" stroke="#3f5d6b" strokeWidth={1.4} />
              <polygon points={buildEuropePeninsulaPolygon(w, h, toFullMapSvg)} fill="#222a27" stroke="#3f5d6b" strokeWidth={1.4} />

              {/* Haliç (Golden Horn) Label */}
              <text
                x={toFullMapSvg(-248, 36, w, h).sx}
                y={toFullMapSvg(-248, 36, w, h).sy}
                fill="#7cc2d9"
                fontSize={8.5}
                fontWeight={700}
                letterSpacing={1.4}
              >
                HALİÇ
              </text>

              {/* Anadolu Yakası (East — Playable Üsküdar, Mihrimah, Şemsi Paşa, Salacak) */}
              <polygon points={buildAnatoliaPolygon(w, h, toFullMapSvg)} fill="#232c25" />
              <polyline
                points={buildCoastalPolyline(w, h, toFullMapSvg)}
                fill="none"
                stroke="#6bc0d8"
                strokeWidth={2.4}
              />

              {/* Bosphorus Center Watermark */}
              <text
                x={toFullMapSvg(-118, -22, w, h).sx}
                y={toFullMapSvg(-118, -22, w, h).sy}
                textAnchor="middle"
                fill="#6bb5cc"
                opacity={0.74}
                fontSize={10.5}
                fontWeight={700}
                letterSpacing={3.0}
                transform={`rotate(-82, ${toFullMapSvg(-118, -22, w, h).sx}, ${toFullMapSvg(-118, -22, w, h).sy})`}
              >
                İSTANBUL BOĞAZI
              </text>

              {/* 15 Temmuz Şehitler (Boğaz) Köprüsü */}
              <line
                x1={bridgeL.sx}
                y1={bridgeL.sy}
                x2={bridgeR.sx}
                y2={bridgeR.sy}
                stroke="#f2be22"
                strokeWidth={2.8}
                strokeDasharray="6 3"
              />
              <text
                x={(bridgeL.sx + bridgeR.sx) * 0.5}
                y={bridgeL.sy + 14}
                textAnchor="middle"
                fill="#f7d683"
                stroke="#10181d"
                strokeWidth={2.8}
                paintOrder="stroke"
                fontSize={8.8}
                fontWeight={700}
              >
                15 TEMMUZ ŞEHİTLER KÖPRÜSÜ
              </text>

              {/* Mihrimah Sultan Camii Raised Courtyard */}
              <rect
                x={mih0.sx}
                y={mih0.sy}
                width={Math.max(10, mih1.sx - mih0.sx)}
                height={Math.max(10, mih1.sy - mih0.sy)}
                rx={3}
                fill="#474336"
                stroke="#e2a44f"
                strokeWidth={1.3}
              />

              {/* Anatolian Road Network */}
              <polyline
                points={buildCoastalRoadPolyline(w, h, toFullMapSvg)}
                fill="none"
                stroke="#444c49"
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={buildCoastalRoadPolyline(w, h, toFullMapSvg)}
                fill="none"
                stroke="#7a837e"
                strokeWidth={1}
                strokeDasharray="4 5"
              />
              {[
                [hakL, hakR],
                [pasaL, pasaR],
                [salaL, salaR],
                [carsiTop, carsiBot],
              ].map(([a, b], idx) => (
                <g key={idx}>
                  <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke="#444c49" strokeWidth={5.5} strokeLinecap="round" />
                  <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke="#7a837e" strokeWidth={1} strokeDasharray="4 5" />
                </g>
              ))}

              {/* Continental Side Headers */}
              <text x={14} y={20} fill="#9fc2cf" fontSize={9.5} fontWeight={800} letterSpacing={1.4}>
                AVRUPA YAKASI
              </text>
              <text x={w - 14} y={20} textAnchor="end" fill="#e8c176" fontSize={9.5} fontWeight={800} letterSpacing={1.4}>
                ANADOLU YAKASI (ÜSKÜDAR)
              </text>

              {/* Clean Regional Labels (non-overlapping with landmark pins) */}
              {[
                { label: 'PAŞALİMANI', x: 32, z: -88, color: '#78c3d4' },
                { label: 'ÜSKÜDAR ÇARŞISI', x: 56, z: 62, color: '#8cc49a' },
              ].map((reg) => {
                const rp = toFullMapSvg(reg.x, reg.z, w, h);
                return (
                  <text
                    key={reg.label}
                    x={rp.sx}
                    y={rp.sy}
                    textAnchor="middle"
                    fill={reg.color}
                    stroke="#141a17"
                    strokeWidth={2.8}
                    paintOrder="stroke"
                    fontSize={8.5}
                    fontWeight={700}
                    opacity={0.9}
                  >
                    {reg.label}
                  </text>
                );
              })}

              {/* Real Istanbul Landmarks with carefully staggered, zero-overlap labels */}
              {USKUDAR_LANDMARKS.map((lm) => {
                if (lm.id === 'bogaz-koprusu' || lm.id === 'ucuncu-ahmet' || lm.id === 'marmaray-uskudar') return null;
                const p = toFullMapSvg(lm.x, lm.z, w, h);
                const isEurope = lm.side === 'avrupa';
                const isKiz = lm.id === 'kiz-kulesi';

                const offsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
                  'besiktas-dolmabahce': { dx: 8, dy: 3, anchor: 'start' },
                  'karakoy-galata': { dx: 8, dy: 3, anchor: 'start' },
                  'tarihi-yarimada': { dx: 8, dy: 3, anchor: 'start' },
                  'kiz-kulesi': { dx: 0, dy: -11, anchor: 'middle' },
                  'vapur-iskelesi': { dx: -8, dy: 3, anchor: 'end' },
                  'mihrimah-sultan': { dx: 8, dy: -8, anchor: 'start' },
                  'uskudar-kahvecisi': { dx: 8, dy: 4, anchor: 'start' },
                  'semsi-pasa': { dx: -8, dy: 3, anchor: 'end' },
                  'yeni-valide': { dx: 8, dy: 3, anchor: 'start' },
                  'salacak-sahili': { dx: 9, dy: 4, anchor: 'start' },
                };
                const cfg = offsets[lm.id] ?? { dx: 8, dy: 3, anchor: 'start' };

                return (
                  <g key={lm.id}>
                    <circle
                      cx={p.sx}
                      cy={p.sy}
                      r={isKiz ? 6.2 : 3.8}
                      fill={lm.color}
                      stroke={isKiz ? '#c84336' : '#141916'}
                      strokeWidth={isKiz ? 2 : 1.2}
                    />
                    <text
                      x={Math.max(8, Math.min(w - 8, p.sx + cfg.dx))}
                      y={p.sy + cfg.dy}
                      textAnchor={cfg.anchor}
                      fill={isEurope ? '#c5dce6' : '#f4f1ea'}
                      stroke="#10181d"
                      strokeWidth={2.8}
                      paintOrder="stroke"
                      fontSize={isKiz ? 9.8 : 8.5}
                      fontWeight={isKiz ? 800 : 600}
                    >
                      {lm.name}
                    </text>
                  </g>
                );
              })}

              {/* Sarı İstanbul Taksisi Pin */}
              {carSvg && (
                <g transform={`translate(${carSvg.sx}, ${carSvg.sy})`}>
                  <rect
                    x={-5.5}
                    y={-5.5}
                    width={11}
                    height={11}
                    rx={2.5}
                    fill="#f2be22"
                    stroke="#141916"
                    strokeWidth={1.6}
                  />
                </g>
              )}

              {/* Live Player Directional Arrow */}
              <g transform={`translate(${playerSvg.sx}, ${playerSvg.sy}) rotate(${playerDeg.toFixed(1)})`}>
                <polygon
                  points="0,-10 7.2,8 0,4 -7.2,8"
                  fill="#f4f1ea"
                  stroke="#141916"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                />
              </g>
            </svg>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#b2baa9]">
              <span className="inline-flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 text-[#f4f1ea]" /> Sen
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#f2be22]" /> Sarı Taksi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#f4eee2] ring-2 ring-[#c84336]" /> Kız Kulesi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Waves className="h-3.5 w-3.5 text-[#6bc0d8]" /> İstanbul Boğazı
              </span>
            </div>
          </div>

          {/* Right Panel: Üsküdar & Salacak Serbest Keşif Rehberi */}
          <div className="ada-scroll flex flex-col gap-4 overflow-y-auto p-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e2a44f]">
                Üsküdar &amp; Salacak Keşif Noktaları
              </h3>
              <p className="mt-1 text-xs text-[#9fb0a6]">
                Anadolu Yakası sahilinde serbestçe yürüyebilir, Mihrimah Sultan Camii avlusunu gezebilir, Salacak minderlerinde oturup Kız Kulesi’ni izleyebilir veya Sarı Taksi ile sahil yolunda turlayabilirsin.
              </p>

              <div className="mt-3 space-y-2">
                {playableLandmarks.map((lm) => {
                  const dist = Math.round(Math.hypot(lm.x - playerPos.x, lm.z - playerPos.z));
                  return (
                    <div
                      key={lm.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#f4f1ea]/10 bg-[#1c2321] px-3 py-2.5"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: lm.color }} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#f4f1ea]">{lm.name}</div>
                          <div className="text-[11px] text-[#9aa8a0]">{lm.subtitle}</div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#e2a44f] tabular-nums">
                        {dist}m
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#f4f1ea]/10 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7cc2d9]">
                Karşı Kıyı Manzarası (Avrupa Yakası)
              </h3>
              <div className="mt-2 space-y-1.5">
                {skylineLandmarks.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#f4f1ea]/8 bg-[#182024] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#dbe7ec]">{lm.name}</span>
                    <span className="text-[11px] text-[#8ca8b5]">{lm.subtitle}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

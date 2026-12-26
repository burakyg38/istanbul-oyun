import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Coffee,
  Gauge,
  Hand,
  Map as MapIcon,
  MapPin,
  Moon,
  Move,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { STARBUCKS_DRINKS, type StarbucksDrink } from '../game/starbucksMenu';
import type { EngineSnapshot, HudNotification, SurfaceType, TimePreset } from '../types/scene';
import { CornerMinimap, FullCityMapModal } from './CityMap';

export type DrawerTab = 'catalog' | 'inspect';

interface HudOverlayProps {
  snap: EngineSnapshot;
  balance: number;
  cityMapOpen: boolean;
  cashierMenuOpen: boolean;
  cashierSpeech: string;
  cashierBubbleRef: React.RefObject<HTMLDivElement | null>;
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  dockOpen: boolean;
  notifications: HudNotification[];
  onStart: () => void;
  onResume: () => void;
  onPause: () => void;
  onOpenDrawer: (tab: DrawerTab) => void;
  onCloseDrawer: () => void;
  onOpenCityMap: () => void;
  onCloseCityMap: () => void;
  onToggleDock: () => void;
  onTimePreset: (preset: TimePreset) => void;
  onToggleMute: () => void;
  onResetPlayer: () => void;
  onSelectModel: (id: string) => void;
  onFocusModel: (id: string) => void;
  onSetAnimation: (id: string, index: number, playing: boolean) => void;
  onUploadModelFile: (file: File, name?: string) => Promise<void>;
  onUpdateModelTransform: (id: string, patch: { scale?: number }) => void;
  onMoveModelToFront: (id: string) => void;
  onDriveModel: (id: string) => void;
  onExitVehicle: () => void;
  onRemoveModel: (id: string) => void;
  onDismissNotification: (id: number) => void;
  onCancelCashier: () => void;
  onBuyDrink: (drink: StarbucksDrink) => void;
  onFinishDrink: () => void;
  onToggleCameraMode: () => void;
  onStandUp: () => void;
  onWave: () => void;
  onSummonCourierCar: () => void;
}

const SURFACE_LABELS: Record<SurfaceType, string> = {
  asphalt: 'Sahil Yolu',
  sidewalk: 'Sahil Yürüyüş Yolu',
  plaza: 'Üsküdar Meydanı',
  stone: 'Cami Avlusu',
  wood: 'Üsküdar Kahvecisi',
  park: 'Park Çimi',
};

const TIME_OPTIONS: Array<{ id: TimePreset; label: string; icon: React.ReactNode }> = [
  { id: 'sabah', label: 'Sabah', icon: <Sunrise className="w-3.5 h-3.5" /> },
  { id: 'oglen', label: 'Öğlen', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'gunbatimi', label: 'Batım', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'gece', label: 'Gece', icon: <Moon className="w-3.5 h-3.5" /> },
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snap,
  balance,
  cityMapOpen,
  cashierMenuOpen,
  cashierSpeech,
  cashierBubbleRef,
  drawerOpen,
  drawerTab,
  dockOpen,
  notifications,
  onStart,
  onResume,
  onPause,
  onOpenDrawer,
  onCloseDrawer,
  onOpenCityMap,
  onCloseCityMap,
  onToggleDock,
  onTimePreset,
  onToggleMute,
  onResetPlayer,
  onSelectModel,
  onFocusModel,
  onSetAnimation,
  onUploadModelFile,
  onUpdateModelTransform,
  onMoveModelToFront,
  onDriveModel,
  onExitVehicle,
  onRemoveModel,
  onDismissNotification,
  onCancelCashier,
  onBuyDrink,
  onFinishDrink,
  onToggleCameraMode,
  onStandUp,
  onWave,
  onSummonCourierCar,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadViewOpen, setUploadViewOpen] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (snap.mode !== 'paused') {
      setUploadViewOpen(false);
      setUploadError(null);
      setIsDraggingFile(false);
    }
  }, [snap.mode]);

  const handleSelectedFile = async (file: File | null | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    setUploadError(null);
    try {
      await onUploadModelFile(file, uploadName);
      setUploadName('');
      setUploadViewOpen(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Model yüklenirken bir hata oluştu.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const selectedModel = snap.models.find((m) => m.id === snap.selectedId) ?? null;
  const formattedBalance = balance.toLocaleString('tr-TR');

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* WebGL Context Lost Banner */}
      {snap.contextLost && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#161a18]/92 px-6">
          <div className="max-w-md rounded-xl border border-[#f4f1ea]/15 bg-[#1d221f] p-6 text-center">
            <h2 className="text-lg font-semibold text-[#f4f1ea]">Grafik Bağlantısı Kesildi</h2>
            <p className="mt-2 text-sm text-[#b2baa9]">
              WebGL bağlamı geçici olarak durduruldu. Sayfayı yenileyerek Üsküdar sahiline geri dönebilirsiniz.
            </p>
          </div>
        </div>
      )}

      {/* 3D-PINNED FLOATING SPEECH BUBBLE ABOVE KAHVECİ USTASI */}
      <div
        ref={cashierBubbleRef}
        className={`pointer-events-none fixed left-0 top-0 z-20 transition-opacity duration-150 will-change-transform ${
          snap.mode === 'playing' && !drawerOpen && !cityMapOpen ? '' : 'hidden'
        }`}
        style={{ opacity: 0 }}
        aria-live="polite"
      >
        <div className="relative rounded-xl border border-[#8e282d]/45 bg-[#fbf7ee] px-4 py-2 text-[#231415] shadow-lg">
          <div className="text-[10px] font-semibold tracking-wide text-[#8e282d]">
            Üsküdar Kahvecisi Ustası
          </div>
          <div className="mt-0.5 text-sm font-semibold whitespace-nowrap">{cashierSpeech}</div>
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#8e282d]/45 bg-[#fbf7ee]"
          />
        </div>
      </div>

      {/* TITLE SCREEN */}
      {snap.mode === 'title' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-start justify-end bg-gradient-to-tr from-[#0d1418]/92 via-[#121a1d]/48 to-transparent p-8 sm:p-14">
          <div className="max-w-xl">
            <div className="mb-4 flex items-center gap-3">
              <svg
                viewBox="0 0 44 44"
                className="h-11 w-11 shrink-0"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect
                  x="2"
                  y="2"
                  width="40"
                  height="40"
                  rx="10"
                  fill="rgba(18,26,29,0.88)"
                  stroke="rgba(226,164,79,0.58)"
                  strokeWidth="1.5"
                />
                {/* Mosque dome + Maiden's Tower & Bosphorus wave silhouette */}
                <path d="M12 28C12 22 16 18 22 18C28 18 32 22 32 28" stroke="#F4F1EA" strokeWidth="1.6" />
                <path d="M10 28V13M34 28V13" stroke="#E2A44F" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M10 33.5C13 31.8 16 31.8 19 33.5C22 35.2 25 35.2 28 33.5C30.5 32.1 32.5 32.1 35 33.5" stroke="#5CB4D6" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="22" cy="14.5" r="1.4" fill="#E2A44F" />
              </svg>
              <span className="text-xs font-medium tracking-wide text-[#e2a44f]">
                Üsküdar Meydanı · Mihrimah Sultan · Şemsi Paşa · Salacak · Kız Kulesi
              </span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-[#f4f1ea] sm:text-5xl">
              İstanbul 3D
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#d7d3c8] sm:text-base">
              Mihrimah Sultan Camii avlusundan Üsküdar Vapur İskelesi’ne, Salacak sahil minderlerinden Kız Kulesi ve karşı kıyı İstanbul silüetine uzanan Boğaz kıyısında özgürce dolaş ve sarı taksini sür.
            </p>

            <div className="mt-7 flex items-center gap-4">
              <button
                type="button"
                data-start="true"
                onClick={onStart}
                className="inline-flex items-center gap-2 rounded-lg bg-[#e2a44f] px-6 py-3 text-sm font-semibold text-[#161a18] transition-colors hover:bg-[#ebb466] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a44f] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Üsküdar&apos;ı Keşfet
              </button>
            </div>

            <p className="mt-6 text-xs text-[#b2baa9] tabular-nums">
              WASD Hareket · Shift Koş · Space Zıpla/Fren · E Bin/Otur/Etkileşim · N Boğaz Haritası · V Kamera
            </p>
          </div>
        </div>
      )}

      {/* ACTIVE HUD: TOP BAR */}
      {snap.mode !== 'title' && (
        <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
          {/* Top-Left: Location & Active States */}
          <div className="flex flex-col items-start gap-2">
            <div className="pointer-events-auto rounded-lg border border-[#f4f1ea]/12 bg-[#161a18]/88 px-3.5 py-2">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-semibold tracking-tight text-[#e2a44f] whitespace-nowrap">
                  {snap.districtName}
                </span>
                <span aria-hidden="true" className="text-[#f4f1ea]/28">·</span>
                <span className="text-[#b2baa9] whitespace-nowrap">{SURFACE_LABELS[snap.surface]}</span>
                <span aria-hidden="true" className="text-[#f4f1ea]/28">·</span>
                <span className="font-mono text-[#b2baa9] tabular-nums whitespace-nowrap">
                  {snap.playerPos.x.toFixed(0)}, {snap.playerPos.z.toFixed(0)}
                </span>
                {!snap.driving && (
                  <>
                    <span aria-hidden="true" className="text-[#f4f1ea]/28">·</span>
                    <span className="text-[#d7d3c8] whitespace-nowrap">
                      {snap.cameraMode === 'third' ? '3. Şahıs' : '1. Şahıs'}
                    </span>
                  </>
                )}
                {snap.crouching && !snap.driving && (
                  <>
                    <span aria-hidden="true" className="text-[#f4f1ea]/28">·</span>
                    <span className="font-medium text-[#9ed8be] whitespace-nowrap">Eğilme</span>
                  </>
                )}
                {snap.zoomed && (
                  <>
                    <span aria-hidden="true" className="text-[#f4f1ea]/28">·</span>
                    <span className="font-medium text-[#e2a44f] whitespace-nowrap">Yakın Bakış</span>
                  </>
                )}
              </div>
            </div>

            {snap.heldDrink && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#9b2c32]/50 bg-[#231416]/90 px-3 py-1.5 text-xs text-[#f7eee2]">
                <Coffee className="h-3.5 w-3.5 text-[#e5bd73] shrink-0" />
                <span className="font-medium whitespace-nowrap">{snap.heldDrink.name}</span>
                <span aria-hidden="true" className="text-[#f4f1ea]/25">·</span>
                <button
                  type="button"
                  onClick={onFinishDrink}
                  className="text-[#e5bd73] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  İç (F)
                </button>
              </div>
            )}

            {snap.sittingSeatName && !snap.driving && (
              <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[#e2a44f]/35 bg-[#1b1f1c]/90 px-3 py-1.5 text-xs text-[#f4f1ea]">
                <span className="font-medium whitespace-nowrap">{snap.sittingSeatName}</span>
                <span aria-hidden="true" className="text-[#f4f1ea]/25">·</span>
                <button
                  type="button"
                  onClick={onStandUp}
                  className="font-medium text-[#e2a44f] hover:text-[#f0bc74] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Kalk (E)
                </button>
                <span aria-hidden="true" className="text-[#f4f1ea]/25">·</span>
                <button
                  type="button"
                  onClick={onWave}
                  className="text-[#c5cbbd] hover:text-[#f4f1ea] transition-colors whitespace-nowrap cursor-pointer"
                >
                  El Salla (G)
                </button>
              </div>
            )}
          </div>

          {/* Top-Center: Pointer Lock Hint when unlocked */}
          {snap.mode === 'playing' && !snap.pointerLocked && !drawerOpen && !cashierMenuOpen && (
            <div className="hidden md:block rounded-lg border border-[#f4f1ea]/12 bg-[#161a18]/84 px-3 py-1.5 text-[11px] text-[#b2baa9]">
              Bakış için fareyi sürükle · Kilitlemek için{' '}
              <button
                type="button"
                onClick={onResume}
                className="pointer-events-auto underline decoration-[#e2a44f]/70 underline-offset-2 text-[#f4f1ea] hover:text-[#e2a44f] cursor-pointer"
              >
                tıkla
              </button>
            </div>
          )}

          {/* Top-Right: Green TL Account Balance (for Tarihi Üsküdar Kahvecisi orders) */}
          <div className="pointer-events-auto rounded-lg border border-[#22c55e]/32 bg-[#121c16]/90 px-3.5 py-2">
            <div className="flex items-baseline gap-1.5 font-mono text-sm font-bold tracking-tight text-[#22c55e] tabular-nums whitespace-nowrap">
              <span>{formattedBalance}</span>
              <span className="text-base font-extrabold text-[#4ade80]">₺</span>
            </div>
          </div>
        </div>
      )}

      {/* CENTER CROSSHAIR & INTERACT PROMPT */}
      {snap.mode === 'playing' && !drawerOpen && !cashierMenuOpen && !cityMapOpen && !snap.driving && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <span
              className={`block rounded-full transition-transform duration-150 ${
                snap.targetHint
                  ? 'h-2.5 w-2.5 bg-[#e2a44f] ring-2 ring-[#161a18]/75 scale-110'
                  : 'h-1.5 w-1.5 bg-[#f4f1ea]/75 ring-1 ring-[#161a18]/65'
              }`}
            />
            {snap.targetHint && (
              <div className="absolute top-6 whitespace-nowrap rounded-lg border border-[#f4f1ea]/15 bg-[#161a18]/88 px-3 py-1.5 text-xs text-[#f4f1ea]">
                {snap.targetHint.canDrive ? (
                  <>
                    <span className="font-mono font-semibold text-[#e2a44f]">E</span>
                    <span className="mx-1.5 text-[#f4f1ea]/30">·</span>
                    <span className="font-semibold text-[#f4f1ea]">Taksiye Bin</span>
                    <span className="mx-1.5 text-[#f4f1ea]/25">·</span>
                    <span className="text-[#d7d3c8]">{snap.targetHint.name}</span>
                  </>
                ) : snap.targetHint.kind === 'seat' ? (
                  <>
                    <span className="font-mono font-semibold text-[#e2a44f]">E</span>
                    <span className="mx-1.5 text-[#f4f1ea]/30">·</span>
                    <span className="font-semibold text-[#f4f1ea]">Otur</span>
                    <span className="mx-1.5 text-[#f4f1ea]/25">·</span>
                    <span className="text-[#d7d3c8]">{snap.targetHint.name}</span>
                  </>
                ) : (
                  <>
                    <span className="font-mono font-medium text-[#e2a44f]">E</span>
                    <span className="mx-1.5 text-[#f4f1ea]/30">·</span>
                    <span className="font-medium">{snap.targetHint.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#b2baa9] tabular-nums">
                      {snap.targetHint.distance}m
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DRIVING SPEEDOMETER & CONTROLS HUD */}
      {snap.mode === 'playing' && !drawerOpen && snap.driving && (
        <div className="pointer-events-auto fixed bottom-20 right-4 z-20 sm:right-6">
          <div className="rounded-xl border border-[#f4f1ea]/16 bg-[#151a17]/92 px-4 py-3 text-[#f4f1ea]">
            <div className="flex items-baseline justify-between gap-5">
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-3xl font-bold tracking-tight text-[#f4f1ea]">
                  {snap.driving.speedKmh}
                </span>
                <span className="text-xs font-medium text-[#9ea799]">km/s</span>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  snap.driving.gear === 'R'
                    ? 'bg-[#e06a5a]/20 text-[#f4a498]'
                    : snap.driving.gear === 'D'
                      ? 'bg-[#e2a44f]/20 text-[#e2a44f]'
                      : 'bg-[#f4f1ea]/10 text-[#b2baa9]'
                }`}
              >
                {snap.driving.gear}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[#f4f1ea]/10 pt-2 text-[11px] text-[#b2baa9]">
              <span className="max-w-[140px] truncate font-medium text-[#d7d3c8]">
                {snap.driving.name}
              </span>
              <button
                type="button"
                onClick={onExitVehicle}
                className="font-medium text-[#e2a44f] hover:text-[#f0bc74] transition-colors cursor-pointer whitespace-nowrap"
              >
                Araçtan İn (E)
              </button>
            </div>
            <div className="mt-1.5 text-[10px] text-[#8f998a] whitespace-nowrap">
              WASD Sür · Space Fren · V Kamera · E İn
            </div>
          </div>
        </div>
      )}

      {/* COMPACT TARİHİ ÜSKÜDAR KAHVECİSİ DRINK MENU (OPENED ON E AT COUNTER) */}
      {snap.mode === 'playing' && cashierMenuOpen && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 z-30 -translate-x-1/2">
          <div className="w-[min(460px,94vw)] rounded-2xl border border-[#e5bd73]/28 bg-[#1d1415]/96 text-[#f4f1ea] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#f4f1ea]/10 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-[#f5e7cb]">
                  Tarihi Üsküdar Kahvecisi &amp; Çay Ocağı
                </h2>
                <p className="text-[11px] text-[#c7b59d]">
                  Tıklayın veya 1–5 tuşlarıyla sipariş verin
                </p>
              </div>
              <button
                type="button"
                onClick={onCancelCashier}
                className="rounded-lg p-1.5 text-[#c7b59d] hover:bg-[#2d1d1f] hover:text-[#f4f1ea] cursor-pointer"
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-[#f4f1ea]/8 px-2 py-1.5">
              {STARBUCKS_DRINKS.map((drink, index) => {
                const canAfford = balance >= drink.price;
                return (
                  <button
                    key={drink.id}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyDrink(drink)}
                    className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition-colors ${
                      canAfford
                        ? 'hover:bg-[#7c2429]/30 cursor-pointer'
                        : 'opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 font-mono text-xs font-semibold text-[#e5bd73] tabular-nums shrink-0">
                        {index + 1}.
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#f4f1ea]">{drink.name}</span>
                          <span aria-hidden="true" className="text-[#f4f1ea]/25">·</span>
                          <span className="text-[11px] text-[#c7b59d]">
                            {drink.kind === 'hot' ? 'Sıcak' : 'Soğuk'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#b5a79b]">{drink.description}</p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#e5bd73] tabular-nums whitespace-nowrap shrink-0">
                      {drink.price.toLocaleString('tr-TR')} ₺
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end border-t border-[#f4f1ea]/10 px-4 py-2.5">
              <button
                type="button"
                onClick={onCancelCashier}
                className="rounded-lg border border-[#f4f1ea]/14 bg-[#2a1d1e] px-4 py-1.5 text-xs font-medium text-[#e0d4c3] hover:bg-[#382628] transition-colors cursor-pointer"
              >
                Vazgeç
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATIONS */}
      {notifications.length > 0 && (
        <div className="pointer-events-none fixed right-4 top-20 z-40 flex max-w-xs flex-col gap-2 sm:right-5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`pointer-events-auto flex items-start justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                n.kind === 'error'
                  ? 'border-[#e06a5a]/45 bg-[#2a1917]/94 text-[#f8d7d2]'
                  : n.kind === 'success'
                    ? 'border-[#6fb07c]/40 bg-[#17241b]/94 text-[#e2f2e5]'
                    : 'border-[#f4f1ea]/16 bg-[#161a18]/92 text-[#f4f1ea]'
              }`}
            >
              <span className="leading-relaxed">{n.message}</span>
              <button
                type="button"
                onClick={() => onDismissNotification(n.id)}
                className="shrink-0 opacity-65 hover:opacity-100 cursor-pointer"
                aria-label="Bildirimi kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* PAUSE MENU MODAL */}
      {snap.mode === 'paused' && !drawerOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#121614]/62 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#f4f1ea]/16 bg-[#191e1b] p-6">
            {!uploadViewOpen ? (
              <>
                <h2 className="text-xl font-semibold text-[#f4f1ea]">Duraklatıldı</h2>
                <p className="mt-1 text-xs text-[#b2baa9]">
                  WASD Yürü · Shift Koş · Space Zıpla · X Eğil/Kay · Q Takla · V Kamera · E Etkileşim · N Harita · H Panel
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={onResume}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#e2a44f] px-4 py-2.5 text-sm font-semibold text-[#161a18] hover:bg-[#ebb466] transition-colors cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Devam Et
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadError(null);
                      setUploadViewOpen(true);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#e2a44f]/38 bg-[#242923] px-4 py-2.5 text-sm font-medium text-[#f4f1ea] hover:bg-[#2d332c] transition-colors cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-[#e2a44f]" />
                    3D Model Yükle
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDrawer('catalog')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#f4f1ea]/18 bg-[#222825] px-4 py-2.5 text-sm font-medium text-[#f4f1ea] hover:bg-[#2a312d] transition-colors cursor-pointer"
                  >
                    <Box className="h-4 w-4 text-[#e2a44f]" />
                    Sahnedeki Modeller
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetPlayer();
                      onResume();
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#f4f1ea]/12 bg-transparent px-4 py-2.5 text-sm font-medium text-[#d7d3c8] hover:bg-[#222825] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Üsküdar Meydanı&apos;na Dön
                  </button>
                </div>
              </>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (uploading) return;
                      setUploadError(null);
                      setUploadViewOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#b2baa9] hover:bg-[#232925] hover:text-[#f4f1ea] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Menü
                  </button>
                  <span className="text-xs font-medium text-[#8f998a]">.glb · .gltf · .fbx · .obj · .stl</span>
                </div>

                <h2 className="mt-3 text-lg font-semibold text-[#f4f1ea]">3D Model Yükle</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#b2baa9]">
                  Seçtiğin 3D dosya bulunduğun noktanın önüne yerleştirilir. Yanına gidip E tuşuyla araca binebilirsin.
                </p>

                <div className="mt-4">
                  <label htmlFor="custom-model-name" className="block text-xs font-medium text-[#c5cbbd]">
                    Model Adı (isteğe bağlı)
                  </label>
                  <input
                    id="custom-model-name"
                    type="text"
                    value={uploadName}
                    onChange={(e) => setUploadName(e.target.value)}
                    placeholder="Boş bırakırsan dosya adı kullanılır"
                    disabled={uploading}
                    className="mt-1.5 w-full rounded-lg border border-[#f4f1ea]/16 bg-[#131715] px-3 py-2 text-xs text-[#f4f1ea] placeholder-[#737c70] outline-none focus:border-[#e2a44f]/65"
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".glb,.gltf,.fbx,.obj,.stl"
                  className="hidden"
                  onChange={(e) => {
                    void handleSelectedFile(e.target.files?.[0]);
                  }}
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!uploading) fileInputRef.current?.click();
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!uploading) setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    void handleSelectedFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
                    uploading
                      ? 'border-[#e2a44f]/40 bg-[#222720] cursor-wait'
                      : isDraggingFile
                        ? 'border-[#e2a44f] bg-[#e2a44f]/12 cursor-pointer'
                        : 'border-[#f4f1ea]/24 bg-[#141816] hover:border-[#e2a44f]/60 hover:bg-[#1e2320] cursor-pointer'
                  }`}
                >
                  <Upload className="h-6 w-6 text-[#e2a44f]" />
                  <span className="mt-2.5 text-sm font-medium text-[#f4f1ea]">
                    {uploading ? 'Model yükleniyor...' : 'Dosya seç veya buraya sürükle'}
                  </span>
                  <span className="mt-1 text-[11px] text-[#8f998a]">Önerilen format: .glb</span>
                </div>

                {uploadError && (
                  <p className="mt-3 rounded-lg border border-[#e06a5a]/40 bg-[#2a1917] px-3 py-2 text-xs text-[#f8d7d2]">
                    {uploadError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODELS & INSPECTOR DRAWER */}
      {snap.mode !== 'title' && drawerOpen && (
        <div className="pointer-events-auto fixed bottom-20 left-1/2 z-30 w-[min(640px,94vw)] -translate-x-1/2 rounded-2xl border border-[#f4f1ea]/16 bg-[#171b19]/96 text-[#f4f1ea]">
          <div className="flex items-center justify-between gap-3 border-b border-[#f4f1ea]/10 px-4 py-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#232925] p-1">
              {(
                [
                  { id: 'catalog', label: `Modeller (${snap.models.length})` },
                  { id: 'inspect', label: 'İncele' },
                ] as Array<{ id: DrawerTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onOpenDrawer(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === tab.id
                      ? 'bg-[#e2a44f] text-[#161a18]'
                      : 'text-[#b2baa9] hover:text-[#f4f1ea]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="rounded-lg p-1.5 text-[#b2baa9] hover:bg-[#232925] hover:text-[#f4f1ea] cursor-pointer"
              aria-label="Paneli kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="ada-scroll max-h-[52vh] overflow-y-auto p-4">
            {drawerTab === 'catalog' && (
              <div className="space-y-2">
                {snap.models.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      snap.selectedId === m.id
                        ? 'border-[#e2a44f]/60 bg-[#262b24]'
                        : 'border-[#f4f1ea]/10 bg-[#1f2421] hover:border-[#f4f1ea]/22'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#f4f1ea]">{m.name}</div>
                      <div className="mt-0.5 text-[11px] text-[#b2baa9] tabular-nums">
                        {m.stats.triangles.toLocaleString('tr-TR')} üçgen · {m.position.x}, {m.position.z}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {m.isDriveable && (
                        <button
                          type="button"
                          onClick={() => onDriveModel(m.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#e2a44f] px-2.5 py-1.5 text-xs font-semibold text-[#161a18] hover:bg-[#ebb466] cursor-pointer whitespace-nowrap"
                        >
                          <Gauge className="h-3.5 w-3.5" />
                          Sür
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onFocusModel(m.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/14 bg-[#262d29] px-2.5 py-1.5 text-xs text-[#f4f1ea] hover:bg-[#313a35] cursor-pointer whitespace-nowrap"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#e2a44f]" />
                        Git
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectModel(m.id);
                          onOpenDrawer('inspect');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#e2a44f]/16 px-2.5 py-1.5 text-xs font-medium text-[#e2a44f] hover:bg-[#e2a44f]/28 cursor-pointer whitespace-nowrap"
                      >
                        İncele
                      </button>
                      {m.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveModel(m.id)}
                          className="inline-flex items-center justify-center rounded-lg border border-[#e06a5a]/30 bg-[#2a1917] p-1.5 text-[#f09a8f] hover:bg-[#3a211e] cursor-pointer"
                          title="Modeli kaldır"
                          aria-label={`${m.name} modelini kaldır`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {drawerTab === 'inspect' && (
              <div>
                {!selectedModel ? (
                  <div className="py-8 text-center">
                    <Box className="mx-auto h-7 w-7 text-[#7d8678]" />
                    <p className="mt-2 text-sm text-[#f4f1ea]">Seçili model yok</p>
                    <p className="mt-1 text-xs text-[#b2baa9]">
                      Yürürken bir modele bakıp <span className="font-mono text-[#e2a44f]">E</span> tuşuna basın veya Modeller sekmesinden seçin.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[#f4f1ea]/10 bg-[#1f2421] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#f4f1ea]">{selectedModel.name}</h3>
                        {selectedModel.description && (
                          <p className="mt-1 text-xs leading-relaxed text-[#b2baa9]">
                            {selectedModel.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onFocusModel(selectedModel.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/14 bg-[#262d29] px-3 py-1.5 text-xs text-[#f4f1ea] hover:bg-[#313a35] shrink-0 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#e2a44f]" />
                        Yanına Git
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3 border-t border-[#f4f1ea]/10 pt-3 text-xs">
                      <div>
                        <span className="text-[#8f998a]">Üçgen</span>
                        <div className="font-mono text-[#f4f1ea] tabular-nums">
                          {selectedModel.stats.triangles.toLocaleString('tr-TR')}
                        </div>
                      </div>
                      <div>
                        <span className="text-[#8f998a]">Parça / Materyal</span>
                        <div className="font-mono text-[#f4f1ea] tabular-nums">
                          {selectedModel.stats.meshes} / {selectedModel.stats.materials}
                        </div>
                      </div>
                      <div>
                        <span className="text-[#8f998a]">Boyut</span>
                        <div className="font-mono text-[#f4f1ea] tabular-nums">
                          {(selectedModel.stats.size.x * selectedModel.scale).toFixed(1)}×
                          {(selectedModel.stats.size.y * selectedModel.scale).toFixed(1)}×
                          {(selectedModel.stats.size.z * selectedModel.scale).toFixed(1)}m
                        </div>
                      </div>
                    </div>

                    {selectedModel.isDriveable && !selectedModel.isCustom && (
                      <div className="border-t border-[#f4f1ea]/10 pt-3">
                        <button
                          type="button"
                          onClick={() => onDriveModel(selectedModel.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2a44f] px-3.5 py-1.5 text-xs font-semibold text-[#161a18] hover:bg-[#ebb466] transition-colors cursor-pointer"
                        >
                          <Gauge className="h-3.5 w-3.5" />
                          Araca Bin (E)
                        </button>
                      </div>
                    )}

                    {selectedModel.isCustom && (
                      <div className="space-y-3 border-t border-[#f4f1ea]/10 pt-3">
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#b2baa9]">Ölçek</span>
                            <span className="font-mono text-[#f4f1ea] tabular-nums">
                              {selectedModel.scale.toFixed(2)}x
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={4}
                            step={0.05}
                            value={selectedModel.scale}
                            onChange={(e) =>
                              onUpdateModelTransform(selectedModel.id, {
                                scale: Number(e.target.value),
                              })
                            }
                            className="mt-1.5 w-full accent-[#e2a44f] cursor-pointer"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onDriveModel(selectedModel.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#e2a44f] px-3 py-1.5 text-xs font-semibold text-[#161a18] hover:bg-[#ebb466] transition-colors cursor-pointer"
                            >
                              <Gauge className="h-3.5 w-3.5" />
                              Araca Bin (E)
                            </button>
                            <button
                              type="button"
                              onClick={() => onMoveModelToFront(selectedModel.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#f4f1ea]/14 bg-[#262d29] px-3 py-1.5 text-xs font-medium text-[#f4f1ea] hover:bg-[#313a35] transition-colors cursor-pointer"
                            >
                              <Move className="h-3.5 w-3.5 text-[#e2a44f]" />
                              Önüme Taşı
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveModel(selectedModel.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e06a5a]/35 bg-[#2a1917] px-3 py-1.5 text-xs font-medium text-[#f8d7d2] hover:bg-[#3a211e] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Sahneden Kaldır
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedModel.stats.animationNames.length > 0 && (
                      <div className="border-t border-[#f4f1ea]/10 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[#b2baa9]">Animasyon</span>
                          <button
                            type="button"
                            onClick={() =>
                              onSetAnimation(
                                selectedModel.id,
                                selectedModel.activeAnimationIndex,
                                !selectedModel.animationPlaying,
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-[#282f2b] px-2.5 py-1 text-xs text-[#f4f1ea] hover:bg-[#333c37] cursor-pointer"
                          >
                            {selectedModel.animationPlaying ? (
                              <>
                                <Pause className="h-3 w-3" /> Duraklat
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" /> Oynat
                              </>
                            )}
                          </button>
                        </div>
                        <select
                          value={selectedModel.activeAnimationIndex}
                          onChange={(e) =>
                            onSetAnimation(
                              selectedModel.id,
                              Number(e.target.value),
                              selectedModel.animationPlaying,
                            )
                          }
                          className="mt-2 w-full rounded-lg border border-[#f4f1ea]/14 bg-[#161a18] px-2.5 py-1.5 text-xs text-[#f4f1ea] outline-none"
                        >
                          {selectedModel.stats.animationNames.map((n, idx) => (
                            <option key={`${n}-${idx}`} value={idx}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CORNER MINIMAP */}
      {snap.mode === 'playing' && !drawerOpen && !cashierMenuOpen && !cityMapOpen && (
        <CornerMinimap
          playerPos={snap.playerPos}
          playerYaw={snap.playerYaw}
          districtName={snap.districtName}
          courierCarPos={snap.courierCarPos}
          driving={Boolean(snap.driving)}
          onOpenFullMap={onOpenCityMap}
        />
      )}

      {/* FULL REAL ISTANBUL MAP MODAL */}
      {snap.mode !== 'title' && cityMapOpen && (
        <FullCityMapModal
          playerPos={snap.playerPos}
          playerYaw={snap.playerYaw}
          districtName={snap.districtName}
          courierCarPos={snap.courierCarPos}
          driving={Boolean(snap.driving)}
          onSummonCourierCar={onSummonCourierCar}
          onClose={onCloseCityMap}
        />
      )}

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK */}
      {snap.mode !== 'title' && (
        <div className="flex flex-col items-center pb-4">
          <button
            type="button"
            onClick={onToggleDock}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-[#f4f1ea]/12 bg-[#161a18]/86 px-3 py-1 text-[11px] font-medium text-[#b2baa9] hover:text-[#f4f1ea] transition-colors cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Gizle (H)
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Kontroller (H)
              </>
            )}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex max-w-[94vw] items-center gap-1 overflow-x-auto rounded-xl border border-[#f4f1ea]/14 bg-[#161a18]/88 px-2 py-1.5">
              <button
                type="button"
                onClick={onOpenCityMap}
                className="inline-flex items-center gap-1 rounded-lg border border-[#e2a44f]/38 bg-[#242921] px-2.5 py-1 text-[11px] font-semibold text-[#f4f1ea] hover:bg-[#2f362a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="İstanbul Boğazı & Üsküdar Haritası (N)"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#e2a44f]" />
                Harita
              </button>

              {!snap.driving && (
                <button
                  type="button"
                  onClick={onSummonCourierCar}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#f2be22]/32 bg-[#25241a] px-2.5 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#313022] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Sarı İstanbul Taksisini yanına çağır"
                >
                  <Car className="h-3.5 w-3.5 text-[#f2be22]" />
                  Taksi
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenDrawer('catalog')}
                className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2.5 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="h-3.5 w-3.5 text-[#e2a44f]" />
                Modeller
              </button>

              <span className="mx-0.5 h-4 w-px bg-[#f4f1ea]/12 shrink-0" />

              <div className="flex items-center gap-0.5 rounded-lg bg-[#222825] p-0.5 shrink-0">
                {TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onTimePreset(opt.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      snap.timePreset === opt.id
                        ? 'bg-[#e2a44f] text-[#161a18]'
                        : 'text-[#b2baa9] hover:text-[#f4f1ea]'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                ))}
              </div>

              <span className="mx-0.5 h-4 w-px bg-[#f4f1ea]/12 shrink-0" />

              <button
                type="button"
                onClick={onToggleCameraMode}
                className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Kamera açısını değiştir (V)"
              >
                <Camera className="h-3.5 w-3.5 text-[#e2a44f]" />
                {snap.cameraMode === 'third' ? '3. Şahıs' : '1. Şahıs'}
              </button>

              {!snap.driving && (
                <button
                  type="button"
                  onClick={onWave}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="El salla (G)"
                >
                  <Hand className="h-3.5 w-3.5 text-[#b2baa9]" />
                  El Salla
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={snap.muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'}
              >
                {snap.muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#e0826f]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#b2baa9]" />
                )}
                {snap.muted ? 'Sessiz' : 'Ses'}
              </button>

              <button
                type="button"
                onClick={onResetPlayer}
                className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#b2baa9]" />
                Meydan
              </button>

              <button
                type="button"
                onClick={() => (snap.mode === 'paused' ? onResume() : onPause())}
                className="inline-flex items-center gap-1 rounded-lg border border-[#f4f1ea]/12 bg-[#222825] px-2 py-1 text-[11px] font-medium text-[#f4f1ea] hover:bg-[#2c3430] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5 text-[#b2baa9]" />
                Menü
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

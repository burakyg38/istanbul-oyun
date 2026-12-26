import { useCallback, useEffect, useRef, useState } from 'react';
import { type DrawerTab, HudOverlay } from './components/HudOverlay';
import { StreetEngine } from './game/engine';
import { STARBUCKS_DRINKS, type StarbucksDrink } from './game/starbucksMenu';
import { loadPrefs, savePrefs } from './game/storage';
import type { EngineSnapshot, HudNotification, TimePreset } from './types/scene';

const INITIAL_PREFS = loadPrefs();

const INITIAL_SNAPSHOT: EngineSnapshot = {
  mode: 'title',
  pointerLocked: false,
  timePreset: INITIAL_PREFS.timePreset,
  muted: INITIAL_PREFS.muted,
  cameraMode: INITIAL_PREFS.cameraMode,
  zoomed: false,
  crouching: false,
  playerPos: { x: -8.5, y: 0.16, z: 6.5 },
  playerYaw: -1.18,
  districtName: 'Üsküdar Meydanı',
  surface: 'plaza',
  targetHint: null,
  nearCashier: false,
  heldDrink: null,
  sittingSeatName: null,
  driving: null,
  courierCarPos: { x: -16.5, z: 18.0 },
  selectedId: null,
  models: [],
  contextLost: false,
  isSoftwareGl: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StreetEngine | null>(null);
  const cashierBubbleRef = useRef<HTMLDivElement | null>(null);
  const thankYouTimerRef = useRef<number | null>(null);
  const notifCounter = useRef(0);

  const [snap, setSnap] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);
  const [balance, setBalance] = useState<number>(INITIAL_PREFS.balance);
  const [cityMapOpen, setCityMapOpen] = useState(false);
  const [cashierMenuOpen, setCashierMenuOpen] = useState(false);
  const [cashierSpeech, setCashierSpeech] = useState<string>(
    'Hoş geldiniz, kumda Türk kahvesi ya da demli semaver çayı alır mısınız?',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('catalog');
  const [dockOpen, setDockOpen] = useState(INITIAL_PREFS.dockOpen);
  const [notifications, setNotifications] = useState<HudNotification[]>([]);

  useEffect(() => {
    document.body.dataset.state = snap.mode;
  }, [snap.mode]);

  const pushNotification = useCallback(
    (kind: 'info' | 'success' | 'error', message: string) => {
      const id = ++notifCounter.current;
      setNotifications((prev) => [...prev.slice(-3), { id, kind, message }]);
      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, 4200);
    },
    [],
  );

  const handleOpenCashier = useCallback(() => {
    if (thankYouTimerRef.current !== null) {
      window.clearTimeout(thankYouTimerRef.current);
      thankYouTimerRef.current = null;
    }
    setDrawerOpen(false);
    setCityMapOpen(false);
    setCashierSpeech('Hangi ikramı hazırlayayım?');
    setCashierMenuOpen(true);
    engineRef.current?.setCashierMenuOpen(true);
  }, []);

  const handleLeaveCashier = useCallback(() => {
    setCashierMenuOpen(false);
    setCashierSpeech('Hoş geldiniz, kumda Türk kahvesi ya da demli semaver çayı alır mısınız?');
    engineRef.current?.setCashierMenuOpen(false);
  }, []);

  const handleCancelCashier = useCallback(() => {
    setCashierMenuOpen(false);
    setCashierSpeech('Hoş geldiniz, kumda Türk kahvesi ya da demli semaver çayı alır mısınız?');
    engineRef.current?.setCashierMenuOpen(false);
    engineRef.current?.resumeExploration();
  }, []);

  const handleBuyDrink = useCallback(
    (drink: StarbucksDrink) => {
      if (balance < drink.price) {
        pushNotification('error', 'Yetersiz bakiye.');
        return;
      }
      const nextBalance = balance - drink.price;
      setBalance(nextBalance);
      savePrefs({ balance: nextBalance });

      engineRef.current?.givePlayerDrink({
        id: drink.id,
        name: drink.name,
        kind: drink.kind,
      });

      setCashierMenuOpen(false);
      setCashierSpeech('Buyurun, afiyet olsun!');
      engineRef.current?.setCashierMenuOpen(false);
      engineRef.current?.resumeExploration();
      pushNotification('success', `${drink.name} alındı (-${drink.price.toLocaleString('tr-TR')} ₺)`);

      if (thankYouTimerRef.current !== null) {
        window.clearTimeout(thankYouTimerRef.current);
      }
      thankYouTimerRef.current = window.setTimeout(() => {
        setCashierSpeech('Hoş geldiniz, kumda Türk kahvesi ya da demli semaver çayı alır mısınız?');
        thankYouTimerRef.current = null;
      }, 4000);
    },
    [balance, pushNotification],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefs = loadPrefs();
    const engine = new StreetEngine(
      container,
      {
        onSnapshot: (next) => setSnap(next),
        onNotify: pushNotification,
        onOpenInspector: () => {
          setCityMapOpen(false);
          setDrawerTab('inspect');
          setDrawerOpen(true);
        },
        onOpenCashier: handleOpenCashier,
        onLeaveCashier: handleLeaveCashier,
        onCashierBubbleFrame: (visible, x, y) => {
          const el = cashierBubbleRef.current;
          if (!el) return;
          if (visible) {
            el.style.opacity = '1';
            el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          } else {
            el.style.opacity = '0';
          }
        },
      },
      { timePreset: prefs.timePreset, muted: prefs.muted, cameraMode: prefs.cameraMode },
    );
    engineRef.current = engine;

    if (new URLSearchParams(window.location.search).get('autostart') === '1') {
      engine.startExploration();
    }

    return () => {
      if (thankYouTimerRef.current !== null) {
        window.clearTimeout(thankYouTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushNotification, handleOpenCashier, handleLeaveCashier]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (cashierMenuOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          handleCancelCashier();
          return;
        }
        const digitMatch = /^Digit([1-5])$/.exec(e.code);
        if (digitMatch) {
          const idx = Number(digitMatch[1]) - 1;
          const drink = STARBUCKS_DRINKS[idx];
          if (drink) {
            e.preventDefault();
            e.stopImmediatePropagation();
            handleBuyDrink(drink);
            return;
          }
        }
      }

      if (cityMapOpen && (e.code === 'Escape' || e.code === 'KeyN')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setCityMapOpen(false);
        return;
      }

      if (drawerOpen && e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setDrawerOpen(false);
        return;
      }

      if (e.code === 'KeyN' && snap.mode !== 'title' && !cashierMenuOpen && !e.repeat) {
        e.preventDefault();
        setDrawerOpen(false);
        setCityMapOpen((prev) => {
          const next = !prev;
          if (next) engineRef.current?.releasePointerForUi();
          return next;
        });
        return;
      }

      if (e.code === 'KeyH') {
        setDockOpen((prev) => {
          const next = !prev;
          savePrefs({ dockOpen: next });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    cashierMenuOpen,
    cityMapOpen,
    drawerOpen,
    snap.mode,
    handleCancelCashier,
    handleBuyDrink,
  ]);

  const handleOpenDrawer = useCallback((tab: DrawerTab) => {
    setCashierMenuOpen(false);
    setCityMapOpen(false);
    engineRef.current?.setCashierMenuOpen(false);
    setDrawerTab(tab);
    setDrawerOpen(true);
    engineRef.current?.releasePointerForUi();
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const handleOpenCityMap = useCallback(() => {
    setCashierMenuOpen(false);
    setDrawerOpen(false);
    engineRef.current?.setCashierMenuOpen(false);
    engineRef.current?.releasePointerForUi();
    setCityMapOpen(true);
  }, []);

  const handleCloseCityMap = useCallback(() => {
    setCityMapOpen(false);
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockOpen((prev) => {
      const next = !prev;
      savePrefs({ dockOpen: next });
      return next;
    });
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#12191d]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      <HudOverlay
        snap={snap}
        balance={balance}
        cityMapOpen={cityMapOpen}
        cashierMenuOpen={cashierMenuOpen}
        cashierSpeech={cashierSpeech}
        cashierBubbleRef={cashierBubbleRef}
        drawerOpen={drawerOpen}
        drawerTab={drawerTab}
        dockOpen={dockOpen}
        notifications={notifications}
        onStart={() => engineRef.current?.startExploration()}
        onResume={() => {
          setDrawerOpen(false);
          setCityMapOpen(false);
          setCashierMenuOpen(false);
          engineRef.current?.resumeExploration();
        }}
        onPause={() => {
          setDrawerOpen(false);
          setCityMapOpen(false);
          setCashierMenuOpen(false);
          engineRef.current?.setCashierMenuOpen(false);
          engineRef.current?.pauseExploration();
        }}
        onOpenDrawer={handleOpenDrawer}
        onCloseDrawer={handleCloseDrawer}
        onOpenCityMap={handleOpenCityMap}
        onCloseCityMap={handleCloseCityMap}
        onToggleDock={handleToggleDock}
        onTimePreset={(p: TimePreset) => engineRef.current?.setTimePreset(p)}
        onToggleMute={() => engineRef.current?.setMuted(!snap.muted)}
        onResetPlayer={() => {
          setCashierMenuOpen(false);
          setCityMapOpen(false);
          engineRef.current?.setCashierMenuOpen(false);
          engineRef.current?.resetPlayerPosition(false);
        }}
        onSelectModel={(id) => engineRef.current?.selectModel(id)}
        onFocusModel={(id) => {
          engineRef.current?.focusPlayerOnModel(id);
          setDrawerOpen(false);
        }}
        onSetAnimation={(id, index, playing) =>
          engineRef.current?.setModelAnimation(id, index, playing)
        }
        onUploadModelFile={async (file, name) => {
          if (!engineRef.current) return;
          await engineRef.current.addCustomModelFromFile(file, name);
          setDrawerOpen(false);
          engineRef.current.resumeExploration();
        }}
        onUpdateModelTransform={(id, patch) =>
          engineRef.current?.updateCustomModelTransform(id, patch)
        }
        onMoveModelToFront={(id) => {
          engineRef.current?.moveCustomModelToFront(id);
          setDrawerOpen(false);
        }}
        onDriveModel={(id) => {
          setDrawerOpen(false);
          setCityMapOpen(false);
          engineRef.current?.enterVehicle(id);
        }}
        onExitVehicle={() => engineRef.current?.exitVehicle(true)}
        onRemoveModel={(id) => engineRef.current?.removeCustomModel(id)}
        onDismissNotification={(id) =>
          setNotifications((prev) => prev.filter((n) => n.id !== id))
        }
        onCancelCashier={handleCancelCashier}
        onBuyDrink={handleBuyDrink}
        onFinishDrink={() => engineRef.current?.finishHeldDrink()}
        onToggleCameraMode={() => engineRef.current?.toggleCameraMode()}
        onStandUp={() => engineRef.current?.standUpFromSeat()}
        onWave={() => engineRef.current?.triggerWave()}
        onSummonCourierCar={() => engineRef.current?.summonCourierCar()}
      />
    </div>
  );
}

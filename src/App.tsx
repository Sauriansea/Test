import { useCallback, useEffect, useRef, useState } from 'react';
import { CommandSidebar } from './components/CommandSidebar';
import { DebugToolbar } from './components/DebugToolbar';
import { GameCanvas } from './components/GameCanvas';
import { GameOverModal, PauseModal } from './components/GameModals';
import { TitleMenu } from './components/TitleMenu';
import { sound } from './game/audio';
import { GameEngine } from './game/engine';
import {
  BuildCategory,
  CareerStats,
  HudSnapshot,
  PerformanceSettings,
  SkirmishConfig,
} from './game/types';

const CAREER_STORAGE_KEY = 'red_pixel_career_v1';
const PERF_STORAGE_KEY = 'red_pixel_perf_v2';

const DEFAULT_CAREER: CareerStats = {
  wins: 0,
  losses: 0,
  totalEnemiesDestroyed: 0,
  totalMechsDeployed: 0,
  fastestWinSeconds: null,
};

function isLowRamDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  return (typeof mem === 'number' && mem <= 2) || (typeof cores === 'number' && cores <= 2);
}

const LOW_RAM_DEFAULT = isLowRamDevice();

const DEFAULT_PERF: PerformanceSettings = {
  pixelScale: LOW_RAM_DEFAULT ? 3 : 2,
  fpsCap: LOW_RAM_DEFAULT ? 60 : 100,
  soundEnabled: true,
  edgeScroll: false,
  fastFx: LOW_RAM_DEFAULT,
  showFps: true,
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [config, setConfig] = useState<SkirmishConfig>({
    playerFaction: 'allied',
    aiFaction: 'syndicate',
    difficulty: 'standard',
    mapId: 'twin_valleys',
    startingCredits: 3500,
    sandboxMode: false,
  });

  const [perf, setPerf] = useState<PerformanceSettings>(() =>
    loadFromStorage(PERF_STORAGE_KEY, DEFAULT_PERF)
  );
  const [career, setCareer] = useState<CareerStats>(() =>
    loadFromStorage(CAREER_STORAGE_KEY, DEFAULT_CAREER)
  );

  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [fpsStats, setFpsStats] = useState({ fps: 0, frameMs: 0 });
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const recordedOutcomeRef = useRef(false);

  const handleFpsUpdate = useCallback((fps: number, frameMs: number) => {
    setFpsStats({ fps, frameMs });
  }, []);

  useEffect(() => {
    sound.enabled = perf.soundEnabled;
    try {
      localStorage.setItem(PERF_STORAGE_KEY, JSON.stringify(perf));
    } catch {
      // ignore storage quota errors
    }
  }, [perf]);

  useEffect(() => {
    return () => {
      engine?.dispose();
    };
  }, [engine]);

  const startMatch = useCallback(() => {
    setEngine((prev) => {
      prev?.dispose();
      const nextEngine = new GameEngine(config);
      recordedOutcomeRef.current = false;
      setHud(nextEngine.getHudSnapshot());
      return nextEngine;
    });
  }, [config]);

  const handleHudUpdate = useCallback((snap: HudSnapshot) => {
    setHud(snap);
    if (snap.phase === 'GAME_OVER' && !recordedOutcomeRef.current) {
      recordedOutcomeRef.current = true;
      setCareer((prev) => {
        const won = snap.winner === 'player';
        const next: CareerStats = {
          wins: prev.wins + (won ? 1 : 0),
          losses: prev.losses + (won ? 0 : 1),
          totalEnemiesDestroyed: prev.totalEnemiesDestroyed + snap.stats.enemiesDestroyed,
          totalMechsDeployed: prev.totalMechsDeployed + snap.stats.mechsBuilt,
          fastestWinSeconds:
            won && (prev.fastestWinSeconds === null || snap.elapsedSeconds < prev.fastestWinSeconds)
              ? snap.elapsedSeconds
              : prev.fastestWinSeconds,
        };
        try {
          localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    if (!engine) return;
    if (engine.phase === 'PLAYING') {
      engine.phase = 'PAUSED';
      setHud(engine.getHudSnapshot());
    } else if (engine.phase === 'PAUSED') {
      engine.phase = 'PLAYING';
      setHud(engine.getHudSnapshot());
    }
  }, [engine]);

  if (!engine || !hud) {
    return (
      <TitleMenu
        config={config}
        onChangeConfig={setConfig}
        perf={perf}
        onChangePerf={setPerf}
        career={career}
        onStart={startMatch}
      />
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#07090c]">
      {/* Left: Pixel Battlefield Viewport */}
      <div className="flex-1 h-full relative flex flex-col min-w-0">
        <GameCanvas
          engine={engine}
          perf={perf}
          minimapRef={minimapRef}
          onHudUpdate={handleHudUpdate}
          onFpsUpdate={handleFpsUpdate}
          onTogglePause={handleTogglePause}
        />

        {/* Live Sandbox / Debug Toolbar */}
        <DebugToolbar
          debug={hud.debug}
          playerFaction={hud.playerFaction}
          onToggleFlag={(key, val) => {
            engine.setDebugFlag(key, val);
            setHud(engine.getHudSnapshot());
          }}
          onAddCredits={(amt) => {
            engine.debugAddCredits(amt);
            setHud(engine.getHudSnapshot());
          }}
          onRefillOre={() => {
            engine.debugRefillOre();
            setHud(engine.getHudSnapshot());
          }}
          onSpawnUnit={(defId) => {
            engine.debugSpawnUnit(defId);
            setHud(engine.getHudSnapshot());
          }}
          onSpawnEnemyWave={() => {
            engine.debugSpawnEnemyTestWave();
            setHud(engine.getHudSnapshot());
          }}
          onDisableDebug={() => {
            engine.toggleDebugEnabled();
            setHud(engine.getHudSnapshot());
          }}
        />

        {/* Quick Sandbox enable button when playing standard skirmish */}
        {!hud.debug.enabled && (
          <button
            type="button"
            onClick={() => {
              engine.toggleDebugEnabled();
              setHud(engine.getHudSnapshot());
            }}
            className="rts-btn absolute top-2.5 left-2.5 z-20 px-2.5 py-1 text-[10px] font-mono-tab text-slate-300 hover:text-amber-300 cursor-pointer"
            title="Enable Sandbox / Debug Cheats"
          >
            Sandbox
          </button>
        )}

        {/* Live FPS & Frame-Time Readout */}
        {perf.showFps && fpsStats.fps > 0 && (
          <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none bg-[#0d1117]/85 border border-slate-700/80 px-2 py-0.5 text-[10px] font-mono-tab text-slate-300">
            <span className={fpsStats.fps >= 90 ? 'text-emerald-400' : fpsStats.fps >= 55 ? 'text-amber-300' : 'text-red-400'}>
              {fpsStats.fps} FPS
            </span>
            <span className="text-slate-500"> · {fpsStats.frameMs} ms</span>
          </div>
        )}

        {/* Subtle Transient Tactical Prompt */}
        {hud.bannerMessage && (
          <div className="absolute bottom-3 right-3 pointer-events-none bg-[#0d1117]/90 border border-amber-500/60 px-3.5 py-1.5 text-xs text-amber-200 font-medium shadow-lg">
            {hud.bannerMessage}
          </div>
        )}

        {/* Active Command Mode Indicator */}
        {(hud.placementDefId || hud.commandMode !== 'normal') && (
          <div className="absolute bottom-3 left-3 pointer-events-none bg-[#0d1117]/90 border border-slate-700 px-3 py-1 text-xs text-slate-200">
            {hud.placementDefId
              ? 'Left-click near your base to place structure · Right-click to cancel'
              : hud.commandMode === 'attack_move'
              ? 'Attack-Move mode: Left-click destination · Right-click to cancel'
              : hud.commandMode === 'waypoint'
              ? 'Path mode: Left-click points along curve · Right-click to finish'
              : hud.commandMode === 'repair'
              ? 'Repair mode: Left-click damaged friendly building · Right-click to cancel'
              : 'Sell mode: Left-click friendly building for 50% refund · Right-click to cancel'}
          </div>
        )}
      </div>

      {/* Right: Classic RA2 Command Sidebar */}
      <CommandSidebar
        hud={hud}
        minimapRef={minimapRef}
        soundEnabled={perf.soundEnabled}
        onToggleSound={() => setPerf((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
        onPause={handleTogglePause}
        onQueueBuild={(defId) => {
          engine.queueProduction(defId);
          setHud(engine.getHudSnapshot());
        }}
        onCancelBuild={(defId, cat: BuildCategory) => {
          engine.cancelProduction(defId, cat);
          setHud(engine.getHudSnapshot());
        }}
        onSetCommandMode={(mode) => {
          engine.commandMode = mode;
          engine.placementDefId = null;
          setHud(engine.getHudSnapshot());
        }}
        onCenterBase={() => {
          const cy =
            engine.buildings.find((b) => b.owner === 'player' && b.defId === 'conyard') ||
            engine.buildings.find((b) => b.owner === 'player');
          if (cy) engine.centerCameraOn(cy.tx + cy.w / 2, cy.ty + cy.h / 2);
        }}
        onMinimapNav={(tx, ty) => {
          engine.centerCameraOn(tx, ty);
        }}
      />

      {hud.phase === 'PAUSED' && (
        <PauseModal
          perf={perf}
          onChangePerf={setPerf}
          debugEnabled={hud.debug.enabled}
          onToggleDebug={() => {
            engine.toggleDebugEnabled();
            setHud(engine.getHudSnapshot());
          }}
          onResume={handleTogglePause}
          onRestart={startMatch}
          onMainMenu={() => {
            engine.dispose();
            setEngine(null);
            setHud(null);
          }}
        />
      )}

      {hud.phase === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          onPlayAgain={startMatch}
          onMainMenu={() => {
            engine.dispose();
            setEngine(null);
            setHud(null);
          }}
        />
      )}
    </div>
  );
}

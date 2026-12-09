import { HudSnapshot, PerformanceSettings } from '../game/types';

interface PauseModalProps {
  perf: PerformanceSettings;
  onChangePerf: (next: PerformanceSettings) => void;
  debugEnabled: boolean;
  onToggleDebug: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  perf,
  onChangePerf,
  debugEnabled,
  onToggleDebug,
  onResume,
  onRestart,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rts-bevel p-6 flex flex-col gap-5">
        <div className="border-b border-slate-800 pb-3">
          <h2 className="font-pixel text-lg text-slate-100">Skirmish Paused</h2>
          <p className="text-xs text-slate-400 mt-1">Adjust performance presets, sandbox tools, or exit to menu.</p>
        </div>

        <div className="flex flex-col gap-3 rts-bevel-inset p-3.5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-300">Resolution Scale (Potato Mode)</span>
              <button
                type="button"
                onClick={() => onChangePerf({ ...perf, pixelScale: 3, fpsCap: 60, fastFx: true })}
                className={`text-[10px] font-mono-tab px-2 py-0.5 border cursor-pointer ${
                  perf.pixelScale === 3 && perf.fastFx && perf.fpsCap === 60
                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                    : 'bg-[#12171f] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                2GB Eco Preset
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { s: 1, label: '1x Crisp' },
                { s: 2, label: '2x Retro' },
                { s: 3, label: '3x Potato' },
              ] as const).map((opt) => (
                <button
                  key={opt.s}
                  type="button"
                  onClick={() => onChangePerf({ ...perf, pixelScale: opt.s })}
                  className={`py-1.5 text-xs border cursor-pointer ${
                    perf.pixelScale === opt.s
                      ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                      : 'bg-[#12171f] border-slate-800 text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 mb-1.5">Frame Target</div>
            <div className="grid grid-cols-4 gap-1.5">
              {([
                { fps: 30, label: '30 FPS' },
                { fps: 60, label: '60 FPS' },
                { fps: 100, label: '100 FPS' },
                { fps: 0, label: 'Max Hz' },
              ] as const).map((opt) => (
                <button
                  key={opt.fps}
                  type="button"
                  onClick={() => onChangePerf({ ...perf, fpsCap: opt.fps })}
                  className={`py-1.5 text-xs font-mono-tab border cursor-pointer ${
                    perf.fpsCap === opt.fps
                      ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                      : 'bg-[#12171f] border-slate-800 text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onChangePerf({ ...perf, fastFx: !perf.fastFx })}
              className={`py-1.5 text-xs border cursor-pointer ${
                perf.fastFx
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                  : 'bg-[#12171f] border-slate-800 text-slate-400'
              }`}
            >
              Fast FX: {perf.fastFx ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => onChangePerf({ ...perf, showFps: !perf.showFps })}
              className={`py-1.5 text-xs border cursor-pointer ${
                perf.showFps
                  ? 'bg-sky-950/60 border-sky-500 text-sky-300 font-semibold'
                  : 'bg-[#12171f] border-slate-800 text-slate-400'
              }`}
            >
              FPS Meter: {perf.showFps ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => onChangePerf({ ...perf, edgeScroll: !perf.edgeScroll })}
              className={`py-1.5 text-xs border cursor-pointer ${
                perf.edgeScroll
                  ? 'bg-sky-950/60 border-sky-500 text-sky-300 font-semibold'
                  : 'bg-[#12171f] border-slate-800 text-slate-400'
              }`}
            >
              Edge Pan: {perf.edgeScroll ? 'On' : 'Off'}
            </button>
          </div>

          <div className="border-t border-slate-800 pt-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">Sandbox / Debug Mode</span>
            <button
              type="button"
              onClick={onToggleDebug}
              className={`px-3 py-1 text-xs border cursor-pointer ${
                debugEnabled
                  ? 'bg-sky-950/60 border-sky-400 text-sky-200 font-semibold'
                  : 'bg-[#12171f] border-slate-800 text-slate-400'
              }`}
            >
              {debugEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-xs cursor-pointer"
          >
            Resume
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="rts-btn py-2 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Restart Match
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="rts-btn py-2 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({ hud, onPlayAgain, onMainMenu }: GameOverModalProps) {
  const won = hud.winner === 'player';
  const m = Math.floor(hud.elapsedSeconds / 60);
  const s = hud.elapsedSeconds % 60;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md rts-bevel p-6 flex flex-col gap-5">
        <div className="border-b border-slate-800 pb-3 text-center">
          <p className="text-xs font-mono-tab text-slate-400 uppercase tracking-wider">
            Skirmish Complete
          </p>
          <h2
            className={`font-pixel text-2xl mt-1 ${won ? 'text-emerald-400' : 'text-red-400'}`}
          >
            {won ? 'VICTORY' : 'DEFEAT'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            {won
              ? 'All enemy command structures have been neutralized.'
              : 'Your command structures were overwhelmed.'}
          </p>
        </div>

        <div className="rts-bevel-inset p-4 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-mono-tab">
          <div className="text-slate-400">Battle Time</div>
          <div className="text-right text-slate-100">
            {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
          </div>
          <div className="text-slate-400">Units Constructed</div>
          <div className="text-right text-slate-100">{hud.stats.unitsBuilt}</div>
          <div className="text-slate-400">Mechs Deployed</div>
          <div className="text-right text-amber-400">{hud.stats.mechsBuilt}</div>
          <div className="text-slate-400">Enemies Destroyed</div>
          <div className="text-right text-emerald-400">{hud.stats.enemiesDestroyed}</div>
          <div className="text-slate-400">Ore Harvested</div>
          <div className="text-right text-amber-400">${hud.stats.oreHarvested}</div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-xs cursor-pointer"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="rts-btn py-2.5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

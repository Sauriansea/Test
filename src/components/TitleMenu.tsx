import { FACTION_PHILOSOPHIES, MAP_METADATA, UNIT_DEFS } from '../game/catalog';
import {
  CareerStats,
  DifficultyId,
  FactionId,
  MapId,
  PerformanceSettings,
  SkirmishConfig,
} from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface TitleMenuProps {
  config: SkirmishConfig;
  onChangeConfig: (next: SkirmishConfig) => void;
  perf: PerformanceSettings;
  onChangePerf: (next: PerformanceSettings) => void;
  career: CareerStats;
  onStart: () => void;
}

const FACTION_ORDER: FactionId[] = ['allied', 'syndicate', 'emerald', 'solar'];

export function TitleMenu({
  config,
  onChangeConfig,
  perf,
  onChangePerf,
  career,
  onStart,
}: TitleMenuProps) {
  const activeFaction = FACTION_PHILOSOPHIES[config.playerFaction];

  return (
    <div className="h-screen w-screen overflow-y-auto rts-scroll bg-[#0d1117] text-slate-100">
      <div className="min-h-full w-full flex items-center justify-center p-3 md:p-6">
        <div className="w-full max-w-6xl rts-bevel p-4 md:p-7 flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-mono-tab text-amber-400 tracking-wide mb-1">
              PIXEL REAL-TIME STRATEGY · COMBINED ARMS EDITION
            </p>
            <h1 className="font-pixel text-2xl md:text-3xl text-slate-50 tracking-tight">
              RED PIXEL: COMBINED ARMS
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Four distinct war doctrines, animated combat mechs, and low-spec pixel rendering for smooth performance.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-tab text-slate-400 shrink-0">
            <span>Wins: <strong className="text-emerald-400">{career.wins}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Losses: <strong className="text-red-400">{career.losses}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Mechs Built: <strong className="text-amber-400">{career.totalMechsDeployed}</strong></span>
          </div>
        </div>

        {/* Main 2-column setup */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: 4 Factions & Mech Showcase (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div>
              <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Select Your Faction & War Philosophy
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {FACTION_ORDER.map((fid) => {
                  const selected = config.playerFaction === fid;
                  const info = FACTION_PHILOSOPHIES[fid];
                  return (
                    <button
                      key={fid}
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          playerFaction: fid,
                          aiFaction:
                            config.aiFaction === fid
                              ? FACTION_ORDER[(FACTION_ORDER.indexOf(fid) + 1) % FACTION_ORDER.length]
                              : config.aiFaction,
                        })
                      }
                      className={`p-3 text-left border transition-colors cursor-pointer ${
                        selected
                          ? `${info.bgClass} ${info.borderClass} text-slate-100`
                          : 'bg-[#11161d] border-slate-800 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className={`font-pixel text-xs ${info.accentText}`}>{info.title}</div>
                      <div className="text-[11px] text-slate-200 font-medium mt-1">{info.doctrine}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Faction Mech Showcase */}
            <div className="rts-bevel-inset p-4 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 mb-3">
                  <span className={`font-pixel text-xs ${activeFaction.accentText}`}>
                    {activeFaction.title} Mech Roster
                  </span>
                  <span className="text-xs text-slate-400">{activeFaction.doctrine}</span>
                </div>
                <p className="text-xs text-slate-300 mb-3">{activeFaction.summary}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activeFaction.mechs.map((mid) => {
                    const def = UNIT_DEFS[mid];
                    const trait = def.healAuraRadius
                      ? 'Heal Aura · Heavy Shield'
                      : def.id === 'em_stalker'
                      ? 'High-Speed Twin Rail'
                      : def.id === 'allied_vindicator'
                      ? 'Omni Burst · Light Shield'
                      : def.shieldRegen
                      ? 'Regen Shield · Rail'
                      : def.weapon.kind === 'acid'
                      ? 'Corrosive Splash'
                      : def.weapon.kind === 'prism'
                      ? 'Prism Laser'
                      : def.weapon.kind === 'mortar'
                      ? 'Siege Mortar'
                      : `Speed ${def.speed}`;
                    return (
                      <div
                        key={mid}
                        className="bg-[#161b22] border border-slate-800 p-2 flex flex-col items-center text-center gap-1"
                      >
                        <SpriteIcon
                          kind="unit"
                          defId={mid}
                          faction={config.playerFaction}
                          size={42}
                          animateMech
                        />
                        <div className="text-xs font-semibold text-slate-100 leading-tight mt-0.5 truncate w-full">
                          {def.shortName}
                        </div>
                        <div className="text-[10px] font-mono-tab text-amber-400">
                          ${def.cost} · {def.maxHp} HP
                        </div>
                        <div className="text-[10px] text-slate-400 leading-tight">{trait}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compact Field Controls */}
              <div className="border-t border-slate-800/80 pt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-400">
                <div><strong className="text-slate-200">L-Click / Dbl-Click:</strong> Select / Type</div>
                <div><strong className="text-slate-200">R-Drag / Q:</strong> Curve Path</div>
                <div><strong className="text-slate-200">WASD / Arrows:</strong> Pan Map</div>
                <div><strong className="text-slate-200">A / S / 1-9:</strong> Attack / Stop / Grp</div>
              </div>
            </div>
          </div>

          {/* Right: Skirmish, Opponent, Sandbox & Potato PC Options (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="rts-bevel-inset p-4 flex flex-col gap-3.5">
              {/* Opponent Faction */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  AI Opponent Faction
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {FACTION_ORDER.map((fid) => {
                    const info = FACTION_PHILOSOPHIES[fid];
                    const selected = config.aiFaction === fid;
                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, aiFaction: fid })}
                        className={`py-1.5 px-1 text-[11px] border truncate cursor-pointer ${
                          selected
                            ? `${info.bgClass} ${info.borderClass} text-slate-100 font-semibold`
                            : 'bg-[#12171f] border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        {info.title.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Map */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Battlefield Map
                </label>
                <div className="flex flex-col gap-1.5">
                  {MAP_METADATA.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, mapId: m.id as MapId })}
                      className={`px-3 py-1.5 text-left border transition-colors cursor-pointer ${
                        config.mapId === m.id
                          ? 'bg-slate-800 border-amber-500/80 text-slate-100'
                          : 'bg-[#12171f] border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-100">{m.name}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{m.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    AI Difficulty
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['casual', 'standard', 'brutal'] as DifficultyId[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, difficulty: d })}
                        className={`py-1.5 text-xs capitalize border whitespace-nowrap cursor-pointer ${
                          config.difficulty === d
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-semibold'
                            : 'bg-[#12171f] border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Starting Funds
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {[2000, 3500, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={config.sandboxMode}
                        onClick={() => onChangeConfig({ ...config, startingCredits: amt })}
                        className={`py-1.5 text-xs font-mono-tab border whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                          config.startingCredits === amt
                            ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-semibold'
                            : 'bg-[#12171f] border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Game Mode: Standard vs Sandbox/Debug */}
              <div className="border-t border-slate-800 pt-3">
                <div className="text-xs font-semibold text-slate-300 mb-1.5">Game Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ ...config, sandboxMode: false })}
                    className={`py-2 px-3 text-left border cursor-pointer ${
                      !config.sandboxMode
                        ? 'bg-slate-800 border-amber-500 text-slate-100'
                        : 'bg-[#12171f] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-semibold">Standard Skirmish</div>
                    <div className="text-[10px] text-slate-400">Classic economy & fog</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ ...config, sandboxMode: true })}
                    className={`py-2 px-3 text-left border cursor-pointer ${
                      config.sandboxMode
                        ? 'bg-sky-950/60 border-sky-400 text-sky-100'
                        : 'bg-[#12171f] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="text-xs font-semibold text-sky-300">Sandbox / Debug</div>
                    <div className="text-[10px] text-slate-400">Infinite $, no fog, instant build</div>
                  </button>
                </div>
              </div>

              {/* Potato PC Performance & 100 FPS Controls */}
              <div className="border-t border-slate-800 pt-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">Potato PC & 2GB RAM Mode</span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onChangePerf({ ...perf, pixelScale: 3, fpsCap: 60, fastFx: true })}
                      className={`text-[10px] font-mono-tab px-1.5 py-0.5 border cursor-pointer ${
                        perf.pixelScale === 3 && perf.fastFx && perf.fpsCap === 60
                          ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                          : 'bg-[#12171f] border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                      title="Optimized preset for 2GB RAM browsers (3x pixel scale, 60 FPS, minimal FX)"
                    >
                      2GB Eco
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangePerf({ ...perf, showFps: !perf.showFps })}
                      className="text-[11px] font-mono-tab text-slate-300 hover:text-white underline cursor-pointer"
                    >
                      FPS: {perf.showFps ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangePerf({ ...perf, soundEnabled: !perf.soundEnabled })}
                      className="text-[11px] font-mono-tab text-slate-300 hover:text-white underline cursor-pointer"
                    >
                      Audio: {perf.soundEnabled ? 'On' : 'Muted'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {([
                    { s: 1, label: '1x Crisp' },
                    { s: 2, label: '2x Retro' },
                    { s: 3, label: '3x Potato' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.s}
                      type="button"
                      onClick={() => onChangePerf({ ...perf, pixelScale: opt.s })}
                      className={`py-1.5 text-[11px] border whitespace-nowrap cursor-pointer ${
                        perf.pixelScale === opt.s
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                          : 'bg-[#12171f] border-slate-800 text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-1">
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
                      className={`py-1.5 text-[11px] font-mono-tab border whitespace-nowrap cursor-pointer ${
                        perf.fpsCap === opt.fps
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 font-semibold'
                          : 'bg-[#12171f] border-slate-800 text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onChangePerf({ ...perf, fastFx: !perf.fastFx })}
                    className={`py-1.5 text-[11px] border whitespace-nowrap cursor-pointer ${
                      perf.fastFx
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                        : 'bg-[#12171f] border-slate-800 text-slate-400'
                    }`}
                    title="Minimal smoke/shadows for max FPS on ultra-low GPUs"
                  >
                    Fast FX
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="w-full py-3.5 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-sm tracking-wide transition-colors cursor-pointer"
            >
              {config.sandboxMode ? 'Launch Sandbox Skirmish' : 'Start Skirmish'}
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

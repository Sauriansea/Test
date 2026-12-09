import { useState } from 'react';
import { getFactionUnits } from '../game/catalog';
import { DebugOptions, FactionId } from '../game/types';

interface DebugToolbarProps {
  debug: DebugOptions;
  playerFaction: FactionId;
  onToggleFlag: (key: keyof Omit<DebugOptions, 'enabled'>, value: boolean) => void;
  onAddCredits: (amount: number) => void;
  onRefillOre: () => void;
  onSpawnUnit: (defId: string) => void;
  onSpawnEnemyWave: () => void;
  onDisableDebug: () => void;
}

export function DebugToolbar({
  debug,
  playerFaction,
  onToggleFlag,
  onAddCredits,
  onRefillOre,
  onSpawnUnit,
  onSpawnEnemyWave,
  onDisableDebug,
}: DebugToolbarProps) {
  const [spawnOpen, setSpawnOpen] = useState(false);
  const units = getFactionUnits(playerFaction);

  if (!debug.enabled) return null;

  return (
    <div className="absolute top-2.5 left-2.5 z-30 flex flex-col gap-1.5 max-w-[calc(100%-1.5rem)]">
      <div className="rts-bevel px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 text-[11px] shadow-lg">
        <span className="font-pixel text-[10px] text-amber-400 mr-1">SANDBOX</span>

        <button
          type="button"
          onClick={() => onToggleFlag('unlimitedCredits', !debug.unlimitedCredits)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            debug.unlimitedCredits
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-[#0d1117] border-slate-700 text-slate-400 hover:border-slate-500'
          }`}
        >
          Infinite $
        </button>

        <button
          type="button"
          onClick={() => onToggleFlag('noFogOfWar', !debug.noFogOfWar)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            debug.noFogOfWar
              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
              : 'bg-[#0d1117] border-slate-700 text-slate-400 hover:border-slate-500'
          }`}
        >
          No Fog
        </button>

        <button
          type="button"
          onClick={() => onToggleFlag('instantBuild', !debug.instantBuild)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            debug.instantBuild
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
              : 'bg-[#0d1117] border-slate-700 text-slate-400 hover:border-slate-500'
          }`}
        >
          Instant Build
        </button>

        <button
          type="button"
          onClick={() => onToggleFlag('unlimitedPower', !debug.unlimitedPower)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            debug.unlimitedPower
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
              : 'bg-[#0d1117] border-slate-700 text-slate-400 hover:border-slate-500'
          }`}
        >
          Infinite Power
        </button>

        <button
          type="button"
          onClick={() => onToggleFlag('godMode', !debug.godMode)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            debug.godMode
              ? 'bg-red-500/20 border-red-400 text-red-200'
              : 'bg-[#0d1117] border-slate-700 text-slate-400 hover:border-slate-500'
          }`}
        >
          God Mode
        </button>

        <button
          type="button"
          onClick={() => onAddCredits(10000)}
          className="px-2 py-0.5 border bg-[#0d1117] border-slate-700 text-amber-300 hover:border-amber-400 cursor-pointer whitespace-nowrap"
        >
          +$10k
        </button>

        <button
          type="button"
          onClick={onRefillOre}
          className="px-2 py-0.5 border bg-[#0d1117] border-slate-700 text-amber-200 hover:border-amber-400 cursor-pointer whitespace-nowrap"
        >
          Refill Ore
        </button>

        <button
          type="button"
          onClick={() => setSpawnOpen((v) => !v)}
          className={`px-2 py-0.5 border cursor-pointer whitespace-nowrap ${
            spawnOpen
              ? 'bg-sky-500/25 border-sky-400 text-white'
              : 'bg-[#0d1117] border-slate-700 text-sky-300 hover:border-sky-400'
          }`}
        >
          Spawn Unit
        </button>

        <button
          type="button"
          onClick={onSpawnEnemyWave}
          className="px-2 py-0.5 border bg-[#0d1117] border-slate-700 text-red-300 hover:border-red-400 cursor-pointer whitespace-nowrap"
        >
          Enemy Wave
        </button>

        <button
          type="button"
          onClick={onDisableDebug}
          className="px-1.5 py-0.5 text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
          title="Hide Sandbox Bar"
        >
          Close
        </button>
      </div>

      {spawnOpen && (
        <div className="rts-bevel p-2 flex flex-wrap gap-1.5 shadow-lg">
          {units.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onSpawnUnit(u.id)}
              className="rts-btn px-2 py-1 text-[11px] text-slate-100 cursor-pointer whitespace-nowrap"
            >
              + {u.shortName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

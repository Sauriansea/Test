import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Crosshair, DollarSign, Pause, Route, Volume2, VolumeX, Wrench } from 'lucide-react';
import { getFactionBuildings, getFactionUnits, MAP_HEIGHT, MAP_WIDTH } from '../game/catalog';
import { BuildCategory, HudSnapshot } from '../game/types';
import { SpriteIcon } from './SpriteIcon';

interface CommandSidebarProps {
  hud: HudSnapshot;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onQueueBuild: (defId: string) => void;
  onCancelBuild: (defId: string, cat: BuildCategory) => void;
  onSetCommandMode: (mode: 'normal' | 'attack_move' | 'waypoint' | 'repair' | 'sell') => void;
  onCenterBase: () => void;
  onMinimapNav: (tileX: number, tileY: number) => void;
}

const TABS: Array<{ id: BuildCategory; label: string }> = [
  { id: 'structures', label: 'Base' },
  { id: 'defenses', label: 'Defense' },
  { id: 'infantry', label: 'Troops' },
  { id: 'vehicles', label: 'Mechs' },
];

export const CommandSidebar = memo(function CommandSidebar({
  hud,
  minimapRef,
  soundEnabled,
  onToggleSound,
  onPause,
  onQueueBuild,
  onCancelBuild,
  onSetCommandMode,
  onCenterBase,
  onMinimapNav,
}: CommandSidebarProps) {
  const [tab, setTab] = useState<BuildCategory>('structures');
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [scrollState, setScrollState] = useState({ up: false, down: false });
  const owned = new Set(hud.ownedBuildingDefs);

  const buildings = getFactionBuildings(hud.playerFaction).filter((b) => b.category === tab);
  const units = getFactionUnits(hud.playerFaction).filter((u) =>
    tab === 'infantry' ? u.kind === 'infantry' : tab === 'vehicles' ? u.kind !== 'infantry' : false
  );

  const updateScrollIndicators = useCallback(() => {
    const el = gridRef.current;
    if (!el) return;
    const up = el.scrollTop > 4;
    const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4;
    setScrollState((prev) => (prev.up === up && prev.down === down ? prev : { up, down }));
  }, []);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    el.scrollTop = 0;
    updateScrollIndicators();
  }, [tab, hud.playerFaction, updateScrollIndicators]);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    updateScrollIndicators();
    const ro = new ResizeObserver(updateScrollIndicators);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollIndicators]);

  const scrollGridBy = (delta: number) => {
    gridRef.current?.scrollBy({ top: delta, behavior: 'smooth' });
  };

  const powerNet = hud.powerProduced - hud.powerConsumed;
  const powerRatio = hud.powerProduced > 0 ? Math.min(1, hud.powerConsumed / hud.powerProduced) : 1;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleMinimapPointer = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onMinimapNav(nx * MAP_WIDTH, ny * MAP_HEIGHT);
  };

  return (
    <aside className="w-[272px] shrink-0 h-full overflow-y-auto rts-scroll rts-bevel flex flex-col text-slate-100 select-none">
      {/* Top Credits & Controls */}
      <div className="p-2 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#11161d] shrink-0">
        <div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Credits</div>
          <div className="font-pixel text-base text-amber-400 font-mono-tab leading-tight">
            ${hud.credits}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400 font-mono-tab">{formatTime(hud.elapsedSeconds)}</div>
          <div className="flex items-center gap-1 mt-0.5">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Mute Sound' : 'Enable Sound'}
              className="rts-btn p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause / Settings (Space)"
              className="rts-btn p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Radar Minimap + Power Bar */}
      <div className="p-2 border-b border-slate-800 flex gap-2 items-stretch bg-[#0d1117] shrink-0">
        {/* Vertical Power Gauge */}
        <div className="w-7 flex flex-col items-center justify-between py-0.5">
          <span className="text-[9px] font-mono-tab text-slate-400">PWR</span>
          <div className="w-3 flex-1 my-1 bg-slate-900 border border-slate-700 relative overflow-hidden flex flex-col justify-end">
            <div
              className={`w-full transition-all ${
                hud.lowPower ? 'bg-red-500' : powerNet < 25 ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              style={{ height: `${Math.round(Math.min(100, powerRatio * 100))}%` }}
            />
          </div>
          <span
            className={`text-[9px] font-mono-tab font-bold ${
              hud.lowPower ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {powerNet >= 0 ? `+${powerNet}` : powerNet}
          </span>
        </div>

        {/* Minimap Canvas */}
        <div className="flex-1 flex flex-col gap-1">
          <div className="rts-bevel-inset p-0.5 relative">
            <canvas
              ref={minimapRef}
              width={MAP_WIDTH * 2}
              height={MAP_HEIGHT * 2}
              onClick={handleMinimapPointer}
              onMouseMove={(e) => {
                if (e.buttons === 1) handleMinimapPointer(e);
              }}
              className="w-full aspect-[4/3] max-h-[140px] block pixelated cursor-crosshair"
            />
            {hud.lowPower && (
              <div className="absolute inset-0 bg-red-950/60 flex items-center justify-center pointer-events-none">
                <span className="font-pixel text-[10px] text-red-300">LOW POWER</span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono-tab text-slate-400">
            <span>{hud.powerConsumed}/{hud.powerProduced} MW</span>
            <button
              type="button"
              onClick={onCenterBase}
              className="text-sky-400 hover:text-sky-300 underline cursor-pointer"
            >
              Base (H)
            </button>
          </div>
        </div>
      </div>

      {/* Tactical Command Strip */}
      <div className="px-2 py-1.5 border-b border-slate-800 grid grid-cols-4 gap-1 bg-[#11161d] shrink-0">
        <button
          type="button"
          onClick={() =>
            onSetCommandMode(hud.commandMode === 'attack_move' ? 'normal' : 'attack_move')
          }
          className={`rts-btn py-1.5 px-1 flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            hud.commandMode === 'attack_move' ? 'bg-red-900/70 text-red-200 border-red-500' : 'text-slate-300'
          }`}
          title="Attack-Move (A)"
        >
          <Crosshair className="w-3 h-3 shrink-0" />
          <span>Attack</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onSetCommandMode(hud.commandMode === 'waypoint' ? 'normal' : 'waypoint')
          }
          className={`rts-btn py-1.5 px-1 flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            hud.commandMode === 'waypoint' ? 'bg-amber-900/70 text-amber-200 border-amber-500' : 'text-slate-300'
          }`}
          title="Curved Waypoint Mode (Q): Left-click points, Right-click finish"
        >
          <Route className="w-3 h-3 shrink-0" />
          <span>Path</span>
        </button>
        <button
          type="button"
          onClick={() => onSetCommandMode(hud.commandMode === 'repair' ? 'normal' : 'repair')}
          className={`rts-btn py-1.5 px-1 flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            hud.commandMode === 'repair' ? 'bg-sky-900/70 text-sky-200 border-sky-500' : 'text-slate-300'
          }`}
          title="Repair Building"
        >
          <Wrench className="w-3 h-3 shrink-0" />
          <span>Repair</span>
        </button>
        <button
          type="button"
          onClick={() => onSetCommandMode(hud.commandMode === 'sell' ? 'normal' : 'sell')}
          className={`rts-btn py-1.5 px-1 flex items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer ${
            hud.commandMode === 'sell' ? 'bg-amber-900/70 text-amber-200 border-amber-500' : 'text-slate-300'
          }`}
          title="Sell Building (50% refund)"
        >
          <DollarSign className="w-3 h-3 shrink-0" />
          <span>Sell</span>
        </button>
      </div>

      {/* Production Category Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-[#0d1117] shrink-0">
        {TABS.map((t) => {
          const activeItem = hud.activeQueue[t.id];
          const isReady = activeItem?.readyToPlace;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2 text-[11px] font-semibold border-b-2 transition-colors relative cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'border-amber-400 text-amber-300 bg-[#161b22]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
              {isReady && (
                <span className="block text-[9px] text-emerald-400 font-pixel leading-none mt-0.5">
                  READY
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Production Grid (Mouse Wheel, Scrollbar & Click Arrows) */}
      <div className="flex-1 min-h-[180px] flex flex-col bg-[#0f141b] relative overflow-hidden">
        {scrollState.up && (
          <button
            type="button"
            onClick={() => scrollGridBy(-110)}
            className="w-full py-0.5 bg-[#151c25] hover:bg-[#1e2835] border-b border-slate-800 flex items-center justify-center gap-1 text-[10px] text-amber-300 cursor-pointer shrink-0"
            title="Scroll Up"
          >
            <ChevronUp className="w-3 h-3" />
            <span>Scroll Up</span>
          </button>
        )}

        <div
          ref={gridRef}
          onScroll={updateScrollIndicators}
          className="flex-1 min-h-0 overflow-y-auto rts-scroll p-2 grid grid-cols-2 gap-1.5 content-start"
        >
          {(tab === 'structures' || tab === 'defenses') &&
            buildings.map((b) => {
              const unlocked = b.requires.every((r) => owned.has(r));
              const cur = hud.activeQueue[b.category];
              const isThisActive = cur?.defId === b.id;
              const pct = isThisActive && cur ? Math.min(100, Math.round((cur.progress / cur.totalTime) * 100)) : 0;
              const ready = isThisActive && cur?.readyToPlace;
              const placing = hud.placementDefId === b.id;

              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!unlocked || (Boolean(cur) && !isThisActive)}
                  onClick={() => onQueueBuild(b.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onCancelBuild(b.id, b.category);
                  }}
                  title={`${b.name} ($${b.cost}) - ${b.description}${
                    !unlocked ? ` (Requires: ${b.requires.join(', ')})` : ' · Right-click to cancel'
                  }`}
                  className={`rts-btn p-2 flex flex-col items-center text-center relative overflow-hidden cursor-pointer ${
                    placing ? 'ring-2 ring-emerald-400' : ''
                  }`}
                >
                  {isThisActive && !ready && (
                    <div
                      className="absolute bottom-0 left-0 top-0 bg-amber-500/20 pointer-events-none"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="bg-[#0b0f14] border border-slate-800/90 p-1 flex items-center justify-center">
                    <SpriteIcon kind="building" defId={b.id} faction={hud.playerFaction} size={36} />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-100 leading-tight mt-1 truncate w-full">
                    {b.shortName}
                  </span>
                  <span className="text-[10px] font-mono-tab text-amber-400">
                    {ready ? (placing ? 'PLACE' : 'READY') : `$${b.cost}`}
                  </span>
                  {b.powerDelta !== 0 && (
                    <span
                      className={`text-[9px] font-mono-tab ${
                        b.powerDelta > 0 ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {b.powerDelta > 0 ? `+${b.powerDelta} PWR` : `${b.powerDelta} PWR`}
                    </span>
                  )}
                </button>
              );
            })}

          {(tab === 'infantry' || tab === 'vehicles') &&
            units.map((u) => {
              const hasFactory = owned.has(u.requires);
              const hasTech = !u.techRequired || owned.has(u.techRequired);
              const unlocked = hasFactory && hasTech;
              const cat: BuildCategory = u.kind === 'infantry' ? 'infantry' : 'vehicles';
              const cur = hud.activeQueue[cat];
              const isThisActive = cur?.defId === u.id;
              const pct = isThisActive && cur ? Math.min(100, Math.round((cur.progress / cur.totalTime) * 100)) : 0;
              const count = hud.queuedCounts[cat][u.id] || 0;

              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onQueueBuild(u.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    onCancelBuild(u.id, cat);
                  }}
                  title={`${u.name} ($${u.cost}) - ${u.description}${
                    !unlocked
                      ? ` (Requires: ${u.requires}${u.techRequired ? ' + Battle Lab' : ''})`
                      : ' · Right-click to cancel'
                  }`}
                  className="rts-btn p-2 flex flex-col items-center text-center relative overflow-hidden cursor-pointer"
                >
                  {isThisActive && (
                    <div
                      className="absolute bottom-0 left-0 top-0 bg-sky-500/20 pointer-events-none"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  {count > 0 && (
                    <span className="absolute top-1 right-1 text-[10px] font-mono-tab font-bold text-amber-300 bg-slate-900/90 px-1 border border-slate-700">
                      {count}
                    </span>
                  )}
                  <div className="bg-[#0b0f14] border border-slate-800/90 p-1 flex items-center justify-center">
                    <SpriteIcon kind="unit" defId={u.id} faction={hud.playerFaction} size={36} />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-100 leading-tight mt-1 truncate w-full">
                    {u.shortName}
                  </span>
                  <span className="text-[10px] font-mono-tab text-amber-400">${u.cost}</span>
                  <span className="text-[9px] text-slate-400 uppercase">{u.kind}</span>
                </button>
              );
            })}
        </div>

        {scrollState.down && (
          <button
            type="button"
            onClick={() => scrollGridBy(110)}
            className="w-full py-0.5 bg-[#151c25] hover:bg-[#1e2835] border-t border-slate-800 flex items-center justify-center gap-1 text-[10px] text-amber-300 cursor-pointer shrink-0"
            title="Scroll Down"
          >
            <ChevronDown className="w-3 h-3" />
            <span>More Items</span>
          </button>
        )}
      </div>

      {/* Bottom Selection Status Panel */}
      <div className="p-2 border-t border-slate-800 bg-[#11161d] min-h-[76px] flex flex-col justify-center shrink-0">
        {hud.selectedUnits.length > 0 ? (
          hud.selectedUnits.length === 1 ? (
            (() => {
              const su = hud.selectedUnits[0];
              const pct = Math.max(0, Math.min(100, Math.round((su.hp / su.maxHp) * 100)));
              return (
                <div className="flex items-center gap-2.5">
                  <SpriteIcon kind="unit" defId={su.defId} faction={hud.playerFaction} size={36} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-100 truncate">{su.name}</span>
                      {su.rank > 0 && (
                        <span className="text-[10px] font-pixel text-amber-400">
                          {su.rank === 2 ? 'ELITE' : 'VET'}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 mt-1 overflow-hidden">
                      <div
                        className={`h-full ${pct > 50 ? 'bg-emerald-500' : pct > 25 ? 'bg-amber-400' : 'bg-red-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono-tab text-slate-400 mt-1">
                      HP: {su.hp}/{su.maxHp}
                      {su.kind === 'harvester' && ` · Ore: ${su.oreCarried}/${su.harvesterCapacity}`}
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div>
              <div className="text-xs font-semibold text-slate-200 mb-1">
                {hud.selectedUnits.length} Units Selected
              </div>
              <div className="grid grid-cols-6 gap-1">
                {hud.selectedUnits.map((su) => (
                  <div
                    key={su.id}
                    className="bg-slate-900 border border-slate-700 p-0.5 flex flex-col items-center"
                  >
                    <SpriteIcon kind="unit" defId={su.defId} faction={hud.playerFaction} size={20} />
                    <div className="w-full h-1 bg-slate-800 mt-0.5">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${Math.round((su.hp / su.maxHp) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : hud.selectedBuilding ? (
          <div className="flex items-center gap-2.5">
            <SpriteIcon
              kind="building"
              defId={hud.selectedBuilding.defId}
              faction={hud.playerFaction}
              size={36}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {hud.selectedBuilding.name}
              </div>
              <div className="w-full h-1.5 bg-slate-800 mt-1 overflow-hidden">
                <div
                  className="h-full bg-emerald-500"
                  style={{
                    width: `${Math.round((hud.selectedBuilding.hp / hud.selectedBuilding.maxHp) * 100)}%`,
                  }}
                />
              </div>
              <div className="text-[10px] font-mono-tab text-slate-400 mt-1">
                HP: {hud.selectedBuilding.hp}/{hud.selectedBuilding.maxHp}
                {hud.selectedBuilding.repairing && ' · Repairing'}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-slate-500 text-center">
            Select units or buildings to view telemetry
          </div>
        )}
      </div>
    </aside>
  );
});

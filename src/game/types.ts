export type FactionId = 'allied' | 'syndicate' | 'emerald' | 'solar';

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type DifficultyId = 'casual' | 'standard' | 'brutal';

export type MapId = 'twin_valleys' | 'ore_basin' | 'iron_bridge';

export type TileType = 'grass' | 'dirt' | 'concrete' | 'water' | 'rock';

export type BuildCategory = 'structures' | 'defenses' | 'infantry' | 'vehicles';

export type WeaponKind =
  | 'bullet'
  | 'rocket'
  | 'autocannon'
  | 'cannon'
  | 'prism'
  | 'tesla'
  | 'mortar'
  | 'flak'
  | 'railgun'
  | 'acid'
  | 'none';

export type UnitKind = 'infantry' | 'tank' | 'harvester' | 'mech';

export interface PerformanceSettings {
  pixelScale: 1 | 2 | 3; // 1 = Crisp Native, 2 = Retro 100FPS (default), 3 = Potato 100+FPS
  fpsCap: 30 | 60 | 100 | 0; // 0 = Max Hz (Uncapped)
  soundEnabled: boolean;
  edgeScroll: boolean;
  fastFx: boolean;
  showFps: boolean;
}

export interface DebugOptions {
  enabled: boolean;
  unlimitedCredits: boolean;
  noFogOfWar: boolean;
  instantBuild: boolean;
  unlimitedPower: boolean;
  godMode: boolean;
}

export interface SkirmishConfig {
  playerFaction: FactionId;
  aiFaction: FactionId;
  difficulty: DifficultyId;
  mapId: MapId;
  startingCredits: number;
  sandboxMode: boolean;
}

export interface BuildingDef {
  id: string;
  faction: FactionId | 'both';
  category: 'structures' | 'defenses';
  name: string;
  shortName: string;
  cost: number;
  buildTime: number; // seconds at 100% power
  maxHp: number;
  widthTiles: number;
  heightTiles: number;
  powerDelta: number; // + produces power, - consumes power
  sight: number; // tiles
  requires: string[]; // building ids required
  weapon?: {
    kind: WeaponKind;
    damage: number;
    range: number; // tiles
    cooldown: number; // seconds
    splash: number; // tiles
    requiresPower?: boolean;
  };
  providesHarvester?: boolean;
  isConyard?: boolean;
  isRefinery?: boolean;
  description: string;
}

export interface UnitDef {
  id: string;
  faction: FactionId;
  kind: UnitKind;
  name: string;
  shortName: string;
  cost: number;
  buildTime: number;
  maxHp: number;
  speed: number; // tiles per second
  sight: number; // tiles
  requires: string; // building id (barracks or war_factory)
  techRequired?: string; // optional tech_lab
  crushesInfantry?: boolean;
  canBeCrushed?: boolean;
  harvesterCapacity?: number;
  shieldRegen?: number;
  healAuraRadius?: number;
  healAuraRate?: number;
  weapon: {
    kind: WeaponKind;
    damage: number;
    range: number; // tiles
    cooldown: number; // seconds
    splash: number; // tiles
    burst?: number;
    antiArmorBonus?: number; // multiplier vs tank/mech
    antiInfantryBonus?: number; // multiplier vs infantry
  };
  description: string;
}

export interface BuildingEntity {
  id: number;
  defId: string;
  owner: 'player' | 'ai';
  faction: FactionId;
  tx: number; // top-left tile x
  ty: number; // top-left tile y
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  turretAngle: number;
  cooldownTimer: number;
  repairing: boolean;
  rallyX?: number;
  rallyY?: number;
}

export interface UnitEntity {
  id: number;
  defId: string;
  owner: 'player' | 'ai';
  faction: FactionId;
  kind: UnitKind;
  x: number; // world tile coords (float)
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  bodyAngle: number;
  prevBodyAngle: number;
  turretAngle: number;
  prevTurretAngle: number;
  recoil: number;
  hp: number;
  maxHp: number;
  targetX: number | null;
  targetY: number | null;
  attackMove: boolean;
  targetEntityId: number | null;
  cooldownTimer: number;
  burstLeft: number;
  burstTimer: number;
  animPhase: number;
  prevAnimPhase: number;
  strideAmp: number;
  prevStrideAmp: number;
  kills: number;
  rank: 0 | 1 | 2; // 0 = rookie, 1 = veteran, 2 = elite
  // Harvester specific
  oreCarried: number;
  harvestState: 'idle' | 'seeking' | 'mining' | 'returning';
  harvestTimer: number;
  controlGroup?: number;
  waypoints: Array<{ x: number; y: number }>;
}

export interface ProjectileEntity {
  active: boolean;
  id: number;
  owner: 'player' | 'ai';
  kind: WeaponKind;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetEntityId: number | null;
  speed: number;
  progress: number; // 0..1 for arc/beam or distance
  damage: number;
  splash: number;
  antiArmorBonus: number;
  antiInfantryBonus: number;
  sourceUnitId?: number;
  life: number;
}

export interface Particle {
  active: boolean;
  kind: 'explosion' | 'smoke' | 'spark' | 'laser' | 'tesla' | 'rail' | 'acid' | 'muzzle' | 'ore_pop';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  x2: number;
  y2: number;
  vx: number;
  vy: number;
  life: number;
  prevLife: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  prevY: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ProductionItem {
  defId: string;
  category: BuildCategory;
  progress: number; // seconds elapsed
  totalTime: number;
  readyToPlace: boolean;
  cost: number;
  paid: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  elapsedSeconds: number;
  credits: number;
  powerProduced: number;
  powerConsumed: number;
  lowPower: boolean;
  playerFaction: FactionId;
  aiFaction: FactionId;
  ownedBuildingDefs: string[];
  activeQueue: Record<BuildCategory, ProductionItem | null>;
  queuedCounts: Record<BuildCategory, Record<string, number>>;
  placementDefId: string | null;
  commandMode: 'normal' | 'attack_move' | 'waypoint' | 'repair' | 'sell';
  selectedUnits: Array<{
    id: number;
    defId: string;
    name: string;
    hp: number;
    maxHp: number;
    rank: 0 | 1 | 2;
    kind: UnitKind;
    oreCarried?: number;
    harvesterCapacity?: number;
  }>;
  selectedBuilding: {
    id: number;
    defId: string;
    name: string;
    hp: number;
    maxHp: number;
    repairing: boolean;
    powerDelta: number;
  } | null;
  stats: {
    unitsBuilt: number;
    mechsBuilt: number;
    enemiesDestroyed: number;
    buildingsLost: number;
    oreHarvested: number;
  };
  winner: 'player' | 'ai' | null;
  bannerMessage: string | null;
  debug: DebugOptions;
}

export interface CareerStats {
  wins: number;
  losses: number;
  totalEnemiesDestroyed: number;
  totalMechsDeployed: number;
  fastestWinSeconds: number | null;
}

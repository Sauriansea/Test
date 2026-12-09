import { sound } from './audio';
import {
  BUILDING_DEFS,
  generateMap,
  getFactionBuildings,
  getFactionUnits,
  MAP_HEIGHT,
  MAP_WIDTH,
  TILE_PX,
  UNIT_DEFS,
} from './catalog';
import { sprites } from './sprites';
import {
  BuildCategory,
  BuildingEntity,
  DebugOptions,
  DifficultyId,
  FactionId,
  FloatingText,
  GamePhase,
  HudSnapshot,
  Particle,
  ProductionItem,
  ProjectileEntity,
  SkirmishConfig,
  TileType,
  UnitEntity,
  WeaponKind,
} from './types';

const PARTICLE_POOL_SIZE = 160;
const PROJECTILE_POOL_SIZE = 140;
const FLOAT_TEXT_POOL_SIZE = 36;
const MAX_UNITS_PER_SIDE = 42;
const MAX_SANDBOX_UNITS = 60;

export class GameEngine {
  public phase: GamePhase = 'PLAYING';
  public config: SkirmishConfig;
  public tiles: TileType[] = [];
  public ore: Uint16Array = new Uint16Array(0);
  public initialOreMask: Uint8Array = new Uint8Array(0);
  public fog: Uint8Array = new Uint8Array(MAP_WIDTH * MAP_HEIGHT); // 0=unexplored, 1=shroud, 2=visible
  public buildingGrid: Int32Array = new Int32Array(MAP_WIDTH * MAP_HEIGHT); // 0 or building id

  public terrainCanvas: HTMLCanvasElement;
  public oreCanvas: HTMLCanvasElement;
  private oreCtx: CanvasRenderingContext2D;
  private oreLevels: Uint8Array = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
  public minimapCanvas: HTMLCanvasElement;
  public fogCanvas: HTMLCanvasElement;
  public minimapBaseCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;
  private fogImg: ImageData;
  private fogPixels: Uint32Array;
  private minimapBaseCtx: CanvasRenderingContext2D;
  private minimapBaseImg: ImageData;
  private minimapBasePixels: Uint32Array;

  public buildings: BuildingEntity[] = [];
  public units: UnitEntity[] = [];
  public projectiles: ProjectileEntity[] = [];
  public particles: Particle[] = [];
  public floatTexts: FloatingText[] = [];

  private unitById = new Map<number, UnitEntity>();
  private buildingById = new Map<number, BuildingEntity>();
  // Spatial grid buckets (64x48 = 3072 cells) for O(N) separation & target scan
  private spatialCells: UnitEntity[][] = Array.from({ length: MAP_WIDTH * MAP_HEIGHT }, () => []);
  public fastFx = false;

  private nextEntityId = 1;
  public elapsedSeconds = 0;
  private fogTimer = 0;
  private oreRegenTimer = 0;
  private aiTimer = 0;
  private aiWaveTimer = 0;
  private aiIncomeTimer = 0;

  public playerCredits = 2500;
  public aiCredits = 2500;

  public selectedUnitIds = new Set<number>();
  public selectedBuildingId: number | null = null;
  public placementDefId: string | null = null;
  public commandMode: 'normal' | 'attack_move' | 'waypoint' | 'repair' | 'sell' = 'normal';

  public activeQueue: Record<BuildCategory, ProductionItem | null> = {
    structures: null,
    defenses: null,
    infantry: null,
    vehicles: null,
  };
  public pendingQueues: Record<BuildCategory, string[]> = {
    structures: [],
    defenses: [],
    infantry: [],
    vehicles: [],
  };

  // Camera in world pixels (0 .. MAP_WIDTH * TILE_PX)
  public camX = 0;
  public camY = 0;
  public viewWorldW = 480;
  public viewWorldH = 270;

  public winner: 'player' | 'ai' | null = null;
  public bannerMessage: string | null = null;
  private bannerTimer = 0;

  public debug: DebugOptions;

  public stats = {
    unitsBuilt: 0,
    mechsBuilt: 0,
    enemiesDestroyed: 0,
    buildingsLost: 0,
    oreHarvested: 0,
  };

  constructor(config: SkirmishConfig) {
    this.config = config;
    sprites.retainFactions(config.playerFaction, config.aiFaction);
    this.debug = config.sandboxMode
      ? {
          enabled: true,
          unlimitedCredits: true,
          noFogOfWar: true,
          instantBuild: true,
          unlimitedPower: true,
          godMode: false,
        }
      : {
          enabled: false,
          unlimitedCredits: false,
          noFogOfWar: false,
          instantBuild: false,
          unlimitedPower: false,
          godMode: false,
        };

    this.playerCredits = this.debug.unlimitedCredits ? 99999 : config.startingCredits;
    this.aiCredits =
      config.difficulty === 'brutal'
        ? config.startingCredits + 1200
        : config.difficulty === 'casual'
        ? Math.max(1500, config.startingCredits - 400)
        : config.startingCredits;

    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = MAP_WIDTH * TILE_PX;
    this.terrainCanvas.height = MAP_HEIGHT * TILE_PX;

    this.oreCanvas = document.createElement('canvas');
    this.oreCanvas.width = MAP_WIDTH * TILE_PX;
    this.oreCanvas.height = MAP_HEIGHT * TILE_PX;
    this.oreCtx = this.oreCanvas.getContext('2d')!;
    this.oreCtx.imageSmoothingEnabled = false;

    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.width = MAP_WIDTH * 2;
    this.minimapCanvas.height = MAP_HEIGHT * 2;

    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = MAP_WIDTH;
    this.fogCanvas.height = MAP_HEIGHT;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogImg = this.fogCtx.createImageData(MAP_WIDTH, MAP_HEIGHT);
    this.fogPixels = new Uint32Array(this.fogImg.data.buffer);

    this.minimapBaseCanvas = document.createElement('canvas');
    this.minimapBaseCanvas.width = MAP_WIDTH;
    this.minimapBaseCanvas.height = MAP_HEIGHT;
    this.minimapBaseCtx = this.minimapBaseCanvas.getContext('2d')!;
    this.minimapBaseImg = this.minimapBaseCtx.createImageData(MAP_WIDTH, MAP_HEIGHT);
    this.minimapBasePixels = new Uint32Array(this.minimapBaseImg.data.buffer);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        x2: 0,
        y2: 0,
        vx: 0,
        vy: 0,
        life: 0,
        prevLife: 0,
        maxLife: 1,
        color: '#fff',
        size: 2,
      });
    }
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      this.projectiles.push({
        active: false,
        id: 0,
        owner: 'player',
        kind: 'bullet',
        x: 0,
        y: 0,
        prevX: 0,
        prevY: 0,
        startX: 0,
        startY: 0,
        targetX: 0,
        targetY: 0,
        targetEntityId: null,
        speed: 16,
        progress: 0,
        damage: 0,
        splash: 0,
        antiArmorBonus: 1,
        antiInfantryBonus: 1,
        life: 0,
      });
    }
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      this.floatTexts.push({
        active: false,
        x: 0,
        y: 0,
        prevY: 0,
        text: '',
        color: '#fbbf24',
        life: 0,
        maxLife: 1,
      });
    }

    this.initMap();
  }

  /** Releases backing canvas surfaces and clears references immediately for 2GB RAM PCs */
  public dispose() {
    this.terrainCanvas.width = 0;
    this.terrainCanvas.height = 0;
    this.oreCanvas.width = 0;
    this.oreCanvas.height = 0;
    this.fogCanvas.width = 0;
    this.fogCanvas.height = 0;
    this.minimapBaseCanvas.width = 0;
    this.minimapBaseCanvas.height = 0;
    this.minimapCanvas.width = 0;
    this.minimapCanvas.height = 0;
    this.units.length = 0;
    this.buildings.length = 0;
    this.projectiles.length = 0;
    this.particles.length = 0;
    this.floatTexts.length = 0;
    this.unitById.clear();
    this.buildingById.clear();
    this.selectedUnitIds.clear();
    for (let i = 0; i < this.spatialCells.length; i++) {
      this.spatialCells[i].length = 0;
    }
  }

  private initMap() {
    const map = generateMap(this.config.mapId);
    this.tiles = map.tiles;
    this.ore = map.ore;
    this.initialOreMask = new Uint8Array(MAP_WIDTH * MAP_HEIGHT);
    for (let i = 0; i < this.ore.length; i++) {
      if (this.ore[i] > 0) this.initialOreMask[i] = 1;
    }

    // Bake static terrain + subtle pixel shorelines once for ultra-fast potato PC rendering
    const tctx = this.terrainCanvas.getContext('2d')!;
    tctx.imageSmoothingEnabled = false;
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const idx = y * MAP_WIDTH + x;
        const tile = this.tiles[idx];
        const variant = (x * 7 + y * 13) & 3;
        const spr = sprites.getTile(tile, variant);
        const px = x * TILE_PX;
        const py = y * TILE_PX;
        tctx.drawImage(spr, px, py);

        // Crisp 1px shoreline rim where water meets land
        if (tile === 'water') {
          tctx.fillStyle = '#336ea8';
          if (y > 0 && this.tiles[(y - 1) * MAP_WIDTH + x] !== 'water') tctx.fillRect(px, py, TILE_PX, 2);
          if (x > 0 && this.tiles[y * MAP_WIDTH + (x - 1)] !== 'water') tctx.fillRect(px, py, 2, TILE_PX);
          tctx.fillStyle = '#0e1d30';
          if (y < MAP_HEIGHT - 1 && this.tiles[(y + 1) * MAP_WIDTH + x] !== 'water') tctx.fillRect(px, py + TILE_PX - 1, TILE_PX, 1);
          if (x < MAP_WIDTH - 1 && this.tiles[y * MAP_WIDTH + (x + 1)] !== 'water') tctx.fillRect(px + TILE_PX - 1, py, 1, TILE_PX);
        }
      }
    }

    // Bake initial ore layer once (single-blit rendering!)
    this.rebuildOreCanvas(true);

    // Spawn starting ConYards + starter scouts
    this.spawnBuilding('conyard', 'player', this.config.playerFaction, map.playerStart.tx, map.playerStart.ty);
    this.spawnBuilding('conyard', 'ai', this.config.aiFaction, map.aiStart.tx, map.aiStart.ty);

    // Give each side a starter Power Plant + 2 starter infantry so action begins fast
    const pPowerX = Math.min(MAP_WIDTH - 3, map.playerStart.tx + 4);
    const pPowerY = map.playerStart.ty;
    if (this.canPlaceBuilding('power_plant', 'player', pPowerX, pPowerY, true)) {
      this.spawnBuilding('power_plant', 'player', this.config.playerFaction, pPowerX, pPowerY);
    }

    const aiPowerX = Math.max(1, map.aiStart.tx - 3);
    const aiPowerY = map.aiStart.ty;
    if (this.canPlaceBuilding('power_plant', 'ai', aiPowerX, aiPowerY, true)) {
      this.spawnBuilding('power_plant', 'ai', this.config.aiFaction, aiPowerX, aiPowerY);
    }

    // Starter scouts per faction philosophy
    const starterByFaction: Record<FactionId, { inf: string; mech: string }> = {
      allied: { inf: 'allied_gi', mech: 'allied_wolverine' },
      syndicate: { inf: 'syn_conscript', mech: 'syn_scorpion' },
      emerald: { inf: 'em_skirmisher', mech: 'em_mantis' },
      solar: { inf: 'sol_vanguard', mech: 'sol_valkyrie' },
    };

    const pStart = starterByFaction[this.config.playerFaction];
    this.spawnUnit(pStart.inf, 'player', this.config.playerFaction, map.playerStart.tx + 1.5, map.playerStart.ty + 4.2);
    this.spawnUnit(pStart.inf, 'player', this.config.playerFaction, map.playerStart.tx + 2.8, map.playerStart.ty + 4.2);
    this.spawnUnit(pStart.mech, 'player', this.config.playerFaction, map.playerStart.tx + 4.2, map.playerStart.ty + 3.8);

    const aStart = starterByFaction[this.config.aiFaction];
    this.spawnUnit(aStart.inf, 'ai', this.config.aiFaction, map.aiStart.tx + 1.5, map.aiStart.ty + 4.0);
    this.spawnUnit(aStart.inf, 'ai', this.config.aiFaction, map.aiStart.tx + 2.8, map.aiStart.ty + 4.0);

    // Center camera on player ConYard
    this.centerCameraOn(map.playerStart.tx + 1.5, map.playerStart.ty + 1.5);
    this.updateFog();
    this.showBanner(
      this.debug.enabled
        ? 'Sandbox Debug Mode active: unlimited funds, instant build & map revealed.'
        : 'Deploy power and ore refinery, then unleash mech forces.'
    );
  }

  public centerCameraOn(tileX: number, tileY: number) {
    this.camX = tileX * TILE_PX - this.viewWorldW / 2;
    this.camY = tileY * TILE_PX - this.viewWorldH / 2;
    this.clampCamera();
  }

  public clampCamera() {
    const maxW = Math.max(0, MAP_WIDTH * TILE_PX - this.viewWorldW);
    const maxH = Math.max(0, MAP_HEIGHT * TILE_PX - this.viewWorldH);
    this.camX = Math.max(0, Math.min(maxW, this.camX));
    this.camY = Math.max(0, Math.min(maxH, this.camY));
  }

  public showBanner(msg: string) {
    this.bannerMessage = msg;
    this.bannerTimer = 4.2;
  }

  public getPowerState(owner: 'player' | 'ai') {
    let produced = 0;
    let consumed = 0;
    for (const b of this.buildings) {
      if (b.owner !== owner) continue;
      const def = BUILDING_DEFS[b.defId];
      if (!def) continue;
      if (def.powerDelta >= 0) produced += def.powerDelta;
      else consumed += -def.powerDelta;
    }
    if (owner === 'player' && this.debug.enabled && this.debug.unlimitedPower) {
      return { produced: Math.max(produced, consumed + 500), consumed, lowPower: false };
    }
    return { produced, consumed, lowPower: consumed > produced };
  }

  public getOwnedBuildingDefs(owner: 'player' | 'ai'): Set<string> {
    const set = new Set<string>();
    for (const b of this.buildings) {
      if (b.owner === owner) set.add(b.defId);
    }
    return set;
  }

  public canPlaceBuilding(defId: string, owner: 'player' | 'ai', tx: number, ty: number, ignoreRadius = false): boolean {
    const def = BUILDING_DEFS[defId];
    if (!def) return false;
    if (tx < 0 || ty < 0 || tx + def.widthTiles > MAP_WIDTH || ty + def.heightTiles > MAP_HEIGHT) {
      return false;
    }
    for (let y = ty; y < ty + def.heightTiles; y++) {
      for (let x = tx; x < tx + def.widthTiles; x++) {
        const idx = y * MAP_WIDTH + x;
        const tile = this.tiles[idx];
        if (tile === 'water' || tile === 'rock') return false;
        if (this.buildingGrid[idx] !== 0) return false;
        if (this.ore[idx] > 0) return false;
      }
    }
    // Check unit overlap
    for (const u of this.units) {
      if (u.x >= tx - 0.3 && u.x <= tx + def.widthTiles + 0.3 && u.y >= ty - 0.3 && u.y <= ty + def.heightTiles + 0.3) {
        return false;
      }
    }
    if (ignoreRadius) return true;

    // Must be within 6.5 tiles of an existing friendly building
    const cx = tx + def.widthTiles / 2;
    const cy = ty + def.heightTiles / 2;
    for (const b of this.buildings) {
      if (b.owner !== owner) continue;
      const bcx = b.tx + b.w / 2;
      const bcy = b.ty + b.h / 2;
      if (Math.hypot(cx - bcx, cy - bcy) <= 7.5) return true;
    }
    return false;
  }

  public spawnBuilding(defId: string, owner: 'player' | 'ai', faction: FactionId, tx: number, ty: number): BuildingEntity {
    const def = BUILDING_DEFS[defId];
    const b: BuildingEntity = {
      id: this.nextEntityId++,
      defId,
      owner,
      faction,
      tx,
      ty,
      w: def.widthTiles,
      h: def.heightTiles,
      hp: def.maxHp,
      maxHp: def.maxHp,
      turretAngle: owner === 'player' ? -Math.PI / 4 : (3 * Math.PI) / 4,
      cooldownTimer: 0,
      repairing: false,
      rallyX: tx + def.widthTiles / 2,
      rallyY: Math.min(MAP_HEIGHT - 1.5, ty + def.heightTiles + 1.4),
    };
    this.buildings.push(b);
    this.buildingById.set(b.id, b);
    for (let y = ty; y < ty + b.h; y++) {
      for (let x = tx; x < tx + b.w; x++) {
        this.buildingGrid[y * MAP_WIDTH + x] = b.id;
      }
    }

    if (def.providesHarvester) {
      const harvByFaction: Record<FactionId, string> = {
        allied: 'allied_harvester',
        syndicate: 'syn_harvester',
        emerald: 'em_harvester',
        solar: 'sol_harvester',
      };
      const harvId = harvByFaction[faction];
      const spawnX = Math.min(MAP_WIDTH - 1.5, tx + b.w + 0.8);
      const spawnY = Math.min(MAP_HEIGHT - 1.5, ty + b.h + 0.8);
      const h = this.spawnUnit(harvId, owner, faction, spawnX, spawnY);
      h.harvestState = 'seeking';
    }
    return b;
  }

  public spawnUnit(defId: string, owner: 'player' | 'ai', faction: FactionId, x: number, y: number): UnitEntity {
    const def = UNIT_DEFS[defId];
    const startAngle = owner === 'player' ? -Math.PI / 4 : (3 * Math.PI) / 4;
    const u: UnitEntity = {
      id: this.nextEntityId++,
      defId,
      owner,
      faction,
      kind: def.kind,
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      bodyAngle: startAngle,
      prevBodyAngle: startAngle,
      turretAngle: startAngle,
      prevTurretAngle: startAngle,
      recoil: 0,
      hp: def.maxHp,
      maxHp: def.maxHp,
      targetX: null,
      targetY: null,
      attackMove: false,
      targetEntityId: null,
      cooldownTimer: 0,
      burstLeft: 0,
      burstTimer: 0,
      animPhase: 0,
      prevAnimPhase: 0,
      strideAmp: 0,
      prevStrideAmp: 0,
      kills: 0,
      rank: 0,
      oreCarried: 0,
      harvestState: def.kind === 'harvester' ? 'seeking' : 'idle',
      harvestTimer: 0,
      waypoints: [],
    };
    this.units.push(u);
    this.unitById.set(u.id, u);
    return u;
  }

  public queueProduction(defId: string) {
    if (this.phase !== 'PLAYING') return;
    const bDef = BUILDING_DEFS[defId];
    const uDef = UNIT_DEFS[defId];
    const owned = this.getOwnedBuildingDefs('player');

    if (bDef) {
      if (!bDef.requires.every((r) => owned.has(r))) return;
      const cat = bDef.category;
      const cur = this.activeQueue[cat];
      if (cur && cur.readyToPlace && cur.defId === defId) {
        this.placementDefId = defId;
        this.commandMode = 'normal';
        return;
      }
      if (cur || this.pendingQueues[cat].length >= 4) return;
      this.activeQueue[cat] = {
        defId,
        category: cat,
        progress: 0,
        totalTime: bDef.buildTime,
        readyToPlace: false,
        cost: bDef.cost,
        paid: 0,
      };
      sound.buildStart();
    } else if (uDef) {
      if (!owned.has(uDef.requires)) return;
      if (uDef.techRequired && !owned.has(uDef.techRequired)) return;
      const cat: BuildCategory = uDef.kind === 'infantry' ? 'infantry' : 'vehicles';
      if (!this.activeQueue[cat]) {
        this.activeQueue[cat] = {
          defId,
          category: cat,
          progress: 0,
          totalTime: uDef.buildTime,
          readyToPlace: false,
          cost: uDef.cost,
          paid: 0,
        };
      } else if (this.pendingQueues[cat].length < 8) {
        this.pendingQueues[cat].push(defId);
      }
      sound.buildStart();
    }
  }

  public cancelProduction(defId: string, category: BuildCategory) {
    const cur = this.activeQueue[category];
    const pendingIdx = this.pendingQueues[category].lastIndexOf(defId);
    if (pendingIdx >= 0) {
      this.pendingQueues[category].splice(pendingIdx, 1);
      sound.select();
      return;
    }
    if (cur && cur.defId === defId) {
      this.playerCredits += Math.round(cur.paid);
      this.activeQueue[category] = null;
      if (this.placementDefId === defId) this.placementDefId = null;
      this.promoteNextInQueue(category);
      sound.select();
    }
  }

  private promoteNextInQueue(cat: BuildCategory) {
    const nextId = this.pendingQueues[cat].shift();
    if (!nextId) return;
    const uDef = UNIT_DEFS[nextId];
    const bDef = BUILDING_DEFS[nextId];
    if (uDef) {
      this.activeQueue[cat] = {
        defId: nextId,
        category: cat,
        progress: 0,
        totalTime: uDef.buildTime,
        readyToPlace: false,
        cost: uDef.cost,
        paid: 0,
      };
    } else if (bDef) {
      this.activeQueue[cat] = {
        defId: nextId,
        category: cat,
        progress: 0,
        totalTime: bDef.buildTime,
        readyToPlace: false,
        cost: bDef.cost,
        paid: 0,
      };
    }
  }

  public tryPlacePlayerBuilding(tx: number, ty: number): boolean {
    if (!this.placementDefId) return false;
    const defId = this.placementDefId;
    const def = BUILDING_DEFS[defId];
    if (!def) return false;
    if (!this.canPlaceBuilding(defId, 'player', tx, ty)) {
      sound.lowPower();
      return false;
    }
    this.spawnBuilding(defId, 'player', this.config.playerFaction, tx, ty);
    this.activeQueue[def.category] = null;
    this.placementDefId = null;
    sound.buildingPlaced();
    this.updateFog();
    this.promoteNextInQueue(def.category);
    return true;
  }

  public sellOrRepairAt(tx: number, ty: number) {
    const bid = this.buildingGrid[Math.floor(ty) * MAP_WIDTH + Math.floor(tx)];
    if (bid <= 0) return;
    const b = this.buildings.find((x) => x.id === bid && x.owner === 'player');
    if (!b) return;
    const def = BUILDING_DEFS[b.defId];
    if (this.commandMode === 'repair') {
      b.repairing = !b.repairing;
      sound.select();
    } else if (this.commandMode === 'sell') {
      if (def.isConyard && this.buildings.filter((x) => x.owner === 'player' && x.defId === 'conyard').length <= 1) {
        this.showBanner('Cannot sell your last Construction Yard.');
        return;
      }
      const refund = Math.round(def.cost * 0.5 * (b.hp / b.maxHp));
      this.playerCredits += refund;
      this.spawnFloatText(b.tx + b.w / 2, b.ty, `+$${refund}`, '#fbbf24');
      this.removeBuilding(b);
      sound.buildingPlaced();
    }
  }

  private removeBuilding(b: BuildingEntity) {
    for (let y = b.ty; y < b.ty + b.h; y++) {
      for (let x = b.tx; x < b.tx + b.w; x++) {
        this.buildingGrid[y * MAP_WIDTH + x] = 0;
      }
    }
    this.buildingById.delete(b.id);
    this.buildings = this.buildings.filter((x) => x.id !== b.id);
    if (this.selectedBuildingId === b.id) this.selectedBuildingId = null;
  }

  public selectByBox(x1: number, y1: number, x2: number, y2: number, additive: boolean): UnitEntity | null {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const isClick = maxX - minX < 0.4 && maxY - minY < 0.4;

    if (!additive) {
      this.selectedUnitIds.clear();
      this.selectedBuildingId = null;
    }

    if (isClick) {
      let bestUnit: UnitEntity | null = null;
      let bestDist = 0.85;
      for (const u of this.units) {
        if (u.owner !== 'player') continue;
        const d = Math.hypot(u.x - x1, u.y - y1);
        if (d < bestDist) {
          bestDist = d;
          bestUnit = u;
        }
      }
      if (bestUnit) {
        this.selectedUnitIds.add(bestUnit.id);
        sound.select();
        return bestUnit;
      }
      const tx = Math.floor(x1);
      const ty = Math.floor(y1);
      if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT) {
        const bid = this.buildingGrid[ty * MAP_WIDTH + tx];
        if (bid > 0) {
          const b = this.buildings.find((x) => x.id === bid && x.owner === 'player');
          if (b) {
            this.selectedBuildingId = b.id;
            sound.select();
          }
        }
      }
    } else {
      let found = false;
      for (const u of this.units) {
        if (u.owner !== 'player') continue;
        if (u.x >= minX && u.x <= maxX && u.y >= minY && u.y <= maxY) {
          this.selectedUnitIds.add(u.id);
          found = true;
        }
      }
      if (found) sound.select();
    }
    return null;
  }

  /** Double-click a unit to select all visible friendly units of that exact type */
  public selectVisibleByType(
    defId: string,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    additive: boolean
  ) {
    if (!additive) {
      this.selectedUnitIds.clear();
      this.selectedBuildingId = null;
    }
    let count = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.owner !== 'player' || u.defId !== defId) continue;
      if (u.x >= minX && u.x <= maxX && u.y >= minY && u.y <= maxY) {
        this.selectedUnitIds.add(u.id);
        count++;
      }
    }
    if (count > 0) sound.select();
  }

  public assignControlGroup(group: number) {
    if (this.selectedUnitIds.size === 0) return;
    for (const u of this.units) {
      if (u.controlGroup === group) u.controlGroup = undefined;
      if (this.selectedUnitIds.has(u.id)) u.controlGroup = group;
    }
  }

  public recallControlGroup(group: number) {
    let found = false;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.owner === 'player' && u.controlGroup === group) {
        if (!found) {
          this.selectedUnitIds.clear();
          this.selectedBuildingId = null;
          found = true;
        }
        this.selectedUnitIds.add(u.id);
      }
    }
    if (found) sound.select();
  }

  public stopSelected() {
    for (const u of this.units) {
      if (this.selectedUnitIds.has(u.id)) {
        u.targetX = null;
        u.targetY = null;
        u.targetEntityId = null;
        u.attackMove = false;
        u.waypoints.length = 0;
      }
    }
  }

  public issueOrder(wx: number, wy: number, attackMove = false, appendWaypoint = false) {
    if (this.selectedUnitIds.size === 0) {
      // Check if player selected barracks/war factory to set rally point
      if (this.selectedBuildingId) {
        const b = this.buildings.find((x) => x.id === this.selectedBuildingId && x.owner === 'player');
        if (b && (b.defId === 'barracks' || b.defId === 'war_factory')) {
          b.rallyX = wx;
          b.rallyY = wy;
          sound.order();
        }
      }
      return;
    }

    // Check if right-clicked an enemy unit or building
    let enemyTargetId: number | null = null;
    if (!appendWaypoint) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.owner === 'ai' && Math.hypot(u.x - wx, u.y - wy) < 0.9) {
          enemyTargetId = u.id;
          break;
        }
      }
      if (!enemyTargetId) {
        const tx = Math.floor(wx);
        const ty = Math.floor(wy);
        if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT) {
          const bid = this.buildingGrid[ty * MAP_WIDTH + tx];
          if (bid > 0) {
            const b = this.buildingById.get(bid);
            if (b && b.owner === 'ai') enemyTargetId = b.id;
          }
        }
      }
    }

    const selected: UnitEntity[] = [];
    for (let i = 0; i < this.units.length; i++) {
      if (this.selectedUnitIds.has(this.units[i].id)) selected.push(this.units[i]);
    }
    const count = selected.length;
    const cols = Math.ceil(Math.sqrt(count));

    for (let idx = 0; idx < count; idx++) {
      const u = selected[idx];
      if (u.kind === 'harvester' && !enemyTargetId && !appendWaypoint) {
        const tx = Math.floor(wx);
        const ty = Math.floor(wy);
        const bid =
          tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT ? this.buildingGrid[ty * MAP_WIDTH + tx] : 0;
        const bRef = bid > 0 ? this.buildingById.get(bid) : undefined;
        const clickedRefinery = Boolean(bRef && bRef.owner === 'player' && bRef.defId === 'refinery');
        u.waypoints.length = 0;
        if (clickedRefinery && u.oreCarried > 0) {
          u.harvestState = 'returning';
        } else if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT && this.ore[ty * MAP_WIDTH + tx] > 0) {
          u.targetX = wx;
          u.targetY = wy;
          u.harvestState = 'seeking';
        } else {
          u.targetX = wx;
          u.targetY = wy;
          u.harvestState = 'idle';
        }
        continue;
      }

      if (enemyTargetId) {
        u.targetEntityId = enemyTargetId;
        u.attackMove = false;
        u.targetX = null;
        u.targetY = null;
        u.waypoints.length = 0;
      } else {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const ox = (col - (cols - 1) / 2) * 0.95;
        const oy = (row - (Math.ceil(count / cols) - 1) / 2) * 0.95;
        const px = Math.max(0.6, Math.min(MAP_WIDTH - 0.6, wx + ox));
        const py = Math.max(0.6, Math.min(MAP_HEIGHT - 0.6, wy + oy));

        if (appendWaypoint && u.targetX !== null && u.targetY !== null) {
          if (u.waypoints.length < 24) {
            u.waypoints.push({ x: px, y: py });
          }
          if (attackMove) u.attackMove = true;
        } else {
          u.waypoints.length = 0;
          u.targetX = px;
          u.targetY = py;
          u.targetEntityId = null;
          u.attackMove = attackMove;
        }
      }
    }

    sound.order();
    this.spawnParticle(
      'spark',
      wx,
      wy,
      0,
      0,
      0,
      0,
      0.32,
      appendWaypoint ? '#fbbf24' : attackMove ? '#ef4444' : '#38bdf8',
      appendWaypoint ? 3.5 : 3
    );
  }

  /** Assigns a full drawn curve track of waypoints to selected units */
  public issueCurvePath(points: Array<{ x: number; y: number }>, attackMove = false) {
    if (points.length === 0 || this.selectedUnitIds.size === 0) return;
    if (points.length === 1) {
      this.issueOrder(points[0].x, points[0].y, attackMove, false);
      return;
    }

    const selected: UnitEntity[] = [];
    for (let i = 0; i < this.units.length; i++) {
      if (this.selectedUnitIds.has(this.units[i].id)) selected.push(this.units[i]);
    }
    const count = selected.length;
    const cols = Math.ceil(Math.sqrt(count));
    const maxPts = Math.min(points.length, 20);

    for (let idx = 0; idx < count; idx++) {
      const u = selected[idx];
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const ox = (col - (cols - 1) / 2) * 0.85;
      const oy = (row - (Math.ceil(count / cols) - 1) / 2) * 0.85;

      u.targetEntityId = null;
      u.attackMove = attackMove;
      u.waypoints.length = 0;

      for (let p = 0; p < maxPts; p++) {
        const pt = points[p];
        const px = Math.max(0.6, Math.min(MAP_WIDTH - 0.6, pt.x + (p === maxPts - 1 ? ox : ox * 0.45)));
        const py = Math.max(0.6, Math.min(MAP_HEIGHT - 0.6, pt.y + (p === maxPts - 1 ? oy : oy * 0.45)));
        if (p === 0) {
          u.targetX = px;
          u.targetY = py;
        } else {
          u.waypoints.push({ x: px, y: py });
        }
      }
    }

    sound.order();
    const last = points[points.length - 1];
    this.spawnParticle('spark', last.x, last.y, 0, 0, 0, 0, 0.35, '#fbbf24', 3.5);
  }

  public update(dt: number) {
    if (this.phase !== 'PLAYING') return;
    const step = Math.min(dt, 0.05);
    this.elapsedSeconds += step;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= step;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    this.updateProduction(step);
    this.updateRepairs(step);
    this.updateUnits(step);
    this.updateBuildings(step);
    this.updateProjectiles(step);
    this.updateParticles(step);
    this.updateAI(step);

    this.fogTimer += step;
    if (this.fogTimer >= 0.25) {
      this.fogTimer = 0;
      this.updateFog();
    }

    this.oreRegenTimer += step;
    if (this.oreRegenTimer >= 4.0) {
      this.oreRegenTimer = 0;
      let changed = false;
      for (let i = 0; i < this.ore.length; i++) {
        if (this.initialOreMask[i] && this.ore[i] < 480 && this.buildingGrid[i] === 0) {
          this.ore[i] = Math.min(500, this.ore[i] + 12);
          changed = true;
        }
      }
      if (changed) this.rebuildOreCanvas(false);
    }

    // Small passive command trickle ($4/sec) so players never get permanently soft-locked at $0
    this.playerCredits += step * 4;
    this.aiCredits += step * (this.config.difficulty === 'brutal' ? 9 : this.config.difficulty === 'casual' ? 2.5 : 4.5);

    this.checkWinLoss();
  }

  private getOreLevel(amt: number): 0 | 1 | 2 | 3 {
    if (amt <= 15) return 0;
    return amt > 360 ? 3 : amt > 160 ? 2 : 1;
  }

  private syncOreTile(tx: number, ty: number) {
    const idx = ty * MAP_WIDTH + tx;
    const lvl = this.getOreLevel(this.ore[idx]);
    if (lvl !== this.oreLevels[idx]) {
      this.oreLevels[idx] = lvl;
      const px = tx * TILE_PX;
      const py = ty * TILE_PX;
      this.oreCtx.clearRect(px, py, TILE_PX, TILE_PX);
      if (lvl !== 0) {
        this.oreCtx.drawImage(sprites.getOre(lvl), px, py);
      }
    }
  }

  private rebuildOreCanvas(force: boolean) {
    if (force) {
      this.oreCtx.clearRect(0, 0, this.oreCanvas.width, this.oreCanvas.height);
      this.oreLevels.fill(0);
    }
    for (let ty = 0; ty < MAP_HEIGHT; ty++) {
      for (let tx = 0; tx < MAP_WIDTH; tx++) {
        const idx = ty * MAP_WIDTH + tx;
        const lvl = this.getOreLevel(this.ore[idx]);
        if (force || lvl !== this.oreLevels[idx]) {
          this.oreLevels[idx] = lvl;
          const px = tx * TILE_PX;
          const py = ty * TILE_PX;
          if (!force) this.oreCtx.clearRect(px, py, TILE_PX, TILE_PX);
          if (lvl !== 0) {
            this.oreCtx.drawImage(sprites.getOre(lvl), px, py);
          }
        }
      }
    }
  }

  private updateProduction(dt: number) {
    if (this.debug.enabled && this.debug.unlimitedCredits && this.playerCredits < 99999) {
      this.playerCredits = 99999;
    }
    const power = this.getPowerState('player');
    if (power.lowPower) sound.lowPower();
    const baseMult = power.lowPower ? 0.5 : 1.0;
    const speedMult = this.debug.enabled && this.debug.instantBuild ? 28.0 : baseMult;

    (['structures', 'defenses', 'infantry', 'vehicles'] as BuildCategory[]).forEach((cat) => {
      const item = this.activeQueue[cat];
      if (!item || item.readyToPlace) return;

      const freeBuild = this.debug.enabled && this.debug.unlimitedCredits;
      const costRemaining = freeBuild ? 0 : item.cost - item.paid;
      const progressFrac = (dt * speedMult) / item.totalTime;
      const tickCost = item.cost * progressFrac;

      if (costRemaining > 0.01) {
        if (this.playerCredits <= 0.1) return; // stalled for funds
        const spend = Math.min(this.playerCredits, tickCost, costRemaining);
        this.playerCredits -= spend;
        item.paid += spend;
        const actualAdvance = (spend / item.cost) * item.totalTime;
        item.progress += actualAdvance * (this.debug.enabled && this.debug.instantBuild ? 28.0 : 1.0);
      } else {
        item.progress += dt * speedMult;
      }

      if (
        item.progress >= item.totalTime ||
        (!freeBuild && item.paid >= item.cost - 0.01 && item.progress >= item.totalTime * 0.99)
      ) {
        item.progress = item.totalTime;
        if (cat === 'structures' || cat === 'defenses') {
          item.readyToPlace = true;
          sound.unitReady();
        } else {
          // Spawn finished unit (capped for 2GB RAM stability)
          const unitCap = this.debug.enabled ? MAX_SANDBOX_UNITS : MAX_UNITS_PER_SIDE;
          let playerCount = 0;
          for (let ui = 0; ui < this.units.length; ui++) {
            if (this.units[ui].owner === 'player') playerCount++;
          }
          if (playerCount >= unitCap) {
            this.showBanner(`Unit limit (${unitCap}) reached to preserve low-RAM performance.`);
            return;
          }
          const uDef = UNIT_DEFS[item.defId];
          const prodBld = this.buildings.find((b) => b.owner === 'player' && b.defId === uDef.requires);
          if (prodBld) {
            const sx = Math.max(1, Math.min(MAP_WIDTH - 1.5, prodBld.tx + prodBld.w * 0.5 + (Math.random() - 0.5)));
            const sy = Math.min(MAP_HEIGHT - 1.5, prodBld.ty + prodBld.h + 0.7);
            const u = this.spawnUnit(item.defId, 'player', this.config.playerFaction, sx, sy);
            if (prodBld.rallyX !== undefined && prodBld.rallyY !== undefined && u.kind !== 'harvester') {
              u.targetX = prodBld.rallyX + (Math.random() - 0.5) * 1.2;
              u.targetY = prodBld.rallyY + (Math.random() - 0.5) * 1.2;
            }
            this.stats.unitsBuilt++;
            if (u.kind === 'mech') this.stats.mechsBuilt++;
            sound.unitReady();
          } else {
            // Refund if factory destroyed mid-build
            this.playerCredits += item.paid;
          }
          this.activeQueue[cat] = null;
          this.promoteNextInQueue(cat);
        }
      }
    });
  }

  private updateRepairs(dt: number) {
    for (const b of this.buildings) {
      if (!b.repairing || b.hp >= b.maxHp) {
        b.repairing = false;
        continue;
      }
      const credits = b.owner === 'player' ? this.playerCredits : this.aiCredits;
      if (credits < 2) continue;
      const heal = 45 * dt;
      const cost = 12 * dt;
      if (b.owner === 'player') this.playerCredits -= cost;
      else this.aiCredits -= cost;
      b.hp = Math.min(b.maxHp, b.hp + heal);
    }
  }

  private isTilePassable(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= MAP_WIDTH || ty >= MAP_HEIGHT) return false;
    const idx = ty * MAP_WIDTH + tx;
    const t = this.tiles[idx];
    if (t === 'water' || t === 'rock') return false;
    if (this.buildingGrid[idx] !== 0) return false;
    return true;
  }

  private findNearestOre(x: number, y: number): { tx: number; ty: number } | null {
    let best: { tx: number; ty: number } | null = null;
    let bestD = Infinity;
    for (let ty = 0; ty < MAP_HEIGHT; ty++) {
      for (let tx = 0; tx < MAP_WIDTH; tx++) {
        if (this.ore[ty * MAP_WIDTH + tx] > 15) {
          const d = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = { tx, ty };
          }
        }
      }
    }
    return best;
  }

  private findNearestRefinery(owner: 'player' | 'ai', x: number, y: number): BuildingEntity | null {
    let best: BuildingEntity | null = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.owner === owner && b.defId === 'refinery') {
        const d = Math.hypot(b.tx + b.w / 2 - x, b.ty + b.h / 2 - y);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
    }
    return best;
  }

  private updateUnits(dt: number) {
    // Rebuild O(N) spatial hash grid once per sim tick (zero array allocations)
    for (let i = 0; i < this.spatialCells.length; i++) {
      this.spatialCells[i].length = 0;
    }
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      u.prevX = u.x;
      u.prevY = u.y;
      u.prevBodyAngle = u.bodyAngle;
      u.prevTurretAngle = u.turretAngle;
      u.prevAnimPhase = u.animPhase;
      u.prevStrideAmp = u.strideAmp;
      if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 6.5);

      const cx = Math.max(0, Math.min(MAP_WIDTH - 1, u.x | 0));
      const cy = Math.max(0, Math.min(MAP_HEIGHT - 1, u.y | 0));
      this.spatialCells[cy * MAP_WIDTH + cx].push(u);
    }

    for (let ui = 0; ui < this.units.length; ui++) {
      const u = this.units[ui];
      const def = UNIT_DEFS[u.defId];
      if (!def) continue;

      // Passive Shield Regeneration (Solar Vanguard philosophy) + Elite auto-heal
      const passiveHeal = (def.shieldRegen ?? 0) + (u.rank === 2 ? 6 : 0);
      if (passiveHeal > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + passiveHeal * dt);
      }

      // Defensive Support Repair Aura (e.g. Solar Bastion healing nearby mechs & tanks)
      if (def.healAuraRadius && def.healAuraRate) {
        const r = def.healAuraRadius;
        const r2 = r * r;
        const cRadius = Math.ceil(r);
        const hcx = Math.max(0, Math.min(MAP_WIDTH - 1, u.x | 0));
        const hcy = Math.max(0, Math.min(MAP_HEIGHT - 1, u.y | 0));
        let healedAny = false;
        for (let cy = Math.max(0, hcy - cRadius); cy <= Math.min(MAP_HEIGHT - 1, hcy + cRadius); cy++) {
          for (let cx = Math.max(0, hcx - cRadius); cx <= Math.min(MAP_WIDTH - 1, hcx + cRadius); cx++) {
            const bucket = this.spatialCells[cy * MAP_WIDTH + cx];
            for (let bi = 0; bi < bucket.length; bi++) {
              const ally = bucket[bi];
              if (ally.id === u.id || ally.owner !== u.owner || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
              if (ally.kind !== 'mech' && ally.kind !== 'tank' && ally.kind !== 'harvester') continue;
              const adx = ally.x - u.x;
              const ady = ally.y - u.y;
              if (adx * adx + ady * ady <= r2) {
                ally.hp = Math.min(ally.maxHp, ally.hp + def.healAuraRate * dt);
                healedAny = true;
              }
            }
          }
        }
        if (healedAny) {
          u.harvestTimer += dt;
          if (u.harvestTimer >= 0.48) {
            u.harvestTimer = 0;
            this.spawnParticle('spark', u.x, u.y - 0.25, 0, 0, (Math.random() - 0.5) * 0.8, -1.2, 0.35, '#4ade80', 2.2);
          }
        }
      }

      if (u.cooldownTimer > 0) u.cooldownTimer -= dt;

      // Harvester loop
      if (u.kind === 'harvester') {
        this.updateHarvester(u, def.harvesterCapacity || 500, dt);
      }

      // Combat targeting (O(1) ID lookup)
      let targetObjX = 0;
      let targetObjY = 0;
      let targetObjId = 0;
      let hasTarget = false;
      let isBuildingTarget = false;

      if (def.weapon.kind !== 'none') {
        if (u.targetEntityId !== null) {
          const tu = this.unitById.get(u.targetEntityId);
          if (tu && tu.hp > 0) {
            targetObjX = tu.x;
            targetObjY = tu.y;
            targetObjId = tu.id;
            hasTarget = true;
          } else {
            const tb = this.buildingById.get(u.targetEntityId);
            if (tb && tb.hp > 0) {
              targetObjX = tb.tx + tb.w / 2;
              targetObjY = tb.ty + tb.h / 2;
              targetObjId = tb.id;
              hasTarget = true;
              isBuildingTarget = true;
            } else {
              u.targetEntityId = null;
            }
          }
        }

        // Auto-acquire enemy if idle or attack-moving
        if (!hasTarget && (u.targetX === null || u.attackMove)) {
          const scanRange = Math.max(def.sight, def.weapon.range + 1.2);
          let bestDist = scanRange;
          for (let j = 0; j < this.units.length; j++) {
            const other = this.units[j];
            if (other.owner === u.owner || other.hp <= 0) continue;
            const dx = other.x - u.x;
            const dy = other.y - u.y;
            if (Math.abs(dx) > bestDist || Math.abs(dy) > bestDist) continue;
            const d = Math.hypot(dx, dy);
            if (d < bestDist) {
              bestDist = d;
              targetObjX = other.x;
              targetObjY = other.y;
              targetObjId = other.id;
              hasTarget = true;
            }
          }
          if (!hasTarget) {
            for (let j = 0; j < this.buildings.length; j++) {
              const b = this.buildings[j];
              if (b.owner === u.owner || b.hp <= 0) continue;
              const bx = b.tx + b.w / 2;
              const by = b.ty + b.h / 2;
              const d = Math.hypot(bx - u.x, by - u.y) - Math.max(b.w, b.h) * 0.4;
              if (d < bestDist) {
                bestDist = d;
                targetObjX = bx;
                targetObjY = by;
                targetObjId = b.id;
                hasTarget = true;
                isBuildingTarget = true;
              }
            }
          }
        }
      }

      // Firing logic + Tactical AI Kiting for agile ranged mechs/snipers
      let movingToEngage = false;
      let kiteDirX = 0;
      let kiteDirY = 0;
      if (hasTarget && def.weapon.kind !== 'none') {
        const dist = Math.hypot(targetObjX - u.x, targetObjY - u.y);
        const angleToTarget = Math.atan2(targetObjY - u.y, targetObjX - u.x);
        u.turretAngle = this.rotateToward(u.turretAngle, angleToTarget, 10.0 * dt);
        if (u.kind === 'infantry') {
          u.bodyAngle = this.rotateToward(u.bodyAngle, angleToTarget, 12.0 * dt);
        }

        const effectiveRange = isBuildingTarget ? def.weapon.range + 0.9 : def.weapon.range;

        if (dist <= effectiveRange) {
          if (u.targetEntityId === targetObjId) {
            u.targetX = null;
            u.targetY = null;
          }
          if (
            u.owner === 'ai' &&
            !isBuildingTarget &&
            dist < def.weapon.range * 0.52 &&
            (u.defId === 'em_stalker' ||
              u.defId === 'em_mantis' ||
              u.defId === 'sol_sniper' ||
              u.defId === 'allied_prism_strider')
          ) {
            const away = Math.max(0.1, dist);
            kiteDirX = (u.x - targetObjX) / away;
            kiteDirY = (u.y - targetObjY) / away;
          }
          if (u.burstLeft > 0) {
            u.burstTimer -= dt;
            if (u.burstTimer <= 0) {
              this.fireWeapon(u, def.weapon, targetObjX, targetObjY, targetObjId);
              u.burstLeft--;
              u.burstTimer = 0.11;
            }
          } else if (u.cooldownTimer <= 0) {
            const rankRate = u.rank === 2 ? 0.72 : u.rank === 1 ? 0.85 : 1.0;
            u.cooldownTimer = def.weapon.cooldown * rankRate;
            this.fireWeapon(u, def.weapon, targetObjX, targetObjY, targetObjId);
            if (def.weapon.burst && def.weapon.burst > 1) {
              u.burstLeft = def.weapon.burst - 1;
              u.burstTimer = 0.11;
            }
          }
        } else if (u.targetEntityId === targetObjId || u.attackMove) {
          movingToEngage = true;
        }
      }

      // Movement, smooth curved waypoint chaining & obstacle avoidance
      const destX = movingToEngage && hasTarget ? targetObjX : u.targetX;
      const destY = movingToEngage && hasTarget ? targetObjY : u.targetY;
      let isStepping = false;

      if (kiteDirX !== 0 || kiteDirY !== 0) {
        isStepping = true;
        const kx = u.x + kiteDirX * def.speed * 0.85 * dt;
        const ky = u.y + kiteDirY * def.speed * 0.85 * dt;
        if (this.isTilePassable(Math.floor(kx), Math.floor(ky))) {
          u.x = kx;
          u.y = ky;
        }
        const desiredAngle = Math.atan2(kiteDirY, kiteDirX);
        u.bodyAngle = this.rotateToward(u.bodyAngle, desiredAngle, 10.0 * dt);
        u.animPhase += def.speed * dt * 4.4;
      } else if (destX !== null && destY !== null && !(hasTarget && !movingToEngage && u.attackMove)) {
        const dx = destX - u.x;
        const dy = destY - u.y;
        const dist = Math.hypot(dx, dy);

        // Smoothly chain to next curved waypoint before decelerating!
        if (!movingToEngage && u.waypoints.length > 0 && dist < 0.72) {
          const nextWp = u.waypoints.shift()!;
          u.targetX = nextWp.x;
          u.targetY = nextWp.y;
        }

        const activeDx = (u.targetX !== null && !movingToEngage ? u.targetX : destX) - u.x;
        const activeDy = (u.targetY !== null && !movingToEngage ? u.targetY : destY) - u.y;
        const activeDist = Math.hypot(activeDx, activeDy);

        if (activeDist < 0.25 && !movingToEngage && u.waypoints.length === 0) {
          u.targetX = null;
          u.targetY = null;
          u.attackMove = false;
          u.vx = 0;
          u.vy = 0;
        } else if (activeDist > 0.05) {
          isStepping = true;
          let dirX = activeDx / activeDist;
          let dirY = activeDy / activeDist;

          // Wall/water/corner lookahead steering so units flow smoothly around curves
          const probeDist = 0.85;
          const ptx = Math.floor(u.x + dirX * probeDist);
          const pty = Math.floor(u.y + dirY * probeDist);
          if (!this.isTilePassable(ptx, pty)) {
            const perp1X = -dirY;
            const perp1Y = dirX;
            const perp2X = dirY;
            const perp2Y = -dirX;
            const p1Ok = this.isTilePassable(
              Math.floor(u.x + (dirX * 0.4 + perp1X) * probeDist),
              Math.floor(u.y + (dirY * 0.4 + perp1Y) * probeDist)
            );
            const p2Ok = this.isTilePassable(
              Math.floor(u.x + (dirX * 0.4 + perp2X) * probeDist),
              Math.floor(u.y + (dirY * 0.4 + perp2Y) * probeDist)
            );
            if (p1Ok && !p2Ok) {
              dirX = perp1X;
              dirY = perp1Y;
            } else if (p2Ok && !p1Ok) {
              dirX = perp2X;
              dirY = perp2Y;
            } else {
              dirX = u.id % 2 === 0 ? perp1X : perp2X;
              dirY = u.id % 2 === 0 ? perp1Y : perp2Y;
            }
          }

          u.vx = dirX * def.speed;
          u.vy = dirY * def.speed;
          const nx = u.x + u.vx * dt;
          const ny = u.y + u.vy * dt;

          if (this.isTilePassable(Math.floor(nx), Math.floor(ny))) {
            u.x = nx;
            u.y = ny;
          } else if (this.isTilePassable(Math.floor(nx), Math.floor(u.y))) {
            u.x = nx;
          } else if (this.isTilePassable(Math.floor(u.x), Math.floor(ny))) {
            u.y = ny;
          }

          const desiredAngle = Math.atan2(dirY, dirX);
          u.bodyAngle = this.rotateToward(u.bodyAngle, desiredAngle, 10.0 * dt);
          if (!hasTarget) {
            u.turretAngle = this.rotateToward(u.turretAngle, u.bodyAngle, 10.0 * dt);
          }
          u.animPhase += def.speed * dt * 4.4;
        } else {
          u.vx = 0;
          u.vy = 0;
        }
      } else {
        u.vx = 0;
        u.vy = 0;
      }

      if (isStepping) {
        u.strideAmp = Math.min(1, u.strideAmp + dt * 9.5);
      } else {
        u.strideAmp = Math.max(0, u.strideAmp - dt * 7.5);
        if (u.strideAmp > 0.02) {
          u.animPhase += def.speed * dt * 2.0;
        }
      }

      // Fast O(N) local-3x3-cell separation + Mech/Tank crushing infantry!
      const ucx = Math.max(0, Math.min(MAP_WIDTH - 1, u.x | 0));
      const ucy = Math.max(0, Math.min(MAP_HEIGHT - 1, u.y | 0));
      const minCy = Math.max(0, ucy - 1);
      const maxCy = Math.min(MAP_HEIGHT - 1, ucy + 1);
      const minCx = Math.max(0, ucx - 1);
      const maxCx = Math.min(MAP_WIDTH - 1, ucx + 1);

      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = this.spatialCells[cy * MAP_WIDTH + cx];
          for (let bi = 0; bi < bucket.length; bi++) {
            const other = bucket[bi];
            if (other.id === u.id) continue;
            const dx = u.x - other.x;
            const dy = u.y - other.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 0.42 && d2 > 0.0001) {
              if (def.crushesInfantry && other.owner !== u.owner) {
                const oDef = UNIT_DEFS[other.defId];
                if (oDef?.canBeCrushed && d2 < 0.25) {
                  other.hp = 0;
                  this.spawnParticle('explosion', other.x, other.y, 0, 0, 0, 0, 0.25, '#dc2626', 4);
                  continue;
                }
              }
              const d = Math.sqrt(d2);
              const push = (0.65 - d) * 1.9 * dt;
              const px = u.x + (dx / d) * push;
              const py = u.y + (dy / d) * push;
              if (this.isTilePassable(Math.floor(px), Math.floor(py))) {
                u.x = px;
                u.y = py;
              }
            }
          }
        }
      }
    }

    // Prune dead units
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.hp <= 0) {
        this.spawnExplosion(u.x, u.y, u.kind === 'mech' || u.kind === 'tank' ? 1.0 : 0.55);
        if (u.owner === 'ai') this.stats.enemiesDestroyed++;
        this.selectedUnitIds.delete(u.id);
        this.unitById.delete(u.id);
        this.units.splice(i, 1);
      }
    }
  }

  private updateHarvester(u: UnitEntity, capacity: number, dt: number) {
    if (u.harvestState === 'seeking') {
      const curTx = Math.floor(u.x);
      const curTy = Math.floor(u.y);
      if (
        curTx >= 0 &&
        curTx < MAP_WIDTH &&
        curTy >= 0 &&
        curTy < MAP_HEIGHT &&
        this.ore[curTy * MAP_WIDTH + curTx] > 15
      ) {
        u.harvestState = 'mining';
        u.targetX = null;
        u.targetY = null;
        return;
      }
      if (u.targetX === null || u.targetY === null) {
        const oreTile = this.findNearestOre(u.x, u.y);
        if (oreTile) {
          u.targetX = oreTile.tx + 0.5;
          u.targetY = oreTile.ty + 0.5;
        }
      } else if (Math.hypot(u.targetX - u.x, u.targetY - u.y) < 0.45) {
        const tx = Math.floor(u.targetX);
        const ty = Math.floor(u.targetY);
        if (this.ore[ty * MAP_WIDTH + tx] > 15) {
          u.harvestState = 'mining';
          u.targetX = null;
          u.targetY = null;
        } else {
          u.targetX = null;
          u.targetY = null;
        }
      }
    } else if (u.harvestState === 'mining') {
      const tx = Math.floor(u.x);
      const ty = Math.floor(u.y);
      const idx = ty * MAP_WIDTH + tx;
      if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT || this.ore[idx] <= 10) {
        if (u.oreCarried >= capacity * 0.5) {
          u.harvestState = 'returning';
        } else {
          u.harvestState = 'seeking';
          u.targetX = null;
        }
        return;
      }
      const mined = Math.min(this.ore[idx], 115 * dt, capacity - u.oreCarried);
      this.ore[idx] -= Math.round(mined);
      this.syncOreTile(tx, ty);
      u.oreCarried += mined;
      u.harvestTimer += dt;
      if (u.harvestTimer > 0.45) {
        u.harvestTimer = 0;
        this.spawnParticle('ore_pop', u.x, u.y, 0, 0, (Math.random() - 0.5) * 1.2, -1.5, 0.35, '#fbbf24', 2);
      }
      if (u.oreCarried >= capacity) {
        u.harvestState = 'returning';
      }
    } else if (u.harvestState === 'returning') {
      const ref = this.findNearestRefinery(u.owner, u.x, u.y);
      if (!ref) {
        u.harvestState = 'idle';
        return;
      }
      const dockX = ref.tx + ref.w - 0.5;
      const dockY = ref.ty + ref.h + 0.5;
      u.targetX = dockX;
      u.targetY = dockY;
      if (Math.hypot(dockX - u.x, dockY - u.y) < 1.25) {
        const payout = Math.round(u.oreCarried);
        if (u.owner === 'player') {
          this.playerCredits += payout;
          this.stats.oreHarvested += payout;
          this.spawnFloatText(ref.tx + 1.5, ref.ty, `+$${payout}`, '#fbbf24');
        } else {
          this.aiCredits += payout;
        }
        u.oreCarried = 0;
        u.targetX = null;
        u.targetY = null;
        u.harvestState = 'seeking';
      }
    }
  }

  private updateBuildings(dt: number) {
    const playerPower = this.getPowerState('player');
    const aiPower = this.getPowerState('ai');

    for (const b of this.buildings) {
      const def = BUILDING_DEFS[b.defId];
      if (!def.weapon) continue;

      const lowP = b.owner === 'player' ? playerPower.lowPower : aiPower.lowPower;
      if (def.weapon.requiresPower && lowP) continue;

      if (b.cooldownTimer > 0) b.cooldownTimer -= dt;
      if (b.cooldownTimer > 0) continue;

      const bx = b.tx + b.w / 2;
      const by = b.ty + b.h / 2;
      let target: UnitEntity | null = null;
      let bestD = def.weapon.range;

      for (const u of this.units) {
        if (u.owner === b.owner) continue;
        const d = Math.hypot(u.x - bx, u.y - by);
        if (d <= bestD) {
          bestD = d;
          target = u;
        }
      }
      if (target) {
        b.turretAngle = Math.atan2(target.y - by, target.x - bx);
        b.cooldownTimer = def.weapon.cooldown;
        this.fireWeaponFromCoords(
          b.owner,
          bx,
          by,
          def.weapon.kind,
          def.weapon.damage,
          def.weapon.splash,
          1.15,
          1.15,
          target.x,
          target.y,
          target.id
        );
      }
    }
  }

  private fireWeapon(
    u: UnitEntity,
    w: {
      kind: WeaponKind;
      damage: number;
      splash: number;
      antiArmorBonus?: number;
      antiInfantryBonus?: number;
    },
    tx: number,
    ty: number,
    targetId: number
  ) {
    const dmgBonus = u.rank === 2 ? 1.25 : u.rank === 1 ? 1.12 : 1.0;
    u.recoil = 1.0;
    const muzzleDist = u.kind === 'infantry' ? 0.35 : 0.55;
    const mx = u.x + Math.cos(u.turretAngle) * muzzleDist;
    const my = u.y + Math.sin(u.turretAngle) * muzzleDist;
    this.fireWeaponFromCoords(
      u.owner,
      mx,
      my,
      w.kind,
      w.damage * dmgBonus,
      w.splash,
      w.antiArmorBonus ?? 1,
      w.antiInfantryBonus ?? 1,
      tx,
      ty,
      targetId,
      u.id
    );
  }

  private fireWeaponFromCoords(
    owner: 'player' | 'ai',
    sx: number,
    sy: number,
    kind: WeaponKind,
    damage: number,
    splash: number,
    antiArmorBonus: number,
    antiInfantryBonus: number,
    tx: number,
    ty: number,
    targetId: number,
    sourceUnitId?: number
  ) {
    if (kind === 'none') return;
    sound.shot(kind);

    // Instant beam / rail weapons (Prism, Tesla, Railgun)
    if (kind === 'prism' || kind === 'tesla' || kind === 'railgun') {
      const pKind = kind === 'prism' ? 'laser' : kind === 'tesla' ? 'tesla' : 'rail';
      const pColor = kind === 'prism' ? '#38bdf8' : kind === 'tesla' ? '#fef08a' : '#fbbf24';
      this.spawnParticle(pKind, sx, sy, tx, ty, 0, 0, kind === 'railgun' ? 0.18 : 0.22, pColor, 2);
      this.applyDamage(owner, tx, ty, damage, splash, antiArmorBonus, antiInfantryBonus, targetId, sourceUnitId);
      return;
    }

    // Muzzle flash
    this.spawnParticle('muzzle', sx, sy, 0, 0, 0, 0, 0.1, kind === 'acid' ? '#a3e635' : '#fef08a', 2.5);

    const speed =
      kind === 'bullet' || kind === 'autocannon'
        ? 22
        : kind === 'rocket' || kind === 'flak'
        ? 13
        : kind === 'acid'
        ? 14
        : kind === 'mortar'
        ? 9
        : 16;

    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        p.active = true;
        p.id = this.nextEntityId++;
        p.owner = owner;
        p.kind = kind;
        p.x = sx;
        p.y = sy;
        p.prevX = sx;
        p.prevY = sy;
        p.startX = sx;
        p.startY = sy;
        p.targetX = tx;
        p.targetY = ty;
        p.targetEntityId = targetId;
        p.speed = speed;
        p.progress = 0;
        p.damage = damage;
        p.splash = splash;
        p.antiArmorBonus = antiArmorBonus;
        p.antiInfantryBonus = antiInfantryBonus;
        p.sourceUnitId = sourceUnitId;
        p.life = 2.0;
        return;
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      p.life -= dt;

      // Homing slightly for rockets
      if (p.kind === 'rocket' && p.targetEntityId) {
        const tu = this.unitById.get(p.targetEntityId);
        if (tu) {
          p.targetX = tu.x;
          p.targetY = tu.y;
        }
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 0.15 || p.life <= 0) {
        this.applyDamage(
          p.owner,
          p.targetX,
          p.targetY,
          p.damage,
          p.splash,
          p.antiArmorBonus,
          p.antiInfantryBonus,
          p.targetEntityId,
          p.sourceUnitId
        );
        if (p.kind === 'acid') {
          for (let k = 0; k < 4; k++) {
            this.spawnParticle(
              'acid',
              p.targetX + (Math.random() - 0.5) * 0.6,
              p.targetY + (Math.random() - 0.5) * 0.6,
              0,
              0,
              (Math.random() - 0.5) * 1.4,
              (Math.random() - 0.5) * 1.4,
              0.42,
              '#a3e635',
              5
            );
          }
        } else if (p.kind === 'cannon' || p.kind === 'mortar' || p.kind === 'rocket' || p.kind === 'flak') {
          this.spawnExplosion(p.targetX, p.targetY, p.kind === 'mortar' ? 0.9 : 0.45);
        } else {
          this.spawnParticle('spark', p.targetX, p.targetY, 0, 0, 0, 0, 0.15, '#fde047', 2);
        }
        p.active = false;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
        const totalDist = Math.max(0.1, Math.hypot(p.targetX - p.startX, p.targetY - p.startY));
        p.progress = Math.min(1, 1 - dist / totalDist);
      }
    }
  }

  private applyDamage(
    attackerOwner: 'player' | 'ai',
    x: number,
    y: number,
    damage: number,
    splash: number,
    antiArmor: number,
    antiInf: number,
    directTargetId: number | null,
    sourceUnitId?: number
  ) {
    const creditKill = () => {
      if (!sourceUnitId) return;
      const su = this.unitById.get(sourceUnitId);
      if (su) {
        su.kills++;
        if (su.kills >= 6 && su.rank < 2) {
          su.rank = 2;
          this.spawnFloatText(su.x, su.y - 0.5, 'ELITE!', '#f59e0b');
        } else if (su.kills >= 3 && su.rank < 1) {
          su.rank = 1;
          this.spawnFloatText(su.x, su.y - 0.5, 'VET', '#38bdf8');
        }
      }
    };

    const hitRadius = Math.max(0.5, splash);

    for (const u of this.units) {
      if (u.owner === attackerOwner) continue;
      if (u.owner === 'player' && this.debug.enabled && this.debug.godMode) continue;
      const d = Math.hypot(u.x - x, u.y - y);
      if (u.id === directTargetId || d <= hitRadius) {
        const falloff = u.id === directTargetId ? 1.0 : Math.max(0.3, 1 - d / (hitRadius + 0.1));
        const mult = u.kind === 'infantry' ? antiInf : antiArmor;
        const wasAlive = u.hp > 0;
        u.hp -= damage * mult * falloff;
        if (wasAlive && u.hp <= 0) creditKill();
      }
    }

    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.owner === attackerOwner) continue;
      if (b.owner === 'player' && this.debug.enabled && this.debug.godMode) continue;
      const bx = b.tx + b.w / 2;
      const by = b.ty + b.h / 2;
      const d = Math.hypot(bx - x, by - y) - Math.max(b.w, b.h) * 0.45;
      if (b.id === directTargetId || d <= hitRadius) {
        const mult = antiArmor > 1 ? 1.15 : 0.85;
        b.hp -= damage * mult;
        if (b.hp <= 0) {
          this.spawnExplosion(bx, by, 1.5);
          sound.explosion();
          if (b.owner === 'player') this.stats.buildingsLost++;
          else this.stats.enemiesDestroyed++;
          creditKill();
          this.removeBuilding(b);
        }
      }
    }
  }

  private spawnExplosion(x: number, y: number, scale: number) {
    sound.explosion();
    this.spawnParticle('explosion', x, y, 0, 0, 0, 0, 0.34, '#f97316', 7 * scale);
    if (this.fastFx) return;
    for (let i = 0; i < 3; i++) {
      this.spawnParticle(
        'smoke',
        x + (Math.random() - 0.5) * 0.4,
        y + (Math.random() - 0.5) * 0.4,
        0,
        0,
        (Math.random() - 0.5) * 1.5,
        -1.1 - Math.random(),
        0.5,
        '#475569',
        4 * scale
      );
    }
  }

  private spawnParticle(
    kind: Particle['kind'],
    x: number,
    y: number,
    x2: number,
    y2: number,
    vx: number,
    vy: number,
    maxLife: number,
    color: string,
    size: number
  ) {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.prevX = x;
        p.prevY = y;
        p.x2 = x2;
        p.y2 = y2;
        p.vx = vx;
        p.vy = vy;
        p.life = maxLife;
        p.prevLife = maxLife;
        p.maxLife = maxLife;
        p.color = color;
        p.size = size;
        return;
      }
    }
  }

  private spawnFloatText(x: number, y: number, text: string, color: string) {
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const ft = this.floatTexts[i];
      if (!ft.active) {
        ft.active = true;
        ft.x = x;
        ft.y = y;
        ft.prevY = y;
        ft.text = text;
        ft.color = color;
        ft.life = 1.1;
        ft.maxLife = 1.1;
        return;
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevLife = p.life;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const ft = this.floatTexts[i];
      if (!ft.active) continue;
      ft.prevY = ft.y;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y -= 0.7 * dt;
    }
  }

  private rotateToward(current: number, target: number, maxStep: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= maxStep) return target;
    return current + Math.sign(diff) * maxStep;
  }

  public updateFog() {
    if (this.debug.enabled && this.debug.noFogOfWar) {
      this.fog.fill(2);
    } else {
      for (let i = 0; i < this.fog.length; i++) {
        if (this.fog[i] === 2) this.fog[i] = 1;
      }
      const reveal = (cx: number, cy: number, radius: number) => {
        const r2 = radius * radius;
        const minX = Math.max(0, Math.floor(cx - radius));
        const maxX = Math.min(MAP_WIDTH - 1, Math.ceil(cx + radius));
        const minY = Math.max(0, Math.floor(cy - radius));
        const maxY = Math.min(MAP_HEIGHT - 1, Math.ceil(cy + radius));
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
              this.fog[y * MAP_WIDTH + x] = 2;
            }
          }
        }
      };

      for (const b of this.buildings) {
        if (b.owner === 'player') {
          const def = BUILDING_DEFS[b.defId];
          reveal(b.tx + b.w / 2, b.ty + b.h / 2, def.sight);
        }
      }
      for (const u of this.units) {
        if (u.owner === 'player') {
          const def = UNIT_DEFS[u.defId];
          reveal(u.x, u.y, def.sight);
        }
      }
    }

    // Bake fog + minimap base into 64x48 Uint32Array textures (1 drawImage call per frame!)
    // Little-endian ABGR 32-bit colors matched to unified terrain palette:
    const COL_UNEXPLORED = 0xff0c0907; // #07090c
    const COL_SHROUD = 0x780c0907;     // rgba(7,9,12,0.47)
    const COL_ORE = 0xff0677d9;        // #d97706
    const COL_WATER = 0xff4b2d15;      // #152d4b
    const COL_ROCK = 0xff44362d;       // #2d3644
    const COL_CONCRETE = 0xff4a3e35;   // #353e4a
    const COL_DIRT = 0xff28333d;       // #3d3328
    const COL_GRASS = 0xff233121;      // #213123
    const COL_ORE_SHROUD = 0xff033b6c;
    const COL_WATER_SHROUD = 0xff25160a;
    const COL_ROCK_SHROUD = 0xff221b16;
    const COL_CONCRETE_SHROUD = 0xff251f1a;
    const COL_DIRT_SHROUD = 0xff14191e;
    const COL_GRASS_SHROUD = 0xff111810;

    for (let i = 0; i < this.fog.length; i++) {
      const f = this.fog[i];
      if (f === 0) {
        this.fogPixels[i] = COL_UNEXPLORED;
        this.minimapBasePixels[i] = COL_UNEXPLORED;
      } else if (f === 1) {
        this.fogPixels[i] = COL_SHROUD;
        const t = this.tiles[i];
        if (this.ore[i] > 15) this.minimapBasePixels[i] = COL_ORE_SHROUD;
        else if (t === 'water') this.minimapBasePixels[i] = COL_WATER_SHROUD;
        else if (t === 'rock') this.minimapBasePixels[i] = COL_ROCK_SHROUD;
        else if (t === 'concrete') this.minimapBasePixels[i] = COL_CONCRETE_SHROUD;
        else if (t === 'dirt') this.minimapBasePixels[i] = COL_DIRT_SHROUD;
        else this.minimapBasePixels[i] = COL_GRASS_SHROUD;
      } else {
        this.fogPixels[i] = 0x00000000;
        const t = this.tiles[i];
        if (this.ore[i] > 15) this.minimapBasePixels[i] = COL_ORE;
        else if (t === 'water') this.minimapBasePixels[i] = COL_WATER;
        else if (t === 'rock') this.minimapBasePixels[i] = COL_ROCK;
        else if (t === 'concrete') this.minimapBasePixels[i] = COL_CONCRETE;
        else if (t === 'dirt') this.minimapBasePixels[i] = COL_DIRT;
        else this.minimapBasePixels[i] = COL_GRASS;
      }
    }
    this.fogCtx.putImageData(this.fogImg, 0, 0);
    this.minimapBaseCtx.putImageData(this.minimapBaseImg, 0, 0);
  }

  private updateAI(dt: number) {
    const diff: DifficultyId = this.config.difficulty;
    const thinkInterval = diff === 'brutal' ? 1.8 : diff === 'standard' ? 2.8 : 4.2;
    this.aiTimer += dt;
    this.aiWaveTimer += dt;
    this.aiIncomeTimer += dt;

    if (this.aiTimer < thinkInterval) return;
    this.aiTimer = 0;

    let conyard: BuildingEntity | undefined;
    let wf: BuildingEntity | undefined;
    let rax: BuildingEntity | undefined;
    let pillboxCount = 0;
    let towerCount = 0;
    const towerByFaction: Record<FactionId, string> = {
      allied: 'prism_tower',
      syndicate: 'tesla_coil',
      emerald: 'acid_spire',
      solar: 'solar_obelisk',
    };
    const towerId = towerByFaction[this.config.aiFaction];
    const owned = new Set<string>();
    const playerBlds: BuildingEntity[] = [];

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.owner === 'ai') {
        owned.add(b.defId);
        if (b.defId === 'conyard') conyard = b;
        else if (b.defId === 'war_factory') wf = b;
        else if (b.defId === 'barracks') rax = b;
        else if (b.defId === 'pillbox') pillboxCount++;
        else if (b.defId === towerId) towerCount++;
      } else {
        playerBlds.push(b);
      }
    }

    const power = this.getPowerState('ai');

    const tryAIBuild = (defId: string): boolean => {
      if (!conyard) return false;
      const def = BUILDING_DEFS[defId];
      if (!def || this.aiCredits < def.cost) return false;
      if (!def.requires.every((r) => owned.has(r))) return false;
      for (let attempt = 0; attempt < 25; attempt++) {
        // Place defenses forward toward map center
        const biasX = def.category === 'defenses' ? -3 : 0;
        const rx = conyard.tx + biasX + Math.round((Math.random() - 0.5) * 11);
        const ry = conyard.ty + Math.round((Math.random() - 0.5) * 11);
        if (this.canPlaceBuilding(defId, 'ai', rx, ry)) {
          this.aiCredits -= def.cost;
          this.spawnBuilding(defId, 'ai', this.config.aiFaction, rx, ry);
          return true;
        }
      }
      return false;
    };

    // Build order priorities
    if (power.lowPower || power.produced - power.consumed < 25) {
      tryAIBuild('power_plant');
    } else if (!owned.has('refinery')) {
      tryAIBuild('refinery');
    } else if (!owned.has('barracks')) {
      tryAIBuild('barracks');
    } else if (!owned.has('war_factory')) {
      tryAIBuild('war_factory');
    } else if (pillboxCount < 2) {
      tryAIBuild('pillbox');
    } else if (!owned.has('tech_lab') && this.aiCredits > 1600) {
      tryAIBuild('tech_lab');
    } else if (owned.has('tech_lab') && towerCount < (diff === 'brutal' ? 2 : 1)) {
      tryAIBuild(towerId);
    }

    // Count AI & player units without filter allocations
    let aiHarvesters = 0;
    const aiCombat: UnitEntity[] = [];
    let aiTotal = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.owner === 'ai') {
        aiTotal++;
        if (u.kind === 'harvester') aiHarvesters++;
        else aiCombat.push(u);
      }
    }

    // Train Harvesters up to 2
    const harvByFaction: Record<FactionId, string> = {
      allied: 'allied_harvester',
      syndicate: 'syn_harvester',
      emerald: 'em_harvester',
      solar: 'sol_harvester',
    };
    const harvId = harvByFaction[this.config.aiFaction];
    if (wf && aiHarvesters < 2 && aiTotal < MAX_UNITS_PER_SIDE && this.aiCredits >= UNIT_DEFS[harvId].cost) {
      this.aiCredits -= UNIT_DEFS[harvId].cost;
      this.spawnUnit(harvId, 'ai', this.config.aiFaction, wf.tx + 1.5, wf.ty + wf.h + 0.8);
      aiTotal++;
    }

    // Tactical Staging Point outside AI base
    const stageX = conyard ? Math.max(8, conyard.tx - 8) : MAP_WIDTH - 14;
    const stageY = conyard ? Math.max(8, Math.min(MAP_HEIGHT - 8, conyard.ty + 2)) : MAP_HEIGHT / 2;

    // Train balanced combat squads + signature mechs tailored to faction
    const maxCap = Math.min(
      MAX_UNITS_PER_SIDE - 3,
      (this.config.aiFaction === 'emerald' ? 5 : 0) +
        (diff === 'brutal' ? 24 : diff === 'standard' ? 16 : 10)
    );

    if (aiCombat.length < maxCap && aiTotal < MAX_UNITS_PER_SIDE) {
      if (wf && this.aiCredits >= 490) {
        const pools: Record<FactionId, { t2: string[]; t3: string[] }> = {
          allied: {
            t2: ['allied_titan', 'allied_wolverine', 'allied_grizzly'],
            t3: ['allied_vindicator', 'allied_prism_strider', 'allied_titan', 'allied_wolverine'],
          },
          syndicate: {
            t2: ['syn_juggernaut', 'syn_scorpion', 'syn_rhino'],
            t3: ['syn_kodiak', 'syn_apocalypse', 'syn_juggernaut', 'syn_scorpion'],
          },
          emerald: {
            t2: ['em_arachnid', 'em_mantis', 'em_viper'],
            t3: ['em_stalker', 'em_behemoth', 'em_arachnid', 'em_mantis'],
          },
          solar: {
            t2: ['sol_centurion', 'sol_valkyrie', 'sol_paladin'],
            t3: ['sol_bastion', 'sol_seraph', 'sol_centurion', 'sol_valkyrie'],
          },
        };
        const pool = owned.has('tech_lab')
          ? pools[this.config.aiFaction].t3
          : pools[this.config.aiFaction].t2;

        const pick = pool[Math.floor(Math.random() * pool.length)];
        const uDef = UNIT_DEFS[pick];
        if (uDef && this.aiCredits >= uDef.cost) {
          this.aiCredits -= uDef.cost;
          const spawned = this.spawnUnit(pick, 'ai', this.config.aiFaction, wf.tx + 1.5, wf.ty + wf.h + 0.8);
          spawned.targetX = stageX + (Math.random() - 0.5) * 4;
          spawned.targetY = stageY + (Math.random() - 0.5) * 4;
          spawned.attackMove = true;
        }
      }
      if (rax && this.aiCredits >= 95 && Math.random() < 0.65) {
        const infPools: Record<FactionId, string[]> = {
          allied: ['allied_gi', 'allied_rocket'],
          syndicate: ['syn_conscript', 'syn_flak'],
          emerald: ['em_skirmisher', 'em_toxin'],
          solar: ['sol_vanguard', 'sol_sniper'],
        };
        const infPool = infPools[this.config.aiFaction];
        const pick = infPool[Math.floor(Math.random() * infPool.length)];
        const uDef = UNIT_DEFS[pick];
        if (uDef && this.aiCredits >= uDef.cost) {
          this.aiCredits -= uDef.cost;
          const spawned = this.spawnUnit(pick, 'ai', this.config.aiFaction, rax.tx + 1, rax.ty + rax.h + 0.8);
          spawned.targetX = stageX + (Math.random() - 0.5) * 4;
          spawned.targetY = stageY + (Math.random() - 0.5) * 4;
          spawned.attackMove = true;
        }
      }
    }

    // Critical-HP heavy mechs pull back toward base/Bastions instead of suiciding
    if (conyard) {
      for (let i = 0; i < aiCombat.length; i++) {
        const u = aiCombat[i];
        if (u.kind === 'mech' && u.hp < u.maxHp * 0.22 && Math.hypot(u.x - conyard.tx, u.y - conyard.ty) > 10) {
          u.targetEntityId = null;
          u.waypoints.length = 0;
          u.targetX = conyard.tx + 1.5;
          u.targetY = conyard.ty + 2.5;
          u.attackMove = false;
        }
      }
    }

    // Active Defense: Intercept raiders threatening ConYard or AI Harvesters
    let threat: UnitEntity | undefined;
    if (conyard) {
      for (let i = 0; i < this.units.length; i++) {
        const pu = this.units[i];
        if (pu.owner === 'player' && Math.hypot(pu.x - conyard.tx, pu.y - conyard.ty) < 14) {
          threat = pu;
          break;
        }
      }
    }
    if (!threat) {
      for (let i = 0; i < this.units.length && !threat; i++) {
        const harv = this.units[i];
        if (harv.owner === 'ai' && harv.kind === 'harvester') {
          for (let j = 0; j < this.units.length; j++) {
            const pu = this.units[j];
            if (pu.owner === 'player' && Math.hypot(pu.x - harv.x, pu.y - harv.y) < 7) {
              threat = pu;
              break;
            }
          }
        }
      }
    }
    if (threat) {
      for (let i = 0; i < aiCombat.length; i++) {
        const u = aiCombat[i];
        if (u.targetX === null && !u.targetEntityId) {
          u.waypoints.length = 0;
          u.targetX = threat.x;
          u.targetY = threat.y;
          u.attackMove = true;
        }
      }
    }

    // Strategic Multi-Prong & Curved Flanking Attack Waves (never blind straight-line rushes)
    const wavePeriod = diff === 'brutal' ? 26 : diff === 'standard' ? 35 : 48;
    if (this.aiWaveTimer >= wavePeriod) {
      this.aiWaveTimer = 0;
      const idleAttackers: UnitEntity[] = [];
      for (let i = 0; i < aiCombat.length; i++) {
        const u = aiCombat[i];
        if (u.targetEntityId === null && (u.targetX === null || Math.hypot(u.x - stageX, u.y - stageY) < 6)) {
          idleAttackers.push(u);
        }
      }
      const minWaveSize = diff === 'casual' ? 3 : 5;
      if (idleAttackers.length >= minWaveSize && playerBlds.length > 0) {
        // Prioritize high-value economy/tech structures first for flankers
        let ecoTarget = playerBlds[0];
        let mainTarget = playerBlds[0];
        for (let i = 0; i < playerBlds.length; i++) {
          const pb = playerBlds[i];
          if (pb.defId === 'refinery' || pb.defId === 'tech_lab' || pb.defId === 'power_plant') {
            ecoTarget = pb;
          }
          if (pb.defId === 'war_factory' || pb.defId === 'conyard') {
            mainTarget = pb;
          }
        }

        const useNorthFlank = Math.random() < 0.5;
        const mainLaneY = useNorthFlank ? 9 : MAP_HEIGHT - 9;
        const flankLaneY = useNorthFlank ? MAP_HEIGHT - 8 : 8;

        for (let i = 0; i < idleAttackers.length; i++) {
          const u = idleAttackers[i];
          const uDef = UNIT_DEFS[u.defId];
          const isFastRaider =
            uDef &&
            (uDef.speed >= 2.8 || u.defId === 'em_stalker' || u.defId === 'allied_vindicator');

          if (isFastRaider) {
            // Fast raiders swing wide around opposite flank to hit economy/backline!
            const tx = ecoTarget.tx + ecoTarget.w / 2 + (Math.random() - 0.5) * 2;
            const ty = ecoTarget.ty + ecoTarget.h / 2 + (Math.random() - 0.5) * 2;
            u.waypoints.length = 0;
            u.targetX = MAP_WIDTH * 0.55;
            u.targetY = flankLaneY;
            u.waypoints.push({ x: Math.max(4, tx + 6), y: flankLaneY });
            u.waypoints.push({ x: tx, y: ty });
            u.attackMove = true;
          } else {
            // Main assault group moves along curved flank route before converging
            const tx = mainTarget.tx + mainTarget.w / 2 + (Math.random() - 0.5) * 2.5;
            const ty = mainTarget.ty + mainTarget.h / 2 + (Math.random() - 0.5) * 2.5;
            u.waypoints.length = 0;
            u.targetX = MAP_WIDTH * 0.52;
            u.targetY = mainLaneY;
            u.waypoints.push({ x: Math.max(6, tx + 8), y: mainLaneY });
            u.waypoints.push({ x: tx, y: ty });
            u.attackMove = true;
          }
        }
      }
    }
  }

  private checkWinLoss() {
    const playerHasBuildings = this.buildings.some((b) => b.owner === 'player');
    const aiHasBuildings = this.buildings.some((b) => b.owner === 'ai');

    if (!aiHasBuildings) {
      this.winner = 'player';
      this.phase = 'GAME_OVER';
      sound.victory();
    } else if (!playerHasBuildings) {
      this.winner = 'ai';
      this.phase = 'GAME_OVER';
      sound.defeat();
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const power = this.getPowerState('player');
    const owned = Array.from(this.getOwnedBuildingDefs('player'));

    const queuedCounts: Record<BuildCategory, Record<string, number>> = {
      structures: {},
      defenses: {},
      infantry: {},
      vehicles: {},
    };
    (['structures', 'defenses', 'infantry', 'vehicles'] as BuildCategory[]).forEach((cat) => {
      const cur = this.activeQueue[cat];
      if (cur) queuedCounts[cat][cur.defId] = (queuedCounts[cat][cur.defId] || 0) + 1;
      for (const id of this.pendingQueues[cat]) {
        queuedCounts[cat][id] = (queuedCounts[cat][id] || 0) + 1;
      }
    });

    const selectedUnits = this.units
      .filter((u) => this.selectedUnitIds.has(u.id))
      .slice(0, 12)
      .map((u) => {
        const def = UNIT_DEFS[u.defId];
        return {
          id: u.id,
          defId: u.defId,
          name: def.name,
          hp: Math.ceil(u.hp),
          maxHp: u.maxHp,
          rank: u.rank,
          kind: u.kind,
          oreCarried: u.kind === 'harvester' ? Math.round(u.oreCarried) : undefined,
          harvesterCapacity: def.harvesterCapacity,
        };
      });

    let selectedBuilding: HudSnapshot['selectedBuilding'] = null;
    if (this.selectedBuildingId) {
      const b = this.buildings.find((x) => x.id === this.selectedBuildingId);
      if (b) {
        const def = BUILDING_DEFS[b.defId];
        selectedBuilding = {
          id: b.id,
          defId: b.defId,
          name: def.name,
          hp: Math.ceil(b.hp),
          maxHp: b.maxHp,
          repairing: b.repairing,
          powerDelta: def.powerDelta,
        };
      }
    }

    return {
      phase: this.phase,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      credits: Math.floor(this.playerCredits),
      powerProduced: power.produced,
      powerConsumed: power.consumed,
      lowPower: power.lowPower,
      playerFaction: this.config.playerFaction,
      aiFaction: this.config.aiFaction,
      ownedBuildingDefs: owned,
      activeQueue: {
        structures: this.activeQueue.structures ? { ...this.activeQueue.structures } : null,
        defenses: this.activeQueue.defenses ? { ...this.activeQueue.defenses } : null,
        infantry: this.activeQueue.infantry ? { ...this.activeQueue.infantry } : null,
        vehicles: this.activeQueue.vehicles ? { ...this.activeQueue.vehicles } : null,
      },
      queuedCounts,
      placementDefId: this.placementDefId,
      commandMode: this.commandMode,
      selectedUnits,
      selectedBuilding,
      stats: { ...this.stats },
      winner: this.winner,
      bannerMessage: this.bannerMessage,
      debug: { ...this.debug },
    };
  }

  // === SANDBOX / DEBUG CONTROLS ===
  public toggleDebugEnabled() {
    this.debug.enabled = !this.debug.enabled;
    if (this.debug.enabled) {
      this.debug.unlimitedCredits = true;
      this.debug.noFogOfWar = true;
      this.debug.instantBuild = true;
      this.debug.unlimitedPower = true;
      this.playerCredits = Math.max(this.playerCredits, 99999);
      this.updateFog();
      this.showBanner('Sandbox Debug Mode enabled.');
    } else {
      this.debug.unlimitedCredits = false;
      this.debug.noFogOfWar = false;
      this.debug.instantBuild = false;
      this.debug.unlimitedPower = false;
      this.debug.godMode = false;
      this.updateFog();
      this.showBanner('Sandbox Debug Mode disabled.');
    }
  }

  public setDebugFlag(key: keyof Omit<DebugOptions, 'enabled'>, value: boolean) {
    this.debug.enabled = true;
    this.debug[key] = value;
    if (key === 'unlimitedCredits' && value && this.playerCredits < 99999) {
      this.playerCredits = 99999;
    }
    if (key === 'noFogOfWar') {
      this.updateFog();
    }
  }

  public debugAddCredits(amount: number) {
    this.playerCredits += amount;
    sound.unitReady();
  }

  public debugRefillOre() {
    for (let i = 0; i < this.ore.length; i++) {
      if (this.initialOreMask[i] && this.buildingGrid[i] === 0) {
        this.ore[i] = 600;
      }
    }
    this.rebuildOreCanvas(true);
    this.showBanner('All ore fields replenished to maximum.');
  }

  public debugSpawnUnit(defId: string) {
    let playerCount = 0;
    for (let i = 0; i < this.units.length; i++) {
      if (this.units[i].owner === 'player') playerCount++;
    }
    if (playerCount >= MAX_SANDBOX_UNITS) {
      this.showBanner(`Sandbox unit cap (${MAX_SANDBOX_UNITS}) reached to protect browser RAM.`);
      return;
    }
    const def = UNIT_DEFS[defId];
    if (!def) return;
    const cy = this.buildings.find((b) => b.owner === 'player') || null;
    const sx = cy ? Math.min(MAP_WIDTH - 2, cy.tx + cy.w + 1 + (Math.random() - 0.5) * 2) : (this.camX + this.viewWorldW / 2) / TILE_PX;
    const sy = cy ? Math.min(MAP_HEIGHT - 2, cy.ty + cy.h + 1 + (Math.random() - 0.5) * 2) : (this.camY + this.viewWorldH / 2) / TILE_PX;
    const u = this.spawnUnit(defId, 'player', def.faction, sx, sy);
    this.stats.unitsBuilt++;
    if (u.kind === 'mech') this.stats.mechsBuilt++;
    sound.unitReady();
  }

  public debugSpawnEnemyTestWave() {
    const aiCy = this.buildings.find((b) => b.owner === 'ai');
    const pCy = this.buildings.find((b) => b.owner === 'player');
    if (!aiCy || !pCy) return;
    const factionUnits = getFactionUnits(this.config.aiFaction).filter((u) => u.kind === 'mech' || u.kind === 'tank');
    for (let i = 0; i < 4; i++) {
      const pick = factionUnits[Math.floor(Math.random() * factionUnits.length)];
      if (!pick) continue;
      const u = this.spawnUnit(pick.id, 'ai', this.config.aiFaction, aiCy.tx + 1.5 + i * 0.8, aiCy.ty + aiCy.h + 1.2);
      u.targetX = pCy.tx + 1.5;
      u.targetY = pCy.ty + 1.5;
      u.attackMove = true;
    }
    this.showBanner('Enemy armor & mech test wave incoming.');
  }

  public getAvailableFactionCatalog() {
    return {
      buildings: getFactionBuildings(this.config.playerFaction),
      units: getFactionUnits(this.config.playerFaction),
    };
  }
}

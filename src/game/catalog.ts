import { BuildingDef, FactionId, MapId, TileType, UnitDef } from './types';

export const MAP_WIDTH = 64;
export const MAP_HEIGHT = 48;
export const TILE_PX = 16; // 16x16 logical pixel tiles -> super crisp & fast

export const BUILDING_DEFS: Record<string, BuildingDef> = {
  conyard: {
    id: 'conyard',
    faction: 'both',
    category: 'structures',
    name: 'Construction Yard',
    shortName: 'ConYard',
    cost: 2500,
    buildTime: 15,
    maxHp: 2200,
    widthTiles: 3,
    heightTiles: 3,
    powerDelta: 20,
    sight: 8,
    requires: [],
    isConyard: true,
    description: 'Core command hub. Enables base construction.',
  },
  power_plant: {
    id: 'power_plant',
    faction: 'both',
    category: 'structures',
    name: 'Power Plant',
    shortName: 'Power',
    cost: 400,
    buildTime: 4.5,
    maxHp: 750,
    widthTiles: 2,
    heightTiles: 2,
    powerDelta: 100,
    sight: 5,
    requires: ['conyard'],
    description: 'Generates +100 Power for factories and defenses.',
  },
  refinery: {
    id: 'refinery',
    faction: 'both',
    category: 'structures',
    name: 'Ore Refinery',
    shortName: 'Refinery',
    cost: 1100,
    buildTime: 8,
    maxHp: 1100,
    widthTiles: 3,
    heightTiles: 2,
    powerDelta: -30,
    sight: 6,
    requires: ['conyard', 'power_plant'],
    providesHarvester: true,
    isRefinery: true,
    description: 'Processes ore into Credits. Includes 1 free Harvester.',
  },
  barracks: {
    id: 'barracks',
    faction: 'both',
    category: 'structures',
    name: 'Barracks',
    shortName: 'Barracks',
    cost: 500,
    buildTime: 5,
    maxHp: 800,
    widthTiles: 2,
    heightTiles: 2,
    powerDelta: -20,
    sight: 6,
    requires: ['conyard', 'power_plant'],
    description: 'Trains rifle and anti-armor infantry squads.',
  },
  war_factory: {
    id: 'war_factory',
    faction: 'both',
    category: 'structures',
    name: 'War Factory',
    shortName: 'War Fact.',
    cost: 1400,
    buildTime: 9.5,
    maxHp: 1400,
    widthTiles: 3,
    heightTiles: 2,
    powerDelta: -45,
    sight: 6,
    requires: ['conyard', 'refinery', 'barracks'],
    description: 'Constructs battle tanks, harvesters, and combat mechs.',
  },
  tech_lab: {
    id: 'tech_lab',
    faction: 'both',
    category: 'structures',
    name: 'Battle Lab',
    shortName: 'Tech Lab',
    cost: 1600,
    buildTime: 10,
    maxHp: 950,
    widthTiles: 2,
    heightTiles: 2,
    powerDelta: -60,
    sight: 7,
    requires: ['conyard', 'war_factory'],
    description: 'Unlocks Tier-3 Siege Mechs and advanced base towers.',
  },
  pillbox: {
    id: 'pillbox',
    faction: 'both',
    category: 'defenses',
    name: 'Sentry Pillbox',
    shortName: 'Pillbox',
    cost: 450,
    buildTime: 4,
    maxHp: 650,
    widthTiles: 1,
    heightTiles: 1,
    powerDelta: 0,
    sight: 7,
    requires: ['conyard', 'barracks'],
    weapon: {
      kind: 'autocannon',
      damage: 24,
      range: 6.2,
      cooldown: 0.48,
      splash: 0,
      requiresPower: false,
    },
    description: 'Armored twin-MG bunker. Works even at Low Power.',
  },
  prism_tower: {
    id: 'prism_tower',
    faction: 'allied',
    category: 'defenses',
    name: 'Prism Tower',
    shortName: 'Prism Twr',
    cost: 1100,
    buildTime: 7.5,
    maxHp: 800,
    widthTiles: 1,
    heightTiles: 2,
    powerDelta: -65,
    sight: 8,
    requires: ['conyard', 'tech_lab'],
    weapon: {
      kind: 'prism',
      damage: 140,
      range: 8.2,
      cooldown: 1.9,
      splash: 0.5,
      requiresPower: true,
    },
    description: 'High-energy laser tower. Cuts through heavy armor & mechs.',
  },
  tesla_coil: {
    id: 'tesla_coil',
    faction: 'syndicate',
    category: 'defenses',
    name: 'Tesla Coil',
    shortName: 'Tesla Coil',
    cost: 1100,
    buildTime: 7.5,
    maxHp: 850,
    widthTiles: 1,
    heightTiles: 2,
    powerDelta: -65,
    sight: 8,
    requires: ['conyard', 'tech_lab'],
    weapon: {
      kind: 'tesla',
      damage: 155,
      range: 7.5,
      cooldown: 2.0,
      splash: 0.7,
      requiresPower: true,
    },
    description: 'Discharges lethal lightning arcs. Requires stable power.',
  },
  acid_spire: {
    id: 'acid_spire',
    faction: 'emerald',
    category: 'defenses',
    name: 'Acid Mortar Spire',
    shortName: 'Acid Spire',
    cost: 850,
    buildTime: 6.0,
    maxHp: 780,
    widthTiles: 1,
    heightTiles: 2,
    powerDelta: -40,
    sight: 8,
    requires: ['conyard', 'tech_lab'],
    weapon: {
      kind: 'acid',
      damage: 95,
      range: 7.8,
      cooldown: 1.5,
      splash: 1.4,
      requiresPower: true,
    },
    description: 'Launches corrosive bio-acid globs with wide splash damage.',
  },
  solar_obelisk: {
    id: 'solar_obelisk',
    faction: 'solar',
    category: 'defenses',
    name: 'Solar Obelisk',
    shortName: 'Obelisk',
    cost: 1250,
    buildTime: 8.5,
    maxHp: 980,
    widthTiles: 1,
    heightTiles: 2,
    powerDelta: -75,
    sight: 8.5,
    requires: ['conyard', 'tech_lab'],
    weapon: {
      kind: 'railgun',
      damage: 190,
      range: 8.8,
      cooldown: 2.1,
      splash: 0.4,
      requiresPower: true,
    },
    description: 'Heavy orbital-capacitor rail turret with extreme range and punch.',
  },
};

export const UNIT_DEFS: Record<string, UnitDef> = {
  // === ALLIED COALITION ===
  allied_gi: {
    id: 'allied_gi',
    faction: 'allied',
    kind: 'infantry',
    name: 'Rifle GI',
    shortName: 'Rifle GI',
    cost: 150,
    buildTime: 2.2,
    maxHp: 110,
    speed: 2.1,
    sight: 5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'bullet',
      damage: 14,
      range: 4.2,
      cooldown: 0.55,
      splash: 0,
      antiInfantryBonus: 1.35,
      antiArmorBonus: 0.45,
    },
    description: 'Versatile rifleman. Strong against infantry.',
  },
  allied_rocket: {
    id: 'allied_rocket',
    faction: 'allied',
    kind: 'infantry',
    name: 'Rocket Trooper',
    shortName: 'Rocket',
    cost: 280,
    buildTime: 3.0,
    maxHp: 120,
    speed: 1.9,
    sight: 5.5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'rocket',
      damage: 38,
      range: 5.6,
      cooldown: 1.45,
      splash: 0.5,
      antiArmorBonus: 1.4,
      antiInfantryBonus: 0.65,
    },
    description: 'Anti-armor missile infantry. Counters tanks and mechs.',
  },
  allied_harvester: {
    id: 'allied_harvester',
    faction: 'allied',
    kind: 'harvester',
    name: 'Ore Miner',
    shortName: 'Miner',
    cost: 850,
    buildTime: 6.5,
    maxHp: 750,
    speed: 2.0,
    sight: 5,
    requires: 'war_factory',
    crushesInfantry: true,
    harvesterCapacity: 500,
    weapon: {
      kind: 'none',
      damage: 0,
      range: 0,
      cooldown: 1,
      splash: 0,
    },
    description: 'Collects Ore crystals and delivers them to Refineries.',
  },
  allied_grizzly: {
    id: 'allied_grizzly',
    faction: 'allied',
    kind: 'tank',
    name: 'Grizzly Tank',
    shortName: 'Grizzly',
    cost: 650,
    buildTime: 5.2,
    maxHp: 460,
    speed: 2.65,
    sight: 6,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'cannon',
      damage: 65,
      range: 5.5,
      cooldown: 1.4,
      splash: 0.4,
      antiArmorBonus: 1.15,
    },
    description: 'Fast main battle tank with reliable 105mm turret.',
  },
  allied_wolverine: {
    id: 'allied_wolverine',
    faction: 'allied',
    kind: 'mech',
    name: 'Wolverine Walker',
    shortName: 'Wolverine',
    cost: 550,
    buildTime: 4.8,
    maxHp: 390,
    speed: 3.1,
    sight: 6.5,
    requires: 'war_factory',
    weapon: {
      kind: 'autocannon',
      damage: 20,
      range: 5.4,
      cooldown: 0.8,
      splash: 0.25,
      burst: 3,
      antiInfantryBonus: 1.6,
      antiArmorBonus: 0.85,
    },
    description: 'Agile bipedal recon mech with twin rotary autocannons.',
  },
  allied_titan: {
    id: 'allied_titan',
    faction: 'allied',
    kind: 'mech',
    name: 'Titan Mk.II Mech',
    shortName: 'Titan II',
    cost: 1050,
    buildTime: 7.5,
    maxHp: 820,
    speed: 1.95,
    sight: 6.5,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'cannon',
      damage: 110,
      range: 6.4,
      cooldown: 1.75,
      splash: 0.7,
      antiArmorBonus: 1.3,
    },
    description: 'Heavy bipedal assault walker. Crushes infantry underfoot.',
  },
  allied_prism_strider: {
    id: 'allied_prism_strider',
    faction: 'allied',
    kind: 'mech',
    name: 'Prism Strider',
    shortName: 'Prism Mech',
    cost: 1550,
    buildTime: 10,
    maxHp: 740,
    speed: 1.85,
    sight: 7.5,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    weapon: {
      kind: 'prism',
      damage: 175,
      range: 8.2,
      cooldown: 2.35,
      splash: 0.9,
      antiArmorBonus: 1.35,
    },
    description: 'Tier-3 siege mech firing long-range refracting prism beams.',
  },
  allied_vindicator: {
    id: 'allied_vindicator',
    faction: 'allied',
    kind: 'mech',
    name: 'Vindicator Omni-Mech',
    shortName: 'Vindicator',
    cost: 1320,
    buildTime: 9.2,
    maxHp: 980,
    speed: 2.55,
    sight: 7.5,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    shieldRegen: 4,
    weapon: {
      kind: 'autocannon',
      damage: 46,
      range: 6.8,
      cooldown: 1.15,
      splash: 0.45,
      burst: 3,
      antiArmorBonus: 1.25,
      antiInfantryBonus: 1.35,
    },
    description: 'All-rounder Tier-3 mech blending speed, armor, and high-velocity 3-round bursts.',
  },

  // === IRON SYNDICATE ===
  syn_conscript: {
    id: 'syn_conscript',
    faction: 'syndicate',
    kind: 'infantry',
    name: 'Conscript',
    shortName: 'Conscript',
    cost: 120,
    buildTime: 1.9,
    maxHp: 105,
    speed: 2.15,
    sight: 5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'bullet',
      damage: 12,
      range: 4.0,
      cooldown: 0.5,
      splash: 0,
      antiInfantryBonus: 1.3,
      antiArmorBonus: 0.4,
    },
    description: 'Low-cost assault trooper. Effective in numbers.',
  },
  syn_flak: {
    id: 'syn_flak',
    faction: 'syndicate',
    kind: 'infantry',
    name: 'Flak Trooper',
    shortName: 'Flak Trp.',
    cost: 290,
    buildTime: 3.1,
    maxHp: 135,
    speed: 1.85,
    sight: 5.5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'flak',
      damage: 34,
      range: 5.3,
      cooldown: 1.3,
      splash: 0.8,
      antiArmorBonus: 1.3,
      antiInfantryBonus: 1.0,
    },
    description: 'Armored flak cannon specialist with explosive shrapnel.',
  },
  syn_harvester: {
    id: 'syn_harvester',
    faction: 'syndicate',
    kind: 'harvester',
    name: 'War Miner',
    shortName: 'War Miner',
    cost: 900,
    buildTime: 6.8,
    maxHp: 900,
    speed: 1.85,
    sight: 5,
    requires: 'war_factory',
    crushesInfantry: true,
    harvesterCapacity: 500,
    weapon: {
      kind: 'autocannon',
      damage: 16,
      range: 3.8,
      cooldown: 0.9,
      splash: 0,
      antiInfantryBonus: 1.4,
    },
    description: 'Armored ore miner equipped with a self-defense gun.',
  },
  syn_rhino: {
    id: 'syn_rhino',
    faction: 'syndicate',
    kind: 'tank',
    name: 'Rhino Heavy Tank',
    shortName: 'Rhino',
    cost: 750,
    buildTime: 5.8,
    maxHp: 580,
    speed: 2.3,
    sight: 6,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'cannon',
      damage: 82,
      range: 5.6,
      cooldown: 1.6,
      splash: 0.5,
      antiArmorBonus: 1.2,
    },
    description: 'Thick-plated battle tank with high-caliber 120mm gun.',
  },
  syn_scorpion: {
    id: 'syn_scorpion',
    faction: 'syndicate',
    kind: 'mech',
    name: 'Scorpion Rail-Mech',
    shortName: 'Scorpion',
    cost: 600,
    buildTime: 5.0,
    maxHp: 440,
    speed: 2.95,
    sight: 6.5,
    requires: 'war_factory',
    weapon: {
      kind: 'tesla',
      damage: 48,
      range: 5.2,
      cooldown: 1.15,
      splash: 0.3,
      antiArmorBonus: 1.15,
    },
    description: 'Fast striker mech armed with a short-arc capacitor zapper.',
  },
  syn_juggernaut: {
    id: 'syn_juggernaut',
    faction: 'syndicate',
    kind: 'mech',
    name: 'Juggernaut Mech',
    shortName: 'Juggernaut',
    cost: 1150,
    buildTime: 8.0,
    maxHp: 850,
    speed: 1.75,
    sight: 7,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'mortar',
      damage: 118,
      range: 8.4,
      cooldown: 2.4,
      splash: 1.5,
      antiArmorBonus: 1.1,
      antiInfantryBonus: 1.35,
    },
    description: 'Long-range artillery mech firing high-explosive shells.',
  },
  syn_apocalypse: {
    id: 'syn_apocalypse',
    faction: 'syndicate',
    kind: 'mech',
    name: 'Apocalypse Mech',
    shortName: 'Apocalypse',
    cost: 1750,
    buildTime: 11.2,
    maxHp: 1280,
    speed: 1.55,
    sight: 7,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    weapon: {
      kind: 'cannon',
      damage: 88,
      range: 6.5,
      cooldown: 1.65,
      splash: 0.9,
      burst: 2,
      antiArmorBonus: 1.35,
    },
    description: 'Colossal Tier-3 dreadnought mech with dual siege cannons.',
  },
  syn_kodiak: {
    id: 'syn_kodiak',
    faction: 'syndicate',
    kind: 'mech',
    name: 'Kodiak Siege-Mech',
    shortName: 'Kodiak',
    cost: 1380,
    buildTime: 9.8,
    maxHp: 1340,
    speed: 1.55,
    sight: 7.5,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    weapon: {
      kind: 'mortar',
      damage: 155,
      range: 7.8,
      cooldown: 1.85,
      splash: 1.6,
      antiArmorBonus: 1.35,
      antiInfantryBonus: 1.35,
    },
    description: 'Heavy bunker-buster siege mech engineered to shatter shielded phalanxes.',
  },

  // === EMERALD SWARM (Bio-Cybernetic Pact: Speed, Corrosive Splash, Arachnid Mechs) ===
  em_skirmisher: {
    id: 'em_skirmisher',
    faction: 'emerald',
    kind: 'infantry',
    name: 'Swarm Runner',
    shortName: 'Runner',
    cost: 95,
    buildTime: 1.5,
    maxHp: 85,
    speed: 2.75,
    sight: 5.5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'bullet',
      damage: 11,
      range: 3.8,
      cooldown: 0.42,
      splash: 0,
      antiInfantryBonus: 1.4,
      antiArmorBonus: 0.45,
    },
    description: 'Ultra-fast, low-cost raider built to overwhelm in packs.',
  },
  em_toxin: {
    id: 'em_toxin',
    faction: 'emerald',
    kind: 'infantry',
    name: 'Toxin Sprayer',
    shortName: 'Toxin Trp.',
    cost: 240,
    buildTime: 2.6,
    maxHp: 115,
    speed: 2.25,
    sight: 5,
    requires: 'barracks',
    canBeCrushed: true,
    weapon: {
      kind: 'acid',
      damage: 28,
      range: 4.5,
      cooldown: 1.0,
      splash: 1.0,
      antiInfantryBonus: 1.45,
      antiArmorBonus: 1.15,
    },
    description: 'Corrosive sprayer whose acid splashes armor and infantry alike.',
  },
  em_harvester: {
    id: 'em_harvester',
    faction: 'emerald',
    kind: 'harvester',
    name: 'Forager Drone',
    shortName: 'Forager',
    cost: 760,
    buildTime: 5.5,
    maxHp: 640,
    speed: 2.55,
    sight: 5.5,
    requires: 'war_factory',
    crushesInfantry: true,
    harvesterCapacity: 450,
    weapon: {
      kind: 'none',
      damage: 0,
      range: 0,
      cooldown: 1,
      splash: 0,
    },
    description: 'High-speed lightweight ore collector.',
  },
  em_viper: {
    id: 'em_viper',
    faction: 'emerald',
    kind: 'tank',
    name: 'Viper Recon Tank',
    shortName: 'Viper',
    cost: 520,
    buildTime: 4.2,
    maxHp: 350,
    speed: 3.5,
    sight: 6.5,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'autocannon',
      damage: 24,
      range: 5.2,
      cooldown: 0.72,
      splash: 0.3,
      burst: 2,
      antiInfantryBonus: 1.4,
    },
    description: 'Blistering-fast ambush vehicle for hit-and-run flanks.',
  },
  em_mantis: {
    id: 'em_mantis',
    faction: 'emerald',
    kind: 'mech',
    name: 'Mantis Stalker',
    shortName: 'Mantis',
    cost: 490,
    buildTime: 4.2,
    maxHp: 340,
    speed: 3.35,
    sight: 6.5,
    requires: 'war_factory',
    weapon: {
      kind: 'acid',
      damage: 32,
      range: 5.0,
      cooldown: 0.85,
      splash: 0.65,
      antiInfantryBonus: 1.5,
      antiArmorBonus: 1.05,
    },
    description: 'Swift mantis-limbed walker that sprays corrosive bursts.',
  },
  em_arachnid: {
    id: 'em_arachnid',
    faction: 'emerald',
    kind: 'mech',
    name: 'Arachnid Strider',
    shortName: 'Arachnid',
    cost: 920,
    buildTime: 6.8,
    maxHp: 690,
    speed: 2.45,
    sight: 6.5,
    requires: 'war_factory',
    crushesInfantry: true,
    weapon: {
      kind: 'rocket',
      damage: 44,
      range: 6.3,
      cooldown: 1.35,
      splash: 0.8,
      burst: 2,
      antiArmorBonus: 1.35,
    },
    description: 'Quad-legged spider mech firing twin venom rocket salvos.',
  },
  em_behemoth: {
    id: 'em_behemoth',
    faction: 'emerald',
    kind: 'mech',
    name: 'Hive Behemoth',
    shortName: 'Behemoth',
    cost: 1420,
    buildTime: 9.0,
    maxHp: 980,
    speed: 2.25,
    sight: 7,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    weapon: {
      kind: 'acid',
      damage: 78,
      range: 6.8,
      cooldown: 1.35,
      splash: 1.4,
      burst: 2,
      antiArmorBonus: 1.25,
      antiInfantryBonus: 1.45,
    },
    description: 'Tier-3 fast siege spider-mech saturating zones in toxic splash.',
  },
  em_stalker: {
    id: 'em_stalker',
    faction: 'emerald',
    kind: 'mech',
    name: 'Crimson Stalker',
    shortName: 'Stalker',
    cost: 1180,
    buildTime: 8.2,
    maxHp: 620,
    speed: 4.35,
    sight: 8.5,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    weapon: {
      kind: 'railgun',
      damage: 85,
      range: 7.4,
      cooldown: 1.15,
      splash: 0.25,
      burst: 2,
      antiArmorBonus: 1.35,
      antiInfantryBonus: 1.25,
    },
    description: 'Ultra-agile quad-limb ace hunter with pinpoint twin rail-needle bursts.',
  },

  // === SOLAR VANGUARD (Aegis Phalanx: Shielded Units, Long-Range Railguns, Winged Mechs) ===
  sol_vanguard: {
    id: 'sol_vanguard',
    faction: 'solar',
    kind: 'infantry',
    name: 'Aegis Trooper',
    shortName: 'Aegis Trp.',
    cost: 190,
    buildTime: 2.5,
    maxHp: 155,
    speed: 1.95,
    sight: 5.5,
    requires: 'barracks',
    canBeCrushed: true,
    shieldRegen: 3.5,
    weapon: {
      kind: 'bullet',
      damage: 16,
      range: 4.6,
      cooldown: 0.55,
      splash: 0,
      burst: 2,
      antiInfantryBonus: 1.3,
      antiArmorBonus: 0.6,
    },
    description: 'Heavy shielded infantry with self-recharging micro-barriers.',
  },
  sol_sniper: {
    id: 'sol_sniper',
    faction: 'solar',
    kind: 'infantry',
    name: 'Rail Marksman',
    shortName: 'Rail Snip.',
    cost: 340,
    buildTime: 3.4,
    maxHp: 135,
    speed: 1.85,
    sight: 7,
    requires: 'barracks',
    canBeCrushed: true,
    shieldRegen: 3,
    weapon: {
      kind: 'railgun',
      damage: 58,
      range: 7.2,
      cooldown: 1.75,
      splash: 0,
      antiArmorBonus: 1.35,
      antiInfantryBonus: 1.25,
    },
    description: 'Long-range rail-rifle specialist punching through armor.',
  },
  sol_harvester: {
    id: 'sol_harvester',
    faction: 'solar',
    kind: 'harvester',
    name: 'Aegis Hauler',
    shortName: 'Hauler',
    cost: 950,
    buildTime: 7.0,
    maxHp: 980,
    speed: 1.9,
    sight: 5.5,
    requires: 'war_factory',
    crushesInfantry: true,
    harvesterCapacity: 620,
    shieldRegen: 8,
    weapon: {
      kind: 'none',
      damage: 0,
      range: 0,
      cooldown: 1,
      splash: 0,
    },
    description: 'Shield-regenerating heavy ore hauler with extra cargo hold.',
  },
  sol_paladin: {
    id: 'sol_paladin',
    faction: 'solar',
    kind: 'tank',
    name: 'Paladin Hover-Tank',
    shortName: 'Paladin',
    cost: 820,
    buildTime: 6.0,
    maxHp: 600,
    speed: 2.5,
    sight: 6.5,
    requires: 'war_factory',
    crushesInfantry: true,
    shieldRegen: 9,
    weapon: {
      kind: 'railgun',
      damage: 88,
      range: 6.3,
      cooldown: 1.55,
      splash: 0.3,
      antiArmorBonus: 1.3,
    },
    description: 'Self-repairing hover battle tank armed with a kinetic railcannon.',
  },
  sol_valkyrie: {
    id: 'sol_valkyrie',
    faction: 'solar',
    kind: 'mech',
    name: 'Valkyrie Jump-Mech',
    shortName: 'Valkyrie',
    cost: 680,
    buildTime: 5.2,
    maxHp: 460,
    speed: 2.9,
    sight: 7,
    requires: 'war_factory',
    shieldRegen: 8,
    weapon: {
      kind: 'railgun',
      damage: 36,
      range: 6.0,
      cooldown: 1.05,
      splash: 0,
      burst: 2,
      antiInfantryBonus: 1.3,
      antiArmorBonus: 1.15,
    },
    description: 'Winged thruster mech firing twin rapid rail-repeaters.',
  },
  sol_centurion: {
    id: 'sol_centurion',
    faction: 'solar',
    kind: 'mech',
    name: 'Centurion Aegis',
    shortName: 'Centurion',
    cost: 1220,
    buildTime: 8.2,
    maxHp: 980,
    speed: 1.85,
    sight: 6.8,
    requires: 'war_factory',
    crushesInfantry: true,
    shieldRegen: 14,
    weapon: {
      kind: 'railgun',
      damage: 135,
      range: 7.2,
      cooldown: 1.9,
      splash: 0.5,
      antiArmorBonus: 1.4,
    },
    description: 'Heavy phalanx mech with thick recharging energy shields.',
  },
  sol_seraph: {
    id: 'sol_seraph',
    faction: 'solar',
    kind: 'mech',
    name: 'Seraph Rail-Titan',
    shortName: 'Seraph',
    cost: 1850,
    buildTime: 11.5,
    maxHp: 1180,
    speed: 1.75,
    sight: 8.0,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    shieldRegen: 18,
    weapon: {
      kind: 'railgun',
      damage: 235,
      range: 9.0,
      cooldown: 2.45,
      splash: 0.85,
      antiArmorBonus: 1.5,
    },
    description: 'Tier-3 golden-winged colossus sniping targets across the battlefield.',
  },
  sol_bastion: {
    id: 'sol_bastion',
    faction: 'solar',
    kind: 'mech',
    name: 'Bastion Support-Mech',
    shortName: 'Bastion',
    cost: 1250,
    buildTime: 9.0,
    maxHp: 1120,
    speed: 1.7,
    sight: 7.2,
    requires: 'war_factory',
    techRequired: 'tech_lab',
    crushesInfantry: true,
    shieldRegen: 22,
    healAuraRadius: 4.5,
    healAuraRate: 24,
    weapon: {
      kind: 'railgun',
      damage: 42,
      range: 5.5,
      cooldown: 1.2,
      splash: 0,
      antiArmorBonus: 1.1,
      antiInfantryBonus: 1.2,
    },
    description: 'Defensive guardian mech with heavy shields and a nanite repair aura for nearby mechs.',
  },
};

export interface FactionPhilosophy {
  id: FactionId;
  title: string;
  doctrine: string;
  accentText: string;
  borderClass: string;
  bgClass: string;
  mechs: string[];
  summary: string;
}

export const FACTION_PHILOSOPHIES: Record<FactionId, FactionPhilosophy> = {
  allied: {
    id: 'allied',
    title: 'Allied Coalition',
    doctrine: 'Prism Optics & Balanced Mobility',
    accentText: 'text-sky-400',
    borderClass: 'border-sky-500',
    bgClass: 'bg-sky-950/45',
    mechs: ['allied_wolverine', 'allied_titan', 'allied_vindicator', 'allied_prism_strider'],
    summary: 'Precision laser beams, versatile medium tanks, and balanced bipedal assault walkers.',
  },
  syndicate: {
    id: 'syndicate',
    title: 'Iron Syndicate',
    doctrine: 'Heavy Siege & Tesla Attrition',
    accentText: 'text-red-400',
    borderClass: 'border-red-500',
    bgClass: 'bg-red-950/45',
    mechs: ['syn_scorpion', 'syn_juggernaut', 'syn_kodiak', 'syn_apocalypse'],
    summary: 'Brute-force armor, heavy siege artillery, Tesla coils, and colossal dual-cannon dreadnoughts.',
  },
  emerald: {
    id: 'emerald',
    title: 'Emerald Swarm',
    doctrine: 'Speed, Acid Splash & Spider Mechs',
    accentText: 'text-emerald-400',
    borderClass: 'border-emerald-500',
    bgClass: 'bg-emerald-950/45',
    mechs: ['em_mantis', 'em_arachnid', 'em_stalker', 'em_behemoth'],
    summary: 'Low-cost high-speed packs, precision ambush hunters, and agile multi-legged arachnid mechs.',
  },
  solar: {
    id: 'solar',
    title: 'Solar Vanguard',
    doctrine: 'Regen Shields & Long-Range Railguns',
    accentText: 'text-amber-300',
    borderClass: 'border-amber-400',
    bgClass: 'bg-amber-950/40',
    mechs: ['sol_valkyrie', 'sol_centurion', 'sol_bastion', 'sol_seraph'],
    summary: 'Elite shielded phalanx units, mobile repair guardians, and piercing railguns.',
  },
};

const FACTION_BLD_CACHE: Partial<Record<FactionId, BuildingDef[]>> = {};
const FACTION_UNIT_CACHE: Partial<Record<FactionId, UnitDef[]>> = {};

export function getFactionBuildings(faction: FactionId): BuildingDef[] {
  let cached = FACTION_BLD_CACHE[faction];
  if (!cached) {
    cached = Object.values(BUILDING_DEFS).filter(
      (b) => !b.isConyard && (b.faction === 'both' || b.faction === faction)
    );
    FACTION_BLD_CACHE[faction] = cached;
  }
  return cached;
}

export function getFactionUnits(faction: FactionId): UnitDef[] {
  let cached = FACTION_UNIT_CACHE[faction];
  if (!cached) {
    cached = Object.values(UNIT_DEFS).filter((u) => u.faction === faction);
    FACTION_UNIT_CACHE[faction] = cached;
  }
  return cached;
}

export interface GeneratedMap {
  id: MapId;
  name: string;
  description: string;
  tiles: TileType[];
  ore: Uint16Array; // 0..600 ore per tile
  playerStart: { tx: number; ty: number };
  aiStart: { tx: number; ty: number };
}

export const MAP_METADATA: Array<{ id: MapId; name: string; description: string }> = [
  {
    id: 'twin_valleys',
    name: 'Twin Valleys',
    description: 'Balanced 64x48 frontier with twin central ore fields and flank ridges.',
  },
  {
    id: 'ore_basin',
    name: 'Shattered Basin',
    description: 'Rich central ore crater surrounded by rock mesas for fierce mech brawls.',
  },
  {
    id: 'iron_bridge',
    name: 'Iron Crossing',
    description: 'River divide with two fortified concrete bridges and rich corner deposits.',
  },
];

function paintCircle(
  tiles: TileType[],
  cx: number,
  cy: number,
  r: number,
  type: TileType
) {
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(MAP_HEIGHT - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(MAP_WIDTH - 1, Math.ceil(cx + r)); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) {
        tiles[y * MAP_WIDTH + x] = type;
      }
    }
  }
}

function paintOrePatch(ore: Uint16Array, tiles: TileType[], cx: number, cy: number, r: number, amount: number) {
  for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(MAP_HEIGHT - 2, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(1, Math.floor(cx - r)); x <= Math.min(MAP_WIDTH - 2, Math.ceil(cx + r)); x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= r) {
        const idx = y * MAP_WIDTH + x;
        if (tiles[idx] !== 'water' && tiles[idx] !== 'rock') {
          const factor = 1 - dist / (r + 1.2);
          ore[idx] = Math.min(600, Math.max(ore[idx], Math.round(amount * factor)));
        }
      }
    }
  }
}

export function generateMap(mapId: MapId): GeneratedMap {
  const tiles: TileType[] = new Array(MAP_WIDTH * MAP_HEIGHT).fill('grass');
  const ore = new Uint16Array(MAP_WIDTH * MAP_HEIGHT);

  // Subtle dirt variation using deterministic hash
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac > 0.72) {
        tiles[y * MAP_WIDTH + x] = 'dirt';
      }
    }
  }

  let playerStart = { tx: 6, ty: 38 };
  let aiStart = { tx: 54, ty: 6 };

  if (mapId === 'twin_valleys') {
    // Rock ridges creating lanes
    paintCircle(tiles, 24, 15, 4.2, 'rock');
    paintCircle(tiles, 28, 17, 3.0, 'rock');
    paintCircle(tiles, 39, 32, 4.2, 'rock');
    paintCircle(tiles, 35, 30, 3.0, 'rock');
    // Small water ponds
    paintCircle(tiles, 12, 12, 3.2, 'water');
    paintCircle(tiles, 51, 35, 3.2, 'water');
    // Concrete road pads at bases
    paintCircle(tiles, 8, 39, 5.5, 'concrete');
    paintCircle(tiles, 55, 8, 5.5, 'concrete');

    // Starting ore fields near bases
    paintOrePatch(ore, tiles, 16, 42, 4.2, 460);
    paintOrePatch(ore, tiles, 47, 5, 4.2, 460);
    // Rich contested center fields
    paintOrePatch(ore, tiles, 31, 24, 5.2, 600);
    paintOrePatch(ore, tiles, 17, 23, 3.5, 480);
    paintOrePatch(ore, tiles, 46, 24, 3.5, 480);
  } else if (mapId === 'ore_basin') {
    playerStart = { tx: 6, ty: 6 };
    aiStart = { tx: 54, ty: 38 };

    paintCircle(tiles, 8, 8, 5.5, 'concrete');
    paintCircle(tiles, 55, 39, 5.5, 'concrete');

    // Protective mesa pillars around center
    paintCircle(tiles, 22, 24, 3.2, 'rock');
    paintCircle(tiles, 41, 24, 3.2, 'rock');
    paintCircle(tiles, 32, 13, 3.0, 'rock');
    paintCircle(tiles, 32, 35, 3.0, 'rock');

    // Massive rich ore crater in center
    paintCircle(tiles, 32, 24, 7.5, 'dirt');
    paintOrePatch(ore, tiles, 32, 24, 6.2, 600);

    // Base expansions
    paintOrePatch(ore, tiles, 15, 11, 3.8, 420);
    paintOrePatch(ore, tiles, 48, 36, 3.8, 420);
    paintOrePatch(ore, tiles, 10, 38, 4.0, 500);
    paintOrePatch(ore, tiles, 53, 9, 4.0, 500);
  } else {
    // iron_bridge
    playerStart = { tx: 7, ty: 22 };
    aiStart = { tx: 53, ty: 22 };

    paintCircle(tiles, 9, 24, 5.5, 'concrete');
    paintCircle(tiles, 54, 24, 5.5, 'concrete');

    // River cutting north-south with 2 concrete bridges
    for (let y = 0; y < MAP_HEIGHT; y++) {
      const wave = Math.round(Math.sin(y * 0.22) * 2);
      for (let dx = -2; dx <= 2; dx++) {
        const x = 31 + wave + dx;
        if (x >= 0 && x < MAP_WIDTH) {
          tiles[y * MAP_WIDTH + x] = 'water';
        }
      }
    }
    // Two wide concrete bridges (north & south) and central shallow ford
    for (let y = 9; y <= 13; y++) {
      for (let x = 27; x <= 36; x++) tiles[y * MAP_WIDTH + x] = 'concrete';
    }
    for (let y = 34; y <= 38; y++) {
      for (let x = 27; x <= 36; x++) tiles[y * MAP_WIDTH + x] = 'concrete';
    }
    paintCircle(tiles, 31, 24, 3.5, 'dirt');

    // Ore fields
    paintOrePatch(ore, tiles, 14, 9, 4.2, 520);
    paintOrePatch(ore, tiles, 14, 39, 4.2, 520);
    paintOrePatch(ore, tiles, 49, 9, 4.2, 520);
    paintOrePatch(ore, tiles, 49, 39, 4.2, 520);
  }

  // Ensure start areas are flat buildable concrete/grass
  paintCircle(tiles, playerStart.tx + 1, playerStart.ty + 1, 5, 'grass');
  paintCircle(tiles, playerStart.tx + 1, playerStart.ty + 1, 3, 'concrete');
  paintCircle(tiles, aiStart.tx + 1, aiStart.ty + 1, 5, 'grass');
  paintCircle(tiles, aiStart.tx + 1, aiStart.ty + 1, 3, 'concrete');

  const meta = MAP_METADATA.find((m) => m.id === mapId)!;
  return {
    id: mapId,
    name: meta.name,
    description: meta.description,
    tiles,
    ore,
    playerStart,
    aiStart,
  };
}

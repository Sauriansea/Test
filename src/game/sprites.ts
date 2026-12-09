import { TILE_PX } from './catalog';
import { FactionId, TileType } from './types';

export interface Palette {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  trim: string;
  glow: string;
}

export interface UnitRig {
  body: HTMLCanvasElement;
  turret: HTMLCanvasElement | null;
  leftLimb: HTMLCanvasElement | null;
  rightLimb: HTMLCanvasElement | null;
  isInfantry: boolean;
  hasTreads: boolean;
  treadOffsetY: number;
  treadHeight: number;
}

export const FACTION_PALETTES: Record<FactionId, Palette> = {
  allied: {
    primary: '#2563eb',
    primaryDark: '#172554',
    primaryLight: '#60a5fa',
    trim: '#cbd5e1',
    glow: '#38bdf8',
  },
  syndicate: {
    primary: '#dc2626',
    primaryDark: '#7f1d1d',
    primaryLight: '#f87171',
    trim: '#94a3b8',
    glow: '#fbbf24',
  },
  emerald: {
    primary: '#10b981',
    primaryDark: '#064e3b',
    primaryLight: '#6ee7b7',
    trim: '#a3e635',
    glow: '#bef264',
  },
  solar: {
    primary: '#d97706',
    primaryDark: '#78350f',
    primaryLight: '#fbbf24',
    trim: '#f1f5f9',
    glow: '#fef08a',
  },
};

// Shared neutral gunmetal material ramp so all buildings, mechs, and tanks feel cut from the same world
const M_OUTLINE = '#090d12';
const M_SHADOW = '#161c24';
const M_DARK = '#252e3a';
const M_MID = '#3a4758';
const M_LIGHT = '#56677d';
const M_SPEC = '#8a9bb0';
const M_HAZARD = '#eab308';
const M_HAZARD_DARK = '#92400e';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

/** Draws a 1px outlined metallic box with subtle top-left highlight & bottom shadow lip */
function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  topHighlight?: string,
  bottomShade?: string
) {
  px(ctx, x, y, w, h, M_OUTLINE);
  if (w > 2 && h > 2) {
    px(ctx, x + 1, y + 1, w - 2, h - 2, fill);
    if (topHighlight && w > 3) {
      px(ctx, x + 1, y + 1, w - 2, 1, topHighlight);
    }
    if (bottomShade && w > 3 && h > 3) {
      px(ctx, x + 1, y + h - 2, w - 2, 1, bottomShade);
    }
  }
}

class SpriteAtlas {
  private cache = new Map<string, HTMLCanvasElement>();

  getTile(type: TileType, variant: number): HTMLCanvasElement {
    const key = `tile_${type}_${variant & 3}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const [c, ctx] = makeCanvas(TILE_PX, TILE_PX);
    const v = variant & 3;

    if (type === 'grass') {
      // Grounded tactical moss-olive so faction colors & projectiles pop cleanly
      px(ctx, 0, 0, 16, 16, '#213123');
      px(ctx, (2 + v * 3) & 15, 3, 2, 1, '#293c2b');
      px(ctx, (10 - v * 2 + 16) & 15, 11, 2, 1, '#1b281d');
      px(ctx, 12, (4 + v * 3) & 15, 1, 2, '#2d4230');
      if (v === 1) px(ctx, 5, 8, 2, 1, '#324835');
      if (v === 3) px(ctx, 3, 13, 1, 1, '#18241a');
    } else if (type === 'dirt') {
      px(ctx, 0, 0, 16, 16, '#3d3328');
      px(ctx, 2 + v, 2, 3, 1, '#493d30');
      px(ctx, 10 - v, 10, 2, 2, '#322920');
      px(ctx, 6, 13, 2, 1, '#524436');
    } else if (type === 'concrete') {
      px(ctx, 0, 0, 16, 16, '#353e4a');
      px(ctx, 0, 0, 16, 1, '#485464');
      px(ctx, 0, 0, 1, 16, '#485464');
      px(ctx, 15, 0, 1, 16, '#232a33');
      px(ctx, 0, 15, 16, 1, '#232a33');
      px(ctx, 7, 1, 1, 14, '#2c343f');
      px(ctx, 1, 7, 14, 1, '#2c343f');
      if (v === 2) px(ctx, 3, 3, 2, 1, '#2c343f');
    } else if (type === 'water') {
      px(ctx, 0, 0, 16, 16, '#152d4b');
      px(ctx, 0, 6, 16, 10, '#122640');
      px(ctx, (2 + v * 3) % 12, 3, 4, 1, '#2a588a');
      px(ctx, (8 + v * 2) % 11, 11, 3, 1, '#204773');
    } else if (type === 'rock') {
      px(ctx, 0, 0, 16, 16, '#1c222b');
      px(ctx, 1, 1, 14, 13, '#2d3644');
      px(ctx, 2, 2, 11, 5, '#3e4a5c');
      px(ctx, 3, 2, 7, 2, '#54647a');
      px(ctx, 2, 11, 12, 3, '#171c24');
    }

    this.cache.set(key, c);
    return c;
  }

  getOre(level: 1 | 2 | 3): HTMLCanvasElement {
    const key = `ore_${level}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const [c, ctx] = makeCanvas(TILE_PX, TILE_PX);
    // Subtle dark mineral bed under crystals
    px(ctx, 2, 3, 12, 10, 'rgba(18, 14, 10, 0.38)');
    const drawCrystal = (ox: number, oy: number) => {
      px(ctx, ox, oy + 1, 3, 3, '#78350f');
      px(ctx, ox + 1, oy, 2, 3, '#d97706');
      px(ctx, ox + 1, oy, 2, 1, '#fbbf24');
      px(ctx, ox + 1, oy, 1, 1, '#fef08a');
    };
    drawCrystal(3, 9);
    drawCrystal(9, 4);
    if (level >= 2) {
      drawCrystal(5, 3);
      drawCrystal(10, 10);
    }
    if (level >= 3) {
      drawCrystal(2, 4);
      drawCrystal(6, 8);
      drawCrystal(11, 7);
    }

    this.cache.set(key, c);
    return c;
  }

  getBuilding(defId: string, faction: FactionId): HTMLCanvasElement {
    const key = `bld_${defId}_${faction}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const pal = FACTION_PALETTES[faction];
    let w = 2, h = 2;
    if (defId === 'conyard') { w = 3; h = 3; }
    else if (defId === 'refinery' || defId === 'war_factory') { w = 3; h = 2; }
    else if (defId === 'pillbox') { w = 1; h = 1; }
    else if (
      defId === 'prism_tower' ||
      defId === 'tesla_coil' ||
      defId === 'acid_spire' ||
      defId === 'solar_obelisk'
    ) { w = 1; h = 2; }

    const pw = w * TILE_PX;
    const ph = h * TILE_PX;
    const [c, ctx] = makeCanvas(pw, ph);

    const isTower =
      defId === 'pillbox' ||
      defId === 'prism_tower' ||
      defId === 'tesla_coil' ||
      defId === 'acid_spire' ||
      defId === 'solar_obelisk';

    // Grounded concrete foundation slab for base buildings
    if (!isTower) {
      px(ctx, 1, 1, pw - 2, ph - 2, M_OUTLINE);
      px(ctx, 2, 2, pw - 4, ph - 4, M_DARK);
      px(ctx, 2, 2, pw - 4, 1, M_MID);
      px(ctx, 2, ph - 3, pw - 4, 1, M_SHADOW);
    }

    if (defId === 'conyard') {
      // Main armored command hull + 2.5D south wall
      panel(ctx, 4, 4, 40, 39, M_MID, M_LIGHT, M_SHADOW);
      px(ctx, 5, 38, 38, 4, M_DARK); // 2.5D front face
      // Command bunker dome left
      panel(ctx, 7, 7, 17, 16, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 9, 9, 13, 10, pal.primary);
      px(ctx, 10, 10, 11, 2, pal.primaryLight);
      px(ctx, 13, 13, 5, 4, pal.glow);
      // Gantry crane assembly right
      panel(ctx, 25, 6, 16, 7, M_HAZARD, '#fef08a', M_HAZARD_DARK);
      px(ctx, 27, 8, 12, 3, M_SHADOW);
      panel(ctx, 35, 13, 5, 19, M_HAZARD, '#fef08a', M_HAZARD_DARK);
      // Radar pad bottom-left
      panel(ctx, 8, 25, 15, 12, M_DARK, M_MID, M_SHADOW);
      px(ctx, 11, 27, 9, 8, M_LIGHT);
      px(ctx, 13, 29, 5, 4, pal.glow);
      // Faction stripe
      px(ctx, 25, 33, 15, 4, pal.primary);
      px(ctx, 25, 33, 15, 1, pal.primaryLight);
    } else if (defId === 'power_plant') {
      panel(ctx, 3, 4, 26, 24, M_MID, M_LIGHT, M_SHADOW);
      px(ctx, 4, 24, 24, 3, M_DARK);
      // Twin reactor stacks
      panel(ctx, 6, 6, 9, 14, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 8, 8, 5, 5, M_OUTLINE);
      px(ctx, 9, 9, 3, 3, pal.glow);
      panel(ctx, 17, 6, 9, 14, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 19, 8, 5, 5, M_OUTLINE);
      px(ctx, 20, 9, 3, 3, pal.glow);
      // Faction busbar
      panel(ctx, 6, 20, 20, 5, pal.primary, pal.primaryLight, pal.primaryDark);
    } else if (defId === 'refinery') {
      // Smelter hall left
      panel(ctx, 3, 4, 25, 24, M_MID, M_LIGHT, M_SHADOW);
      px(ctx, 4, 24, 23, 3, M_DARK);
      panel(ctx, 6, 7, 9, 14, pal.primary, pal.primaryLight, pal.primaryDark);
      // Amber ore hopper
      panel(ctx, 16, 7, 10, 12, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 18, 9, 6, 7, M_HAZARD_DARK);
      px(ctx, 19, 10, 4, 4, '#fbbf24');
      // Harvester dock apron right
      panel(ctx, 28, 6, 17, 20, M_SHADOW, M_DARK, M_OUTLINE);
      px(ctx, 30, 8, 13, 16, '#1e2631');
      px(ctx, 30, 8, 13, 2, M_HAZARD);
      px(ctx, 30, 22, 13, 2, M_HAZARD);
      px(ctx, 35, 13, 3, 6, pal.glow);
    } else if (defId === 'barracks') {
      panel(ctx, 4, 4, 24, 23, M_MID, M_LIGHT, M_SHADOW);
      px(ctx, 5, 23, 22, 3, M_DARK);
      // Armored roof crest
      panel(ctx, 6, 6, 20, 10, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 7, 7, 18, 6, pal.primary);
      px(ctx, 8, 8, 16, 1, pal.primaryLight);
      // Troop exit gate & side chevrons
      px(ctx, 11, 17, 10, 8, M_OUTLINE);
      px(ctx, 12, 18, 8, 6, '#131820');
      px(ctx, 7, 17, 3, 5, pal.trim);
      px(ctx, 22, 17, 3, 5, pal.trim);
    } else if (defId === 'war_factory') {
      panel(ctx, 3, 4, 42, 24, M_MID, M_LIGHT, M_SHADOW);
      px(ctx, 4, 24, 40, 3, M_DARK);
      // Left assembly hall
      panel(ctx, 6, 6, 21, 16, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 7, 7, 19, 10, pal.primary);
      px(ctx, 8, 8, 17, 2, pal.primaryLight);
      px(ctx, 12, 11, 9, 5, pal.trim);
      // Right Mech/Tank exit ramp
      panel(ctx, 28, 6, 14, 18, M_DARK, M_MID, M_SHADOW);
      px(ctx, 31, 8, 8, 15, M_OUTLINE);
      px(ctx, 32, 9, 6, 13, '#131820');
      px(ctx, 29, 8, 2, 14, M_HAZARD);
      px(ctx, 39, 8, 2, 14, M_HAZARD);
    } else if (defId === 'tech_lab') {
      panel(ctx, 4, 4, 24, 24, M_MID, M_LIGHT, M_SHADOW);
      panel(ctx, 7, 7, 18, 17, pal.primaryDark, pal.primary, M_SHADOW);
      // Circular radar dish silhouette
      panel(ctx, 9, 9, 14, 13, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 12, 12, 8, 7, pal.primary);
      px(ctx, 14, 13, 4, 4, pal.glow);
      px(ctx, 15, 7, 2, 7, M_OUTLINE);
    } else if (defId === 'pillbox') {
      panel(ctx, 1, 2, 14, 13, M_DARK, M_MID, M_SHADOW);
      panel(ctx, 3, 3, 10, 10, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 5, 5, 6, 6, pal.primary);
      px(ctx, 5, 5, 6, 1, pal.primaryLight);
      px(ctx, 7, 7, 2, 2, M_OUTLINE);
    } else if (defId === 'prism_tower') {
      panel(ctx, 2, 15, 12, 15, M_DARK, M_MID, M_SHADOW);
      panel(ctx, 4, 16, 8, 12, M_LIGHT, M_SPEC, M_DARK);
      panel(ctx, 5, 7, 6, 12, pal.primary, pal.primaryLight, pal.primaryDark);
      panel(ctx, 4, 2, 8, 7, M_OUTLINE, '#38bdf8', M_DARK);
      px(ctx, 5, 3, 6, 5, '#38bdf8');
      px(ctx, 7, 4, 2, 3, '#ffffff');
    } else if (defId === 'tesla_coil') {
      panel(ctx, 2, 15, 12, 15, M_DARK, M_MID, M_SHADOW);
      panel(ctx, 4, 16, 8, 12, M_MID, M_LIGHT, M_SHADOW);
      panel(ctx, 5, 6, 6, 12, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 3, 7, 10, 2, M_SPEC);
      px(ctx, 4, 11, 8, 2, M_SPEC);
      panel(ctx, 5, 1, 6, 6, M_HAZARD, '#fef08a', M_HAZARD_DARK);
      px(ctx, 7, 2, 2, 3, '#ffffff');
    } else if (defId === 'acid_spire') {
      panel(ctx, 2, 15, 12, 15, '#064e3b', '#10b981', M_OUTLINE);
      panel(ctx, 4, 16, 8, 12, '#059669', '#6ee7b7', '#064e3b');
      panel(ctx, 5, 7, 6, 11, '#047857', '#34d399', '#064e3b');
      panel(ctx, 4, 2, 8, 6, M_OUTLINE, '#bef264', '#064e3b');
      px(ctx, 5, 3, 6, 4, '#a3e635');
      px(ctx, 7, 4, 2, 2, '#fef08a');
    } else if (defId === 'solar_obelisk') {
      panel(ctx, 2, 15, 12, 15, M_DARK, M_LIGHT, M_SHADOW);
      panel(ctx, 4, 16, 8, 12, '#e2e8f0', '#ffffff', '#94a3b8');
      panel(ctx, 5, 7, 6, 12, '#d97706', '#fbbf24', '#78350f');
      panel(ctx, 6, 2, 4, 7, '#f8fafc', '#ffffff', '#94a3b8');
      px(ctx, 7, 3, 2, 4, '#fef08a');
    }

    this.cache.set(key, c);
    return c;
  }

  getUnitBody(defId: string, faction: FactionId, frame: 0 | 1 | 2 | 3): HTMLCanvasElement {
    const key = `ubody_${defId}_${faction}_${frame}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const pal = FACTION_PALETTES[faction];
    const size = 24; // 24x24 pixel sprite facing +X (right = angle 0)
    const [c, ctx] = makeCanvas(size, size);
    const strideCurve = [0, 2, 0, -2][frame];
    const treadShift = frame & 1;

    if (
      defId === 'allied_gi' ||
      defId === 'syn_conscript' ||
      defId === 'allied_rocket' ||
      defId === 'syn_flak' ||
      defId === 'em_skirmisher' ||
      defId === 'em_toxin' ||
      defId === 'sol_vanguard' ||
      defId === 'sol_sniper'
    ) {
      // Top-down directional infantry facing +X (rotates smoothly with bodyAngle!)
      const step = [0, 1, 0, -1][frame];
      // Stepping boots
      px(ctx, 10 + step, 7, 3, 2, M_OUTLINE);
      px(ctx, 10 - step, 15, 3, 2, M_OUTLINE);
      // Torso / Shoulders with 1px outline
      panel(ctx, 8, 8, 7, 8, pal.primary, pal.primaryLight, pal.primaryDark);
      // Helmet centered slightly forward
      panel(ctx, 9, 9, 5, 6, pal.trim, '#ffffff', M_MID);
      px(ctx, 12, 11, 2, 2, pal.glow); // visor slit facing +X

      // Role weapon pointing +X
      if (defId === 'allied_rocket' || defId === 'syn_flak') {
        panel(ctx, 11, 13, 8, 3, M_MID, M_LIGHT, M_OUTLINE);
        px(ctx, 17, 13, 2, 2, M_HAZARD);
      } else if (defId === 'em_toxin') {
        panel(ctx, 6, 9, 3, 6, '#84cc16', '#bef264', '#3f6212'); // back tank
        px(ctx, 14, 11, 5, 2, '#a3e635'); // nozzle
      } else if (defId === 'sol_sniper') {
        px(ctx, 14, 11, 8, 2, '#f8fafc');
        px(ctx, 19, 11, 2, 1, '#fef08a');
      } else {
        px(ctx, 14, 11, 5, 2, M_OUTLINE);
        px(ctx, 15, 11, 3, 1, M_LIGHT);
      }
    } else if (
      defId === 'allied_harvester' ||
      defId === 'syn_harvester' ||
      defId === 'em_harvester' ||
      defId === 'sol_harvester'
    ) {
      // Animated treads + heavy ore scoop + open cargo bed
      px(ctx, 3, 4, 18, 16, M_OUTLINE);
      px(ctx, 4, 5, 16, 3, M_DARK);
      px(ctx, 4, 16, 16, 3, M_DARK);
      for (let tx = 4 + treadShift; tx < 19; tx += 3) {
        px(ctx, tx, 5, 1, 3, M_LIGHT);
        px(ctx, tx, 16, 1, 3, M_LIGHT);
      }
      // Chassis & armored cab
      px(ctx, 4, 8, 14, 8, pal.primary);
      px(ctx, 4, 8, 14, 1, pal.primaryLight);
      px(ctx, 5, 9, 8, 6, M_SHADOW); // open ore bed (filled dynamically when carrying ore!)
      // Front mining scoop
      px(ctx, 17, 6, 4, 12, M_OUTLINE);
      px(ctx, 18, 7, 2, 10, M_HAZARD);
      px(ctx, 14, 9, 3, 6, pal.trim);
    } else if (defId === 'allied_grizzly' || defId === 'syn_rhino' || defId === 'em_viper') {
      const isHeavy = defId === 'syn_rhino';
      const isBuggy = defId === 'em_viper';
      const ty = isBuggy ? 6 : 5;
      const th = isBuggy ? 12 : 14;
      px(ctx, 3, ty, 18, th, M_OUTLINE);
      px(ctx, 4, ty + 1, 16, 2, M_DARK);
      px(ctx, 4, ty + th - 3, 16, 2, M_DARK);
      for (let tx = 4 + treadShift; tx < 19; tx += 3) {
        px(ctx, tx, ty + 1, 1, 2, M_LIGHT);
        px(ctx, tx, ty + th - 3, 1, 2, M_LIGHT);
      }
      // Hull armor plate
      px(ctx, 5, ty + 3, 14, th - 6, isHeavy ? pal.primaryDark : pal.primary);
      px(ctx, 6, ty + 3, 12, 1, pal.primaryLight);
      px(ctx, 16, 9, 2, 6, pal.trim);
    } else if (defId === 'sol_paladin') {
      px(ctx, 3, 5, 18, 14, M_OUTLINE);
      px(ctx, 4, 6, 16, 12, '#e2e8f0');
      px(ctx, 5, 6, 14, 1, '#ffffff');
      px(ctx, 6, 8, 11, 8, pal.primary);
      px(ctx, 6, 4, 10, 2, '#38bdf8');
      px(ctx, 6, 18, 10, 2, '#38bdf8');
    } else if (defId === 'em_arachnid' || defId === 'em_behemoth' || defId === 'em_mantis' || defId === 'em_stalker') {
      // EMERALD SWARM: 4-legged arachnid / mantis skittering stride with 1px dark outline
      const s = strideCurve;
      const isHeavy = defId === 'em_behemoth';
      const isStalker = defId === 'em_stalker';
      const legBody = isStalker ? '#991b1b' : '#064e3b';
      const legHi = isStalker ? '#f87171' : pal.trim;
      // Left legs
      panel(ctx, 11 + s, 3, 5, 3, legBody, legHi, M_OUTLINE);
      panel(ctx, 5 - s, 4, 5, 3, legBody, legHi, M_OUTLINE);
      // Right legs
      panel(ctx, 11 - s, 18, 5, 3, legBody, legHi, M_OUTLINE);
      panel(ctx, 5 + s, 17, 5, 3, legBody, legHi, M_OUTLINE);
      // Chitin pelvis
      panel(ctx, 7, 8, isHeavy ? 10 : 8, 8, isStalker ? '#7f1d1d' : pal.primaryDark, isStalker ? '#dc2626' : pal.primary, M_OUTLINE);
    } else if (defId === 'sol_valkyrie' || defId === 'sol_centurion' || defId === 'sol_seraph' || defId === 'sol_bastion') {
      const stride = strideCurve;
      const isColossal = defId === 'sol_seraph' || defId === 'sol_centurion' || defId === 'sol_bastion';
      const legW = isColossal ? 5 : 4;
      panel(ctx, 9 + stride, 4, legW + 2, 4, '#e2e8f0', '#ffffff', M_MID);
      panel(ctx, 9 - stride, 16, legW + 2, 4, '#e2e8f0', '#ffffff', M_MID);
      px(ctx, 4, 9, 4, 6, defId === 'sol_bastion' ? '#4ade80' : '#38bdf8');
      panel(ctx, 8, 8, 8, 8, pal.primary, pal.primaryLight, pal.primaryDark);
    } else {
      // ALLIED / SYNDICATE MECHS: Unified gunmetal + faction-trimmed bipedal walker legs
      const stride = strideCurve;
      const isColossal =
        defId === 'syn_apocalypse' ||
        defId === 'allied_titan' ||
        defId === 'syn_juggernaut' ||
        defId === 'syn_kodiak' ||
        defId === 'allied_vindicator';
      const legW = isColossal ? 5 : 4;
      const legH = isColossal ? 4 : 3;
      panel(ctx, 8 + stride, 4, legW + 2, legH + 2, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 11 + stride, 5, 2, legH, pal.trim);
      panel(ctx, 8 - stride, 15, legW + 2, legH + 2, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 11 - stride, 16, 2, legH, pal.trim);
      panel(ctx, 8, 8, 8, 8, pal.primaryDark, pal.primary, M_SHADOW);
    }

    this.cache.set(key, c);
    return c;
  }

  private rigCache = new Map<string, UnitRig>();

  /** Pre-baked split-limb rig for ultra-smooth 100fps procedural leg/boot/tread motion */
  getUnitRig(defId: string, faction: FactionId): UnitRig {
    const key = `${defId}_${faction}`;
    const existing = this.rigCache.get(key);
    if (existing) return existing;

    const pal = FACTION_PALETTES[faction];
    const size = 24;
    const isInfantry =
      defId === 'allied_gi' ||
      defId === 'syn_conscript' ||
      defId === 'allied_rocket' ||
      defId === 'syn_flak' ||
      defId === 'em_skirmisher' ||
      defId === 'em_toxin' ||
      defId === 'sol_vanguard' ||
      defId === 'sol_sniper';

    const isArachnid =
      defId === 'em_arachnid' ||
      defId === 'em_behemoth' ||
      defId === 'em_mantis' ||
      defId === 'em_stalker';
    const isTankOrHarv =
      defId === 'allied_grizzly' ||
      defId === 'syn_rhino' ||
      defId === 'em_viper' ||
      defId === 'sol_paladin' ||
      defId === 'allied_harvester' ||
      defId === 'syn_harvester' ||
      defId === 'em_harvester' ||
      defId === 'sol_harvester';

    let leftLimb: HTMLCanvasElement | null = null;
    let rightLimb: HTMLCanvasElement | null = null;
    const [body, bctx] = makeCanvas(size, size);

    if (isInfantry) {
      const [ll, lctx] = makeCanvas(size, size);
      const [rl, rctx] = makeCanvas(size, size);
      px(lctx, 10, 7, 3, 2, M_OUTLINE);
      px(rctx, 10, 15, 3, 2, M_OUTLINE);
      leftLimb = ll;
      rightLimb = rl;

      panel(bctx, 8, 8, 7, 8, pal.primary, pal.primaryLight, pal.primaryDark);
      panel(bctx, 9, 9, 5, 6, pal.trim, '#ffffff', M_MID);
      px(bctx, 12, 11, 2, 2, pal.glow);

      if (defId === 'allied_rocket' || defId === 'syn_flak') {
        panel(bctx, 11, 13, 8, 3, M_MID, M_LIGHT, M_OUTLINE);
        px(bctx, 17, 13, 2, 2, M_HAZARD);
      } else if (defId === 'em_toxin') {
        panel(bctx, 6, 9, 3, 6, '#84cc16', '#bef264', '#3f6212');
        px(bctx, 14, 11, 5, 2, '#a3e635');
      } else if (defId === 'sol_sniper') {
        px(bctx, 14, 11, 8, 2, '#f8fafc');
        px(bctx, 19, 11, 2, 1, '#fef08a');
      } else {
        px(bctx, 14, 11, 5, 2, M_OUTLINE);
        px(bctx, 15, 11, 3, 1, M_LIGHT);
      }
    } else if (isTankOrHarv) {
      const bodyKey = `ubody_${defId}_${faction}_0`;
      const hadCachedBody = this.cache.has(bodyKey);
      const staticBody = this.getUnitBody(defId, faction, 0);
      bctx.drawImage(staticBody, 0, 0);
      if (!hadCachedBody) {
        staticBody.width = 0;
        staticBody.height = 0;
        this.cache.delete(bodyKey);
      }
      if (defId !== 'sol_paladin') {
        const isHarv =
          defId === 'allied_harvester' ||
          defId === 'syn_harvester' ||
          defId === 'em_harvester' ||
          defId === 'sol_harvester';
        const tY = isHarv ? 5 : defId === 'em_viper' ? 7 : 6;
        const tH = isHarv ? 3 : 2;
        px(bctx, 4, tY, 16, tH, M_DARK);
        px(bctx, 4, 24 - tY - tH, 16, tH, M_DARK);
      }
    } else if (isArachnid) {
      const [ll, lctx] = makeCanvas(size, size);
      const [rl, rctx] = makeCanvas(size, size);
      const isStalker = defId === 'em_stalker';
      const legBody = isStalker ? '#991b1b' : '#064e3b';
      const legHi = isStalker ? '#f87171' : pal.trim;
      // Alternating diagonal gait leg pairs (front-left + back-right vs front-right + back-left)
      panel(lctx, 11, 3, 5, 3, legBody, legHi, M_OUTLINE);
      panel(lctx, 5, 17, 5, 3, legBody, legHi, M_OUTLINE);
      panel(rctx, 5, 4, 5, 3, legBody, legHi, M_OUTLINE);
      panel(rctx, 11, 18, 5, 3, legBody, legHi, M_OUTLINE);
      leftLimb = ll;
      rightLimb = rl;

      const isHeavy = defId === 'em_behemoth';
      panel(
        bctx,
        7,
        8,
        isHeavy ? 10 : 8,
        8,
        isStalker ? '#7f1d1d' : pal.primaryDark,
        isStalker ? '#dc2626' : pal.primary,
        M_OUTLINE
      );
      if (isStalker) px(bctx, 5, 10, 2, 4, '#34d399');
    } else {
      // Bipedal Mechs (Allied, Syndicate, Solar)
      const [ll, lctx] = makeCanvas(size, size);
      const [rl, rctx] = makeCanvas(size, size);
      const isSolar =
        defId === 'sol_valkyrie' ||
        defId === 'sol_centurion' ||
        defId === 'sol_seraph' ||
        defId === 'sol_bastion';
      const isColossal =
        defId === 'syn_apocalypse' ||
        defId === 'allied_titan' ||
        defId === 'syn_juggernaut' ||
        defId === 'syn_kodiak' ||
        defId === 'allied_vindicator' ||
        defId === 'sol_seraph' ||
        defId === 'sol_centurion' ||
        defId === 'sol_bastion';
      const legW = isColossal ? 5 : 4;
      const legH = isColossal ? 4 : 3;

      if (isSolar) {
        panel(lctx, 9, 4, legW + 2, 4, '#e2e8f0', '#ffffff', M_MID);
        panel(rctx, 9, 16, legW + 2, 4, '#e2e8f0', '#ffffff', M_MID);
        px(bctx, 4, 9, 4, 6, defId === 'sol_bastion' ? '#4ade80' : '#38bdf8');
        panel(bctx, 8, 8, 8, 8, pal.primary, pal.primaryLight, pal.primaryDark);
      } else {
        panel(lctx, 8, 4, legW + 2, legH + 2, M_LIGHT, M_SPEC, M_DARK);
        px(lctx, 11, 5, 2, legH, pal.trim);
        panel(rctx, 8, 15, legW + 2, legH + 2, M_LIGHT, M_SPEC, M_DARK);
        px(rctx, 11, 16, 2, legH, pal.trim);
        panel(bctx, 8, 8, 8, 8, pal.primaryDark, pal.primary, M_SHADOW);
      }
      leftLimb = ll;
      rightLimb = rl;
    }

    const isHarv =
      defId === 'allied_harvester' ||
      defId === 'syn_harvester' ||
      defId === 'em_harvester' ||
      defId === 'sol_harvester';
    const rig: UnitRig = {
      body,
      turret: this.getUnitTurret(defId, faction),
      leftLimb,
      rightLimb,
      isInfantry,
      hasTreads: isTankOrHarv && defId !== 'sol_paladin',
      treadOffsetY: isHarv ? 5 : defId === 'em_viper' ? 7 : 6,
      treadHeight: isHarv ? 3 : 2,
    };
    this.rigCache.set(key, rig);
    return rig;
  }

  getUnitTurret(defId: string, faction: FactionId): HTMLCanvasElement | null {
    const key = `uturret_${defId}_${faction}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const pal = FACTION_PALETTES[faction];
    const size = 24;
    const [c, ctx] = makeCanvas(size, size);

    if (defId === 'allied_grizzly') {
      panel(ctx, 7, 8, 8, 8, pal.primaryLight, '#93c5fd', pal.primaryDark);
      px(ctx, 14, 10, 9, 4, M_OUTLINE);
      px(ctx, 14, 11, 8, 2, M_SPEC);
    } else if (defId === 'syn_rhino') {
      panel(ctx, 6, 7, 10, 10, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 15, 10, 9, 4, M_OUTLINE);
      px(ctx, 15, 11, 8, 2, M_SPEC);
    } else if (defId === 'allied_wolverine') {
      panel(ctx, 7, 7, 9, 10, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 10, 10, 4, 4, pal.glow);
      px(ctx, 14, 7, 7, 2, M_SPEC);
      px(ctx, 14, 15, 7, 2, M_SPEC);
    } else if (defId === 'allied_titan') {
      panel(ctx, 6, 6, 11, 12, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 9, 9, 5, 6, M_MID);
      px(ctx, 12, 10, 3, 4, pal.glow);
      px(ctx, 13, 15, 10, 3, M_OUTLINE);
      px(ctx, 13, 16, 9, 1, M_SPEC);
      px(ctx, 9, 5, 5, 2, M_LIGHT);
    } else if (defId === 'allied_prism_strider') {
      panel(ctx, 6, 6, 11, 12, '#e2e8f0', '#ffffff', M_MID);
      px(ctx, 9, 9, 5, 6, pal.primary);
      panel(ctx, 14, 9, 7, 6, '#38bdf8', '#bae6fd', '#0284c7');
      px(ctx, 16, 11, 6, 2, '#ffffff');
    } else if (defId === 'allied_vindicator') {
      // Allied All-Rounder Ace Mech: twin rotary-rail arms, shoulder micro-pods, cyan visor
      panel(ctx, 5, 4, 5, 4, M_LIGHT, M_SPEC, M_DARK);
      panel(ctx, 5, 16, 5, 4, M_LIGHT, M_SPEC, M_DARK);
      px(ctx, 8, 5, 2, 2, '#f59e0b');
      px(ctx, 8, 17, 2, 2, '#f59e0b');
      panel(ctx, 6, 6, 11, 12, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 10, 9, 4, 6, pal.trim);
      px(ctx, 13, 10, 3, 4, '#38bdf8');
      px(ctx, 14, 6, 9, 3, M_OUTLINE);
      px(ctx, 14, 7, 8, 1, M_SPEC);
      px(ctx, 14, 15, 9, 3, M_OUTLINE);
      px(ctx, 14, 16, 8, 1, M_SPEC);
    } else if (defId === 'syn_scorpion') {
      panel(ctx, 7, 7, 9, 10, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 10, 9, 4, 6, pal.primary);
      px(ctx, 14, 8, 7, 2, M_HAZARD);
      px(ctx, 14, 14, 7, 2, M_HAZARD);
    } else if (defId === 'syn_juggernaut') {
      panel(ctx, 6, 5, 11, 14, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 9, 8, 5, 8, pal.primary);
      px(ctx, 12, 6, 10, 3, M_SPEC);
      px(ctx, 12, 15, 10, 3, M_SPEC);
      px(ctx, 15, 10, 3, 4, '#fbbf24');
    } else if (defId === 'syn_kodiak') {
      // Iron Syndicate Heavy Siege Citadel: twin heavy mortar tubes + dorsal hazard rocket rack
      panel(ctx, 4, 5, 13, 14, pal.primaryDark, pal.primary, M_SHADOW);
      panel(ctx, 6, 7, 8, 10, M_DARK, M_MID, M_OUTLINE);
      px(ctx, 8, 9, 4, 6, M_HAZARD);
      px(ctx, 13, 6, 10, 4, M_OUTLINE);
      px(ctx, 14, 7, 8, 2, M_SPEC);
      px(ctx, 13, 14, 10, 4, M_OUTLINE);
      px(ctx, 14, 15, 8, 2, M_SPEC);
      px(ctx, 6, 4, 5, 2, M_HAZARD);
      px(ctx, 6, 18, 5, 2, M_HAZARD);
    } else if (defId === 'syn_apocalypse') {
      panel(ctx, 4, 4, 14, 16, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 7, 7, 8, 10, pal.primary);
      px(ctx, 11, 10, 3, 4, '#fef08a');
      px(ctx, 15, 6, 9, 3, M_SPEC);
      px(ctx, 15, 15, 9, 3, M_SPEC);
      px(ctx, 6, 3, 5, 3, M_HAZARD);
      px(ctx, 6, 18, 5, 3, M_HAZARD);
    } else if (defId === 'syn_harvester') {
      panel(ctx, 8, 9, 6, 6, M_MID, M_LIGHT, M_DARK);
      px(ctx, 13, 11, 5, 2, M_SPEC);
    } else if (defId === 'em_viper') {
      panel(ctx, 8, 9, 6, 6, '#064e3b', pal.trim, M_OUTLINE);
      px(ctx, 14, 11, 6, 2, M_SPEC);
    } else if (defId === 'em_mantis') {
      panel(ctx, 7, 8, 8, 8, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 13, 6, 7, 2, '#a3e635');
      px(ctx, 13, 16, 7, 2, '#a3e635');
      px(ctx, 12, 10, 3, 4, '#fef08a');
    } else if (defId === 'em_arachnid') {
      panel(ctx, 5, 7, 11, 10, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 8, 9, 5, 6, '#a3e635');
      px(ctx, 14, 7, 6, 3, M_LIGHT);
      px(ctx, 14, 14, 6, 3, M_LIGHT);
    } else if (defId === 'em_stalker') {
      // Crimson Stalker: sleek non-humanoid scarlet arrowhead carapace + twin long rail-needles
      panel(ctx, 5, 8, 11, 8, '#991b1b', '#f87171', M_OUTLINE);
      px(ctx, 7, 9, 6, 6, '#dc2626');
      px(ctx, 4, 6, 5, 2, '#10b981');
      px(ctx, 4, 16, 5, 2, '#10b981');
      px(ctx, 13, 11, 3, 2, '#fef08a');
      px(ctx, 15, 8, 9, 2, '#fef08a');
      px(ctx, 15, 14, 9, 2, '#fef08a');
    } else if (defId === 'em_behemoth') {
      panel(ctx, 4, 5, 13, 14, pal.primaryDark, pal.primary, M_SHADOW);
      px(ctx, 7, 7, 7, 10, pal.primary);
      px(ctx, 10, 10, 4, 4, '#bef264');
      px(ctx, 15, 7, 8, 3, '#a3e635');
      px(ctx, 15, 14, 8, 3, '#a3e635');
    } else if (defId === 'sol_paladin') {
      panel(ctx, 7, 8, 8, 8, '#f8fafc', '#ffffff', M_LIGHT);
      px(ctx, 8, 9, 6, 6, pal.primary);
      px(ctx, 14, 11, 9, 2, '#fef08a');
    } else if (defId === 'sol_valkyrie') {
      panel(ctx, 5, 3, 5, 5, '#f8fafc', '#ffffff', M_MID);
      panel(ctx, 5, 16, 5, 5, '#f8fafc', '#ffffff', M_MID);
      panel(ctx, 7, 8, 8, 8, pal.primary, pal.primaryLight, pal.primaryDark);
      px(ctx, 14, 8, 7, 2, '#fef08a');
      px(ctx, 14, 14, 7, 2, '#fef08a');
    } else if (defId === 'sol_centurion') {
      panel(ctx, 6, 6, 10, 12, '#f8fafc', '#ffffff', M_MID);
      px(ctx, 8, 8, 6, 8, pal.primary);
      px(ctx, 15, 6, 2, 12, '#38bdf8');
      px(ctx, 13, 14, 10, 3, '#fef08a');
    } else if (defId === 'sol_bastion') {
      // Bastion Support-Mech: wide white/gold shield bulwark + cyan/emerald repair emitter core
      panel(ctx, 5, 5, 11, 14, '#f8fafc', '#ffffff', M_MID);
      px(ctx, 7, 7, 7, 10, pal.primary);
      px(ctx, 14, 5, 3, 14, '#38bdf8'); // front energy bulwark plate
      px(ctx, 8, 9, 5, 6, '#4ade80'); // nanite repair dish
      px(ctx, 10, 11, 2, 2, '#ffffff');
      px(ctx, 15, 11, 7, 2, '#fef08a');
    } else if (defId === 'sol_seraph') {
      panel(ctx, 3, 2, 6, 6, '#fbbf24', '#fef08a', M_HAZARD_DARK);
      panel(ctx, 3, 16, 6, 6, '#fbbf24', '#fef08a', M_HAZARD_DARK);
      panel(ctx, 5, 5, 12, 14, '#f8fafc', '#ffffff', M_MID);
      px(ctx, 8, 8, 6, 8, pal.primary);
      px(ctx, 12, 10, 3, 4, '#38bdf8');
      px(ctx, 15, 10, 9, 4, '#fef08a');
    } else {
      return null;
    }

    this.cache.set(key, c);
    return c;
  }

  /** Frees cached canvases from inactive factions to keep GPU/RAM minimal on 2GB systems */
  retainFactions(f1: FactionId, f2: FactionId) {
    const keep1 = `_${f1}`;
    const keep2 = `_${f2}`;

    for (const [key, canvas] of this.cache) {
      if (key.startsWith('tile_') || key.startsWith('ore_')) continue;
      if (key.includes(keep1) || key.includes(keep2)) continue;
      canvas.width = 0;
      canvas.height = 0;
      this.cache.delete(key);
    }

    for (const [key, rig] of this.rigCache) {
      if (key.endsWith(keep1) || key.endsWith(keep2)) continue;
      rig.body.width = 0;
      rig.body.height = 0;
      if (rig.leftLimb) {
        rig.leftLimb.width = 0;
        rig.leftLimb.height = 0;
      }
      if (rig.rightLimb) {
        rig.rightLimb.width = 0;
        rig.rightLimb.height = 0;
      }
      this.rigCache.delete(key);
    }
  }
}

export const sprites = new SpriteAtlas();

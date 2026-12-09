import { useEffect, useRef } from 'react';
import { BUILDING_DEFS, MAP_HEIGHT, MAP_WIDTH, TILE_PX, UNIT_DEFS } from '../game/catalog';
import { GameEngine } from '../game/engine';
import { sprites } from '../game/sprites';
import { HudSnapshot, PerformanceSettings } from '../game/types';

interface GameCanvasProps {
  engine: GameEngine;
  perf: PerformanceSettings;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onHudUpdate: (snap: HudSnapshot) => void;
  onFpsUpdate: (fps: number, frameMs: number) => void;
  onTogglePause: () => void;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function GameCanvas({
  engine,
  perf,
  minimapRef,
  onHudUpdate,
  onFpsUpdate,
  onTogglePause,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const perfRef = useRef(perf);
  perfRef.current = perf;

  const keysRef = useRef(new Set<string>());
  const camVelRef = useRef({ vx: 0, vy: 0 });
  const mouseWorldRef = useRef({ x: 0, y: 0, inside: false, screenX: 0, screenY: 0 });
  const dragRef = useRef<{
    active: boolean;
    startWX: number;
    startWY: number;
    curWX: number;
    curWY: number;
  }>({ active: false, startWX: 0, startWY: 0, curWX: 0, curWY: 0 });
  const rightCurveRef = useRef<{
    active: boolean;
    points: Array<{ x: number; y: number }>;
  }>({ active: false, points: [] });
  const lastUnitClickRef = useRef<{ time: number; defId: string }>({ time: 0, defId: '' });

  const getScaleParams = (pixelScale: 1 | 2 | 3) => {
    if (pixelScale === 1) return { resScale: 1.0, zoom: 1.5 };
    if (pixelScale === 2) return { resScale: 0.75, zoom: 2.0 * 0.75 };
    return { resScale: 0.5, zoom: 2.6 * 0.5 };
  };

  useEffect(() => {
    engine.fastFx = perf.fastFx;
  }, [engine, perf.fastFx]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const { resScale, zoom } = getScaleParams(perfRef.current.pixelScale);
      const w = Math.max(320, Math.floor(rect.width * resScale));
      const h = Math.max(240, Math.floor(rect.height * resScale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      engine.viewWorldW = w / zoom;
      engine.viewWorldH = h / zoom;
      engine.clampCamera();
    };

    resize();
    if (engine.elapsedSeconds === 0) {
      const cy = engine.buildings.find((b) => b.owner === 'player' && b.defId === 'conyard');
      if (cy) engine.centerCameraOn(cy.tx + cy.w / 2, cy.ty + cy.h / 2);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [engine, perf.pixelScale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        if (engine.placementDefId) {
          engine.placementDefId = null;
          return;
        }
        if (engine.commandMode !== 'normal') {
          engine.commandMode = 'normal';
          return;
        }
        onTogglePause();
        return;
      }
      if (k === ' ') {
        e.preventDefault();
        onTogglePause();
        return;
      }
      if (engine.phase !== 'PLAYING') return;

      if (k === 'a' && !e.ctrlKey) {
        engine.commandMode = engine.commandMode === 'attack_move' ? 'normal' : 'attack_move';
      } else if (k === 'q' && !e.ctrlKey) {
        engine.commandMode = engine.commandMode === 'waypoint' ? 'normal' : 'waypoint';
      } else if (k === 's') {
        engine.stopSelected();
      } else if (k === 'h') {
        const cy =
          engine.buildings.find((b) => b.owner === 'player' && b.defId === 'conyard') ||
          engine.buildings.find((b) => b.owner === 'player');
        if (cy) engine.centerCameraOn(cy.tx + cy.w / 2, cy.ty + cy.h / 2);
      } else if (k >= '1' && k <= '9') {
        const grp = Number(k);
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          engine.assignControlGroup(grp);
        } else {
          engine.recallControlGroup(grp);
        }
      }
      keysRef.current.add(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine, onTogglePause]);

  // Fixed-timestep 50Hz simulation + 100+ FPS interpolated render loop
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();
    let frameAccum = 0;
    let simAccum = 0;
    let hudTimer = 0;
    let minimapTick = 0;
    let fpsFrames = 0;
    let fpsWindow = 0;
    let workAccumMs = 0;
    const SIM_DT = 0.02; // Fixed 50Hz simulation tick

    const canvas = canvasRef.current;
    const ctx = canvas
      ? canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d')
      : null;

    const renderMinimap = () => {
      const mm = minimapRef.current;
      if (!mm) return;
      const mctx = mm.getContext('2d');
      if (!mctx) return;
      mctx.imageSmoothingEnabled = false;

      mctx.drawImage(engine.minimapBaseCanvas, 0, 0, mm.width, mm.height);

      for (let i = 0; i < engine.buildings.length; i++) {
        const b = engine.buildings[i];
        if (b.owner === 'ai' && engine.fog[b.ty * MAP_WIDTH + b.tx] === 0) continue;
        mctx.fillStyle = b.owner === 'player' ? '#38bdf8' : '#ef4444';
        mctx.fillRect(b.tx * 2, b.ty * 2, b.w * 2, b.h * 2);
      }

      for (let i = 0; i < engine.units.length; i++) {
        const u = engine.units[i];
        const tx = u.x | 0;
        const ty = u.y | 0;
        if (
          u.owner === 'ai' &&
          (tx < 0 || ty < 0 || tx >= MAP_WIDTH || ty >= MAP_HEIGHT || engine.fog[ty * MAP_WIDTH + tx] !== 2)
        ) {
          continue;
        }
        mctx.fillStyle = u.owner === 'player' ? '#93c5fd' : '#fca5a5';
        mctx.fillRect((u.x * 2 - 1) | 0, (u.y * 2 - 1) | 0, 2, 2);
      }

      mctx.strokeStyle = '#ffffff';
      mctx.lineWidth = 1;
      mctx.strokeRect(
        (engine.camX / TILE_PX) * 2,
        (engine.camY / TILE_PX) * 2,
        (engine.viewWorldW / TILE_PX) * 2,
        (engine.viewWorldH / TILE_PX) * 2
      );
    };

    const renderWorld = (alpha: number, nowSec: number) => {
      if (!canvas || !ctx) return;
      const p = perfRef.current;
      const { zoom } = getScaleParams(p.pixelScale);

      const camX = engine.camX;
      const camY = engine.camY;
      const vw = engine.viewWorldW;
      const vh = engine.viewWorldH;
      const mapPxW = MAP_WIDTH * TILE_PX;
      const mapPxH = MAP_HEIGHT * TILE_PX;

      ctx.imageSmoothingEnabled = false;

      // Only clear if viewport extends beyond map bounds (saves full-canvas overdraw on potato GPUs!)
      if (vw > mapPxW || vh > mapPxH) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#07090c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);

      // 1. Single-blit baked terrain + shoreline canvas slice
      const srcX = Math.max(0, Math.floor(camX));
      const srcY = Math.max(0, Math.floor(camY));
      const srcW = Math.min(Math.ceil(vw) + 2, mapPxW - srcX);
      const srcH = Math.min(Math.ceil(vh) + 2, mapPxH - srcY);
      if (srcW > 0 && srcH > 0) {
        ctx.drawImage(engine.terrainCanvas, srcX, srcY, srcW, srcH, srcX, srcY, srcW, srcH);
        // 2. Single-blit cached ore layer (0 per-tile draw calls!)
        ctx.drawImage(engine.oreCanvas, srcX, srcY, srcW, srcH, srcX, srcY, srcW, srcH);
      }

      // 3. Buildings in viewport
      for (let i = 0; i < engine.buildings.length; i++) {
        const b = engine.buildings[i];
        const bx = b.tx * TILE_PX;
        const by = b.ty * TILE_PX;
        const bw = b.w * TILE_PX;
        const bh = b.h * TILE_PX;
        if (bx + bw < camX || by + bh < camY || bx > camX + vw || by > camY + vh) continue;
        if (b.owner === 'ai' && engine.fog[b.ty * MAP_WIDTH + b.tx] === 0) continue;

        const spr = sprites.getBuilding(b.defId, b.faction);
        ctx.drawImage(spr, bx, by);

        if (b.defId === 'tech_lab') {
          const rcx = bx + 16;
          const rcy = by + 15.5;
          const ang = nowSec * 2.4 + b.id;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(rcx, rcy);
          ctx.lineTo(rcx + Math.cos(ang) * 5.5, rcy + Math.sin(ang) * 5.5);
          ctx.stroke();
        } else if (b.defId === 'conyard') {
          const pulse = 0.45 + 0.55 * Math.sin(nowSec * 3.6 + b.id);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(bx + 14, by + 14, 3, 2);
          ctx.globalAlpha = 1;
        }

        if (b.defId === 'pillbox') {
          const cx = bx + bw * 0.5;
          const cy = by + bh * 0.5;
          const cos = Math.cos(b.turretAngle) * zoom;
          const sin = Math.sin(b.turretAngle) * zoom;
          ctx.setTransform(cos, sin, -sin, cos, (cx - camX) * zoom, (cy - camY) * zoom);
          ctx.fillStyle = '#090d12';
          ctx.fillRect(1, -2, 7, 4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(2, -1, 6, 2);
          ctx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);
        }

        if (
          engine.selectedBuildingId === b.id &&
          (b.defId === 'barracks' || b.defId === 'war_factory') &&
          b.rallyX !== undefined &&
          b.rallyY !== undefined
        ) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(bx + bw / 2, by + bh / 2);
          ctx.lineTo(b.rallyX * TILE_PX, b.rallyY * TILE_PX);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (engine.selectedBuildingId === b.id || b.hp < b.maxHp) {
          if (engine.selectedBuildingId === b.id) {
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(bx - 1, by - 1, 5, 1);
            ctx.fillRect(bx - 1, by - 1, 1, 5);
            ctx.fillRect(bx + bw - 4, by - 1, 5, 1);
            ctx.fillRect(bx + bw, by - 1, 1, 5);
            ctx.fillRect(bx - 1, by + bh, 5, 1);
            ctx.fillRect(bx - 1, by + bh - 4, 1, 5);
            ctx.fillRect(bx + bw - 4, by + bh, 5, 1);
            ctx.fillRect(bx + bw, by + bh - 4, 1, 5);
          }
          const hpPct = Math.max(0, b.hp / b.maxHp);
          ctx.fillStyle = '#090d12';
          ctx.fillRect(bx, by - 4, bw, 3);
          ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#eab308' : '#ef4444';
          ctx.fillRect(bx, by - 4, bw * hpPct, 2);
        }

        if (b.repairing) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(bx + bw - 5, by + 2, 3, 3);
        }
      }

      // 4. Units in viewport (100+ FPS interpolated positions + smooth procedural limb/tread animation)
      const invAlpha = 1 - alpha;
      for (let i = 0; i < engine.units.length; i++) {
        const u = engine.units[i];
        const wx = u.prevX * invAlpha + u.x * alpha;
        const wy = u.prevY * invAlpha + u.y * alpha;
        const ux = wx * TILE_PX;
        const uy = wy * TILE_PX;
        if (ux < camX - 18 || uy < camY - 18 || ux > camX + vw + 18 || uy > camY + vh + 18) continue;

        const utx = Math.max(0, Math.min(MAP_WIDTH - 1, wx | 0));
        const uty = Math.max(0, Math.min(MAP_HEIGHT - 1, wy | 0));
        if (u.owner === 'ai' && engine.fog[uty * MAP_WIDTH + utx] !== 2) continue;

        const rig = sprites.getUnitRig(u.defId, u.faction);
        const animPhase = u.prevAnimPhase * invAlpha + u.animPhase * alpha;
        const strideAmp = u.prevStrideAmp * invAlpha + u.strideAmp * alpha;
        const sinP = Math.sin(animPhase);
        const cosP = Math.cos(animPhase);
        const isHover = u.defId === 'sol_paladin';
        const hoverBob = isHover ? Math.sin(nowSec * 5.2 + u.id) * 0.55 : 0;
        const gaitBob = Math.abs(sinP) * (rig.isInfantry ? 0.35 : 0.72) * strideAmp;
        const bob = gaitBob + hoverBob;

        // Ground shadow (skipped in fastFx potato mode)
        if (!p.fastFx && u.kind !== 'infantry') {
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.fillRect(ux - 7, uy - 5 + (isHover ? 1 : 0), 14, 12);
        }

        const bAngle = lerpAngle(u.prevBodyAngle, u.bodyAngle, alpha);
        const cosB = Math.cos(bAngle) * zoom;
        const sinB = Math.sin(bAngle) * zoom;
        const sxScreen = (ux - camX) * zoom;
        const syScreen = (uy - camY) * zoom;

        // Procedural smooth limbs (mechs, arachnids, infantry)
        if (rig.leftLimb && rig.rightLimb) {
          const strideDist = rig.isInfantry ? 1.5 : 2.35;
          const strideOffset = sinP * strideDist * strideAmp;
          const leftLift = Math.max(0, cosP) * (rig.isInfantry ? 0.25 : 0.45) * strideAmp;
          const rightLift = Math.max(0, -cosP) * (rig.isInfantry ? 0.25 : 0.45) * strideAmp;
          ctx.setTransform(cosB, sinB, -sinB, cosB, sxScreen, syScreen);
          ctx.drawImage(rig.leftLimb, -12 + strideOffset, -12 - leftLift);
          ctx.drawImage(rig.rightLimb, -12 - strideOffset, -12 - rightLift);
        }

        // Main chassis / torso lifted smoothly by stride bob or hover float
        ctx.setTransform(cosB, sinB, -sinB, cosB, sxScreen, (uy - bob - camY) * zoom);
        ctx.drawImage(rig.body, -12, -12);

        // Smooth continuous tread cleats for tanks and harvesters
        if (rig.hasTreads) {
          const cleatShift = ((animPhase * 2.2) % 3 + 3) % 3;
          const topY = rig.treadOffsetY - 12;
          const botY = 12 - rig.treadOffsetY - rig.treadHeight;
          ctx.fillStyle = '#56677d';
          for (let tx = -8 + cleatShift; tx < 7.5; tx += 3) {
            ctx.fillRect(tx, topY, 1.2, rig.treadHeight);
            ctx.fillRect(tx, botY, 1.2, rig.treadHeight);
          }
        }

        // Dynamic ore chunks glowing in Harvester hopper!
        if (u.kind === 'harvester' && u.oreCarried > 10) {
          const cap = UNIT_DEFS[u.defId]?.harvesterCapacity || 500;
          const fillW = Math.max(1, Math.min(6, Math.round((u.oreCarried / cap) * 6)));
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-6, -2, fillW, 4);
        }

        if (rig.turret) {
          const torsoYaw = u.kind === 'mech' ? sinP * 0.055 * strideAmp : 0;
          const tAngle = lerpAngle(u.prevTurretAngle, u.turretAngle, alpha) + torsoYaw;
          const recoilPx = u.recoil * 1.8;
          const rx = -Math.cos(tAngle) * recoilPx;
          const ry = -Math.sin(tAngle) * recoilPx - bob * 1.15;
          const cosT = Math.cos(tAngle) * zoom;
          const sinT = Math.sin(tAngle) * zoom;
          ctx.setTransform(cosT, sinT, -sinT, cosT, (ux + rx - camX) * zoom, (uy + ry - camY) * zoom);
          ctx.drawImage(rig.turret, -12, -12);
        }

        // Restore world transform for crisp unrotated HUD brackets & bars
        ctx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);

        const selected = engine.selectedUnitIds.has(u.id);
        if (selected) {
          ctx.fillStyle = '#4ade80';
          // 4 crisp corner brackets
          ctx.fillRect(ux - 9, uy - 9, 4, 1);
          ctx.fillRect(ux - 9, uy - 9, 1, 4);
          ctx.fillRect(ux + 5, uy - 9, 4, 1);
          ctx.fillRect(ux + 8, uy - 9, 1, 4);
          ctx.fillRect(ux - 9, uy + 8, 4, 1);
          ctx.fillRect(ux - 9, uy + 5, 1, 4);
          ctx.fillRect(ux + 5, uy + 8, 4, 1);
          ctx.fillRect(ux + 8, uy + 5, 1, 4);
        }
        if (selected || u.hp < u.maxHp) {
          const hpPct = Math.max(0, u.hp / u.maxHp);
          ctx.fillStyle = '#090d12';
          ctx.fillRect(ux - 7, uy - 12, 14, 3);
          ctx.fillStyle = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#eab308' : '#ef4444';
          ctx.fillRect(ux - 7, uy - 12, 14 * hpPct, 2);
        }
        if (u.rank > 0) {
          ctx.fillStyle = u.rank === 2 ? '#f59e0b' : '#38bdf8';
          ctx.fillRect(ux + 5, uy - 12, 3, 3);
        }
        if (u.defId === 'sol_bastion' && !p.fastFx) {
          ctx.globalAlpha = 0.16;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(ux, uy, 4.5 * TILE_PX, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (selected && u.targetX !== null && u.targetY !== null) {
          ctx.strokeStyle = u.attackMove ? '#f87171' : '#38bdf8';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(ux, uy);
          ctx.lineTo(u.targetX * TILE_PX, u.targetY * TILE_PX);
          for (let wi = 0; wi < u.waypoints.length; wi++) {
            const wp = u.waypoints[wi];
            ctx.lineTo(wp.x * TILE_PX, wp.y * TILE_PX);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = u.attackMove ? '#f87171' : '#fbbf24';
          ctx.fillRect(u.targetX * TILE_PX - 1, u.targetY * TILE_PX - 1, 2, 2);
          for (let wi = 0; wi < u.waypoints.length; wi++) {
            const wp = u.waypoints[wi];
            ctx.fillRect(wp.x * TILE_PX - 1, wp.y * TILE_PX - 1, 2, 2);
          }
        }
      }

      // Live Right-Drag / Left-Pin Curved Path Preview
      if (rightCurveRef.current.active && rightCurveRef.current.points.length > 0) {
        const pts = rightCurveRef.current.points;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(pts[0].x * TILE_PX, pts[0].y * TILE_PX);
        for (let pi = 1; pi < pts.length; pi++) {
          ctx.lineTo(pts[pi].x * TILE_PX, pts[pi].y * TILE_PX);
        }
        if (mouseWorldRef.current.inside) {
          ctx.lineTo(mouseWorldRef.current.x * TILE_PX, mouseWorldRef.current.y * TILE_PX);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fef08a';
        for (let pi = 0; pi < pts.length; pi++) {
          ctx.fillRect(pts[pi].x * TILE_PX - 1.5, pts[pi].y * TILE_PX - 1.5, 3, 3);
        }
      }

      // 5. Projectiles (interpolated at 100+ FPS, fixed pool)
      for (let i = 0; i < engine.projectiles.length; i++) {
        const pt = engine.projectiles[i];
        if (!pt.active) continue;
        const px = (pt.prevX * invAlpha + pt.x * alpha) * TILE_PX;
        const py = (pt.prevY * invAlpha + pt.y * alpha) * TILE_PX;
        const arc = pt.kind === 'mortar' ? Math.sin(pt.progress * Math.PI) * 14 : 0;
        if (pt.kind === 'cannon' || pt.kind === 'mortar') {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(px - 2, py - 2 - arc, 4, 4);
        } else if (pt.kind === 'rocket') {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        } else if (pt.kind === 'acid') {
          ctx.fillStyle = '#a3e635';
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        } else {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px - 1, py - 1, 2, 2);
        }
      }

      // 6. Particles (100+ FPS interpolated motion & life fade)
      for (let i = 0; i < engine.particles.length; i++) {
        const pt = engine.particles[i];
        if (!pt.active) continue;
        const px = (pt.prevX * invAlpha + pt.x * alpha) * TILE_PX;
        const py = (pt.prevY * invAlpha + pt.y * alpha) * TILE_PX;
        const life = pt.prevLife * invAlpha + pt.life * alpha;
        const t = Math.max(0, Math.min(1, life / pt.maxLife));

        if (pt.kind === 'laser') {
          const px2 = pt.x2 * TILE_PX;
          const py2 = pt.y2 * TILE_PX;
          ctx.globalAlpha = t;
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (pt.kind === 'tesla') {
          const px2 = pt.x2 * TILE_PX;
          const py2 = pt.y2 * TILE_PX;
          const mx = (px + px2) * 0.5 + (Math.random() - 0.5) * 10;
          const my = (py + py2) * 0.5 + (Math.random() - 0.5) * 10;
          ctx.globalAlpha = t;
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(mx, my);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (pt.kind === 'rail') {
          const px2 = pt.x2 * TILE_PX;
          const py2 = pt.y2 * TILE_PX;
          ctx.globalAlpha = t;
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px2, py2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (pt.kind === 'acid') {
          const r = Math.max(1.5, pt.size * t);
          ctx.globalAlpha = Math.min(1, t * 1.2);
          ctx.fillStyle = '#a3e635';
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
          ctx.globalAlpha = 1;
        } else if (pt.kind === 'explosion') {
          const r = Math.max(2, pt.size * (1.25 - t * 0.55));
          ctx.globalAlpha = Math.min(1, t * 1.3);
          ctx.fillStyle = t > 0.55 ? '#fef08a' : '#f97316';
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
          if (t > 0.45) {
            const coreR = r * 0.5;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px - coreR, py - coreR, coreR * 2, coreR * 2);
          }
          ctx.globalAlpha = 1;
        } else if (pt.kind === 'smoke') {
          ctx.globalAlpha = t * 0.65;
          ctx.fillStyle = pt.color;
          const sz = Math.max(1.5, pt.size * (1.1 - t * 0.4));
          ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = Math.min(1, t * 1.3);
          ctx.fillStyle = pt.color;
          const sz = Math.max(1, pt.size * t);
          ctx.fillRect(px, py, sz, sz);
          ctx.globalAlpha = 1;
        }
      }

      // 7. Single-blit Fog of War
      if (!(engine.debug.enabled && engine.debug.noFogOfWar)) {
        ctx.drawImage(engine.fogCanvas, 0, 0, mapPxW, mapPxH);
      }

      // 8. Floating Combat/Credit Text (100+ FPS interpolated rise)
      ctx.font = 'bold 8px monospace';
      for (let i = 0; i < engine.floatTexts.length; i++) {
        const ft = engine.floatTexts[i];
        if (!ft.active) continue;
        const fty = ft.prevY * invAlpha + ft.y * alpha;
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x * TILE_PX - 10, fty * TILE_PX);
      }
      ctx.globalAlpha = 1;

      // 9. Building Placement Preview
      if (engine.placementDefId && mouseWorldRef.current.inside) {
        const def = BUILDING_DEFS[engine.placementDefId];
        if (def) {
          const ptx = Math.floor(mouseWorldRef.current.x - def.widthTiles / 2 + 0.5);
          const pty = Math.floor(mouseWorldRef.current.y - def.heightTiles / 2 + 0.5);
          const valid = engine.canPlaceBuilding(def.id, 'player', ptx, pty);
          ctx.fillStyle = valid ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.45)';
          ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
          ctx.lineWidth = 1;
          ctx.fillRect(ptx * TILE_PX, pty * TILE_PX, def.widthTiles * TILE_PX, def.heightTiles * TILE_PX);
          ctx.strokeRect(ptx * TILE_PX, pty * TILE_PX, def.widthTiles * TILE_PX, def.heightTiles * TILE_PX);
        }
      }

      // 10. Selection Drag Box
      if (dragRef.current.active) {
        const x1 = dragRef.current.startWX * TILE_PX;
        const y1 = dragRef.current.startWY * TILE_PX;
        const x2 = dragRef.current.curWX * TILE_PX;
        const y2 = dragRef.current.curWY * TILE_PX;
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.abs(x2 - x1);
        const rh = Math.abs(y2 - y1);
        if (rw > 3 || rh > 3) {
          ctx.strokeStyle = '#4ade80';
          ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
          ctx.fillRect(rx, ry, rw, rh);
          ctx.strokeRect(rx, ry, rw, rh);
        }
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        raf = requestAnimationFrame(tick);
        return;
      }

      const rawDt = Math.min(0.06, (now - lastTime) / 1000);
      lastTime = now;

      const p = perfRef.current;

      // Damped camera panning runs at full display rate for zero-stutter scrolling
      if (engine.phase === 'PLAYING') {
        const targetPanSpeed = 240;
        let tvx = 0;
        let tvy = 0;
        const keys = keysRef.current;
        if (keys.has('w') || keys.has('arrowup')) tvy -= targetPanSpeed;
        if (keys.has('s') || keys.has('arrowdown')) tvy += targetPanSpeed;
        if (keys.has('a') || keys.has('arrowleft')) tvx -= targetPanSpeed;
        if (keys.has('d') || keys.has('arrowright')) tvx += targetPanSpeed;

        if (p.edgeScroll && mouseWorldRef.current.inside && canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          const mx = mouseWorldRef.current.screenX;
          const my = mouseWorldRef.current.screenY;
          const margin = 16;
          if (mx < margin) tvx -= targetPanSpeed * 0.9;
          else if (mx > rect.width - margin) tvx += targetPanSpeed * 0.9;
          if (my < margin) tvy -= targetPanSpeed * 0.9;
          else if (my > rect.height - margin) tvy += targetPanSpeed * 0.9;
        }

        const lerpFactor = Math.min(1, rawDt * 14);
        camVelRef.current.vx += (tvx - camVelRef.current.vx) * lerpFactor;
        camVelRef.current.vy += (tvy - camVelRef.current.vy) * lerpFactor;

        if (Math.abs(camVelRef.current.vx) > 0.5 || Math.abs(camVelRef.current.vy) > 0.5) {
          engine.camX += camVelRef.current.vx * rawDt;
          engine.camY += camVelRef.current.vy * rawDt;
          engine.clampCamera();
        }
      }

      const minFrameTime =
        p.fpsCap === 30 ? 1 / 31 : p.fpsCap === 60 ? 1 / 61 : p.fpsCap === 100 ? 1 / 101 : 0;
      frameAccum += rawDt;

      if (frameAccum >= minFrameTime) {
        const tStart = performance.now();
        const renderDt = frameAccum;
        frameAccum = 0;

        if (engine.phase === 'PLAYING') {
          simAccum += renderDt;
          let steps = 0;
          while (simAccum >= SIM_DT && steps < 3) {
            engine.update(SIM_DT);
            simAccum -= SIM_DT;
            steps++;
          }
          if (steps >= 3) simAccum = 0;
        }

        const alpha = engine.phase === 'PLAYING' ? Math.min(1, simAccum / SIM_DT) : 1;
        renderWorld(alpha, now * 0.001);

        minimapTick++;
        if (minimapTick >= 6) {
          minimapTick = 0;
          renderMinimap();
        }

        hudTimer += renderDt;
        if (hudTimer >= 0.16 || engine.phase === 'GAME_OVER') {
          hudTimer = 0;
          onHudUpdate(engine.getHudSnapshot());
        }

        workAccumMs += performance.now() - tStart;
        fpsFrames++;
        fpsWindow += renderDt;
        if (fpsWindow >= 0.5) {
          onFpsUpdate(Math.round(fpsFrames / fpsWindow), Number((workAccumMs / fpsFrames).toFixed(1)));
          fpsFrames = 0;
          fpsWindow = 0;
          workAccumMs = 0;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
        frameAccum = 0;
        simAccum = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(tick);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(raf);
    };
  }, [engine, minimapRef, onHudUpdate, onFpsUpdate]);

  const toWorldTile = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const normX = sx / rect.width;
    const normY = sy / rect.height;
    const px = normX * engine.viewWorldW + engine.camX;
    const py = normY * engine.viewWorldH + engine.camY;
    return { wx: px / TILE_PX, wy: py / TILE_PX, sx, sy };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (engine.phase !== 'PLAYING') return;
    const { wx, wy } = toWorldTile(e.clientX, e.clientY);

    if (e.button === 2) {
      if (engine.placementDefId) {
        engine.placementDefId = null;
        onHudUpdate(engine.getHudSnapshot());
        return;
      }
      if (engine.commandMode !== 'normal') {
        engine.commandMode = 'normal';
        onHudUpdate(engine.getHudSnapshot());
        return;
      }
      if (engine.selectedUnitIds.size > 0) {
        rightCurveRef.current = { active: true, points: [{ x: wx, y: wy }] };
      } else {
        engine.issueOrder(wx, wy, false);
        onHudUpdate(engine.getHudSnapshot());
      }
      return;
    }

    if (e.button === 0) {
      // Left-clicking while holding right mouse pins curved track points directly
      if (rightCurveRef.current.active) {
        if (rightCurveRef.current.points.length < 22) {
          rightCurveRef.current.points.push({ x: wx, y: wy });
        }
        return;
      }

      if (engine.placementDefId) {
        const def = BUILDING_DEFS[engine.placementDefId];
        if (def) {
          const ptx = Math.floor(wx - def.widthTiles / 2 + 0.5);
          const pty = Math.floor(wy - def.heightTiles / 2 + 0.5);
          engine.tryPlacePlayerBuilding(ptx, pty);
          onHudUpdate(engine.getHudSnapshot());
        }
        return;
      }

      if (engine.commandMode === 'repair' || engine.commandMode === 'sell') {
        engine.sellOrRepairAt(wx, wy);
        onHudUpdate(engine.getHudSnapshot());
        return;
      }

      if (engine.commandMode === 'attack_move') {
        engine.issueOrder(wx, wy, true, e.shiftKey);
        if (!e.shiftKey) engine.commandMode = 'normal';
        onHudUpdate(engine.getHudSnapshot());
        return;
      }

      if (engine.commandMode === 'waypoint') {
        engine.issueOrder(wx, wy, false, true);
        onHudUpdate(engine.getHudSnapshot());
        return;
      }

      dragRef.current = {
        active: true,
        startWX: wx,
        startWY: wy,
        curWX: wx,
        curWY: wy,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { wx, wy, sx, sy } = toWorldTile(e.clientX, e.clientY);
    mouseWorldRef.current = { x: wx, y: wy, inside: true, screenX: sx, screenY: sy };
    if (dragRef.current.active) {
      dragRef.current.curWX = wx;
      dragRef.current.curWY = wy;
    }
    if (rightCurveRef.current.active) {
      const pts = rightCurveRef.current.points;
      const last = pts[pts.length - 1];
      if (last && pts.length < 22 && Math.hypot(wx - last.x, wy - last.y) >= 1.55) {
        pts.push({ x: wx, y: wy });
      }
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2 && rightCurveRef.current.active) {
      const pts = rightCurveRef.current.points;
      rightCurveRef.current.active = false;
      rightCurveRef.current.points = [];
      if (pts.length >= 2) {
        engine.issueCurvePath(pts, e.shiftKey);
      } else if (pts.length === 1) {
        engine.issueOrder(pts[0].x, pts[0].y, false, e.shiftKey);
      }
      onHudUpdate(engine.getHudSnapshot());
      return;
    }

    if (e.button === 0 && dragRef.current.active) {
      const d = dragRef.current;
      d.active = false;
      const clickedUnit = engine.selectByBox(d.startWX, d.startWY, d.curWX, d.curWY, e.shiftKey);
      const nowMs = performance.now();
      if (clickedUnit) {
        const prev = lastUnitClickRef.current;
        if (nowMs - prev.time <= 360 && prev.defId === clickedUnit.defId) {
          const minTX = engine.camX / TILE_PX;
          const minTY = engine.camY / TILE_PX;
          const maxTX = (engine.camX + engine.viewWorldW) / TILE_PX;
          const maxTY = (engine.camY + engine.viewWorldH) / TILE_PX;
          engine.selectVisibleByType(clickedUnit.defId, minTX, minTY, maxTX, maxTY, e.shiftKey);
          lastUnitClickRef.current = { time: 0, defId: '' };
        } else {
          lastUnitClickRef.current = { time: nowMs, defId: clickedUnit.defId };
        }
      } else {
        lastUnitClickRef.current = { time: 0, defId: '' };
      }
      onHudUpdate(engine.getHudSnapshot());
    }
  };

  const cursorClass =
    engine.placementDefId
      ? 'cursor-cell'
      : engine.commandMode === 'attack_move' || engine.commandMode === 'waypoint'
      ? 'cursor-crosshair'
      : engine.commandMode === 'sell' || engine.commandMode === 'repair'
      ? 'cursor-pointer'
      : 'cursor-default';

  return (
    <div ref={containerRef} className="flex-1 h-full relative overflow-hidden bg-[#07090c]">
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          mouseWorldRef.current.inside = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`w-full h-full block pixelated ${cursorClass}`}
      />
    </div>
  );
}

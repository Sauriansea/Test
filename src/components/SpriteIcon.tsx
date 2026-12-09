import { memo, useEffect, useRef } from 'react';
import { sprites } from '../game/sprites';
import { FactionId } from '../game/types';

interface SpriteIconProps {
  kind: 'building' | 'unit';
  defId: string;
  faction: FactionId;
  size?: number;
  animateMech?: boolean;
  className?: string;
}

export const SpriteIcon = memo(function SpriteIcon({
  kind,
  defId,
  faction,
  size = 36,
  animateMech = false,
  className = '',
}: SpriteIconProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();
    let phase = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (kind === 'building') {
        const spr = sprites.getBuilding(defId, faction);
        const scale = Math.min(canvas.width / spr.width, canvas.height / spr.height);
        const dw = Math.floor(spr.width * scale);
        const dh = Math.floor(spr.height * scale);
        ctx.drawImage(
          spr,
          Math.floor((canvas.width - dw) / 2),
          Math.floor((canvas.height - dh) / 2),
          dw,
          dh
        );
      } else {
        const rig = sprites.getUnitRig(defId, faction);
        const sinP = animateMech ? Math.sin(phase) : 0;
        const cosP = animateMech ? Math.cos(phase) : 0;
        const bob = animateMech ? Math.abs(sinP) * 0.7 : 0;

        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        const scale = Math.min(canvas.width, canvas.height) / 22;
        ctx.scale(scale, scale);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(-7, -5, 14, 11);
        if (animateMech) {
          ctx.rotate(-0.35);
        }
        if (rig.leftLimb && rig.rightLimb) {
          const stride = sinP * 2.2;
          const lLift = Math.max(0, cosP) * 0.4;
          const rLift = Math.max(0, -cosP) * 0.4;
          ctx.drawImage(rig.leftLimb, -12 + stride, -12 - lLift);
          ctx.drawImage(rig.rightLimb, -12 - stride, -12 - rLift);
        }
        ctx.drawImage(rig.body, -12, -12 - bob);
        if (rig.turret) {
          if (animateMech) {
            ctx.save();
            ctx.translate(0, -bob);
            ctx.rotate(sinP * 0.06);
            ctx.drawImage(rig.turret, -12, -12);
            ctx.restore();
          } else {
            ctx.drawImage(rig.turret, -12, -12);
          }
        }
        ctx.restore();
      }
    };

    draw();

    if (animateMech) {
      let lastDraw = lastTime;
      const loop = (now: number) => {
        if (!document.hidden && now - lastDraw >= 32) {
          const dt = Math.min(0.08, (now - lastTime) / 1000);
          lastTime = now;
          lastDraw = now;
          phase += dt * 6.5;
          draw();
        } else if (document.hidden) {
          lastTime = now;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [kind, defId, faction, size, animateMech]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`pixelated shrink-0 ${className}`}
    />
  );
});

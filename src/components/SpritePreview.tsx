import { useEffect, useRef } from 'react';
import { sprites } from '../game/sprites';
import { AnimState, EnemyKind, HeroClassId, HeroSkinId } from '../game/types';
import { HERO_CLASSES } from '../game/upgrades';

interface SpritePreviewProps {
  hero: HeroClassId;
  skin?: HeroSkinId;
  active?: boolean;
  size?: number;
}

export function SpritePreview({ hero, skin = 'classic', active = false, size = 84 }: SpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    sprites.ensureInit();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (ts: number) => {
      const elapsed = (ts - start) / 1000;
      let state: AnimState = 'idle';
      let frame = Math.floor(elapsed * 4.5);

      if (active) {
        const cycle = elapsed % 3.2;
        if (cycle < 1.35) {
          state = 'run';
          frame = Math.floor(cycle * 10);
        } else if (cycle < 2.2) {
          state = 'attack';
          frame = Math.min(3, Math.floor(((cycle - 1.35) / 0.85) * 4));
        } else {
          state = 'idle';
          frame = Math.floor(cycle * 5);
        }
      }

      const pack = sprites.getHero(hero, skin, state, frame);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.82, w * 0.22, h * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawScale = Math.floor((size * 0.82) / pack.normal.width);
      const dw = pack.normal.width * Math.max(2, drawScale);
      const dh = pack.normal.height * Math.max(2, drawScale);
      ctx.drawImage(
        pack.normal,
        Math.round((w - dw) / 2),
        Math.round(h * 0.84 - dh),
        dw,
        dh
      );

      if (active && state === 'attack' && frame >= 1 && frame <= 2) {
        const col = HERO_CLASSES[hero].accent;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = frame === 1 ? 0.85 : 0.45;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w * 0.54, h * 0.52, w * 0.28, -0.9, 0.8);
        ctx.stroke();
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [hero, skin, active, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="pixelated shrink-0"
      aria-hidden="true"
    />
  );
}

interface EnemySpritePreviewProps {
  kind: EnemyKind;
  size?: number;
  accent?: string;
  discovered?: boolean;
}

export function EnemySpritePreview({
  kind,
  size = 56,
  accent = '#fbbf24',
  discovered = true,
}: EnemySpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    sprites.ensureInit();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const isBoss = kind === 'warden' || kind === 'dreadlord' || kind === 'star_eater';

    const draw = (ts: number) => {
      const elapsed = (ts - start) / 1000;
      const frame = Math.floor(elapsed * (kind === 'loot_goblin' || kind === 'bat' ? 7 : 4.5));
      const pack = sprites.getEnemy(kind, frame);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;

      if (isBoss && discovered) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.28 + Math.sin(elapsed * 3.5) * 0.14;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.8, w * 0.34, h * 0.09, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.82, w * (isBoss ? 0.28 : 0.22), h * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();

      const maxDim = Math.max(pack.normal.width, pack.normal.height);
      const scale = Math.max(1.5, (size * (isBoss ? 0.84 : 0.78)) / maxDim);
      const dw = Math.round(pack.normal.width * scale);
      const dh = Math.round(pack.normal.height * scale);
      const bob = Math.sin(elapsed * 4.2) * (kind === 'bat' || kind === 'frost_wisp' || kind === 'jelly' || kind === 'seraph' ? 2.5 : 0.8);

      ctx.save();
      if (!discovered) {
        ctx.filter = 'brightness(0.16) contrast(1.4)';
        ctx.globalAlpha = 0.72;
      }
      ctx.drawImage(
        pack.normal,
        Math.round((w - dw) / 2),
        Math.round(h * 0.84 - dh - bob),
        dw,
        dh
      );
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [kind, size, accent, discovered]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="pixelated shrink-0"
      aria-hidden="true"
    />
  );
}


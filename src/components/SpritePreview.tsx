import { useEffect, useRef } from 'react';
import { sprites } from '../game/sprites';
import { AnimState, HeroClassId } from '../game/types';

interface SpritePreviewProps {
  hero: HeroClassId;
  active?: boolean;
  size?: number;
}

export function SpritePreview({ hero, active = false, size = 84 }: SpritePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    sprites.ensureInit();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let start = performance.now();

    const draw = (ts: number) => {
      const elapsed = (ts - start) / 1000;
      // When hovered/selected, showcase full animation cycle (idle -> run -> attack)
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

      const pack = sprites.getHero(hero, state, frame);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.82, w * 0.22, h * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scale sprite crisply into preview frame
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

      // Subtle slash glint during attack preview
      if (active && state === 'attack' && frame >= 1 && frame <= 2) {
        const col = hero === 'vanguard' ? '#f87171' : hero === 'arcanist' ? '#38bdf8' : '#4ade80';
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
  }, [hero, active, size]);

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

import { AnimState, EnemyKind, HeroClassId } from './types';

// Palette dictionary helper: render pixel matrix strings to crisp offscreen canvases
function bakePixelCanvas(rows: string[], palette: Record<string, string>): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 1;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

// Create a solid white silhouette flash frame for juicy RPG hit feedback
function bakeFlashCanvas(src: HTMLCanvasElement, tint = '#fff7e6'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, src.width, src.height);
  return canvas;
}

// Helper to add a crisp 1px dark outline around non-transparent pixels
function addOutline(src: HTMLCanvasElement, outlineColor = '#0c0f17'): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const canvas = document.createElement('canvas');
  canvas.width = w + 2;
  canvas.height = h + 2;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 1, 1);
  const img = ctx.getImageData(0, 0, w + 2, h + 2);
  const d = img.data;
  const out = document.createElement('canvas');
  out.width = w + 2;
  out.height = h + 2;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = false;

  const isSolid = (px: number, py: number) => {
    if (px < 0 || py < 0 || px >= w + 2 || py >= h + 2) return false;
    return d[(py * (w + 2) + px) * 4 + 3] > 20;
  };

  octx.fillStyle = outlineColor;
  for (let y = 0; y < h + 2; y++) {
    for (let x = 0; x < w + 2; x++) {
      if (isSolid(x, y)) continue;
      if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
        octx.fillRect(x, y, 1, 1);
      }
    }
  }
  octx.drawImage(src, 1, 1);
  return out;
}

// Helper to shift rows vertically (breathing/bobbing) or composite pixel weapons
function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export interface SpritePack {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
}

// Build rich multi-frame articulated pixel hero sprites (24×24 logical canvas with outline)
function buildHeroFrame(
  hero: HeroClassId,
  anim: AnimState,
  frame: number
): SpritePack {
  const [c, ctx] = createCanvas(22, 22);

  // Palette per hero class
  const palettes = {
    vanguard: {
      capeDark: '#7f1d1d',
      cape: '#b91c1c',
      capeHi: '#ef4444',
      metalDark: '#475569',
      metal: '#94a3b8',
      metalHi: '#e2e8f0',
      gold: '#f59e0b',
      goldHi: '#fde68a',
      skin: '#f3c69f',
      boot: '#3f2e21',
      blade: '#e2e8f0',
      bladeEdge: '#ffffff',
      eye: '#0f172a',
    },
    arcanist: {
      capeDark: '#172554',
      cape: '#1d4ed8',
      capeHi: '#38bdf8',
      metalDark: '#312e81',
      metal: '#6366f1',
      metalHi: '#a5b4fc',
      gold: '#fbbf24',
      goldHi: '#fef3c7',
      skin: '#eec39a',
      boot: '#1e1b4b',
      blade: '#38bdf8',
      bladeEdge: '#e0f2fe',
      eye: '#7dd3fc',
    },
    ranger: {
      capeDark: '#14532d',
      cape: '#15803d',
      capeHi: '#4ade80',
      metalDark: '#422006',
      metal: '#78350f',
      metalHi: '#b45309',
      gold: '#eab308',
      goldHi: '#fef08a',
      skin: '#f1c27d',
      boot: '#3b2416',
      blade: '#d6d3d1',
      bladeEdge: '#ffffff',
      eye: '#0f172a',
    },
  };
  const p = palettes[hero];

  // Articulation parameters per animation state & frame
  let bobY = 0;
  let leanX = 0;
  let leftLegX = 8;
  let leftLegY = 17;
  let rightLegX = 12;
  let rightLegY = 17;
  let capeWave = 0;
  let armSwing = 0;
  let weaponAngle: 'rest' | 'windup' | 'strike' | 'follow' | 'cast' | 'draw' = 'rest';
  let deathCollapse = 0;

  if (anim === 'idle') {
    bobY = [0, 0, 1, 0][frame % 4];
    capeWave = [0, 1, 1, 0][frame % 4];
    weaponAngle = 'rest';
  } else if (anim === 'run') {
    const stride = [-2, -1, 0, 2, 1, 0][frame % 6];
    const liftL = [0, -1, -2, 0, 0, 0][frame % 6];
    const liftR = [0, 0, 0, 0, -1, -2][frame % 6];
    bobY = [0, -1, 0, 0, -1, 0][frame % 6];
    leanX = 1;
    leftLegX = 8 + stride;
    leftLegY = 17 + liftL;
    rightLegX = 12 - stride;
    rightLegY = 17 + liftR;
    capeWave = [1, 2, 1, 2, 3, 2][frame % 6];
    armSwing = stride;
  } else if (anim === 'attack') {
    const seq = ['windup', 'strike', 'follow', 'rest'] as const;
    weaponAngle = seq[frame % 4];
    leanX = [0, 2, 1, 0][frame % 4];
    bobY = [0, 1, 0, 0][frame % 4];
    capeWave = [0, 2, 3, 1][frame % 4];
    armSwing = [-1, 2, 1, 0][frame % 4];
  } else if (anim === 'dash') {
    leanX = 2;
    bobY = 1;
    leftLegX = 6;
    rightLegX = 10;
    capeWave = 3 + (frame % 2);
    weaponAngle = 'strike';
  } else if (anim === 'hurt') {
    leanX = -2;
    bobY = 1;
    capeWave = -1;
  } else if (anim === 'death') {
    deathCollapse = frame % 3;
  }

  // Death frames: progressive collapse
  if (deathCollapse >= 2) {
    // Lying flat on ground
    px(ctx, 4, 15, 7, 4, p.capeDark);
    px(ctx, 6, 14, 7, 4, p.cape);
    px(ctx, 11, 14, 5, 4, p.metal);
    px(ctx, 15, 13, 4, 4, p.skin);
    px(ctx, 16, 12, 3, 2, hero === 'arcanist' ? p.cape : hero === 'vanguard' ? p.metalHi : p.capeHi);
    px(ctx, 2, 16, 3, 2, p.boot);
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  const collapseY = deathCollapse === 1 ? 3 : 0;
  const cx = leanX;
  const cy = bobY + collapseY;

  // Back cape / mantle (animated flutter!)
  px(ctx, 4 + cx - capeWave * 0.5, 9 + cy, 5, 7, p.capeDark);
  px(ctx, 5 + cx - capeWave * 0.7, 10 + cy, 4, 6, p.cape);
  if (capeWave >= 2) {
    px(ctx, 2 + cx, 13 + cy, 3, 3, p.capeDark);
    px(ctx, 3 + cx, 12 + cy, 2, 2, p.cape);
  }
  px(ctx, 5 + cx, 9 + cy, 2, 2, p.capeHi);

  // Legs / boots
  px(ctx, leftLegX, leftLegY + collapseY * 0.5, 3, 3, p.boot);
  px(ctx, leftLegX, leftLegY - 1 + collapseY * 0.5, 2, 2, p.metalDark);
  px(ctx, rightLegX, rightLegY + collapseY * 0.5, 3, 3, p.boot);
  px(ctx, rightLegX, rightLegY - 1 + collapseY * 0.5, 2, 2, p.metalDark);

  // Torso / armor / robe
  if (hero === 'vanguard') {
    px(ctx, 8 + cx, 10 + cy, 6, 6, p.metalDark);
    px(ctx, 9 + cx, 10 + cy, 4, 5, p.metal);
    px(ctx, 9 + cx, 10 + cy, 2, 2, p.metalHi);
    // Gold belt & emblem
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.gold);
    px(ctx, 10 + cx, 11 + cy, 2, 2, p.gold);
    // Shoulder pauldron
    px(ctx, 7 + cx, 10 + cy, 2, 2, p.metalHi);
  } else if (hero === 'arcanist') {
    px(ctx, 7 + cx, 11 + cy, 8, 6, p.capeDark);
    px(ctx, 8 + cx, 10 + cy, 6, 7, p.cape);
    px(ctx, 9 + cx, 11 + cy, 3, 5, p.metal);
    px(ctx, 10 + cx, 10 + cy, 2, 6, p.gold);
    px(ctx, 8 + cx, 13 + cy, 6, 1, p.goldHi);
  } else {
    // Ranger tunic + leather chest strap
    px(ctx, 8 + cx, 10 + cy, 6, 6, p.capeDark);
    px(ctx, 8 + cx, 10 + cy, 5, 5, p.cape);
    px(ctx, 9 + cx, 10 + cy, 1, 5, p.metal);
    px(ctx, 10 + cx, 12 + cy, 2, 1, p.metalHi);
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.metalDark);
    px(ctx, 10 + cx, 14 + cy, 2, 1, p.gold);
  }

  // Head & Class Headgear
  if (hero === 'vanguard') {
    // Steel knight helmet + crimson plume
    px(ctx, 8 + cx, 4 + cy, 6, 6, p.metalDark);
    px(ctx, 9 + cx, 4 + cy, 4, 4, p.metal);
    px(ctx, 9 + cx, 4 + cy, 3, 1, p.metalHi);
    // Visor slit
    px(ctx, 10 + cx, 7 + cy, 4, 2, '#0f172a');
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.goldHi);
    // Plume waving
    px(ctx, 7 + cx - (capeWave > 1 ? 1 : 0), 2 + cy, 4, 2, p.cape);
    px(ctx, 8 + cx, 2 + cy, 2, 1, p.capeHi);
  } else if (hero === 'arcanist') {
    // Pointed wizard hat / hood with glowing eyes
    px(ctx, 8 + cx, 6 + cy, 6, 4, p.capeDark);
    px(ctx, 9 + cx, 7 + cy, 4, 2, '#0b1020');
    px(ctx, 10 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.eye);
    // Hat brim
    px(ctx, 6 + cx, 5 + cy, 10, 2, p.cape);
    px(ctx, 7 + cx, 5 + cy, 8, 1, p.gold);
    // Cone tip
    px(ctx, 8 + cx, 3 + cy, 5, 2, p.cape);
    px(ctx, 9 + cx - (capeWave > 1 ? 1 : 0), 1 + cy, 3, 2, p.capeHi);
  } else {
    // Hooded ranger with warm scarf
    px(ctx, 8 + cx, 5 + cy, 6, 5, p.capeDark);
    px(ctx, 9 + cx, 6 + cy, 4, 4, p.skin);
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 10 + cx, 7 + cy, 1, 1, p.eye);
    // Hood top & feather
    px(ctx, 7 + cx, 4 + cy, 7, 2, p.cape);
    px(ctx, 8 + cx, 4 + cy, 4, 1, p.capeHi);
    px(ctx, 7 + cx, 2 + cy, 2, 2, p.goldHi);
    // Neck scarf
    px(ctx, 8 + cx, 9 + cy, 6, 2, p.metal);
  }

  // Class Weapons & Shield / Staff / Bow articulated per frame!
  if (hero === 'vanguard') {
    // Kite shield on front arm
    px(ctx, 13 + cx, 11 + cy + (armSwing > 0 ? 1 : 0), 4, 5, p.metalDark);
    px(ctx, 14 + cx, 11 + cy + (armSwing > 0 ? 1 : 0), 2, 4, p.cape);
    px(ctx, 14 + cx, 12 + cy + (armSwing > 0 ? 1 : 0), 2, 1, p.goldHi);

    // Broadsword angle
    if (weaponAngle === 'windup') {
      px(ctx, 10 + cx, 1 + cy, 2, 7, p.blade);
      px(ctx, 10 + cx, 1 + cy, 1, 6, p.bladeEdge);
      px(ctx, 9 + cx, 8 + cy, 4, 1, p.gold);
    } else if (weaponAngle === 'strike') {
      px(ctx, 15 + cx, 10 + cy, 6, 2, p.blade);
      px(ctx, 16 + cx, 10 + cy, 5, 1, p.bladeEdge);
      px(ctx, 14 + cx, 9 + cy, 1, 4, p.gold);
    } else if (weaponAngle === 'follow') {
      px(ctx, 14 + cx, 14 + cy, 6, 2, p.blade);
      px(ctx, 15 + cx, 15 + cy, 5, 1, p.bladeEdge);
      px(ctx, 13 + cx, 13 + cy, 1, 3, p.gold);
    } else {
      px(ctx, 15 + cx, 5 + cy + (bobY ? 1 : 0), 2, 7, p.blade);
      px(ctx, 16 + cx, 5 + cy + (bobY ? 1 : 0), 1, 6, p.bladeEdge);
      px(ctx, 14 + cx, 12 + cy + (bobY ? 1 : 0), 4, 1, p.gold);
    }
  } else if (hero === 'arcanist') {
    // Rune staff + glowing orb
    const sy = weaponAngle === 'strike' ? -1 : weaponAngle === 'windup' ? -2 : 0;
    const sx = weaponAngle === 'strike' ? 2 : 0;
    px(ctx, 15 + cx + sx, 5 + cy + sy, 1, 11, p.metalDark);
    px(ctx, 15 + cx + sx, 5 + cy + sy, 1, 3, p.gold);
    // Floating orb crystal
    px(ctx, 14 + cx + sx, 2 + cy + sy, 3, 3, p.blade);
    px(ctx, 15 + cx + sx, 3 + cy + sy, 1, 1, p.bladeEdge);
    if (weaponAngle === 'strike' || weaponAngle === 'follow') {
      px(ctx, 13 + cx + sx, 1 + cy + sy, 1, 1, p.bladeEdge);
      px(ctx, 17 + cx + sx, 1 + cy + sy, 1, 1, p.bladeEdge);
      px(ctx, 18 + cx + sx, 3 + cy + sy, 1, 1, p.blade);
    }
  } else {
    // Recurve bow + arrow
    const pull = weaponAngle === 'windup' ? -2 : weaponAngle === 'strike' ? 1 : 0;
    px(ctx, 15 + cx, 7 + cy, 2, 2, p.metalHi);
    px(ctx, 16 + cx, 9 + cy, 2, 5, p.metal);
    px(ctx, 15 + cx, 14 + cy, 2, 2, p.metalHi);
    // Bowstring
    px(ctx, 14 + cx + pull * 0.5, 8 + cy, 1, 7, '#e5e7eb');
    // Knocked arrow
    if (weaponAngle === 'windup' || weaponAngle === 'rest') {
      px(ctx, 13 + cx + pull, 11 + cy, 6, 1, p.goldHi);
      px(ctx, 19 + cx + pull, 11 + cy, 2, 1, p.bladeEdge);
    }
    if (weaponAngle === 'strike') {
      px(ctx, 17 + cx, 11 + cy, 4, 1, p.goldHi);
    }
  }

  const out = addOutline(c);
  return { normal: out, flash: bakeFlashCanvas(out) };
}

// Build animated enemy pixel sprites
function buildEnemyFrame(kind: EnemyKind, frame: number): SpritePack {
  if (kind === 'slime') {
    const f = frame % 4;
    const [c, ctx] = createCanvas(16, 14);
    const squashX = [0, 1, 0, -1][f];
    const squashY = [0, -1, 1, 0][f];
    const base = '#10b981';
    const hi = '#6ee7b7';
    const dark = '#047857';
    px(ctx, 3 - squashX, 5 - squashY, 10 + squashX * 2, 7 + squashY, dark);
    px(ctx, 4 - squashX, 4 - squashY, 8 + squashX * 2, 6 + squashY, base);
    px(ctx, 5 - squashX, 5 - squashY, 3, 2, hi);
    // Expressive eyes
    px(ctx, 6, 7 - squashY * 0.5, 1, 2, '#052e16');
    px(ctx, 10, 7 - squashY * 0.5, 1, 2, '#052e16');
    px(ctx, 6, 7 - squashY * 0.5, 1, 1, '#ecfdf5');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'skeleton') {
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(18, 20);
    const bone = '#e2e8f0';
    const shade = '#94a3b8';
    const cloth = '#475569';
    const rust = '#b45309';
    // Skull
    px(ctx, 6, 2 + bob, 6, 5, bone);
    px(ctx, 7, 6 + bob, 4, 2, shade);
    px(ctx, 7, 4 + bob, 1, 1, '#0f172a');
    px(ctx, 10, 4 + bob, 1, 1, '#f43f5e');
    // Ribcage
    px(ctx, 6, 8 + bob, 6, 5, bone);
    px(ctx, 7, 9 + bob, 4, 1, shade);
    px(ctx, 7, 11 + bob, 4, 1, shade);
    px(ctx, 6, 12 + bob, 6, 2, cloth);
    // Legs
    px(ctx, 6 + leg, 14, 2, 4, bone);
    px(ctx, 10 - leg, 14, 2, 4, shade);
    // Rusted sword
    px(ctx, 13, 7 + bob + leg, 2, 6, rust);
    px(ctx, 12, 11 + bob + leg, 4, 1, shade);
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'bat') {
    const f = frame % 4;
    const wingY = [-2, 0, 2, 0][f];
    const bodyY = [0, 1, 0, -1][f];
    const [c, ctx] = createCanvas(18, 14);
    const body = '#4c1d95';
    const wing = '#6d28d9';
    const hi = '#a78bfa';
    // Wings
    px(ctx, 1, 5 + wingY, 5, 3, wing);
    px(ctx, 2, 4 + wingY, 3, 2, hi);
    px(ctx, 12, 5 + wingY, 5, 3, wing);
    px(ctx, 13, 4 + wingY, 3, 2, hi);
    // Body + ears
    px(ctx, 6, 4 + bodyY, 6, 6, body);
    px(ctx, 6, 2 + bodyY, 2, 2, hi);
    px(ctx, 10, 2 + bodyY, 2, 2, hi);
    // Glowing amber eyes
    px(ctx, 7, 6 + bodyY, 1, 1, '#fbbf24');
    px(ctx, 10, 6 + bodyY, 1, 1, '#fbbf24');
    // Fangs
    px(ctx, 8, 8 + bodyY, 1, 1, '#f8fafc');
    px(ctx, 10, 8 + bodyY, 1, 1, '#f8fafc');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'imp') {
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(18, 18);
    const body = '#be123c';
    const hi = '#fb7185';
    const dark = '#881337';
    // Horns
    px(ctx, 5, 1 + bob, 2, 3, '#fde68a');
    px(ctx, 11, 1 + bob, 2, 3, '#fde68a');
    // Head + body
    px(ctx, 5, 4 + bob, 8, 6, body);
    px(ctx, 6, 4 + bob, 4, 2, hi);
    px(ctx, 6, 6 + bob, 2, 1, '#fde047');
    px(ctx, 10, 6 + bob, 2, 1, '#fde047');
    px(ctx, 6, 10 + bob, 6, 5, dark);
    // Ember orb in hand
    px(ctx, 13, 8 + bob, 3, 3, '#f97316');
    px(ctx, 14, 9 + bob, 1, 1, '#fef08a');
    // Legs
    px(ctx, 6, 14, 2, 2, body);
    px(ctx, 10, 14, 2, 2, body);
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'knight') {
    const f = frame % 4;
    const bob = [0, 1, 0, 1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(22, 24);
    // Dark armored crypt knight
    px(ctx, 6, 2 + bob, 10, 3, '#e11d48'); // crimson plume
    px(ctx, 6, 4 + bob, 10, 7, '#334155');
    px(ctx, 7, 4 + bob, 4, 2, '#64748b');
    px(ctx, 8, 7 + bob, 7, 2, '#0f172a');
    px(ctx, 10, 7 + bob, 2, 1, '#fb7185'); // glowing visor
    // Heavy armor torso
    px(ctx, 4, 10 + bob, 14, 8, '#1e293b');
    px(ctx, 6, 11 + bob, 10, 6, '#475569');
    px(ctx, 8, 12 + bob, 6, 2, '#f59e0b');
    // Legs
    px(ctx, 6 + leg, 18, 4, 4, '#0f172a');
    px(ctx, 12 - leg, 18, 4, 4, '#1e293b');
    // Great mace / axe
    px(ctx, 17, 6 + bob, 2, 12, '#78350f');
    px(ctx, 15, 4 + bob, 6, 5, '#94a3b8');
    px(ctx, 16, 5 + bob, 4, 2, '#e2e8f0');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  // Boss: Citadel Warden (towering crowned pixel boss!)
  const f = frame % 4;
  const bob = [0, 1, 0, -1][f];
  const leg = [-1, 0, 1, 0][f];
  const [c, ctx] = createCanvas(30, 32);
  // Royal crimson cape billowing
  px(ctx, 3, 12 + bob, 24, 14, '#4c0519');
  px(ctx, 5, 13 + bob, 20, 13, '#881337');
  px(ctx, 2, 18 + (f % 2), 4, 6, '#9f1239');
  px(ctx, 24, 18 + ((f + 1) % 2), 4, 6, '#9f1239');
  // Golden Crown
  px(ctx, 8, 2 + bob, 14, 4, '#d97706');
  px(ctx, 8, 0 + bob, 3, 3, '#fde047');
  px(ctx, 13, 0 + bob, 4, 3, '#fde047');
  px(ctx, 19, 0 + bob, 3, 3, '#fde047');
  px(ctx, 14, 3 + bob, 2, 2, '#f43f5e');
  // Horned iron helm
  px(ctx, 8, 5 + bob, 14, 8, '#1e293b');
  px(ctx, 9, 6 + bob, 12, 6, '#334155');
  px(ctx, 10, 9 + bob, 10, 2, '#020617');
  px(ctx, 11, 9 + bob, 3, 2, '#fbbf24');
  px(ctx, 17, 9 + bob, 3, 2, '#fbbf24');
  // Broad pauldrons & armored chest
  px(ctx, 4, 12 + bob, 22, 10, '#1e293b');
  px(ctx, 7, 13 + bob, 16, 9, '#475569');
  px(ctx, 5, 11 + bob, 6, 4, '#f59e0b');
  px(ctx, 19, 11 + bob, 6, 4, '#f59e0b');
  px(ctx, 12, 15 + bob, 6, 4, '#f43f5e');
  px(ctx, 13, 16 + bob, 4, 2, '#fde68a');
  // Heavy boots
  px(ctx, 8 + leg, 23, 5, 6, '#0f172a');
  px(ctx, 17 - leg, 23, 5, 6, '#1e293b');
  // Runic greatsword
  px(ctx, 24, 3 + bob, 3, 17, '#cbd5e1');
  px(ctx, 25, 3 + bob, 1, 15, '#fef3c7');
  px(ctx, 22, 17 + bob, 7, 2, '#f59e0b');
  px(ctx, 25, 14 + bob, 1, 3, '#f43f5e');
  const out = addOutline(c, '#090b10');
  return { normal: out, flash: bakeFlashCanvas(out, '#fff1f2') };
}

class SpriteAtlas {
  private heroCache = new Map<string, SpritePack[]>();
  private enemyCache = new Map<EnemyKind, SpritePack[]>();
  private propCache = new Map<string, HTMLCanvasElement>();
  private initialized = false;

  ensureInit() {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;

    const heroes: HeroClassId[] = ['vanguard', 'arcanist', 'ranger'];
    const anims: Array<{ state: AnimState; count: number }> = [
      { state: 'idle', count: 4 },
      { state: 'run', count: 6 },
      { state: 'attack', count: 4 },
      { state: 'dash', count: 2 },
      { state: 'hurt', count: 2 },
      { state: 'death', count: 3 },
    ];

    for (const h of heroes) {
      for (const a of anims) {
        const frames: SpritePack[] = [];
        for (let i = 0; i < a.count; i++) {
          frames.push(buildHeroFrame(h, a.state, i));
        }
        this.heroCache.set(`${h}:${a.state}`, frames);
      }
    }

    const enemies: EnemyKind[] = ['slime', 'skeleton', 'bat', 'imp', 'knight', 'warden'];
    for (const e of enemies) {
      const frames: SpritePack[] = [];
      for (let i = 0; i < 4; i++) {
        frames.push(buildEnemyFrame(e, i));
      }
      this.enemyCache.set(e, frames);
    }

    this.bakeProps();
  }

  private bakeProps() {
    // Wooden crate
    const crate = bakePixelCanvas(
      [
        'bbbbbbbbbbbb',
        'blllddddlllb',
        'blwwdllldwlb',
        'blwldlldldlb',
        'bddddddddddb',
        'blldwddwdllb',
        'bllldwwdlllb',
        'blldwddwdllb',
        'bddddddddddb',
        'blllddddlllb',
        'bllllllllllb',
        'bbbbbbbbbbbb',
      ],
      { b: '#2a180c', d: '#6b3e1e', l: '#9a5f30', w: '#c48547' }
    );
    this.propCache.set('crate', crate);

    // Treasure chest closed & open
    const chestClosed = bakePixelCanvas(
      [
        'kkkkkkkkkkkkkk',
        'kggggggggggggk',
        'kgddddddddddgk',
        'kgllllllllllgk',
        'kgllllllllllgk',
        'kkkkkkyykkkkkk',
        'kgggggyygggggk',
        'kgddddddddddgk',
        'kgdldldldldlgk',
        'kggggggggggggk',
        'kkkkkkkkkkkkkk',
      ],
      { k: '#160f0a', d: '#6b3410', l: '#a1521b', g: '#d97706', y: '#fde047' }
    );
    this.propCache.set('chest_closed', chestClosed);

    const chestOpen = bakePixelCanvas(
      [
        'kkkkkkkkkkkkkk',
        'kggggggggggggk',
        'kkyyyggggyyykk',
        'kyyyyyyyyyyyyk',
        'kggggggggggggk',
        'kgddddddddddgk',
        'kgllllllllllgk',
        'kgdldldldldlgk',
        'kggggggggggggk',
        'kkkkkkkkkkkkkk',
      ],
      { k: '#160f0a', d: '#451a03', l: '#78350f', g: '#d97706', y: '#fef08a' }
    );
    this.propCache.set('chest_open', chestOpen);

    // Brazier base
    const brazier = bakePixelCanvas(
      [
        'kksssssssskk',
        'kssggggggssk',
        'kkddssssddkk',
        '..kddddddk..',
        '..kssssssk..',
        '.kkddddddkk.',
        '.kssssssssk.',
        'kkkkkkkkkkkk',
      ],
      { k: '#0f172a', s: '#64748b', d: '#334155', g: '#f97316' }
    );
    this.propCache.set('brazier', brazier);

    // Stone pillar
    const pillar = bakePixelCanvas(
      [
        'kllllllllllk',
        'kllhhllhhllk',
        'kddddddddddk',
        '.kssssssssk.',
        '.kshssshssk.',
        '.kssssssssk.',
        '.ksdssssdsk.',
        '.kssssssssk.',
        '.kshssshssk.',
        '.kssssssssk.',
        '.ksdssssdsk.',
        '.kssssssssk.',
        'kddddddddddk',
        'kllllllllllk',
        'kddddddddddk',
        'kkkkkkkkkkkk',
      ],
      { k: '#0c0f17', l: '#94a3b8', h: '#cbd5e1', s: '#64748b', d: '#334155' }
    );
    this.propCache.set('pillar', pillar);

    // Potion
    const potion = bakePixelCanvas(
      [
        '..kkkk..',
        '..kwwk..',
        '..kggk..',
        '.kkggkk.',
        'krrwwrrk',
        'krrrrrrk',
        'krrddrrk',
        '.kkkkkk.',
      ],
      { k: '#111827', w: '#fef2f2', g: '#cbd5e1', r: '#ef4444', d: '#991b1b' }
    );
    this.propCache.set('potion', potion);

    // Gold coin
    const gold = bakePixelCanvas(
      [
        '.kkkk.',
        'kyyyyk',
        'kywwyk',
        'kyggyk',
        'kggggk',
        '.kkkk.',
      ],
      { k: '#1c1205', y: '#facc15', w: '#fef9c3', g: '#ca8a04' }
    );
    this.propCache.set('gold', gold);
  }

  getHero(hero: HeroClassId, anim: AnimState, frame: number): SpritePack {
    this.ensureInit();
    const list = this.heroCache.get(`${hero}:${anim}`) ?? this.heroCache.get(`${hero}:idle`)!;
    return list[Math.abs(Math.floor(frame)) % list.length];
  }

  getEnemy(kind: EnemyKind, frame: number): SpritePack {
    this.ensureInit();
    const list = this.enemyCache.get(kind)!;
    return list[Math.abs(Math.floor(frame)) % list.length];
  }

  getProp(key: string): HTMLCanvasElement | undefined {
    this.ensureInit();
    return this.propCache.get(key);
  }
}

export const sprites = new SpriteAtlas();

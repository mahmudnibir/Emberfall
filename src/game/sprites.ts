import { AnimState, EnemyKind, HeroClassId, HeroSkinId } from './types';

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

interface HeroPalette {
  capeDark: string;
  cape: string;
  capeHi: string;
  metalDark: string;
  metal: string;
  metalHi: string;
  gold: string;
  goldHi: string;
  skin: string;
  boot: string;
  blade: string;
  bladeEdge: string;
  eye: string;
}

function getHeroPalette(hero: HeroClassId, skin: HeroSkinId): HeroPalette {
  const basePalettes: Record<HeroClassId, HeroPalette> = {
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
    shadowblade: {
      capeDark: '#2e1065',
      cape: '#581c87',
      capeHi: '#a855f7',
      metalDark: '#1e1b4b',
      metal: '#4c1d95',
      metalHi: '#c084fc',
      gold: '#f43f5e',
      goldHi: '#fda4af',
      skin: '#e5b890',
      boot: '#0f172a',
      blade: '#e9d5ff',
      bladeEdge: '#ffffff',
      eye: '#f43f5e',
    },
    paladin: {
      capeDark: '#78350f',
      cape: '#b45309',
      capeHi: '#fbbf24',
      metalDark: '#92400e',
      metal: '#f59e0b',
      metalHi: '#fef08a',
      gold: '#fef3c7',
      goldHi: '#ffffff',
      skin: '#f3c69f',
      boot: '#451a03',
      blade: '#fde047',
      bladeEdge: '#ffffff',
      eye: '#fef08a',
    },
    pyromancer: {
      capeDark: '#450a0a',
      cape: '#9a3412',
      capeHi: '#fb923c',
      metalDark: '#7c2d12',
      metal: '#ea580c',
      metalHi: '#fdba74',
      gold: '#facc15',
      goldHi: '#fef9c3',
      skin: '#eab689',
      boot: '#2a120a',
      blade: '#fb923c',
      bladeEdge: '#fef08a',
      eye: '#fde047',
    },
    starweaver: {
      capeDark: '#1e1b4b',
      cape: '#312e81',
      capeHi: '#818cf8',
      metalDark: '#334155',
      metal: '#cbd5e1',
      metalHi: '#f8fafc',
      gold: '#38bdf8',
      goldHi: '#a5f3fc',
      skin: '#0f172a',
      boot: '#0f172a',
      blade: '#67e8f9',
      bladeEdge: '#e879f9',
      eye: '#67e8f9',
    },
  };

  const p = { ...basePalettes[hero] };
  if (skin === 'ember') {
    p.capeDark = '#4c0519';
    p.cape = '#be123c';
    p.capeHi = '#fb7185';
    p.metalDark = '#3f1d2b';
    p.metal = '#7f1d1d';
    p.metalHi = '#fca5a5';
    p.gold = '#f97316';
    p.goldHi = '#fed7aa';
    p.blade = '#fb923c';
    p.bladeEdge = '#fef3c7';
  } else if (skin === 'frost') {
    p.capeDark = '#0c4a6e';
    p.cape = '#0284c7';
    p.capeHi = '#7dd3fc';
    p.metalDark = '#1e3a5f';
    p.metal = '#60a5fa';
    p.metalHi = '#e0f2fe';
    p.gold = '#67e8f9';
    p.goldHi = '#ecfeff';
    p.blade = '#a5f3fc';
    p.bladeEdge = '#ffffff';
  } else if (skin === 'royal') {
    p.capeDark = '#1e1b4b';
    p.cape = '#4338ca';
    p.capeHi = '#fde047';
    p.metalDark = '#1e293b';
    p.metal = '#64748b';
    p.metalHi = '#fef08a';
    p.gold = '#fbbf24';
    p.goldHi = '#fef9c3';
    p.blade = '#fde047';
    p.bladeEdge = '#ffffff';
  } else if (skin === 'abyssal') {
    p.capeDark = '#1b0b2e';
    p.cape = '#581c87';
    p.capeHi = '#e879f9';
    p.metalDark = '#0f172a';
    p.metal = '#312e81';
    p.metalHi = '#c084fc';
    p.gold = '#a855f7';
    p.goldHi = '#fae8ff';
    p.blade = '#e879f9';
    p.bladeEdge = '#ffffff';
    p.eye = '#f0abfc';
  } else if (skin === 'champion') {
    p.capeDark = '#7f1d1d';
    p.cape = '#dc2626';
    p.capeHi = '#fef08a';
    p.metalDark = '#78350f';
    p.metal = '#f59e0b';
    p.metalHi = '#fef9c3';
    p.gold = '#fde047';
    p.goldHi = '#ffffff';
    p.blade = '#fef08a';
    p.bladeEdge = '#ffffff';
    p.eye = '#38bdf8';
  }
  return p;
}

// Build rich multi-frame articulated pixel hero sprites
function buildHeroFrame(
  hero: HeroClassId,
  skin: HeroSkinId,
  anim: AnimState,
  frame: number
): SpritePack {
  const [c, ctx] = createCanvas(22, 22);
  const p = getHeroPalette(hero, skin);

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
    deathCollapse = frame % 4;
  }

  if (deathCollapse === 3) {
    // Frame 3: fully fallen hero lying flat with dropped blade & cape fanned out
    px(ctx, 2, 16, 8, 3, p.capeDark);
    px(ctx, 4, 15, 7, 3, p.cape);
    px(ctx, 5, 14, 3, 1, p.capeHi);
    px(ctx, 10, 14, 5, 4, p.metalDark);
    px(ctx, 11, 14, 4, 3, p.metal);
    px(ctx, 15, 14, 4, 4, p.skin);
    px(ctx, 16, 13, 3, 2, p.capeHi);
    px(ctx, 17, 15, 1, 1, p.eye);
    px(ctx, 1, 17, 3, 2, p.boot);
    px(ctx, 8, 18, 8, 1, p.blade);
    px(ctx, 15, 17, 1, 3, p.gold);
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (deathCollapse === 2) {
    // Frame 2: falling forward/kneeling low
    px(ctx, 3, 12, 7, 5, p.capeDark);
    px(ctx, 5, 11, 7, 5, p.cape);
    px(ctx, 10, 11, 6, 5, p.metal);
    px(ctx, 14, 9, 5, 5, p.skin);
    px(ctx, 14, 8, 4, 2, p.capeHi);
    px(ctx, 4, 15, 4, 3, p.boot);
    px(ctx, 12, 15, 4, 3, p.boot);
    px(ctx, 15, 14, 6, 2, p.blade);
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  const collapseY = deathCollapse === 1 ? 2 : 0;
  const cx = deathCollapse === 1 ? -1 : leanX;
  const cy = bobY + collapseY;

  // Back cape / mantle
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

  // Torso
  if (hero === 'vanguard' || hero === 'paladin') {
    px(ctx, 8 + cx, 10 + cy, 6, 6, p.metalDark);
    px(ctx, 9 + cx, 10 + cy, 4, 5, p.metal);
    px(ctx, 9 + cx, 10 + cy, 2, 2, p.metalHi);
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.gold);
    px(ctx, 10 + cx, 11 + cy, 2, 2, p.gold);
    px(ctx, 7 + cx, 10 + cy, 2, 2, p.metalHi);
  } else if (hero === 'arcanist' || hero === 'pyromancer') {
    px(ctx, 7 + cx, 11 + cy, 8, 6, p.capeDark);
    px(ctx, 8 + cx, 10 + cy, 6, 7, p.cape);
    px(ctx, 9 + cx, 11 + cy, 3, 5, p.metal);
    px(ctx, 10 + cx, 10 + cy, 2, 6, p.gold);
    px(ctx, 8 + cx, 13 + cy, 6, 1, p.goldHi);
  } else if (hero === 'shadowblade') {
    px(ctx, 8 + cx, 10 + cy, 6, 6, p.metalDark);
    px(ctx, 8 + cx, 10 + cy, 5, 5, p.cape);
    px(ctx, 9 + cx, 11 + cy, 4, 1, p.gold);
    px(ctx, 9 + cx, 13 + cy, 4, 1, p.metalHi);
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.boot);
  } else if (hero === 'starweaver') {
    // Sleek cosmic exo-suit with glowing chest core & star cape
    px(ctx, 7 + cx, 10 + cy, 8, 6, p.metal);
    px(ctx, 8 + cx, 10 + cy, 6, 5, p.metalHi);
    px(ctx, 10 + cx, 11 + cy, 2, 2, p.goldHi);
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.cape);
    px(ctx, 6 + cx, 11 + cy, 2, 4, p.capeHi); // thruster pack edge
  } else {
    px(ctx, 8 + cx, 10 + cy, 6, 6, p.capeDark);
    px(ctx, 8 + cx, 10 + cy, 5, 5, p.cape);
    px(ctx, 9 + cx, 10 + cy, 1, 5, p.metal);
    px(ctx, 10 + cx, 12 + cy, 2, 1, p.metalHi);
    px(ctx, 8 + cx, 14 + cy, 6, 1, p.metalDark);
    px(ctx, 10 + cx, 14 + cy, 2, 1, p.gold);
  }

  // Head & Headgear
  if (hero === 'vanguard') {
    px(ctx, 8 + cx, 4 + cy, 6, 6, p.metalDark);
    px(ctx, 9 + cx, 4 + cy, 4, 4, p.metal);
    px(ctx, 9 + cx, 4 + cy, 3, 1, p.metalHi);
    px(ctx, 10 + cx, 7 + cy, 4, 2, '#0f172a');
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.goldHi);
    px(ctx, 7 + cx - (capeWave > 1 ? 1 : 0), 2 + cy, 4, 2, p.cape);
    px(ctx, 8 + cx, 2 + cy, 2, 1, p.capeHi);
  } else if (hero === 'paladin') {
    px(ctx, 8 + cx, 4 + cy, 6, 6, p.metalDark);
    px(ctx, 9 + cx, 4 + cy, 4, 4, p.metalHi);
    px(ctx, 7 + cx, 3 + cy, 2, 3, p.goldHi); // winged crest
    px(ctx, 13 + cx, 3 + cy, 2, 3, p.goldHi);
    px(ctx, 10 + cx, 7 + cy, 4, 2, '#1e293b');
    px(ctx, 11 + cx, 7 + cy, 2, 1, p.eye);
  } else if (hero === 'arcanist') {
    px(ctx, 8 + cx, 6 + cy, 6, 4, p.capeDark);
    px(ctx, 9 + cx, 7 + cy, 4, 2, '#0b1020');
    px(ctx, 10 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 6 + cx, 5 + cy, 10, 2, p.cape);
    px(ctx, 7 + cx, 5 + cy, 8, 1, p.gold);
    px(ctx, 8 + cx, 3 + cy, 5, 2, p.cape);
    px(ctx, 9 + cx - (capeWave > 1 ? 1 : 0), 1 + cy, 3, 2, p.capeHi);
  } else if (hero === 'pyromancer') {
    // Flame crown hood
    px(ctx, 8 + cx, 5 + cy, 6, 5, p.capeDark);
    px(ctx, 9 + cx, 6 + cy, 4, 3, '#1a0a06');
    px(ctx, 10 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 8 + cx, 3 + cy, 2, 2, p.capeHi);
    px(ctx, 10 + cx, 2 + cy, 2, 3, p.gold);
    px(ctx, 12 + cx, 3 + cy, 2, 2, p.capeHi);
  } else if (hero === 'shadowblade') {
    // Masked cowl + trailing crimson scarf
    px(ctx, 8 + cx, 5 + cy, 6, 5, p.capeDark);
    px(ctx, 9 + cx, 6 + cy, 4, 2, p.skin);
    px(ctx, 10 + cx, 6 + cy, 1, 1, p.eye);
    px(ctx, 12 + cx, 6 + cy, 1, 1, p.eye);
    px(ctx, 8 + cx, 8 + cy, 6, 2, p.gold); // face mask scarf
    px(ctx, 4 + cx - capeWave * 0.6, 8 + cy, 4, 2, p.gold);
    px(ctx, 8 + cx, 4 + cy, 5, 1, p.capeHi);
  } else if (hero === 'starweaver') {
    // Astronaut dome helmet with glowing cyan visor
    px(ctx, 7 + cx, 4 + cy, 8, 6, p.metal);
    px(ctx, 8 + cx, 3 + cy, 6, 6, p.metalHi);
    px(ctx, 9 + cx, 5 + cy, 5, 3, '#0b1020');
    px(ctx, 10 + cx, 5 + cy, 4, 2, p.eye);
    px(ctx, 11 + cx, 5 + cy, 2, 1, '#ffffff');
    px(ctx, 6 + cx, 2 + cy, 1, 3, p.bladeEdge); // comm antenna tip
  } else {
    px(ctx, 8 + cx, 5 + cy, 6, 5, p.capeDark);
    px(ctx, 9 + cx, 6 + cy, 4, 4, p.skin);
    px(ctx, 12 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 10 + cx, 7 + cy, 1, 1, p.eye);
    px(ctx, 7 + cx, 4 + cy, 7, 2, p.cape);
    px(ctx, 8 + cx, 4 + cy, 4, 1, p.capeHi);
    px(ctx, 7 + cx, 2 + cy, 2, 2, p.goldHi);
    px(ctx, 8 + cx, 9 + cy, 6, 2, p.metal);
  }

  // Class Weapons
  if (hero === 'vanguard') {
    px(ctx, 13 + cx, 11 + cy + (armSwing > 0 ? 1 : 0), 4, 5, p.metalDark);
    px(ctx, 14 + cx, 11 + cy + (armSwing > 0 ? 1 : 0), 2, 4, p.cape);
    px(ctx, 14 + cx, 12 + cy + (armSwing > 0 ? 1 : 0), 2, 1, p.goldHi);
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
  } else if (hero === 'paladin') {
    // Great Shield + Dawn Warhammer
    px(ctx, 13 + cx, 11 + cy, 4, 6, p.gold);
    px(ctx, 14 + cx, 12 + cy, 2, 4, p.cape);
    if (weaponAngle === 'strike') {
      px(ctx, 14 + cx, 11 + cy, 5, 2, p.metalDark);
      px(ctx, 18 + cx, 8 + cy, 4, 6, p.blade);
      px(ctx, 19 + cx, 9 + cy, 2, 4, p.bladeEdge);
    } else if (weaponAngle === 'windup') {
      px(ctx, 11 + cx, 3 + cy, 2, 6, p.metalDark);
      px(ctx, 9 + cx, 1 + cy, 6, 4, p.blade);
      px(ctx, 10 + cx, 2 + cy, 4, 2, p.bladeEdge);
    } else {
      px(ctx, 16 + cx, 7 + cy, 2, 8, p.metalDark);
      px(ctx, 14 + cx, 4 + cy, 6, 4, p.blade);
      px(ctx, 15 + cx, 5 + cy, 4, 2, p.bladeEdge);
    }
  } else if (hero === 'shadowblade') {
    // Twin kris daggers
    const off = weaponAngle === 'strike' ? 3 : weaponAngle === 'windup' ? -1 : 0;
    px(ctx, 14 + cx + off, 11 + cy, 5, 2, p.blade);
    px(ctx, 16 + cx + off, 11 + cy, 3, 1, p.bladeEdge);
    px(ctx, 5 + cx - (off > 0 ? 1 : 0), 12 + cy, 4, 2, p.blade);
    px(ctx, 13 + cx + off, 11 + cy, 1, 2, p.gold);
  } else if (hero === 'arcanist' || hero === 'pyromancer') {
    const sy = weaponAngle === 'strike' ? -1 : weaponAngle === 'windup' ? -2 : 0;
    const sx = weaponAngle === 'strike' ? 2 : 0;
    px(ctx, 15 + cx + sx, 5 + cy + sy, 1, 11, p.metalDark);
    px(ctx, 15 + cx + sx, 5 + cy + sy, 1, 3, p.gold);
    px(ctx, 14 + cx + sx, 2 + cy + sy, 3, 3, p.blade);
    px(ctx, 15 + cx + sx, 3 + cy + sy, 1, 1, p.bladeEdge);
    if (weaponAngle === 'strike' || weaponAngle === 'follow') {
      px(ctx, 13 + cx + sx, 1 + cy + sy, 1, 1, p.bladeEdge);
      px(ctx, 17 + cx + sx, 1 + cy + sy, 1, 1, p.bladeEdge);
      px(ctx, 18 + cx + sx, 3 + cy + sy, 1, 1, p.blade);
    }
  } else if (hero === 'starweaver') {
    // Floating Pulsar Prism Lance
    const off = weaponAngle === 'strike' ? 3 : weaponAngle === 'windup' ? -1 : 0;
    px(ctx, 15 + cx + off, 5 + cy, 2, 11, p.metalDark);
    px(ctx, 15 + cx + off, 4 + cy, 2, 3, p.blade);
    px(ctx, 14 + cx + off, 2 + cy, 4, 3, p.bladeEdge);
    px(ctx, 15 + cx + off, 1 + cy, 2, 2, '#ffffff');
    px(ctx, 14 + cx + off, 8 + cy, 4, 1, p.goldHi);
  } else {
    const pull = weaponAngle === 'windup' ? -2 : weaponAngle === 'strike' ? 1 : 0;
    px(ctx, 15 + cx, 7 + cy, 2, 2, p.metalHi);
    px(ctx, 16 + cx, 9 + cy, 2, 5, p.metal);
    px(ctx, 15 + cx, 14 + cy, 2, 2, p.metalHi);
    px(ctx, 14 + cx + pull * 0.5, 8 + cy, 1, 7, '#e5e7eb');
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
    px(ctx, 3 - squashX, 5 - squashY, 10 + squashX * 2, 7 + squashY, '#047857');
    px(ctx, 4 - squashX, 4 - squashY, 8 + squashX * 2, 6 + squashY, '#10b981');
    px(ctx, 5 - squashX, 5 - squashY, 3, 2, '#6ee7b7');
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
    px(ctx, 6, 2 + bob, 6, 5, '#e2e8f0');
    px(ctx, 7, 6 + bob, 4, 2, '#94a3b8');
    px(ctx, 7, 4 + bob, 1, 1, '#0f172a');
    px(ctx, 10, 4 + bob, 1, 1, '#f43f5e');
    px(ctx, 6, 8 + bob, 6, 5, '#e2e8f0');
    px(ctx, 7, 9 + bob, 4, 1, '#94a3b8');
    px(ctx, 7, 11 + bob, 4, 1, '#94a3b8');
    px(ctx, 6, 12 + bob, 6, 2, '#475569');
    px(ctx, 6 + leg, 14, 2, 4, '#e2e8f0');
    px(ctx, 10 - leg, 14, 2, 4, '#94a3b8');
    px(ctx, 13, 7 + bob + leg, 2, 6, '#b45309');
    px(ctx, 12, 11 + bob + leg, 4, 1, '#94a3b8');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'bat') {
    const f = frame % 4;
    const wingY = [-2, 0, 2, 0][f];
    const bodyY = [0, 1, 0, -1][f];
    const [c, ctx] = createCanvas(18, 14);
    px(ctx, 1, 5 + wingY, 5, 3, '#6d28d9');
    px(ctx, 2, 4 + wingY, 3, 2, '#a78bfa');
    px(ctx, 12, 5 + wingY, 5, 3, '#6d28d9');
    px(ctx, 13, 4 + wingY, 3, 2, '#a78bfa');
    px(ctx, 6, 4 + bodyY, 6, 6, '#4c1d95');
    px(ctx, 6, 2 + bodyY, 2, 2, '#a78bfa');
    px(ctx, 10, 2 + bodyY, 2, 2, '#a78bfa');
    px(ctx, 7, 6 + bodyY, 1, 1, '#fbbf24');
    px(ctx, 10, 6 + bodyY, 1, 1, '#fbbf24');
    px(ctx, 8, 8 + bodyY, 1, 1, '#f8fafc');
    px(ctx, 10, 8 + bodyY, 1, 1, '#f8fafc');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'imp') {
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(18, 18);
    px(ctx, 5, 1 + bob, 2, 3, '#fde68a');
    px(ctx, 11, 1 + bob, 2, 3, '#fde68a');
    px(ctx, 5, 4 + bob, 8, 6, '#be123c');
    px(ctx, 6, 4 + bob, 4, 2, '#fb7185');
    px(ctx, 6, 6 + bob, 2, 1, '#fde047');
    px(ctx, 10, 6 + bob, 2, 1, '#fde047');
    px(ctx, 6, 10 + bob, 6, 5, '#881337');
    px(ctx, 13, 8 + bob, 3, 3, '#f97316');
    px(ctx, 14, 9 + bob, 1, 1, '#fef08a');
    px(ctx, 6, 14, 2, 2, '#be123c');
    px(ctx, 10, 14, 2, 2, '#be123c');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'knight') {
    const f = frame % 4;
    const bob = [0, 1, 0, 1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(22, 24);
    px(ctx, 6, 2 + bob, 10, 3, '#e11d48');
    px(ctx, 6, 4 + bob, 10, 7, '#334155');
    px(ctx, 7, 4 + bob, 4, 2, '#64748b');
    px(ctx, 8, 7 + bob, 7, 2, '#0f172a');
    px(ctx, 10, 7 + bob, 2, 1, '#fb7185');
    px(ctx, 4, 10 + bob, 14, 8, '#1e293b');
    px(ctx, 6, 11 + bob, 10, 6, '#475569');
    px(ctx, 8, 12 + bob, 6, 2, '#f59e0b');
    px(ctx, 6 + leg, 18, 4, 4, '#0f172a');
    px(ctx, 12 - leg, 18, 4, 4, '#1e293b');
    px(ctx, 17, 6 + bob, 2, 12, '#78350f');
    px(ctx, 15, 4 + bob, 6, 5, '#94a3b8');
    px(ctx, 16, 5 + bob, 4, 2, '#e2e8f0');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'wraith') {
    // Spectral floating shadow assassin
    const f = frame % 4;
    const floatY = [-1, 0, 1, 0][f];
    const tail = [0, 1, 2, 1][f];
    const [c, ctx] = createCanvas(18, 22);
    px(ctx, 5, 2 + floatY, 8, 6, '#312e81');
    px(ctx, 6, 3 + floatY, 6, 4, '#4338ca');
    px(ctx, 7, 5 + floatY, 4, 2, '#090d16');
    px(ctx, 7, 5 + floatY, 1, 1, '#38bdf8');
    px(ctx, 10, 5 + floatY, 1, 1, '#38bdf8');
    px(ctx, 4, 8 + floatY, 10, 8, '#3730a3');
    px(ctx, 6, 9 + floatY, 6, 6, '#6366f1');
    // Tattered spectral tail
    px(ctx, 5 - tail, 16 + floatY, 3, 4, '#312e81');
    px(ctx, 9, 16 + floatY, 2, 5, '#4f46e5');
    px(ctx, 12 + tail, 15 + floatY, 2, 4, '#312e81');
    // Spectral scythe claws
    px(ctx, 14, 9 + floatY, 3, 2, '#a5f3fc');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'golem') {
    // Heavy obsidian magma golem
    const f = frame % 4;
    const bob = [0, 1, 0, -1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(24, 24);
    px(ctx, 7, 2 + bob, 10, 6, '#334155');
    px(ctx, 8, 3 + bob, 8, 4, '#475569');
    px(ctx, 9, 5 + bob, 2, 1, '#f97316');
    px(ctx, 13, 5 + bob, 2, 1, '#f97316');
    px(ctx, 3, 8 + bob, 18, 10, '#1e293b');
    px(ctx, 5, 9 + bob, 14, 8, '#475569');
    // Glowing magma core crack
    px(ctx, 10, 10 + bob, 4, 5, '#ea580c');
    px(ctx, 11, 11 + bob, 2, 3, '#fde047');
    px(ctx, 2, 10 + bob + leg, 3, 8, '#334155');
    px(ctx, 19, 10 + bob - leg, 3, 8, '#334155');
    px(ctx, 6 + leg, 18, 5, 5, '#0f172a');
    px(ctx, 13 - leg, 18, 5, 5, '#0f172a');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'necro') {
    // Hooded Necro Acolyte with skull staff
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(20, 22);
    px(ctx, 6, 2 + bob, 8, 6, '#581c87');
    px(ctx, 7, 3 + bob, 6, 4, '#7e22ce');
    px(ctx, 8, 5 + bob, 4, 2, '#090d16');
    px(ctx, 8, 5 + bob, 1, 1, '#c084fc');
    px(ctx, 11, 5 + bob, 1, 1, '#c084fc');
    px(ctx, 5, 8 + bob, 10, 10, '#3b0764');
    px(ctx, 7, 9 + bob, 6, 8, '#6b21a8');
    px(ctx, 9, 10 + bob, 2, 6, '#eab308');
    // Staff
    px(ctx, 16, 4 + bob, 2, 14, '#78350f');
    px(ctx, 15, 2 + bob, 4, 3, '#e2e8f0');
    px(ctx, 16, 3 + bob, 2, 1, '#c084fc');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'bomber') {
    // Volatile Blight Scarab
    const f = frame % 4;
    const pulse = f % 2 === 0;
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(18, 16);
    px(ctx, 4, 4, 10, 8, '#7c2d12');
    px(ctx, 5, 3, 8, 7, pulse ? '#f97316' : '#ea580c');
    px(ctx, 6, 4, 6, 4, pulse ? '#fef08a' : '#fb923c');
    px(ctx, 5, 8, 2, 1, '#fde047');
    px(ctx, 11, 8, 2, 1, '#fde047');
    px(ctx, 3, 11 + leg, 2, 3, '#451a03');
    px(ctx, 8, 11 - leg, 2, 3, '#451a03');
    px(ctx, 13, 11 + leg, 2, 3, '#451a03');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'scorpion') {
    // Dune Scorpion: golden-amber chitin carapace, pincers, arched venom stinger
    const f = frame % 4;
    const leg = [-1, 0, 1, 0][f];
    const tailWag = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(20, 16);
    // Arched tail & stinger
    px(ctx, 2, 5 + tailWag, 3, 4, '#92400e');
    px(ctx, 3, 2 + tailWag, 3, 4, '#d97706');
    px(ctx, 6, 1 + tailWag, 3, 2, '#facc15');
    px(ctx, 8, 2 + tailWag, 2, 2, '#4ade80'); // venom tip
    // Armored body
    px(ctx, 4, 7, 9, 5, '#78350f');
    px(ctx, 5, 6, 8, 4, '#d97706');
    px(ctx, 7, 7, 4, 2, '#fbbf24');
    // Glowing eyes
    px(ctx, 12, 7, 1, 1, '#fef08a');
    px(ctx, 12, 9, 1, 1, '#fef08a');
    // Snapping pincers
    px(ctx, 13, 5 + (f % 2), 5, 2, '#b45309');
    px(ctx, 16, 4 + (f % 2), 2, 2, '#fbbf24');
    px(ctx, 13, 9 - (f % 2), 5, 2, '#b45309');
    px(ctx, 16, 10 - (f % 2), 2, 2, '#fbbf24');
    // Scuttling legs
    px(ctx, 5, 12 + leg, 2, 2, '#451a03');
    px(ctx, 9, 12 - leg, 2, 2, '#451a03');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'jelly') {
    // Tide Jellyfish: glowing cyan-rose dome bell with trailing electric tentacles
    const f = frame % 4;
    const pulse = [0, -1, 0, 1][f];
    const sway = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(18, 20);
    px(ctx, 4 - pulse, 3, 10 + pulse * 2, 6, '#0891b2');
    px(ctx, 5 - pulse, 2, 8 + pulse * 2, 5, '#22d3ee');
    px(ctx, 6, 3, 4, 2, '#cffafe');
    px(ctx, 5, 8, 8, 2, '#fb7185'); // bioluminescent rim
    px(ctx, 6, 5, 2, 1, '#082f49');
    px(ctx, 11, 5, 2, 1, '#082f49');
    // Tentacles
    px(ctx, 5 + sway, 10, 2, 6, '#67e8f9');
    px(ctx, 8 - sway, 10, 2, 8, '#f472b6');
    px(ctx, 11 + sway, 10, 2, 6, '#67e8f9');
    px(ctx, 7 + sway, 16, 1, 2, '#fef08a');
    px(ctx, 11 - sway, 15, 1, 2, '#fef08a');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'treant') {
    // Thorn Treant: hulking mossy bark guardian with leafy crown & amber core
    const f = frame % 4;
    const bob = [0, 1, 0, -1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(22, 24);
    // Leafy canopy crown
    px(ctx, 4, 1 + bob, 14, 5, '#15803d');
    px(ctx, 6, 0 + bob, 10, 4, '#22c55e');
    px(ctx, 8, 1 + bob, 5, 2, '#86efac');
    // Bark head & torso
    px(ctx, 6, 6 + bob, 10, 12, '#422006');
    px(ctx, 7, 7 + bob, 8, 10, '#713f12');
    px(ctx, 8, 8 + bob, 2, 2, '#facc15');
    px(ctx, 12, 8 + bob, 2, 2, '#facc15');
    px(ctx, 9, 12 + bob, 4, 3, '#4ade80'); // heartwood rune
    // Thorned branch arms
    px(ctx, 2, 8 + bob + leg, 4, 8, '#422006');
    px(ctx, 16, 8 + bob - leg, 4, 8, '#422006');
    px(ctx, 1, 9 + bob + leg, 2, 2, '#22c55e');
    px(ctx, 19, 9 + bob - leg, 2, 2, '#22c55e');
    // Root legs
    px(ctx, 6 + leg, 18, 4, 5, '#422006');
    px(ctx, 12 - leg, 18, 4, 5, '#572f0e');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'sporemage') {
    // Spore Druid: giant glowing purple/teal mushroom cap caster
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(20, 22);
    // Mushroom cap hood
    px(ctx, 3, 2 + bob, 14, 5, '#a21caf');
    px(ctx, 5, 1 + bob, 10, 4, '#e879f9');
    px(ctx, 6, 2 + bob, 2, 2, '#fae8ff');
    px(ctx, 12, 3 + bob, 2, 2, '#fae8ff');
    // Face shadow + glowing eyes
    px(ctx, 6, 7 + bob, 8, 4, '#1e1b4b');
    px(ctx, 8, 8 + bob, 1, 2, '#2dd4bf');
    px(ctx, 11, 8 + bob, 1, 2, '#2dd4bf');
    // Fungal robe
    px(ctx, 6, 11 + bob, 8, 8, '#312e81');
    px(ctx, 7, 12 + bob, 6, 6, '#14b8a6');
    px(ctx, 9, 13 + bob, 2, 4, '#e879f9');
    // Spore lantern staff
    px(ctx, 16, 6 + bob, 2, 13, '#78350f');
    px(ctx, 15, 4 + bob, 4, 3, '#2dd4bf');
    px(ctx, 16, 5 + bob, 2, 1, '#fef08a');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'magma_hound') {
    // Cinder Hound: fast volcanic predator with flaming mane & ember tail
    const f = frame % 4;
    const run = [-1, 0, 1, 0][f];
    const bob = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(22, 16);
    // Flame tail
    px(ctx, 1, 5 + bob, 4, 3, '#ea580c');
    px(ctx, 0, 3 + bob, 3, 2, '#facc15');
    // Sleek charred body
    px(ctx, 4, 6 + bob, 11, 6, '#1f2937');
    px(ctx, 5, 7 + bob, 9, 4, '#374151');
    px(ctx, 7, 8 + bob, 5, 2, '#f97316'); // magma ribs
    // Flaming mane + snout
    px(ctx, 12, 2 + bob, 5, 4, '#f97316');
    px(ctx, 13, 1 + bob, 3, 2, '#fef08a');
    px(ctx, 14, 5 + bob, 6, 5, '#111827');
    px(ctx, 16, 6 + bob, 2, 1, '#fde047');
    px(ctx, 19, 8 + bob, 2, 1, '#fb7185');
    // Running paws
    px(ctx, 5 + run, 12, 3, 3, '#111827');
    px(ctx, 12 - run, 12, 3, 3, '#111827');
    px(ctx, 6 + run, 14, 2, 1, '#f97316');
    px(ctx, 13 - run, 14, 2, 1, '#f97316');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'frost_wisp') {
    // Glacial Sentinel: floating geometric ice prism with orbiting crystals
    const f = frame % 4;
    const floatY = [-1, 0, 1, 0][f];
    const orb = [0, 2, 0, -2][f];
    const [c, ctx] = createCanvas(20, 22);
    // Floating outer ice shards
    px(ctx, 2, 8 + floatY + orb, 3, 5, '#38bdf8');
    px(ctx, 15, 8 + floatY - orb, 3, 5, '#38bdf8');
    // Diamond prism core
    px(ctx, 8, 2 + floatY, 4, 3, '#e0f2fe');
    px(ctx, 6, 5 + floatY, 8, 8, '#0284c7');
    px(ctx, 7, 6 + floatY, 6, 6, '#38bdf8');
    px(ctx, 8, 8 + floatY, 4, 2, '#0f172a');
    px(ctx, 9, 8 + floatY, 2, 2, '#fef08a');
    px(ctx, 8, 13 + floatY, 4, 4, '#0369a1');
    px(ctx, 9, 17 + floatY, 2, 2, '#7dd3fc');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'beetle_tank') {
    // Coral Juggernaut: massive horned reef-shell brute with glowing pearl core
    const f = frame % 4;
    const bob = [0, 1, 0, 1][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(24, 22);
    // Thick armored coral carapace
    px(ctx, 3, 6 + bob, 18, 11, '#0f766e');
    px(ctx, 5, 4 + bob, 14, 10, '#14b8a6');
    px(ctx, 6, 5 + bob, 8, 4, '#5eead4');
    // Glowing pearl core & crest spikes
    px(ctx, 10, 8 + bob, 4, 4, '#fda4af');
    px(ctx, 11, 9 + bob, 2, 2, '#fff1f2');
    px(ctx, 6, 2 + bob, 2, 3, '#fb7185');
    px(ctx, 14, 2 + bob, 2, 3, '#fb7185');
    // Head + charging horn
    px(ctx, 17, 10 + bob, 4, 5, '#115e59');
    px(ctx, 20, 7 + bob, 3, 5, '#fde68a');
    px(ctx, 19, 11 + bob, 1, 1, '#fef08a');
    // Heavy legs
    px(ctx, 4 + leg, 17, 4, 4, '#042f2e');
    px(ctx, 10 - leg, 17, 4, 4, '#042f2e');
    px(ctx, 16 + leg, 17, 4, 4, '#042f2e');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'seraph') {
    // Astral Weaver: radiant winged sky guardian casting starbolts
    const f = frame % 4;
    const wingY = [-2, 0, 2, 0][f];
    const floatY = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(24, 24);
    // Radiant golden wings
    px(ctx, 1, 5 + wingY, 6, 4, '#fde047');
    px(ctx, 2, 9 + wingY, 4, 3, '#f59e0b');
    px(ctx, 17, 5 + wingY, 6, 4, '#fde047');
    px(ctx, 18, 9 + wingY, 4, 3, '#f59e0b');
    // Halo ring
    px(ctx, 8, 1 + floatY, 8, 2, '#fef08a');
    // Armored celestial body
    px(ctx, 8, 4 + floatY, 8, 6, '#e2e8f0');
    px(ctx, 9, 6 + floatY, 6, 2, '#1e1b4b');
    px(ctx, 10, 6 + floatY, 1, 1, '#38bdf8');
    px(ctx, 13, 6 + floatY, 1, 1, '#38bdf8');
    px(ctx, 7, 10 + floatY, 10, 9, '#4338ca');
    px(ctx, 9, 11 + floatY, 6, 7, '#6366f1');
    px(ctx, 11, 10 + floatY, 2, 9, '#fde047');
    const out = addOutline(c);
    return { normal: out, flash: bakeFlashCanvas(out) };
  }

  if (kind === 'dreadlord') {
    // Boss: Primal Leviathan Titan (Set II Sovereign Boss)
    const f = frame % 4;
    const bob = [0, 1, 0, -1][f];
    const wingY = [-2, 0, 2, 0][f];
    const leg = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(32, 34);
    // Sweeping bioluminescent abyssal fins/wings
    px(ctx, 0, 8 + wingY, 6, 12, '#0f766e');
    px(ctx, 1, 10 + wingY, 4, 8, '#2dd4bf');
    px(ctx, 26, 8 + wingY, 6, 12, '#0f766e');
    px(ctx, 27, 10 + wingY, 4, 8, '#2dd4bf');
    // Great horned crown
    px(ctx, 7, 1 + bob, 4, 5, '#fde047');
    px(ctx, 21, 1 + bob, 4, 5, '#fde047');
    px(ctx, 12, 0 + bob, 8, 4, '#2dd4bf');
    px(ctx, 15, 1 + bob, 2, 3, '#f43f5e');
    // Leviathan armored helm
    px(ctx, 8, 4 + bob, 16, 9, '#0e3a4a');
    px(ctx, 10, 5 + bob, 12, 7, '#164e63');
    px(ctx, 10, 9 + bob, 12, 2, '#020617');
    px(ctx, 11, 9 + bob, 3, 2, '#67e8f9');
    px(ctx, 18, 9 + bob, 3, 2, '#67e8f9');
    // Titan torso + glowing astral heart
    px(ctx, 5, 13 + bob, 22, 11, '#0c2d3c');
    px(ctx, 7, 14 + bob, 18, 9, '#155e75');
    px(ctx, 5, 12 + bob, 6, 4, '#fbbf24');
    px(ctx, 21, 12 + bob, 6, 4, '#fbbf24');
    px(ctx, 13, 16 + bob, 6, 5, '#e879f9');
    px(ctx, 14, 17 + bob, 4, 3, '#fef08a');
    // Legs
    px(ctx, 8 + leg, 24, 6, 7, '#082f49');
    px(ctx, 18 - leg, 24, 6, 7, '#0c4a6e');
    // Dual trident blade
    px(ctx, 26, 2 + bob, 3, 20, '#67e8f9');
    px(ctx, 24, 3 + bob, 7, 3, '#fde047');
    px(ctx, 27, 4 + bob, 1, 16, '#ffffff');
    const out = addOutline(c, '#061219');
    return { normal: out, flash: bakeFlashCanvas(out, '#ecfeff') };
  }

  if (kind === 'loot_goblin') {
    const f = frame % 4;
    const hop = [0, -2, 0, -1][f];
    const leg = [-2, 1, 2, -1][f];
    const [c, ctx] = createCanvas(22, 22);
    // Bulging treasure coin sack on back
    px(ctx, 2, 7 + hop, 9, 9, '#92400e');
    px(ctx, 3, 6 + hop, 7, 8, '#b45309');
    px(ctx, 4, 8 + hop, 5, 4, '#f59e0b');
    px(ctx, 5, 5 + hop, 3, 2, '#fde047'); // spilling coin glow
    px(ctx, 7, 4 + hop, 2, 2, f % 2 === 0 ? '#fef9c3' : '#f59e0b');
    px(ctx, 3, 10 + hop, 2, 2, '#fde047');
    // Mischievous green goblin body & pointed ears
    px(ctx, 10, 10 + hop, 7, 7, '#15803d');
    px(ctx, 11, 11 + hop, 5, 5, '#22c55e');
    // Head + ears
    px(ctx, 9, 5 + hop, 8, 6, '#16a34a');
    px(ctx, 7, 5 + hop, 3, 2, '#4ade80'); // left ear
    px(ctx, 17, 5 + hop, 3, 2, '#4ade80'); // right ear
    px(ctx, 10, 4 + hop, 6, 2, '#4ade80');
    // Glowing greedy gold eyes & toothy grin
    px(ctx, 11, 7 + hop, 2, 2, '#fef08a');
    px(ctx, 14, 7 + hop, 2, 2, '#fef08a');
    px(ctx, 12, 9 + hop, 3, 1, '#fef9c3');
    // Brown leather vest & belt buckle
    px(ctx, 10, 13 + hop, 7, 2, '#78350f');
    px(ctx, 12, 13 + hop, 3, 2, '#fbbf24');
    // Sprinting boots
    px(ctx, 9 + leg, 17, 3, 3, '#451a03');
    px(ctx, 14 - leg, 17, 3, 3, '#78350f');
    const out = addOutline(c, '#0b140a');
    return { normal: out, flash: bakeFlashCanvas(out, '#fef9c3') };
  }

  // Realm III: Orbital Rift (Space) Enemies
  if (kind === 'drone') {
    const f = frame % 4;
    const hover = [0, -1, -2, -1][f];
    const [c, ctx] = createCanvas(20, 20);
    // Twin thruster wings
    px(ctx, 2, 7 + hover, 4, 6, '#334155');
    px(ctx, 14, 7 + hover, 4, 6, '#334155');
    px(ctx, 3, 13 + hover, 2, f % 2 === 0 ? 3 : 2, '#38bdf8');
    px(ctx, 15, 13 + hover, 2, f % 2 === 0 ? 2 : 3, '#38bdf8');
    // Spherical alloy chassis
    px(ctx, 5, 5 + hover, 10, 10, '#475569');
    px(ctx, 6, 4 + hover, 8, 12, '#64748b');
    px(ctx, 7, 5 + hover, 6, 4, '#cbd5e1');
    // Glowing cyan visor eye
    px(ctx, 7, 8 + hover, 6, 4, '#0f172a');
    px(ctx, 8, 9 + hover, 4, 2, '#38bdf8');
    px(ctx, 9, 9 + hover, 2, 1, '#ecfeff');
    const out = addOutline(c, '#05080f');
    return { normal: out, flash: bakeFlashCanvas(out, '#ecfeff') };
  }

  if (kind === 'rift_stalker') {
    const f = frame % 4;
    const bob = [0, -1, 0, -2][f];
    const [c, ctx] = createCanvas(22, 24);
    // Void energy cloak wisps
    px(ctx, 4, 10 + bob, 14, 11, '#3b0764');
    px(ctx, 6, 9 + bob, 10, 12, '#581c87');
    px(ctx, 5 + (f % 2), 18 + bob, 3, 4, '#c084fc');
    px(ctx, 14 - (f % 2), 18 + bob, 3, 4, '#e879f9');
    // Sleek dark visor helm
    px(ctx, 7, 3 + bob, 8, 7, '#0f172a');
    px(ctx, 8, 4 + bob, 6, 5, '#1e1b4b');
    px(ctx, 8, 6 + bob, 6, 2, '#f0abfc');
    px(ctx, 9, 6 + bob, 2, 1, '#ffffff');
    // Phase blades
    px(ctx, 1, 11 + bob, 5, 2, '#e879f9');
    px(ctx, 16, 11 + bob, 5, 2, '#e879f9');
    const out = addOutline(c, '#090212');
    return { normal: out, flash: bakeFlashCanvas(out, '#fae8ff') };
  }

  if (kind === 'hull_breaker') {
    const f = frame % 4;
    const stomp = [-1, 0, 1, 0][f];
    const [c, ctx] = createCanvas(28, 28);
    // Heavy orange/slate space mech chassis
    px(ctx, 4, 6, 20, 15, '#334155');
    px(ctx, 6, 5, 16, 14, '#475569');
    px(ctx, 4, 4, 7, 5, '#ea580c'); // shoulder pauldron
    px(ctx, 17, 4, 7, 5, '#ea580c');
    px(ctx, 6, 6, 3, 2, '#fde047');
    px(ctx, 19, 6, 3, 2, '#fde047');
    // Armored visor slit
    px(ctx, 9, 9, 10, 4, '#0f172a');
    px(ctx, 10, 10, 8, 2, '#fb923c');
    px(ctx, 12, 10, 4, 1, '#fef08a');
    // Reactor vents
    px(ctx, 10, 14, 8, 4, '#1e293b');
    px(ctx, 12, 15, 4, 2, '#38bdf8');
    // Heavy hydraulic legs
    px(ctx, 6 + stomp, 20, 6, 6, '#1e293b');
    px(ctx, 16 - stomp, 20, 6, 6, '#1e293b');
    const out = addOutline(c, '#090b10');
    return { normal: out, flash: bakeFlashCanvas(out, '#ffedd5') };
  }

  if (kind === 'plasma_core') {
    const f = frame % 4;
    const pulse = f % 2 === 0 ? 0 : 1;
    const [c, ctx] = createCanvas(20, 20);
    // Orbiting rings
    px(ctx, 2, 9, 16, 2, '#38bdf8');
    px(ctx, 9, 2, 2, 16, '#e879f9');
    // Unstable plasma sphere
    px(ctx, 5 - pulse, 5 - pulse, 10 + pulse * 2, 10 + pulse * 2, '#0284c7');
    px(ctx, 6, 6, 8, 8, '#38bdf8');
    px(ctx, 7, 7, 6, 6, '#a5f3fc');
    px(ctx, 8, 8, 4, 4, '#ffffff');
    const out = addOutline(c, '#041224');
    return { normal: out, flash: bakeFlashCanvas(out, '#ffffff') };
  }

  if (kind === 'solar_turret') {
    const f = frame % 4;
    const floatY = [0, -1, 0, 1][f];
    const [c, ctx] = createCanvas(22, 24);
    // Floating golden pylon tripod
    px(ctx, 4, 15 + floatY, 14, 5, '#475569');
    px(ctx, 7, 13 + floatY, 8, 8, '#64748b');
    // Solar prism crystal
    px(ctx, 9, 3 + floatY, 4, 11, '#ea580c');
    px(ctx, 8, 5 + floatY, 6, 7, '#fbbf24');
    px(ctx, 9, 6 + floatY, 4, 5, '#fef08a');
    px(ctx, 10, 7 + floatY, 2, 3, '#ffffff');
    // Side emitters
    px(ctx, 2, 8 + floatY, 4, 4, '#fb923c');
    px(ctx, 16, 8 + floatY, 4, 4, '#fb923c');
    const out = addOutline(c, '#1c0f06');
    return { normal: out, flash: bakeFlashCanvas(out, '#fef9c3') };
  }

  if (kind === 'star_eater') {
    // Boss: Eclipse Sovereign (Realm III Space Sovereign Boss)
    const f = frame % 4;
    const bob = [0, -1, 0, 1][f];
    const ringShift = [0, 1, 0, -1][f];
    const [c, ctx] = createCanvas(34, 34);
    // Outer accretion ring wings
    px(ctx, 1, 13 + bob + ringShift, 32, 6, '#581c87');
    px(ctx, 2, 14 + bob + ringShift, 30, 4, '#c084fc');
    px(ctx, 0, 15 + bob, 6, 2, '#67e8f9');
    px(ctx, 28, 15 + bob, 6, 2, '#67e8f9');
    // Cosmic horned crown
    px(ctx, 8, 1 + bob, 4, 6, '#fde047');
    px(ctx, 22, 1 + bob, 4, 6, '#fde047');
    px(ctx, 13, 0 + bob, 8, 5, '#e879f9');
    px(ctx, 15, 1 + bob, 4, 3, '#fef08a');
    // Void singularity armor hull
    px(ctx, 7, 5 + bob, 20, 20, '#0f172a');
    px(ctx, 9, 7 + bob, 16, 16, '#1e1b4b');
    // Event horizon black-hole chest core
    px(ctx, 12, 12 + bob, 10, 10, '#f43f5e');
    px(ctx, 13, 13 + bob, 8, 8, '#020617');
    px(ctx, 14, 14 + bob, 6, 6, '#000000');
    px(ctx, 12, 15 + bob, 10, 2, '#fde047');
    // Glowing eclipse visor eyes
    px(ctx, 11, 8 + bob, 3, 2, '#67e8f9');
    px(ctx, 20, 8 + bob, 3, 2, '#67e8f9');
    // Trailing nebula tendrils
    px(ctx, 8, 25 + bob, 4, 6, '#38bdf8');
    px(ctx, 15, 25 + bob, 4, 7, '#e879f9');
    px(ctx, 22, 25 + bob, 4, 6, '#38bdf8');
    const out = addOutline(c, '#04010a');
    return { normal: out, flash: bakeFlashCanvas(out, '#fae8ff') };
  }

  // Boss: Citadel Warden
  const f = frame % 4;
  const bob = [0, 1, 0, -1][f];
  const leg = [-1, 0, 1, 0][f];
  const [c, ctx] = createCanvas(30, 32);
  px(ctx, 3, 12 + bob, 24, 14, '#4c0519');
  px(ctx, 5, 13 + bob, 20, 13, '#881337');
  px(ctx, 2, 18 + (f % 2), 4, 6, '#9f1239');
  px(ctx, 24, 18 + ((f + 1) % 2), 4, 6, '#9f1239');
  px(ctx, 8, 2 + bob, 14, 4, '#d97706');
  px(ctx, 8, 0 + bob, 3, 3, '#fde047');
  px(ctx, 13, 0 + bob, 4, 3, '#fde047');
  px(ctx, 19, 0 + bob, 3, 3, '#fde047');
  px(ctx, 14, 3 + bob, 2, 2, '#f43f5e');
  px(ctx, 8, 5 + bob, 14, 8, '#1e293b');
  px(ctx, 9, 6 + bob, 12, 6, '#334155');
  px(ctx, 10, 9 + bob, 10, 2, '#020617');
  px(ctx, 11, 9 + bob, 3, 2, '#fbbf24');
  px(ctx, 17, 9 + bob, 3, 2, '#fbbf24');
  px(ctx, 4, 12 + bob, 22, 10, '#1e293b');
  px(ctx, 7, 13 + bob, 16, 9, '#475569');
  px(ctx, 5, 11 + bob, 6, 4, '#f59e0b');
  px(ctx, 19, 11 + bob, 6, 4, '#f59e0b');
  px(ctx, 12, 15 + bob, 6, 4, '#f43f5e');
  px(ctx, 13, 16 + bob, 4, 2, '#fde68a');
  px(ctx, 8 + leg, 23, 5, 6, '#0f172a');
  px(ctx, 17 - leg, 23, 5, 6, '#1e293b');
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

  private readonly animCounts: Record<AnimState, number> = {
    idle: 4,
    run: 6,
    attack: 4,
    dash: 2,
    hurt: 2,
    death: 4,
  };

  ensureInit() {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;

    const enemies: EnemyKind[] = [
      'slime',
      'skeleton',
      'bat',
      'imp',
      'knight',
      'wraith',
      'golem',
      'necro',
      'bomber',
      'warden',
      'scorpion',
      'jelly',
      'treant',
      'sporemage',
      'magma_hound',
      'frost_wisp',
      'beetle_tank',
      'seraph',
      'dreadlord',
      'drone',
      'rift_stalker',
      'hull_breaker',
      'plasma_core',
      'solar_turret',
      'star_eater',
      'loot_goblin',
    ];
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

    const chestClosed = bakePixelCanvas(
      [
        'kkkkkkkkkkkkkk',
        'kggggggggggggk',
        'kgddddddddddgk',
        'kgllllllllllgk',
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

    // Royal Violet & Gold Mystery Box with bright '?' emblem
    const mysteryClosed = bakePixelCanvas(
      [
        'kkkkkkkkkkkkkk',
        'kggggggggggggk',
        'kgppppppppppgk',
        'kgpvvyyyyvvpgk',
        'kgpvvyppvyvpgk',
        'kgpvvppyyvvpgk',
        'kgpvvppyyvvpgk',
        'kgpvvvvvvvvpgk',
        'kgpvvppyyvvpgk',
        'kgppppppppppgk',
        'kggggggggggggk',
        'kkkkkkkkkkkkkk',
      ],
      { k: '#0b0714', g: '#fbbf24', p: '#6d28d9', v: '#9333ea', y: '#fef08a' }
    );
    this.propCache.set('mystery_closed', mysteryClosed);

    const mysteryOpen = bakePixelCanvas(
      [
        'kkkkkkkkkkkkkk',
        'kggggggggggggk',
        'kkyyyppppyyykk',
        'kyyyyyyyyyyyyk',
        'kggggggggggggk',
        'kgppppppppppgk',
        'kgpvvvvvvvvpgk',
        'kgpvvppppvvpgk',
        'kggggggggggggk',
        'kkkkkkkkkkkkkk',
      ],
      { k: '#0b0714', g: '#fbbf24', p: '#4c1d95', v: '#7c3aed', y: '#fef9c3' }
    );
    this.propCache.set('mystery_open', mysteryOpen);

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

    const potion = bakePixelCanvas(
      [
        '....kkkk....',
        '...kccclk...',
        '...kccddk...',
        '...kggggk...',
        '..kkwggwkk..',
        '.krrwwwwrrk.',
        'krrwwrrrrrrk',
        'krwrrrrrrrdk',
        'krrrrrrrrddk',
        'krrddrrddddk',
        '.kddddddddk.',
        '..kkkkkkkk..',
      ],
      { k: '#0b0e16', c: '#d97706', l: '#fbbf24', g: '#e2e8f0', w: '#fff1f2', r: '#ef4444', d: '#991b1b' }
    );
    this.propCache.set('potion', potion);

    const gold = bakePixelCanvas(
      [
        '...kkkkkk...',
        '..kyyyyyyk..',
        '.kywyyyyyyk.',
        'kywyggyygydk',
        'kyyygyyygydk',
        'kyyygygygydk',
        'kyyygggggydk',
        'kyyyyyyygydk',
        'kyggyyyggydk',
        '.kggyyyyddk.',
        '..kddddddk..',
        '...kkkkkk...',
      ],
      { k: '#160d03', y: '#facc15', w: '#fefce8', g: '#eab308', d: '#92400e' }
    );
    this.propCache.set('gold', gold);

    const goldLg = bakePixelCanvas(
      [
        '..ww..kkkkkk..',
        '.wwwwkyyyyyyk.',
        '..wwkywyyyyyyk',
        '.kkkkwyggyygyd',
        'kyyykyyygygydk',
        'kywyykyggggydk',
        'kyyygykyyygydk',
        'kygygydkddddk.',
        'kyyygydkyyyyk.',
        'kddddddkggddk.',
        '.kkkkkk.kkkk..',
        '..kyyyyk......',
        '..kddddk......',
        '...kkkk.......',
      ],
      { k: '#140b02', y: '#fde047', w: '#ffffff', g: '#d97706', d: '#78350f' }
    );
    this.propCache.set('gold_lg', goldLg);

    const xpSm = bakePixelCanvas(
      [
        '....kk....',
        '...kwwk...',
        '..kwccck..',
        '.kwccccdk.',
        'kwccccccdk',
        'kccbbbbbdk',
        '.kbbbbbdk.',
        '..kbbbdk..',
        '...kddk...',
        '....kk....',
      ],
      { k: '#071222', w: '#f0f9ff', c: '#38bdf8', b: '#0284c7', d: '#0c4a6e' }
    );
    this.propCache.set('xp_sm', xpSm);

    const xpMd = bakePixelCanvas(
      [
        '.....kk.....',
        '....kwwk....',
        '...kwlllk...',
        '..kwllllpk..',
        '.kwllllppdk.',
        'kwllllpppddk',
        'kllppppppddk',
        '.kppppppddk.',
        '..kppppddk..',
        '...kppddk...',
        '....kddk....',
        '.....kk.....',
      ],
      { k: '#160926', w: '#fdf4ff', l: '#e879f9', p: '#a855f7', d: '#581c87' }
    );
    this.propCache.set('xp_md', xpMd);

    const xpLg = bakePixelCanvas(
      [
        '.....kkkk.....',
        '....kwwwwk....',
        '...kwyyyywk...',
        '..kwyywwyyok..',
        '.kwyyyyyyyyok.',
        'kwyyooyyyyoook',
        'koyooooooooook',
        'kkooooooooookk',
        '.koooddddoook.',
        '..kooddddoook.',
        '...koddddook..',
        '....kddddok...',
        '.....kdddk....',
        '......kkk.....',
      ],
      { k: '#1b0d02', w: '#fffbeb', y: '#fde047', o: '#f59e0b', d: '#9a3412' }
    );
    this.propCache.set('xp_lg', xpLg);

    const credit = bakePixelCanvas(
      [
        '...kkkkkk...',
        '..kcccccck..',
        '.kcwwwwwwck.',
        'kccwwbbwwcck',
        'kcbwbbbbwbck',
        'kcbwwbbwwbck',
        'kcbbwwwwbbck',
        'kcbbbbbbbbck',
        '.kddddddddk.',
        '..kcccccck..',
        '...kkkkkk...',
      ],
      { k: '#04121f', c: '#67e8f9', w: '#ecfeff', b: '#0284c7', d: '#0e7490' }
    );
    this.propCache.set('credit', credit);

    const creditLg = bakePixelCanvas(
      [
        '....kkkkkk....',
        '...kmmmmmmk...',
        '..kmwwwwwwmk..',
        '.kmwccccccwmk.',
        'kmwcwbbbbwcmk.',
        'kmwcwbyybwcmk.',
        'kmwcwbyybwcmk.',
        'kmwcwbbbbwcmk.',
        '.kmwccccccwmk.',
        '..kmddddddmk..',
        '...kmmmmmmk...',
        '....kkkkkk....',
      ],
      { k: '#11041c', m: '#e879f9', w: '#ffffff', c: '#67e8f9', b: '#6d28d9', y: '#fef08a', d: '#701a75' }
    );
    this.propCache.set('credit_lg', creditLg);
  }

  getHero(hero: HeroClassId, skin: HeroSkinId, anim: AnimState, frame: number): SpritePack {
    this.ensureInit();
    const key = `${hero}:${skin}:${anim}`;
    let list = this.heroCache.get(key);
    if (!list) {
      const count = this.animCounts[anim] ?? 4;
      list = [];
      for (let i = 0; i < count; i++) {
        list.push(buildHeroFrame(hero, skin, anim, i));
      }
      this.heroCache.set(key, list);
    }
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

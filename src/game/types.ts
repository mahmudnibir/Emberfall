export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'LEVEL_UP'
  | 'PAUSED'
  | 'CAMP_SHRINE'
  | 'GAME_OVER';

export type HeroClassId = 'vanguard' | 'arcanist' | 'ranger';

export type AnimState = 'idle' | 'run' | 'attack' | 'dash' | 'hurt' | 'death';

export type EnemyKind = 'slime' | 'skeleton' | 'bat' | 'imp' | 'knight' | 'warden';

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  role: string;
  accent: string;
  weaponName: string;
  skillName: string;
  skillDesc: string;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  attackCooldown: number;
  attackRange: number;
  critChance: number;
  armor: number;
  skillCooldown: number;
  portraitNote: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  kind: 'weapon' | 'skill' | 'stat';
  accent: string;
  maxLevel: number;
  description: (nextLevel: number) => string;
  iconKey:
    | 'blade'
    | 'orbit'
    | 'bolt'
    | 'frost'
    | 'volley'
    | 'flame'
    | 'heart'
    | 'boots'
    | 'shield'
    | 'crit'
    | 'magnet'
    | 'leech';
}

export interface CampUpgradeDef {
  id: 'vitality' | 'might' | 'haste' | 'greed' | 'ward' | 'mending';
  name: string;
  description: string;
  maxRank: number;
  baseCost: number;
  costStep: number;
  perRankLabel: string;
}

export interface MetaProgression {
  gold: number;
  bestScore: number;
  bestFloor: number;
  bestKills: number;
  bestTime: number;
  totalRuns: number;
  totalKills: number;
  selectedClass: HeroClassId;
  muted: boolean;
  campRanks: Record<CampUpgradeDef['id'], number>;
  classBestFloor: Record<HeroClassId, number>;
}

export interface FloorTheme {
  floorName: string;
  floorBase: string;
  floorAlt: string;
  floorCrack: string;
  wallTop: string;
  wallFace: string;
  wallTrim: string;
  accent: string;
  torchColor: string;
  ambientTint: string;
  mossColor: string;
  enemyHpScale: number;
  enemyDmgScale: number;
}

export interface HudSnapshot {
  state: GameState;
  heroClass: HeroClassId;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  floor: number;
  floorName: string;
  floorProgress: number; // 0..1 kill progress to summon Warden
  altarPhase: 'charging' | 'boss' | 'portal';
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  gold: number; // run gold earned
  totalBankGold: number;
  score: number;
  kills: number;
  combo: number;
  timeSeconds: number;
  dashReadyRatio: number; // 0..1
  skillReadyRatio: number; // 0..1
  skillName: string;
  activeUpgrades: Array<{ id: string; name: string; level: number; accent: string; kind: UpgradeDef['kind'] }>;
  upgradeChoices: Array<{ def: UpgradeDef; nextLevel: number }>;
  floorBanner: { floor: number; name: string; alpha: number } | null;
  isNewBestScore: boolean;
  isNewBestFloor: boolean;
  muted: boolean;
  lastRunCause: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facing: 1 | -1;
  aimAngle: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  moveSpeed: number;
  damage: number;
  attackCooldown: number;
  attackTimer: number;
  attackRange: number;
  critChance: number;
  armor: number;
  magnetRadius: number;
  lifeLeech: number;
  regenPerSec: number;
  dashCooldown: number;
  dashTimer: number;
  dashActiveTimer: number;
  dashDirX: number;
  dashDirY: number;
  skillCooldown: number;
  skillTimer: number;
  invulnTimer: number;
  hurtTimer: number;
  attackAnimTimer: number;
  animState: AnimState;
  animTime: number;
  deathTimer: number;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; state: AnimState; frame: number }>;
  stepTimer: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  xpValue: number;
  goldChance: number;
  scoreValue: number;
  animTime: number;
  hurtTimer: number;
  knockX: number;
  knockY: number;
  attackTimer: number;
  telegraphTimer: number;
  telegraphType: 'none' | 'orb' | 'slam' | 'charge';
  chargeDirX: number;
  chargeDirY: number;
  chargeActiveTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
  bossPhase: number;
  spawnAlpha: number;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  fromPlayer: boolean;
  color: string;
  coreColor: string;
  pierce: number;
  hitIds: Set<number>;
  kind: 'arrow' | 'bolt' | 'enemyOrb' | 'ember' | 'shard';
  isCrit: boolean;
  angle: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  heavy: boolean;
}

export interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
  fill?: boolean;
}

export interface LightningArc {
  points: Vec2[];
  life: number;
  maxLife: number;
  color: string;
}

export interface PickupEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'xp_sm' | 'xp_md' | 'xp_lg' | 'gold' | 'potion';
  value: number;
  life: number;
  bobOffset: number;
  magnetized: boolean;
}

export interface PropEntity {
  x: number;
  y: number;
  kind: 'pillar' | 'brazier' | 'crate' | 'chest';
  radius: number;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  opened: boolean;
  seed: number;
}

export interface ParticleEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  fade: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

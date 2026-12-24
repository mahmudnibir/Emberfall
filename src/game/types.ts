export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'MYSTERY_BOX'
  | 'PAUSED'
  | 'CAMP_SHRINE'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'MP_MATCH_OVER';

export type SkillSlotId = 'dash' | 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'shield';
export type SkillRanks = Record<SkillSlotId, number>;

export type GameMode = 'campaign' | 'endless' | 'daily' | 'duel_1v1' | 'coop' | 'team_2v2';
export type MultiplayerMode = 'duel_1v1' | 'coop' | 'team_2v2';
export type TouchControlMode = 'joystick' | 'dpad';
export type TouchControlSize = 'compact' | 'large';

export type MapLayoutId =
  | 'courtyard'
  | 'crossroads'
  | 'twin_halls'
  | 'ring_arena'
  | 'gauntlet'
  | 'oasis_isle'
  | 'hex_sanctum'
  | 'spiral_bridge'
  | 'twin_bridges'
  | 'star_deck'
  | 'void_bridge';

export type BiomeTileStyle =
  | 'stone'
  | 'sand'
  | 'reef'
  | 'forest'
  | 'fungal'
  | 'lava'
  | 'sky'
  | 'orbital'
  | 'nebula'
  | 'asteroid'
  | 'eclipse';

export type CampaignRealmId = 1 | 2 | 3;

export interface StageDef {
  id: number;
  realm: CampaignRealmId;
  realmStageIndex: number; // 1..18 within its realm
  name: string;
  subtitle: string;
  themeFloor: number;
  mapLayout: MapLayoutId;
  killGoal: number;
  parTimeSec: number;
  bonusGold: number;
  hpScale: number;
  dmgScale: number;
}

export type HeroClassId =
  | 'vanguard'
  | 'arcanist'
  | 'ranger'
  | 'shadowblade'
  | 'paladin'
  | 'pyromancer'
  | 'starweaver';

export type HeroSkinId = 'classic' | 'ember' | 'frost' | 'royal' | 'abyssal' | 'champion';

export interface HeroSkinDef {
  id: HeroSkinId;
  name: string;
  cost: number;
  accent: string;
  tagline: string;
  unlockNote?: string;
}

export type RelicRarity = 'common' | 'rare' | 'epic' | 'mythic';
export type RelicSlot = 'weapon' | 'ring' | 'amulet';
export type RelicAffixStat =
  | 'damagePct'
  | 'maxHp'
  | 'critPct'
  | 'speedPct'
  | 'armor'
  | 'goldPct'
  | 'cooldownPct'
  | 'regen';

export interface RelicAffix {
  stat: RelicAffixStat;
  value: number;
}

export interface RelicItem {
  id: string;
  name: string;
  slot: RelicSlot;
  rarity: RelicRarity;
  level: number;
  affixes: RelicAffix[];
}

export type BountyMetric = 'kills' | 'runs' | 'bosses' | 'stages' | 'duelWins';

export interface BountyDef {
  id: string;
  title: string;
  metric: BountyMetric;
  target: number;
  rewardGold: number;
  rewardRelicRarity?: RelicRarity;
}

export interface BountyProgress {
  kills: number;
  runs: number;
  bosses: number;
  stages: number;
  duelWins: number;
}

export interface DailyChallengeDef {
  dateKey: string;
  title: string;
  mapTheme: number;
  difficulty: DifficultyId;
  mutators: MutatorFlags;
  seed: number;
}

export type AnimState = 'idle' | 'run' | 'attack' | 'dash' | 'hurt' | 'death';

export type EnemyKind =
  | 'slime'
  | 'skeleton'
  | 'bat'
  | 'imp'
  | 'knight'
  | 'wraith'
  | 'golem'
  | 'necro'
  | 'bomber'
  | 'warden'
  // Realm II: Shattered Wilds & Depths Roster
  | 'scorpion'
  | 'jelly'
  | 'treant'
  | 'sporemage'
  | 'magma_hound'
  | 'frost_wisp'
  | 'beetle_tank'
  | 'seraph'
  | 'dreadlord'
  // Realm III: Orbital Rift (Space) Roster
  | 'drone'
  | 'rift_stalker'
  | 'hull_breaker'
  | 'plasma_core'
  | 'solar_turret'
  | 'star_eater'
  // Special Event Foe
  | 'loot_goblin';

export type EliteAffix = 'shielded' | 'vampiric' | 'volatile' | 'arcane';

export interface BiomeHazard {
  x: number;
  y: number;
  radius: number;
  kind: 'spikes' | 'quicksand' | 'spore_vent' | 'lava_geyser' | 'lightning_pylon' | 'gravity_well' | 'solar_flare';
  phase: 'idle' | 'warn' | 'active';
  timer: number;
  cycleOffset: number;
  tickTimer: number;
}

export interface CodexEntryDef {
  kind: EnemyKind;
  name: string;
  realm: 1 | 2 | 3 | 'event';
  role: 'Swarm' | 'Ranged' | 'Bruiser' | 'Assassin' | 'Boss' | 'Event';
  biome: string;
  accent: string;
  weakness: string;
  lore: string;
  goal1: number;
  reward1: number;
  goal2: number;
  reward2: number;
}

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  role: string;
  accent: string;
  weaponName: string;
  dashSkillName: string;
  dashSkillDesc: string;
  dashShortLabel: string;
  skillName: string;
  skillDesc: string;
  skillShortLabel: string;
  skill2Name: string;
  skill2Desc: string;
  skill2ShortLabel: string;
  skill3Name: string;
  skill3Desc: string;
  skill3ShortLabel: string;
  skill4Name: string;
  skill4Desc: string;
  skill4ShortLabel: string;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  attackCooldown: number;
  attackRange: number;
  critChance: number;
  armor: number;
  skillCooldown: number;
  portraitNote: string;
  unlockCost?: number;
  unlockNote?: string;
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

export interface MysteryChoice {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: 'sword' | 'heart' | 'bolt' | 'gold' | 'flame' | 'shield';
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

export type ShopBoosterId =
  | 'gold_tonic'
  | 'xp_surge'
  | 'shield_cell'
  | 'revive_feather'
  | 'skill_core';

export interface ShopBoosterDef {
  id: ShopBoosterId;
  name: string;
  shortLabel: string;
  description: string;
  cost: number;
  accent: string;
  maxStack: number;
}

export interface DailyDealDef {
  id: string;
  title: string;
  subtitle: string;
  kind: 'epic_relic' | 'booster_bundle' | 'credit_crate';
  originalCost: number;
  cost: number;
  accent: string;
}

export type DifficultyId = 'normal' | 'veteran' | 'nightmare' | 'torment' | 'abyssal';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  tagline: string;
  accent: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  spawnMult: number;
  rewardMult: number;
}

export interface MutatorFlags {
  glassCannon: boolean;
  swarmFrenzy: boolean;
  turboArena: boolean;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  rewardGold: number;
  metric: 'bestFloor' | 'totalKills' | 'bestKills' | 'bestCombo' | 'totalRuns' | 'veteranFloor';
  target: number;
}

export interface MetaProgression {
  gold: number;
  bestScore: number;
  bestFloor: number;
  bestKills: number;
  bestCombo: number;
  bestTime: number;
  totalRuns: number;
  totalKills: number;
  veteranBestFloor: number;
  selectedClass: HeroClassId;
  selectedSkin: HeroSkinId;
  unlockedSkins: HeroSkinId[];
  difficulty: DifficultyId;
  mutators: MutatorFlags;
  selectedMode: GameMode;
  selectedStage: number;
  selectedMap: number; // 0 = auto cycle per floor, 1..N = fixed starting map theme
  unlockedStage: number; // Realm 1 progress (1..18)
  realm2UnlockedStage: number; // Realm 2 progress (19..36)
  realm3UnlockedStage: number; // Realm 3 progress (37..54)
  unlockedHeroes: HeroClassId[];
  stageStars: Record<number, number>;
  touchMode: TouchControlMode;
  touchSize: TouchControlSize;
  forceTouchControls: boolean;
  muted: boolean;
  showMinimap: boolean;
  campRanks: Record<CampUpgradeDef['id'], number>;
  classBestFloor: Record<HeroClassId, number>;
  claimedAchievements: string[];
  // Endless Loot & Relics (#1)
  relicInventory: RelicItem[];
  equippedRelics: Record<RelicSlot, string | null>;
  // Daily Loops & Seeded Challenge (#2)
  dailyStreak: number;
  lastDailyClaimDate: string;
  dailyChallengeBestDate: string;
  dailyChallengeBestScore: number;
  dailyBountyDate: string;
  dailyBountyProgress: BountyProgress;
  claimedDailyBounties: string[];
  weeklyBountyWeek: string;
  weeklyBountyProgress: BountyProgress;
  claimedWeeklyBounties: string[];
  // Hero Mastery & Ascension Prestige (#4)
  prestigeLevel: number;
  classMasteryXp: Record<HeroClassId, number>;
  // Competitive 1v1 Ranked Ladder (#5)
  duelElo: number;
  duelWins: number;
  duelLosses: number;
  duelStreak: number;
  bestDuelStreak: number;
  // Bestiary / Enemy Codex
  codexKills: Record<string, number>;
  codexClaimed: string[];
  // Shop Boosters & Rotating Daily Deals
  boosterCharges: Record<ShopBoosterId, number>;
  activeBoosters: ShopBoosterId[];
  dailyDealDate: string;
  boughtDailyDeals: string[];
}

export interface FloorTheme {
  floorName: string;
  realm: CampaignRealmId;
  tileStyle: BiomeTileStyle;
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
  waterOrHazardColor?: string;
  defaultLayout: MapLayoutId;
  enemyHpScale: number;
  enemyDmgScale: number;
}

export interface MinimapBlip {
  nx: number; // 0..1 normalized arena x
  ny: number; // 0..1 normalized arena y
  kind: 'player' | 'altar' | 'boss' | 'chest' | 'shrine' | 'mystery' | 'goblin';
}

export interface HudSnapshot {
  state: GameState;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  difficulty: DifficultyId;
  gameMode: GameMode;
  stageNumber: number;
  stageName: string;
  stageStarsEarned: number;
  stageBonusGold: number;
  nextStageUnlocked: boolean;
  touchMode: TouchControlMode;
  touchSize: TouchControlSize;
  forceTouchControls: boolean;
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
  bestRunCombo: number;
  timeSeconds: number;
  dashReadyRatio: number; // 0..1
  dashSkillName: string;
  dashShortLabel: string;
  skillReadyRatio: number; // 0..1
  skillName: string;
  skillShortLabel: string;
  skill2ReadyRatio: number; // 0..1
  skill2Name: string;
  skill2ShortLabel: string;
  skill3ReadyRatio: number; // 0..1
  skill3Name: string;
  skill3ShortLabel: string;
  skill4ReadyRatio: number; // 0..1
  skill4Name: string;
  skill4ShortLabel: string;
  jetpackActive: boolean;
  jetpackOverheated: boolean;
  slayBoostCount: number;
  slayBoostTarget: number;
  skillPoints: number;
  skillRanks: SkillRanks;
  skillMaxRank: number;
  mysteryChoices: MysteryChoice[];
  activeBuff: { kind: 'frenzy' | 'swift'; label: string; timeLeft: number; maxTime: number } | null;
  stats: {
    damage: number;
    moveSpeed: number;
    critChance: number;
    armor: number;
    attackSpeed: number;
    magnetRadius: number;
  };
  minimap: MinimapBlip[];
  toast: { title: string; subtitle: string; color: string; id: number } | null;
  activeUpgrades: Array<{ id: string; name: string; level: number; accent: string; kind: UpgradeDef['kind'] }>;
  floorBanner: { floor: number; name: string; alpha: number } | null;
  isNewBestScore: boolean;
  isNewBestFloor: boolean;
  muted: boolean;
  showMinimap: boolean;
  lastRunCause: string;
  lastDropRelic: RelicItem | null;
  mpMatchResult: MultiplayerMatchResult | null;
  oppName: string | null;
  oppHp: number;
  oppMaxHp: number;
  mpCountdown: number;
  duelRingRadius: number;
  duelSuddenDeath: boolean;
  // Space flight, coin combo, shield, boss round & MP knockdown/revive HUD state
  inSpaceRealm: boolean;
  coinStreak: number;
  coinMult: number;
  reviveReady: boolean;
  shieldHp: number;
  maxShieldHp: number;
  braking: boolean;
  shieldReadyRatio: number;
  shieldActive: boolean;
  tempShieldHp: number;
  isBossRound: boolean;
  mpDown: boolean;
  downedBleedout: number;
  canReviveTeammate: boolean;
  reviveProgress: number;
  reviveTargetName: string | null;
  mpTeamBlueAlive: number;
  mpTeamRedAlive: number;
  mpTeamBlueTotal: number;
  mpTeamRedTotal: number;
  mpRoundsToWin: number;
  mpRoundNumber: number;
  mpBlueWins: number;
  mpRedWins: number;
  mpRoundBanner: {
    round: number;
    winnerName: string;
    blueWins: number;
    redWins: number;
    roundsToWin: number;
    countdown: number;
    isMyWin: boolean;
    isDraw: boolean;
  } | null;
}

export interface RoomPlayerInfo {
  id: string;
  slot: number;
  team?: 'blue' | 'red';
  name: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  ready: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  score: number;
  alive: boolean;
  downed?: boolean;
  bleedout?: number;
  eliminated?: boolean;
}

export interface RoomSummary {
  code: string;
  mode: MultiplayerMode;
  hostName: string;
  mapTheme: number;
  roundsToWin?: number;
  playerCount: number;
  status: 'waiting' | 'countdown' | 'playing';
}

export interface RoomLobbyState {
  code: string;
  mode: MultiplayerMode;
  mapTheme: number;
  roundsToWin?: number;
  roundNumber?: number;
  blueWins?: number;
  redWins?: number;
  isPublic: boolean;
  hostId: string;
  status: 'waiting' | 'countdown' | 'playing' | 'ended';
  countdown: number;
  players: RoomPlayerInfo[];
  winnerId: string | null;
  winnerName: string | null;
  reason: string | null;
}

export interface RemotePlayerSync {
  id: string;
  slot: number;
  team?: 'blue' | 'red';
  name: string;
  heroClass: HeroClassId;
  heroSkin: HeroSkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  animState: AnimState;
  animTime: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  downed?: boolean;
  bleedout?: number;
  eliminated?: boolean;
  reviveProgress?: number;
  shieldHp?: number;
}

export interface MultiplayerMatchResult {
  mode: MultiplayerMode;
  won: boolean;
  winnerName: string;
  myName: string;
  myKills: number;
  oppName: string;
  oppKills: number;
  roundsToWin?: number;
  myWins?: number;
  oppWins?: number;
  score: number;
  goldEarned: number;
  timeSeconds: number;
  reason: string;
  eloDelta?: number;
  newElo?: number;
}

export type CombatSyncEvent =
  | {
      kind: 'slash';
      x: number;
      y: number;
      angle: number;
      arc: number;
      radius: number;
      color: string;
      coreColor: string;
      heavy: boolean;
    }
  | {
      kind: 'proj';
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      damage: number;
      color: string;
      coreColor: string;
      projKind: ProjectileEntity['kind'];
      isCrit: boolean;
      angle: number;
      pierce: number;
    }
  | {
      kind: 'ring';
      x: number;
      y: number;
      maxRadius: number;
      color: string;
      lineWidth: number;
    }
  | {
      kind: 'lightning';
      points: Vec2[];
      color: string;
    };

export interface CoopEnemySync {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  hurtTimer: number;
  telegraphType: EnemyEntity['telegraphType'];
}

export interface CoopWorldSync {
  floor: number;
  themeFloor: number;
  floorProgress: number;
  altarPhase: 'charging' | 'boss' | 'portal';
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  kills: number;
  score: number;
  enemies: CoopEnemySync[];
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
  skill2Cooldown: number;
  skill2Timer: number;
  skill3Cooldown: number;
  skill3Timer: number;
  skill4Cooldown: number;
  skill4Timer: number;
  shieldCooldown: number;
  shieldTimer: number;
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
  telegraphType: 'none' | 'orb' | 'slam' | 'charge' | 'blink' | 'detonate';
  chargeDirX: number;
  chargeDirY: number;
  chargeActiveTimer: number;
  slowTimer: number;
  burnTimer: number;
  burnTick: number;
  poisonTimer: number;
  poisonTick: number;
  shockTimer: number;
  wetTimer: number;
  shatterCooldown: number;
  bossPhase: number;
  bossEnraged: boolean;
  eliteAffix?: EliteAffix;
  arcaneAngle: number;
  fleeTimer: number;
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
  kind: 'arrow' | 'bolt' | 'enemyOrb' | 'ember' | 'shard' | 'dagger';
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
  kind: 'xp_sm' | 'xp_md' | 'xp_lg' | 'gold' | 'gold_lg' | 'potion';
  value: number;
  life: number;
  bobOffset: number;
  magnetized: boolean;
}

export interface PropEntity {
  x: number;
  y: number;
  kind: 'pillar' | 'cover' | 'brazier' | 'crate' | 'chest' | 'shrine_frenzy' | 'shrine_magnet' | 'mystery_box';
  coverStyle?: 'wall_h' | 'wall_v' | 'boulder' | 'bulkhead' | 'crystal';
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

export interface EnemyDeathFx {
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  radius: number;
  scale: number;
  life: number;
  maxLife: number;
  rot: number;
  rotVel: number;
  color: string;
  isBoss: boolean;
  flashInterval: number;
}

export interface FloorDecal {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'scorch' | 'splat' | 'bone' | 'soul';
}

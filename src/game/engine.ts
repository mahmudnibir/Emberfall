import { sound } from './audio';
import type { MultiplayerClient } from './net';
import { sprites } from './sprites';
import {
  BiomeHazard,
  CampUpgradeDef,
  CombatSyncEvent,
  CoopWorldSync,
  DifficultyId,
  EliteAffix,
  EnemyEntity,
  EnemyDeathFx,
  EnemyKind,
  FloatingText,
  FloorDecal,
  GameMode,
  GameState,
  HeroClassId,
  HeroSkinId,
  HudSnapshot,
  LightningArc,
  MapLayoutId,
  MetaProgression,
  MinimapBlip,
  MultiplayerMatchResult,
  MutatorFlags,
  MysteryChoice,
  ParticleEntity,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  PropEntity,
  RelicItem,
  RelicRarity,
  RemotePlayerSync,
  RingEffect,
  RoomLobbyState,
  RoomPlayerInfo,
  ShopBoosterId,
  SkillRanks,
  SkillSlotId,
  SlashEffect,
  TouchControlMode,
  TouchControlSize,
} from './types';
import {
  ACHIEVEMENTS,
  CAMP_UPGRADES,
  CAMPAIGN_STAGES,
  CODEX_ENTRIES,
  checkMilestoneSkinUnlocks,
  computeEquippedRelicBonuses,
  DAILY_STREAK_REWARDS,
  DIFFICULTIES,
  emptyBoosterCharges,
  FLOOR_THEMES,
  getCampCost,
  getCampInvestedGold,
  getDailyBounties,
  getDailyChallengeDef,
  getDailyShopDeals,
  getFloorTheme,
  getMasteryInfo,
  getNextDailyStreakDay,
  getRelicUpgradeCost,
  getStageDef,
  getTodayDateKey,
  getWeeklyBounties,
  HERO_CLASSES,
  HERO_SKINS,
  isCampMaxed,
  isHeroUnlocked,
  isStageUnlocked,
  loadMeta,
  normalizeBountyRollovers,
  RELIC_RARITY_META,
  rollRelicItem,
  saveMeta,
  SHOP_BOOSTERS,
  UPGRADE_CATALOG,
} from './upgrades';

const ARENA_W = 1280;
const ARENA_H = 820;
const WALL_PAD = 64;
const TILE = 32;
const PIXEL_SCALE = 2.15;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  dashQueued: boolean;
  skillQueued: boolean;
  skill2Queued: boolean;
  skill3Queued: boolean;
  skill4Queued: boolean;
  shieldQueued: boolean;
  attackHeld: boolean;
  attackQueued: boolean;
  reviveHeld: boolean;
  joyX: number;
  joyY: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
  brake: boolean;
  jetpackHeld: boolean;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId = 0;
  private lastTs = 0;
  private hudTimer = 0;
  private viewW = 1280;
  private viewH = 720;

  private state: GameState = 'TITLE_MENU';
  private meta: MetaProgression;

  private player!: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private slashes: SlashEffect[] = [];
  private rings: RingEffect[] = [];
  private lightning: LightningArc[] = [];
  private pickups: PickupEntity[] = [];
  private props: PropEntity[] = [];
  private particles: ParticleEntity[] = [];
  private texts: FloatingText[] = [];
  private enemyDeathFx: EnemyDeathFx[] = [];
  private floorDecals: FloorDecal[] = [];
  private hazards: BiomeHazard[] = [];
  private volatileBlasts: Array<{ x: number; y: number; radius: number; timer: number; maxTimer: number; damage: number }> = [];
  private goblinSpawnedThisFloor = false;

  private floor = 1;
  private themeFloor = 1;
  private mapLayout: MapLayoutId = 'courtyard';
  private floorKills = 0;
  private floorKillsTarget = 16;
  private altarPhase: 'charging' | 'boss' | 'portal' = 'charging';
  private altarX = ARENA_W / 2;
  private altarY = 126;
  private portalOpeningTimer = -1; // -1 = closed, 0..1.35 = animating open, >=1.35 = fully open
  private portalOpenComplete = false;
  private floorBannerTimer = 0;
  private floorFadeAlpha = 0;
  private ascending = false;
  private ascendTimer = 0;
  private playerDying = false;
  private playerDeathSeq = 0;
  private deathFlashAlpha = 0;
  private bossDeathTimer = 0;
  private bossDeathPos: { x: number; y: number; color: string } | null = null;
  private bossDeathPulseTick = 0;

  private runGold = 0;
  private score = 0;
  private kills = 0;
  private combo = 0;
  private comboTimer = 0;
  private timeSeconds = 0;
  private spawnTimer = 0.8;
  private crateTimer = 14;
  private nextEnemyId = 1;
  private hitStop = 0;
  private shakeMag = 0;
  private cameraX = ARENA_W / 2;
  private cameraY = ARENA_H / 2;
  private worldTime = 0;
  private ambientEmbers: Array<{ x: number; y: number; vx: number; vy: number; s: number; a: number }> = [];
  private spaceStars: Array<{ x: number; y: number; size: number; parallax: number; alpha: number; color: string; twinkle: number }> = [];
  private spaceComet: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number } | null = null;
  private spaceCometTimer = 4.5;
  private coinStreak = 0;
  private coinStreakTimer = 0;
  private hasGoldTonic = false;
  private hasXpSurge = false;
  private hasReviveFeather = false;
  private energyShield = 0;
  private maxEnergyShield = 0;
  private tempShieldHp = 0;
  private tempShieldTimer = 0;

  private upgradeLevels = new Map<string, number>();
  private mysteryChoices: MysteryChoice[] = [];
  private orbitAngle = 0;
  private orbitHitCooldown = new Map<number, number>();
  private lightningTimer = 2.0;
  private frostTimer = 3.2;
  private emberTimer = 2.4;
  private leechCounter = 0;
  private isNewBestScore = false;
  private isNewBestFloor = false;
  private lastRunCause = 'Overwhelmed by the Horde';
  private bestRunCombo = 0;
  private frenzyTimer = 0;
  private toast: { title: string; subtitle: string; color: string; id: number; timer: number } | null = null;
  private nextToastId = 1;
  private firedToasts = new Set<string>();
  private cameraZoom = 1;
  private stageStarsEarned = 0;
  private stageBonusGold = 0;
  private nextStageUnlocked = false;
  private slayBoostCount = 0;
  private slayBoostTarget = 10;
  private slayBoostStep = 0;
  private skillPoints = 0;
  private skillRanks: SkillRanks = { dash: 1, skill1: 1, skill2: 1, skill3: 1, skill4: 1, shield: 1 };
  private upgradeTrayOpen = false;
  private jetpackFuel = 100;
  private jetpackMaxFuel = 100;
  private jetpackActive = false;
  private jetpackOverheated = false;
  private jetpackRechargeDelay = 0;
  private jetpackSoundTimer = 0;
  private jetpackBurstCd = 0;

  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    dashQueued: false,
    skillQueued: false,
    skill2Queued: false,
    skill3Queued: false,
    skill4Queued: false,
    shieldQueued: false,
    attackHeld: false,
    attackQueued: false,
    reviveHeld: false,
    joyX: 0,
    joyY: 0,
    mouseWorldX: ARENA_W / 2,
    mouseWorldY: ARENA_H / 2,
    mouseActive: false,
    brake: false,
    jetpackHeld: false,
  };

  private tilePatternCanvas: HTMLCanvasElement | null = null;
  private cachedThemeKey = '';

  private netClient: MultiplayerClient | null = null;
  private mpMode: 'solo' | 'duel_1v1' | 'coop' | 'team_2v2' = 'solo';
  private mpSlot = 0;
  private mpTeam: 'blue' | 'red' = 'blue';
  private mpDown = false;
  private downedBleedout = 0;
  private mpEliminated = false;
  private reviveProgress = 0;
  private reviveTargetId: string | null = null;
  private reviveTargetName: string | null = null;
  private lastReviveHoldSent: string | null = null;
  private remotePlayers = new Map<string, RemotePlayerSync>();
  private mpSyncTimer = 0;
  private coopWorldTimer = 0;
  private mpCountdown = 0;
  private mpMatchResult: MultiplayerMatchResult | null = null;
  private lastDropRelic: RelicItem | null = null;
  private duelRingRadius = 680;
  private duelStormTimer = 0;
  private duelRuneTimer = 18;
  private mpRoundsToWin = 3;
  private mpRoundNumber = 1;
  private mpBlueWins = 0;
  private mpRedWins = 0;
  private mpRoundBreak = false;
  private mpRoundBanner: HudSnapshot['mpRoundBanner'] = null;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;
    this.meta = loadMeta();
    sound.setMuted(this.meta.muted);
    sprites.ensureInit();

    this.initAmbientEmbers();
    this.resetWorld(this.meta.selectedClass, true);
    this.handleResize();
  }

  getMeta(): MetaProgression {
    return this.meta;
  }

  getState(): GameState {
    return this.state;
  }

  setNetClient(client: MultiplayerClient | null) {
    this.netClient = client;
  }

  applyCloudMeta(merged: MetaProgression) {
    this.meta = { ...merged };
    saveMeta(this.meta);
    sound.setMuted(this.meta.muted);
    if (this.state === 'TITLE_MENU') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  setHeroClass(hero: HeroClassId) {
    if (!isHeroUnlocked(this.meta, hero)) return;
    this.meta.selectedClass = hero;
    saveMeta(this.meta);
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(hero, true);
    }
    this.pushHud();
  }

  buyOrUnlockHero(hero: HeroClassId) {
    if (isHeroUnlocked(this.meta, hero)) {
      this.setHeroClass(hero);
      return;
    }
    const def = HERO_CLASSES[hero];
    const cost = def.unlockCost ?? 600;
    if (this.meta.gold < cost) return;
    this.meta.gold -= cost;
    if (!this.meta.unlockedHeroes) this.meta.unlockedHeroes = ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer'];
    if (!this.meta.unlockedHeroes.includes(hero)) this.meta.unlockedHeroes.push(hero);
    this.meta.selectedClass = hero;
    sound.playLevelUp();
    saveMeta(this.meta);
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(hero, true);
    }
    this.pushHud();
  }

  setHeroSkin(skin: HeroSkinId) {
    if (!this.meta.unlockedSkins.includes(skin)) return;
    sound.playClick();
    this.meta.selectedSkin = skin;
    saveMeta(this.meta);
    this.pushHud();
  }

  buyHeroSkin(skin: HeroSkinId) {
    if (this.meta.unlockedSkins.includes(skin)) {
      this.setHeroSkin(skin);
      return;
    }
    const def = HERO_SKINS[skin];
    if (!def || this.meta.gold < def.cost) return;
    this.meta.gold -= def.cost;
    this.meta.unlockedSkins.push(skin);
    this.meta.selectedSkin = skin;
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  toggleMutator(key: keyof MutatorFlags) {
    sound.playClick();
    this.meta.mutators[key] = !this.meta.mutators[key];
    saveMeta(this.meta);
    this.pushHud();
  }

  setSelectedMap(mapIdx: number) {
    sound.playClick();
    this.meta.selectedMap = Math.max(0, Math.min(FLOOR_THEMES.length, mapIdx));
    saveMeta(this.meta);
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  setDifficulty(diff: DifficultyId) {
    sound.playClick();
    this.meta.difficulty = diff;
    saveMeta(this.meta);
    this.pushHud();
  }

  setGameMode(mode: GameMode) {
    sound.playClick();
    this.meta.selectedMode = mode;
    saveMeta(this.meta);
    this.pushHud();
  }

  selectStage(stageId: number) {
    if (!isStageUnlocked(this.meta, stageId)) return;
    sound.playClick();
    this.meta.selectedStage = Math.max(1, Math.min(CAMPAIGN_STAGES.length, stageId));
    this.meta.selectedMode = 'campaign';
    saveMeta(this.meta);
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  setTouchMode(mode: TouchControlMode) {
    sound.playClick();
    this.meta.touchMode = mode;
    saveMeta(this.meta);
    this.pushHud();
  }

  setTouchSize(size: TouchControlSize) {
    sound.playClick();
    this.meta.touchSize = size;
    saveMeta(this.meta);
    this.pushHud();
  }

  toggleForceTouchControls() {
    sound.playClick();
    this.meta.forceTouchControls = !this.meta.forceTouchControls;
    saveMeta(this.meta);
    this.pushHud();
  }

  toggleMinimap() {
    this.meta.showMinimap = !this.meta.showMinimap;
    saveMeta(this.meta);
    this.pushHud();
  }

  toggleMute() {
    this.meta.muted = !this.meta.muted;
    sound.setMuted(this.meta.muted);
    saveMeta(this.meta);
    this.pushHud();
  }

  openCampShrine() {
    sound.playClick();
    this.state = 'CAMP_SHRINE';
    this.pushHud();
  }

  returnToTitle() {
    sound.playClick();
    if (this.mpMode !== 'solo') {
      this.netClient?.leaveRoom();
    }
    this.mpMode = 'solo';
    this.mpTeam = 'blue';
    this.mpDown = false;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.reviveProgress = 0;
    this.reviveTargetId = null;
    this.reviveTargetName = null;
    this.lastReviveHoldSent = null;
    this.remotePlayers.clear();
    this.mpMatchResult = null;
    this.state = 'TITLE_MENU';
    this.resetWorld(this.meta.selectedClass, true);
    this.pushHud();
  }

  buyCampUpgrade(id: CampUpgradeDef['id']) {
    const def = CAMP_UPGRADES.find((c) => c.id === id);
    if (!def) return;
    const rank = this.meta.campRanks[id] ?? 0;
    if (rank >= def.maxRank) return;
    const cost = getCampCost(def, rank);
    if (this.meta.gold < cost) return;
    this.meta.gold -= cost;
    this.meta.campRanks[id] = rank + 1;
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  refundCampUpgrades() {
    const refund = getCampInvestedGold(this.meta.campRanks);
    if (refund <= 0) return;
    this.meta.gold += refund;
    this.meta.campRanks = {
      vitality: 0,
      might: 0,
      haste: 0,
      ward: 0,
      greed: 0,
      mending: 0,
    };
    saveMeta(this.meta);
    sound.playClick();
    this.pushHud();
  }

  claimAchievement(id: string) {
    if (this.meta.claimedAchievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.meta.claimedAchievements.push(id);
    this.meta.gold += def.rewardGold;
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  claimCodexReward(kind: EnemyKind, tier: 1 | 2) {
    const key = `${kind}_${tier}`;
    if (!this.meta.codexClaimed) this.meta.codexClaimed = [];
    if (this.meta.codexClaimed.includes(key)) return;
    const entry = CODEX_ENTRIES.find((c) => c.kind === kind);
    if (!entry) return;
    const kills = this.meta.codexKills?.[kind] ?? 0;
    const goal = tier === 1 ? entry.goal1 : entry.goal2;
    const reward = tier === 1 ? entry.reward1 : entry.reward2;
    if (kills < goal) return;
    this.meta.codexClaimed.push(key);
    this.meta.gold += reward;
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  private getActiveDifficulty(): DifficultyId {
    return this.meta.selectedMode === 'daily' ? getDailyChallengeDef().difficulty : this.meta.difficulty;
  }

  private getActiveMutators(): MutatorFlags {
    return this.meta.selectedMode === 'daily' ? getDailyChallengeDef().mutators : this.meta.mutators;
  }

  private getTotalGoldMultiplier(): number {
    const relicBonus = computeEquippedRelicBonuses(this.meta);
    const tonicBonus = this.hasGoldTonic ? 0.5 : 0;
    return 1 + this.meta.campRanks.greed * 0.2 + this.meta.prestigeLevel * 0.2 + relicBonus.goldPct / 100 + tonicBonus;
  }

  private insertRelicIntoBag(relic: RelicItem): boolean {
    if (this.meta.relicInventory.length < 36) {
      this.meta.relicInventory = [relic, ...this.meta.relicInventory];
      return true;
    }
    const equippedSet = new Set(Object.values(this.meta.equippedRelics).filter(Boolean));
    const order: RelicRarity[] = ['common', 'rare', 'epic', 'mythic'];
    let victimIdx = -1;
    for (const rar of order) {
      const idx = this.meta.relicInventory.findIndex((r) => r.rarity === rar && !equippedSet.has(r.id));
      if (idx !== -1) {
        victimIdx = idx;
        break;
      }
    }
    if (victimIdx !== -1) {
      const [victim] = this.meta.relicInventory.splice(victimIdx, 1);
      this.meta.gold += RELIC_RARITY_META[victim.rarity].salvageGold;
      this.meta.relicInventory = [relic, ...this.meta.relicInventory];
      return true;
    }
    this.meta.gold += RELIC_RARITY_META[relic.rarity].salvageGold;
    return false;
  }

  private grantRelicDrop(forcedRarity?: RelicRarity, sourceLabel = 'Relic Dropped!') {
    const relic = rollRelicItem(forcedRarity);
    this.insertRelicIntoBag(relic);
    this.lastDropRelic = relic;
    saveMeta(this.meta);
    sound.playChest();
    const metaInfo = RELIC_RARITY_META[relic.rarity];
    this.showToast(sourceLabel, `${metaInfo.label} ${relic.name}`, metaInfo.color);
  }

  private recordBountyProgress(delta: Partial<MetaProgression['dailyBountyProgress']>) {
    this.meta = normalizeBountyRollovers(this.meta);
    for (const key of ['kills', 'runs', 'bosses', 'stages', 'duelWins'] as const) {
      const amt = delta[key] ?? 0;
      if (amt <= 0) continue;
      this.meta.dailyBountyProgress[key] = (this.meta.dailyBountyProgress[key] ?? 0) + amt;
      this.meta.weeklyBountyProgress[key] = (this.meta.weeklyBountyProgress[key] ?? 0) + amt;
    }
  }

  private addClassMasteryXp(amount: number) {
    const hero = this.meta.selectedClass;
    const prevLv = getMasteryInfo(this.meta.classMasteryXp[hero] ?? 0).level;
    this.meta.classMasteryXp[hero] = (this.meta.classMasteryXp[hero] ?? 0) + Math.max(0, Math.round(amount));
    const nextLv = getMasteryInfo(this.meta.classMasteryXp[hero]).level;
    if (nextLv > prevLv) {
      this.showToast(`${HERO_CLASSES[hero].name} Mastery!`, `Reached Mastery Lv ${nextLv} (+DMG & +HP)`, '#fde047');
    }
  }

  private syncMilestoneSkins() {
    const unlocked = checkMilestoneSkinUnlocks(this.meta);
    if (unlocked.length > 0) {
      const skinName = HERO_SKINS[unlocked[0]]?.name ?? unlocked[0];
      this.showToast('Milestone Skin Unlocked!', `${skinName} is ready in Heroes`, '#fde047');
    }
  }

  playDailyChallenge() {
    sound.unlock();
    sound.playClick();
    this.meta.selectedMode = 'daily';
    saveMeta(this.meta);
    this.startGame();
  }

  forgeRelic(tier: 'standard' | 'epic'): RelicItem | null {
    const cost = tier === 'epic' ? 380 : 120;
    if (this.meta.gold < cost) return null;
    this.meta.gold -= cost;
    const rarity: RelicRarity | undefined =
      tier === 'epic' ? (Math.random() < 0.22 ? 'mythic' : 'epic') : undefined;
    const relic = rollRelicItem(rarity);
    this.insertRelicIntoBag(relic);
    saveMeta(this.meta);
    sound.playChest();
    if (this.state === 'TITLE_MENU') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
    return relic;
  }

  equipRelic(id: string) {
    const relic = this.meta.relicInventory.find((r) => r.id === id);
    if (!relic) return;
    sound.playClick();
    this.meta.equippedRelics[relic.slot] = this.meta.equippedRelics[relic.slot] === id ? null : id;
    saveMeta(this.meta);
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  upgradeRelic(id: string) {
    const relic = this.meta.relicInventory.find((r) => r.id === id);
    if (!relic || relic.level >= 5) return;
    const cost = getRelicUpgradeCost(relic);
    if (this.meta.gold < cost) return;
    this.meta.gold -= cost;
    relic.level += 1;
    saveMeta(this.meta);
    sound.playLevelUp();
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  salvageRelic(id: string) {
    const idx = this.meta.relicInventory.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const [relic] = this.meta.relicInventory.splice(idx, 1);
    if (this.meta.equippedRelics[relic.slot] === id) {
      this.meta.equippedRelics[relic.slot] = null;
    }
    const gain = RELIC_RARITY_META[relic.rarity].salvageGold + (relic.level - 1) * 18;
    this.meta.gold += gain;
    saveMeta(this.meta);
    sound.playPickup('gold');
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  buyBooster(id: ShopBoosterId): boolean {
    const def = SHOP_BOOSTERS.find((b) => b.id === id);
    if (!def) return false;
    const charges = this.meta.boosterCharges ?? emptyBoosterCharges();
    const cur = charges[id] ?? 0;
    if (cur >= def.maxStack || this.meta.gold < def.cost) return false;
    this.meta.gold -= def.cost;
    this.meta.boosterCharges = { ...charges, [id]: cur + 1 };
    if (!this.meta.activeBoosters.includes(id)) {
      this.meta.activeBoosters = [...this.meta.activeBoosters, id];
    }
    saveMeta(this.meta);
    sound.playPickup('gold');
    this.showToast(`Bought ${def.name}`, `${def.shortLabel} equipped for next run`, def.accent);
    this.pushHud();
    return true;
  }

  toggleActiveBooster(id: ShopBoosterId) {
    const charges = this.meta.boosterCharges ?? emptyBoosterCharges();
    const has = (charges[id] ?? 0) > 0;
    const active = this.meta.activeBoosters.includes(id);
    if (active) {
      this.meta.activeBoosters = this.meta.activeBoosters.filter((b) => b !== id);
      sound.playClick();
    } else if (has) {
      this.meta.activeBoosters = [...this.meta.activeBoosters, id];
      sound.playClick();
    }
    saveMeta(this.meta);
    this.pushHud();
  }

  buyDailyDeal(dealId: string): RelicItem | null {
    this.meta = normalizeBountyRollovers(this.meta);
    if (this.meta.boughtDailyDeals.includes(dealId)) return null;
    const deal = getDailyShopDeals(this.meta.dailyDealDate).find((d) => d.id === dealId);
    if (!deal || this.meta.gold < deal.cost) return null;
    this.meta.gold -= deal.cost;
    this.meta.boughtDailyDeals = [...this.meta.boughtDailyDeals, dealId];
    let grantedRelic: RelicItem | null = null;
    const charges = { ...emptyBoosterCharges(), ...(this.meta.boosterCharges ?? {}) };
    const equipSet = new Set(this.meta.activeBoosters);
    if (deal.kind === 'epic_relic') {
      const rarity: RelicRarity = Math.random() < 0.22 ? 'mythic' : 'epic';
      grantedRelic = rollRelicItem(rarity);
      this.insertRelicIntoBag(grantedRelic);
    } else if (deal.kind === 'booster_bundle') {
      charges.gold_tonic = Math.min(10, charges.gold_tonic + 1);
      charges.shield_cell = Math.min(10, charges.shield_cell + 1);
      charges.xp_surge = Math.min(10, charges.xp_surge + 1);
      equipSet.add('gold_tonic');
      equipSet.add('shield_cell');
      equipSet.add('xp_surge');
    } else if (deal.kind === 'credit_crate') {
      charges.skill_core = Math.min(10, charges.skill_core + 2);
      charges.revive_feather = Math.min(5, charges.revive_feather + 1);
      equipSet.add('skill_core');
      equipSet.add('revive_feather');
    }
    this.meta.boosterCharges = charges;
    this.meta.activeBoosters = Array.from(equipSet);
    saveMeta(this.meta);
    sound.playChest();
    this.showToast('Daily Supply Claimed!', deal.title, deal.accent);
    this.pushHud();
    return grantedRelic;
  }

  fuseRelics(rarity: 'common' | 'rare' | 'epic'): RelicItem | null {
    const equippedSet = new Set(Object.values(this.meta.equippedRelics).filter(Boolean));
    const candidates = this.meta.relicInventory.filter((r) => r.rarity === rarity && !equippedSet.has(r.id));
    if (candidates.length < 3) return null;
    const consumeIds = new Set(candidates.slice(0, 3).map((r) => r.id));
    this.meta.relicInventory = this.meta.relicInventory.filter((r) => !consumeIds.has(r.id));
    const nextRarity: RelicRarity = rarity === 'common' ? 'rare' : rarity === 'rare' ? 'epic' : 'mythic';
    const forged = rollRelicItem(nextRarity);
    this.meta.relicInventory = [forged, ...this.meta.relicInventory];
    saveMeta(this.meta);
    sound.playAscend();
    this.pushHud();
    return forged;
  }

  claimDailyStreak() {
    const today = getTodayDateKey();
    if (this.meta.lastDailyClaimDate === today) return;
    const day = getNextDailyStreakDay(this.meta);
    const reward = DAILY_STREAK_REWARDS[day - 1] ?? DAILY_STREAK_REWARDS[0];
    this.meta.dailyStreak = day;
    this.meta.lastDailyClaimDate = today;
    this.meta.gold += reward.gold;
    if (reward.relic) {
      this.insertRelicIntoBag(rollRelicItem(reward.relic));
    }
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  claimDailyBounty(id: string) {
    this.meta = normalizeBountyRollovers(this.meta);
    if (this.meta.claimedDailyBounties.includes(id)) return;
    const def = getDailyBounties().find((b) => b.id === id);
    if (!def || (this.meta.dailyBountyProgress[def.metric] ?? 0) < def.target) return;
    this.meta.claimedDailyBounties.push(id);
    this.meta.gold += def.rewardGold;
    if (def.rewardRelicRarity) {
      this.insertRelicIntoBag(rollRelicItem(def.rewardRelicRarity));
    }
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  claimWeeklyBounty(id: string) {
    this.meta = normalizeBountyRollovers(this.meta);
    if (this.meta.claimedWeeklyBounties.includes(id)) return;
    const def = getWeeklyBounties().find((b) => b.id === id);
    if (!def || (this.meta.weeklyBountyProgress[def.metric] ?? 0) < def.target) return;
    this.meta.claimedWeeklyBounties.push(id);
    this.meta.gold += def.rewardGold;
    if (def.rewardRelicRarity) {
      this.insertRelicIntoBag(rollRelicItem(def.rewardRelicRarity));
    }
    saveMeta(this.meta);
    sound.playChest();
    this.pushHud();
  }

  ascendCamp() {
    if (!isCampMaxed(this.meta.campRanks)) return;
    this.meta.prestigeLevel += 1;
    this.meta.campRanks = {
      vitality: 0,
      might: 0,
      haste: 0,
      ward: 0,
      greed: 0,
      mending: 0,
    };
    this.meta.gold += 300;
    this.syncMilestoneSkins();
    saveMeta(this.meta);
    sound.playAscend();
    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      this.resetWorld(this.meta.selectedClass, true);
    }
    this.pushHud();
  }

  private getAllRemotes(): RemotePlayerSync[] {
    return Array.from(this.remotePlayers.values());
  }

  private getAllyRemotes(): RemotePlayerSync[] {
    const out: RemotePlayerSync[] = [];
    for (const rp of this.remotePlayers.values()) {
      const isAlly = this.mpMode === 'coop' || (this.mpMode === 'team_2v2' && (rp.team ?? (rp.slot >= 2 ? 'red' : 'blue')) === this.mpTeam);
      if (isAlly) out.push(rp);
    }
    return out;
  }

  private getHostileRemotes(): RemotePlayerSync[] {
    const out: RemotePlayerSync[] = [];
    for (const rp of this.remotePlayers.values()) {
      const isHostile =
        this.mpMode === 'duel_1v1' ||
        (this.mpMode === 'team_2v2' && (rp.team ?? (rp.slot >= 2 ? 'red' : 'blue')) !== this.mpTeam);
      if (isHostile) out.push(rp);
    }
    return out;
  }

  private getPrimaryOppRemote(): RemotePlayerSync | null {
    const hostiles = this.getHostileRemotes();
    if (hostiles.length > 0) {
      const up = hostiles.filter((h) => h.alive && !h.eliminated);
      const pool = up.length > 0 ? up : hostiles;
      pool.sort(
        (a, b) =>
          Math.hypot(a.x - this.player.x, a.y - this.player.y) -
          Math.hypot(b.x - this.player.x, b.y - this.player.y)
      );
      return pool[0];
    }
    return this.getAllRemotes()[0] ?? null;
  }

  startGame() {
    sound.unlock();
    sound.playClick();
    this.mpMode = 'solo';
    this.mpTeam = 'blue';
    this.mpDown = false;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.reviveProgress = 0;
    this.reviveTargetId = null;
    this.reviveTargetName = null;
    this.lastReviveHoldSent = null;
    this.remotePlayers.clear();
    this.mpMatchResult = null;
    if (this.meta.selectedMode === 'duel_1v1' || this.meta.selectedMode === 'coop' || this.meta.selectedMode === 'team_2v2') {
      this.meta.selectedMode = 'campaign';
    }
    this.resetWorld(this.meta.selectedClass, false);
    this.state = 'PLAYING';
    this.floorBannerTimer = 1.5;
    this.pushHud();
  }

  startMultiplayerMatch(room: RoomLobbyState, myPlayerId: string) {
    sound.unlock();
    sound.playAscend();
    const me = room.players.find((p) => p.id === myPlayerId) ?? room.players[0];
    const opp = room.players.find((p) => p.id !== me.id) ?? null;

    this.mpMode = room.mode;
    this.mpSlot = me.slot;
    this.mpTeam = me.team ?? (me.slot >= 2 ? 'red' : 'blue');
    this.mpDown = false;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.reviveProgress = 0;
    this.reviveTargetId = null;
    this.reviveTargetName = null;
    this.lastReviveHoldSent = null;
    this.mpMatchResult = null;
    this.mpCountdown = 0;
    this.mpRoundsToWin = room.roundsToWin ?? (room.mode === 'coop' ? 1 : 3);
    this.mpRoundNumber = room.roundNumber ?? 1;
    this.mpBlueWins = room.blueWins ?? 0;
    this.mpRedWins = room.redWins ?? 0;
    this.mpRoundBreak = false;
    this.mpRoundBanner = null;
    this.duelRingRadius = 680;
    this.duelStormTimer = 0;
    this.duelRuneTimer = 18;
    this.meta.selectedClass = me.heroClass;
    this.meta.selectedSkin = me.heroSkin;
    this.meta.selectedMode = room.mode;

    this.resetWorld(me.heroClass, false);
    this.themeFloor = room.mapTheme;
    this.mapLayout = getFloorTheme(room.mapTheme).defaultLayout;
    this.cachedThemeKey = '';
    this.setupFloorProps();

    const spawnFor = (slot: number, team?: 'blue' | 'red') => {
      if (room.mode === 'team_2v2') {
        const isBlue = team ? team === 'blue' : slot < 2;
        const yOff = slot % 2 === 0 ? -75 : 95;
        return {
          x: isBlue ? 250 : ARENA_W - 250,
          y: ARENA_H / 2 + 20 + yOff,
          facing: (isBlue ? 1 : -1) as 1 | -1,
        };
      }
      return {
        x: slot === 0 ? 280 : ARENA_W - 280,
        y: ARENA_H / 2 + 20,
        facing: (slot === 0 ? 1 : -1) as 1 | -1,
      };
    };

    const mySpawn = spawnFor(me.slot, me.team);
    this.player.maxHp = me.maxHp;
    this.player.hp = me.hp;
    this.player.x = mySpawn.x;
    this.player.y = mySpawn.y;
    this.player.facing = mySpawn.facing;
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    if (room.mode === 'duel_1v1' || room.mode === 'team_2v2') {
      this.enemies = [];
      this.props.push({
        x: ARENA_W / 2,
        y: ARENA_H / 2 + 20,
        kind: 'shrine_frenzy',
        radius: 17,
        hp: 1,
        maxHp: 1,
        hurtTimer: 0,
        opened: false,
        seed: 77,
      });
      if (room.mode === 'team_2v2') {
        this.props.push({
          x: ARENA_W / 2,
          y: ARENA_H / 2 - 125,
          kind: 'shrine_magnet',
          radius: 17,
          hp: 1,
          maxHp: 1,
          hurtTimer: 0,
          opened: false,
          seed: 99,
        });
      }
    } else if (room.mode === 'coop' && me.slot !== 0) {
      this.enemies = [];
    }

    this.remotePlayers.clear();
    for (const pl of room.players) {
      if (pl.id === me.id) continue;
      const sp = spawnFor(pl.slot, pl.team);
      this.remotePlayers.set(pl.id, {
        id: pl.id,
        slot: pl.slot,
        team: pl.team ?? (pl.slot >= 2 ? 'red' : 'blue'),
        name: pl.name,
        heroClass: pl.heroClass,
        heroSkin: pl.heroSkin,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        facing: sp.facing,
        aimAngle: sp.facing === 1 ? 0 : Math.PI,
        animState: 'idle',
        animTime: 0,
        hp: pl.hp,
        maxHp: pl.maxHp,
        alive: true,
        downed: false,
        bleedout: 0,
        eliminated: false,
        reviveProgress: 0,
        shieldHp: 0,
      });
    }

    this.state = 'PLAYING';
    this.floorBannerTimer = 1.4;
    this.showToast(
      room.mode === 'team_2v2' ? '2v2 Team Arena!' : room.mode === 'duel_1v1' ? '1v1 Arena Duel!' : 'Co-op Survival!',
      room.mode === 'team_2v2'
        ? `Team ${this.mpTeam.toUpperCase()} · Room ${room.code}`
        : opp
        ? `VS ${opp.name} · Room ${room.code}`
        : `Room ${room.code}`,
      room.mode === 'team_2v2' ? (this.mpTeam === 'blue' ? '#38bdf8' : '#f43f5e') : room.mode === 'duel_1v1' ? '#f43f5e' : '#38bdf8'
    );
    this.pushHud();
  }

  syncRemotePlayer(remote: RemotePlayerSync) {
    if (this.mpMode === 'solo' || remote.id === this.netClient?.playerId) return;
    const prev = this.remotePlayers.get(remote.id);
    if ((this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') && prev) {
      this.remotePlayers.set(remote.id, {
        ...remote,
        team: remote.team ?? prev.team,
        hp: prev.hp,
        maxHp: prev.maxHp,
        alive: prev.alive,
        downed: prev.downed,
        bleedout: prev.bleedout,
        eliminated: prev.eliminated,
      });
    } else {
      this.remotePlayers.set(remote.id, {
        ...remote,
        team: remote.team ?? (remote.slot >= 2 ? 'red' : 'blue'),
      });
    }
  }

  applyRemoteCombatEvent(ev: CombatSyncEvent, fromId?: string) {
    if (this.mpMode === 'solo' || this.state !== 'PLAYING') return;
    const sender = fromId ? this.remotePlayers.get(fromId) : undefined;
    const isEnemyCast =
      this.mpMode === 'duel_1v1' ||
      (this.mpMode === 'team_2v2' && (!sender || (sender.team ?? 'blue') !== this.mpTeam));
    if (ev.kind === 'slash') {
      this.slashes.push({
        x: ev.x,
        y: ev.y,
        angle: ev.angle,
        arc: ev.arc,
        radius: ev.radius,
        life: 0.2,
        maxLife: 0.2,
        color: isEnemyCast ? '#fb7185' : ev.color,
        coreColor: ev.coreColor,
        heavy: ev.heavy,
      });
    } else if (ev.kind === 'proj') {
      this.projectiles.push({
        x: ev.x,
        y: ev.y,
        vx: ev.vx,
        vy: ev.vy,
        radius: ev.radius,
        damage: ev.damage,
        life: 0.9,
        maxLife: 0.9,
        fromPlayer: false,
        color: isEnemyCast ? '#fb7185' : ev.color,
        coreColor: ev.coreColor,
        pierce: ev.pierce,
        hitIds: new Set([-1001]),
        kind: ev.projKind,
        isCrit: ev.isCrit,
        angle: ev.angle,
      });
    } else if (ev.kind === 'ring') {
      this.spawnRing(ev.x, ev.y, 14, ev.maxRadius, 0.36, isEnemyCast ? '#fb7185' : ev.color, ev.lineWidth, true);
    } else if (ev.kind === 'lightning') {
      this.lightning.push({ points: ev.points, life: 0.2, maxLife: 0.2, color: ev.color });
    }
  }

  applyMpHpSync(
    matchTime: number,
    players: Array<{
      id: string;
      hp: number;
      maxHp: number;
      alive: boolean;
      downed?: boolean;
      bleedout?: number;
      eliminated?: boolean;
      score: number;
      kills: number;
    }>
  ) {
    if (this.mpMode === 'solo') return;
    const myId = this.netClient?.playerId;
    const me = players.find((p) => p.id === myId);
    if (me) {
      if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
        this.player.hp = me.hp;
        this.player.maxHp = me.maxHp;
        this.score = me.score;
        this.kills = me.kills;
      }
      if (typeof me.downed === 'boolean') this.mpDown = me.downed;
      if (typeof me.bleedout === 'number') this.downedBleedout = me.bleedout;
      if (me.eliminated && !this.mpEliminated) {
        this.mpEliminated = true;
        this.mpDown = false;
        this.player.hp = 0;
        this.player.animState = 'death';
        this.showToast('Eliminated!', 'Spectating match until round ends', '#f43f5e');
      }
    }
    for (const pl of players) {
      if (pl.id === myId) continue;
      const rp = this.remotePlayers.get(pl.id);
      if (rp) {
        rp.hp = pl.hp;
        rp.maxHp = pl.maxHp;
        rp.alive = pl.alive;
        if (typeof pl.downed === 'boolean') rp.downed = pl.downed;
        if (typeof pl.bleedout === 'number') rp.bleedout = pl.bleedout;
        if (typeof pl.eliminated === 'boolean') rp.eliminated = pl.eliminated;
      }
    }
    this.timeSeconds = matchTime;
    this.pushHud();
  }

  applyPvpDamageTaken(damage: number, knockX: number, knockY: number, isCrit: boolean) {
    if ((this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') || this.state !== 'PLAYING') return;
    const p = this.player;
    p.hurtTimer = 0.24;
    p.vx += knockX;
    p.vy += knockY;
    this.shakeMag = Math.max(this.shakeMag, 8);
    sound.playHurt();
    let visualRemain = damage;
    if (this.tempShieldHp > 0) {
      const abs = Math.min(this.tempShieldHp, visualRemain);
      this.tempShieldHp -= abs;
      visualRemain -= abs;
      if (this.tempShieldHp <= 0) this.tempShieldTimer = 0;
    }
    if (this.energyShield > 0 && visualRemain > 0) {
      const abs = Math.min(this.energyShield, visualRemain);
      this.energyShield -= abs;
      visualRemain -= abs;
    }
    this.spawnBurst(p.x, p.y, isCrit ? 12 : 7, '#f43f5e', 140);
    this.texts.push({
      x: p.x,
      y: p.y - 24,
      vy: -52,
      text: isCrit ? `-${damage}!` : `-${damage}`,
      color: isCrit ? '#fde047' : '#f43f5e',
      life: 0.6,
      maxLife: 0.6,
      scale: isCrit ? 1.2 : 1.05,
    });
  }

  applyCoopPlayerDown(playerId: string, bleedout: number) {
    if (this.mpMode !== 'coop' && this.mpMode !== 'team_2v2') return;
    const myId = this.netClient?.playerId;
    if (playerId === myId) {
      this.mpDown = true;
      this.downedBleedout = bleedout;
      this.player.hp = 0;
      this.player.animState = 'death';
      this.pushHud();
      return;
    }
    const rp = this.remotePlayers.get(playerId);
    if (rp) {
      rp.downed = true;
      rp.bleedout = bleedout;
      rp.hp = 0;
      const isAlly =
        this.mpMode === 'coop' || (rp.team ?? (rp.slot >= 2 ? 'red' : 'blue')) === this.mpTeam;
      if (isAlly) {
        this.showToast(`${rp.name} Downed!`, `Move close & hold Revive for 2s (${bleedout.toFixed(0)}s left)!`, '#f59e0b');
      }
      this.pushHud();
    }
  }

  applyCoopEliminated(playerId: string) {
    if (this.mpMode !== 'coop' && this.mpMode !== 'team_2v2') return;
    const myId = this.netClient?.playerId;
    if (playerId === myId) {
      this.mpDown = false;
      this.downedBleedout = 0;
      this.mpEliminated = true;
      this.player.hp = 0;
      this.player.animState = 'death';
      this.showToast('Eliminated!', 'Failed to revive in time', '#f43f5e');
      this.pushHud();
      return;
    }
    const rp = this.remotePlayers.get(playerId);
    if (rp) {
      rp.downed = false;
      rp.bleedout = 0;
      rp.alive = false;
      rp.eliminated = true;
      rp.hp = 0;
      this.pushHud();
    }
  }

  applyCoopWorld(world: CoopWorldSync) {
    if (this.mpMode !== 'coop' || this.mpSlot === 0) return;
    if (world.themeFloor !== this.themeFloor) {
      this.floor = world.floor;
      this.themeFloor = world.themeFloor;
      this.mapLayout = getFloorTheme(this.themeFloor).defaultLayout;
      this.cachedThemeKey = '';
      this.setupFloorProps();
    }
    this.floor = world.floor;
    this.altarPhase = world.altarPhase;
    if (world.altarPhase === 'portal' && this.portalOpeningTimer < 0) {
      this.portalOpeningTimer = 0;
      this.portalOpenComplete = false;
      sound.playGateOpen();
    }
    this.floorKills = Math.round(world.floorProgress * this.floorKillsTarget);
    this.kills = world.kills;
    this.score = world.score;

    const syncedEnemies: EnemyEntity[] = [];
    for (const se of world.enemies) {
      syncedEnemies.push({
        id: se.id,
        kind: se.kind,
        x: se.x,
        y: se.y,
        vx: 0,
        vy: 0,
        radius: se.kind === 'warden' || se.kind === 'dreadlord' || se.kind === 'star_eater' ? 28 : se.kind === 'golem' || se.kind === 'beetle_tank' || se.kind === 'hull_breaker' ? 19 : se.kind === 'treant' || se.kind === 'plasma_core' || se.kind === 'solar_turret' ? 17 : 13,
        facing: se.facing,
        hp: se.hp,
        maxHp: se.maxHp,
        damage: 14,
        speed: 60,
        xpValue: 12,
        goldChance: 0.25,
        scoreValue: 20,
        animTime: this.worldTime,
        hurtTimer: se.hurtTimer,
        knockX: 0,
        knockY: 0,
        attackTimer: 1,
        telegraphTimer: se.telegraphType !== 'none' ? 0.35 : 0,
        telegraphType: se.telegraphType,
        chargeDirX: 0,
        chargeDirY: 0,
        chargeActiveTimer: 0,
        slowTimer: 0,
        burnTimer: 0,
        burnTick: 0,
        poisonTimer: 0,
        poisonTick: 0,
        shockTimer: 0,
        wetTimer: 0,
        shatterCooldown: 0,
        bossPhase: 0,
        bossEnraged: false,
        arcaneAngle: 0,
        fleeTimer: 0,
        spawnAlpha: 1,
      });
    }
    this.enemies = syncedEnemies;
  }

  applyCoopEnemyHit(enemyId: number, damage: number, knockAngle: number, knockForce: number, isCrit: boolean) {
    if (this.mpMode !== 'coop' || this.mpSlot !== 0) return;
    const e = this.enemies.find((en) => en.id === enemyId);
    if (!e || e.hp <= 0) return;
    this.damageEnemy(e, damage, knockAngle, knockForce, isCrit);
  }

  applyCoopRevived(hp: number) {
    if (this.mpMode !== 'coop' && this.mpMode !== 'team_2v2') return;
    this.mpDown = false;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.player.hp = Math.max(10, hp);
    this.player.invulnTimer = 2.0;
    this.player.animState = 'idle';
    sound.playPickup('potion');
    this.spawnRing(this.player.x, this.player.y, 12, 84, 0.45, '#4ade80', 4, true);
    this.showToast('Revived!', 'Your teammate brought you back into battle!', '#4ade80');
    this.pushHud();
  }

  applyRoundOver(payload: {
    roundNumber: number;
    winnerTeam: 'blue' | 'red' | null;
    winnerName: string;
    reason: string;
    blueWins: number;
    redWins: number;
    roundsToWin: number;
    nextRoundIn: number;
  }) {
    if (this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') return;
    this.mpRoundBreak = true;
    this.mpRoundNumber = payload.roundNumber;
    this.mpBlueWins = payload.blueWins;
    this.mpRedWins = payload.redWins;
    this.mpRoundsToWin = payload.roundsToWin;
    const isMyWin = payload.winnerTeam === this.mpTeam;
    const isDraw = payload.winnerTeam === null;
    this.mpRoundBanner = {
      round: payload.roundNumber,
      winnerName: payload.winnerName,
      blueWins: payload.blueWins,
      redWins: payload.redWins,
      roundsToWin: payload.roundsToWin,
      countdown: payload.nextRoundIn,
      isMyWin,
      isDraw,
    };
    if (isMyWin) sound.playAscend();
    else sound.playHurt();
    this.pushHud();
  }

  applyRoundStart(payload: {
    roundNumber: number;
    blueWins: number;
    redWins: number;
    roundsToWin: number;
    players: RoomPlayerInfo[];
  }) {
    if (this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') return;
    this.mpRoundBreak = false;
    this.mpRoundBanner = null;
    this.mpRoundNumber = payload.roundNumber;
    this.mpBlueWins = payload.blueWins;
    this.mpRedWins = payload.redWins;
    this.mpRoundsToWin = payload.roundsToWin;
    this.mpDown = false;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.reviveProgress = 0;
    this.reviveTargetId = null;
    this.reviveTargetName = null;
    this.firedToasts.delete('sudden_death');
    this.duelRingRadius = 680;
    this.duelStormTimer = 0;
    this.duelRuneTimer = 18;
    this.timeSeconds = 0;
    this.projectiles = [];
    this.slashes = [];
    this.tempShieldHp = 0;
    this.tempShieldTimer = 0;

    const myId = this.netClient?.playerId;
    const spawnFor = (slot: number, team?: 'blue' | 'red') => {
      if (this.mpMode === 'team_2v2') {
        const isBlue = team ? team === 'blue' : slot < 2;
        const yOff = slot % 2 === 0 ? -75 : 95;
        return {
          x: isBlue ? 250 : ARENA_W - 250,
          y: ARENA_H / 2 + 20 + yOff,
          facing: (isBlue ? 1 : -1) as 1 | -1,
        };
      }
      return {
        x: slot === 0 ? 280 : ARENA_W - 280,
        y: ARENA_H / 2 + 20,
        facing: (slot === 0 ? 1 : -1) as 1 | -1,
      };
    };

    const me = payload.players.find((p) => p.id === myId);
    const sp = spawnFor(me?.slot ?? this.mpSlot, me?.team ?? this.mpTeam);
    this.player.x = sp.x;
    this.player.y = sp.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = sp.facing;
    this.player.maxHp = me?.maxHp ?? this.player.maxHp;
    this.player.hp = me?.hp ?? this.player.maxHp;
    this.player.animState = 'idle';
    this.player.dashTimer = 0;
    this.player.skillTimer = 0;
    this.player.skill2Timer = 0;
    this.player.skill3Timer = 0;
    this.player.skill4Timer = 0;
    this.player.shieldTimer = 0;
    this.player.invulnTimer = 0.9;
    this.cameraX = sp.x;
    this.cameraY = sp.y;

    for (const pl of payload.players) {
      if (pl.id === myId) continue;
      const rp = this.remotePlayers.get(pl.id);
      if (rp) {
        const rsp = spawnFor(pl.slot, pl.team);
        rp.x = rsp.x;
        rp.y = rsp.y;
        rp.hp = pl.hp;
        rp.maxHp = pl.maxHp;
        rp.alive = true;
        rp.downed = false;
        rp.bleedout = 0;
        rp.eliminated = false;
        rp.shieldHp = 0;
      }
    }

    // Re-open center power rune for the new round
    this.props = this.props.filter((pr) => pr.kind !== 'shrine_frenzy' && pr.kind !== 'shrine_magnet');
    this.props.push({
      x: ARENA_W / 2,
      y: ARENA_H / 2 + 20,
      kind: 'shrine_frenzy',
      radius: 17,
      hp: 1,
      maxHp: 1,
      hurtTimer: 0,
      opened: false,
      seed: 77 + payload.roundNumber,
    });
    sound.playLevelUp();
    this.showToast(`Round ${payload.roundNumber}`, `First to ${payload.roundsToWin}`, '#fbbf24');
    this.pushHud();
  }

  handleMpMatchOver(payload: {
    winnerId: string | null;
    winnerName: string;
    reason: string;
    matchTime: number;
    blueWins?: number;
    redWins?: number;
    roundsToWin?: number;
    players: RoomPlayerInfo[];
  }) {
    if (this.mpMode === 'solo') return;
    this.mpRoundBreak = false;
    this.mpRoundBanner = null;
    const myId = this.netClient?.playerId;
    const me = payload.players.find((p) => p.id === myId);
    const myTeam = me?.team ?? this.mpTeam;
    const winnerTeam = payload.winnerId
      ? payload.players.find((p) => p.id === payload.winnerId)?.team
      : null;
    const won =
      this.mpMode === 'team_2v2'
        ? Boolean(winnerTeam && winnerTeam === myTeam)
        : payload.winnerId === myId || (this.mpMode === 'coop' && payload.winnerId !== null);
    const oppPlayers =
      this.mpMode === 'team_2v2'
        ? payload.players.filter((p) => (p.team ?? (p.slot >= 2 ? 'red' : 'blue')) !== myTeam)
        : payload.players.filter((p) => p.id !== myId);
    const opp = oppPlayers[0];
    const oppName =
      this.mpMode === 'team_2v2'
        ? oppPlayers.map((p) => p.name).join(' & ') || 'Enemy Team'
        : opp?.name ?? 'Opponent';
    const oppKills =
      this.mpMode === 'team_2v2'
        ? oppPlayers.reduce((s, p) => s + (p.kills ?? 0), 0)
        : opp?.kills ?? 0;

    const roundsTarget = payload.roundsToWin ?? this.mpRoundsToWin;
    const bWins = payload.blueWins ?? this.mpBlueWins;
    const rWins = payload.redWins ?? this.mpRedWins;
    const myWins = myTeam === 'blue' ? bWins : rWins;
    const oppWins = myTeam === 'blue' ? rWins : bWins;

    const goldEarned = won ? 45 + roundsTarget * 20 : 20 + roundsTarget * 8;

    this.meta.gold += goldEarned + this.runGold;
    this.meta.totalRuns += 1;
    this.meta.totalKills += this.kills;
    this.recordBountyProgress({
      runs: 1,
      kills: this.kills,
      duelWins: (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') && won ? 1 : 0,
    });
    this.addClassMasteryXp((won ? 45 : 22) + this.kills * 3);

    let eloDelta: number | undefined;
    let newElo: number | undefined;
    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
      if (payload.winnerId === null) {
        eloDelta = 0;
      } else if (won) {
        this.meta.duelWins += 1;
        this.meta.duelStreak += 1;
        if (this.meta.duelStreak > this.meta.bestDuelStreak) {
          this.meta.bestDuelStreak = this.meta.duelStreak;
        }
        eloDelta = 26 + Math.min(14, (this.meta.duelStreak - 1) * 4);
        this.meta.duelElo = Math.min(5000, this.meta.duelElo + eloDelta);
        if (!this.lastDropRelic && Math.random() < 0.45) {
          this.grantRelicDrop(undefined, 'Arena Victory Relic!');
        }
      } else {
        this.meta.duelLosses += 1;
        this.meta.duelStreak = 0;
        eloDelta = -16;
        this.meta.duelElo = Math.max(800, this.meta.duelElo + eloDelta);
      }
      newElo = this.meta.duelElo;
    }

    this.syncMilestoneSkins();
    saveMeta(this.meta);

    this.mpMatchResult = {
      mode: this.mpMode,
      won,
      winnerName: payload.winnerName,
      myName: me?.name ?? 'You',
      myKills: me?.kills ?? this.kills,
      oppName,
      oppKills,
      roundsToWin: roundsTarget,
      myWins,
      oppWins,
      score: me?.score ?? this.score,
      goldEarned: goldEarned + this.runGold,
      timeSeconds: payload.matchTime,
      reason: payload.reason,
      eloDelta,
      newElo,
    };

    if (won) sound.playAscend();
    else sound.playGameOver();

    this.state = 'MP_MATCH_OVER';
    this.pushHud();
  }

  togglePause() {
    if (this.mpMode !== 'solo') {
      return;
    }
    if (this.state === 'PLAYING') {
      sound.playClick();
      this.state = 'PAUSED';
      this.pushHud();
    } else if (this.state === 'PAUSED') {
      sound.playClick();
      this.state = 'PLAYING';
      this.pushHud();
    }
  }

  startNextStage() {
    const cur = getStageDef(this.meta.selectedStage);
    const maxInRealm = cur.realm === 3 ? 54 : cur.realm === 2 ? 36 : 18;
    const next = Math.min(maxInRealm, this.meta.selectedStage + 1);
    this.meta.selectedStage = next;
    this.meta.selectedMode = 'campaign';
    saveMeta(this.meta);
    this.startGame();
  }

  setJetpackHeld(held: boolean) {
    sound.unlock();
    this.input.jetpackHeld = held;
  }

  triggerDash() {
    sound.unlock();
    if (getFloorTheme(this.themeFloor).realm === 3) {
      // Short ignition tap for accessibility; holding Shift / button gives continuous thrust
      this.input.jetpackHeld = true;
      setTimeout(() => {
        this.input.jetpackHeld = false;
      }, 220);
    } else {
      this.input.dashQueued = true;
    }
  }

  triggerSkill() {
    sound.unlock();
    this.input.skillQueued = true;
  }

  triggerSkill2() {
    sound.unlock();
    this.input.skill2Queued = true;
  }

  triggerSkill3() {
    sound.unlock();
    this.input.skill3Queued = true;
  }

  triggerSkill4() {
    sound.unlock();
    this.input.skill4Queued = true;
  }

  triggerShield() {
    sound.unlock();
    this.input.shieldQueued = true;
  }

  setAttackHeld(held: boolean) {
    if (held) sound.unlock();
    this.input.attackHeld = held;
    if (held) this.input.attackQueued = true;
  }

  setReviveHeld(held: boolean) {
    this.input.reviveHeld = held;
  }

  upgradeSkill(slot: SkillSlotId) {
    if (this.state !== 'PLAYING' || this.skillPoints <= 0) return;
    const cur = this.skillRanks[slot];
    if (cur >= 5) return;
    sound.unlock();
    this.skillPoints -= 1;
    const next = cur + 1;
    this.skillRanks[slot] = next;
    const p = this.player;

    const clsDef = HERO_CLASSES[this.meta.selectedClass];
    const isSpace = getFloorTheme(this.themeFloor).realm === 3;
    let label = isSpace ? 'Jetpack' : clsDef.dashSkillName;
    let color = isSpace ? '#fb923c' : '#60a5fa';
    if (slot === 'dash') {
      p.dashCooldown = Math.max(0.55, p.dashCooldown * 0.86);
      p.moveSpeed *= 1.05;
      p.dashTimer = 0;
      this.jetpackMaxFuel += 18;
      this.jetpackFuel = this.jetpackMaxFuel;
      this.jetpackOverheated = false;
      label = isSpace ? 'Jetpack' : clsDef.dashSkillName;
      color = isSpace ? '#fb923c' : '#60a5fa';
    } else if (slot === 'skill1') {
      p.skillCooldown = Math.max(2.2, p.skillCooldown * 0.89);
      p.skillTimer = 0;
      label = clsDef.skillName;
      color = '#fbbf24';
    } else if (slot === 'skill2') {
      p.skill2Cooldown = Math.max(3.2, p.skill2Cooldown * 0.89);
      p.skill2Timer = 0;
      label = clsDef.skill2Name;
      color = '#38bdf8';
    } else if (slot === 'skill3') {
      p.skill3Cooldown = Math.max(4.0, p.skill3Cooldown * 0.9);
      p.skill3Timer = 0;
      label = clsDef.skill3Name;
      color = '#34d399';
    } else if (slot === 'skill4') {
      p.skill4Cooldown = Math.max(3.6, p.skill4Cooldown * 0.89);
      p.skill4Timer = 0;
      label = clsDef.skill4Name;
      color = '#67e8f9';
    } else if (slot === 'shield') {
      p.shieldCooldown = Math.max(5.5, p.shieldCooldown * 0.9);
      p.shieldTimer = 0;
      label = 'Shield';
      color = '#38bdf8';
    }

    sound.playLevelUp();
    this.spawnRing(p.x, p.y, 12, 76, 0.34, color, 4, true);
    this.spawnBurst(p.x, p.y, 12, color, 150);
    this.texts.push({
      x: p.x,
      y: p.y - 34,
      vy: -48,
      text: `${label.toUpperCase()} LV ${next}!`,
      color: '#fde047',
      life: 0.95,
      maxLife: 0.95,
      scale: 1.15,
    });
    if (this.skillPoints <= 0) {
      this.upgradeTrayOpen = false;
    }
    this.pushHud();
  }

  setUpgradeTrayOpen(open: boolean) {
    this.upgradeTrayOpen = open && this.state === 'PLAYING' && this.skillPoints > 0;
  }

  autoUpgradeSkill() {
    if (this.state !== 'PLAYING' || this.skillPoints <= 0) return;
    const priority: SkillSlotId[] = ['skill1', 'dash', 'shield', 'skill2', 'skill3', 'skill4'];
    let best: SkillSlotId | null = null;
    let bestRank = Infinity;
    for (const slot of priority) {
      const r = this.skillRanks[slot];
      if (r < 5 && r < bestRank) {
        bestRank = r;
        best = slot;
      }
    }
    if (best) this.upgradeSkill(best);
  }

  private grantSkillPoint(sourceLabel: string) {
    const hasOpenSlot = (Object.values(this.skillRanks) as number[]).some((r) => r < 5);
    if (hasOpenSlot) {
      this.skillPoints += 1;
      this.showToast(sourceLabel, 'Tap Upgrade or press 1–6 / U (Auto)', '#fde047');
    } else {
      const p = this.player;
      p.maxHp += 20;
      p.damage *= 1.06;
      this.healPlayer(35);
      this.showToast('Max Skill Mastery!', '+20 Max HP, +6% DMG & Heal', '#fde047');
    }
  }

  selectMysteryChoice(index: number) {
    if (this.state !== 'MYSTERY_BOX') return;
    const choice = this.mysteryChoices[index];
    if (!choice) return;
    sound.unlock();
    sound.playChest();
    const p = this.player;
    this.mysteryChoices = [];
    this.state = 'PLAYING';

    switch (choice.id) {
      case 'relic_tome': {
        const rolled = this.rollUpgradeChoices();
        this.grantSkillPoint('Mythic Relic Tome!');
        if (rolled.length > 0) {
          this.applyUpgrade(rolled[0].def.id);
          this.showToast('Relic + Skill Point!', `${rolled[0].def.name} Lv ${rolled[0].nextLevel} & +1 Skill Boost`, choice.accent);
        } else {
          p.damage *= 1.15;
          this.showToast('Relic Empowered!', '+15% Damage & +1 Skill Boost', choice.accent);
        }
        break;
      }
      case 'bloodfury':
        this.frenzyTimer = 15;
        p.damage *= 1.14;
        p.skillTimer = 0;
        p.skill2Timer = 0;
        p.skill3Timer = 0;
        p.skill4Timer = 0;
        this.showToast('Battle Overdrive!', '+14% DMG, Frenzy 15s & cooldowns reset', choice.accent);
        break;
      case 'sanctum_heal':
        p.maxHp += 20;
        this.healPlayer(p.maxHp);
        p.invulnTimer = Math.max(p.invulnTimer, 3.0);
        this.showToast('Sanctum Blessing!', 'Full Heal, +20 Max HP & 3s Shield', choice.accent);
        break;
      case 'treasure_hoard':
        this.runGold += 45;
        for (const pk of this.pickups) pk.magnetized = true;
        this.gainXp(Math.round(p.xpToNext * 0.55));
        this.showToast('Treasure Hoard!', '+45 Gold & all loot pulled to you', choice.accent);
        break;
      case 'arcane_surge':
        p.skillCooldown = Math.max(2.4, p.skillCooldown * 0.88);
        p.skill2Cooldown = Math.max(3.2, p.skill2Cooldown * 0.88);
        p.skill3Cooldown = Math.max(4.0, p.skill3Cooldown * 0.88);
        p.skill4Cooldown = Math.max(3.8, p.skill4Cooldown * 0.88);
        p.skillTimer = 0;
        p.skill2Timer = 0;
        p.skill3Timer = 0;
        p.skill4Timer = 0;
        this.spawnRing(p.x, p.y, 18, 195, 0.45, '#38bdf8', 5, true);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= 195 + e.radius) {
            this.damageEnemy(e, p.damage * 2.2, Math.atan2(e.y - p.y, e.x - p.x), 260, true);
          }
        }
        this.showToast('Arcane Overcharge!', '-12% Skill CDs & Shockwave Blast', choice.accent);
        break;
      case 'guardian_runes':
        p.armor += 2;
        p.critChance = Math.min(0.8, p.critChance + 0.08);
        p.moveSpeed *= 1.08;
        this.showToast('Vanguard Rune!', '+2 Armor, +8% Crit & +8% Speed', choice.accent);
        break;
    }

    this.spawnRing(p.x, p.y, 14, 88, 0.4, choice.accent, 4, true);
    this.pushHud();
  }

  triggerAttack() {
    sound.unlock();
    if (this.state !== 'PLAYING' || this.mpDown || this.mpEliminated) return;
    this.input.attackQueued = true;
  }

  setBrakeHeld(held: boolean) {
    this.input.brake = held;
  }

  setKey(key: string, pressed: boolean) {
    const k = key.toLowerCase();
    if (k === 'w' || k === 'arrowup') this.input.up = pressed;
    if (k === 's' || k === 'arrowdown') this.input.down = pressed;
    if (k === 'a' || k === 'arrowleft') this.input.left = pressed;
    if (k === 'd' || k === 'arrowright') this.input.right = pressed;
    if (k === 'j') {
      this.input.attackHeld = pressed;
      if (pressed) this.input.attackQueued = true;
    }
    if (k === 'r') {
      this.input.reviveHeld = pressed;
    }
    if (k === ' ') {
      this.input.brake = pressed;
      // In Realms I & II, Space dashes immediately; in Space Realm (III), Space is Retro-Brake & hold Shift is Jetpack
      if (pressed && getFloorTheme(this.themeFloor).realm !== 3) {
        this.input.dashQueued = true;
      }
    }
    if (k === 'shift') {
      if (getFloorTheme(this.themeFloor).realm === 3) {
        this.input.jetpackHeld = pressed;
      } else if (pressed) {
        this.input.dashQueued = true;
      }
    }
    if (pressed && k === 'e') {
      this.input.skillQueued = true;
    }
    if (pressed && k === 'q') {
      this.input.skill2Queued = true;
    }
    if (pressed && k === 'f') {
      this.input.skill3Queued = true;
    }
    if (pressed && k === 'c') {
      this.input.skill4Queued = true;
    }
    if (pressed && k === 'v') {
      this.input.shieldQueued = true;
    }
    if (pressed && this.state === 'PLAYING' && this.skillPoints > 0) {
      if (k === '1') this.upgradeSkill('dash');
      else if (k === '2') this.upgradeSkill('skill1');
      else if (k === '3') this.upgradeSkill('skill2');
      else if (k === '4') this.upgradeSkill('skill3');
      else if (k === '5') this.upgradeSkill('skill4');
      else if (k === '6') this.upgradeSkill('shield');
      else if (k === 'u') this.autoUpgradeSkill();
    }
  }

  setJoystick(x: number, y: number) {
    this.input.joyX = Math.max(-1, Math.min(1, x));
    this.input.joyY = Math.max(-1, Math.min(1, y));
  }

  setMouseClient(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    this.input.mouseWorldX = this.cameraX + (sx - this.viewW / 2) / this.cameraZoom;
    this.input.mouseWorldY = this.cameraY + (sy - this.viewH / 2) / this.cameraZoom;
    this.input.mouseActive = true;
  }

  handleResize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(260, rect.height || window.innerHeight);
    // Responsive camera zoom: keeps landscape phones and narrow viewports showing plenty of the battlefield
    const zoomW = this.viewW / 960;
    const zoomH = this.viewH / 560;
    this.cameraZoom = Math.max(0.68, Math.min(1.06, Math.min(zoomW, zoomH)));
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  start() {
    this.pushHud();
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
  }

  private initAmbientEmbers() {
    this.ambientEmbers = [];
    for (let i = 0; i < 42; i++) {
      this.ambientEmbers.push({
        x: Math.random() * ARENA_W,
        y: Math.random() * ARENA_H,
        vx: -8 + Math.random() * 16,
        vy: -14 - Math.random() * 20,
        s: Math.random() > 0.7 ? 3 : 2,
        a: 0.35 + Math.random() * 0.5,
      });
    }
    this.spaceStars = [];
    const starPalette = ['#f8fafc', '#e0f2fe', '#a5f3fc', '#e9d5ff', '#fef08a'];
    for (let i = 0; i < 160; i++) {
      const layer = i < 90 ? 0.14 : i < 135 ? 0.32 : 0.62;
      this.spaceStars.push({
        x: Math.random() * 1800,
        y: Math.random() * 1200,
        size: layer > 0.5 ? 3 : layer > 0.25 ? 2 : 1.5,
        parallax: layer,
        alpha: 0.35 + Math.random() * 0.65,
        color: starPalette[Math.floor(Math.random() * starPalette.length)],
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  private resetWorld(heroId: HeroClassId, isPreview: boolean) {
    const cls = HERO_CLASSES[heroId];
    const ranks = this.meta.campRanks;
    const mut = isPreview ? this.meta.mutators : this.getActiveMutators();
    const relics = computeEquippedRelicBonuses(this.meta);
    const masteryLv = getMasteryInfo(this.meta.classMasteryXp[heroId] ?? 0).level;
    const masteryHpMult = 1 + (masteryLv - 1) * 0.015;
    const masteryDmgMult = 1 + (masteryLv - 1) * 0.02;
    const prestigeMult = 1 + this.meta.prestigeLevel * 0.1;
    const cdMult = 1 - Math.min(0.35, relics.cooldownPct / 100);

    const glassHpMult = !isPreview && mut.glassCannon ? 0.65 : 1;
    const glassDmgMult = !isPreview && mut.glassCannon ? 1.45 : 1;
    const turboSpdMult = !isPreview && mut.turboArena ? 1.22 : 1;

    const baseHp = Math.round((cls.maxHp + ranks.vitality * 16 + relics.maxHp) * masteryHpMult * prestigeMult * glassHpMult);

    this.player = {
      x: ARENA_W / 2,
      y: ARENA_H / 2 + 40,
      vx: 0,
      vy: 0,
      radius: 13,
      facing: 1,
      aimAngle: 0,
      hp: baseHp,
      maxHp: baseHp,
      xp: 0,
      xpToNext: 55,
      level: 1,
      moveSpeed: cls.moveSpeed * (1 + ranks.haste * 0.06 + relics.speedPct / 100) * turboSpdMult,
      damage: cls.damage * (1 + ranks.might * 0.09 + relics.damagePct / 100) * masteryDmgMult * prestigeMult * glassDmgMult,
      attackCooldown: cls.attackCooldown,
      attackTimer: 0.15,
      attackRange: cls.attackRange,
      critChance: Math.min(0.75, cls.critChance + relics.critPct / 100),
      armor: cls.armor + ranks.ward + Math.round(relics.armor),
      magnetRadius: 96,
      lifeLeech: 0,
      regenPerSec: ranks.mending * 0.6 + relics.regen,
      dashCooldown: Math.max(0.8, (1.85 - ranks.haste * 0.1) * cdMult),
      dashTimer: 0,
      dashActiveTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      skillCooldown: Math.max(2.0, cls.skillCooldown * cdMult),
      skillTimer: 0,
      skill2Cooldown: Math.max(3.0, 8.5 * cdMult),
      skill2Timer: 0,
      skill3Cooldown: Math.max(4.0, 11.0 * cdMult),
      skill3Timer: 0,
      skill4Cooldown: Math.max(3.4, 9.5 * cdMult),
      skill4Timer: 0,
      shieldCooldown: Math.max(5.5, 11.5 * cdMult),
      shieldTimer: 0,
      invulnTimer: 0,
      hurtTimer: 0,
      attackAnimTimer: 0,
      animState: 'idle',
      animTime: 0,
      deathTimer: 0,
      afterimages: [],
      stepTimer: 0,
    };

    if (this.meta.selectedMode === 'campaign' && !isPreview) {
      const stage = getStageDef(this.meta.selectedStage);
      this.floor = stage.id;
      this.themeFloor = stage.themeFloor;
      this.mapLayout = stage.mapLayout;
      this.floorKillsTarget = stage.killGoal;
    } else if (this.meta.selectedMode === 'daily' && !isPreview) {
      const daily = getDailyChallengeDef();
      this.floor = 1;
      this.themeFloor = daily.mapTheme;
      this.mapLayout = getFloorTheme(this.themeFloor).defaultLayout;
      this.floorKillsTarget = 16;
    } else {
      this.floor = 1;
      const previewStage = isPreview && this.meta.selectedMode === 'campaign' ? getStageDef(this.meta.selectedStage) : null;
      this.themeFloor = previewStage ? previewStage.themeFloor : this.meta.selectedMap > 0 ? this.meta.selectedMap : 1;
      this.mapLayout = previewStage ? previewStage.mapLayout : getFloorTheme(this.themeFloor).defaultLayout;
      this.floorKillsTarget = 16;
    }
    this.floorKills = 0;
    this.stageStarsEarned = 0;
    this.stageBonusGold = 0;
    this.nextStageUnlocked = false;
    this.altarPhase = 'charging';
    this.portalOpeningTimer = -1;
    this.portalOpenComplete = false;
    this.ascending = false;
    this.ascendTimer = 0;
    this.floorFadeAlpha = 0;
    this.playerDying = false;
    this.playerDeathSeq = 0;
    this.deathFlashAlpha = 0;
    this.bossDeathTimer = 0;
    this.bossDeathPos = null;
    this.bossDeathPulseTick = 0;

    this.runGold = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.timeSeconds = 0;
    this.spawnTimer = 0.6;
    this.crateTimer = 14;
    this.hitStop = 0;
    this.shakeMag = 0;
    this.leechCounter = 0;
    this.isNewBestScore = false;
    this.isNewBestFloor = false;
    this.bestRunCombo = 0;
    this.frenzyTimer = 0;
    this.slayBoostCount = 0;
    this.slayBoostTarget = 10;
    this.slayBoostStep = 0;
    this.skillPoints = 0;
    this.skillRanks = { dash: 1, skill1: 1, skill2: 1, skill3: 1, skill4: 1, shield: 1 };
    this.upgradeTrayOpen = false;
    this.jetpackMaxFuel = 100;
    this.jetpackFuel = 100;
    this.jetpackActive = false;
    this.jetpackOverheated = false;
    this.jetpackRechargeDelay = 0;
    this.jetpackSoundTimer = 0;
    this.jetpackBurstCd = 0;
    this.input.jetpackHeld = false;
    this.input.attackHeld = false;
    this.input.attackQueued = false;
    this.input.reviveHeld = false;
    this.input.shieldQueued = false;
    this.mysteryChoices = [];
    this.lastDropRelic = null;
    this.duelRingRadius = 680;
    this.duelStormTimer = 0;
    this.duelRuneTimer = 18;
    this.toast = null;
    this.firedToasts.clear();

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.rings = [];
    this.lightning = [];
    this.pickups = [];
    this.particles = [];
    this.texts = [];
    this.enemyDeathFx = [];
    this.floorDecals = [];
    this.volatileBlasts = [];
    this.goblinSpawnedThisFloor = false;
    this.upgradeLevels.clear();
    this.orbitHitCooldown.clear();
    this.lightningTimer = 2.0;
    this.frostTimer = 3.2;
    this.emberTimer = 2.4;

    this.hasGoldTonic = false;
    this.hasXpSurge = false;
    this.hasReviveFeather = false;
    this.energyShield = 0;
    this.maxEnergyShield = 0;
    this.tempShieldHp = 0;
    this.tempShieldTimer = 0;
    this.downedBleedout = 0;
    this.mpEliminated = false;
    this.reviveProgress = 0;
    this.reviveTargetId = null;
    this.reviveTargetName = null;
    this.lastReviveHoldSent = null;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;

    // Consume equipped Run Boosters from Shop on real run start (never in preview or PvP modes)
    if (!isPreview && this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2' && this.meta.activeBoosters?.length) {
      const charges = { ...emptyBoosterCharges(), ...(this.meta.boosterCharges ?? {}) };
      const stillActive: ShopBoosterId[] = [];
      const consumedLabels: string[] = [];
      for (const bId of this.meta.activeBoosters) {
        if ((charges[bId] ?? 0) > 0) {
          charges[bId] -= 1;
          if (bId === 'gold_tonic') {
            this.hasGoldTonic = true;
            consumedLabels.push('+50% Gold');
          } else if (bId === 'xp_surge') {
            this.hasXpSurge = true;
            consumedLabels.push('+50% XP');
          } else if (bId === 'shield_cell') {
            this.energyShield = 65;
            this.maxEnergyShield = 65;
            consumedLabels.push('+65 Shield');
          } else if (bId === 'revive_feather') {
            this.hasReviveFeather = true;
            consumedLabels.push('Revive Core');
          } else if (bId === 'skill_core') {
            this.skillPoints += 1;
            consumedLabels.push('+1 Skill Pt');
          }
          if (charges[bId] > 0) stillActive.push(bId);
        }
      }
      this.meta.boosterCharges = charges;
      this.meta.activeBoosters = stillActive;
      saveMeta(this.meta);
      if (consumedLabels.length > 0) {
        this.showToast('Boosters Active!', consumedLabels.join(' · '), '#67e8f9');
      }
    }

    // Starweaver Space Realm passive: wider Stellar Credit magnet & faster thruster warp recharge
    if (heroId === 'starweaver' && getFloorTheme(this.themeFloor).realm === 3) {
      this.player.magnetRadius = Math.round(this.player.magnetRadius * 1.35);
      this.player.dashCooldown = Math.max(0.62, this.player.dashCooldown * 0.82);
    }

    this.setupFloorProps();
    this.setupBiomeHazards();
    this.cachedThemeKey = '';
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    if (isPreview) {
      const pRealm = getFloorTheme(this.themeFloor).realm;
      if (pRealm === 3) {
        this.spawnEnemy('drone', ARENA_W / 2 - 210, ARENA_H / 2 + 110);
        this.spawnEnemy('rift_stalker', ARENA_W / 2 + 225, ARENA_H / 2 - 55);
        this.spawnEnemy('plasma_core', ARENA_W / 2 - 185, ARENA_H / 2 - 135);
      } else if (pRealm === 2) {
        this.spawnEnemy('scorpion', ARENA_W / 2 - 220, ARENA_H / 2 + 120);
        this.spawnEnemy('jelly', ARENA_W / 2 + 230, ARENA_H / 2 - 60);
        this.spawnEnemy('treant', ARENA_W / 2 - 190, ARENA_H / 2 - 140);
      } else {
        this.spawnEnemy('slime', ARENA_W / 2 - 220, ARENA_H / 2 + 120);
        this.spawnEnemy('skeleton', ARENA_W / 2 + 230, ARENA_H / 2 - 60);
        this.spawnEnemy('wraith', ARENA_W / 2 - 190, ARENA_H / 2 - 140);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        this.spawnWaveEnemy();
      }
    }
  }

  private setupFloorProps() {
    this.props = [];
    const brazierSpots = [
      [this.altarX - 92, this.altarY + 20],
      [this.altarX + 92, this.altarY + 20],
      [ARENA_W / 2 - 260, ARENA_H / 2 - 120],
      [ARENA_W / 2 + 260, ARENA_H / 2 - 120],
      [ARENA_W / 2 - 260, ARENA_H / 2 + 175],
      [ARENA_W / 2 + 260, ARENA_H / 2 + 175],
      [WALL_PAD + 95, WALL_PAD + 95],
      [ARENA_W - WALL_PAD - 95, WALL_PAD + 95],
      [WALL_PAD + 95, ARENA_H - WALL_PAD - 95],
      [ARENA_W - WALL_PAD - 95, ARENA_H - WALL_PAD - 95],
    ];
    for (const [bx, by] of brazierSpots) {
      this.props.push({
        x: bx,
        y: by,
        kind: 'brazier',
        radius: 15,
        hp: 9999,
        maxHp: 9999,
        hurtTimer: 0,
        opened: false,
        seed: Math.random() * 10,
      });
    }

    let pillarSpots: Array<[number, number]> = [];
    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2 + 24;
    if (this.mapLayout === 'courtyard') {
      pillarSpots = [
        [cx - 390, cy - 150],
        [cx + 390, cy - 150],
        [cx - 390, cy + 165],
        [cx + 390, cy + 165],
      ];
    } else if (this.mapLayout === 'crossroads') {
      pillarSpots = [
        [cx - 175, cy - 135],
        [cx + 175, cy - 135],
        [cx - 175, cy + 135],
        [cx + 175, cy + 135],
        [cx - 420, cy],
        [cx + 420, cy],
      ];
    } else if (this.mapLayout === 'twin_halls') {
      pillarSpots = [
        [cx - 210, cy - 175],
        [cx - 210, cy],
        [cx - 210, cy + 175],
        [cx + 210, cy - 175],
        [cx + 210, cy],
        [cx + 210, cy + 175],
      ];
    } else if (this.mapLayout === 'ring_arena') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        pillarSpots.push([cx + Math.cos(a) * 290, cy + Math.sin(a) * 210]);
      }
    } else if (this.mapLayout === 'oasis_isle') {
      pillarSpots = [
        [cx - 245, cy - 165],
        [cx + 245, cy - 165],
        [cx - 245, cy + 165],
        [cx + 245, cy + 165],
      ];
    } else if (this.mapLayout === 'hex_sanctum') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        pillarSpots.push([cx + Math.cos(a) * 265, cy + Math.sin(a) * 195]);
      }
    } else if (this.mapLayout === 'spiral_bridge') {
      pillarSpots = [
        [cx - 335, cy - 110],
        [cx + 335, cy + 110],
        [cx - 115, cy - 150],
        [cx + 115, cy + 150],
      ];
    } else if (this.mapLayout === 'twin_bridges') {
      pillarSpots = [
        [cx - 350, cy - 160],
        [cx - 350, cy + 160],
        [cx + 350, cy - 160],
        [cx + 350, cy + 160],
        [cx, cy - 155],
        [cx, cy + 155],
      ];
    } else {
      // gauntlet
      pillarSpots = [
        [cx - 320, cy - 120],
        [cx, cy - 140],
        [cx + 320, cy - 120],
        [cx - 220, cy + 140],
        [cx + 220, cy + 140],
      ];
    }

    for (const [px, py] of pillarSpots) {
      this.props.push({
        x: px,
        y: py,
        kind: 'pillar',
        radius: 19,
        hp: 9999,
        maxHp: 9999,
        hurtTimer: 0,
        opened: false,
        seed: Math.random() * 10,
      });
    }

    // Tactical cover obstacles to peek & shield behind against ranged volleys
    const inSpaceRealm = getFloorTheme(this.themeFloor).realm === 3;
    const coverSpots: Array<{ x: number; y: number; style: PropEntity['coverStyle'] }> =
      this.mapLayout === 'twin_halls' || this.mapLayout === 'twin_bridges'
        ? [
            { x: cx - 320, y: cy - 60, style: inSpaceRealm ? 'bulkhead' : 'wall_v' },
            { x: cx + 320, y: cy - 60, style: inSpaceRealm ? 'bulkhead' : 'wall_v' },
            { x: cx - 125, y: cy - 115, style: inSpaceRealm ? 'crystal' : 'wall_h' },
            { x: cx + 125, y: cy + 125, style: inSpaceRealm ? 'crystal' : 'wall_h' },
          ]
        : [
            { x: cx - 155, y: cy - 95, style: inSpaceRealm ? 'bulkhead' : 'wall_h' },
            { x: cx + 155, y: cy - 95, style: inSpaceRealm ? 'bulkhead' : 'wall_h' },
            { x: cx - 165, y: cy + 135, style: inSpaceRealm ? 'crystal' : 'boulder' },
            { x: cx + 165, y: cy + 135, style: inSpaceRealm ? 'crystal' : 'boulder' },
            { x: cx - 310, y: cy + 18, style: inSpaceRealm ? 'bulkhead' : 'wall_v' },
            { x: cx + 310, y: cy + 18, style: inSpaceRealm ? 'bulkhead' : 'wall_v' },
          ];
    for (const c of coverSpots) {
      if (Math.hypot(c.x - this.player.x, c.y - this.player.y) < 55) continue;
      if (this.props.some((pr) => Math.hypot(pr.x - c.x, pr.y - c.y) < 52)) continue;
      this.props.push({
        x: c.x,
        y: c.y,
        kind: 'cover',
        coverStyle: c.style,
        radius: 23,
        hp: 9999,
        maxHp: 9999,
        hurtTimer: 0,
        opened: false,
        seed: Math.random() * 10,
      });
    }

    // Breakable crates, treasure chest, Power Shrine, and Mystery Boxes!
    for (let i = 0; i < 4; i++) {
      this.spawnRandomCrate('crate');
    }
    this.spawnRandomCrate('chest');
    this.spawnRandomCrate(Math.random() < 0.55 ? 'shrine_frenzy' : 'shrine_magnet');
    this.spawnRandomCrate('mystery_box');
    if (Math.random() < 0.6) {
      this.spawnRandomCrate('mystery_box');
    }
  }

  private spawnRandomCrate(kind: 'crate' | 'chest' | 'shrine_frenzy' | 'shrine_magnet' | 'mystery_box') {
    for (let tries = 0; tries < 24; tries++) {
      const x = WALL_PAD + 80 + Math.random() * (ARENA_W - WALL_PAD * 2 - 160);
      const y = WALL_PAD + 150 + Math.random() * (ARENA_H - WALL_PAD * 2 - 210);
      if (Math.hypot(x - this.player.x, y - this.player.y) < 115) continue;
      if (Math.hypot(x - this.altarX, y - this.altarY) < 115) continue;
      if (this.props.some((p) => Math.hypot(p.x - x, p.y - y) < 62)) continue;
      this.props.push({
        x,
        y,
        kind,
        radius: kind === 'chest' || kind === 'mystery_box' ? 16 : 14,
        hp: kind === 'chest' || kind === 'mystery_box' ? 9999 : 25,
        maxHp: 25,
        hurtTimer: 0,
        opened: false,
        seed: Math.random() * 10,
      });
      return;
    }
  }

  private update(dt: number) {
    this.worldTime += dt;
    this.updateAmbientEmbers(dt);

    if (this.state === 'TITLE_MENU' || this.state === 'CAMP_SHRINE') {
      // Gently animate hero idle & ambient enemies in the courtyard diorama
      this.player.animTime += dt;
      this.player.animState = 'idle';
      this.cameraX = this.player.x;
      this.cameraY = this.player.y - 18;
      for (const e of this.enemies) {
        e.animTime += dt;
        e.y += Math.sin(this.worldTime * 1.4 + e.id) * 6 * dt;
      }
      this.spawnTorchParticles(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.state === 'PAUSED' || this.state === 'MYSTERY_BOX') {
      return;
    }

    if (this.state === 'STAGE_CLEAR') {
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 18);
      return;
    }

    if (this.state === 'GAME_OVER' || this.state === 'MP_MATCH_OVER') {
      this.player.deathTimer += dt;
      this.deathFlashAlpha = Math.max(0, this.deathFlashAlpha - dt * 1.4);
      this.updateDeathFx(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 18);
      return;
    }

    // Active PLAYING update
    if (this.playerDying) {
      // Dramatic slow-motion hero collapse + soul rise before showing Game Over
      this.playerDeathSeq += dt;
      this.player.deathTimer += dt;
      this.player.animState = 'death';
      this.deathFlashAlpha = Math.max(0, this.deathFlashAlpha - dt * 1.25);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 12);
      if (this.playerDeathSeq > 0.14 && Math.random() < 0.55) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 26,
          y: this.player.y - 4 + (Math.random() - 0.5) * 12,
          z: 4 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 26,
          vy: -24 - Math.random() * 34,
          vz: 24 + Math.random() * 36,
          size: Math.random() > 0.5 ? 4 : 3,
          color: Math.random() > 0.4 ? '#c084fc' : '#f8fafc',
          life: 0.75 + Math.random() * 0.45,
          maxLife: 1.2,
          gravity: -28,
          fade: true,
        });
      }
      this.updateDeathFx(dt * 0.4);
      this.updateEffects(dt * 0.45);
      this.updateParticles(dt * 0.5);
      this.updateFloatingText(dt * 0.45);
      if (this.playerDeathSeq >= 1.35) {
        this.playerDying = false;
        this.finishRun();
      }
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 20);
      return;
    }

    if (this.upgradeTrayOpen && this.mpMode === 'solo' && this.skillPoints > 0) {
      dt *= 0.14;
    }

    this.timeSeconds += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 24);
    this.floorBannerTimer = Math.max(0, this.floorBannerTimer - dt);
    if (this.frenzyTimer > 0) this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer -= dt;
      if (this.coinStreakTimer <= 0) this.coinStreak = 0;
    }

    // Space Realm comet streaks
    if (getFloorTheme(this.themeFloor).realm === 3) {
      if (this.spaceComet) {
        this.spaceComet.life -= dt;
        this.spaceComet.x += this.spaceComet.vx * dt;
        this.spaceComet.y += this.spaceComet.vy * dt;
        if (this.spaceComet.life <= 0) this.spaceComet = null;
      } else {
        this.spaceCometTimer -= dt;
        if (this.spaceCometTimer <= 0) {
          this.spaceCometTimer = 5 + Math.random() * 6;
          this.spaceComet = {
            x: -80,
            y: 40 + Math.random() * (this.viewH * 0.55),
            vx: 520 + Math.random() * 240,
            vy: 140 + Math.random() * 120,
            life: 2.2,
            maxLife: 2.2,
          };
        }
      }
    }

    // Dramatic boss death multi-stage shockwave & gate unlock delay
    if (this.bossDeathTimer > 0) {
      this.bossDeathTimer -= dt;
      this.bossDeathPulseTick -= dt;
      if (this.bossDeathPos && this.bossDeathPulseTick <= 0) {
        this.bossDeathPulseTick = 0.22;
        this.shakeMag = Math.max(this.shakeMag, 10);
        this.spawnRing(
          this.bossDeathPos.x + (Math.random() - 0.5) * 28,
          this.bossDeathPos.y + (Math.random() - 0.5) * 20,
          10,
          90 + Math.random() * 65,
          0.52,
          Math.random() > 0.4 ? '#fde047' : this.bossDeathPos.color,
          4,
          true
        );
        this.spawnBurst(this.bossDeathPos.x, this.bossDeathPos.y, 14, '#fef08a', 200);
      }
      if (this.bossDeathTimer <= 0) {
        this.bossDeathPos = null;
        this.triggerPortalGateOpen();
      }
    }

    // Animate heavy Level Gate / Door swinging open
    if (this.altarPhase === 'portal' && this.portalOpeningTimer >= 0 && !this.portalOpenComplete) {
      this.portalOpeningTimer += dt;
      if (this.portalOpeningTimer < 0.95 && Math.random() < 0.48) {
        this.spawnDustBurst(this.altarX - 28 + (Math.random() - 0.5) * 24, this.altarY + 24, 1, '#d6d3d1');
        this.spawnDustBurst(this.altarX + 28 + (Math.random() - 0.5) * 24, this.altarY + 24, 1, '#d6d3d1');
      }
      if (this.portalOpeningTimer >= 1.35) {
        this.portalOpeningTimer = 1.35;
        this.portalOpenComplete = true;
      }
    }

    // Update enemy death dissolve animations, floor decals, biome hazards & volatile blasts
    this.updateDeathFx(dt);
    this.updateBiomeHazards(dt);
    this.updateVolatileBlasts(dt);

    // Mid-floor Loot Goblin event (~45% progress)
    if (
      this.mpMode === 'solo' &&
      !this.goblinSpawnedThisFloor &&
      this.altarPhase === 'charging' &&
      this.floorKills >= Math.max(4, Math.floor(this.floorKillsTarget * 0.45)) &&
      Math.random() < 0.72
    ) {
      this.goblinSpawnedThisFloor = true;
      const side = Math.random() > 0.5 ? WALL_PAD + 56 : ARENA_W - WALL_PAD - 56;
      const gy = WALL_PAD + 110 + Math.random() * (ARENA_H - WALL_PAD * 2 - 220);
      this.spawnEnemy('loot_goblin', side, gy);
      sound.playGoblinAlert();
      this.showToast('Treasure Goblin!', 'Catch it before it flees for huge gold!', '#fde047');
    }

    // Floor ascent transition fade
    if (this.ascending) {
      this.ascendTimer += dt;
      this.floorFadeAlpha = Math.min(1, this.ascendTimer / 0.52);
      // Pull hero smoothly into open portal vortex
      this.player.x += (this.altarX - this.player.x) * Math.min(1, dt * 8);
      this.player.y += (this.altarY - this.player.y) * Math.min(1, dt * 8);
      if (this.ascendTimer >= 0.56) {
        this.completeAscend();
      }
      this.updateParticles(dt);
      return;
    } else if (this.floorFadeAlpha > 0) {
      this.floorFadeAlpha = Math.max(0, this.floorFadeAlpha - dt * 2.2);
    }

    this.spawnTorchParticles(dt);
    this.updatePlayer(dt);

    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
      if (this.mpRoundBanner) {
        this.mpRoundBanner = {
          ...this.mpRoundBanner,
          countdown: Math.max(0, this.mpRoundBanner.countdown - dt),
        };
      }
      // Sudden Death Storm Ring after 75s per round
      if (!this.mpRoundBreak && this.timeSeconds >= 75) {
        if (!this.firedToasts.has('sudden_death')) {
          this.firedToasts.add('sudden_death');
          this.showToast('SUDDEN DEATH', 'Stay inside the ring!', '#f43f5e');
        }
        const shrinkT = Math.min(1, (this.timeSeconds - 75) / 70);
        this.duelRingRadius = Math.round(620 - shrinkT * 485);
        const cx = ARENA_W / 2;
        const cy = ARENA_H / 2 + 20;
        const distFromCenter = Math.hypot(this.player.x - cx, this.player.y - cy);
        if (distFromCenter > this.duelRingRadius && !this.mpDown && !this.mpEliminated) {
          this.duelStormTimer += dt;
          if (this.duelStormTimer >= 0.9) {
            this.duelStormTimer = 0;
            const stormDmg = Math.min(16, 8 + Math.floor(shrinkT * 8));
            this.netClient?.sendStormDamage(stormDmg);
            sound.playHurt();
            this.texts.push({
              x: this.player.x,
              y: this.player.y - 26,
              vy: -44,
              text: `STORM -${stormDmg}`,
              color: '#f43f5e',
              life: 0.6,
              maxLife: 0.6,
              scale: 1,
            });
          }
        }
      } else {
        this.duelRingRadius = 680;
      }

      // Periodic center Arena Power Rune spawn every 22s
      this.duelRuneTimer -= dt;
      if (this.duelRuneTimer <= 0) {
        this.duelRuneTimer = 22;
        const hasOpenRune = this.props.some(
          (pr) => (pr.kind === 'shrine_frenzy' || pr.kind === 'shrine_magnet') && !pr.opened
        );
        if (!hasOpenRune) {
          this.props.push({
            x: ARENA_W / 2 + (Math.random() - 0.5) * 180,
            y: ARENA_H / 2 + 20 + (Math.random() - 0.5) * 120,
            kind: Math.random() < 0.5 ? 'shrine_magnet' : 'shrine_frenzy',
            radius: 17,
            hp: 1,
            maxHp: 1,
            hurtTimer: 0,
            opened: false,
            seed: Math.random() * 10,
          });
        }
      }

      this.updateProjectiles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      if (this.mpMode === 'team_2v2') {
        this.updateReviveLogic(dt);
      }
    } else if (this.mpMode === 'coop' && this.mpSlot !== 0) {
      // Guest client in Co-op: enemies synced from host, still run passive weapons & combat locally
      this.updatePassiveWeapons(dt);
      this.updateProjectiles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      this.updateReviveLogic(dt);
    } else {
      this.updatePassiveWeapons(dt);
      this.updateWaveDirector(dt);
      this.updateEnemies(dt);
      this.updateProjectiles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      this.checkAltarInteraction();
      if (this.mpMode === 'coop') {
        this.updateReviveLogic(dt);
      }
    }

    // Smoothly extrapolate remote heroes & send multiplayer updates
    if (this.mpMode !== 'solo' && this.netClient) {
      for (const rp of this.remotePlayers.values()) {
        rp.animTime += dt;
        rp.x = Math.max(40, Math.min(ARENA_W - 40, rp.x + rp.vx * dt * 0.4));
        rp.y = Math.max(60, Math.min(ARENA_H - 40, rp.y + rp.vy * dt * 0.4));
      }
      this.mpSyncTimer += dt;
      if (this.mpSyncTimer >= 0.045) {
        this.mpSyncTimer = 0;
        this.netClient.sendPlayerState({
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          vx: Math.round(this.player.vx),
          vy: Math.round(this.player.vy),
          facing: this.player.facing,
          aimAngle: Number(this.player.aimAngle.toFixed(2)),
          animState: this.mpDown || this.mpEliminated ? 'death' : this.player.animState,
          animTime: Number(this.player.animTime.toFixed(2)),
          hp: Math.max(0, Math.round(this.player.hp)),
          kills: this.kills,
          shieldHp: Math.round(this.tempShieldHp + this.energyShield),
          reviveProgress: Number(this.reviveProgress.toFixed(2)),
        });
      }
      if (this.mpMode === 'coop' && this.mpSlot === 0) {
        this.coopWorldTimer += dt;
        if (this.coopWorldTimer >= 0.085) {
          this.coopWorldTimer = 0;
          const boss = this.enemies.find((e) => e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater');
          const bossLabel =
            boss?.kind === 'star_eater'
              ? 'Eclipse Sovereign'
              : boss?.kind === 'dreadlord'
              ? 'Primal Leviathan'
              : 'Citadel Warden';
          this.netClient.sendCoopWorld({
            floor: this.floor,
            themeFloor: this.themeFloor,
            floorProgress: Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget)),
            altarPhase: this.altarPhase,
            bossName: boss ? `${bossLabel} · Floor ${this.floor}` : null,
            bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
            bossMaxHp: boss ? boss.maxHp : 0,
            kills: this.kills,
            score: this.score,
            enemies: this.enemies.slice(0, 42).map((e) => ({
              id: e.id,
              kind: e.kind,
              x: Math.round(e.x),
              y: Math.round(e.y),
              hp: Math.max(0, Math.round(e.hp)),
              maxHp: e.maxHp,
              facing: e.facing,
              hurtTimer: Number(e.hurtTimer.toFixed(2)),
              telegraphType: e.telegraphType,
            })),
          });
        }
      }
    }

    // Smooth camera tracking clamped neatly inside viewport
    const lerp = 1 - Math.exp(-8.5 * dt);
    this.cameraX += (this.player.x - this.cameraX) * lerp;
    this.cameraY += (this.player.y - this.cameraY) * lerp;

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.pushHud();
    }
  }

  private updateAmbientEmbers(dt: number) {
    for (const em of this.ambientEmbers) {
      em.x += (em.vx + Math.sin(this.worldTime * 0.9 + em.a * 10) * 10) * dt;
      em.y += em.vy * dt;
      if (em.y < WALL_PAD) {
        em.y = ARENA_H - WALL_PAD;
        em.x = Math.random() * ARENA_W;
      }
      if (em.x < WALL_PAD) em.x = ARENA_W - WALL_PAD;
      if (em.x > ARENA_W - WALL_PAD) em.x = WALL_PAD;
    }
  }

  private spawnTorchParticles(dt: number) {
    if (Math.random() > dt * 18) return;
    const theme = getFloorTheme(this.themeFloor);
    const braziers = this.props.filter((p) => p.kind === 'brazier');
    if (!braziers.length) return;
    const b = braziers[Math.floor(Math.random() * braziers.length)];
    if (theme.realm === 3) {
      // Orbital beacon plasma sparks drifting in zero-G
      const ang = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 20;
      this.particles.push({
        x: b.x + Math.cos(ang) * 6,
        y: b.y - 6 + Math.sin(ang) * 6,
        z: 4,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 0,
        size: 2.5,
        color: Math.random() > 0.4 ? '#67e8f9' : '#e879f9',
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 0,
        fade: true,
      });
      return;
    }
    this.particles.push({
      x: b.x + (Math.random() - 0.5) * 8,
      y: b.y - 10,
      z: 6,
      vx: (Math.random() - 0.5) * 12,
      vy: -18 - Math.random() * 20,
      vz: 14,
      size: Math.random() > 0.5 ? 3 : 2,
      color: Math.random() > 0.45 ? theme.torchColor : '#fef08a',
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75,
      gravity: -8,
      fade: true,
    });
  }

  private isCurrentRoundBossRound(): boolean {
    if (this.meta.selectedMode === 'campaign') {
      const stage = getStageDef(this.meta.selectedStage);
      return stage.realmStageIndex % 5 === 0 || stage.realmStageIndex === 18;
    }
    return this.floor % 5 === 0;
  }

  private updateReviveLogic(dt: number) {
    if (this.mpMode !== 'coop' && this.mpMode !== 'team_2v2') return;
    const allies = this.getAllyRemotes();
    for (const ally of allies) {
      if (ally.downed && !ally.eliminated && (ally.bleedout ?? 0) > 0) {
        const pausedByMe = this.reviveTargetId === ally.id && this.input.reviveHeld && this.reviveProgress > 0;
        if (!pausedByMe) {
          ally.bleedout = Math.max(0, (ally.bleedout ?? 0) - dt);
        }
      }
    }

    if (this.mpDown || this.mpEliminated) {
      this.reviveProgress = 0;
      this.reviveTargetId = null;
      this.reviveTargetName = null;
      if (this.lastReviveHoldSent) {
        this.netClient?.sendCoopReviveHold(null, false);
        this.lastReviveHoldSent = null;
      }
      if (this.mpDown && this.downedBleedout > 0) {
        const allyRevivingNearMe = allies.some(
          (a) => a.alive && !a.downed && !a.eliminated && (a.reviveProgress ?? 0) > 0 && Math.hypot(a.x - this.player.x, a.y - this.player.y) <= 84
        );
        if (!allyRevivingNearMe) {
          this.downedBleedout = Math.max(0, this.downedBleedout - dt);
        }
      }
      return;
    }

    const downedAllies = allies
      .filter((a) => a.downed && !a.eliminated)
      .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y));

    const nearest = downedAllies[0];
    const dist = nearest ? Math.hypot(nearest.x - this.player.x, nearest.y - this.player.y) : 9999;

    if (!nearest || dist > 84) {
      this.reviveTargetId = null;
      this.reviveTargetName = null;
      this.reviveProgress = 0;
      if (this.lastReviveHoldSent) {
        this.netClient?.sendCoopReviveHold(null, false);
        this.lastReviveHoldSent = null;
      }
      return;
    }

    if (dist <= 76 || (this.reviveTargetId === nearest.id && dist <= 84)) {
      this.reviveTargetId = nearest.id;
      this.reviveTargetName = nearest.name;
      if (this.input.reviveHeld) {
        if (this.lastReviveHoldSent !== nearest.id) {
          this.netClient?.sendCoopReviveHold(nearest.id, true);
          this.lastReviveHoldSent = nearest.id;
        }
        this.reviveProgress = Math.min(1, this.reviveProgress + dt / 2.0);
        if (Math.random() < 0.35) {
          this.spawnBurst(nearest.x, nearest.y, 1, '#4ade80', 55);
        }
        if (this.reviveProgress >= 1) {
          this.netClient?.sendCoopRevive(nearest.id);
          this.netClient?.sendCoopReviveHold(null, false);
          this.lastReviveHoldSent = null;
          this.reviveProgress = 0;
          nearest.downed = false;
          nearest.bleedout = 0;
          nearest.hp = Math.round(nearest.maxHp * 0.55);
          sound.playPickup('potion');
          this.spawnRing(nearest.x, nearest.y, 12, 82, 0.42, '#4ade80', 4, true);
          this.showToast('Teammate Revived!', `${nearest.name} is back in the fight!`, '#4ade80');
        }
      } else {
        this.reviveProgress = 0;
        if (this.lastReviveHoldSent) {
          this.netClient?.sendCoopReviveHold(null, false);
          this.lastReviveHoldSent = null;
        }
      }
    } else {
      this.reviveTargetId = null;
      this.reviveTargetName = null;
      this.reviveProgress = 0;
      if (this.lastReviveHoldSent) {
        this.netClient?.sendCoopReviveHold(null, false);
        this.lastReviveHoldSent = null;
      }
    }
  }

  private castShieldSkill() {
    const p = this.player;
    const rank = Math.max(1, this.skillRanks.shield ?? 1);
    p.shieldTimer = p.shieldCooldown;
    const shieldGain = Math.round(22 + p.maxHp * 0.16 + (rank - 1) * 10);
    this.tempShieldHp = Math.max(this.tempShieldHp, shieldGain);
    this.tempShieldTimer = 4.5;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
      this.netClient?.sendDashInvuln();
    }
    sound.playPickup('potion');
    this.spawnRing(p.x, p.y, 12, 74, 0.36, '#38bdf8', 4, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: 74, color: '#38bdf8', lineWidth: 4 });
    }
    this.spawnBurst(p.x, p.y, 14, '#67e8f9', 150);
    this.texts.push({
      x: p.x,
      y: p.y - 34,
      vy: -42,
      text: `SHIELD +${shieldGain}`,
      color: '#67e8f9',
      life: 0.75,
      maxLife: 0.75,
      scale: 1.05,
    });
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.animTime += dt;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.skillTimer = Math.max(0, p.skillTimer - dt);
    p.skill2Timer = Math.max(0, p.skill2Timer - dt);
    p.skill3Timer = Math.max(0, p.skill3Timer - dt);
    p.skill4Timer = Math.max(0, p.skill4Timer - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (this.tempShieldTimer > 0) {
      this.tempShieldTimer -= dt;
      if (this.tempShieldTimer <= 0) {
        this.tempShieldTimer = 0;
        this.tempShieldHp = 0;
      }
    }

    // Passive HP regeneration
    if (p.regenPerSec > 0 && p.hp < p.maxHp && !this.mpDown && !this.mpEliminated) {
      p.hp = Math.min(p.maxHp, p.hp + p.regenPerSec * dt);
    }

    // Read movement vector
    let mx = this.input.joyX;
    let my = this.input.joyY;
    if (this.input.left) mx -= 1;
    if (this.input.right) mx += 1;
    if (this.input.up) my -= 1;
    if (this.input.down) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    if (this.mpDown || this.mpEliminated) {
      p.vx = 0;
      p.vy = 0;
      p.animState = 'death';
      p.deathTimer += dt;
      return;
    }

    // Per-Realm Physics parameters
    const curTheme = getFloorTheme(this.themeFloor);
    const isSpace = curTheme.realm === 3;
    const isReef = curTheme.tileStyle === 'reef';
    const isSand = curTheme.tileStyle === 'sand';

    // Trigger Dash (Realms I & II) — Space Realm uses hold-to-fly Jetpack instead!
    if (isSpace) {
      this.input.dashQueued = false;
      this.jetpackBurstCd = Math.max(0, this.jetpackBurstCd - dt);
      this.jetpackSoundTimer = Math.max(0, this.jetpackSoundTimer - dt);
      this.jetpackRechargeDelay = Math.max(0, this.jetpackRechargeDelay - dt);
      const canBurn = !this.jetpackOverheated && this.jetpackFuel > 0.5 && !this.input.brake;
      const wantJetpack = this.input.jetpackHeld && canBurn;
      const wasActive = this.jetpackActive;
      this.jetpackActive = wantJetpack;
      if (wantJetpack) {
        const burnRate = Math.max(26, 40 - (this.skillRanks.dash - 1) * 2.5);
        this.jetpackFuel = Math.max(0, this.jetpackFuel - burnRate * dt);
        this.jetpackRechargeDelay = 0.25;
        if (!wasActive && this.jetpackBurstCd <= 0 && this.jetpackFuel >= 14) {
          // Brief thruster flare dodge on ignition
          this.jetpackBurstCd = 0.9;
          p.invulnTimer = Math.max(p.invulnTimer, 0.22);
          if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') this.netClient?.sendDashInvuln();
          this.spawnRing(p.x, p.y + 4, 6, 42, 0.24, '#fb923c', 3);
        }
        if (this.jetpackSoundTimer <= 0) {
          sound.playJetpackPulse();
          this.jetpackSoundTimer = 0.095;
        }
        if (this.jetpackFuel <= 0.5) {
          this.jetpackFuel = 0;
          this.jetpackOverheated = true;
          this.jetpackRechargeDelay = 0.72;
          this.jetpackActive = false;
        }
      } else if (this.jetpackRechargeDelay <= 0) {
        const swiftLvl = this.upgradeLevels.get('swift_boots') ?? 0;
        const rechargeRate = 34 + (this.skillRanks.dash - 1) * 5 + swiftLvl * 5;
        this.jetpackFuel = Math.min(this.jetpackMaxFuel, this.jetpackFuel + rechargeRate * dt);
        if (this.jetpackOverheated && this.jetpackFuel >= this.jetpackMaxFuel * 0.35) {
          this.jetpackOverheated = false;
        }
      }
    } else {
      this.jetpackActive = false;
      if (this.input.dashQueued) {
        this.input.dashQueued = false;
        if (p.dashTimer <= 0 && p.dashActiveTimer <= 0) {
          p.dashTimer = p.dashCooldown;
          p.dashActiveTimer = 0.19;
          p.invulnTimer = Math.max(p.invulnTimer, 0.25);
          if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
            this.netClient?.sendDashInvuln();
          }
          if (len > 0.1) {
            p.dashDirX = mx;
            p.dashDirY = my;
          } else {
            p.dashDirX = p.facing;
            p.dashDirY = 0;
          }
          sound.playDash();
          this.spawnDustBurst(p.x, p.y + 10, 7, '#cbd5e1');
        }
      }
    }

    // Trigger Active Special Skills (E, Q, F, C, V — unique per hero + universal Shield!)
    if (this.input.skillQueued) {
      this.input.skillQueued = false;
      if (p.skillTimer <= 0) {
        this.castClassSkill();
      }
    }
    if (this.input.skill2Queued) {
      this.input.skill2Queued = false;
      if (p.skill2Timer <= 0) {
        this.castArcNova();
      }
    }
    if (this.input.skill3Queued) {
      this.input.skill3Queued = false;
      if (p.skill3Timer <= 0) {
        this.castAegisPulse();
      }
    }
    if (this.input.skill4Queued) {
      this.input.skill4Queued = false;
      if (p.skill4Timer <= 0) {
        this.castFrostWrath();
      }
    }
    if (this.input.shieldQueued) {
      this.input.shieldQueued = false;
      if (p.shieldTimer <= 0) {
        this.castShieldSkill();
      }
    }

    // Movement integration with Realm-specific flight/traction physics
    if (p.dashActiveTimer > 0 && !isSpace) {
      p.dashActiveTimer -= dt;
      const dashSpeed = p.moveSpeed * (isSand ? 2.72 : 2.95);
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      if (Math.random() < 0.72) {
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.55,
          state: 'dash',
          frame: 0,
        });
      }
    } else if (isSpace) {
      // Realm III: True Zero-G Newtonian RCS Thruster Flight + Hold-Shift Twin Jetpack + Space Retro-Brake!
      p.dashActiveTimer = 0;
      const braking = this.input.brake;
      const jet = this.jetpackActive;
      const jx = len > 0.08 ? mx : p.facing;
      const jy = len > 0.08 ? my : 0;
      const topSpeed = p.moveSpeed * (jet ? 2.05 + (this.skillRanks.dash - 1) * 0.08 : 1.16);
      const thrust = braking ? 0 : jet ? topSpeed * 6.8 : p.moveSpeed * 1.16 * 4.2;
      if (!braking && (jet || len > 0.08)) {
        p.vx += (jet ? jx : mx) * thrust * dt;
        p.vy += (jet ? jy : my) * thrust * dt;
        if (jet) {
          // Blazing twin jetpack exhaust plumes + orange/cyan sparks
          for (let n = 0; n < 2; n++) {
            const side = n === 0 ? -7 : 7;
            this.particles.push({
              x: p.x - jx * 13 + side * (Math.abs(jy) > Math.abs(jx) ? 1 : 0.45) + (Math.random() - 0.5) * 4,
              y: p.y + 4 - jy * 12 + side * (Math.abs(jx) >= Math.abs(jy) ? 0.65 : 0.15) + (Math.random() - 0.5) * 3,
              z: 3,
              vx: -jx * (175 + Math.random() * 90) + (Math.random() - 0.5) * 36,
              vy: -jy * (175 + Math.random() * 90) + (Math.random() - 0.5) * 36,
              vz: 4,
              size: Math.random() < 0.45 ? 4 : 5,
              color: Math.random() < 0.45 ? '#fef08a' : Math.random() < 0.75 ? '#fb923c' : '#67e8f9',
              life: 0.28,
              maxLife: 0.28,
              gravity: 0,
              fade: true,
            });
          }
          if (Math.random() < 0.55) {
            p.afterimages.push({
              x: p.x,
              y: p.y,
              facing: p.facing,
              alpha: 0.42,
              state: 'dash',
              frame: 0,
            });
          }
        } else if (Math.random() < 0.65) {
          this.particles.push({
            x: p.x - mx * 14 + (Math.random() - 0.5) * 6,
            y: p.y + 2 - my * 14 + (Math.random() - 0.5) * 6,
            z: 2,
            vx: -mx * (95 + Math.random() * 65) + (Math.random() - 0.5) * 28,
            vy: -my * (95 + Math.random() * 65) + (Math.random() - 0.5) * 28,
            vz: 0,
            size: Math.random() < 0.5 ? 3 : 4,
            color: Math.random() < 0.6 ? '#67e8f9' : '#a855f7',
            life: 0.24,
            maxLife: 0.24,
            gravity: 0,
            fade: true,
          });
        }
      }
      // Low drift damping while coasting; crisp retro-brake damping while holding Space
      const damp = braking ? 13.5 : jet ? 2.4 : len > 0.08 ? 2.1 : 1.45;
      p.vx *= Math.exp(-damp * dt);
      p.vy *= Math.exp(-damp * dt);
      const curSpd = Math.hypot(p.vx, p.vy);
      if (curSpd > topSpeed) {
        p.vx = (p.vx / curSpd) * topSpeed;
        p.vy = (p.vy / curSpd) * topSpeed;
      }
      if (braking && curSpd > 24 && Math.random() < 0.5) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + 4 + (Math.random() - 0.5) * 10,
          z: 3,
          vx: (p.vx / curSpd) * 70,
          vy: (p.vy / curSpd) * 70,
          vz: 0,
          size: 3,
          color: '#fde047',
          life: 0.18,
          maxLife: 0.18,
          gravity: 0,
          fade: true,
        });
      }
    } else {
      // Realm II Reef: slick slide · Sand: heavy footing · Realm I: crisp stone
      const damping = isReef ? 7.8 : isSand ? 13.5 : 19;
      const speedMult = isSand ? 0.92 : 1;
      const accel = 1 - Math.exp(-damping * dt);
      p.vx += (mx * p.moveSpeed * speedMult - p.vx) * accel;
      p.vy += (my * p.moveSpeed * speedMult - p.vy) * accel;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Collide with arena perimeter walls
    const minX = WALL_PAD + p.radius + 4;
    const maxX = ARENA_W - WALL_PAD - p.radius - 4;
    const minY = WALL_PAD + p.radius + 14;
    const maxY = ARENA_H - WALL_PAD - p.radius - 4;
    p.x = Math.max(minX, Math.min(maxX, p.x));
    p.y = Math.max(minY, Math.min(maxY, p.y));

    // Collide with solid props & open chests / shrines / mystery boxes on walk-by
    for (const prop of this.props) {
      if (prop.kind === 'crate' && prop.hp <= 0) continue;
      if (prop.kind === 'chest') {
        if (!prop.opened && Math.hypot(p.x - prop.x, p.y - prop.y) < p.radius + prop.radius + 10) {
          this.openChest(prop);
        }
        continue;
      }
      if (prop.kind === 'mystery_box') {
        if (!prop.opened && Math.hypot(p.x - prop.x, p.y - prop.y) < p.radius + prop.radius + 12) {
          this.openMysteryBox(prop);
          return;
        }
        continue;
      }
      if (prop.kind === 'shrine_frenzy' || prop.kind === 'shrine_magnet') {
        if (!prop.opened && Math.hypot(p.x - prop.x, p.y - prop.y) < p.radius + prop.radius + 14) {
          this.activateShrine(prop);
        }
        continue;
      }
      const dx = p.x - prop.x;
      const dy = p.y - prop.y;
      const dist = Math.hypot(dx, dy);
      const minD = p.radius + prop.radius;
      if (dist > 0 && dist < minD) {
        const push = minD - dist;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      }
    }

    // Update facing & aim direction (mouse aim on desktop, nearest target or movement fallback)
    const target = this.findNearestEnemy(p.x, p.y, p.attackRange + 110);
    const nearestOpp = this.getPrimaryOppRemote();
    const pvpTarget =
      (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') &&
      nearestOpp?.alive &&
      !nearestOpp.downed &&
      !nearestOpp.eliminated &&
      Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) <= p.attackRange + 140
        ? nearestOpp
        : null;
    if (this.input.mouseActive && (this.input.attackHeld || this.input.attackQueued)) {
      p.aimAngle = Math.atan2(this.input.mouseWorldY - p.y, this.input.mouseWorldX - p.x);
      p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
    } else if (pvpTarget) {
      p.aimAngle = Math.atan2(pvpTarget.y - p.y, pvpTarget.x - p.x);
      if (Math.abs(mx) < 0.1 || p.attackAnimTimer > 0) {
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      }
    } else if (target) {
      p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
      if (Math.abs(mx) < 0.1 || p.attackAnimTimer > 0) {
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      }
    } else if (this.input.mouseActive) {
      p.aimAngle = Math.atan2(this.input.mouseWorldY - p.y, this.input.mouseWorldX - p.x);
      if (Math.abs(mx) < 0.1) p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
    } else if (Math.abs(mx) > 0.1) {
      p.facing = mx >= 0 ? 1 : -1;
      p.aimAngle = Math.atan2(my, mx);
    }

    // Footstep dust when running
    if (len > 0.25 && p.dashActiveTimer <= 0) {
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = 0.24;
        this.spawnDustBurst(p.x, p.y + 12, 2, 'rgba(148,163,184,0.6)');
      }
    }

    // Resolve animation state cleanly
    if (p.dashActiveTimer > 0 || this.jetpackActive) {
      p.animState = 'dash';
    } else if (p.hurtTimer > 0.08) {
      p.animState = 'hurt';
    } else if (p.attackAnimTimer > 0) {
      p.animState = 'attack';
    } else if (Math.hypot(p.vx, p.vy) > 22) {
      p.animState = 'run';
    } else {
      p.animState = 'idle';
    }

    // Fade dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 2.8;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Manual attack control across ALL modes (click/hold canvas, [J], or mobile ATK button)
    const attackRateMult = this.frenzyTimer > 0 ? 1.55 : 1;
    p.attackTimer = Math.max(0, p.attackTimer - dt * attackRateMult);
    if (this.input.attackHeld || this.input.attackQueued) {
      this.input.attackQueued = false;
      if (p.attackTimer <= 0) {
        if (!this.input.mouseActive) {
          const targetInRange = this.findNearestEnemy(p.x, p.y, p.attackRange + 75);
          const crateInRange = this.findNearestCrate(p.x, p.y, p.attackRange + 35);
          const oppInRange =
            (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') &&
            nearestOpp?.alive &&
            !nearestOpp.downed &&
            !nearestOpp.eliminated &&
            Math.hypot(nearestOpp.x - p.x, nearestOpp.y - p.y) <= p.attackRange + 110
              ? nearestOpp
              : null;
          if (oppInRange || targetInRange || crateInRange) {
            const aimX = oppInRange ? oppInRange.x : targetInRange ? targetInRange.x : crateInRange!.x;
            const aimY = oppInRange ? oppInRange.y : targetInRange ? targetInRange.y : crateInRange!.y;
            p.aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
            p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
          }
        }
        this.performPrimaryAttack();
        p.attackTimer = p.attackCooldown;
        p.attackAnimTimer = 0.24;
      }
    }
  }

  private performPrimaryAttack() {
    const p = this.player;
    const heroId = this.meta.selectedClass;
    const extraVolley = this.upgradeLevels.get('quick_volley') ?? 0;

    if (heroId === 'vanguard' || heroId === 'paladin') {
      sound.playSlash();
      const isPaladin = heroId === 'paladin';
      const range = p.attackRange;
      const arc = isPaladin ? 2.2 : 1.95;
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        arc,
        radius: range,
        life: 0.22,
        maxLife: 0.22,
        color: isPaladin ? '#fbbf24' : '#f87171',
        coreColor: '#fef9c3',
        heavy: isPaladin,
      });

      if (extraVolley >= 2) {
        this.slashes.push({
          x: p.x,
          y: p.y,
          angle: p.aimAngle + Math.PI,
          arc: 1.5,
          radius: range * 0.85,
          life: 0.18,
          maxLife: 0.18,
          color: '#fbbf24',
          coreColor: '#fef9c3',
          heavy: false,
        });
      }

      if (isPaladin) {
        this.spawnRing(
          p.x + Math.cos(p.aimAngle) * 32,
          p.y + Math.sin(p.aimAngle) * 32,
          8,
          44,
          0.22,
          '#fde047',
          3
        );
      }

      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({
          kind: 'slash',
          x: p.x,
          y: p.y,
          angle: p.aimAngle,
          arc,
          radius: range,
          color: isPaladin ? '#fbbf24' : '#f87171',
          coreColor: '#fef9c3',
          heavy: isPaladin,
        });
      }

      for (const opp of this.getHostileRemotes()) {
        if (!opp.alive || opp.downed || opp.eliminated) continue;
        const dist = Math.hypot(opp.x - p.x, opp.y - p.y);
        const angDiff = Math.abs(normalizeAngle(Math.atan2(opp.y - p.y, opp.x - p.x) - p.aimAngle));
        if (dist <= range + 18 && angDiff <= arc * 0.62) {
          this.sendPvpStrike(p.damage, p.aimAngle, isPaladin ? 210 : 165, false, opp);
        }
      }

      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist > range + e.radius) continue;
        const angDiff = Math.abs(normalizeAngle(Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle));
        const inFront = angDiff <= arc * 0.56;
        const inBack = extraVolley >= 2 && Math.abs(normalizeAngle(Math.atan2(e.y - p.y, e.x - p.x) - (p.aimAngle + Math.PI))) <= 0.85;
        if (inFront || inBack) {
          this.damageEnemy(e, p.damage, p.aimAngle, isPaladin ? 195 : 155);
        }
      }
      this.hitCratesInRadius(p.x + Math.cos(p.aimAngle) * 28, p.y + Math.sin(p.aimAngle) * 28, range * 0.75, p.damage);
      return;
    }

    if (heroId === 'shadowblade') {
      sound.playSlash();
      const range = p.attackRange;
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        arc: 1.75,
        radius: range,
        life: 0.16,
        maxLife: 0.16,
        color: '#c084fc',
        coreColor: '#f3e8ff',
        heavy: false,
      });
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({
          kind: 'slash',
          x: p.x,
          y: p.y,
          angle: p.aimAngle,
          arc: 1.75,
          radius: range,
          color: '#c084fc',
          coreColor: '#f3e8ff',
          heavy: false,
        });
      }
      for (const opp of this.getHostileRemotes()) {
        if (!opp.alive || opp.downed || opp.eliminated) continue;
        const dist = Math.hypot(opp.x - p.x, opp.y - p.y);
        if (dist <= range + 16 && Math.abs(normalizeAngle(Math.atan2(opp.y - p.y, opp.x - p.x) - p.aimAngle)) <= 1.05) {
          this.sendPvpStrike(p.damage, p.aimAngle, 110, false, opp);
        }
      }
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= range + e.radius && Math.abs(normalizeAngle(Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle)) <= 1.0) {
          this.damageEnemy(e, p.damage, p.aimAngle, 95);
          e.poisonTimer = Math.max(e.poisonTimer, 3.2);
        }
      }
      // Throw twin piercing shadow daggers
      const dCount = 2 + Math.min(2, extraVolley);
      for (let i = 0; i < dCount; i++) {
        const ang = p.aimAngle + (i - (dCount - 1) / 2) * 0.16;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 14,
          y: p.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 540,
          vy: Math.sin(ang) * 540,
          radius: 5,
          damage: p.damage * 0.68,
          life: 0.55,
          maxLife: 0.55,
          fromPlayer: true,
          color: '#c084fc',
          coreColor: '#fdf4ff',
          pierce: 1,
          hitIds: new Set(),
          kind: 'dagger',
          isCrit: false,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      this.hitCratesInRadius(p.x + Math.cos(p.aimAngle) * 26, p.y + Math.sin(p.aimAngle) * 26, range * 0.72, p.damage);
      return;
    }

    if (heroId === 'arcanist' || heroId === 'pyromancer') {
      sound.playCast();
      const isPyro = heroId === 'pyromancer';
      const count = (isPyro ? 2 : 1) + (extraVolley >= 1 ? 1 : 0) + (extraVolley >= 3 ? 1 : 0);
      const spread = 0.2;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spread;
        const ang = p.aimAngle + offset;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 18,
          y: p.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * (isPyro ? 360 : 390),
          vy: Math.sin(ang) * (isPyro ? 360 : 390),
          radius: 8,
          damage: isPyro ? p.damage * 0.72 : p.damage,
          life: 1.05,
          maxLife: 1.05,
          fromPlayer: true,
          color: isPyro ? '#f97316' : '#38bdf8',
          coreColor: isPyro ? '#fef08a' : '#e0f2fe',
          pierce: (isPyro ? 1 : 2) + Math.floor(extraVolley / 2),
          hitIds: new Set(),
          kind: isPyro ? 'ember' : 'bolt',
          isCrit: false,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    if (heroId === 'starweaver') {
      sound.playLightning();
      const count = 2 + Math.min(2, Math.floor((extraVolley + 1) / 2));
      const spread = 0.16;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * spread;
        const ang = p.aimAngle + offset;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 18,
          y: p.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 520,
          vy: Math.sin(ang) * 520,
          radius: 7,
          damage: p.damage * 0.85,
          life: 0.98,
          maxLife: 0.98,
          fromPlayer: true,
          color: i % 2 === 0 ? '#67e8f9' : '#e879f9',
          coreColor: '#ffffff',
          pierce: 2 + Math.floor(extraVolley / 2),
          hitIds: new Set(),
          kind: 'bolt',
          isCrit: false,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    // Ranger: fast twin arrows
    sound.playBow();
    const count = 2 + Math.min(3, Math.floor((extraVolley + 1) / 2));
    const spread = 0.14;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spread;
      const ang = p.aimAngle + offset;
      const proj: ProjectileEntity = {
        x: p.x + Math.cos(ang) * 16,
        y: p.y + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 510,
        vy: Math.sin(ang) * 510,
        radius: 5,
        damage: p.damage * 0.78,
        life: 0.9,
        maxLife: 0.9,
        fromPlayer: true,
        color: '#4ade80',
        coreColor: '#fef08a',
        pierce: 1 + (extraVolley >= 3 ? 1 : 0),
        hitIds: new Set(),
        kind: 'arrow',
        isCrit: false,
        angle: ang,
      };
      this.projectiles.push(proj);
      this.emitProjEvent(proj);
    }
  }

  private emitProjEvent(pr: ProjectileEntity) {
    if (this.mpMode === 'solo') return;
    this.netClient?.sendCombatEvent({
      kind: 'proj',
      x: pr.x,
      y: pr.y,
      vx: pr.vx,
      vy: pr.vy,
      radius: pr.radius,
      damage: pr.damage,
      color: pr.color,
      coreColor: pr.coreColor,
      projKind: pr.kind,
      isCrit: pr.isCrit,
      angle: pr.angle,
      pierce: pr.pierce,
    });
  }

  private sendPvpStrike(baseDamage: number, angle: number, knockback: number, guaranteedCrit = false, targetOverride?: RemotePlayerSync) {
    if ((this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') || this.mpRoundBreak) return;
    const opp = targetOverride ?? this.getPrimaryOppRemote();
    if (!opp || !opp.alive || opp.downed || opp.eliminated) return;
    const isCrit = guaranteedCrit || Math.random() < this.player.critChance;
    // Balanced PvP scaling so rounds reward cover, shields, and dodging instead of 3-second melts
    const dmg = Math.max(2, Math.min(55, Math.round(baseDamage * 0.58 * (isCrit ? 1.45 : 1))));
    this.netClient?.sendPvpHit(dmg, Math.cos(angle) * knockback, Math.sin(angle) * knockback, isCrit, opp.id);
    sound.playHit(isCrit);
    this.spawnBurst(opp.x, opp.y, isCrit ? 9 : 4, isCrit ? '#fde047' : '#fca5a5', 140);
    this.texts.push({
      x: opp.x + (Math.random() - 0.5) * 14,
      y: opp.y - 24,
      vy: -54,
      text: isCrit ? `${dmg}!` : `${dmg}`,
      color: isCrit ? '#fde047' : '#f8fafc',
      life: 0.6,
      maxLife: 0.6,
      scale: isCrit ? 1.2 : 1.0,
    });
  }

  private castClassSkill() {
    const p = this.player;
    const heroId = this.meta.selectedClass;
    p.skillTimer = p.skillCooldown;
    p.attackAnimTimer = 0.34;
    sound.playSkill();
    this.shakeMag = Math.max(this.shakeMag, 8);
    this.hitStop = 0.04;

    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    const s1Bonus = Math.max(0, this.skillRanks.skill1 - 1);
    const skillMult = (1 + valorLvl * 0.15) * (1 + s1Bonus * 0.22);
    const radiusBonus = 1 + s1Bonus * 0.1;

    if (heroId === 'vanguard') {
      const r = Math.round(136 * radiusBonus);
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        arc: Math.PI * 2,
        radius: r,
        life: 0.3,
        maxLife: 0.3,
        color: '#f59e0b',
        coreColor: '#fef3c7',
        heavy: true,
      });
      this.spawnRing(p.x, p.y, 18, r, 0.35, '#fbbf24', 5, true);
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: r, color: '#fbbf24', lineWidth: 5 });
      }
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 16) {
          this.sendPvpStrike(p.damage * 2.4 * skillMult, Math.atan2(opp.y - p.y, opp.x - p.x), 270, true, opp);
        }
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          this.damageEnemy(e, p.damage * 2.9 * skillMult, Math.atan2(e.y - p.y, e.x - p.x), 270, true);
        }
      }
      this.hitCratesInRadius(p.x, p.y, r, p.damage * 3 * skillMult);
      this.spawnBurst(p.x, p.y, 18, '#fbbf24', 220);
      return;
    }

    if (heroId === 'paladin') {
      const r = Math.round(175 * radiusBonus);
      const healAmt = Math.round(p.maxHp * (0.14 + s1Bonus * 0.03));
      this.healPlayer(healAmt);
      if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') this.netClient?.sendSelfHeal(healAmt);
      p.invulnTimer = Math.max(p.invulnTimer, 0.9 + s1Bonus * 0.12);
      this.spawnRing(p.x, p.y, 20, r, 0.42, '#fde047', 6, true);
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: r, color: '#fde047', lineWidth: 6 });
      }
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 16) {
          this.sendPvpStrike(p.damage * 2.2 * skillMult, Math.atan2(opp.y - p.y, opp.x - p.x), 290, true, opp);
        }
      }
      this.spawnBurst(p.x, p.y, 22, '#fef08a', 230);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          e.slowTimer = Math.max(e.slowTimer, 2.2 + s1Bonus * 0.35);
          this.damageEnemy(e, p.damage * 2.8 * skillMult, Math.atan2(e.y - p.y, e.x - p.x), 300, true);
        }
      }
      this.hitCratesInRadius(p.x, p.y, r, p.damage * 3 * skillMult);
      return;
    }

    if (heroId === 'shadowblade') {
      p.invulnTimer = Math.max(p.invulnTimer, 0.75 + s1Bonus * 0.1);
      const r = Math.round(120 * radiusBonus);
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        arc: Math.PI * 2,
        radius: r,
        life: 0.28,
        maxLife: 0.28,
        color: '#c084fc',
        coreColor: '#f5d0fe',
        heavy: true,
      });
      this.spawnRing(p.x, p.y, 14, r, 0.3, '#a855f7', 5, true);
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: r, color: '#a855f7', lineWidth: 5 });
      }
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 5) {
          this.sendPvpStrike(p.damage * 2.1 * skillMult, Math.atan2(opp.y - p.y, opp.x - p.x), 180, true, opp);
        }
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + 5 + e.radius) {
          this.damageEnemy(e, p.damage * 2.3 * skillMult, Math.atan2(e.y - p.y, e.x - p.x), 180, true);
        }
      }
      const daggerCount = 8 + s1Bonus * 2;
      for (let i = 0; i < daggerCount; i++) {
        const ang = (i / daggerCount) * Math.PI * 2 + p.aimAngle;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 14,
          y: p.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 560,
          vy: Math.sin(ang) * 560,
          radius: 6,
          damage: p.damage * 1.55 * skillMult,
          life: 0.75,
          maxLife: 0.75,
          fromPlayer: true,
          color: '#c084fc',
          coreColor: '#ffffff',
          pierce: 3,
          hitIds: new Set(),
          kind: 'dagger',
          isCrit: true,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      this.spawnBurst(p.x, p.y, 16, '#c084fc', 220);
      return;
    }

    if (heroId === 'arcanist' || heroId === 'pyromancer') {
      const isPyro = heroId === 'pyromancer';
      const r = Math.round((isPyro ? 172 : 155) * radiusBonus);
      this.spawnRing(p.x, p.y, 20, r, 0.4, isPyro ? '#f97316' : '#38bdf8', 6, true);
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: r, color: isPyro ? '#f97316' : '#38bdf8', lineWidth: 6 });
      }
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 16) {
          this.sendPvpStrike(p.damage * 2.2 * skillMult, Math.atan2(opp.y - p.y, opp.x - p.x), 200, true, opp);
        }
      }
      this.spawnRing(p.x, p.y, 12, r * 0.72, 0.32, '#fb923c', 4);
      this.spawnBurst(p.x, p.y, 24, isPyro ? '#fb923c' : '#38bdf8', 250);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          this.damageEnemy(e, p.damage * (isPyro ? 2.75 : 2.6) * skillMult, Math.atan2(e.y - p.y, e.x - p.x), 190, true);
          e.burnTimer = isPyro ? 4.0 : 2.6;
        }
      }
      const boltCount = (isPyro ? 10 : 8) + s1Bonus * 2;
      for (let i = 0; i < boltCount; i++) {
        const ang = (i / boltCount) * Math.PI * 2;
        const proj: ProjectileEntity = {
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * 350,
          vy: Math.sin(ang) * 350,
          radius: 8,
          damage: p.damage * 1.15 * skillMult,
          life: 0.8,
          maxLife: 0.8,
          fromPlayer: true,
          color: '#fb923c',
          coreColor: '#fef08a',
          pierce: 2,
          hitIds: new Set(),
          kind: 'ember',
          isCrit: true,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    if (heroId === 'starweaver') {
      // Orbital Strike: calls down targeted plasma comet blasts + expanding star-ring around nearby foes!
      sound.playLightning();
      const r = Math.round(155 * radiusBonus);
      this.spawnRing(p.x, p.y, 16, r, 0.4, '#67e8f9', 5, true);
      this.spawnRing(p.x, p.y, 8, r * 0.65, 0.3, '#e879f9', 3);
      const strikes = [...this.enemies]
        .filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 340)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, 4 + s1Bonus);
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= 340) {
          this.spawnLightningArc(opp.x + 26, opp.y - 260, opp.x, opp.y, '#67e8f9');
          this.spawnRing(opp.x, opp.y, 8, 68, 0.34, '#e879f9', 4, true);
          this.sendPvpStrike(p.damage * 2.35 * skillMult, Math.atan2(opp.y - p.y, opp.x - p.x), 210, true, opp);
        }
      }
      for (const target of strikes) {
        this.spawnLightningArc(target.x + 26, target.y - 260, target.x, target.y, '#67e8f9');
        this.spawnRing(target.x, target.y, 8, 68, 0.34, '#e879f9', 4, true);
        this.spawnBurst(target.x, target.y, 14, '#a5f3fc', 210);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - target.x, e.y - target.y) <= 72 + e.radius) {
            this.damageEnemy(e, p.damage * 2.55 * skillMult, Math.atan2(e.y - target.y, e.x - target.x), 210, true, false, 'shock');
          }
        }
      }
      const starCount = 8 + s1Bonus * 2;
      for (let i = 0; i < starCount; i++) {
        const ang = (i / starCount) * Math.PI * 2 + p.aimAngle;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 18,
          y: p.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 535,
          vy: Math.sin(ang) * 535,
          radius: 7,
          damage: p.damage * 1.45 * skillMult,
          life: 0.92,
          maxLife: 0.92,
          fromPlayer: true,
          color: i % 2 === 0 ? '#67e8f9' : '#e879f9',
          coreColor: '#ffffff',
          pierce: 3,
          hitIds: new Set(),
          kind: 'bolt',
          isCrit: true,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    // Ranger: Arrow Storm — 12+ piercing golden-emerald arrows
    this.spawnRing(p.x, p.y, 10, Math.round(68 * radiusBonus), 0.28, '#4ade80', 4);
    const arrowCount = 12 + s1Bonus * 2;
    for (let i = 0; i < arrowCount; i++) {
      const ang = (i / arrowCount) * Math.PI * 2 + p.aimAngle;
      const proj: ProjectileEntity = {
        x: p.x + Math.cos(ang) * 14,
        y: p.y + Math.sin(ang) * 14,
        vx: Math.cos(ang) * 530,
        vy: Math.sin(ang) * 530,
        radius: 6,
        damage: p.damage * 1.5 * skillMult,
        life: 0.95,
        maxLife: 0.95,
        fromPlayer: true,
        color: '#4ade80',
        coreColor: '#fef9c3',
        pierce: 3,
        hitIds: new Set(),
        kind: 'arrow',
        isCrit: true,
        angle: ang,
      };
      this.projectiles.push(proj);
      this.emitProjEvent(proj);
    }
    this.spawnBurst(p.x, p.y, 14, '#86efac', 190);
  }

  private castArcNova() {
    // Skill 2 (Q) — Unique per hero class!
    const p = this.player;
    const heroId = this.meta.selectedClass;
    const lvl = (this.upgradeLevels.get('tempest_coil') ?? 0) + Math.max(0, this.skillRanks.skill2 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    const dmgMult = 1 + valorLvl * 0.15;
    p.skill2Timer = p.skill2Cooldown;
    p.attackAnimTimer = 0.28;
    this.shakeMag = Math.max(this.shakeMag, 6);

    if (heroId === 'vanguard') {
      // Tremor Wave: directional seismic shockwave hurling enemies back
      sound.playSkill();
      const dmg = p.damage * (2.6 + lvl * 0.5) * dmgMult;
      const steps = 4 + Math.min(3, lvl);
      for (let s = 1; s <= steps; s++) {
        const tx = p.x + Math.cos(p.aimAngle) * (s * 54);
        const ty = p.y + Math.sin(p.aimAngle) * (s * 54);
        this.spawnRing(tx, ty, 8, 52, 0.34, '#f87171', 5, true);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - tx, e.y - ty) <= 52 + e.radius) {
            this.damageEnemy(e, dmg, p.aimAngle, 360, true);
          }
        }
      }
      return;
    }

    if (heroId === 'ranger') {
      // Rail Volley: twin ultra-fast piercing crit lances
      sound.playBow();
      const dmg = p.damage * (2.8 + lvl * 0.55) * dmgMult;
      const count = 2 + Math.floor(lvl / 2);
      for (let i = 0; i < count; i++) {
        const ang = p.aimAngle + (i - (count - 1) / 2) * 0.08;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 18,
          y: p.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 820,
          vy: Math.sin(ang) * 820,
          radius: 7,
          damage: dmg,
          life: 1.0,
          maxLife: 1.0,
          fromPlayer: true,
          color: '#4ade80',
          coreColor: '#ffffff',
          pierce: 8,
          hitIds: new Set(),
          kind: 'arrow',
          isCrit: true,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    if (heroId === 'shadowblade') {
      // Venom Fan: tight cone of 6+ toxic piercing daggers
      sound.playSlash();
      const count = 6 + lvl * 2;
      const dmg = p.damage * (1.55 + lvl * 0.32) * dmgMult;
      for (let i = 0; i < count; i++) {
        const ang = p.aimAngle + (i - (count - 1) / 2) * 0.14;
        const proj: ProjectileEntity = {
          x: p.x + Math.cos(ang) * 14,
          y: p.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 580,
          vy: Math.sin(ang) * 580,
          radius: 6,
          damage: dmg,
          life: 0.72,
          maxLife: 0.72,
          fromPlayer: true,
          color: '#4ade80',
          coreColor: '#f5d0fe',
          pierce: 3,
          hitIds: new Set(),
          kind: 'dagger',
          isCrit: true,
          angle: ang,
        };
        this.projectiles.push(proj);
        this.emitProjEvent(proj);
      }
      return;
    }

    if (heroId === 'paladin') {
      // Smite Pillars: call golden radiant pillars onto nearest foes
      sound.playLightning();
      const maxTargets = 4 + lvl;
      const dmg = p.damage * (2.4 + lvl * 0.55) * dmgMult;
      const targets = [...this.enemies]
        .filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 320)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, maxTargets);
      for (const t of targets) {
        this.spawnRing(t.x, t.y, 6, 56, 0.38, '#fde047', 5, true);
        this.spawnLightningArc(t.x, t.y - 110, t.x, t.y, '#fef08a');
        this.damageEnemy(t, dmg, Math.atan2(t.y - p.y, t.x - p.x), 140, true, false, 'shock');
      }
      return;
    }

    if (heroId === 'pyromancer') {
      // Magma Surge: ignite 5 nearest foes with fire eruptions
      sound.playHazardTrigger();
      const maxTargets = 5 + lvl;
      const dmg = p.damage * (2.25 + lvl * 0.5) * dmgMult;
      const targets = [...this.enemies]
        .filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 340)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, maxTargets);
      for (const t of targets) {
        this.spawnRing(t.x, t.y, 8, 64, 0.4, '#f97316', 5, true);
        this.spawnBurst(t.x, t.y, 12, '#fde047', 160);
        this.damageEnemy(t, dmg, Math.atan2(t.y - p.y, t.x - p.x), 120, true, false, 'fire');
      }
      return;
    }

    if (heroId === 'starweaver') {
      // Black Hole: deploys swirling event-horizon pull vortex crushing foes inward!
      sound.playShatter();
      const tx = Math.max(WALL_PAD + 60, Math.min(ARENA_W - WALL_PAD - 60, p.x + Math.cos(p.aimAngle) * 175));
      const ty = Math.max(WALL_PAD + 60, Math.min(ARENA_H - WALL_PAD - 60, p.y + Math.sin(p.aimAngle) * 175));
      const r = 180 + lvl * 24;
      const dmg = p.damage * (2.6 + lvl * 0.62) * dmgMult;
      this.spawnRing(tx, ty, r, 10, 0.58, '#a855f7', 7, true);
      this.spawnRing(tx, ty, r * 0.68, 6, 0.48, '#67e8f9', 4);
      this.spawnBurst(tx, ty, 28, '#e879f9', 220);
      this.texts.push({ x: tx, y: ty - 28, vy: -36, text: 'BLACK HOLE!', color: '#e879f9', life: 0.72, maxLife: 0.72, scale: 1.1 });
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - tx, e.y - ty);
        if (d <= r + e.radius) {
          const pullAng = Math.atan2(ty - e.y, tx - e.x);
          e.knockX += Math.cos(pullAng) * 340;
          e.knockY += Math.sin(pullAng) * 340;
          e.slowTimer = Math.max(e.slowTimer, 2.5);
          this.damageEnemy(e, dmg, pullAng, 0, true, false, 'shock');
        }
      }
      return;
    }

    // Arcanist: Arc Nova chain lightning
    sound.playLightning();
    const maxTargets = 4 + lvl * 2;
    const range = 290 + lvl * 30;
    const dmg = p.damage * (2.15 + lvl * 0.6) * dmgMult;

    this.spawnRing(p.x, p.y, 14, 118, 0.34, '#38bdf8', 5, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: 118, color: '#38bdf8', lineWidth: 5 });
    }
    this.spawnBurst(p.x, p.y, 16, '#7dd3fc', 210);

    for (const opp of this.getHostileRemotes()) {
      if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= range) {
        this.spawnLightningArc(p.x, p.y - 10, opp.x, opp.y, '#38bdf8');
        this.netClient?.sendCombatEvent({
          kind: 'lightning',
          points: [{ x: p.x, y: p.y - 10 }, { x: opp.x, y: opp.y }],
          color: '#38bdf8',
        });
        this.sendPvpStrike(dmg, Math.atan2(opp.y - p.y, opp.x - p.x), 140, true, opp);
      }
    }

    const candidates = [...this.enemies]
      .filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) <= range)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
      .slice(0, maxTargets);

    let prevX = p.x;
    let prevY = p.y - 8;
    for (const target of candidates) {
      this.spawnLightningArc(prevX, prevY, target.x, target.y, '#38bdf8');
      this.spawnLightningArc(p.x, p.y - 10, target.x, target.y, '#e0f2fe');
      this.damageEnemy(target, dmg, Math.atan2(target.y - p.y, target.x - p.x), 120, true, false, 'shock');
      prevX = target.x;
      prevY = target.y;
    }

    if (candidates.length === 0 && this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        this.spawnLightningArc(p.x, p.y, p.x + Math.cos(ang) * 100, p.y + Math.sin(ang) * 100, '#38bdf8');
      }
    }
  }

  private castAegisPulse() {
    // Skill 3 (F) — Unique per hero class!
    const p = this.player;
    const heroId = this.meta.selectedClass;
    const wardLvl = (this.upgradeLevels.get('sanctuary_ward') ?? 0) + Math.max(0, this.skillRanks.skill3 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    p.skill3Timer = p.skill3Cooldown;
    p.invulnTimer = Math.max(p.invulnTimer, (heroId === 'shadowblade' ? 1.5 : 0.85) + wardLvl * 0.16);
    sound.playPickup('potion');
    this.shakeMag = Math.max(this.shakeMag, 5);

    const radius = (heroId === 'paladin' || heroId === 'vanguard' ? 175 : 155) + wardLvl * 26;
    const healPct = heroId === 'paladin' ? 0.22 : heroId === 'vanguard' ? 0.18 : 0.16;
    const healAmt = Math.round(p.maxHp * (healPct + wardLvl * 0.05) * (1 + valorLvl * 0.1));
    this.healPlayer(healAmt);
    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
      this.netClient?.sendSelfHeal(healAmt);
    }

    // Class-unique movement burst
    if (heroId === 'ranger') {
      // Gale Backstep: vault backwards from cursor
      p.x = Math.max(WALL_PAD + 20, Math.min(ARENA_W - WALL_PAD - 20, p.x - Math.cos(p.aimAngle) * 110));
      p.y = Math.max(WALL_PAD + 24, Math.min(ARENA_H - WALL_PAD - 20, p.y - Math.sin(p.aimAngle) * 110));
    } else if (heroId === 'starweaver') {
      // Warp Shield: hex force-field blink forward + temporary energy shield
      this.spawnRing(p.x, p.y, 6, 48, 0.25, '#67e8f9', 3);
      p.x = Math.max(WALL_PAD + 20, Math.min(ARENA_W - WALL_PAD - 20, p.x + Math.cos(p.aimAngle) * 140));
      p.y = Math.max(WALL_PAD + 24, Math.min(ARENA_H - WALL_PAD - 20, p.y + Math.sin(p.aimAngle) * 140));
      const shieldAdd = 32 + wardLvl * 10;
      this.energyShield = Math.min(Math.max(this.maxEnergyShield, shieldAdd + 35), this.energyShield + shieldAdd);
      this.maxEnergyShield = Math.max(this.maxEnergyShield, this.energyShield);
    }

    const ringCol =
      heroId === 'pyromancer' ? '#fb923c'
      : heroId === 'shadowblade' ? '#c084fc'
      : heroId === 'starweaver' ? '#67e8f9'
      : heroId === 'arcanist' ? '#38bdf8'
      : heroId === 'paladin' ? '#fde047'
      : heroId === 'vanguard' ? '#f87171'
      : '#34d399';

    this.spawnRing(p.x, p.y, 16, radius, 0.42, ringCol, 6, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: radius, color: ringCol, lineWidth: 6 });
    }
    this.spawnRing(p.x, p.y, 10, radius * 0.65, 0.3, '#e2e8f0', 3);
    this.spawnBurst(p.x, p.y, 20, ringCol, 220);

    let cleared = 0;
    const clearAll = heroId === 'starweaver' || heroId === 'arcanist';
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.fromPlayer && (clearAll || Math.hypot(pr.x - p.x, pr.y - p.y) <= radius + pr.radius)) {
        this.spawnBurst(pr.x, pr.y, 4, ringCol, 90);
        this.projectiles.splice(i, 1);
        cleared += 1;
      }
    }

    const knockForce = (heroId === 'vanguard' || heroId === 'paladin' ? 410 : 310) + wardLvl * 50;
    const chipDmg = p.damage * (0.95 + wardLvl * 0.25) * (1 + valorLvl * 0.15);
    const wardElem =
      heroId === 'pyromancer' ? 'fire' : heroId === 'shadowblade' ? 'poison' : heroId === 'starweaver' ? 'shock' : undefined;
    for (const opp of this.getHostileRemotes()) {
      if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= radius + 16) {
        this.sendPvpStrike(chipDmg, Math.atan2(opp.y - p.y, opp.x - p.x), knockForce, false, opp);
      }
    }
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= radius + e.radius) {
        if (heroId === 'shadowblade') e.slowTimer = Math.max(e.slowTimer, 2.8);
        this.damageEnemy(e, chipDmg, Math.atan2(e.y - p.y, e.x - p.x), knockForce, false, false, wardElem);
      }
    }

    if (cleared > 0) {
      this.texts.push({
        x: p.x,
        y: p.y - 38,
        vy: -28,
        text: `WARD +${cleared}`,
        color: ringCol,
        life: 0.9,
        maxLife: 0.9,
        scale: 1,
      });
    }
  }

  private castFrostWrath() {
    // Skill 4 (C) — Unique per hero class!
    const p = this.player;
    const heroId = this.meta.selectedClass;
    const lvl = (this.upgradeLevels.get('glacier_core') ?? 0) + Math.max(0, this.skillRanks.skill4 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    const dmgMult = 1 + valorLvl * 0.15;
    p.skill4Timer = p.skill4Cooldown;
    p.attackAnimTimer = 0.28;
    sound.playCast();
    this.shakeMag = Math.max(this.shakeMag, 7);

    if (heroId === 'vanguard') {
      // Titan Leap: lunge forward and smash crater
      p.x = Math.max(WALL_PAD + 24, Math.min(ARENA_W - WALL_PAD - 24, p.x + Math.cos(p.aimAngle) * 145));
      p.y = Math.max(WALL_PAD + 28, Math.min(ARENA_H - WALL_PAD - 24, p.y + Math.sin(p.aimAngle) * 145));
      p.invulnTimer = Math.max(p.invulnTimer, 0.45);
      const r = 152 + lvl * 22;
      this.shakeMag = Math.max(this.shakeMag, 12);
      this.spawnRing(p.x, p.y, 14, r, 0.42, '#ef4444', 7, true);
      this.spawnBurst(p.x, p.y, 26, '#fb923c', 260);
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 16) {
          this.sendPvpStrike(p.damage * (2.6 + lvl * 0.55) * dmgMult, Math.atan2(opp.y - p.y, opp.x - p.x), 340, true, opp);
        }
      }
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          this.damageEnemy(e, p.damage * (2.9 + lvl * 0.6) * dmgMult, Math.atan2(e.y - p.y, e.x - p.x), 380, true);
        }
      }
      return;
    }

    if (heroId === 'shadowblade') {
      // Night Rend: blink behind nearest enemy for huge crit backstab!
      const near = this.findNearestEnemy(p.x, p.y, 380);
      if (near) {
        this.spawnBurst(p.x, p.y, 14, '#c084fc', 160);
        p.x = Math.max(WALL_PAD + 20, Math.min(ARENA_W - WALL_PAD - 20, near.x - near.facing * 26));
        p.y = Math.max(WALL_PAD + 24, Math.min(ARENA_H - WALL_PAD - 20, near.y));
        p.invulnTimer = Math.max(p.invulnTimer, 0.55);
        this.spawnRing(p.x, p.y, 8, 92, 0.34, '#e879f9', 5, true);
        this.damageEnemy(near, p.damage * (4.2 + lvl * 0.85) * dmgMult, p.aimAngle, 160, true, false, 'poison');
        this.texts.push({ x: near.x, y: near.y - 34, vy: -58, text: 'BACKSTAB!', color: '#f0abfc', life: 0.72, maxLife: 0.72, scale: 1.25 });
      }
      return;
    }

    if (heroId === 'pyromancer') {
      // Solar Nova: huge blazing star blast triggering Thermal Shatter & Toxic Flare!
      sound.playShatter();
      const r = 195 + lvl * 26;
      this.spawnRing(p.x, p.y, 18, r, 0.46, '#f97316', 7, true);
      this.spawnRing(p.x, p.y, 10, r * 0.65, 0.35, '#fde047', 4);
      this.spawnBurst(p.x, p.y, 30, '#fb923c', 260);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          this.damageEnemy(e, p.damage * (2.6 + lvl * 0.58) * dmgMult, Math.atan2(e.y - p.y, e.x - p.x), 240, true, false, 'fire');
        }
      }
      return;
    }

    if (heroId === 'paladin') {
      // Consecrate: radiant slow + burn ring & minor heal
      const r = 185 + lvl * 24;
      this.healPlayer(Math.round(p.maxHp * 0.1));
      this.spawnRing(p.x, p.y, 16, r, 0.5, '#fde047', 6, true);
      this.spawnBurst(p.x, p.y, 22, '#fef08a', 200);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          e.slowTimer = Math.max(e.slowTimer, 3.0);
          this.damageEnemy(e, p.damage * (2.1 + lvl * 0.5) * dmgMult, Math.atan2(e.y - p.y, e.x - p.x), 180, true, false, 'fire');
        }
      }
      return;
    }

    if (heroId === 'starweaver') {
      // Hypernova: golden-violet star detonation + 12 spiral star-shards + chain plasma arcs!
      sound.playBossEnrage();
      const r = 215 + lvl * 26;
      this.shakeMag = Math.max(this.shakeMag, 12);
      this.spawnRing(p.x, p.y, 20, r, 0.52, '#fde047', 7, true);
      this.spawnRing(p.x, p.y, 10, r * 0.78, 0.4, '#e879f9', 5);
      this.spawnRing(p.x, p.y, 6, r * 0.5, 0.3, '#67e8f9', 3);
      this.spawnBurst(p.x, p.y, 36, '#fef08a', 290);
      this.texts.push({ x: p.x, y: p.y - 38, vy: -42, text: 'HYPERNOVA!', color: '#fde047', life: 0.85, maxLife: 0.85, scale: 1.25 });
      for (const opp of this.getHostileRemotes()) {
        if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= r + 16) {
          this.spawnLightningArc(p.x, p.y, opp.x, opp.y, '#67e8f9');
          this.sendPvpStrike(p.damage * (2.6 + lvl * 0.55) * dmgMult, Math.atan2(opp.y - p.y, opp.x - p.x), 320, true, opp);
        }
      }
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - p.x, e.y - p.y) <= r + e.radius) {
          this.spawnLightningArc(p.x, p.y, e.x, e.y, '#67e8f9');
          this.damageEnemy(e, p.damage * (2.85 + lvl * 0.65) * dmgMult, Math.atan2(e.y - p.y, e.x - p.x), 360, true, false, 'shock');
        }
      }
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + p.aimAngle * 0.5;
        this.projectiles.push({
          x: p.x + Math.cos(ang) * 16,
          y: p.y + Math.sin(ang) * 16,
          vx: Math.cos(ang) * 460,
          vy: Math.sin(ang) * 460,
          radius: 6,
          damage: p.damage * (1.25 + lvl * 0.25) * dmgMult,
          life: 0.85,
          maxLife: 0.85,
          fromPlayer: true,
          color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#67e8f9' : '#e879f9',
          coreColor: '#ffffff',
          pierce: 2,
          hitIds: new Set(),
          kind: 'bolt',
          isCrit: true,
          angle: ang,
        });
      }
      return;
    }

    // Arcanist (Frost Wrath) & Ranger (Briar Volley)
    const isRanger = heroId === 'ranger';
    const radius = 160 + lvl * 22;
    const dmg = p.damage * (1.75 + lvl * 0.52) * dmgMult;
    const chillDur = 3.2 + lvl * 0.65;
    const mainCol = isRanger ? '#4ade80' : '#67e8f9';

    this.spawnRing(p.x, p.y, 18, radius, 0.44, mainCol, 6, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: radius, color: mainCol, lineWidth: 6 });
    }
    this.spawnRing(p.x, p.y, 10, radius * 0.6, 0.32, '#c084fc', 3);
    this.spawnBurst(p.x, p.y, 20, mainCol, 230);

    for (const opp of this.getHostileRemotes()) {
      if (opp.alive && !opp.downed && !opp.eliminated && Math.hypot(opp.x - p.x, opp.y - p.y) <= radius + 16) {
        this.sendPvpStrike(dmg, Math.atan2(opp.y - p.y, opp.x - p.x), 185, true, opp);
      }
    }

    for (const e of this.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
        e.slowTimer = Math.max(e.slowTimer, chillDur);
        this.damageEnemy(e, dmg, Math.atan2(e.y - p.y, e.x - p.x), 170, true, false, isRanger ? 'poison' : 'frost');
      }
    }

    const shards = (isRanger ? 12 : 8) + lvl * 2;
    for (let i = 0; i < shards; i++) {
      const ang = (i / shards) * Math.PI * 2 + p.aimAngle;
      const proj: ProjectileEntity = {
        x: p.x + Math.cos(ang) * 16,
        y: p.y + Math.sin(ang) * 16,
        vx: Math.cos(ang) * (isRanger ? 490 : 410),
        vy: Math.sin(ang) * (isRanger ? 490 : 410),
        radius: 6,
        damage: p.damage * (1.0 + lvl * 0.25) * dmgMult,
        life: 0.78,
        maxLife: 0.78,
        fromPlayer: true,
        color: mainCol,
        coreColor: '#ecfeff',
        pierce: 2,
        hitIds: new Set(),
        kind: isRanger ? 'arrow' : 'shard',
        isCrit: false,
        angle: ang,
      };
      this.projectiles.push(proj);
      this.emitProjEvent(proj);
    }
  }

  private updatePassiveWeapons(dt: number) {
    const p = this.player;

    // 1. Orbiting Runes
    const orbitLvl = this.upgradeLevels.get('orbit_blades') ?? 0;
    if (orbitLvl > 0) {
      this.orbitAngle += dt * (2.6 + orbitLvl * 0.28);
      const count = 1 + orbitLvl;
      const dist = 62 + orbitLvl * 6;
      const dmg = p.damage * (0.65 + orbitLvl * 0.22);

      for (const [id, cd] of this.orbitHitCooldown.entries()) {
        if (cd - dt <= 0) this.orbitHitCooldown.delete(id);
        else this.orbitHitCooldown.set(id, cd - dt);
      }

      for (let i = 0; i < count; i++) {
        const ang = this.orbitAngle + (i / count) * Math.PI * 2;
        const ox = p.x + Math.cos(ang) * dist;
        const oy = p.y + Math.sin(ang) * dist;
        for (const e of this.enemies) {
          if (this.orbitHitCooldown.has(e.id)) continue;
          if (Math.hypot(e.x - ox, e.y - oy) < e.radius + 14) {
            this.orbitHitCooldown.set(e.id, 0.38);
            this.damageEnemy(e, dmg, ang, 85);
          }
        }
        this.hitCratesInRadius(ox, oy, 16, dmg);
      }
    }

    // 2. Chain Lightning
    const boltLvl = this.upgradeLevels.get('chain_lightning') ?? 0;
    if (boltLvl > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0 && this.enemies.length > 0) {
        this.lightningTimer = Math.max(0.85, 2.35 - boltLvl * 0.28);
        const start = this.findNearestEnemy(p.x, p.y, 260);
        if (start) {
          sound.playLightning();
          const visited = new Set<number>();
          let currX = p.x;
          let currY = p.y - 10;
          let current: EnemyEntity | null = start;
          const bounces = 2 + boltLvl;
          const dmg = p.damage * (0.95 + boltLvl * 0.28);
          for (let b = 0; b < bounces && current; b++) {
            visited.add(current.id);
            this.spawnLightningArc(currX, currY, current.x, current.y, '#7dd3fc');
            this.damageEnemy(current, dmg, 0, 45, false, false, 'shock');
            currX = current.x;
            currY = current.y;
            let best: EnemyEntity | null = null;
            let bestD = 170;
            for (const cand of this.enemies) {
              if (visited.has(cand.id) || cand.hp <= 0) continue;
              const d = Math.hypot(cand.x - currX, cand.y - currY);
              if (d < bestD) {
                bestD = d;
                best = cand;
              }
            }
            current = best;
          }
        }
      }
    }

    // 3. Frost Ring
    const frostLvl = this.upgradeLevels.get('frost_nova') ?? 0;
    if (frostLvl > 0) {
      this.frostTimer -= dt;
      if (this.frostTimer <= 0) {
        this.frostTimer = Math.max(1.8, 3.8 - frostLvl * 0.35);
        const rad = 98 + frostLvl * 20;
        const dmg = p.damage * (0.85 + frostLvl * 0.26);
        this.spawnRing(p.x, p.y, 12, rad, 0.38, '#67e8f9', 4, true);
        for (const e of this.enemies) {
          if (Math.hypot(e.x - p.x, e.y - p.y) <= rad + e.radius) {
            e.slowTimer = 2.0 + frostLvl * 0.4;
            this.damageEnemy(e, dmg, Math.atan2(e.y - p.y, e.x - p.x), 70);
          }
        }
      }
    }

    // 4. Ember Shards
    const emberLvl = this.upgradeLevels.get('ember_volley') ?? 0;
    if (emberLvl > 0) {
      this.emberTimer -= dt;
      if (this.emberTimer <= 0 && this.enemies.length > 0) {
        this.emberTimer = Math.max(1.2, 2.6 - emberLvl * 0.22);
        const count = 1 + emberLvl;
        const near = this.findNearestEnemy(p.x, p.y, 320);
        const baseAngle = near ? Math.atan2(near.y - p.y, near.x - p.x) : p.aimAngle;
        for (let i = 0; i < count; i++) {
          const ang = baseAngle + (i - (count - 1) / 2) * 0.28;
          this.projectiles.push({
            x: p.x,
            y: p.y,
            vx: Math.cos(ang) * 330,
            vy: Math.sin(ang) * 330,
            radius: 7,
            damage: p.damage * (0.85 + emberLvl * 0.18),
            life: 1.0,
            maxLife: 1.0,
            fromPlayer: true,
            color: '#f97316',
            coreColor: '#fef08a',
            pierce: 1,
            hitIds: new Set(),
            kind: 'ember',
            isCrit: false,
            angle: ang,
          });
        }
      }
    }
  }

  private getMutatorRewardMult(): number {
    const mut = this.getActiveMutators();
    let mult = 1;
    if (mut.glassCannon) mult += 0.25;
    if (mut.swarmFrenzy) mult += 0.25;
    if (mut.turboArena) mult += 0.25;
    return mult;
  }

  private updateWaveDirector(dt: number) {
    this.crateTimer -= dt;
    if (this.crateTimer <= 0) {
      this.crateTimer = 16;
      const aliveCrates = this.props.filter((pr) => pr.kind === 'crate' && pr.hp > 0).length;
      if (aliveCrates < 4) {
        this.spawnRandomCrate('crate');
      }
    }

    if (this.altarPhase === 'charging' && this.floorKills >= this.floorKillsTarget) {
      if (this.isCurrentRoundBossRound()) {
        this.altarPhase = 'boss';
        this.spawnBoss();
      } else {
        this.triggerPortalGateOpen('Wave Cleared!');
      }
      return;
    }

    const diff = DIFFICULTIES[this.getActiveDifficulty()];
    const swarmMult = this.getActiveMutators().swarmFrenzy ? 1.45 : 1;
    const maxEnemies = Math.min(68, Math.round((18 + this.floor * 3 + Math.floor(this.timeSeconds / 22)) * diff.spawnMult * swarmMult));
    this.spawnTimer -= dt * diff.spawnMult * swarmMult;
    if (this.spawnTimer <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(0.28, 1.05 - this.floor * 0.045);
      this.spawnTimer = interval;
      const batch = this.altarPhase === 'boss' ? 1 : Math.random() < 0.35 + this.floor * 0.04 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        this.spawnWaveEnemy();
      }
    }
  }

  private spawnWaveEnemy() {
    const roll = Math.random();
    const theme = getFloorTheme(this.themeFloor);
    const tier = Math.max(this.floor, this.themeFloor);
    let kind: EnemyKind = 'slime';

    if (theme.realm === 3) {
      // Realm III: Orbital Rift — Space Roster
      const style = theme.tileStyle;
      if (style === 'orbital') {
        if (roll > 0.82) kind = 'solar_turret';
        else if (roll > 0.62) kind = 'rift_stalker';
        else if (roll > 0.34) kind = 'drone';
        else kind = 'plasma_core';
      } else if (style === 'nebula') {
        if (roll > 0.8) kind = 'hull_breaker';
        else if (roll > 0.56) kind = 'plasma_core';
        else if (roll > 0.28) kind = 'rift_stalker';
        else kind = 'drone';
      } else if (style === 'asteroid') {
        if (roll > 0.76) kind = 'hull_breaker';
        else if (roll > 0.52) kind = 'solar_turret';
        else if (roll > 0.28) kind = 'plasma_core';
        else kind = 'drone';
      } else {
        // eclipse
        if (roll > 0.78) kind = 'hull_breaker';
        else if (roll > 0.56) kind = 'rift_stalker';
        else if (roll > 0.36) kind = 'solar_turret';
        else if (roll > 0.16) kind = 'plasma_core';
        else kind = 'drone';
      }
    } else if (theme.realm === 2) {
      // Realm II: Shattered Wilds & Depths — ALL NEW ENEMIES
      const style = theme.tileStyle;
      if (style === 'sand') {
        if (roll > 0.82) kind = 'magma_hound';
        else if (roll > 0.64) kind = 'beetle_tank';
        else if (roll > 0.36) kind = 'scorpion';
        else kind = 'jelly';
      } else if (style === 'reef') {
        if (roll > 0.8) kind = 'beetle_tank';
        else if (roll > 0.56) kind = 'frost_wisp';
        else if (roll > 0.28) kind = 'jelly';
        else kind = 'scorpion';
      } else if (style === 'forest') {
        if (roll > 0.78) kind = 'sporemage';
        else if (roll > 0.52) kind = 'treant';
        else if (roll > 0.26) kind = 'scorpion';
        else kind = 'jelly';
      } else if (style === 'fungal') {
        if (roll > 0.82) kind = 'beetle_tank';
        else if (roll > 0.6) kind = 'frost_wisp';
        else if (roll > 0.34) kind = 'sporemage';
        else kind = 'treant';
      } else if (style === 'lava') {
        if (roll > 0.82) kind = 'seraph';
        else if (roll > 0.6) kind = 'beetle_tank';
        else if (roll > 0.32) kind = 'magma_hound';
        else kind = 'frost_wisp';
      } else {
        // sky
        if (roll > 0.72) kind = 'seraph';
        else if (roll > 0.5) kind = 'frost_wisp';
        else if (roll > 0.3) kind = 'sporemage';
        else if (roll > 0.14) kind = 'magma_hound';
        else kind = 'beetle_tank';
      }
    } else if (tier <= 1) {
      if (roll > 0.72) kind = 'bat';
      else if (roll > 0.38) kind = 'skeleton';
    } else if (tier === 2) {
      if (roll > 0.84) kind = 'bomber';
      else if (roll > 0.68) kind = 'imp';
      else if (roll > 0.45) kind = 'bat';
      else if (roll > 0.2) kind = 'skeleton';
    } else if (tier <= 4) {
      if (roll > 0.88) kind = 'wraith';
      else if (roll > 0.74) kind = 'knight';
      else if (roll > 0.56) kind = 'necro';
      else if (roll > 0.38) kind = 'imp';
      else if (roll > 0.18) kind = 'bomber';
      else kind = 'skeleton';
    } else {
      if (roll > 0.88) kind = 'golem';
      else if (roll > 0.74) kind = 'necro';
      else if (roll > 0.58) kind = 'wraith';
      else if (roll > 0.42) kind = 'knight';
      else if (roll > 0.24) kind = 'bomber';
      else kind = 'imp';
    }

    let sx = WALL_PAD + 60;
    let sy = WALL_PAD + 60;
    for (let t = 0; t < 16; t++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 270 + Math.random() * 190;
      const cx = this.player.x + Math.cos(ang) * dist;
      const cy = this.player.y + Math.sin(ang) * dist;
      if (cx > WALL_PAD + 36 && cx < ARENA_W - WALL_PAD - 36 && cy > WALL_PAD + 46 && cy < ARENA_H - WALL_PAD - 36) {
        sx = cx;
        sy = cy;
        break;
      }
    }
    this.spawnEnemy(kind, sx, sy);
  }

  private spawnBoss() {
    sound.playBossSpawn();
    this.shakeMag = Math.max(this.shakeMag, 10);
    const realm = getFloorTheme(this.themeFloor).realm;
    const bossKind: EnemyKind = realm === 3 ? 'star_eater' : realm === 2 ? 'dreadlord' : 'warden';
    const boss = this.spawnEnemy(bossKind, this.altarX, this.altarY + 54);
    const bossColor = realm === 3 ? '#e879f9' : realm === 2 ? '#2dd4bf' : '#f43f5e';
    this.spawnRing(boss.x, boss.y, 16, 136, 0.65, bossColor, 6, true);
    this.texts.push({
      x: boss.x,
      y: boss.y - 48,
      vy: -24,
      text: realm === 3 ? 'ECLIPSE SOVEREIGN ARRIVES!' : realm === 2 ? 'LEVIATHAN AWAKENS!' : 'WARDEN RISES!',
      color: realm === 3 ? '#f5d0fe' : realm === 2 ? '#5eead4' : '#fde047',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.25,
    });
    this.pushHud();
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity {
    const theme = getFloorTheme(this.themeFloor);
    const configs: Record<EnemyKind, { hp: number; dmg: number; spd: number; r: number; xp: number; gold: number; score: number }> = {
      slime: { hp: 34, dmg: 10, spd: 68, r: 12, xp: 11, gold: 0.2, score: 25 },
      skeleton: { hp: 56, dmg: 14, spd: 86, r: 13, xp: 16, gold: 0.3, score: 45 },
      bat: { hp: 32, dmg: 11, spd: 118, r: 11, xp: 14, gold: 0.25, score: 40 },
      imp: { hp: 62, dmg: 15, spd: 76, r: 13, xp: 20, gold: 0.36, score: 65 },
      knight: { hp: 130, dmg: 22, spd: 64, r: 16, xp: 34, gold: 0.55, score: 110 },
      wraith: { hp: 78, dmg: 18, spd: 112, r: 14, xp: 26, gold: 0.42, score: 85 },
      golem: { hp: 210, dmg: 26, spd: 52, r: 20, xp: 48, gold: 0.7, score: 150 },
      necro: { hp: 82, dmg: 17, spd: 70, r: 14, xp: 30, gold: 0.48, score: 95 },
      bomber: { hp: 46, dmg: 24, spd: 104, r: 13, xp: 20, gold: 0.32, score: 70 },
      warden: { hp: 560, dmg: 28, spd: 78, r: 26, xp: 120, gold: 1.0, score: 650 },
      // Realm II Roster
      scorpion: { hp: 54, dmg: 15, spd: 104, r: 13, xp: 18, gold: 0.32, score: 52 },
      jelly: { hp: 52, dmg: 14, spd: 76, r: 13, xp: 20, gold: 0.34, score: 58 },
      treant: { hp: 185, dmg: 24, spd: 54, r: 18, xp: 42, gold: 0.62, score: 135 },
      sporemage: { hp: 84, dmg: 18, spd: 68, r: 14, xp: 32, gold: 0.5, score: 105 },
      magma_hound: { hp: 68, dmg: 19, spd: 122, r: 14, xp: 26, gold: 0.4, score: 86 },
      frost_wisp: { hp: 76, dmg: 17, spd: 90, r: 14, xp: 28, gold: 0.45, score: 92 },
      beetle_tank: { hp: 215, dmg: 25, spd: 58, r: 19, xp: 48, gold: 0.7, score: 155 },
      seraph: { hp: 98, dmg: 20, spd: 96, r: 15, xp: 36, gold: 0.56, score: 125 },
      dreadlord: { hp: 640, dmg: 30, spd: 84, r: 27, xp: 150, gold: 1.0, score: 800 },
      // Realm III Space Roster
      drone: { hp: 58, dmg: 16, spd: 108, r: 13, xp: 24, gold: 0.38, score: 78 },
      rift_stalker: { hp: 82, dmg: 21, spd: 132, r: 14, xp: 34, gold: 0.48, score: 112 },
      hull_breaker: { hp: 225, dmg: 27, spd: 64, r: 20, xp: 54, gold: 0.72, score: 175 },
      plasma_core: { hp: 96, dmg: 18, spd: 72, r: 15, xp: 36, gold: 0.52, score: 118 },
      solar_turret: { hp: 115, dmg: 20, spd: 0, r: 16, xp: 40, gold: 0.56, score: 130 },
      star_eater: { hp: 740, dmg: 32, spd: 88, r: 28, xp: 190, gold: 1.0, score: 980 },
      // Special Event Foe
      loot_goblin: { hp: 145, dmg: 0, spd: 148, r: 14, xp: 55, gold: 1.0, score: 420 },
    };
    const cfg = configs[kind];
    const diff = DIFFICULTIES[this.getActiveDifficulty()];
    const stage = this.meta.selectedMode === 'campaign' ? getStageDef(this.meta.selectedStage) : null;
    const hpBaseScale = stage ? stage.hpScale : theme.enemyHpScale;
    const dmgBaseScale = stage ? stage.dmgScale : theme.enemyDmgScale;
    const mutReward = this.getMutatorRewardMult();
    const turboMult = this.getActiveMutators().turboArena ? 1.18 : 1;

    const isBoss = kind === 'warden' || kind === 'dreadlord' || kind === 'star_eater';
    const isGoblin = kind === 'loot_goblin';
    // Promote ~14% of non-boss wave foes (floor/stage >= 2) into glowing Elite Champions
    let eliteAffix: EliteAffix | undefined;
    if (!isBoss && !isGoblin && this.state === 'PLAYING' && this.floor >= 2 && Math.random() < 0.14) {
      const affixes: EliteAffix[] = ['shielded', 'vampiric', 'volatile', 'arcane'];
      eliteAffix = affixes[Math.floor(Math.random() * affixes.length)];
    }

    const eliteHpMult = eliteAffix ? 1.95 : 1;
    const eliteDmgMult = eliteAffix ? 1.25 : 1;
    const bossHardHpMult = isBoss && this.isCurrentRoundBossRound() ? 1.65 : 1;
    const bossHardDmgMult = isBoss && this.isCurrentRoundBossRound() ? 1.22 : 1;
    const hp = Math.round(cfg.hp * hpBaseScale * diff.enemyHpMult * eliteHpMult * bossHardHpMult);
    const dmg = Math.round(cfg.dmg * dmgBaseScale * diff.enemyDmgMult * eliteDmgMult * bossHardDmgMult);
    const e: EnemyEntity = {
      id: this.nextEnemyId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: eliteAffix ? Math.round(cfg.r * 1.2) : cfg.r,
      facing: 1,
      hp,
      maxHp: hp,
      damage: dmg,
      speed: cfg.spd * turboMult,
      xpValue: Math.round(cfg.xp * (1 + (this.floor - 1) * 0.08) * (eliteAffix ? 1.8 : 1)),
      goldChance: eliteAffix ? 1 : cfg.gold,
      scoreValue: Math.round(cfg.score * Math.max(1, this.floor * 0.6) * diff.rewardMult * mutReward * (eliteAffix ? 2.2 : 1)),
      animTime: Math.random() * 5,
      hurtTimer: 0,
      knockX: 0,
      knockY: 0,
      attackTimer: isBoss ? 2.0 : 1.5 + Math.random() * 1.4,
      telegraphTimer: 0,
      telegraphType: 'none',
      chargeDirX: 0,
      chargeDirY: 0,
      chargeActiveTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      poisonTimer: 0,
      poisonTick: 0,
      shockTimer: 0,
      wetTimer: theme.tileStyle === 'reef' ? 999 : 0,
      shatterCooldown: 0,
      bossPhase: 0,
      bossEnraged: false,
      eliteAffix,
      arcaneAngle: Math.random() * Math.PI * 2,
      fleeTimer: isGoblin ? 18 : 0,
      spawnAlpha: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private updateEnemies(dt: number) {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.animTime += dt;
      e.spawnAlpha = Math.min(1, e.spawnAlpha + dt * 3.5);
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.shockTimer = Math.max(0, e.shockTimer - dt);
      e.shatterCooldown = Math.max(0, e.shatterCooldown - dt);
      if (e.wetTimer > 0 && e.wetTimer < 500) e.wetTimer = Math.max(0, e.wetTimer - dt);

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (Math.random() < 0.25) {
          this.particles.push({ x: e.x + (Math.random() - 0.5) * 14, y: e.y, z: 6, vx: 0, vy: -14, vz: 20, size: 3, color: '#fb923c', life: 0.24, maxLife: 0.24, gravity: -12, fade: true });
        }
        if (e.burnTick <= 0) {
          e.burnTick = 0.45;
          this.damageEnemy(e, Math.max(5, Math.round(p.damage * 0.32)), 0, 0, false, true);
          if (e.hp <= 0) continue;
        }
      }

      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTick -= dt;
        if (Math.random() < 0.2) {
          this.particles.push({ x: e.x + (Math.random() - 0.5) * 14, y: e.y, z: 8, vx: (Math.random() - 0.5) * 12, vy: -18, vz: 14, size: 3, color: '#4ade80', life: 0.3, maxLife: 0.3, gravity: -10, fade: true });
        }
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.55;
          this.damageEnemy(e, Math.max(4, Math.round(p.damage * 0.26)), 0, 0, false, true);
          if (e.hp <= 0) continue;
        }
      }

      // Rich elemental trail particles on distinctive enemies
      if (Math.random() < 0.14) {
        const trailCol =
          e.kind === 'magma_hound' ? '#f97316'
          : e.kind === 'frost_wisp' ? '#7dd3fc'
          : e.kind === 'jelly' ? '#22d3ee'
          : e.kind === 'sporemage' ? '#e879f9'
          : e.kind === 'seraph' ? '#fde047'
          : e.kind === 'slime' ? '#34d399'
          : e.kind === 'loot_goblin' ? '#fde047'
          : e.kind === 'drone' ? '#22d3ee'
          : e.kind === 'rift_stalker' ? '#c084fc'
          : e.kind === 'hull_breaker' ? '#fb923c'
          : e.kind === 'plasma_core' ? '#a855f7'
          : e.kind === 'solar_turret' ? '#fde047'
          : e.bossEnraged ? (e.kind === 'star_eater' ? '#e879f9' : e.kind === 'dreadlord' ? '#2dd4bf' : '#f43f5e')
          : null;
        if (trailCol) {
          this.particles.push({
            x: e.x + (Math.random() - 0.5) * e.radius,
            y: e.y + 4,
            z: e.kind === 'seraph' || e.kind === 'frost_wisp' ? 10 : 2,
            vx: (Math.random() - 0.5) * 14,
            vy: -12,
            vz: 12,
            size: 3,
            color: trailCol,
            life: 0.34,
            maxLife: 0.34,
            gravity: -6,
            fade: true,
          });
        }
      }

      // Arcane Elite Champion rotating beam hazard
      if (e.eliteAffix === 'arcane' && e.spawnAlpha >= 0.9) {
        e.arcaneAngle += dt * 1.45;
        for (let arm = 0; arm < 2; arm++) {
          const ang = e.arcaneAngle + arm * Math.PI;
          const bx = Math.cos(ang);
          const by = Math.sin(ang);
          const pxOff = p.x - e.x;
          const pyOff = p.y - e.y;
          const proj = pxOff * bx + pyOff * by;
          if (proj > 14 && proj < 96) {
            const perp = Math.abs(-pxOff * by + pyOff * bx);
            if (perp < p.radius + 5) {
              this.damagePlayer(Math.round(e.damage * 0.72), 'Sliced by an Arcane Champion beam');
            }
          }
        }
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = e.kind === 'loot_goblin' ? (dx <= 0 ? 1 : -1) : (dx >= 0 ? 1 : -1);

      const slowFactor = e.slowTimer > 0 ? 0.52 : 1;

      // Special Event: Loot Goblin flees across arena dropping gold coins until caught or timer runs out
      if (e.kind === 'loot_goblin') {
        e.fleeTimer -= dt;
        const escapeAng = Math.atan2(-dy, -dx) + Math.sin(this.worldTime * 3.2) * 0.75;
        e.vx = Math.cos(escapeAng) * e.speed * slowFactor;
        e.vy = Math.sin(escapeAng) * e.speed * slowFactor;
        if (Math.random() < dt * 2.4) {
          this.spawnPickup(e.x, e.y + 4, 'gold', Math.max(2, Math.round(3 + this.floor * 0.6)));
        }
        e.x += (e.vx + e.knockX) * dt;
        e.y += (e.vy + e.knockY) * dt;
        e.knockX *= Math.exp(-10 * dt);
        e.knockY *= Math.exp(-10 * dt);
        e.x = Math.max(WALL_PAD + e.radius, Math.min(ARENA_W - WALL_PAD - e.radius, e.x));
        e.y = Math.max(WALL_PAD + e.radius + 10, Math.min(ARENA_H - WALL_PAD - e.radius, e.y));
        if (e.fleeTimer <= 0) {
          this.spawnRing(e.x, e.y, 10, 48, 0.4, '#fde047', 4, true);
          this.spawnBurst(e.x, e.y, 14, '#fef08a', 150);
          this.showToast('Goblin Escaped!', 'Try slowing or dashing after it next time', '#94a3b8');
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const activeRealm = getFloorTheme(this.themeFloor).realm;

      // Realm II Sporemage Healer pulse: periodically mends nearby injured allies
      if (activeRealm === 2 && e.kind === 'sporemage' && Math.floor(e.animTime * 10) % 34 === 0 && e.hurtTimer <= 0) {
        let healedAny = false;
        for (const ally of this.enemies) {
          if (ally.id !== e.id && ally.hp > 0 && ally.hp < ally.maxHp * 0.92 && Math.hypot(ally.x - e.x, ally.y - e.y) <= 170) {
            const healAmt = Math.max(8, Math.round(ally.maxHp * 0.14));
            ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
            this.spawnBurst(ally.x, ally.y, 4, '#4ade80', 70);
            healedAny = true;
          }
        }
        if (healedAny) {
          this.spawnRing(e.x, e.y, 12, 165, 0.42, '#4ade80', 3, false);
        }
      }

      if (e.kind === 'drone') {
        // Space drone orbits player at ~195px and fires cyan plasma lasers
        const desired = 195;
        const radial = dist > desired + 28 ? 0.85 : dist < desired - 38 ? -0.75 : 0;
        const tanDir = e.id % 2 === 0 ? 1 : -1;
        const tx = (-dy / dist) * tanDir;
        const ty = (dx / dist) * tanDir;
        e.vx = ((dx / dist) * radial + tx * 0.82) * e.speed * slowFactor;
        e.vy = ((dy / dist) * radial + ty * 0.82) * e.speed * slowFactor;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              x: e.x, y: e.y, vx: Math.cos(ang) * 235, vy: Math.sin(ang) * 235,
              radius: 6, damage: e.damage, life: 2.5, maxLife: 2.5, fromPlayer: false,
              color: '#22d3ee', coreColor: '#ecfeff', pierce: 0, hitIds: new Set(),
              kind: 'shard', isCrit: false, angle: ang,
            });
            e.attackTimer = 2.1 + Math.random() * 0.7;
          }
        } else {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 390) {
            e.telegraphTimer = 0.38;
            e.telegraphType = 'orb';
          }
        }
      } else if (e.kind === 'solar_turret') {
        // Stationary turret fires 3-way solar flare bolts
        e.vx = 0;
        e.vy = 0;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const baseAng = Math.atan2(dy, dx);
            for (let k = -1; k <= 1; k++) {
              const ang = baseAng + k * 0.28;
              this.projectiles.push({
                x: e.x, y: e.y, vx: Math.cos(ang) * 205, vy: Math.sin(ang) * 205,
                radius: 8, damage: e.damage, life: 2.8, maxLife: 2.8, fromPlayer: false,
                color: '#f59e0b', coreColor: '#fef08a', pierce: 0, hitIds: new Set(),
                kind: 'ember', isCrit: false, angle: ang,
              });
            }
            e.attackTimer = 2.6 + Math.random() * 0.6;
          }
        } else {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 440) {
            e.telegraphTimer = 0.56;
            e.telegraphType = 'orb';
          }
        }
      } else if (e.kind === 'rift_stalker') {
        // Teleports behind the player's movement vector then lunges!
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * 365;
          e.vy = e.chargeDirY * 365;
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            const pvLen = Math.hypot(p.vx, p.vy);
            const behindAng = pvLen > 20 ? Math.atan2(-p.vy, -p.vx) : Math.atan2(e.y - p.y, e.x - p.x);
            this.spawnRing(e.x, e.y, 8, 32, 0.24, '#c084fc', 3);
            e.x = Math.max(WALL_PAD + e.radius, Math.min(ARENA_W - WALL_PAD - e.radius, p.x + Math.cos(behindAng) * 105));
            e.y = Math.max(WALL_PAD + e.radius + 10, Math.min(ARENA_H - WALL_PAD - e.radius, p.y + Math.sin(behindAng) * 105));
            this.spawnRing(e.x, e.y, 8, 36, 0.26, '#e879f9', 3);
            const ndx = p.x - e.x;
            const ndy = p.y - e.y;
            const nd = Math.hypot(ndx, ndy) || 1;
            e.chargeDirX = ndx / nd;
            e.chargeDirY = ndy / nd;
            e.chargeActiveTimer = 0.28;
            e.telegraphType = 'none';
            e.attackTimer = 2.9 + Math.random() * 0.8;
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 310) {
            e.telegraphTimer = 0.44;
            e.telegraphType = 'blink';
          }
        }
      } else if (e.kind === 'hull_breaker') {
        // Thruster-ram that bounces off perimeter walls
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * 320;
          e.vy = e.chargeDirY * 320;
          if (e.x <= WALL_PAD + e.radius + 4 || e.x >= ARENA_W - WALL_PAD - e.radius - 4) {
            e.chargeDirX *= -1;
            this.shakeMag = Math.max(this.shakeMag, 4);
            this.spawnBurst(e.x, e.y, 8, '#fb923c', 130);
          }
          if (e.y <= WALL_PAD + e.radius + 14 || e.y >= ARENA_H - WALL_PAD - e.radius - 4) {
            e.chargeDirY *= -1;
            this.shakeMag = Math.max(this.shakeMag, 4);
            this.spawnBurst(e.x, e.y, 8, '#fb923c', 130);
          }
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            e.chargeDirX = dx / dist;
            e.chargeDirY = dy / dist;
            e.chargeActiveTimer = 0.68;
            e.telegraphType = 'none';
            sound.playDash();
            e.attackTimer = 2.8;
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 270) {
            e.telegraphTimer = 0.56;
            e.telegraphType = 'charge';
          }
        }
      } else if (e.kind === 'imp' || e.kind === 'necro' || e.kind === 'jelly' || e.kind === 'sporemage' || e.kind === 'frost_wisp' || e.kind === 'seraph') {
        const isNecro = e.kind === 'necro' || e.kind === 'sporemage';
        const isJelly = e.kind === 'jelly';
        const isSeraph = e.kind === 'seraph';
        const isFrost = e.kind === 'frost_wisp';
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const baseAng = Math.atan2(dy, dx);
            const count = isSeraph ? 4 : isNecro ? 3 : isJelly ? 2 : 1;
            const projColor = isSeraph ? '#fde047' : e.kind === 'sporemage' ? '#e879f9' : isFrost ? '#38bdf8' : isJelly ? '#22d3ee' : e.kind === 'necro' ? '#a855f7' : '#f43f5e';
            const coreColor = isSeraph ? '#ffffff' : isJelly || isFrost ? '#ecfeff' : e.kind === 'sporemage' ? '#2dd4bf' : '#fde047';
            for (let k = 0; k < count; k++) {
              const ang = isSeraph ? baseAng + (k * Math.PI) / 2 : baseAng + (k - (count - 1) / 2) * (isJelly ? 0.34 : 0.24);
              this.projectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * (isFrost ? 215 : isSeraph ? 195 : 178),
                vy: Math.sin(ang) * (isFrost ? 215 : isSeraph ? 195 : 178),
                radius: isSeraph ? 8 : 7,
                damage: e.damage,
                life: 2.7,
                maxLife: 2.7,
                fromPlayer: false,
                color: projColor,
                coreColor,
                pierce: isFrost ? 1 : 0,
                hitIds: new Set(),
                kind: isFrost ? 'shard' : 'enemyOrb',
                isCrit: false,
                angle: ang,
              });
            }
            e.attackTimer = isSeraph ? 2.7 : isNecro ? 3.0 : isJelly ? 2.6 : 2.8 + Math.random() * 0.9;
          }
        } else {
          const desired = isNecro || isSeraph ? 220 : 190;
          const retreatBias = activeRealm === 2 && e.hp < e.maxHp * 0.28 ? -0.85 : 0;
          const moveScale = retreatBias !== 0 ? retreatBias : dist > desired + 25 ? 1 : dist < desired - 40 ? -0.6 : 0;
          e.vx = (dx / dist) * e.speed * slowFactor * moveScale;
          e.vy = (dy / dist) * e.speed * slowFactor * moveScale;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 360) {
            e.telegraphTimer = 0.5;
            e.telegraphType = 'orb';
          }
        }
      } else if (e.kind === 'wraith' || e.kind === 'magma_hound' || e.kind === 'scorpion') {
        const isHound = e.kind === 'magma_hound';
        const isScorp = e.kind === 'scorpion';
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * (isHound ? 345 : isScorp ? 275 : 320);
          e.vy = e.chargeDirY * (isHound ? 345 : isScorp ? 275 : 320);
          if (isHound && Math.random() < 0.65) {
            this.particles.push({
              x: e.x, y: e.y + 4, z: 3, vx: 0, vy: -8, vz: 10, size: 4,
              color: Math.random() > 0.4 ? '#f97316' : '#fef08a', life: 0.25, maxLife: 0.25, gravity: 0, fade: true,
            });
          }
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            e.chargeDirX = dx / dist;
            e.chargeDirY = dy / dist;
            e.chargeActiveTimer = isHound ? 0.34 : 0.26;
            e.telegraphType = 'none';
            e.attackTimer = 2.4 + Math.random() * 0.9;
          }
        } else {
          // Realm II Pack-Hunter flanking: scorpions & hounds weave tangentially
          const flankAmt = activeRealm === 2 && (isScorp || isHound) && dist < 240 ? (e.id % 2 === 0 ? 0.56 : -0.56) : 0;
          const fleeWild = activeRealm === 2 && e.hp < e.maxHp * 0.2 && (isScorp || isHound) ? -0.7 : 1;
          e.vx = ((dx / dist) * fleeWild + (-dy / dist) * flankAmt) * e.speed * slowFactor;
          e.vy = ((dy / dist) * fleeWild + (dx / dist) * flankAmt) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 245 && dist > 60) {
            e.telegraphTimer = isScorp ? 0.36 : 0.42;
            e.telegraphType = 'blink';
          }
        }
      } else if (e.kind === 'golem' || e.kind === 'treant' || e.kind === 'beetle_tank') {
        const isTreant = e.kind === 'treant';
        const isBeetle = e.kind === 'beetle_tank';
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * 265;
          e.vy = e.chargeDirY * 265;
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            if (isBeetle) {
              e.chargeDirX = dx / dist;
              e.chargeDirY = dy / dist;
              e.chargeActiveTimer = 0.42;
              sound.playDash();
            } else {
              const slamColor = isTreant ? '#4ade80' : '#f97316';
              this.spawnRing(e.x, e.y, 14, 96, 0.36, slamColor, 4, true);
              if (dist <= 96 + p.radius) {
                this.damagePlayer(Math.round(e.damage * 1.15), isTreant ? 'Struck by a Thorn Treant' : 'Crushed by an Obsidian Golem');
              }
            }
            e.telegraphType = 'none';
            e.attackTimer = 3.0;
          }
        } else {
          // Realm I Formation Shield-Wall AI: golems bias between hero and ranged allies
          let tx = dx / dist;
          let ty = dy / dist;
          if (activeRealm === 1 && e.kind === 'golem') {
            const ranged = this.enemies.find((a) => (a.kind === 'imp' || a.kind === 'necro') && a.hp > 0);
            if (ranged) {
              const guardX = p.x * 0.55 + ranged.x * 0.45;
              const guardY = p.y * 0.55 + ranged.y * 0.45;
              const gx = guardX - e.x;
              const gy = guardY - e.y;
              const gd = Math.hypot(gx, gy) || 1;
              tx = gx / gd;
              ty = gy / gd;
            }
          }
          e.vx = tx * e.speed * slowFactor;
          e.vy = ty * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist <= (isBeetle ? 200 : 108)) {
            e.telegraphTimer = isBeetle ? 0.55 : 0.65;
            e.telegraphType = isBeetle ? 'charge' : 'slam';
          }
        }
      } else if (e.kind === 'bomber') {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            this.spawnRing(e.x, e.y, 12, 86, 0.32, '#fb923c', 5, true);
            this.spawnBurst(e.x, e.y, 18, '#f97316', 210);
            if (dist <= 86 + p.radius) {
              this.damagePlayer(e.damage, 'Blasted by a Blight Scarab');
            }
            this.enemies.splice(i, 1);
            continue;
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          if (dist < 64) {
            e.telegraphTimer = 0.56;
            e.telegraphType = 'detonate';
          }
        }
      } else if (e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater') {
        const isLeviathan = e.kind === 'dreadlord';
        const isSovereign = e.kind === 'star_eater';
        // Dramatic Phase 2 Enrage (earlier & fiercer on 5th-round Boss Milestones!)
        const enragePct = this.isCurrentRoundBossRound() ? 0.55 : 0.5;
        if (!e.bossEnraged && e.hp <= e.maxHp * enragePct) {
          e.bossEnraged = true;
          e.speed *= 1.28;
          this.hitStop = 0.14;
          this.shakeMag = Math.max(this.shakeMag, 14);
          sound.playBossEnrage();
          const enrageCol = isSovereign ? '#e879f9' : isLeviathan ? '#2dd4bf' : '#f43f5e';
          this.spawnRing(e.x, e.y, 18, 175, 0.72, enrageCol, 6, true);
          this.spawnBurst(e.x, e.y, 28, enrageCol, 220);
          this.showToast(
            isSovereign ? 'SOVEREIGN OVERDRIVE!' : isLeviathan ? 'LEVIATHAN ENRAGED!' : 'WARDEN ENRAGED!',
            isSovereign ? 'Phase 2: Eclipse barrage & drone wing!' : 'Phase 2: Spiral barrage & reinforcements!',
            enrageCol
          );
          // Summon 2 biome minions
          for (let m = 0; m < 2; m++) {
            const ang = Math.random() * Math.PI * 2;
            const mx = Math.max(WALL_PAD + 36, Math.min(ARENA_W - WALL_PAD - 36, e.x + Math.cos(ang) * 90));
            const my = Math.max(WALL_PAD + 48, Math.min(ARENA_H - WALL_PAD - 36, e.y + Math.sin(ang) * 75));
            this.spawnEnemy(isSovereign ? 'drone' : isLeviathan ? 'scorpion' : 'skeleton', mx, my);
          }
        }
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * (isSovereign ? 385 : isLeviathan ? 365 : 345) * (e.bossEnraged ? 1.15 : 1);
          e.vy = e.chargeDirY * (isSovereign ? 385 : isLeviathan ? 365 : 345) * (e.bossEnraged ? 1.15 : 1);
          if (Math.random() < 0.68) {
            this.particles.push({
              x: e.x, y: e.y + 8, z: 2, vx: 0, vy: -10, vz: 0, size: 4,
              color: isSovereign ? '#e879f9' : isLeviathan ? '#2dd4bf' : '#f43f5e', life: 0.25, maxLife: 0.25, gravity: 0, fade: true,
            });
          }
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            if (e.telegraphType === 'slam') {
              this.shakeMag = Math.max(this.shakeMag, 9);
              const slamCol = isSovereign ? '#e879f9' : isLeviathan ? '#2dd4bf' : '#f43f5e';
              this.spawnRing(e.x, e.y, 18, 134, 0.38, slamCol, 5, true);
              if (dist <= 134 + p.radius) {
                this.damagePlayer(
                  Math.round(e.damage * 1.15),
                  isSovereign ? 'Obliterated by the Eclipse Sovereign' : isLeviathan ? 'Crushed by the Primal Leviathan' : 'Crushed by the Citadel Warden'
                );
              }
              const orbCount = (isSovereign ? 12 : isLeviathan ? 10 : 8) + (e.bossEnraged ? 4 : 0) + Math.min(8, Math.floor(this.floor * 0.5));
              for (let k = 0; k < orbCount; k++) {
                const ang = (k / orbCount) * Math.PI * 2 + e.bossPhase * 0.28 + (e.bossEnraged ? this.worldTime : 0);
                this.projectiles.push({
                  x: e.x, y: e.y, vx: Math.cos(ang) * (isSovereign ? 225 : isLeviathan ? 205 : 190), vy: Math.sin(ang) * (isSovereign ? 225 : isLeviathan ? 205 : 190),
                  radius: 8, damage: Math.round(e.damage * 0.85), life: 2.9, maxLife: 2.9, fromPlayer: false,
                  color: isSovereign ? (k % 2 === 0 ? '#e879f9' : '#22d3ee') : isLeviathan ? '#2dd4bf' : '#fb7185',
                  coreColor: '#ffffff',
                  pierce: 0, hitIds: new Set(), kind: 'enemyOrb', isCrit: false, angle: ang,
                });
              }
            } else if (e.telegraphType === 'charge') {
              e.chargeDirX = dx / dist;
              e.chargeDirY = dy / dist;
              e.chargeActiveTimer = e.bossEnraged ? 0.5 : 0.44;
              sound.playDash();
              if (e.bossEnraged) {
                // Phase 2 leaves a cross burst when launching charge
                for (let k = 0; k < 4; k++) {
                  const ang = (k * Math.PI) / 2 + Math.PI / 4;
                  this.projectiles.push({
                    x: e.x, y: e.y, vx: Math.cos(ang) * 215, vy: Math.sin(ang) * 215,
                    radius: 8, damage: Math.round(e.damage * 0.8), life: 2.5, maxLife: 2.5, fromPlayer: false,
                    color: isSovereign ? '#67e8f9' : isLeviathan ? '#67e8f9' : '#f97316', coreColor: '#ffffff',
                    pierce: 0, hitIds: new Set(), kind: 'enemyOrb', isCrit: false, angle: ang,
                  });
                }
              }
            }
            e.telegraphType = 'none';
            e.bossPhase = (e.bossPhase + 1) % 2;
            e.attackTimer = (isSovereign ? 2.15 : isLeviathan ? 2.4 : 2.65) * (e.bossEnraged ? 0.72 : 1);
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.telegraphType = e.bossPhase === 0 ? 'slam' : 'charge';
            e.telegraphTimer = e.bossEnraged ? 0.56 : 0.7;
          }
        }
      } else {
        // Realm I Formation AI: knights bias between player and nearest ranged ally
        let tx = dx / dist;
        let ty = dy / dist;
        if (activeRealm === 1 && e.kind === 'knight') {
          const ranged = this.enemies.find((a) => (a.kind === 'imp' || a.kind === 'necro') && a.hp > 0);
          if (ranged) {
            const guardX = p.x * 0.55 + ranged.x * 0.45;
            const guardY = p.y * 0.55 + ranged.y * 0.45;
            const gx = guardX - e.x;
            const gy = guardY - e.y;
            const gd = Math.hypot(gx, gy) || 1;
            tx = gx / gd;
            ty = gy / gd;
          }
        }
        e.vx = tx * e.speed * slowFactor;
        e.vy = ty * e.speed * slowFactor;
      }

      const knockLen = Math.hypot(e.knockX, e.knockY);
      for (let j = i - 1; j >= Math.max(0, i - 12); j--) {
        const o = this.enemies[j];
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const sd = Math.hypot(sx, sy);
        const minSep = e.radius + o.radius - 2;
        if (sd > 0 && sd < minSep) {
          const push = (minSep - sd) * 3.5 * dt;
          e.x += (sx / sd) * push;
          e.y += (sy / sd) * push;
          o.x -= (sx / sd) * push;
          o.y -= (sy / sd) * push;
          // Realm III Zero-G Knockback Bowling Collisions!
          if (activeRealm === 3 && knockLen > 140 && e.shatterCooldown <= 0 && o.hp > 0) {
            e.shatterCooldown = 0.28;
            const bowlDmg = Math.max(8, Math.round(p.damage * 0.55));
            o.knockX += (-sx / sd) * 210;
            o.knockY += (-sy / sd) * 210;
            e.knockX *= -0.45;
            e.knockY *= -0.45;
            this.spawnBurst((e.x + o.x) / 2, (e.y + o.y) / 2, 6, '#67e8f9', 130);
            this.texts.push({ x: o.x, y: o.y - o.radius - 12, vy: -44, text: `BOWL ${bowlDmg}!`, color: '#67e8f9', life: 0.48, maxLife: 0.48, scale: 0.85 });
            o.hp -= bowlDmg;
            o.hurtTimer = 0.1;
            if (o.hp <= 0) this.killEnemy(o);
          }
        }
      }

      e.x += (e.vx + e.knockX) * dt;
      e.y += (e.vy + e.knockY) * dt;
      const knockDecay = activeRealm === 3 ? -3.5 : -10;
      e.knockX *= Math.exp(knockDecay * dt);
      e.knockY *= Math.exp(knockDecay * dt);

      // Push enemies cleanly around solid pillars and tactical cover barriers
      for (const prop of this.props) {
        if (prop.kind !== 'pillar' && prop.kind !== 'cover') continue;
        const odx = e.x - prop.x;
        const ody = e.y - prop.y;
        const odist = Math.hypot(odx, ody);
        const minR = e.radius + prop.radius;
        if (odist > 0 && odist < minR) {
          e.x = prop.x + (odx / odist) * minR;
          e.y = prop.y + (ody / odist) * minR;
        }
      }

      const minX = WALL_PAD + e.radius;
      const maxX = ARENA_W - WALL_PAD - e.radius;
      const minY = WALL_PAD + e.radius + 10;
      const maxY = ARENA_H - WALL_PAD - e.radius;
      const hitWallX = e.x < minX || e.x > maxX;
      const hitWallY = e.y < minY || e.y > maxY;
      e.x = Math.max(minX, Math.min(maxX, e.x));
      e.y = Math.max(minY, Math.min(maxY, e.y));

      // Realm I Citadel Wall-Slam Bonus Damage!
      if (activeRealm === 1 && (hitWallX || hitWallY) && knockLen > 110 && e.shatterCooldown <= 0 && e.hp > 0) {
        e.shatterCooldown = 0.4;
        const slamDmg = Math.max(10, Math.round(p.damage * 0.72));
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        this.spawnBurst(e.x, e.y, 7, '#fbbf24', 120);
        this.texts.push({ x: e.x, y: e.y - e.radius - 16, vy: -48, text: `SLAM ${slamDmg}!`, color: '#fbbf24', life: 0.55, maxLife: 0.55, scale: 0.95 });
        e.knockX *= -0.35;
        e.knockY *= -0.35;
        e.hp -= slamDmg;
        e.hurtTimer = 0.14;
        if (e.hp <= 0) {
          this.killEnemy(e);
          continue;
        }
      }

      if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 3) {
        const beforeHp = p.hp;
        const label =
          e.kind === 'star_eater'
            ? 'Slain by the Eclipse Sovereign'
            : e.kind === 'dreadlord'
            ? 'Slain by the Primal Leviathan'
            : e.kind === 'warden'
            ? 'Slain by the Citadel Warden'
            : `Fallen on ${this.meta.selectedMode === 'campaign' ? `Stage ${this.floor}` : `Floor ${this.floor}`}`;
        this.damagePlayer(e.damage, label);
        if (e.eliteAffix === 'vampiric' && p.hp < beforeHp && e.hp > 0) {
          const heal = Math.round(e.maxHp * 0.16);
          e.hp = Math.min(e.maxHp, e.hp + heal);
          this.spawnBurst(e.x, e.y, 6, '#f43f5e', 90);
          this.texts.push({ x: e.x, y: e.y - e.radius - 14, vy: -38, text: `+${heal}`, color: '#fb7185', life: 0.55, maxLife: 0.55, scale: 0.9 });
        }
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDamage: number,
    angle: number,
    knockback: number,
    guaranteedCrit = false,
    isBurn = false,
    element?: 'fire' | 'frost' | 'shock' | 'poison'
  ) {
    if (e.hp <= 0) return;

    // Elemental Reactions & Combos
    if (!isBurn && element && e.shatterCooldown <= 0) {
      if (element === 'fire' && e.slowTimer > 0) {
        // THERMAL SHATTER (Frost + Fire)
        e.shatterCooldown = 1.4;
        e.slowTimer = 0;
        const burstDmg = Math.round(this.player.damage * 1.45);
        sound.playShatter();
        this.shakeMag = Math.max(this.shakeMag, 6);
        this.spawnRing(e.x, e.y, 8, 86, 0.36, '#67e8f9', 5, true);
        this.spawnBurst(e.x, e.y, 16, '#fb923c', 190);
        this.texts.push({ x: e.x, y: e.y - e.radius - 24, vy: -58, text: 'SHATTER!', color: '#67e8f9', life: 0.72, maxLife: 0.72, scale: 1.25 });
        for (const near of this.enemies) {
          if (near.id !== e.id && near.hp > 0 && Math.hypot(near.x - e.x, near.y - e.y) <= 86 + near.radius) {
            near.hp -= Math.round(burstDmg * 0.6);
            near.hurtTimer = 0.1;
            if (near.hp <= 0) this.killEnemy(near);
          }
        }
        baseDamage += burstDmg;
      } else if (element === 'shock' && (e.wetTimer > 0 || e.shockTimer > 0)) {
        // CONDUCT / OVERLOAD (Wet or Shock + Lightning)
        e.shatterCooldown = 1.0;
        const arcDmg = Math.round(this.player.damage * 0.9);
        this.texts.push({ x: e.x, y: e.y - e.radius - 22, vy: -50, text: 'CONDUCT!', color: '#38bdf8', life: 0.65, maxLife: 0.65, scale: 1.1 });
        for (const near of this.enemies) {
          if (near.id !== e.id && near.hp > 0 && Math.hypot(near.x - e.x, near.y - e.y) <= 135) {
            this.spawnLightningArc(e.x, e.y, near.x, near.y, '#38bdf8');
            near.hp -= arcDmg;
            near.hurtTimer = 0.1;
            if (near.hp <= 0) this.killEnemy(near);
          }
        }
      } else if (element === 'fire' && e.poisonTimer > 0) {
        // TOXIC FLARE (Poison + Fire)
        e.shatterCooldown = 1.5;
        e.poisonTimer = 0;
        const flareDmg = Math.round(this.player.damage * 1.25);
        sound.playShatter();
        this.spawnRing(e.x, e.y, 10, 92, 0.4, '#4ade80', 5, true);
        this.spawnBurst(e.x, e.y, 14, '#fb923c', 180);
        this.texts.push({ x: e.x, y: e.y - e.radius - 24, vy: -54, text: 'FLARE!', color: '#4ade80', life: 0.72, maxLife: 0.72, scale: 1.2 });
        for (const near of this.enemies) {
          if (near.id !== e.id && near.hp > 0 && Math.hypot(near.x - e.x, near.y - e.y) <= 92 + near.radius) {
            near.poisonTimer = Math.max(near.poisonTimer, 2.5);
            near.burnTimer = Math.max(near.burnTimer, 2.0);
          }
        }
        baseDamage += flareDmg;
      }
    }

    if (element === 'shock') e.shockTimer = Math.max(e.shockTimer, 2.6);
    if (element === 'poison') e.poisonTimer = Math.max(e.poisonTimer, 3.2);
    if (element === 'fire') e.burnTimer = Math.max(e.burnTimer, 2.8);
    if (element === 'frost') e.slowTimer = Math.max(e.slowTimer, 2.4);

    // Shielded Elite Champion blocks 60% damage from frontal strikes
    let blocked = false;
    if (!isBurn && e.eliteAffix === 'shielded' && knockback > 0) {
      const hitFromX = this.player.x - e.x;
      const isFront = (e.facing === 1 && hitFromX > 4) || (e.facing === -1 && hitFromX < -4);
      if (isFront) {
        blocked = true;
        baseDamage *= 0.4;
      }
    }

    const isCrit = !isBurn && !blocked && (guaranteedCrit || Math.random() < this.player.critChance);
    const dmg = Math.max(1, Math.round(baseDamage * (isCrit ? 2 : 1) * (0.94 + Math.random() * 0.12)));

    if (this.mpMode === 'coop' && this.mpSlot === 1) {
      e.hurtTimer = 0.12;
      if (!isBurn) sound.playHit(isCrit);
      this.netClient?.sendCoopEnemyHit(e.id, dmg, angle, knockback, isCrit);
      this.spawnBurst(e.x, e.y, isCrit ? 6 : 3, isCrit ? '#fde047' : '#fca5a5', 110);
      this.texts.push({
        x: e.x + (Math.random() - 0.5) * 14,
        y: e.y - e.radius - 8,
        vy: isCrit ? -66 : -44,
        text: isCrit ? `${dmg}!` : `${dmg}`,
        color: isCrit ? '#fde047' : '#f8fafc',
        life: 0.48,
        maxLife: 0.48,
        scale: isCrit ? 1.15 : 0.9,
      });
      return;
    }

    e.hp -= dmg;
    e.hurtTimer = 0.12;

    const kbResist =
      e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater'
        ? 0.12
        : e.kind === 'golem' || e.kind === 'beetle_tank' || e.kind === 'hull_breaker'
        ? 0.25
        : e.kind === 'solar_turret'
        ? 0.0
        : e.kind === 'knight' || e.kind === 'treant'
        ? 0.45
        : 1;
    if (knockback > 0) {
      e.knockX += Math.cos(angle) * knockback * kbResist;
      e.knockY += Math.sin(angle) * knockback * kbResist;
    }

    if (!isBurn) sound.playHit(isCrit);

    // Floating pixel damage number
    this.texts.push({
      x: e.x + (Math.random() - 0.5) * 14,
      y: e.y - e.radius - 8,
      vy: isCrit ? -66 : -44,
      text: blocked ? `BLOCK ${dmg}` : isCrit ? `${dmg}!` : `${dmg}`,
      color: blocked ? '#38bdf8' : isBurn ? '#fb923c' : isCrit ? '#fde047' : '#f8fafc',
      life: isCrit ? 0.65 : 0.48,
      maxLife: isCrit ? 0.65 : 0.48,
      scale: blocked ? 0.8 : isCrit ? 1.2 : 0.92,
    });

    this.spawnBurst(e.x, e.y, isCrit ? 7 : 3, blocked ? '#38bdf8' : isBurn ? '#f97316' : isCrit ? '#fde047' : '#fca5a5', isCrit ? 150 : 95);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    // Track Bestiary / Codex kills persistently
    if (!this.meta.codexKills) this.meta.codexKills = {};
    this.meta.codexKills[e.kind] = (this.meta.codexKills[e.kind] ?? 0) + 1;

    sound.playEnemyDie();
    this.kills += 1;
    if (this.altarPhase === 'charging' && e.kind !== 'loot_goblin') {
      this.floorKills += 1;
    }

    // Volatile Elite leaves a ticking blast ring that hurts BOTH hero & nearby foes
    if (e.eliteAffix === 'volatile') {
      this.volatileBlasts.push({ x: e.x, y: e.y, radius: 92, timer: 0.72, maxTimer: 0.72, damage: Math.round(e.damage * 1.15) });
    }

    // Loot Goblin mega coin shower!
    if (e.kind === 'loot_goblin') {
      sound.playLevelUp();
      this.shakeMag = Math.max(this.shakeMag, 10);
      this.spawnRing(e.x, e.y, 12, 118, 0.52, '#fde047', 6, true);
      this.spawnBurst(e.x, e.y, 28, '#fde047', 230);
      const rewardMult = DIFFICULTIES[this.getActiveDifficulty()].rewardMult * this.getTotalGoldMultiplier();
      // Compact high-value jackpot stash instead of spamming 10+ scattered coins
      for (let g = 0; g < 3; g++) {
        this.spawnPickup(
          e.x + (g - 1) * 24,
          e.y + (g % 2 === 0 ? -8 : 10),
          'gold_lg',
          Math.max(18, Math.round(58 * rewardMult))
        );
      }
      this.spawnPickup(e.x, e.y, 'potion', 42);
      if (this.mpMode === 'solo' && Math.random() < 0.65) {
        this.grantRelicDrop('rare', 'Goblin Relic Hoard!');
      }
      this.showToast('Goblin Caught!', 'Jackpot coin shower & bonus loot!', '#fde047');
      this.pushHud();
      return;
    }
    this.combo += 1;
    this.comboTimer = 2.6;
    if (this.combo > this.bestRunCombo) this.bestRunCombo = this.combo;
    if (this.combo === 25 && !this.firedToasts.has('combo25')) {
      this.firedToasts.add('combo25');
      this.showToast('25x Combo!', 'Unstoppable milestone reached', '#fbbf24');
    }
    const comboBonus = Math.min(2, 1 + Math.floor(this.combo / 12) * 0.15);
    this.score += Math.round(e.scoreValue * comboBonus);

    // Life leech upgrade
    if (this.player.lifeLeech > 0) {
      this.leechCounter += 1;
      if (this.leechCounter >= 10) {
        this.leechCounter = 0;
        this.healPlayer(this.player.lifeLeech * 5);
      }
    }

    const isBoss = e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater';
    const burstColor =
      e.kind === 'slime' ? '#34d399'
      : e.kind === 'bat' ? '#a78bfa'
      : e.kind === 'imp' ? '#fb7185'
      : e.kind === 'scorpion' ? '#fbbf24'
      : e.kind === 'jelly' ? '#22d3ee'
      : e.kind === 'treant' ? '#4ade80'
      : e.kind === 'sporemage' ? '#e879f9'
      : e.kind === 'magma_hound' ? '#f97316'
      : e.kind === 'frost_wisp' ? '#7dd3fc'
      : e.kind === 'beetle_tank' ? '#2dd4bf'
      : e.kind === 'seraph' ? '#fde047'
      : e.kind === 'dreadlord' ? '#2dd4bf'
      : e.kind === 'drone' ? '#22d3ee'
      : e.kind === 'rift_stalker' ? '#c084fc'
      : e.kind === 'hull_breaker' ? '#fb923c'
      : e.kind === 'plasma_core' ? '#a855f7'
      : e.kind === 'solar_turret' ? '#fde047'
      : e.kind === 'star_eater' ? '#e879f9'
      : '#cbd5e1';

    // Queue juicy tumble/dissolve death animation & lingering ground decal
    const kbLen = Math.hypot(e.knockX, e.knockY);
    const dirX = kbLen > 10 ? e.knockX / kbLen : (Math.random() - 0.5) * 1.4;
    const dirY = kbLen > 10 ? e.knockY / kbLen : -0.6;
    const baseScale = isBoss ? 2.6 : e.kind === 'golem' || e.kind === 'beetle_tank' ? 2.3 : e.kind === 'knight' || e.kind === 'treant' ? 2.15 : 2.05;
    this.enemyDeathFx.push({
      kind: e.kind,
      x: e.x,
      y: e.y,
      vx: dirX * (isBoss ? 55 : 135),
      vy: dirY * (isBoss ? 40 : 110) - (isBoss ? 18 : 35),
      facing: e.facing,
      radius: e.radius,
      scale: baseScale,
      life: isBoss ? 1.05 : 0.48,
      maxLife: isBoss ? 1.05 : 0.48,
      rot: 0,
      rotVel: (dirX >= 0 ? 1 : -1) * (isBoss ? 0.55 : 4.2 + Math.random() * 2.5),
      color: burstColor,
      isBoss,
      flashInterval: 0.1,
    });
    if (this.floorDecals.length > 36) this.floorDecals.shift();
    this.floorDecals.push({
      x: e.x,
      y: e.y + 8,
      radius: isBoss ? 34 : e.radius * 0.95,
      color: isBoss ? '#fde047' : burstColor,
      life: isBoss ? 12 : 5.5,
      maxLife: isBoss ? 12 : 5.5,
      kind: e.kind === 'slime' || e.kind === 'jelly' ? 'splat' : e.kind === 'magma_hound' || e.kind === 'bomber' || e.kind === 'golem' ? 'scorch' : isBoss ? 'soul' : 'bone',
    });

    this.spawnBurst(e.x, e.y, isBoss ? 36 : 12, burstColor, isBoss ? 250 : 155);
    this.spawnRing(e.x, e.y, 6, isBoss ? 145 : 34, isBoss ? 0.58 : 0.24, burstColor, isBoss ? 5 : 2, true);

    // Drop XP gem(s)
    if (isBoss) {
      this.hitStop = 0.12;
      this.shakeMag = Math.max(this.shakeMag, 14);
      this.bossDeathTimer = 0.95;
      this.bossDeathPulseTick = 0.16;
      this.bossDeathPos = { x: e.x, y: e.y, color: burstColor };
      this.recordBountyProgress({ bosses: 1 });
      if (this.mpMode === 'solo' && (this.isCurrentRoundBossRound() || Math.random() < 0.72)) {
        const dropTier: RelicRarity | undefined =
          this.floor >= 12 ? (Math.random() < 0.35 ? 'mythic' : 'epic') : this.floor >= 5 ? 'rare' : undefined;
        this.grantRelicDrop(
          dropTier,
          e.kind === 'star_eater' ? 'Eclipse Sovereign Relic Drop!' : e.kind === 'dreadlord' ? 'Leviathan Relic Drop!' : 'Warden Relic Drop!'
        );
      }
      // Clean consolidated boss reward bundle (1 massive XP gem + 1 rich gold stash + 1 potion)
      const rewardMult = DIFFICULTIES[this.getActiveDifficulty()].rewardMult * this.getTotalGoldMultiplier();
      this.spawnPickup(e.x - 20, e.y, 'xp_lg', Math.max(40, Math.round(e.xpValue)));
      this.spawnPickup(e.x + 20, e.y, 'gold_lg', Math.max(25, Math.round(114 * rewardMult)));
      this.spawnPickup(e.x, e.y + 12, 'potion', 45);
      this.pushHud();
      return;
    }

    // Space Plasma Core splits into 2 mini drones on shatter!
    if (e.kind === 'plasma_core' && this.enemies.length < 34) {
      for (const side of [-1, 1]) {
        const d = this.spawnEnemy('drone', e.x + side * 22, e.y);
        d.maxHp = Math.max(24, Math.round(d.maxHp * 0.58));
        d.hp = d.maxHp;
        d.knockX = side * 120;
        d.knockY = (Math.random() - 0.5) * 70;
      }
      this.spawnRing(e.x, e.y, 10, 54, 0.3, '#a855f7', 3, true);
    }

    const gemKind = e.xpValue >= 28 ? 'xp_lg' : e.xpValue >= 16 ? 'xp_md' : 'xp_sm';
    this.spawnPickup(e.x, e.y, gemKind, e.xpValue);

    // Consolidated, clutter-free enemy drops (fewer coins with proportionally higher value!)
    if (Math.random() < (e.eliteAffix ? 1 : e.goldChance * 0.42)) {
      const greedMult = this.getTotalGoldMultiplier();
      const diffMult = DIFFICULTIES[this.getActiveDifficulty()].rewardMult;
      const mutMult = this.getMutatorRewardMult();
      const isBigDrop = Boolean(e.eliteAffix) || (getFloorTheme(this.themeFloor).realm === 3 && Math.random() < 0.3);
      const baseVal = (isBigDrop ? 14 + this.floor * 2.6 : 5 + this.floor * 1.35) * greedMult * diffMult * mutMult;
      this.spawnPickup(e.x + 8, e.y + 4, isBigDrop ? 'gold_lg' : 'gold', Math.max(2, Math.round(baseVal)));
    }
    if (Math.random() < 0.032) {
      this.spawnPickup(e.x - 8, e.y + 4, 'potion', 32);
    }

    // Grant instant MLBB-style Skill Boost point on elimination milestones without interrupting combat
    this.slayBoostCount += 1;
    if (this.slayBoostCount >= this.slayBoostTarget && this.state === 'PLAYING') {
      this.slayBoostCount = 0;
      this.slayBoostStep += 1;
      this.slayBoostTarget = 10 + this.slayBoostStep * 3;
      sound.playChest();
      this.grantSkillPoint('Kill Milestone!');
      this.pushHud();
    }
  }

  private openMysteryBox(prop: PropEntity) {
    prop.opened = true;
    sound.playLevelUp();
    this.spawnRing(prop.x, prop.y, 12, 84, 0.45, '#c084fc', 5, true);
    this.spawnBurst(prop.x, prop.y, 20, '#fde047', 175);

    const pool: MysteryChoice[] = [
      {
        id: 'relic_tome',
        title: 'Mythic Relic Tome',
        subtitle: 'Instantly grants +1 rank to a random weapon or skill',
        accent: '#fbbf24',
        icon: 'sword',
      },
      {
        id: 'bloodfury',
        title: 'Bloodfury Elixir',
        subtitle: '+14% Damage, 15s Frenzy speed & reset all skill cooldowns',
        accent: '#f43f5e',
        icon: 'flame',
      },
      {
        id: 'sanctum_heal',
        title: 'Sanctum Blessing',
        subtitle: 'Full HP restore, +20 Max HP & 3s Divine Invulnerability',
        accent: '#34d399',
        icon: 'heart',
      },
      {
        id: 'treasure_hoard',
        title: 'Royal Treasure Hoard',
        subtitle: '+45 Gold, massive XP surge & magnetize every gem on map',
        accent: '#fde047',
        icon: 'gold',
      },
      {
        id: 'arcane_surge',
        title: 'Arcane Overcharge',
        subtitle: '-12% cooldowns on all 4 skills & unleash shockwave blast',
        accent: '#38bdf8',
        icon: 'bolt',
      },
      {
        id: 'guardian_runes',
        title: 'Vanguard Crest',
        subtitle: '+2 Armor, +8% Crit Chance & +8% Movement Speed',
        accent: '#c084fc',
        icon: 'shield',
      },
    ];

    this.mysteryChoices = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    this.state = 'MYSTERY_BOX';
    this.pushHud();
  }

  private activateShrine(prop: PropEntity) {
    prop.opened = true;
    sound.playLevelUp();
    if (prop.kind === 'shrine_frenzy') {
      this.frenzyTimer = 8.5;
      this.spawnRing(prop.x, prop.y, 10, 88, 0.45, '#f97316', 5, true);
      this.showToast('Frenzy Shrine', '+55% Attack Speed for 8.5s', '#fb923c');
    } else if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
      this.healPlayer(32);
      this.netClient?.sendSelfHeal(32);
      this.spawnRing(prop.x, prop.y, 10, 96, 0.45, '#38bdf8', 5, true);
      this.showToast('Mend Rune!', '+32 HP Restored', '#38bdf8');
    } else {
      for (const pk of this.pickups) {
        pk.magnetized = true;
      }
      this.spawnRing(prop.x, prop.y, 10, 120, 0.5, '#38bdf8', 5, true);
      this.showToast('Soul Shrine', 'Every gem & coin pulled to you!', '#7dd3fc');
    }
    this.pushHud();
  }

  private showToast(title: string, subtitle: string, color: string) {
    this.toast = { title, subtitle, color, id: this.nextToastId++, timer: 1.9 };
  }

  private damagePlayer(rawAmount: number, cause: string) {
    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') return;
    const p = this.player;
    if (p.invulnTimer > 0 || this.state !== 'PLAYING' || this.mpDown || this.mpEliminated) return;
    const dmg = Math.max(3, Math.round(rawAmount - p.armor));
    // Active [V] Shield absorbs incoming hits first, then energy shield
    let remaining = dmg;
    if (this.tempShieldHp > 0 && remaining > 0) {
      const absorbed = Math.min(this.tempShieldHp, remaining);
      this.tempShieldHp -= absorbed;
      if (this.tempShieldHp <= 0) this.tempShieldTimer = 0;
      remaining -= absorbed;
      this.spawnRing(p.x, p.y, 10, 46, 0.24, '#38bdf8', 3.5);
      if (absorbed > 0) {
        this.texts.push({
          x: p.x,
          y: p.y - 36,
          vy: -44,
          text: `GUARD -${absorbed}`,
          color: '#38bdf8',
          life: 0.55,
          maxLife: 0.55,
          scale: 0.95,
        });
      }
    }
    if (this.energyShield > 0 && remaining > 0) {
      const absorbed = Math.min(this.energyShield, remaining);
      this.energyShield -= absorbed;
      remaining -= absorbed;
      this.spawnRing(p.x, p.y, 10, 42, 0.22, '#67e8f9', 3);
      if (absorbed > 0) {
        this.texts.push({
          x: p.x,
          y: p.y - 34,
          vy: -44,
          text: `SHIELD -${absorbed}`,
          color: '#67e8f9',
          life: 0.55,
          maxLife: 0.55,
          scale: 0.95,
        });
      }
    }
    p.hp -= remaining;
    p.invulnTimer = 0.65;
    p.hurtTimer = 0.26;
    this.shakeMag = Math.max(this.shakeMag, remaining > 0 ? 8 : 4);
    this.hitStop = remaining > 0 ? 0.04 : 0.02;
    this.lastRunCause = cause;
    sound.playHurt();

    if (remaining > 0) {
      this.texts.push({
        x: p.x,
        y: p.y - 24,
        vy: -52,
        text: `-${remaining}`,
        color: '#f43f5e',
        life: 0.65,
        maxLife: 0.65,
        scale: 1.15,
      });
      this.spawnBurst(p.x, p.y, 10, '#f43f5e', 140);
    }

    if (p.hp <= 0) {
      // Phoenix Core auto-revive booster
      if (this.hasReviveFeather && this.mpMode === 'solo') {
        this.hasReviveFeather = false;
        p.hp = Math.round(p.maxHp * 0.5);
        p.invulnTimer = 2.4;
        this.shakeMag = 14;
        sound.playLevelUp();
        this.spawnRing(p.x, p.y, 12, 180, 0.6, '#fde047', 6, true);
        this.spawnBurst(p.x, p.y, 32, '#fb7185', 260);
        for (const e of this.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d <= 200) {
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            e.knockX += Math.cos(ang) * 420;
            e.knockY += Math.sin(ang) * 420;
          }
        }
        this.showToast('Phoenix Core!', 'Revived at 50% HP!', '#fde047');
        this.pushHud();
        return;
      }

      p.hp = 0;
      p.animState = 'death';
      p.deathTimer = 0;
      if (this.mpMode === 'coop') {
        const allyUp = this.getAllyRemotes().some((a) => a.alive && !a.downed && !a.eliminated);
        if (allyUp) {
          this.mpDown = true;
          this.downedBleedout = 3.0;
          this.netClient?.sendCoopDown();
          this.showToast('KNOCKED DOWN!', 'Teammate has 3s to hold Revive near you!', '#f43f5e');
        } else {
          this.mpDown = true;
          this.mpEliminated = true;
          this.downedBleedout = 0;
          this.netClient?.sendCoopDown();
        }
        this.pushHud();
      } else if (!this.playerDying) {
        // Launch dramatic slow-motion hero death animation before Game Over screen
        this.playerDying = true;
        this.playerDeathSeq = 0;
        this.deathFlashAlpha = 0.72;
        this.shakeMag = 16;
        sound.playHeroCollapse();
        this.spawnRing(p.x, p.y, 8, 155, 0.85, '#f43f5e', 6, true);
        this.spawnRing(p.x, p.y, 4, 96, 1.05, '#fde047', 3, false);
        this.spawnBurst(p.x, p.y, 26, '#f43f5e', 210);
        this.spawnBurst(p.x, p.y, 16, '#c084fc', 145);
        this.pushHud();
      }
    }
  }

  private healPlayer(amount: number) {
    const p = this.player;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const gained = Math.round(p.hp - before);
    if (gained > 0) {
      this.texts.push({
        x: p.x,
        y: p.y - 22,
        vy: -42,
        text: `+${gained}`,
        color: '#4ade80',
        life: 0.6,
        maxLife: 0.6,
        scale: 1.0,
      });
    }
  }

  private hitCratesInRadius(x: number, y: number, r: number, dmg: number) {
    for (const prop of this.props) {
      if (prop.kind !== 'crate' || prop.hp <= 0) continue;
      if (Math.hypot(prop.x - x, prop.y - y) <= r + prop.radius) {
        prop.hp -= dmg;
        prop.hurtTimer = 0.14;
        this.spawnBurst(prop.x, prop.y, 5, '#c48547', 110);
        if (prop.hp <= 0) {
          sound.playEnemyDie();
          if (Math.random() < 0.35) {
            this.spawnPickup(prop.x, prop.y, 'potion', 32);
          } else if (Math.random() < 0.55) {
            this.spawnPickup(prop.x, prop.y, 'gold', Math.round(12 * this.getTotalGoldMultiplier()));
          } else {
            this.spawnPickup(prop.x, prop.y, 'xp_md', 24);
          }
        }
      }
    }
  }

  private openChest(prop: PropEntity) {
    prop.opened = true;
    sound.playChest();
    this.spawnRing(prop.x, prop.y, 10, 62, 0.35, '#fde047', 3);
    this.spawnBurst(prop.x, prop.y, 14, '#fde047', 150);
    const greedMult = this.getTotalGoldMultiplier();
    this.spawnPickup(
      prop.x - 10,
      prop.y,
      'gold_lg',
      Math.round((38 + this.floor * 11) * greedMult)
    );
    this.spawnPickup(prop.x + 12, prop.y + 4, 'xp_lg', 32 + this.floor * 6);
    if (this.player.hp < this.player.maxHp * 0.8) {
      this.spawnPickup(prop.x, prop.y - 10, 'potion', 36);
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      // Space Gravity Wells bend nearby projectiles smoothly!
      for (const hz of this.hazards) {
        if (hz.kind === 'gravity_well') {
          const gdx = hz.x - pr.x;
          const gdy = hz.y - pr.y;
          const gdist = Math.hypot(gdx, gdy);
          if (gdist > 8 && gdist < hz.radius * 2.1) {
            const pull = (1 - gdist / (hz.radius * 2.1)) * 520 * dt;
            pr.vx += (gdx / gdist) * pull;
            pr.vy += (gdy / gdist) * pull;
            pr.angle = Math.atan2(pr.vy, pr.vx);
          }
        }
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0 || pr.x < WALL_PAD || pr.x > ARENA_W - WALL_PAD || pr.y < WALL_PAD || pr.y > ARENA_H - WALL_PAD) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check solid pillars & tactical cover obstacles
      let hitWall = false;
      for (const prop of this.props) {
        if ((prop.kind === 'pillar' || prop.kind === 'cover') && Math.hypot(pr.x - prop.x, pr.y - prop.y) < prop.radius + pr.radius - 2) {
          hitWall = true;
          this.spawnBurst(pr.x, pr.y, 4, prop.kind === 'cover' ? '#94a3b8' : pr.color, 75);
          break;
        }
        if (pr.fromPlayer && prop.kind === 'crate' && prop.hp > 0 && Math.hypot(pr.x - prop.x, pr.y - prop.y) < prop.radius + pr.radius) {
          this.hitCratesInRadius(pr.x, pr.y, 18, pr.damage);
          if (pr.pierce <= 0) {
            hitWall = true;
            break;
          }
          pr.pierce -= 1;
        }
      }
      if (hitWall) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let remove = false;
        if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') {
          for (const opp of this.getHostileRemotes()) {
            const pvpKey = -(100 + opp.slot);
            if (!opp.alive || opp.downed || opp.eliminated || pr.hitIds.has(pvpKey)) continue;
            if (Math.hypot(pr.x - opp.x, pr.y - opp.y) <= pr.radius + 16) {
              pr.hitIds.add(pvpKey);
              this.sendPvpStrike(pr.damage, pr.angle, 95, pr.isCrit, opp);
              if (pr.pierce <= 0) {
                remove = true;
                break;
              }
              pr.pierce -= 1;
            }
          }
        }
        if (!remove) {
          for (const e of this.enemies) {
            if (pr.hitIds.has(e.id)) continue;
            if (Math.hypot(pr.x - e.x, pr.y - e.y) <= pr.radius + e.radius) {
              pr.hitIds.add(e.id);
              this.damageEnemy(
                e,
                pr.damage,
                pr.angle,
                95,
                pr.isCrit,
                false,
                pr.kind === 'ember' ? 'fire' : pr.kind === 'shard' ? 'frost' : pr.kind === 'dagger' ? 'poison' : undefined
              );
              if (pr.pierce <= 0) {
                remove = true;
                break;
              }
              pr.pierce -= 1;
            }
          }
        }
        if (remove) this.projectiles.splice(i, 1);
      } else if (!pr.hitIds.has(-1001)) {
        if (Math.hypot(pr.x - p.x, pr.y - p.y) <= pr.radius + p.radius - 2) {
          this.damagePlayer(pr.damage, 'Struck by dark magic');
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updatePickups(dt: number) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life += dt;
      pk.vx *= Math.exp(-6 * dt);
      pk.vy *= Math.exp(-6 * dt);
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist < p.magnetRadius) pk.magnetized = true;
      if (pk.magnetized) {
        const pull = 390;
        pk.vx = (dx / dist) * pull;
        pk.vy = (dy / dist) * pull;
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      if (dist < p.radius + 14) {
        if (pk.kind === 'gold' || pk.kind === 'gold_lg') {
          this.coinStreak = Math.min(10, this.coinStreak + 1);
          this.coinStreakTimer = 3.2;
          const mult = 1 + Math.max(0, this.coinStreak - 1) * 0.1;
          const gained = Math.max(1, Math.round(pk.value * mult));
          this.runGold += gained;
          this.score += gained * 2;
          sound.playPickup('gold');
          const inSpace = getFloorTheme(this.themeFloor).realm === 3;
          if (pk.kind === 'gold_lg' || this.coinStreak >= 3) {
            this.texts.push({
              x: pk.x,
              y: pk.y - 16,
              vy: -36,
              text: this.coinStreak >= 2 ? `+${gained}${inSpace ? 'c' : 'g'} x${mult.toFixed(1)}` : `+${gained}${inSpace ? 'c' : 'g'}`,
              color: inSpace ? '#67e8f9' : '#fde047',
              life: 0.65,
              maxLife: 0.65,
              scale: pk.kind === 'gold_lg' ? 1.05 : 0.85,
            });
          }
        } else if (pk.kind === 'potion') {
          this.healPlayer(pk.value);
          sound.playPickup('potion');
        } else {
          this.gainXp(pk.value);
          sound.playPickup('xp');
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private gainXp(amount: number) {
    const p = this.player;
    p.xp += this.hasXpSurge ? Math.round(amount * 1.5) : amount;
    let leveled = false;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = Math.round(p.xpToNext * 1.32 + 24);
      p.maxHp += 8;
      p.damage += 2;
      this.healPlayer(14);
      leveled = true;
      this.grantSkillPoint(`Level ${p.level}!`);
    }
    if (leveled) {
      sound.playLevelUp();
      this.spawnRing(p.x, p.y, 12, 68, 0.35, '#fbbf24', 3);
      this.texts.push({
        x: p.x,
        y: p.y - 30,
        vy: -44,
        text: `LEVEL ${p.level}! +1 SKILL`,
        color: '#fde047',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.15,
      });
      this.pushHud();
    }
  }

  private rollUpgradeChoices(): Array<{ def: (typeof UPGRADE_CATALOG)[number]; nextLevel: number }> {
    const cls = HERO_CLASSES[this.meta.selectedClass];
    const pool = UPGRADE_CATALOG.filter((u) => (this.upgradeLevels.get(u.id) ?? 0) < u.maxLevel);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3).map((def) => {
      const nextLevel = (this.upgradeLevels.get(def.id) ?? 0) + 1;
      if (def.id === 'tempest_coil') {
        return { def: { ...def, name: `${cls.skill2Name}+`, description: (lvl: number) => `Boosts [Q] ${cls.skill2Name}: +28% power & shorter CD (Lv ${lvl})` }, nextLevel };
      }
      if (def.id === 'sanctuary_ward') {
        return { def: { ...def, name: `${cls.skill3Name}+`, description: (lvl: number) => `Boosts [F] ${cls.skill3Name}: +5% heal, wider ward & push (Lv ${lvl})` }, nextLevel };
      }
      if (def.id === 'glacier_core') {
        return { def: { ...def, name: `${cls.skill4Name}+`, description: (lvl: number) => `Boosts [C] ${cls.skill4Name}: +30% power & stronger effect (Lv ${lvl})` }, nextLevel };
      }
      return { def, nextLevel };
    });
  }

  private applyUpgrade(id: string) {
    const next = (this.upgradeLevels.get(id) ?? 0) + 1;
    this.upgradeLevels.set(id, next);
    const p = this.player;
    switch (id) {
      case 'blade_fury':
        p.damage *= 1.22;
        p.attackRange *= 1.12;
        break;
      case 'quick_volley':
        p.attackCooldown = Math.max(0.2, p.attackCooldown * 0.84);
        break;
      case 'vital_heart':
        p.maxHp += 28;
        this.healPlayer(Math.round(p.maxHp * 0.35));
        break;
      case 'swift_boots':
        p.moveSpeed *= 1.13;
        p.dashCooldown = Math.max(0.75, p.dashCooldown * 0.86);
        this.jetpackMaxFuel += 12;
        this.jetpackFuel = Math.min(this.jetpackMaxFuel, this.jetpackFuel + 12);
        break;
      case 'iron_guard':
        p.armor += 3;
        p.maxHp += 12;
        p.hp += 12;
        break;
      case 'crit_tome':
        p.critChance = Math.min(0.75, p.critChance + 0.1);
        break;
      case 'magnet_relic':
        p.magnetRadius *= 1.42;
        break;
      case 'life_leech':
        p.lifeLeech += 1;
        p.regenPerSec += 0.9;
        break;
      case 'tempest_coil':
        p.skill2Cooldown = Math.max(4.0, p.skill2Cooldown * 0.88);
        p.skill2Timer = Math.min(p.skill2Timer, 0.2);
        break;
      case 'sanctuary_ward':
        p.skill3Cooldown = Math.max(5.5, p.skill3Cooldown * 0.9);
        p.skill3Timer = Math.min(p.skill3Timer, 0.2);
        break;
      case 'glacier_core':
        p.skill4Cooldown = Math.max(4.5, p.skill4Cooldown * 0.88);
        p.skill4Timer = Math.min(p.skill4Timer, 0.2);
        break;
      case 'valor_surge':
        p.skillCooldown = Math.max(2.5, p.skillCooldown * 0.85);
        p.skill2Cooldown = Math.max(3.5, p.skill2Cooldown * 0.85);
        p.skill3Cooldown = Math.max(4.5, p.skill3Cooldown * 0.85);
        p.skill4Cooldown = Math.max(4.0, p.skill4Cooldown * 0.85);
        break;
      default:
        break;
    }
  }

  private checkAltarInteraction() {
    if (this.state !== 'PLAYING' || this.altarPhase !== 'portal' || this.ascending) return;
    if (this.portalOpeningTimer >= 0 && this.portalOpeningTimer < 0.35) return;
    if (Math.hypot(this.player.x - this.altarX, this.player.y - this.altarY) < 48) {
      this.ascending = true;
      this.ascendTimer = 0;
      sound.playAscend();
    }
  }

  private completeAscend() {
    if (this.state !== 'PLAYING') return;
    this.ascending = false;
    this.ascendTimer = 0;

    // Campaign Mode: entering the unlocked stairwell completes the stage once with 1-3 Stars
    if (this.meta.selectedMode === 'campaign') {
      this.altarPhase = 'charging';
      const stage = getStageDef(this.meta.selectedStage);
      let stars = 1;
      if (this.player.hp / Math.max(1, this.player.maxHp) >= 0.5) stars += 1;
      if (this.timeSeconds <= stage.parTimeSec || this.bestRunCombo >= 15) stars += 1;
      const diffMult = DIFFICULTIES[this.getActiveDifficulty()].rewardMult;
      const mutMult = this.getMutatorRewardMult();
      const bonusGold = Math.round(stage.bonusGold * diffMult * mutMult * (0.75 + stars * 0.25) * (1 + this.meta.prestigeLevel * 0.2));

      this.stageStarsEarned = stars;
      this.stageBonusGold = bonusGold;
      this.score += Math.round((500 * stage.id + stars * 200) * diffMult * mutMult);

      const prevStars = this.meta.stageStars[stage.id] ?? 0;
      if (stars > prevStars) this.meta.stageStars[stage.id] = stars;

      this.nextStageUnlocked = false;
      if (stage.realm === 3) {
        if (stage.id >= (this.meta.realm3UnlockedStage || 37) && stage.id < 54) {
          this.meta.realm3UnlockedStage = stage.id + 1;
          this.nextStageUnlocked = true;
        }
        if (stage.id === 37 && !this.meta.unlockedHeroes.includes('starweaver')) {
          this.meta.unlockedHeroes = [...this.meta.unlockedHeroes, 'starweaver'];
          this.showToast('Starweaver Unlocked!', 'New Space Hero ready in Heroes tab', '#67e8f9');
        }
      } else if (stage.realm === 2) {
        if (stage.id >= this.meta.realm2UnlockedStage && stage.id < 36) {
          this.meta.realm2UnlockedStage = stage.id + 1;
          this.nextStageUnlocked = true;
        }
      } else if (stage.id >= this.meta.unlockedStage && stage.id < 18) {
        this.meta.unlockedStage = stage.id + 1;
        this.nextStageUnlocked = true;
      }

      this.meta.gold += this.runGold + bonusGold;
      this.meta.totalRuns += 1;
      this.meta.totalKills += this.kills;
      this.recordBountyProgress({ runs: 1, kills: this.kills, stages: 1 });
      this.addClassMasteryXp(24 + this.kills * 2 + stage.id * 16);
      if (!this.lastDropRelic && (Math.random() < 0.55 || stage.id % 3 === 0)) {
        this.grantRelicDrop(stage.id >= 12 ? (Math.random() < 0.35 ? 'epic' : 'rare') : undefined, 'Stage Clear Relic!');
      }

      this.isNewBestScore = this.score > this.meta.bestScore;
      this.isNewBestFloor = stage.id > this.meta.bestFloor;
      if (this.isNewBestScore) this.meta.bestScore = this.score;
      if (this.isNewBestFloor) this.meta.bestFloor = stage.id;
      if (this.kills > this.meta.bestKills) this.meta.bestKills = this.kills;
      if (this.bestRunCombo > this.meta.bestCombo) this.meta.bestCombo = this.bestRunCombo;
      if (this.timeSeconds > this.meta.bestTime) this.meta.bestTime = this.timeSeconds;
      if (this.meta.difficulty !== 'normal' && stage.id > this.meta.veteranBestFloor) {
        this.meta.veteranBestFloor = stage.id;
      }
      if (stage.id > (this.meta.classBestFloor[this.meta.selectedClass] ?? 1)) {
        this.meta.classBestFloor[this.meta.selectedClass] = stage.id;
      }
      this.syncMilestoneSkins();
      saveMeta(this.meta);
      sound.playAscend();
      this.state = 'STAGE_CLEAR';
      this.pushHud();
      return;
    }

    // Endless Tower & Daily Challenge Mode: climb to next floor
    this.floor += 1;
    const dailyBaseTheme = this.meta.selectedMode === 'daily' ? getDailyChallengeDef().mapTheme : this.meta.selectedMap;
    this.themeFloor = dailyBaseTheme > 0 ? dailyBaseTheme + (this.floor - 1) : this.floor;
    this.mapLayout = getFloorTheme(this.themeFloor).defaultLayout;
    this.floorKills = 0;
    this.floorKillsTarget = 16 + this.floor * 5;
    this.altarPhase = 'charging';
    this.score += Math.round(250 * this.floor * this.getMutatorRewardMult());
    this.recordBountyProgress({ stages: 1 });
    this.addClassMasteryXp(18 + this.floor * 8);
    if (this.floor % 3 === 0) {
      this.grantRelicDrop(this.floor >= 9 ? 'epic' : 'rare', 'Floor Ascent Relic!');
    }

    this.player.x = ARENA_W / 2;
    this.player.y = ARENA_H - WALL_PAD - 115;
    this.healPlayer(Math.round(this.player.maxHp * 0.3));
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.setupFloorProps();
    this.cachedThemeKey = '';
    this.floorBannerTimer = 1.6;
    this.spawnRing(this.player.x, this.player.y, 12, 95, 0.5, getFloorTheme(this.themeFloor).accent, 4);
    for (let i = 0; i < 4; i++) {
      this.spawnWaveEnemy();
    }
    this.pushHud();
  }

  private finishRun() {
    if (this.state === 'GAME_OVER' || this.state === 'STAGE_CLEAR') return;
    this.state = 'GAME_OVER';
    sound.playGameOver();

    this.meta.gold += this.runGold;
    this.meta.totalRuns += 1;
    this.meta.totalKills += this.kills;
    this.recordBountyProgress({ runs: 1, kills: this.kills });
    this.addClassMasteryXp(12 + this.kills * 2 + this.floor * 12);

    if (this.meta.selectedMode === 'daily') {
      const today = getTodayDateKey();
      if (this.meta.dailyChallengeBestDate !== today || this.score > this.meta.dailyChallengeBestScore) {
        this.meta.dailyChallengeBestDate = today;
        this.meta.dailyChallengeBestScore = this.score;
      }
    }

    this.isNewBestScore = this.score > this.meta.bestScore;
    this.isNewBestFloor = this.floor > this.meta.bestFloor;
    if (this.isNewBestScore) this.meta.bestScore = this.score;
    if (this.isNewBestFloor) this.meta.bestFloor = this.floor;
    if (this.kills > this.meta.bestKills) this.meta.bestKills = this.kills;
    if (this.bestRunCombo > this.meta.bestCombo) this.meta.bestCombo = this.bestRunCombo;
    if (this.timeSeconds > this.meta.bestTime) this.meta.bestTime = this.timeSeconds;
    if (this.getActiveDifficulty() !== 'normal' && this.floor > this.meta.veteranBestFloor) {
      this.meta.veteranBestFloor = this.floor;
    }
    if (this.floor > (this.meta.classBestFloor[this.meta.selectedClass] ?? 1)) {
      this.meta.classBestFloor[this.meta.selectedClass] = this.floor;
    }
    this.syncMilestoneSkins();
    saveMeta(this.meta);
    this.pushHud();
  }

  private spawnPickup(x: number, y: number, kind: PickupEntity['kind'], value: number) {
    const isGold = kind === 'gold' || kind === 'gold_lg';
    const isXp = kind === 'xp_sm' || kind === 'xp_md' || kind === 'xp_lg';

    // Smart auto-merge: combine nearby same-type pickups so the arena stays crisp & readable
    if (isGold || isXp) {
      for (const existing of this.pickups) {
        if (existing.magnetized) continue;
        const sameGroup = isGold
          ? existing.kind === 'gold' || existing.kind === 'gold_lg'
          : existing.kind === 'xp_sm' || existing.kind === 'xp_md' || existing.kind === 'xp_lg';
        if (sameGroup && Math.hypot(existing.x - x, existing.y - y) <= 56) {
          existing.value += value;
          if (isGold && existing.value >= 14) existing.kind = 'gold_lg';
          if (isXp) {
            existing.kind = existing.value >= 30 ? 'xp_lg' : existing.value >= 16 ? 'xp_md' : 'xp_sm';
          }
          return;
        }
      }
      // Hard screen clutter cap — if 20+ pickups already sit on screen, fold into nearest matching one
      if (this.pickups.length >= 20) {
        let best: PickupEntity | null = null;
        let bestD = Infinity;
        for (const existing of this.pickups) {
          const sameGroup = isGold
            ? existing.kind === 'gold' || existing.kind === 'gold_lg'
            : existing.kind === 'xp_sm' || existing.kind === 'xp_md' || existing.kind === 'xp_lg';
          if (!sameGroup) continue;
          const d = Math.hypot(existing.x - x, existing.y - y);
          if (d < bestD) {
            bestD = d;
            best = existing;
          }
        }
        if (best) {
          best.value += value;
          if (isGold && best.value >= 14) best.kind = 'gold_lg';
          if (isXp) best.kind = best.value >= 30 ? 'xp_lg' : best.value >= 16 ? 'xp_md' : 'xp_sm';
          return;
        }
      }
    }

    const ang = Math.random() * Math.PI * 2;
    const spd = 28 + Math.random() * 44;
    this.pickups.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      kind,
      value,
      life: 0,
      bobOffset: Math.random() * Math.PI * 2,
      magnetized: false,
    });
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed: number) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        z: 4 + Math.random() * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 45 + Math.random() * 80,
        size: Math.random() > 0.5 ? 4 : 3,
        color,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.53,
        gravity: 240,
        fade: true,
      });
    }
  }

  private spawnDustBurst(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 6,
        z: 1,
        vx: (Math.random() - 0.5) * 45,
        vy: -12 - Math.random() * 20,
        vz: 18,
        size: Math.random() > 0.5 ? 4 : 3,
        color,
        life: 0.22 + Math.random() * 0.16,
        maxLife: 0.38,
        gravity: 40,
        fade: true,
      });
    }
  }

  private spawnRing(
    x: number,
    y: number,
    radius: number,
    maxRadius: number,
    life: number,
    color: string,
    lineWidth: number,
    fill = false
  ) {
    this.rings.push({ x, y, radius, maxRadius, life, maxLife: life, color, lineWidth, fill });
  }

  private spawnLightningArc(x1: number, y1: number, x2: number, y2: number, color: string) {
    const pts = [{ x: x1, y: y1 }];
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 26,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightning.push({ points: pts, life: 0.18, maxLife: 0.18, color });
  }

  private updateEffects(dt: number) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
      else r.radius = r.maxRadius * (1 - r.life / r.maxLife);
    }
    for (let i = this.lightning.length - 1; i >= 0; i--) {
      this.lightning[i].life -= dt;
      if (this.lightning[i].life <= 0) this.lightning.splice(i, 1);
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vz -= pt.gravity * dt;
      pt.z = Math.max(0, pt.z + pt.vz * dt);
      pt.vx *= Math.exp(-3 * dt);
      pt.vy *= Math.exp(-3 * dt);
    }
  }

  private updateFloatingText(dt: number) {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-4 * dt);
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  private triggerPortalGateOpen(titleOverride?: string) {
    this.altarPhase = 'portal';
    this.portalOpeningTimer = 0;
    this.portalOpenComplete = false;
    sound.playGateOpen();
    this.shakeMag = Math.max(this.shakeMag, 9);
    const theme = getFloorTheme(this.themeFloor);
    const gateColor = theme.realm === 3 ? '#e879f9' : theme.realm === 2 ? '#2dd4bf' : '#fde047';
    this.spawnRing(this.altarX, this.altarY, 16, 118, 0.72, gateColor, 5, true);
    this.spawnRing(this.altarX, this.altarY, 8, 72, 0.5, '#fef08a', 3, false);
    this.spawnBurst(this.altarX, this.altarY, 26, gateColor, 175);
    this.showToast(
      titleOverride ?? 'Gate Opening!',
      theme.realm === 3 ? 'Enter the Eclipse Gate to clear' : theme.realm === 2 ? 'Enter the Shattered Gate to clear' : 'Ascend through the open stairs',
      gateColor
    );
  }

  private updateDeathFx(dt: number) {
    for (let i = this.enemyDeathFx.length - 1; i >= 0; i--) {
      const fx = this.enemyDeathFx[i];
      fx.life -= dt;
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      fx.vx *= Math.exp(-5.2 * dt);
      fx.vy *= Math.exp(-4.2 * dt);
      fx.rot += fx.rotVel * dt;
      fx.rotVel *= Math.exp(-3.5 * dt);
      if (fx.life < fx.maxLife * 0.6 && Math.random() < (fx.isBoss ? 0.85 : 0.38)) {
        this.particles.push({
          x: fx.x + (Math.random() - 0.5) * fx.radius * 1.4,
          y: fx.y + (Math.random() - 0.5) * fx.radius * 0.9,
          z: 4 + Math.random() * 10,
          vx: (Math.random() - 0.5) * 32,
          vy: -22 - Math.random() * 30,
          vz: 28 + Math.random() * 40,
          size: fx.isBoss ? 4 : 3,
          color: Math.random() > 0.35 ? fx.color : '#f8fafc',
          life: 0.32 + Math.random() * 0.28,
          maxLife: 0.6,
          gravity: -18,
          fade: true,
        });
      }
      if (fx.life <= 0) {
        this.enemyDeathFx.splice(i, 1);
      }
    }

    for (let i = this.floorDecals.length - 1; i >= 0; i--) {
      this.floorDecals[i].life -= dt;
      if (this.floorDecals[i].life <= 0) {
        this.floorDecals.splice(i, 1);
      }
    }
  }

  private findNearestEnemy(x: number, y: number, maxDist: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestCrate(x: number, y: number, maxDist: number): PropEntity | null {
    let best: PropEntity | null = null;
    let bestD = maxDist;
    for (const pr of this.props) {
      if (pr.kind !== 'crate' || pr.hp <= 0) continue;
      const d = Math.hypot(pr.x - x, pr.y - y);
      if (d < bestD) {
        bestD = d;
        best = pr;
      }
    }
    return best;
  }

  private ensureFloorCache() {
    const key = `${this.themeFloor}:${this.mapLayout}`;
    if (this.cachedThemeKey === key && this.tilePatternCanvas) return;
    this.cachedThemeKey = key;
    const theme = getFloorTheme(this.themeFloor);
    const style = theme.tileStyle ?? 'stone';
    const c = document.createElement('canvas');
    c.width = ARENA_W;
    c.height = ARENA_H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;

    // Realm III (Space): leave floor & outer perimeter TRANSPARENT so open cosmos, planets & stars shine everywhere!
    if (theme.realm === 3) {
      g.clearRect(0, 0, ARENA_W, ARENA_H);
      const cx = ARENA_W / 2;
      const cy = ARENA_H / 2 + 24;
      const x0 = WALL_PAD - 8;
      const y0 = WALL_PAD - 8;
      const aw = ARENA_W - (WALL_PAD - 8) * 2;
      const ah = ARENA_H - (WALL_PAD - 8) * 2;

      // Ultra-subtle holographic flight grid
      g.strokeStyle = 'rgba(103, 232, 249, 0.065)';
      g.lineWidth = 1;
      for (let gx = x0 + 64; gx < x0 + aw; gx += 64) {
        g.beginPath();
        g.moveTo(gx, y0);
        g.lineTo(gx, y0 + ah);
        g.stroke();
      }
      for (let gy = y0 + 64; gy < y0 + ah; gy += 64) {
        g.beginPath();
        g.moveTo(x0, gy);
        g.lineTo(x0 + aw, gy);
        g.stroke();
      }

      // Faint orbital radar rings & crosshair lines
      g.strokeStyle = 'rgba(103, 232, 249, 0.14)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, 110, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 240, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(192, 132, 252, 0.11)';
      g.beginPath();
      g.arc(cx, cy, 370, 0, Math.PI * 2);
      g.stroke();

      // Layout-specific translucent cosmic lanes
      if (this.mapLayout === 'void_bridge') {
        g.strokeStyle = 'rgba(232, 121, 249, 0.28)';
        g.lineWidth = 3;
        g.strokeRect(WALL_PAD + 185, y0 + 18, ARENA_W - WALL_PAD * 2 - 370, ah - 36);
      } else if (this.mapLayout === 'star_deck') {
        g.strokeStyle = 'rgba(103, 232, 249, 0.24)';
        g.lineWidth = 3;
        g.setLineDash([12, 10]);
        g.beginPath();
        g.moveTo(cx, y0 + 36);
        g.lineTo(cx, y0 + ah - 36);
        g.moveTo(x0 + 36, cy);
        g.lineTo(x0 + aw - 36, cy);
        g.stroke();
        g.setLineDash([]);
      } else if (this.mapLayout === 'hex_sanctum') {
        g.strokeStyle = 'rgba(168, 85, 247, 0.26)';
        g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const hx = cx + Math.cos(a) * 235;
          const hy = cy + Math.sin(a) * 185;
          if (i === 0) g.moveTo(hx, hy);
          else g.lineTo(hx, hy);
        }
        g.closePath();
        g.stroke();
      }

      // Translucent plasma laser containment boundary instead of stone walls
      g.save();
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.52;
      g.lineWidth = 3;
      g.setLineDash([18, 12]);
      g.strokeRect(x0, y0, aw, ah);
      g.setLineDash([]);
      g.globalAlpha = 0.16;
      g.lineWidth = 10;
      g.strokeRect(x0, y0, aw, ah);
      g.restore();

      // Glowing corner orbital anchor nodes
      const corners: Array<[number, number]> = [
        [x0, y0],
        [x0 + aw, y0],
        [x0, y0 + ah],
        [x0 + aw, y0 + ah],
      ];
      for (const [bx, by] of corners) {
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.arc(bx, by, 10, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = theme.accent;
        g.lineWidth = 2.5;
        g.stroke();
        g.fillStyle = '#e0f2fe';
        g.beginPath();
        g.arc(bx, by, 3.5, 0, Math.PI * 2);
        g.fill();
      }

      this.tilePatternCanvas = c;
      return;
    }

    g.fillStyle = theme.wallTop;
    g.fillRect(0, 0, ARENA_W, ARENA_H);

    const cols = Math.floor((ARENA_W - WALL_PAD * 2) / TILE);
    const rows = Math.floor((ARENA_H - WALL_PAD * 2) / TILE);
    let seed = this.themeFloor * 9173 + 17;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const tx = WALL_PAD + rx * TILE;
        const ty = WALL_PAD + ry * TILE;
        const checker = (rx + ry) % 2 === 0;
        g.fillStyle = checker ? theme.floorBase : theme.floorAlt;
        g.fillRect(tx, ty, TILE, TILE);

        const r = rand();
        if (style === 'sand') {
          // Wind-swept dunes & sandstone ripples
          if ((ry + Math.floor(rx / 2)) % 2 === 0) {
            g.fillStyle = 'rgba(255, 224, 150, 0.08)';
            g.fillRect(tx, ty + 8, TILE, 4);
          }
          g.fillStyle = 'rgba(110, 74, 36, 0.35)';
          g.fillRect(tx, ty + TILE - 2, TILE, 2);
          if (r > 0.72) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 6, ty + 14, 16, 4);
            g.fillStyle = '#fde68a';
            g.fillRect(tx + 10, ty + 10, 4, 2);
          } else if (r < 0.14) {
            g.fillStyle = theme.floorCrack;
            g.fillRect(tx + 8, ty + 20, 6, 4);
            g.fillRect(tx + 20, ty + 8, 4, 3);
          }
        } else if (style === 'reef') {
          // Sunken coral flagstones & seafoam bubbles
          g.fillStyle = theme.floorCrack;
          g.fillRect(tx, ty, TILE, 2);
          g.fillRect(tx, ty, 2, TILE);
          if (r > 0.74) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 6, ty + 6, 10, 6);
            g.fillStyle = 'rgba(103, 232, 249, 0.25)';
            g.fillRect(tx + 18, ty + 18, 6, 6);
          } else if (r < 0.18) {
            g.fillStyle = 'rgba(165, 243, 252, 0.18)';
            g.fillRect(tx + 10, ty + 10, 4, 4);
            g.fillRect(tx + 18, ty + 22, 3, 3);
          }
        } else if (style === 'forest') {
          // Woodland turf, clover patches & mossy flagstones
          g.fillStyle = 'rgba(0, 0, 0, 0.12)';
          g.fillRect(tx, ty, TILE, 2);
          if (r > 0.62) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 4, ty + 6, 10, 6);
            g.fillRect(tx + 14, ty + 18, 8, 5);
          } else if (r < 0.16) {
            g.fillStyle = '#a3e635';
            g.fillRect(tx + 8, ty + 14, 3, 3);
            g.fillRect(tx + 18, ty + 10, 3, 3);
          } else if (r > 0.44 && r < 0.5) {
            g.fillStyle = '#5c4033';
            g.fillRect(tx + 4, ty + 20, 22, 3);
          }
        } else if (style === 'fungal') {
          // Bioluminescent mycelium & spore caps
          g.fillStyle = theme.floorCrack;
          g.fillRect(tx, ty, TILE, 2);
          g.fillRect(tx, ty, 2, TILE);
          if (r > 0.7) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 6, ty + 12, 18, 3);
            g.fillRect(tx + 12, ty + 6, 3, 18);
          }
          if (r > 0.84) {
            g.fillStyle = '#e879f9';
            g.fillRect(tx + 14, ty + 14, 5, 5);
            g.fillStyle = '#fae8ff';
            g.fillRect(tx + 15, ty + 15, 2, 2);
          } else if (r < 0.1) {
            g.fillStyle = '#2dd4bf';
            g.fillRect(tx + 8, ty + 20, 4, 4);
          }
        } else if (style === 'lava') {
          // Cracked obsidian basalt with glowing magma seams
          g.fillStyle = theme.floorCrack;
          g.fillRect(tx, ty, TILE, 2);
          g.fillRect(tx, ty, 2, TILE);
          if (r > 0.8) {
            g.fillStyle = '#ea580c';
            g.fillRect(tx + 6, ty + 14, 16, 3);
            g.fillRect(tx + 12, ty + 10, 3, 12);
            g.fillStyle = '#fde047';
            g.fillRect(tx + 12, ty + 14, 4, 2);
          } else if (r < 0.22) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 8, ty + 8, 8, 6);
          }
        } else if (style === 'sky') {
          // Gilded astral marble slabs & star inlays
          g.fillStyle = 'rgba(253, 230, 138, 0.12)';
          g.fillRect(tx, ty, TILE, 2);
          g.fillRect(tx, ty, 2, TILE);
          if (checker && r > 0.72) {
            g.fillStyle = '#fde68a';
            g.fillRect(tx + 14, ty + 14, 4, 4);
            g.fillStyle = 'rgba(165, 243, 252, 0.35)';
            g.fillRect(tx + 10, ty + 15, 12, 2);
            g.fillRect(tx + 15, ty + 10, 2, 12);
          } else if (r < 0.18) {
            g.fillStyle = 'rgba(255, 255, 255, 0.08)';
            g.fillRect(tx + 4, ty + 4, TILE - 8, 4);
          }
        } else if (style === 'orbital' || style === 'nebula' || style === 'asteroid' || style === 'eclipse') {
          // Realm III Space star-deck plating, hull seams & distant twinkling stars
          g.fillStyle = theme.floorCrack;
          g.fillRect(tx, ty, TILE, 1);
          g.fillRect(tx, ty, 1, TILE);
          if (style === 'nebula' && r > 0.72) {
            g.fillStyle = 'rgba(232, 121, 249, 0.16)';
            g.fillRect(tx + 4, ty + 4, TILE - 8, TILE - 8);
          } else if (style === 'eclipse' && checker && r > 0.68) {
            g.fillStyle = 'rgba(103, 232, 249, 0.12)';
            g.fillRect(tx + 8, ty + 8, TILE - 16, TILE - 16);
          } else if (style === 'asteroid' && r > 0.78) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 8, ty + 10, 12, 8);
            g.fillStyle = 'rgba(251, 146, 60, 0.25)';
            g.fillRect(tx + 12, ty + 12, 4, 4);
          }
          if (r < 0.14) {
            g.fillStyle = r < 0.04 ? '#e0f2fe' : '#a5f3fc';
            g.fillRect(tx + Math.floor(rand() * 24) + 4, ty + Math.floor(rand() * 24) + 4, 2, 2);
          }
        } else {
          // Classic Citadel stone
          g.fillStyle = theme.floorCrack;
          g.fillRect(tx, ty, TILE, 2);
          g.fillRect(tx, ty, 2, TILE);
          g.fillStyle = 'rgba(255,255,255,0.035)';
          g.fillRect(tx + 2, ty + 2, TILE - 4, 2);
          if (r > 0.78) {
            g.fillStyle = theme.mossColor;
            g.fillRect(tx + 4, ty + 4, 8, 4);
            g.fillRect(tx + 6, ty + 8, 4, 3);
          } else if (r > 0.62) {
            g.fillStyle = theme.floorCrack;
            g.fillRect(tx + 12, ty + 10, 8, 2);
            g.fillRect(tx + 16, ty + 12, 2, 6);
          } else if (r < 0.08) {
            g.fillStyle = 'rgba(255,255,255,0.05)';
            g.fillRect(tx + 8, ty + 18, 6, 4);
          }
        }
      }
    }

    // Distinct architectural floor inlay & biome basins per map layout
    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2 + 24;
    const basinColor = theme.waterOrHazardColor ?? '#0284c7';
    g.strokeStyle = theme.realm === 2 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.075)';
    g.lineWidth = 4;

    if (this.mapLayout === 'crossroads') {
      g.strokeRect(cx - 210, cy - 26, 420, 52);
      g.strokeRect(cx - 26, cy - 190, 52, 380);
    } else if (this.mapLayout === 'twin_halls') {
      g.strokeRect(cx - 230, WALL_PAD + 40, 40, ARENA_H - WALL_PAD * 2 - 80);
      g.strokeRect(cx + 190, WALL_PAD + 40, 40, ARENA_H - WALL_PAD * 2 - 80);
    } else if (this.mapLayout === 'gauntlet') {
      g.strokeRect(cx - 330, cy - 160, 660, 320);
      g.strokeRect(cx - 120, cy - 80, 240, 160);
    } else if (this.mapLayout === 'oasis_isle') {
      // Corner oasis / magma basins framing a raised central sanctum
      const pools: Array<[number, number]> = [
        [WALL_PAD + 44, WALL_PAD + 56],
        [ARENA_W - WALL_PAD - 196, WALL_PAD + 56],
        [WALL_PAD + 44, ARENA_H - WALL_PAD - 148],
        [ARENA_W - WALL_PAD - 196, ARENA_H - WALL_PAD - 148],
      ];
      for (const [px, py] of pools) {
        g.fillStyle = theme.wallTop;
        g.fillRect(px - 6, py - 6, 164, 104);
        g.fillStyle = basinColor;
        g.globalAlpha = 0.62;
        g.fillRect(px, py, 152, 92);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(px + 12, py + 14, 48, 6);
        g.fillRect(px + 86, py + 58, 36, 5);
        g.globalAlpha = 1;
        g.strokeStyle = theme.wallTrim;
        g.lineWidth = 3;
        g.strokeRect(px - 2, py - 2, 156, 96);
      }
      // Central island dais
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.45;
      g.beginPath();
      g.arc(cx, cy, 152, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 96, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    } else if (this.mapLayout === 'hex_sanctum') {
      // Hexagonal monolith ring with 6 radial ley-lines
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.34;
      g.lineWidth = 5;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const hx = cx + Math.cos(a) * 235;
        const hy = cy + Math.sin(a) * 185;
        if (i === 0) g.moveTo(hx, hy);
        else g.lineTo(hx, hy);
      }
      g.closePath();
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 48);
        g.lineTo(cx + Math.cos(a) * 235, cy + Math.sin(a) * 185);
        g.stroke();
      }
      g.fillStyle = basinColor;
      g.globalAlpha = 0.22;
      g.beginPath();
      g.arc(cx, cy, 58, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    } else if (this.mapLayout === 'spiral_bridge') {
      // Winding tide / chasm border + concentric spiral causeway
      g.fillStyle = basinColor;
      g.globalAlpha = 0.42;
      g.fillRect(WALL_PAD + 14, WALL_PAD + 26, ARENA_W - WALL_PAD * 2 - 28, ARENA_H - WALL_PAD * 2 - 42);
      g.globalAlpha = 1;
      g.fillStyle = theme.floorBase;
      g.fillRect(WALL_PAD + 64, WALL_PAD + 74, ARENA_W - WALL_PAD * 2 - 128, ARENA_H - WALL_PAD * 2 - 140);
      // Four wide wooden/stone bridge causeways across the moat
      g.fillStyle = theme.wallFace;
      g.fillRect(cx - 48, WALL_PAD + 10, 96, ARENA_H - WALL_PAD * 2 - 20);
      g.fillRect(WALL_PAD + 10, cy - 44, ARENA_W - WALL_PAD * 2 - 20, 88);
      g.fillStyle = theme.floorAlt;
      g.fillRect(WALL_PAD + 76, WALL_PAD + 84, ARENA_W - WALL_PAD * 2 - 152, ARENA_H - WALL_PAD * 2 - 160);
      g.strokeStyle = theme.wallTrim;
      g.lineWidth = 4;
      g.strokeRect(WALL_PAD + 64, WALL_PAD + 74, ARENA_W - WALL_PAD * 2 - 128, ARENA_H - WALL_PAD * 2 - 140);
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.42;
      g.beginPath();
      g.arc(cx, cy, 118, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    } else if (this.mapLayout === 'twin_bridges') {
      // Central abyss/tide channel spanned by 3 grand bridges
      g.fillStyle = basinColor;
      g.globalAlpha = 0.48;
      g.fillRect(cx - 56, WALL_PAD + 8, 112, ARENA_H - WALL_PAD * 2 - 16);
      g.globalAlpha = 1;
      g.strokeStyle = theme.wallTrim;
      g.lineWidth = 4;
      g.strokeRect(cx - 56, WALL_PAD + 8, 112, ARENA_H - WALL_PAD * 2 - 16);
      // 3 wide cross-bridges
      const bridgeYs = [WALL_PAD + 115, cy, ARENA_H - WALL_PAD - 125];
      for (const by of bridgeYs) {
        g.fillStyle = theme.wallFace;
        g.fillRect(cx - 72, by - 36, 144, 72);
        g.fillStyle = theme.floorAlt;
        g.fillRect(cx - 66, by - 30, 132, 60);
        g.fillStyle = theme.wallTrim;
        g.fillRect(cx - 72, by - 36, 144, 6);
        g.fillRect(cx - 72, by + 30, 144, 6);
      }
      // Flanking lane lines
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.25;
      g.strokeRect(cx - 320, WALL_PAD + 56, 200, ARENA_H - WALL_PAD * 2 - 112);
      g.strokeRect(cx + 120, WALL_PAD + 56, 200, ARENA_H - WALL_PAD * 2 - 112);
      g.globalAlpha = 1;
    } else if (this.mapLayout === 'star_deck') {
      // Orbital dock landing ring & cardinal thruster runways
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.42;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(cx, cy, 185, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 88, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(103, 232, 249, 0.14)';
      g.fillRect(cx - 24, WALL_PAD + 36, 48, ARENA_H - WALL_PAD * 2 - 72);
      g.fillRect(WALL_PAD + 48, cy - 20, ARENA_W - WALL_PAD * 2 - 96, 40);
      g.globalAlpha = 1;
    } else if (this.mapLayout === 'void_bridge') {
      // Open starfield abyss flanking a glowing central starlight causeway
      g.fillStyle = '#04060d';
      g.fillRect(WALL_PAD + 10, WALL_PAD + 20, 175, ARENA_H - WALL_PAD * 2 - 40);
      g.fillRect(ARENA_W - WALL_PAD - 185, WALL_PAD + 20, 175, ARENA_H - WALL_PAD * 2 - 40);
      for (let s = 0; s < 55; s++) {
        g.fillStyle = s % 3 === 0 ? '#e879f9' : '#67e8f9';
        const sx = s % 2 === 0 ? WALL_PAD + 18 + rand() * 155 : ARENA_W - WALL_PAD - 175 + rand() * 155;
        const sy = WALL_PAD + 28 + rand() * (ARENA_H - WALL_PAD * 2 - 56);
        g.fillRect(sx, sy, s % 4 === 0 ? 3 : 2, s % 4 === 0 ? 3 : 2);
      }
      g.strokeStyle = theme.accent;
      g.globalAlpha = 0.55;
      g.lineWidth = 4;
      g.strokeRect(WALL_PAD + 185, WALL_PAD + 20, ARENA_W - WALL_PAD * 2 - 370, ARENA_H - WALL_PAD * 2 - 40);
      g.globalAlpha = 1;
    } else {
      g.beginPath();
      g.arc(cx, cy, 124, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 86, 0, Math.PI * 2);
      g.stroke();
    }

    // Perimeter walls — distinct trim silhouettes for Realm II biomes
    g.fillStyle = theme.wallFace;
    g.fillRect(WALL_PAD - 14, WALL_PAD - 26, ARENA_W - (WALL_PAD - 14) * 2, 34);
    g.fillStyle = theme.wallTrim;
    g.fillRect(WALL_PAD - 14, WALL_PAD - 26, ARENA_W - (WALL_PAD - 14) * 2, 6);
    if (theme.realm === 2) {
      for (let wx = WALL_PAD; wx < ARENA_W - WALL_PAD; wx += 40) {
        g.fillStyle = theme.accent;
        g.globalAlpha = 0.45;
        g.fillRect(wx + 6, WALL_PAD - 18, 22, 10);
        g.globalAlpha = 1;
        g.fillStyle = theme.wallTrim;
        g.fillRect(wx, WALL_PAD - 22, 30, 4);
      }
    } else {
      g.fillStyle = theme.wallTrim;
      for (let wx = WALL_PAD; wx < ARENA_W - WALL_PAD; wx += 48) {
        g.fillRect(wx, WALL_PAD - 18, 36, 18);
        g.fillStyle = theme.wallTop;
        g.fillRect(wx + 36, WALL_PAD - 20, 4, 22);
        g.fillStyle = theme.wallTrim;
      }
    }
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.fillRect(WALL_PAD, WALL_PAD + 8, ARENA_W - WALL_PAD * 2, 16);

    g.fillStyle = theme.wallFace;
    g.fillRect(WALL_PAD - 14, WALL_PAD, 14, ARENA_H - WALL_PAD * 2 + 16);
    g.fillRect(ARENA_W - WALL_PAD, WALL_PAD, 14, ARENA_H - WALL_PAD * 2 + 16);
    g.fillRect(WALL_PAD - 14, ARENA_H - WALL_PAD, ARENA_W - (WALL_PAD - 14) * 2, 16);
    g.fillStyle = theme.wallTrim;
    g.fillRect(WALL_PAD - 14, ARENA_H - WALL_PAD, ARENA_W - (WALL_PAD - 14) * 2, 4);

    this.tilePatternCanvas = c;
  }

  private render() {
    this.ensureFloorCache();
    const ctx = this.ctx;
    const theme = getFloorTheme(this.themeFloor);
    ctx.imageSmoothingEnabled = false;

    // Clear outer frame (Full-bleed Deep Space Cosmos with Planet, Ringed Moon, Asteroid Belt & Parallax Stars in Realm III!)
    if (theme.realm === 3) {
      const style = theme.tileStyle ?? 'orbital';
      const bg = ctx.createLinearGradient(0, 0, this.viewW, this.viewH);
      if (style === 'nebula') {
        bg.addColorStop(0, '#09031c');
        bg.addColorStop(0.5, '#190833');
        bg.addColorStop(1, '#08051a');
      } else if (style === 'eclipse') {
        bg.addColorStop(0, '#07020c');
        bg.addColorStop(0.52, '#1c0617');
        bg.addColorStop(1, '#04020a');
      } else if (style === 'asteroid') {
        bg.addColorStop(0, '#050712');
        bg.addColorStop(0.55, '#101428');
        bg.addColorStop(1, '#1a1020');
      } else {
        bg.addColorStop(0, '#020410');
        bg.addColorStop(0.55, '#07112a');
        bg.addColorStop(1, '#0b0624');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Vivid swirling nebula clouds
      const nebCol1 = style === 'eclipse' ? '244, 63, 94' : style === 'asteroid' ? '251, 146, 60' : '56, 189, 248';
      const nebCol2 = style === 'nebula' ? '232, 121, 249' : style === 'eclipse' ? '192, 132, 252' : '168, 85, 247';
      const neb1X = this.viewW * 0.24 - (this.cameraX - ARENA_W / 2) * 0.06;
      const neb1Y = this.viewH * 0.3 - (this.cameraY - ARENA_H / 2) * 0.06;
      const g1 = ctx.createRadialGradient(neb1X, neb1Y, 20, neb1X, neb1Y, this.viewW * 0.46);
      g1.addColorStop(0, `rgba(${nebCol1}, 0.22)`);
      g1.addColorStop(0.5, `rgba(${nebCol1}, 0.07)`);
      g1.addColorStop(1, `rgba(${nebCol1}, 0)`);
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      const neb2X = this.viewW * 0.78 - (this.cameraX - ARENA_W / 2) * 0.09;
      const neb2Y = this.viewH * 0.72 - (this.cameraY - ARENA_H / 2) * 0.09;
      const g2 = ctx.createRadialGradient(neb2X, neb2Y, 20, neb2X, neb2Y, this.viewW * 0.45);
      g2.addColorStop(0, `rgba(${nebCol2}, 0.22)`);
      g2.addColorStop(0.5, `rgba(${nebCol2}, 0.07)`);
      g2.addColorStop(1, `rgba(${nebCol2}, 0)`);
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Multi-layer scrolling starfield (behind planets & foreground asteroids)
      for (const st of this.spaceStars) {
        const sx2 = ((st.x - this.cameraX * st.parallax - this.worldTime * st.parallax * 16) % (this.viewW + 120) + (this.viewW + 120)) % (this.viewW + 120) - 60;
        const sy2 = ((st.y - this.cameraY * st.parallax) % (this.viewH + 120) + (this.viewH + 120)) % (this.viewH + 120) - 60;
        const tw = 0.65 + Math.sin(this.worldTime * 3.5 + st.twinkle) * 0.35;
        ctx.globalAlpha = st.alpha * tw;
        ctx.fillStyle = st.color;
        ctx.fillRect(Math.round(sx2), Math.round(sy2), st.size, st.size);
      }
      ctx.globalAlpha = 1;

      // Giant ringed gas planet drifting slowly in deep parallax
      const planetX = this.viewW * 0.76 - (this.cameraX - ARENA_W / 2) * 0.04;
      const planetY = this.viewH * 0.34 - (this.cameraY - ARENA_H / 2) * 0.04;
      const pr = Math.max(62, Math.min(130, Math.min(this.viewW, this.viewH) * 0.17));
      ctx.save();
      ctx.translate(planetX, planetY);
      // Outer atmospheric glow halo
      const halo = ctx.createRadialGradient(0, 0, pr * 0.8, 0, 0, pr * 1.65);
      halo.addColorStop(0, `rgba(${nebCol1}, 0.28)`);
      halo.addColorStop(1, `rgba(${nebCol1}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, pr * 1.65, 0, Math.PI * 2);
      ctx.fill();
      // Back half of planetary ring
      ctx.save();
      ctx.rotate(-0.28);
      ctx.strokeStyle = style === 'eclipse' ? 'rgba(251, 146, 60, 0.38)' : 'rgba(165, 243, 252, 0.34)';
      ctx.lineWidth = pr * 0.16;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.95, pr * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Planet sphere
      const pGrad = ctx.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.1, 0, 0, pr);
      if (style === 'eclipse') {
        pGrad.addColorStop(0, '#fb7185');
        pGrad.addColorStop(0.5, '#4c1d95');
        pGrad.addColorStop(1, '#050208');
      } else if (style === 'nebula') {
        pGrad.addColorStop(0, '#e879f9');
        pGrad.addColorStop(0.45, '#3b0764');
        pGrad.addColorStop(1, '#050314');
      } else if (style === 'asteroid') {
        pGrad.addColorStop(0, '#fdba74');
        pGrad.addColorStop(0.5, '#475569');
        pGrad.addColorStop(1, '#0b1120');
      } else {
        pGrad.addColorStop(0, '#67e8f9');
        pGrad.addColorStop(0.45, '#1e3a8a');
        pGrad.addColorStop(1, '#030712');
      }
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.fill();
      // Atmospheric band stripes clipped inside sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(-pr, -pr * 0.36, pr * 2, pr * 0.14);
      ctx.fillRect(-pr, pr * 0.12, pr * 2, pr * 0.1);
      ctx.restore();
      // Front half of planetary ring
      ctx.save();
      ctx.rotate(-0.28);
      ctx.strokeStyle = style === 'eclipse' ? 'rgba(253, 186, 116, 0.58)' : 'rgba(165, 243, 252, 0.54)';
      ctx.lineWidth = pr * 0.14;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.95, pr * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.42)';
      ctx.lineWidth = pr * 0.05;
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 2.18, pr * 0.48, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // Secondary glowing crescent moon (upper-left)
      const moonX = this.viewW * 0.18 - (this.cameraX - ARENA_W / 2) * 0.06;
      const moonY = this.viewH * 0.24 - (this.cameraY - ARENA_H / 2) * 0.06;
      const mr = pr * 0.3;
      ctx.save();
      const mGrad = ctx.createRadialGradient(moonX - mr * 0.4, moonY - mr * 0.4, 2, moonX, moonY, mr);
      mGrad.addColorStop(0, '#f8fafc');
      mGrad.addColorStop(0.55, '#64748b');
      mGrad.addColorStop(1, '#0b1020');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(moonX, moonY, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Distant slow-drifting asteroid silhouettes in deep background
      for (let i = 0; i < 9; i++) {
        const ax = (((i * 211 + this.worldTime * (8 + (i % 3) * 4) - this.cameraX * 0.18) % (this.viewW + 180)) + (this.viewW + 180)) % (this.viewW + 180) - 90;
        const ay = ((i * 137 + Math.sin(this.worldTime * 0.4 + i) * 14 - this.cameraY * 0.15) % (this.viewH + 140) + (this.viewH + 140)) % (this.viewH + 140) - 70;
        const asz = 8 + (i % 4) * 5;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(this.worldTime * 0.12 * (i % 2 === 0 ? 1 : -1) + i);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-asz, -asz * 0.4);
        ctx.lineTo(-asz * 0.2, -asz * 0.9);
        ctx.lineTo(asz * 0.85, -asz * 0.5);
        ctx.lineTo(asz * 0.95, asz * 0.45);
        ctx.lineTo(asz * 0.15, asz * 0.88);
        ctx.lineTo(-asz * 0.75, asz * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Occasional streaking comet
      if (this.spaceComet) {
        const c = this.spaceComet;
        const alpha = Math.min(1, c.life / 0.5);
        ctx.save();
        ctx.strokeStyle = `rgba(103, 232, 249, ${alpha * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x - c.vx * 0.18, c.y - c.vy * 0.18);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = theme.wallTop;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Camera transform with responsive landscape zoom & micro screen shake
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag;
    ctx.save();
    ctx.translate(Math.round(this.viewW / 2 + sx), Math.round(this.viewH / 2 + sy));
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(Math.round(-this.cameraX), Math.round(-this.cameraY));

    // 1. Pre-baked arena floor (opaque for Realms I/II, transparent holo-grid in Space Realm III!)
    if (this.tilePatternCanvas) {
      ctx.drawImage(this.tilePatternCanvas, 0, 0);
    }
    this.drawFloorDecals(ctx);
    this.drawBiomeHazards(ctx);
    this.drawVolatileBlasts(ctx);

    // 2. Ascend Stairway Altar at top of courtyard (hidden in PvP arena modes)
    if (this.mpMode !== 'duel_1v1' && this.mpMode !== 'team_2v2') {
      this.drawAltar(ctx, theme.accent);
    } else if (this.timeSeconds >= 90) {
      // Sudden Death shrinking storm ring
      const cx = ARENA_W / 2;
      const cy = ARENA_H / 2 + 20;
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
      ctx.beginPath();
      ctx.rect(0, 0, ARENA_W, ARENA_H);
      ctx.arc(cx, cy, this.duelRingRadius, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, this.duelRingRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Expanding ring effects & enemy attack telegraphs (ground plane)
    this.drawTelegraphs(ctx);
    this.drawRings(ctx);

    // 4. Pickups
    this.drawPickups(ctx);

    // 5. Dash afterimage ghosts
    this.drawAfterimages(ctx);

    // 6. Depth-sorted actors (player, remote heroes, enemies, props)
    const drawList: Array<{ y: number; draw: () => void }> = [];
    for (const prop of this.props) {
      if (prop.kind === 'crate' && prop.hp <= 0) continue;
      drawList.push({ y: prop.y, draw: () => this.drawProp(ctx, prop) });
    }
    for (const e of this.enemies) {
      drawList.push({ y: e.y, draw: () => this.drawEnemy(ctx, e) });
    }
    if (this.mpMode !== 'solo') {
      for (const rp of this.remotePlayers.values()) {
        drawList.push({ y: rp.y, draw: () => this.drawRemotePlayer(ctx, rp) });
      }
    }
    drawList.push({ y: this.player.y, draw: () => this.drawPlayer(ctx) });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 6b. Enemy tumble/dissolve death animations
    this.drawEnemyDeathFx(ctx);

    // 7. Orbiting Runes visual
    this.drawOrbitRunes(ctx);

    // 8. Weapon Slash Arcs, Lightning, Projectiles
    this.drawSlashes(ctx);
    this.drawLightning(ctx);
    this.drawProjectiles(ctx);

    // 9. Particles & Ambient Embers
    this.drawParticles(ctx);

    // 10. Floating pixel damage numbers
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // Subtle warm-vs-dark dungeon vignette framing (keeps arena atmospheric & legible)
    const vig = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.34,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(7,9,15,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Diegetic off-screen waypoint arrows for effortless navigation
    if (this.state === 'PLAYING') {
      this.drawWaypoints(ctx);
    }

    // Crimson shock flash vignette during hero collapse
    if (this.deathFlashAlpha > 0) {
      ctx.fillStyle = `rgba(190, 18, 60, ${this.deathFlashAlpha * 0.55})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Floor climb vortex / iris fade transition
    if (this.ascending && this.ascendTimer > 0) {
      const p = Math.min(1, this.ascendTimer / 0.56);
      const ax = (this.altarX - this.cameraX) * this.cameraZoom + this.viewW / 2;
      const ay = (this.altarY - this.cameraY) * this.cameraZoom + this.viewH / 2;
      const maxR = Math.hypot(this.viewW, this.viewH);
      const openR = Math.max(0, maxR * (1 - p * p));
      ctx.save();
      ctx.fillStyle = `rgba(8, 12, 22, ${0.25 + p * 0.75})`;
      ctx.beginPath();
      ctx.rect(0, 0, this.viewW, this.viewH);
      ctx.arc(ax, ay, openR, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      ctx.strokeStyle = theme.realm === 3 ? '#67e8f9' : theme.realm === 2 ? '#2dd4bf' : '#fde047';
      ctx.lineWidth = 6 * (1 - p * 0.4);
      ctx.beginPath();
      ctx.arc(ax, ay, openR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.floorFadeAlpha > 0) {
      ctx.fillStyle = `rgba(10, 12, 18, ${this.floorFadeAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawWaypoints(ctx: CanvasRenderingContext2D) {
    const targets: Array<{ x: number; y: number; color: string; label: string }> = [];
    if (this.altarPhase === 'portal') {
      targets.push({ x: this.altarX, y: this.altarY, color: '#fde047', label: 'GATE' });
    }
    const boss = this.enemies.find((e) => e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater');
    if (boss) {
      targets.push({
        x: boss.x,
        y: boss.y,
        color: boss.kind === 'star_eater' ? '#e879f9' : boss.kind === 'dreadlord' ? '#2dd4bf' : '#fb7185',
        label: boss.kind === 'star_eater' ? 'SOVEREIGN' : boss.kind === 'dreadlord' ? 'LEVIATHAN' : 'WARDEN',
      });
    }
    const gob = this.enemies.find((e) => e.kind === 'loot_goblin');
    if (gob) {
      targets.push({ x: gob.x, y: gob.y, color: '#fde047', label: 'GOBLIN' });
    }
    for (const pr of this.props) {
      if ((pr.kind === 'chest' || pr.kind === 'shrine_frenzy' || pr.kind === 'shrine_magnet' || pr.kind === 'mystery_box') && !pr.opened) {
        targets.push({
          x: pr.x,
          y: pr.y,
          color:
            pr.kind === 'mystery_box'
              ? '#c084fc'
              : pr.kind === 'chest'
              ? '#fbbf24'
              : pr.kind === 'shrine_frenzy'
              ? '#fb923c'
              : '#38bdf8',
          label: pr.kind === 'mystery_box' ? 'MYSTERY' : pr.kind === 'chest' ? 'CHEST' : 'SHRINE',
        });
      }
    }

    const padX = 44;
    const padY = 66;
    for (const t of targets) {
      const sx = (t.x - this.cameraX) * this.cameraZoom + this.viewW / 2;
      const sy = (t.y - this.cameraY) * this.cameraZoom + this.viewH / 2;
      if (sx > padX && sx < this.viewW - padX && sy > padY && sy < this.viewH - padY) continue;
      const ang = Math.atan2(sy - this.viewH / 2, sx - this.viewW / 2);
      const ex = Math.max(padX, Math.min(this.viewW - padX, sx));
      const ey = Math.max(padY, Math.min(this.viewH - padY, sy));

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang);
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawAltar(ctx: CanvasRenderingContext2D, accent: string) {
    const ax = this.altarX;
    const ay = this.altarY;
    const theme = getFloorTheme(this.themeFloor);
    const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 4.8);
    const isPortal = this.altarPhase === 'portal';
    const isBoss = this.altarPhase === 'boss';
    const rawOpen = isPortal ? (this.portalOpeningTimer < 0 ? 1 : Math.min(1, this.portalOpeningTimer / 1.15)) : 0;
    // Ease-out-back feeling for heavy stone/iron sliding doors
    const c1 = 1.45;
    const c3 = c1 + 1;
    const openEase = rawOpen <= 0 ? 0 : Math.min(1.06, 1 + c3 * Math.pow(rawOpen - 1, 3) + c1 * Math.pow(rawOpen - 1, 2));
    const doorOffset = Math.max(0, Math.min(34, openEase * 31));
    const portalColor = theme.realm === 3 ? '#e879f9' : theme.realm === 2 ? '#2dd4bf' : '#fde047';
    const portalGlow = theme.realm === 3 ? '232, 121, 249' : theme.realm === 2 ? '45, 212, 191' : '253, 224, 71';

    // Realm III (Space): Floating Stargate / Hyperspace Jump Ring instead of medieval stone archway!
    if (theme.realm === 3) {
      const hover = Math.sin(this.worldTime * 2.4) * 3;
      const gx = ax;
      const gy = ay + hover;
      const outerR = 46;
      const ringCol = isPortal ? '#e879f9' : isBoss ? '#f43f5e' : '#67e8f9';

      // Ambient jump-gate glow halo
      const gHalo = ctx.createRadialGradient(gx, gy, 10, gx, gy, isPortal ? 98 : 68);
      gHalo.addColorStop(0, isPortal ? 'rgba(232, 121, 249, 0.55)' : isBoss ? 'rgba(244, 63, 94, 0.35)' : 'rgba(103, 232, 249, 0.28)');
      gHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gHalo;
      ctx.beginPath();
      ctx.arc(gx, gy, isPortal ? 98 : 68, 0, Math.PI * 2);
      ctx.fill();

      // Inner swirling hyperspace wormhole when open
      if (isPortal) {
        ctx.save();
        const wg = ctx.createRadialGradient(gx, gy, 2, gx, gy, outerR - 8);
        wg.addColorStop(0, '#ffffff');
        wg.addColorStop(0.38, '#67e8f9');
        wg.addColorStop(0.76, '#9333ea');
        wg.addColorStop(1, 'rgba(15, 23, 42, 0.2)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(gx, gy, (outerR - 6) * Math.max(0.25, rawOpen), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 2;
        const rot = this.worldTime * 4.2;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(gx, gy, 12 + k * 9, rot + k * 2, rot + k * 2 + 1.4);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(7, 13, 28, 0.72)';
        ctx.beginPath();
        ctx.arc(gx, gy, outerR - 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Metallic rotating Stargate outer ring & chevrons
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(gx, gy, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(gx, gy, outerR, this.worldTime * (isPortal ? 1.8 : 0.4), this.worldTime * (isPortal ? 1.8 : 0.4) + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (isPortal ? this.worldTime * 0.6 : 0);
        const cx2 = gx + Math.cos(a) * outerR;
        const cy2 = gy + Math.sin(a) * outerR;
        ctx.fillStyle = isPortal ? '#fde047' : ringCol;
        ctx.beginPath();
        ctx.arc(cx2, cy2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (isPortal && rawOpen > 0.35) {
        ctx.font = 'bold 11px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#040614';
        ctx.fillText('▲ ENTER WARP', gx + 1, gy - 58 - pulse * 5);
        ctx.fillStyle = '#a5f3fc';
        ctx.fillText('▲ ENTER WARP', gx, gy - 59 - pulse * 5);
      } else if (this.altarPhase === 'charging') {
        const ratio = Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget));
        ctx.fillStyle = 'rgba(4, 10, 24, 0.78)';
        ctx.fillRect(gx - 38, gy + 54, 76, 7);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(gx - 37, gy + 55, 74 * ratio, 5);
      } else if (isBoss) {
        ctx.font = 'bold 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fb7185';
        ctx.fillText('WARP LOCKED', gx, gy + 62);
      }
      return;
    }

    // Outer raised archway platform
    ctx.fillStyle = '#0b0f18';
    ctx.fillRect(ax - 48, ay - 38, 96, 68);
    ctx.fillStyle = theme.wallFace;
    ctx.fillRect(ax - 44, ay - 34, 88, 60);
    ctx.strokeStyle = isPortal ? portalColor : isBoss ? '#f43f5e' : accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(ax - 44, ay - 34, 88, 60);

    // Interior stairwell & swirling vortex revealed behind sliding gate doors
    ctx.save();
    ctx.beginPath();
    ctx.rect(ax - 32, ay - 22, 64, 44);
    ctx.clip();

    ctx.fillStyle = isPortal ? '#0c1624' : '#0b0e16';
    ctx.fillRect(ax - 32, ay - 22, 64, 44);
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = isPortal
        ? s % 2 === 0
          ? theme.realm === 2 ? '#115e59' : '#78350f'
          : '#0f172a'
        : s % 2 === 0 ? '#272f42' : '#1b2130';
      ctx.fillRect(ax - 30, ay - 18 + s * 10, 60, 8);
    }

    if (isPortal) {
      // Swirling arcane portal rings inside doorway
      const vGrad = ctx.createRadialGradient(ax, ay, 4, ax, ay, 42);
      vGrad.addColorStop(0, `rgba(255, 255, 255, ${0.75 * rawOpen})`);
      vGrad.addColorStop(0.45, `rgba(${portalGlow}, ${0.55 * rawOpen})`);
      vGrad.addColorStop(1, 'rgba(12, 22, 36, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(ax - 32, ay - 22, 64, 44);

      ctx.strokeStyle = `rgba(255,255,255,${0.6 * rawOpen})`;
      ctx.lineWidth = 2;
      const rot = this.worldTime * 3.8;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.arc(ax, ay, 10 + k * 8 + Math.sin(this.worldTime * 6 + k) * 2, rot + k * Math.PI, rot + k * Math.PI + Math.PI * 1.15);
        ctx.stroke();
      }
    }

    // Left & right sliding double-leaf gate doors
    const drawDoorLeaf = (side: -1 | 1) => {
      const lx = side < 0 ? ax - 32 - doorOffset : ax + doorOffset;
      ctx.fillStyle = theme.wallTop;
      ctx.fillRect(Math.round(lx), ay - 22, 32, 44);
      ctx.fillStyle = theme.realm === 2 ? '#1e3a4c' : '#2f374a';
      ctx.fillRect(Math.round(lx + 2), ay - 20, 28, 40);
      // Rivets & iron crossbar
      ctx.fillStyle = theme.wallTrim;
      ctx.fillRect(Math.round(lx + 2), ay - 4, 28, 6);
      ctx.fillStyle = isBoss ? '#fb7185' : isPortal ? portalColor : accent;
      ctx.fillRect(Math.round(side < 0 ? lx + 26 : lx + 3), ay - 14, 3, 28);
    };
    drawDoorLeaf(-1);
    drawDoorLeaf(1);

    // Locked rune seal & chains while closed
    if (!isPortal) {
      ctx.strokeStyle = isBoss ? 'rgba(244, 63, 94, 0.85)' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax - 30, ay - 20);
      ctx.lineTo(ax + 30, ay + 20);
      ctx.moveTo(ax + 30, ay - 20);
      ctx.lineTo(ax - 30, ay + 20);
      ctx.stroke();

      ctx.fillStyle = isBoss ? '#f43f5e' : accent;
      ctx.fillRect(ax - 6, ay - 6, 12, 12);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ax - 3, ay - 3, 6, 6);
    }
    ctx.restore();

    // Flanking stone pillars & lit gate braziers
    for (const side of [-1, 1]) {
      const px = ax + side * 40;
      ctx.fillStyle = theme.wallTop;
      ctx.fillRect(px - 7, ay - 38, 14, 66);
      ctx.fillStyle = theme.wallTrim;
      ctx.fillRect(px - 6, ay - 36, 12, 6);
      const fh = isPortal ? 12 + Math.round(Math.sin(this.worldTime * 18 + side) * 3) : 6 + Math.round(Math.sin(this.worldTime * 10 + side) * 2);
      ctx.fillStyle = isPortal ? portalColor : theme.torchColor;
      ctx.fillRect(px - 4, ay - 38 - fh, 8, fh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 2, ay - 36 - Math.max(3, fh - 4), 4, Math.max(3, fh - 4));
    }

    // Active rune aura, vertical ascent beam & prompt when gate opens
    if (isPortal) {
      const grad = ctx.createRadialGradient(ax, ay, 8, ax, ay, 82 + pulse * 18);
      grad.addColorStop(0, `rgba(${portalGlow}, ${0.58 * rawOpen})`);
      grad.addColorStop(0.55, `rgba(${portalGlow}, ${0.2 * rawOpen})`);
      grad.addColorStop(1, `rgba(${portalGlow}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ax, ay, 92, 0, Math.PI * 2);
      ctx.fill();

      // Vertical skyward light beam
      ctx.save();
      ctx.globalAlpha = 0.22 * rawOpen;
      const beam = ctx.createLinearGradient(ax, ay - 120, ax, ay + 12);
      beam.addColorStop(0, `rgba(${portalGlow}, 0)`);
      beam.addColorStop(1, portalColor);
      ctx.fillStyle = beam;
      ctx.fillRect(ax - 26, ay - 120, 52, 132);
      ctx.restore();

      if (rawOpen > 0.35) {
        ctx.font = 'bold 11px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090d16';
        ctx.fillText('▲ ENTER GATE', ax + 1, ay - 46 - pulse * 5);
        ctx.fillStyle = '#fef08a';
        ctx.fillText('▲ ENTER GATE', ax, ay - 47 - pulse * 5);
      }
    } else if (this.altarPhase === 'charging') {
      const ratio = Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget));
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(ax - 36, ay + 34, 72, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(ax - 35, ay + 35, 70 * ratio, 5);
    } else if (isBoss) {
      ctx.font = 'bold 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fb7185';
      ctx.fillText('SEALED', ax, ay + 42);
    }
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D) {
    for (const e of this.enemies) {
      if (e.telegraphTimer <= 0) continue;
      if ((e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater') && e.telegraphType === 'slam') {
        const isLev = e.kind === 'dreadlord';
        const isSov = e.kind === 'star_eater';
        const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / 0.7));
        ctx.save();
        ctx.fillStyle = isSov
          ? `rgba(232, 121, 249, ${0.16 + progress * 0.22})`
          : isLev
          ? `rgba(45, 212, 191, ${0.14 + progress * 0.2})`
          : `rgba(244, 63, 94, ${0.14 + progress * 0.2})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 134, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSov ? 'rgba(240, 171, 252, 0.92)' : isLev ? 'rgba(94, 234, 212, 0.9)' : 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 134 * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if ((e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater') && e.telegraphType === 'charge') {
        const isLev = e.kind === 'dreadlord';
        const isSov = e.kind === 'star_eater';
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        ctx.save();
        ctx.strokeStyle = isSov ? 'rgba(232, 121, 249, 0.82)' : isLev ? 'rgba(45, 212, 191, 0.78)' : 'rgba(251, 113, 133, 0.72)';
        ctx.lineWidth = 14;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(ang) * 170, e.y + Math.sin(ang) * 170);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'hull_breaker' && e.telegraphType === 'charge') {
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
        ctx.lineWidth = 13;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(ang) * 165, e.y + Math.sin(ang) * 165);
        ctx.stroke();
        ctx.restore();
      } else if ((e.kind === 'golem' || e.kind === 'treant') && e.telegraphType === 'slam') {
        const isTreant = e.kind === 'treant';
        const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / 0.65));
        ctx.save();
        ctx.fillStyle = isTreant
          ? `rgba(74, 222, 128, ${0.14 + progress * 0.22})`
          : `rgba(249, 115, 22, ${0.14 + progress * 0.22})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 96, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isTreant ? 'rgba(134, 239, 172, 0.9)' : 'rgba(251, 146, 60, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 96 * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'beetle_tank' && e.telegraphType === 'charge') {
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.78)';
        ctx.lineWidth = 12;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(ang) * 135, e.y + Math.sin(ang) * 135);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'bomber' && e.telegraphType === 'detonate') {
        const progress = 1 - e.telegraphTimer / 0.56;
        ctx.save();
        ctx.fillStyle = `rgba(251, 146, 60, ${0.18 + progress * 0.25})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 86 * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.telegraphType === 'blink') {
        const blinkColor =
          e.kind === 'magma_hound'
            ? 'rgba(249, 115, 22, 0.85)'
            : e.kind === 'scorpion'
            ? 'rgba(251, 191, 36, 0.85)'
            : 'rgba(56, 189, 248, 0.78)';
        ctx.save();
        ctx.strokeStyle = blinkColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 21, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (
        e.kind === 'imp' ||
        e.kind === 'necro' ||
        e.kind === 'jelly' ||
        e.kind === 'sporemage' ||
        e.kind === 'frost_wisp' ||
        e.kind === 'seraph' ||
        e.kind === 'drone' ||
        e.kind === 'solar_turret'
      ) {
        const orbColor =
          e.kind === 'necro' || e.kind === 'sporemage'
            ? 'rgba(232, 121, 249, 0.82)'
            : e.kind === 'jelly' || e.kind === 'frost_wisp' || e.kind === 'drone'
            ? 'rgba(103, 232, 249, 0.82)'
            : 'rgba(253, 224, 71, 0.78)';
        ctx.save();
        ctx.strokeStyle = orbColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 18 + Math.sin(this.worldTime * 30) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, prop: PropEntity) {
    const theme = getFloorTheme(this.themeFloor);
    if (theme.realm === 3) {
      // Every prop in Space Realm is a floating zero-G sci-fi object (no ground shadows, no stone/wood!)
      const bob = Math.sin(this.worldTime * 3.1 + prop.seed * 6) * 3.5;
      const py = prop.y + bob;
      if (prop.kind === 'brazier') {
        // Orbital Navigation Beacon / Solar Buoy
        const pulse = 0.8 + Math.sin(this.worldTime * 6 + prop.seed) * 0.2;
        const g = ctx.createRadialGradient(prop.x, py, 2, prop.x, py, 74 * pulse);
        g.addColorStop(0, 'rgba(103, 232, 249, 0.28)');
        g.addColorStop(1, 'rgba(103, 232, 249, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(prop.x, py, 74 * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Solar wing fins
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(Math.round(prop.x - 16), Math.round(py - 3), 32, 6);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(Math.round(prop.x - 15), Math.round(py - 2), 9, 4);
        ctx.fillRect(Math.round(prop.x + 6), Math.round(py - 2), 9, 4);
        // Core emitter pod
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(prop.x, py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.arc(prop.x, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(prop.x, py, 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (prop.kind === 'cover') {
        // Space Realm Tactical Barrier (Armored Alloy Bulkhead or Luminous Star-Crystal)
        ctx.save();
        ctx.translate(prop.x, py);
        if (prop.coverStyle === 'crystal') {
          ctx.fillStyle = '#3b0764';
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -24);
          ctx.lineTo(18, -6);
          ctx.lineTo(12, 16);
          ctx.lineTo(-14, 16);
          ctx.lineTo(-18, -6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#67e8f9';
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(8, -2);
          ctx.lineTo(0, 10);
          ctx.lineTo(-8, -2);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-23, -15, 46, 30);
          ctx.strokeRect(-23, -15, 46, 30);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(-19, -11, 38, 12);
          ctx.fillStyle = '#67e8f9';
          ctx.fillRect(-15, -7, 30, 3);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(-17, 5, 8, 4);
          ctx.fillRect(9, 5, 8, 4);
        }
        ctx.restore();
        return;
      }
      if (prop.kind === 'pillar') {
        // Drifting Cratered Space Asteroid
        ctx.save();
        ctx.translate(prop.x, py);
        ctx.rotate(prop.seed * 6 + this.worldTime * 0.08);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const r = prop.radius + 3;
        ctx.moveTo(-r, -r * 0.35);
        ctx.lineTo(-r * 0.25, -r * 0.95);
        ctx.lineTo(r * 0.78, -r * 0.55);
        ctx.lineTo(r * 0.95, r * 0.4);
        ctx.lineTo(r * 0.2, r * 0.92);
        ctx.lineTo(-r * 0.8, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Rim crescent + craters
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(-4, -3, 5, 0, Math.PI * 2);
        ctx.arc(7, 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.38)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, -2.4, -0.6);
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (prop.kind === 'crate') {
        // Floating Cargo Satellite Pod
        ctx.save();
        ctx.translate(prop.x, py);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -11, 26, 22);
        ctx.strokeRect(-13, -11, 26, 22);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-18, -4, 5, 8);
        ctx.fillRect(13, -4, 5, 8);
        ctx.fillStyle = Math.sin(this.worldTime * 8 + prop.seed) > 0 ? '#fde047' : '#fb923c';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
        return;
      }
      if (prop.kind === 'chest') {
        // Orbital Supply Capsule
        ctx.save();
        ctx.translate(prop.x, py);
        if (!prop.opened) {
          ctx.fillStyle = 'rgba(103, 232, 249, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = prop.opened ? '#1e293b' : '#0f172a';
        ctx.strokeStyle = prop.opened ? '#475569' : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = prop.opened ? '#334155' : '#67e8f9';
        ctx.fillRect(-7, -3, 14, 6);
        ctx.restore();
        return;
      }
      if (prop.kind === 'mystery_box') {
        // Quantum Anomaly Tesseract Cube
        ctx.save();
        ctx.translate(prop.x, py);
        if (!prop.opened) {
          ctx.fillStyle = 'rgba(232, 121, 249, 0.28)';
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.rotate(this.worldTime * 1.8);
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 2;
          ctx.strokeRect(-14, -14, 28, 28);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#581c87';
          ctx.strokeStyle = '#e879f9';
          ctx.fillRect(-10, -10, 20, 20);
          ctx.strokeRect(-10, -10, 20, 20);
          ctx.restore();
          ctx.font = 'bold 11px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          ctx.fillText('?', prop.x, py - 24);
        } else {
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2;
          ctx.strokeRect(-10, -10, 20, 20);
          ctx.restore();
        }
        return;
      }
      if (prop.kind === 'shrine_frenzy' || prop.kind === 'shrine_magnet') {
        const col = prop.kind === 'shrine_frenzy' ? '#fb923c' : '#67e8f9';
        ctx.save();
        ctx.translate(prop.x, py);
        if (!prop.opened) {
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.22;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 15, this.worldTime * 2, this.worldTime * 2 + Math.PI * 1.4);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prop.opened ? '#334155' : col;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }
      return;
    }

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(prop.x, prop.y + 10, prop.radius + 3, prop.radius * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    if (prop.kind === 'brazier') {
      const flicker = 0.9 + Math.sin(this.worldTime * 11 + prop.seed) * 0.1;
      const g = ctx.createRadialGradient(prop.x, prop.y - 6, 4, prop.x, prop.y - 6, 98 * flicker);
      g.addColorStop(0, 'rgba(251, 146, 60, 0.25)');
      g.addColorStop(0.55, 'rgba(245, 158, 11, 0.08)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 6, 98 * flicker, 0, Math.PI * 2);
      ctx.fill();

      const img = sprites.getProp('brazier');
      if (img) ctx.drawImage(img, Math.round(prop.x - 14), Math.round(prop.y - 8), 28, 20);
      const h = 8 + Math.round(Math.sin(this.worldTime * 16 + prop.seed) * 3);
      ctx.fillStyle = theme.torchColor;
      ctx.fillRect(Math.round(prop.x - 6), Math.round(prop.y - 8 - h), 12, h + 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(prop.x - 3), Math.round(prop.y - 6 - Math.max(4, h - 3)), 6, Math.max(4, h - 2));
      return;
    }

    if (prop.kind === 'pillar') {
      const img = sprites.getProp('pillar');
      if (img) ctx.drawImage(img, Math.round(prop.x - 18), Math.round(prop.y - 34), 36, 48);
      return;
    }

    if (prop.kind === 'cover') {
      ctx.save();
      ctx.translate(Math.round(prop.x), Math.round(prop.y));
      if (prop.coverStyle === 'boulder') {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-20, 8);
        ctx.lineTo(-18, -10);
        ctx.lineTo(-4, -20);
        ctx.lineTo(14, -14);
        ctx.lineTo(22, 4);
        ctx.lineTo(10, 14);
        ctx.lineTo(-12, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.fillRect(-10, -13, 14, 7);
        ctx.fillStyle = theme.accent;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(-12, -4, 10, 4);
      } else {
        const horiz = prop.coverStyle !== 'wall_v';
        const hw = horiz ? 24 : 15;
        const hh = horiz ? 14 : 21;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-hw - 2, -hh - 4, hw * 2 + 4, hh * 2 + 6);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-hw, -hh - 2, hw * 2, hh * 2 - 4);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-hw, -hh - 2, hw * 2, 7);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(-hw, -hh - 2, hw * 2, hh * 2 - 4);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-hw + 3, -hh, hw * 2 - 6, 3);
      }
      ctx.restore();
      return;
    }

    if (prop.kind === 'crate') {
      const img = sprites.getProp('crate');
      if (img) ctx.drawImage(img, Math.round(prop.x - 14), Math.round(prop.y - 14), 28, 28);
      return;
    }

    if (prop.kind === 'chest') {
      const img = sprites.getProp(prop.opened ? 'chest_open' : 'chest_closed');
      if (img) {
        const bob = !prop.opened ? Math.round(Math.sin(this.worldTime * 4) * 1.5) : 0;
        ctx.drawImage(img, Math.round(prop.x - 17), Math.round(prop.y - 14 + bob), 34, 26);
        if (!prop.opened) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    if (prop.kind === 'mystery_box') {
      const img = sprites.getProp(prop.opened ? 'mystery_open' : 'mystery_closed');
      if (img) {
        const bob = !prop.opened ? Math.round(Math.sin(this.worldTime * 5 + prop.seed) * 2.5) : 0;
        ctx.drawImage(img, Math.round(prop.x - 17), Math.round(prop.y - 14 + bob), 34, 28);
        if (!prop.opened) {
          ctx.fillStyle = 'rgba(192, 132, 252, 0.26)';
          ctx.beginPath();
          ctx.arc(prop.x, prop.y, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = 'bold 10px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fef08a';
          ctx.fillText('?', prop.x, prop.y - 20 + bob);
        }
      }
      return;
    }

    if (prop.kind === 'shrine_frenzy' || prop.kind === 'shrine_magnet') {
      const col = prop.kind === 'shrine_frenzy' ? '#fb923c' : '#38bdf8';
      const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(Math.round(prop.x - 14), Math.round(prop.y - 6), 28, 18);
      ctx.fillStyle = '#475569';
      ctx.fillRect(Math.round(prop.x - 12), Math.round(prop.y - 4), 24, 14);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(Math.round(prop.x - 10), Math.round(prop.y - 6), 20, 4);
      if (!prop.opened) {
        const cy = prop.y - 18 - pulse * 4;
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 28 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(Math.round(prop.x - 7), Math.round(cy - 7), 14, 14);
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(prop.x - 5), Math.round(cy - 5), 10, 10);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(Math.round(prop.x - 2), Math.round(cy - 2), 4, 4);
      }
    }
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D) {
    for (const img of this.player.afterimages) {
      const pack = sprites.getHero(this.meta.selectedClass, this.meta.selectedSkin, img.state, img.frame);
      const w = pack.flash.width * PIXEL_SCALE;
      const h = pack.flash.height * PIXEL_SCALE;
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.48;
      ctx.translate(Math.round(img.x), Math.round(img.y - 10));
      ctx.scale(img.facing, 1);
      ctx.drawImage(pack.flash, Math.round(-w / 2), Math.round(-h / 2), Math.round(w), Math.round(h));
      ctx.restore();
    }
  }

  private setupBiomeHazards() {
    this.hazards = [];
    if (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') return;
    const style = getFloorTheme(this.themeFloor).tileStyle ?? 'stone';
    const isSpace = style === 'orbital' || style === 'nebula' || style === 'asteroid' || style === 'eclipse';
    const spots: Array<[number, number]> = [
      [ARENA_W / 2 - 210, ARENA_H / 2 - 55],
      [ARENA_W / 2 + 210, ARENA_H / 2 - 55],
      [ARENA_W / 2 - 170, ARENA_H / 2 + 150],
      [ARENA_W / 2 + 170, ARENA_H / 2 + 150],
    ];
    if (isSpace) {
      spots.forEach(([x, y], idx) => {
        const kind: BiomeHazard['kind'] = idx % 2 === 0 ? 'gravity_well' : 'solar_flare';
        this.hazards.push({
          x,
          y,
          radius: kind === 'gravity_well' ? 62 : 52,
          kind,
          phase: kind === 'gravity_well' ? 'active' : 'idle',
          timer: 2.4 + idx * 0.8,
          cycleOffset: idx * 0.9,
          tickTimer: 0,
        });
      });
      return;
    }

    const kind: BiomeHazard['kind'] =
      style === 'sand'
        ? 'quicksand'
        : style === 'reef'
        ? 'quicksand'
        : style === 'forest' || style === 'fungal'
        ? 'spore_vent'
        : style === 'lava'
        ? 'lava_geyser'
        : style === 'sky'
        ? 'lightning_pylon'
        : 'spikes';

    spots.forEach(([x, y], idx) => {
      this.hazards.push({
        x,
        y,
        radius: kind === 'quicksand' ? 58 : kind === 'spore_vent' ? 52 : 44,
        kind,
        phase: kind === 'quicksand' ? 'active' : 'idle',
        timer: 2.2 + idx * 0.9,
        cycleOffset: idx * 0.9,
        tickTimer: 0,
      });
    });
  }

  private updateBiomeHazards(dt: number) {
    if (this.hazards.length === 0 || this.state !== 'PLAYING') return;
    const p = this.player;
    const isReef = getFloorTheme(this.themeFloor).tileStyle === 'reef';

    for (const hz of this.hazards) {
      if (hz.kind === 'quicksand') {
        hz.tickTimer -= dt;
        // Pull player slightly inward & slow
        const pd = Math.hypot(p.x - hz.x, p.y - hz.y);
        if (pd < hz.radius && pd > 6) {
          p.x += ((hz.x - p.x) / pd) * 42 * dt;
          p.y += ((hz.y - p.y) / pd) * 42 * dt;
        }
        // Pull & wet/slow enemies inside
        for (const e of this.enemies) {
          const ed = Math.hypot(e.x - hz.x, e.y - hz.y);
          if (ed < hz.radius + e.radius) {
            if (ed > 6) {
              e.x += ((hz.x - e.x) / ed) * 48 * dt;
              e.y += ((hz.y - e.y) / ed) * 48 * dt;
            }
            if (isReef) e.wetTimer = Math.max(e.wetTimer, 2.5);
            e.slowTimer = Math.max(e.slowTimer, 0.25);
          }
        }
        continue;
      }

      if (hz.kind === 'gravity_well') {
        // Space Gravity Well pulls player & enemies smoothly toward singularity
        const pd = Math.hypot(p.x - hz.x, p.y - hz.y);
        if (pd < hz.radius * 1.9 && pd > 10) {
          const pull = (1 - pd / (hz.radius * 1.9)) * 96;
          p.vx += ((hz.x - p.x) / pd) * pull * dt * 3.5;
          p.vy += ((hz.y - p.y) / pd) * pull * dt * 3.5;
        }
        for (const e of this.enemies) {
          if (e.kind === 'solar_turret') continue;
          const ed = Math.hypot(e.x - hz.x, e.y - hz.y);
          if (ed < hz.radius * 1.9 && ed > 10) {
            const pull = (1 - ed / (hz.radius * 1.9)) * 112;
            e.x += ((hz.x - e.x) / ed) * pull * dt;
            e.y += ((hz.y - e.y) / ed) * pull * dt;
          }
        }
        continue;
      }

      hz.timer -= dt;
      if (hz.phase === 'idle' && hz.timer <= 0) {
        hz.phase = 'warn';
        hz.timer = 1.05;
      } else if (hz.phase === 'warn' && hz.timer <= 0) {
        hz.phase = 'active';
        hz.timer = hz.kind === 'spore_vent' ? 1.85 : hz.kind === 'solar_flare' ? 0.95 : 0.72;
        hz.tickTimer = 0;
        if (hz.kind === 'lava_geyser' || hz.kind === 'lightning_pylon' || hz.kind === 'spikes' || hz.kind === 'solar_flare') {
          sound.playHazardTrigger();
          const col = hz.kind === 'solar_flare' ? '#e879f9' : hz.kind === 'lava_geyser' ? '#f97316' : hz.kind === 'lightning_pylon' ? '#38bdf8' : '#cbd5e1';
          this.spawnRing(hz.x, hz.y, 10, hz.radius + 10, 0.35, col, 4, true);
          this.spawnBurst(hz.x, hz.y, 10, col, 130);
        }
      } else if (hz.phase === 'active') {
        hz.tickTimer -= dt;
        if (hz.tickTimer <= 0) {
          hz.tickTimer = 0.42;
          const hazDmg = Math.max(8, Math.round(10 + this.floor * 2.5));
          // Hurt player if standing inside active trap
          if (Math.hypot(p.x - hz.x, p.y - hz.y) < hz.radius + p.radius * 0.4) {
            this.damagePlayer(
              hazDmg,
              hz.kind === 'solar_flare' ? 'Burned by a solar flare' : hz.kind === 'lava_geyser' ? 'Scorched by a lava geyser' : hz.kind === 'spore_vent' ? 'Poisoned by a spore vent' : hz.kind === 'lightning_pylon' ? 'Shocked by a sky pylon' : 'Impaled on citadel spikes'
            );
          }
          // ALSO hurt & apply elements to enemies lured inside!
          for (const e of [...this.enemies]) {
            if (e.hp <= 0 || e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater') continue;
            if (Math.hypot(e.x - hz.x, e.y - hz.y) < hz.radius + e.radius * 0.6) {
              const elem =
                hz.kind === 'lava_geyser' || hz.kind === 'solar_flare' ? 'fire' : hz.kind === 'spore_vent' ? 'poison' : hz.kind === 'lightning_pylon' ? 'shock' : undefined;
              this.damageEnemy(e, hazDmg * 1.4, Math.atan2(e.y - hz.y, e.x - hz.x), 120, false, false, elem);
            }
          }
        }
        if (hz.timer <= 0) {
          hz.phase = 'idle';
          hz.timer = 3.2 + Math.random() * 1.8;
        }
      }
    }
  }

  private updateVolatileBlasts(dt: number) {
    for (let i = this.volatileBlasts.length - 1; i >= 0; i--) {
      const b = this.volatileBlasts[i];
      b.timer -= dt;
      if (b.timer <= 0) {
        sound.playHazardTrigger();
        this.shakeMag = Math.max(this.shakeMag, 8);
        this.spawnRing(b.x, b.y, 12, b.radius, 0.36, '#fb923c', 5, true);
        this.spawnBurst(b.x, b.y, 18, '#fde047', 190);
        if (Math.hypot(this.player.x - b.x, this.player.y - b.y) <= b.radius + this.player.radius) {
          this.damagePlayer(b.damage, 'Caught in a Volatile Elite blast');
        }
        for (const e of [...this.enemies]) {
          if (e.hp > 0 && Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + e.radius) {
            this.damageEnemy(e, b.damage * 1.3, Math.atan2(e.y - b.y, e.x - b.x), 180, false, false, 'fire');
          }
        }
        this.volatileBlasts.splice(i, 1);
      }
    }
  }

  private drawBiomeHazards(ctx: CanvasRenderingContext2D) {
    const isReef = getFloorTheme(this.themeFloor).tileStyle === 'reef';
    for (const hz of this.hazards) {
      ctx.save();
      if (hz.kind === 'quicksand') {
        const g = ctx.createRadialGradient(hz.x, hz.y, 6, hz.x, hz.y, hz.radius);
        g.addColorStop(0, isReef ? 'rgba(8, 145, 178, 0.72)' : 'rgba(120, 74, 24, 0.72)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isReef ? 'rgba(165, 243, 252, 0.48)' : 'rgba(217, 169, 98, 0.42)';
        ctx.lineWidth = 2;
        const rot = this.worldTime * (isReef ? 2.8 : 1.3);
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 0.55, rot, rot + Math.PI * 1.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 0.28, -rot * 1.4, -rot * 1.4 + Math.PI * 1.2);
        ctx.stroke();
      } else if (hz.kind === 'gravity_well') {
        const g = ctx.createRadialGradient(hz.x, hz.y, 4, hz.x, hz.y, hz.radius * 1.25);
        g.addColorStop(0, 'rgba(15, 10, 32, 0.92)');
        g.addColorStop(0.45, 'rgba(168, 85, 247, 0.42)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 1.25, 0, Math.PI * 2);
        ctx.fill();
        const rot = this.worldTime * 3.4;
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 0.72, rot, rot + Math.PI * 1.25);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.75)';
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 0.4, -rot * 1.5, -rot * 1.5 + Math.PI * 1.2);
        ctx.stroke();
      } else {
        const baseCol =
          hz.kind === 'solar_flare' ? '#e879f9' : hz.kind === 'lava_geyser' ? '#f97316' : hz.kind === 'spore_vent' ? '#a855f7' : hz.kind === 'lightning_pylon' ? '#38bdf8' : '#94a3b8';
        ctx.fillStyle = 'rgba(10, 14, 22, 0.68)';
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hz.phase === 'idle' ? 'rgba(148,163,184,0.28)' : baseCol;
        ctx.lineWidth = hz.phase === 'active' ? 4 : 2;
        ctx.beginPath();
        ctx.arc(hz.x, hz.y, hz.radius * (hz.phase === 'warn' ? 0.92 : 0.72), 0, Math.PI * 2);
        ctx.stroke();

        if (hz.phase === 'warn') {
          const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 22);
          ctx.fillStyle = baseCol;
          ctx.globalAlpha = 0.16 + pulse * 0.22;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (hz.phase === 'active') {
          ctx.fillStyle = baseCol;
          ctx.globalAlpha = hz.kind === 'spore_vent' ? 0.42 : 0.62;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawVolatileBlasts(ctx: CanvasRenderingContext2D) {
    for (const b of this.volatileBlasts) {
      const p = 1 - Math.max(0, b.timer / b.maxTimer);
      ctx.save();
      ctx.fillStyle = `rgba(249, 115, 22, ${0.15 + p * 0.3})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawFloorDecals(ctx: CanvasRenderingContext2D) {
    const inSpace = getFloorTheme(this.themeFloor).realm === 3;
    for (const d of this.floorDecals) {
      if (inSpace && (d.kind === 'splat' || d.kind === 'bone')) continue;
      const alpha = Math.max(0, Math.min(1, d.life / Math.min(2.2, d.maxLife)));
      ctx.save();
      ctx.globalAlpha = alpha * (d.kind === 'scorch' ? 0.52 : d.kind === 'soul' ? 0.42 : 0.36);
      if (d.kind === 'scorch') {
        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius * 1.15, d.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (d.kind === 'splat') {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius * 0.9, d.radius * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(Math.round(d.x + d.radius * 0.6), Math.round(d.y - 2), 5, 4);
        ctx.fillRect(Math.round(d.x - d.radius * 0.7), Math.round(d.y + 3), 4, 3);
      } else if (d.kind === 'soul') {
        const g = ctx.createRadialGradient(d.x, d.y, 4, d.x, d.y, d.radius * 1.3);
        g.addColorStop(0, d.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius * 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(Math.round(d.x - 6), Math.round(d.y - 2), 12, 3);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(Math.round(d.x - 3), Math.round(d.y + 2), 8, 2);
      }
      ctx.restore();
    }
  }

  private drawEnemyDeathFx(ctx: CanvasRenderingContext2D) {
    for (const fx of this.enemyDeathFx) {
      const t = Math.max(0, fx.life / Math.max(0.01, fx.maxLife));
      const pack = sprites.getEnemy(fx.kind, 0);
      const flashOn = fx.isBoss && Math.floor(fx.life * 16) % 2 === 0;
      const img = flashOn || t > 0.72 ? pack.flash : pack.normal;
      const curScale = fx.scale * (fx.isBoss ? 0.7 + t * 0.45 : 0.45 + t * 0.65);
      const w = Math.round(img.width * curScale);
      const h = Math.round(img.height * curScale);

      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.35);
      ctx.translate(Math.round(fx.x), Math.round(fx.y - 6));
      ctx.rotate(fx.rot);
      ctx.scale(fx.facing, 1);
      ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), w, h);
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    const inSpace = getFloorTheme(this.themeFloor).realm === 3;
    const spd = Math.hypot(p.vx, p.vy);
    const hoverBob = inSpace && p.animState !== 'death' ? Math.sin(this.worldTime * 4.6) * 4.5 : 0;

    if (inSpace && p.animState !== 'death') {
      // Subtle holographic aim vector ring + zero-G thruster glow instead of flat ground shadow
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 4, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(p.aimAngle) * 24, p.y + 4 + Math.sin(p.aimAngle) * 24, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (spd > 28) {
        const backX = -p.vx / spd;
        const backY = -p.vy / spd;
        const plumeLen = Math.min(26, 10 + spd * 0.08);
        ctx.strokeStyle = this.input.brake ? '#fde047' : '#67e8f9';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(p.x + backX * 8, p.y + hoverBob + backY * 8);
        ctx.lineTo(p.x + backX * (8 + plumeLen), p.y + hoverBob + backY * (8 + plumeLen));
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = p.animState === 'death' ? 'rgba(0,0,0,0.62)' : 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 14, p.animState === 'death' ? 22 : 15, p.animState === 'death' ? 8 : 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    let frame = 0;
    if (p.animState === 'idle') frame = Math.floor(p.animTime * 4.5);
    else if (p.animState === 'run') frame = Math.floor(p.animTime * 11);
    else if (p.animState === 'attack') frame = Math.min(3, Math.floor((1 - p.attackAnimTimer / 0.24) * 4));
    else if (p.animState === 'dash') frame = Math.floor(p.animTime * 16);
    else if (p.animState === 'death') frame = Math.min(3, Math.floor(p.deathTimer * 3.8));

    const pack = sprites.getHero(this.meta.selectedClass, this.meta.selectedSkin, p.animState, frame);
    const sprite = p.hurtTimer > 0.14 ? pack.flash : pack.normal;
    const w = Math.round(sprite.width * PIXEL_SCALE);
    const h = Math.round(sprite.height * PIXEL_SCALE);

    ctx.save();
    if (p.invulnTimer > 0 && p.animState !== 'death' && Math.floor(this.worldTime * 20) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    ctx.translate(Math.round(p.x), Math.round(p.y - 10 + hoverBob));
    if (inSpace && p.animState !== 'death') {
      // Bank/tilt hero subtly into thruster velocity
      ctx.rotate(Math.max(-0.26, Math.min(0.26, p.vx * 0.0012)));
    }
    ctx.scale(p.facing, 1);
    // In Space Realm, draw a pixel-art twin-nozzle Jetpack on the hero's back with live flames & fuel LED
    if (inSpace && p.animState !== 'death') {
      ctx.save();
      // Thruster flame cones when Jetpack is firing
      if (this.jetpackActive) {
        const flick = 0.82 + Math.sin(this.worldTime * 55) * 0.25;
        const fl = 18 * flick;
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-15, 6);
        ctx.lineTo(-10, 6);
        ctx.lineTo(-13, 6 + fl);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-10, 6);
        ctx.lineTo(-5, 6);
        ctx.lineTo(-7.5, 6 + fl * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(-14, 6);
        ctx.lineTo(-11, 6);
        ctx.lineTo(-12.5, 6 + fl * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      // Jetpack chassis
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-16, -7, 11, 13);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(-15, -6, 9, 4);
      // Twin nozzles
      ctx.fillStyle = '#334155';
      ctx.fillRect(-15, 5, 4, 3);
      ctx.fillRect(-10, 5, 4, 3);
      // Status LED showing fuel state
      ctx.fillStyle = this.jetpackOverheated ? '#f43f5e' : this.jetpackActive ? '#fef08a' : '#67e8f9';
      ctx.fillRect(-12, -2, 3, 3);
      ctx.restore();
    }
    ctx.drawImage(sprite, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();

    // Sleek micro Jetpack fuel bar under the hero in Space Realm while draining/recharging
    if (inSpace && p.animState !== 'death' && (this.jetpackActive || this.jetpackFuel < this.jetpackMaxFuel - 1 || this.jetpackOverheated)) {
      const fRatio = Math.max(0, Math.min(1, this.jetpackFuel / Math.max(1, this.jetpackMaxFuel)));
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.fillRect(Math.round(p.x - 16), Math.round(p.y + 18 + hoverBob), 32, 4);
      ctx.fillStyle = this.jetpackOverheated ? '#f43f5e' : this.jetpackActive ? '#fb923c' : '#67e8f9';
      ctx.fillRect(Math.round(p.x - 15), Math.round(p.y + 19 + hoverBob), Math.round(30 * fRatio), 2);
      ctx.restore();
    }

    // Shield dome when [V] Shield or Energy Shield is active
    const totalShield = this.tempShieldHp + this.energyShield;
    if (totalShield > 0 && p.animState !== 'death') {
      const pulse = 0.8 + Math.sin(this.worldTime * 10) * 0.2;
      ctx.save();
      ctx.strokeStyle = this.tempShieldHp > 0 ? '#38bdf8' : '#67e8f9';
      ctx.fillStyle = this.tempShieldHp > 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(103, 232, 249, 0.1)';
      ctx.lineWidth = this.tempShieldHp > 0 ? 3 * pulse : 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8 + hoverBob, this.tempShieldHp > 0 ? 27 : 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Knocked Down rescue aura & 3s bleedout countdown ring
    if (this.mpDown && !this.mpEliminated) {
      const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 8);
      const bleedRatio = Math.max(0, Math.min(1, this.downedBleedout / 3.0));
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + pulse * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillRect(Math.round(p.x - 24), Math.round(p.y - 42), 48, 6);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(Math.round(p.x - 23), Math.round(p.y - 41), Math.round(46 * bleedRatio), 4);
      ctx.font = 'bold 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`DOWN ${this.downedBleedout.toFixed(1)}s`, p.x, p.y - 47);
      ctx.restore();
    }

    // Translucent rising spirit silhouette during hero collapse / defeat
    if (p.animState === 'death' && p.deathTimer > 0.18 && !this.mpDown) {
      const spiritT = Math.min(1, (p.deathTimer - 0.18) / 1.15);
      const ghostPack = sprites.getHero(this.meta.selectedClass, this.meta.selectedSkin, 'idle', 0);
      const gw = Math.round(ghostPack.flash.width * PIXEL_SCALE * (0.95 + spiritT * 0.18));
      const gh = Math.round(ghostPack.flash.height * PIXEL_SCALE * (0.95 + spiritT * 0.18));
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - spiritT) * 0.58);
      const driftX = Math.sin(this.worldTime * 5) * 6;
      ctx.translate(Math.round(p.x + driftX), Math.round(p.y - 18 - spiritT * 48));
      ctx.scale(p.facing, 1);
      ctx.drawImage(ghostPack.flash, Math.round(-gw / 2), Math.round(-gh / 2), gw, gh);
      ctx.restore();
    }
  }

  private drawRemotePlayer(ctx: CanvasRenderingContext2D, rp: RemotePlayerSync) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    let frame = 0;
    if (!rp.alive || rp.downed || rp.eliminated) frame = 2;
    else if (rp.animState === 'idle') frame = Math.floor(rp.animTime * 4.5);
    else if (rp.animState === 'run') frame = Math.floor(rp.animTime * 11);
    else if (rp.animState === 'attack') frame = Math.floor(rp.animTime * 14) % 4;
    else if (rp.animState === 'dash') frame = Math.floor(rp.animTime * 16);

    const state = rp.alive && !rp.downed && !rp.eliminated ? rp.animState : 'death';
    const pack = sprites.getHero(rp.heroClass, rp.heroSkin, state, frame);
    const sprite = pack.normal;
    const w = Math.round(sprite.width * PIXEL_SCALE);
    const h = Math.round(sprite.height * PIXEL_SCALE);

    ctx.save();
    if (rp.eliminated) ctx.globalAlpha = 0.25;
    else if (!rp.alive || rp.downed) ctx.globalAlpha = 0.58;
    ctx.translate(Math.round(rp.x), Math.round(rp.y - 10));
    ctx.scale(rp.facing, 1);
    ctx.drawImage(sprite, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();

    if ((rp.shieldHp ?? 0) > 0 && rp.alive && !rp.downed && !rp.eliminated) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y - 8, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const isEnemy =
      this.mpMode === 'duel_1v1' ||
      (this.mpMode === 'team_2v2' && (rp.team ?? (rp.slot < 2 ? 'blue' : 'red')) !== this.mpTeam);
    const labelColor = isEnemy ? '#fda4af' : this.mpMode === 'team_2v2' ? '#7dd3fc' : '#6ee7b7';
    const barColor = isEnemy ? '#f43f5e' : this.mpMode === 'team_2v2' ? '#38bdf8' : '#10b981';

    if (rp.downed && !rp.eliminated && !isEnemy) {
      const bleed = Math.max(0, rp.bleedout ?? 0);
      const revPct = Math.max(0, Math.min(1, this.reviveTargetId === rp.id ? this.reviveProgress : rp.reviveProgress ?? 0));
      ctx.save();
      ctx.strokeStyle = revPct > 0 ? '#4ade80' : '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (revPct > 0) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y - 8, 28, -Math.PI / 2, -Math.PI / 2 + revPct * Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = 'bold 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = revPct > 0 ? '#86efac' : '#fde047';
      ctx.fillText(revPct > 0 ? `REVIVING ${Math.round(revPct * 100)}%` : `REVIVE ${bleed.toFixed(1)}s`, rp.x, rp.y - 48);
      ctx.restore();
    }

    // Overhead name & HP bar
    const bw = 42;
    const bx = Math.round(rp.x - bw / 2);
    const by = Math.round(rp.y - 34);
    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090d16';
    ctx.fillText(rp.eliminated ? `${rp.name} [OUT]` : rp.name, rp.x + 1, by - 4);
    ctx.fillStyle = labelColor;
    ctx.fillText(rp.eliminated ? `${rp.name} [OUT]` : rp.name, rp.x, by - 5);

    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = barColor;
    ctx.fillRect(bx, by, Math.round(bw * Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)))), 4);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    const isBoss = e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater';
    const isGoblin = e.kind === 'loot_goblin';
    const eliteScale = e.eliteAffix ? 1.24 : 1;
    const baseScale =
      e.kind === 'star_eater'
        ? 2.75
        : e.kind === 'dreadlord'
        ? 2.65
        : e.kind === 'warden'
        ? 2.55
        : e.kind === 'golem' || e.kind === 'beetle_tank' || e.kind === 'hull_breaker'
        ? 2.3
        : e.kind === 'knight' || e.kind === 'treant' || e.kind === 'solar_turret'
        ? 2.15
        : isGoblin
        ? 2.2
        : 2.05;
    const scale = baseScale * eliteScale;
    const animFps =
      e.kind === 'bat' || e.kind === 'frost_wisp' || e.kind === 'seraph' || isGoblin
        ? 12
        : e.kind === 'jelly'
        ? 6
        : 7.2;
    const frame = Math.floor(e.animTime * animFps);
    const pack = sprites.getEnemy(e.kind, frame);
    const img = e.hurtTimer > 0 ? pack.flash : pack.normal;
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);

    // Squash & stretch motion + telegraph anticipation recoil
    const moveMag = Math.min(1, Math.hypot(e.vx, e.vy) / Math.max(40, e.speed));
    const bounce = Math.sin(e.animTime * (isGoblin ? 14 : 8.5));
    let sx = 1 + bounce * 0.06 * (0.4 + moveMag);
    let sy = 1 - bounce * 0.06 * (0.4 + moveMag);
    if (e.telegraphTimer > 0) {
      sx = 1.12;
      sy = 0.88;
    }

    ctx.save();
    ctx.globalAlpha = e.spawnAlpha;

    // Elite Champion or Enraged Boss rotating ground aura
    if (e.eliteAffix || e.bossEnraged) {
      const auraCol =
        e.bossEnraged
          ? e.kind === 'star_eater' ? '#e879f9' : e.kind === 'dreadlord' ? '#2dd4bf' : '#f43f5e'
          : e.eliteAffix === 'shielded' ? '#38bdf8'
          : e.eliteAffix === 'vampiric' ? '#f43f5e'
          : e.eliteAffix === 'volatile' ? '#fb923c'
          : '#c084fc';
      ctx.save();
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = e.bossEnraged ? 4 : 3;
      ctx.globalAlpha = 0.72;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + (isBoss ? 22 : 10), e.radius + 9, (e.radius + 9) * 0.52, 0, this.worldTime * 2, this.worldTime * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Arcane Champion rotating twin laser beams
    if (e.eliteAffix === 'arcane' && e.spawnAlpha >= 0.9) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.68;
      for (let arm = 0; arm < 2; arm++) {
        const ang = e.arcaneAngle + arm * Math.PI;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(ang) * 14, e.y + Math.sin(ang) * 14);
        ctx.lineTo(e.x + Math.cos(ang) * 96, e.y + Math.sin(ang) * 96);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 2;
      for (let arm = 0; arm < 2; arm++) {
        const ang = e.arcaneAngle + arm * Math.PI;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(ang) * 14, e.y + Math.sin(ang) * 14);
        ctx.lineTo(e.x + Math.cos(ang) * 96, e.y + Math.sin(ang) * 96);
        ctx.stroke();
      }
      ctx.restore();
    }

    const inSpace = getFloorTheme(this.themeFloor).realm === 3;
    const hoverY = inSpace ? Math.sin(this.worldTime * 3.8 + e.id * 1.3) * 4 : 0;
    if (inSpace) {
      // Zero-G thruster glow instead of ground shadow
      ctx.save();
      ctx.fillStyle = isBoss ? 'rgba(232, 121, 249, 0.35)' : 'rgba(103, 232, 249, 0.28)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + (isBoss ? 22 : 10) + hoverY, e.radius * 0.72, e.radius * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + (isBoss ? 24 : 11), e.radius, e.radius * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(Math.round(e.x), Math.round(e.y + hoverY - (isBoss ? 14 : 6) - (isGoblin ? Math.abs(bounce) * 4 : 0)));
    ctx.scale(e.facing * sx, sy);
    if (e.telegraphTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 2.5, 0);
    }
    ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), w, h);

    // Subtle low-HP armor crack marks below 50% HP
    if (e.hp < e.maxHp * 0.5 && e.hurtTimer <= 0) {
      ctx.strokeStyle = e.bossEnraged ? '#fde047' : 'rgba(244, 63, 94, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.16, -h * 0.12);
      ctx.lineTo(0, 0);
      ctx.lineTo(w * 0.14, h * 0.1);
      ctx.stroke();
    }
    ctx.restore();

    // Frontal energy shield arc for Shielded Elite Champion
    if (e.eliteAffix === 'shielded') {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      const baseAng = e.facing === 1 ? 0 : Math.PI;
      ctx.beginPath();
      ctx.arc(e.x, e.y - 6, e.radius + 10, baseAng - 0.9, baseAng + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Small status effect dots above enemy (Burn / Frost / Poison / Shock)
    const statusCols: string[] = [];
    if (e.burnTimer > 0) statusCols.push('#fb923c');
    if (e.slowTimer > 0) statusCols.push('#67e8f9');
    if (e.poisonTimer > 0) statusCols.push('#4ade80');
    if (e.shockTimer > 0) statusCols.push('#fde047');

    // Small enemy HP bar only when damaged or elite/goblin
    if (!isBoss && (e.hp < e.maxHp || e.eliteAffix || isGoblin)) {
      const bw = e.eliteAffix ? 34 : 26;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - h * 0.5 - 12);
      if (e.eliteAffix) {
        ctx.font = 'bold 8px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle =
          e.eliteAffix === 'shielded' ? '#7dd3fc'
          : e.eliteAffix === 'vampiric' ? '#fda4af'
          : e.eliteAffix === 'volatile' ? '#fdba74'
          : '#e9d5ff';
        ctx.fillText(e.eliteAffix.toUpperCase(), e.x, by - 4);
      } else if (isGoblin) {
        ctx.font = 'bold 8px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`GOBLIN ${Math.ceil(e.fleeTimer)}s`, e.x, by - 4);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = isGoblin ? '#fde047' : e.slowTimer > 0 ? '#67e8f9' : '#f43f5e';
      ctx.fillRect(bx, by, Math.round(bw * Math.max(0, e.hp / e.maxHp)), 4);

      if (statusCols.length > 0) {
        statusCols.forEach((sc, idx) => {
          ctx.fillStyle = sc;
          ctx.fillRect(Math.round(bx + idx * 7), by + 6, 5, 5);
        });
      }
    }
  }

  private drawOrbitRunes(ctx: CanvasRenderingContext2D) {
    const orbitLvl = this.upgradeLevels.get('orbit_blades') ?? 0;
    if (orbitLvl <= 0) return;
    const count = 1 + orbitLvl;
    const dist = 62 + orbitLvl * 6;
    for (let i = 0; i < count; i++) {
      const ang = this.orbitAngle + (i / count) * Math.PI * 2;
      const ox = this.player.x + Math.cos(ang) * dist;
      const oy = this.player.y + Math.sin(ang) * dist;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(this.worldTime * 8);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
  }

  private drawSlashes(ctx: CanvasRenderingContext2D) {
    for (const s of this.slashes) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y - 6);
      ctx.globalAlpha = t;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = (s.heavy ? 24 : 16) * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.78, s.angle - s.arc / 2, s.angle + s.arc / 2);
      ctx.stroke();

      ctx.strokeStyle = s.coreColor;
      ctx.lineWidth = (s.heavy ? 10 : 6) * t;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.82, s.angle - s.arc * 0.42, s.angle + s.arc * 0.42);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D) {
    for (const r of this.rings) {
      const t = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = t * 0.8;
      if (r.fill) {
        ctx.fillStyle = r.color;
        ctx.globalAlpha = t * 0.16;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = t * 0.85;
      }
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * t;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLightning(ctx: CanvasRenderingContext2D) {
    for (const l of this.lightning) {
      const t = l.life / l.maxLife;
      ctx.save();
      ctx.globalAlpha = t;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      l.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D) {
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle);
      if (pr.kind === 'arrow') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -3, 20, 6);
        ctx.fillStyle = pr.color;
        ctx.fillRect(-9, -2, 16, 4);
        ctx.fillStyle = pr.coreColor;
        ctx.fillRect(5, -2, 5, 4);
      } else {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pr.coreColor;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D) {
    const inSpace = getFloorTheme(this.themeFloor).realm === 3;
    const pulse = 0.85 + Math.sin(this.worldTime * 5.2) * 0.15;
    for (const pk of this.pickups) {
      const bob = Math.sin(this.worldTime * 5.5 + pk.bobOffset) * 3.2;
      const py = pk.y + bob;
      ctx.save();
      ctx.translate(Math.round(pk.x), Math.round(py));

      if (pk.kind === 'gold' || pk.kind === 'gold_lg') {
        const isLg = pk.kind === 'gold_lg';
        const haloColor = inSpace
          ? isLg ? 'rgba(232, 121, 249, 0.34)' : 'rgba(103, 232, 249, 0.28)'
          : isLg ? 'rgba(253, 224, 71, 0.36)' : 'rgba(250, 204, 21, 0.26)';
        const ringColor = inSpace
          ? isLg ? '#f0abfc' : '#67e8f9'
          : isLg ? '#fef08a' : '#facc15';
        const sz = isLg ? 26 : 20;
        const r = (isLg ? 14 : 11) * pulse;
        ctx.fillStyle = haloColor;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ringColor;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        const key = inSpace ? (isLg ? 'credit_lg' : 'credit') : (isLg ? 'gold_lg' : 'gold');
        const img = sprites.getProp(key);
        if (img) {
          ctx.drawImage(img, Math.round(-sz / 2), Math.round(-sz / 2), sz, sz);
        }
      } else if (pk.kind === 'potion') {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
        ctx.beginPath();
        ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fda4af';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        const img = sprites.getProp('potion');
        if (img) ctx.drawImage(img, -12, -12, 24, 24);
      } else {
        const isLg = pk.kind === 'xp_lg';
        const isMd = pk.kind === 'xp_md';
        const halo = isLg ? 'rgba(245, 158, 11, 0.34)' : isMd ? 'rgba(168, 85, 247, 0.3)' : 'rgba(56, 189, 248, 0.28)';
        const sz = isLg ? 24 : isMd ? 20 : 16;
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, (sz * 0.56) * pulse, 0, Math.PI * 2);
        ctx.fill();
        const img = sprites.getProp(pk.kind);
        if (img) ctx.drawImage(img, Math.round(-sz / 2), Math.round(-sz / 2), sz, sz);
      }

      // Crisp specular twinkle dot on high-value drops
      if ((pk.kind === 'gold_lg' || pk.kind === 'xp_lg' || pk.kind === 'potion') && Math.sin(this.worldTime * 8 + pk.bobOffset * 2) > 0.35) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(6, -10, 3, 3);
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    const theme = getFloorTheme(this.themeFloor);
    // Floating ambient embers (or twinkling cosmic stardust in Space Realm III!)
    for (let i = 0; i < this.ambientEmbers.length; i++) {
      const em = this.ambientEmbers[i];
      ctx.fillStyle =
        theme.realm === 3
          ? i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#e879f9' : '#f8fafc'
          : theme.torchColor;
      ctx.globalAlpha = em.a * (theme.realm === 3 ? 0.65 : 0.55);
      ctx.fillRect(Math.round(em.x), Math.round(em.y), em.s, em.s);
    }
    ctx.globalAlpha = 1;

    for (const pt of this.particles) {
      const t = pt.life / pt.maxLife;
      ctx.globalAlpha = pt.fade ? t : 1;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y - pt.z), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = 'center';
    for (const ft of this.texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      const size = Math.round(13 * ft.scale);
      ctx.font = `700 ${size}px "Silkscreen", monospace`;
      ctx.fillStyle = '#090d16';
      ctx.fillText(ft.text, Math.round(ft.x + 1.5), Math.round(ft.y + 1.5));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.restore();
    }
  }

  private pushHud() {
    const boss = this.enemies.find((e) => e.kind === 'warden' || e.kind === 'dreadlord' || e.kind === 'star_eater');
    const theme = getFloorTheme(this.themeFloor);
    const clsDef = HERO_CLASSES[this.meta.selectedClass];
    const inSpace = theme.realm === 3;
    const activeUpgrades = [
      ...(this.skillRanks.dash > 1
        ? [{ id: 'skill_dash', name: inSpace ? 'Jetpack' : clsDef.dashSkillName, level: this.skillRanks.dash, accent: inSpace ? '#fb923c' : '#60a5fa', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill1 > 1
        ? [{ id: 'skill_1', name: clsDef.skillName, level: this.skillRanks.skill1, accent: '#fbbf24', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill2 > 1
        ? [{ id: 'skill_2', name: clsDef.skill2Name, level: this.skillRanks.skill2, accent: '#38bdf8', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill3 > 1
        ? [{ id: 'skill_3', name: clsDef.skill3Name, level: this.skillRanks.skill3, accent: '#34d399', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill4 > 1
        ? [{ id: 'skill_4', name: clsDef.skill4Name, level: this.skillRanks.skill4, accent: '#67e8f9', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.shield > 1
        ? [{ id: 'skill_shield', name: 'Aegis Shield', level: this.skillRanks.shield, accent: '#38bdf8', kind: 'skill' as const }]
        : []),
      ...Array.from(this.upgradeLevels.entries()).map(([id, level]) => {
        const def = UPGRADE_CATALOG.find((u) => u.id === id)!;
        const name =
          id === 'tempest_coil'
            ? `${clsDef.skill2Name}+`
            : id === 'sanctuary_ward'
            ? `${clsDef.skill3Name}+`
            : id === 'glacier_core'
            ? `${clsDef.skill4Name}+`
            : def.name;
        return { id, name, level, accent: def.accent, kind: def.kind };
      }),
    ];

    const minimap: MinimapBlip[] = [
      { nx: this.player.x / ARENA_W, ny: this.player.y / ARENA_H, kind: 'player' },
      { nx: this.altarX / ARENA_W, ny: this.altarY / ARENA_H, kind: 'altar' },
    ];
    if (boss) {
      minimap.push({ nx: boss.x / ARENA_W, ny: boss.y / ARENA_H, kind: 'boss' });
    }
    const gob = this.enemies.find((e) => e.kind === 'loot_goblin');
    if (gob) {
      minimap.push({ nx: gob.x / ARENA_W, ny: gob.y / ARENA_H, kind: 'goblin' });
    }
    for (const pr of this.props) {
      if (pr.opened) continue;
      if (pr.kind === 'mystery_box') {
        minimap.push({ nx: pr.x / ARENA_W, ny: pr.y / ARENA_H, kind: 'mystery' });
      } else if (pr.kind === 'chest') {
        minimap.push({ nx: pr.x / ARENA_W, ny: pr.y / ARENA_H, kind: 'chest' });
      } else if (pr.kind === 'shrine_frenzy' || pr.kind === 'shrine_magnet') {
        minimap.push({ nx: pr.x / ARENA_W, ny: pr.y / ARENA_H, kind: 'shrine' });
      }
    }

    const stage = getStageDef(this.meta.selectedStage);
    const activeDiff = this.getActiveDifficulty();
    const bossLabel =
      boss?.kind === 'star_eater'
        ? 'Eclipse Sovereign'
        : boss?.kind === 'dreadlord'
        ? 'Primal Leviathan'
        : 'Citadel Warden';
    const stageShort =
      stage.realm === 3
        ? `Orbital ${stage.realmStageIndex}`
        : stage.realm === 2
        ? `Wilds ${stage.realmStageIndex}`
        : `Stage ${stage.id}`;
    const displayFloorLabel =
      this.meta.selectedMode === 'campaign'
        ? `${stageShort}: ${stage.name}`
        : this.meta.selectedMode === 'daily'
        ? `Daily: ${getDailyChallengeDef().title}`
        : theme.floorName;

    const primaryOpp = this.getPrimaryOppRemote();
    const localAliveFlag = !this.mpDown && !this.mpEliminated && this.player.hp > 0;
    const allParticipants = [
      { team: this.mpTeam, alive: localAliveFlag },
      ...this.getAllRemotes().map((r) => ({
        team: r.team ?? (r.slot < 2 ? ('blue' as const) : ('red' as const)),
        alive: r.alive && !r.downed && !r.eliminated,
      })),
    ];
    const mpTeamBlueTotal = allParticipants.filter((m) => m.team === 'blue').length;
    const mpTeamRedTotal = allParticipants.filter((m) => m.team === 'red').length;
    const mpTeamBlueAlive = allParticipants.filter((m) => m.team === 'blue' && m.alive).length;
    const mpTeamRedAlive = allParticipants.filter((m) => m.team === 'red' && m.alive).length;

    this.onHudUpdate({
      state: this.state,
      heroClass: this.meta.selectedClass,
      heroSkin: this.meta.selectedSkin,
      difficulty: activeDiff,
      gameMode: this.meta.selectedMode,
      stageNumber: stage.id,
      stageName: stage.name,
      stageStarsEarned: this.stageStarsEarned,
      stageBonusGold: this.stageBonusGold,
      nextStageUnlocked: this.nextStageUnlocked,
      touchMode: this.meta.touchMode,
      touchSize: this.meta.touchSize,
      forceTouchControls: this.meta.forceTouchControls,
      hp: Math.ceil(this.player.hp),
      maxHp: Math.ceil(this.player.maxHp),
      xp: Math.floor(this.player.xp),
      xpToNext: this.player.xpToNext,
      level: this.player.level,
      floor: this.meta.selectedMode === 'campaign' ? stage.id : this.floor,
      floorName: displayFloorLabel,
      floorProgress: Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget)),
      altarPhase: this.altarPhase,
      bossName: boss
        ? this.meta.selectedMode === 'campaign'
          ? `${stageShort} ${bossLabel}`
          : `${bossLabel} · Floor ${this.floor}`
        : null,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      gold: this.runGold,
      totalBankGold: this.meta.gold,
      score: this.score,
      kills: this.kills,
      combo: this.combo,
      bestRunCombo: this.bestRunCombo,
      timeSeconds: this.timeSeconds,
      dashReadyRatio: inSpace
        ? Math.max(0, Math.min(1, this.jetpackFuel / Math.max(1, this.jetpackMaxFuel)))
        : 1 - Math.min(1, this.player.dashTimer / Math.max(0.01, this.player.dashCooldown)),
      dashSkillName: inSpace ? 'Jetpack' : clsDef.dashSkillName,
      dashShortLabel: inSpace ? 'JET' : clsDef.dashShortLabel,
      skillReadyRatio: 1 - Math.min(1, this.player.skillTimer / Math.max(0.01, this.player.skillCooldown)),
      skillName: clsDef.skillName,
      skillShortLabel: clsDef.skillShortLabel,
      skill2ReadyRatio: 1 - Math.min(1, this.player.skill2Timer / Math.max(0.01, this.player.skill2Cooldown)),
      skill2Name: clsDef.skill2Name,
      skill2ShortLabel: clsDef.skill2ShortLabel,
      skill3ReadyRatio: 1 - Math.min(1, this.player.skill3Timer / Math.max(0.01, this.player.skill3Cooldown)),
      skill3Name: clsDef.skill3Name,
      skill3ShortLabel: clsDef.skill3ShortLabel,
      skill4ReadyRatio: 1 - Math.min(1, this.player.skill4Timer / Math.max(0.01, this.player.skill4Cooldown)),
      skill4Name: clsDef.skill4Name,
      skill4ShortLabel: clsDef.skill4ShortLabel,
      jetpackActive: this.jetpackActive,
      jetpackOverheated: this.jetpackOverheated,
      slayBoostCount: this.slayBoostCount,
      slayBoostTarget: this.slayBoostTarget,
      skillPoints: this.skillPoints,
      skillRanks: { ...this.skillRanks },
      skillMaxRank: 5,
      mysteryChoices: this.mysteryChoices,
      activeBuff:
        this.frenzyTimer > 0
          ? { kind: 'frenzy', label: 'Frenzy', timeLeft: this.frenzyTimer, maxTime: 8.5 }
          : null,
      stats: {
        damage: Math.round(this.player.damage),
        moveSpeed: Math.round(this.player.moveSpeed),
        critChance: Math.round(this.player.critChance * 100),
        armor: Math.round(this.player.armor),
        attackSpeed: Number((1 / Math.max(0.1, this.player.attackCooldown)).toFixed(2)),
        magnetRadius: Math.round(this.player.magnetRadius),
      },
      minimap,
      toast: this.toast
        ? { title: this.toast.title, subtitle: this.toast.subtitle, color: this.toast.color, id: this.toast.id }
        : null,
      activeUpgrades,
      floorBanner:
        this.floorBannerTimer > 0
          ? {
              floor: this.meta.selectedMode === 'campaign' ? stage.id : this.floor,
              name:
                this.meta.selectedMode === 'campaign'
                  ? stage.name
                  : this.meta.selectedMode === 'daily'
                  ? getDailyChallengeDef().title
                  : theme.floorName,
              alpha: Math.min(1, this.floorBannerTimer * 0.9),
            }
          : null,
      isNewBestScore: this.isNewBestScore,
      isNewBestFloor: this.isNewBestFloor,
      muted: this.meta.muted,
      showMinimap: this.meta.showMinimap,
      lastRunCause: this.lastRunCause,
      lastDropRelic: this.lastDropRelic,
      mpMatchResult: this.mpMatchResult,
      oppName: primaryOpp?.name ?? null,
      oppHp: primaryOpp ? Math.max(0, Math.ceil(primaryOpp.hp)) : 0,
      oppMaxHp: primaryOpp ? primaryOpp.maxHp : 0,
      mpCountdown: this.mpCountdown,
      duelRingRadius: this.duelRingRadius,
      duelSuddenDeath: (this.mpMode === 'duel_1v1' || this.mpMode === 'team_2v2') && !this.mpRoundBreak && this.timeSeconds >= 75,
      inSpaceRealm: theme.realm === 3,
      coinStreak: this.coinStreak,
      coinMult: Number((1 + Math.max(0, this.coinStreak - 1) * 0.1).toFixed(1)),
      reviveReady: this.hasReviveFeather,
      shieldHp: Math.round(this.tempShieldHp + this.energyShield),
      maxShieldHp: Math.max(Math.round(this.maxEnergyShield), Math.round(this.tempShieldHp + this.energyShield)),
      braking: this.input.brake,
      shieldReadyRatio: 1 - Math.min(1, this.player.shieldTimer / Math.max(0.01, this.player.shieldCooldown)),
      shieldActive: this.tempShieldTimer > 0 && this.tempShieldHp > 0,
      tempShieldHp: Math.round(this.tempShieldHp),
      isBossRound: this.isCurrentRoundBossRound(),
      mpDown: this.mpDown,
      downedBleedout: Number(this.downedBleedout.toFixed(1)),
      canReviveTeammate: Boolean(this.reviveTargetId),
      reviveProgress: Number(this.reviveProgress.toFixed(2)),
      reviveTargetName: this.reviveTargetName,
      mpTeamBlueAlive,
      mpTeamRedAlive,
      mpTeamBlueTotal,
      mpTeamRedTotal,
      mpRoundsToWin: this.mpRoundsToWin,
      mpRoundNumber: this.mpRoundNumber,
      mpBlueWins: this.mpBlueWins,
      mpRedWins: this.mpRedWins,
      mpRoundBanner: this.mpRoundBanner,
    });
  }
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

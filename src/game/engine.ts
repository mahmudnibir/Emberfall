import { sound } from './audio';
import type { MultiplayerClient } from './net';
import { sprites } from './sprites';
import {
  CampUpgradeDef,
  CombatSyncEvent,
  CoopWorldSync,
  DifficultyId,
  EnemyEntity,
  EnemyKind,
  FloatingText,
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
  RemotePlayerSync,
  RingEffect,
  RoomLobbyState,
  RoomPlayerInfo,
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
  DIFFICULTIES,
  FLOOR_THEMES,
  getCampCost,
  getCampInvestedGold,
  getFloorTheme,
  getStageDef,
  HERO_CLASSES,
  HERO_SKINS,
  loadMeta,
  saveMeta,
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
  joyX: number;
  joyY: number;
  mouseWorldX: number;
  mouseWorldY: number;
  mouseActive: boolean;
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

  private floor = 1;
  private themeFloor = 1;
  private mapLayout: MapLayoutId = 'courtyard';
  private floorKills = 0;
  private floorKillsTarget = 16;
  private altarPhase: 'charging' | 'boss' | 'portal' = 'charging';
  private altarX = ARENA_W / 2;
  private altarY = 126;
  private floorBannerTimer = 0;
  private floorFadeAlpha = 0;
  private ascending = false;
  private ascendTimer = 0;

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
  private skillRanks: SkillRanks = { dash: 1, skill1: 1, skill2: 1, skill3: 1, skill4: 1 };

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
    joyX: 0,
    joyY: 0,
    mouseWorldX: ARENA_W / 2,
    mouseWorldY: ARENA_H / 2,
    mouseActive: false,
  };

  private tilePatternCanvas: HTMLCanvasElement | null = null;
  private cachedThemeKey = '';

  private netClient: MultiplayerClient | null = null;
  private mpMode: 'solo' | 'duel_1v1' | 'coop' = 'solo';
  private mpSlot: 0 | 1 = 0;
  private mpDown = false;
  private remotePlayer: RemotePlayerSync | null = null;
  private mpSyncTimer = 0;
  private coopWorldTimer = 0;
  private mpCountdown = 0;
  private mpMatchResult: MultiplayerMatchResult | null = null;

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
    this.meta.selectedClass = hero;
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
    if (stageId > this.meta.unlockedStage && stageId !== 1) return;
    sound.playClick();
    this.meta.selectedStage = Math.max(1, Math.min(CAMPAIGN_STAGES.length, stageId));
    this.meta.selectedMode = 'campaign';
    saveMeta(this.meta);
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
    this.mpDown = false;
    this.remotePlayer = null;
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

  startGame() {
    sound.unlock();
    sound.playClick();
    this.mpMode = 'solo';
    this.mpDown = false;
    this.remotePlayer = null;
    this.mpMatchResult = null;
    if (this.meta.selectedMode === 'duel_1v1' || this.meta.selectedMode === 'coop') {
      this.meta.selectedMode = 'campaign';
    }
    this.resetWorld(this.meta.selectedClass, false);
    this.state = 'PLAYING';
    this.floorBannerTimer = 2.4;
    this.pushHud();
  }

  startMultiplayerMatch(room: RoomLobbyState, myPlayerId: string) {
    sound.unlock();
    sound.playAscend();
    const me = room.players.find((p) => p.id === myPlayerId) ?? room.players[0];
    const opp = room.players.find((p) => p.id !== me.id) ?? null;

    this.mpMode = room.mode;
    this.mpSlot = me.slot;
    this.mpDown = false;
    this.mpMatchResult = null;
    this.mpCountdown = 0;
    this.meta.selectedClass = me.heroClass;
    this.meta.selectedSkin = me.heroSkin;
    this.meta.selectedMode = room.mode;

    this.resetWorld(me.heroClass, false);
    this.themeFloor = room.mapTheme;
    this.mapLayout = getFloorTheme(room.mapTheme).defaultLayout;
    this.cachedThemeKey = '';
    this.setupFloorProps();

    this.player.maxHp = me.maxHp;
    this.player.hp = me.hp;
    this.player.x = me.slot === 0 ? 280 : ARENA_W - 280;
    this.player.y = ARENA_H / 2 + 20;
    this.player.facing = me.slot === 0 ? 1 : -1;
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    if (room.mode === 'duel_1v1') {
      this.enemies = [];
      // Spawn a central mystery box in 1v1 arena for tactical contesting
      this.props.push({
        x: ARENA_W / 2,
        y: ARENA_H / 2 + 20,
        kind: 'mystery_box',
        radius: 17,
        hp: 1,
        maxHp: 1,
        hurtTimer: 0,
        opened: false,
        seed: 77,
      });
    } else if (room.mode === 'coop' && me.slot === 1) {
      this.enemies = [];
    }

    this.remotePlayer = opp
      ? {
          id: opp.id,
          slot: opp.slot,
          name: opp.name,
          heroClass: opp.heroClass,
          heroSkin: opp.heroSkin,
          x: opp.slot === 0 ? 280 : ARENA_W - 280,
          y: ARENA_H / 2 + 20,
          vx: 0,
          vy: 0,
          facing: opp.slot === 0 ? 1 : -1,
          aimAngle: 0,
          animState: 'idle',
          animTime: 0,
          hp: opp.hp,
          maxHp: opp.maxHp,
          alive: true,
        }
      : null;

    this.state = 'PLAYING';
    this.floorBannerTimer = 2.2;
    this.showToast(
      room.mode === 'duel_1v1' ? '1v1 Arena Duel!' : 'Co-op Survival!',
      opp ? `VS ${opp.name} · Room ${room.code}` : `Room ${room.code}`,
      room.mode === 'duel_1v1' ? '#f43f5e' : '#38bdf8'
    );
    this.pushHud();
  }

  syncRemotePlayer(remote: RemotePlayerSync) {
    if (this.mpMode === 'solo') return;
    if (this.mpMode === 'duel_1v1' && this.remotePlayer) {
      this.remotePlayer = {
        ...remote,
        hp: this.remotePlayer.hp,
        maxHp: this.remotePlayer.maxHp,
        alive: this.remotePlayer.alive,
      };
    } else {
      this.remotePlayer = remote;
    }
  }

  applyRemoteCombatEvent(ev: CombatSyncEvent) {
    if (this.mpMode === 'solo' || this.state !== 'PLAYING') return;
    if (ev.kind === 'slash') {
      this.slashes.push({
        x: ev.x,
        y: ev.y,
        angle: ev.angle,
        arc: ev.arc,
        radius: ev.radius,
        life: 0.2,
        maxLife: 0.2,
        color: this.mpMode === 'duel_1v1' ? '#fb7185' : ev.color,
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
        color: this.mpMode === 'duel_1v1' ? '#fb7185' : ev.color,
        coreColor: ev.coreColor,
        pierce: ev.pierce,
        hitIds: new Set([-1001]),
        kind: ev.projKind,
        isCrit: ev.isCrit,
        angle: ev.angle,
      });
    } else if (ev.kind === 'ring') {
      this.spawnRing(ev.x, ev.y, 14, ev.maxRadius, 0.36, this.mpMode === 'duel_1v1' ? '#fb7185' : ev.color, ev.lineWidth, true);
    } else if (ev.kind === 'lightning') {
      this.lightning.push({ points: ev.points, life: 0.2, maxLife: 0.2, color: ev.color });
    }
  }

  applyMpHpSync(
    matchTime: number,
    players: Array<{ id: string; hp: number; maxHp: number; alive: boolean; score: number; kills: number }>
  ) {
    if (this.mpMode === 'solo') return;
    const myId = this.netClient?.playerId;
    const me = players.find((p) => p.id === myId);
    const opp = players.find((p) => p.id !== myId);
    if (me && this.mpMode === 'duel_1v1') {
      this.player.hp = me.hp;
      this.player.maxHp = me.maxHp;
      this.score = me.score;
      this.kills = me.kills;
    }
    if (opp && this.remotePlayer) {
      this.remotePlayer.hp = opp.hp;
      this.remotePlayer.maxHp = opp.maxHp;
      this.remotePlayer.alive = opp.alive;
    }
    this.timeSeconds = matchTime;
    this.pushHud();
  }

  applyPvpDamageTaken(damage: number, knockX: number, knockY: number, isCrit: boolean) {
    if (this.mpMode !== 'duel_1v1' || this.state !== 'PLAYING') return;
    const p = this.player;
    p.hurtTimer = 0.24;
    p.vx += knockX;
    p.vy += knockY;
    this.shakeMag = Math.max(this.shakeMag, 8);
    sound.playHurt();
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
        radius: se.kind === 'warden' ? 28 : se.kind === 'golem' ? 18 : 13,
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
        bossPhase: 0,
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
    if (this.mpMode !== 'coop') return;
    this.mpDown = false;
    this.player.hp = Math.max(10, hp);
    this.player.invulnTimer = 2.0;
    this.player.animState = 'idle';
    sound.playPickup('potion');
    this.spawnRing(this.player.x, this.player.y, 12, 84, 0.45, '#4ade80', 4, true);
    this.showToast('Revived!', 'Your teammate brought you back into battle!', '#4ade80');
    this.pushHud();
  }

  handleMpMatchOver(payload: {
    winnerId: string | null;
    winnerName: string;
    reason: string;
    matchTime: number;
    players: RoomPlayerInfo[];
  }) {
    if (this.mpMode === 'solo') return;
    const myId = this.netClient?.playerId;
    const me = payload.players.find((p) => p.id === myId);
    const opp = payload.players.find((p) => p.id !== myId);
    const won = payload.winnerId === myId || (this.mpMode === 'coop' && payload.winnerId !== null);
    const goldEarned = won ? 65 : 28;

    this.meta.gold += goldEarned + this.runGold;
    this.meta.totalRuns += 1;
    this.meta.totalKills += this.kills;
    saveMeta(this.meta);

    this.mpMatchResult = {
      mode: this.mpMode,
      won,
      winnerName: payload.winnerName,
      myName: me?.name ?? 'You',
      myKills: me?.kills ?? this.kills,
      oppName: opp?.name ?? 'Opponent',
      oppKills: opp?.kills ?? 0,
      score: me?.score ?? this.score,
      goldEarned: goldEarned + this.runGold,
      timeSeconds: payload.matchTime,
      reason: payload.reason,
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
    const next = Math.min(CAMPAIGN_STAGES.length, this.meta.selectedStage + 1);
    this.meta.selectedStage = next;
    this.meta.selectedMode = 'campaign';
    saveMeta(this.meta);
    this.startGame();
  }

  triggerDash() {
    sound.unlock();
    this.input.dashQueued = true;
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

  upgradeSkill(slot: SkillSlotId) {
    if (this.state !== 'PLAYING' || this.skillPoints <= 0) return;
    const cur = this.skillRanks[slot];
    if (cur >= 5) return;
    sound.unlock();
    this.skillPoints -= 1;
    const next = cur + 1;
    this.skillRanks[slot] = next;
    const p = this.player;

    let label = 'Dash';
    let color = '#60a5fa';
    if (slot === 'dash') {
      p.dashCooldown = Math.max(0.55, p.dashCooldown * 0.86);
      p.moveSpeed *= 1.05;
      p.dashTimer = 0;
      label = 'Dash';
      color = '#60a5fa';
    } else if (slot === 'skill1') {
      p.skillCooldown = Math.max(2.2, p.skillCooldown * 0.89);
      p.skillTimer = 0;
      label = HERO_CLASSES[this.meta.selectedClass].skillName;
      color = '#fbbf24';
    } else if (slot === 'skill2') {
      p.skill2Cooldown = Math.max(3.2, p.skill2Cooldown * 0.89);
      p.skill2Timer = 0;
      label = 'Arc Nova';
      color = '#38bdf8';
    } else if (slot === 'skill3') {
      p.skill3Cooldown = Math.max(4.0, p.skill3Cooldown * 0.9);
      p.skill3Timer = 0;
      label = 'Aegis Pulse';
      color = '#34d399';
    } else if (slot === 'skill4') {
      p.skill4Cooldown = Math.max(3.6, p.skill4Cooldown * 0.89);
      p.skill4Timer = 0;
      label = 'Frost Wrath';
      color = '#67e8f9';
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
    this.pushHud();
  }

  private grantSkillPoint(sourceLabel: string) {
    const hasOpenSlot = (Object.values(this.skillRanks) as number[]).some((r) => r < 5);
    if (hasOpenSlot) {
      this.skillPoints += 1;
      this.showToast(sourceLabel, 'Tap + Boost Mark on any skill (or 1–5) to upgrade!', '#fde047');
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
    if (this.state !== 'PLAYING') return;
    if (this.player.attackTimer > 0.14) return;
    const target = this.findNearestEnemy(this.player.x, this.player.y, this.player.attackRange + 85);
    if (target) {
      this.player.aimAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
      this.player.facing = Math.cos(this.player.aimAngle) >= 0 ? 1 : -1;
    }
    this.performPrimaryAttack();
    this.player.attackTimer = this.player.attackCooldown;
    this.player.attackAnimTimer = 0.24;
  }

  setKey(key: string, pressed: boolean) {
    const k = key.toLowerCase();
    if (k === 'w' || k === 'arrowup') this.input.up = pressed;
    if (k === 's' || k === 'arrowdown') this.input.down = pressed;
    if (k === 'a' || k === 'arrowleft') this.input.left = pressed;
    if (k === 'd' || k === 'arrowright') this.input.right = pressed;
    if (pressed && (k === ' ' || k === 'shift')) {
      this.input.dashQueued = true;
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
    if (pressed && this.state === 'PLAYING' && this.skillPoints > 0) {
      if (k === '1') this.upgradeSkill('dash');
      else if (k === '2') this.upgradeSkill('skill1');
      else if (k === '3') this.upgradeSkill('skill2');
      else if (k === '4') this.upgradeSkill('skill3');
      else if (k === '5') this.upgradeSkill('skill4');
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
  }

  private resetWorld(heroId: HeroClassId, isPreview: boolean) {
    const cls = HERO_CLASSES[heroId];
    const ranks = this.meta.campRanks;
    const mut = this.meta.mutators;

    const glassHpMult = !isPreview && mut.glassCannon ? 0.65 : 1;
    const glassDmgMult = !isPreview && mut.glassCannon ? 1.45 : 1;
    const turboSpdMult = !isPreview && mut.turboArena ? 1.22 : 1;

    const baseHp = Math.round((cls.maxHp + ranks.vitality * 16) * glassHpMult);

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
      moveSpeed: cls.moveSpeed * (1 + ranks.haste * 0.06) * turboSpdMult,
      damage: cls.damage * (1 + ranks.might * 0.09) * glassDmgMult,
      attackCooldown: cls.attackCooldown,
      attackTimer: 0.15,
      attackRange: cls.attackRange,
      critChance: cls.critChance,
      armor: cls.armor + ranks.ward,
      magnetRadius: 96,
      lifeLeech: 0,
      regenPerSec: ranks.mending * 0.6,
      dashCooldown: Math.max(0.95, 1.85 - ranks.haste * 0.1),
      dashTimer: 0,
      dashActiveTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      skillCooldown: cls.skillCooldown,
      skillTimer: 0,
      skill2Cooldown: 8.5,
      skill2Timer: 0,
      skill3Cooldown: 11.0,
      skill3Timer: 0,
      skill4Cooldown: 9.5,
      skill4Timer: 0,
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
    } else {
      this.floor = 1;
      this.themeFloor = this.meta.selectedMap > 0 ? this.meta.selectedMap : 1;
      this.mapLayout = getFloorTheme(this.themeFloor).defaultLayout;
      this.floorKillsTarget = 16;
    }
    this.floorKills = 0;
    this.stageStarsEarned = 0;
    this.stageBonusGold = 0;
    this.nextStageUnlocked = false;
    this.altarPhase = 'charging';
    this.ascending = false;
    this.ascendTimer = 0;
    this.floorFadeAlpha = 0;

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
    this.skillRanks = { dash: 1, skill1: 1, skill2: 1, skill3: 1, skill4: 1 };
    this.mysteryChoices = [];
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
    this.upgradeLevels.clear();
    this.orbitHitCooldown.clear();
    this.lightningTimer = 2.0;
    this.frostTimer = 3.2;
    this.emberTimer = 2.4;

    this.setupFloorProps();
    this.cachedThemeKey = '';
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;

    if (isPreview) {
      this.spawnEnemy('slime', ARENA_W / 2 - 220, ARENA_H / 2 + 120);
      this.spawnEnemy('skeleton', ARENA_W / 2 + 230, ARENA_H / 2 - 60);
      this.spawnEnemy('wraith', ARENA_W / 2 - 190, ARENA_H / 2 - 140);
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
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 18);
      return;
    }

    // Active PLAYING update
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 20);
      return;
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

    // Floor ascent transition fade
    if (this.ascending) {
      this.ascendTimer += dt;
      this.floorFadeAlpha = Math.min(1, this.ascendTimer / 0.42);
      if (this.ascendTimer >= 0.46) {
        this.completeAscend();
      }
      this.updateParticles(dt);
      return;
    } else if (this.floorFadeAlpha > 0) {
      this.floorFadeAlpha = Math.max(0, this.floorFadeAlpha - dt * 2.2);
    }

    this.spawnTorchParticles(dt);
    this.updatePlayer(dt);

    if (this.mpMode === 'duel_1v1') {
      this.updateProjectiles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
    } else if (this.mpMode === 'coop' && this.mpSlot === 1) {
      // Guest client in Co-op: enemies synced from host, still run passive weapons & combat locally
      this.updatePassiveWeapons(dt);
      this.updateProjectiles(dt);
      this.updateEffects(dt);
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFloatingText(dt);
      if (this.remotePlayer && !this.remotePlayer.alive && !this.mpDown) {
        if (Math.hypot(this.player.x - this.remotePlayer.x, this.player.y - this.remotePlayer.y) < 58) {
          this.netClient?.sendCoopRevive();
        }
      }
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
      if (this.mpMode === 'coop' && this.remotePlayer && !this.remotePlayer.alive && !this.mpDown) {
        if (Math.hypot(this.player.x - this.remotePlayer.x, this.player.y - this.remotePlayer.y) < 58) {
          this.netClient?.sendCoopRevive();
        }
      }
    }

    // Smoothly extrapolate remote hero & send multiplayer updates
    if (this.mpMode !== 'solo' && this.netClient) {
      if (this.remotePlayer) {
        this.remotePlayer.animTime += dt;
        this.remotePlayer.x = Math.max(40, Math.min(ARENA_W - 40, this.remotePlayer.x + this.remotePlayer.vx * dt * 0.4));
        this.remotePlayer.y = Math.max(60, Math.min(ARENA_H - 40, this.remotePlayer.y + this.remotePlayer.vy * dt * 0.4));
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
          animState: this.mpDown ? 'death' : this.player.animState,
          animTime: Number(this.player.animTime.toFixed(2)),
          hp: Math.max(0, Math.round(this.player.hp)),
          kills: this.kills,
        });
      }
      if (this.mpMode === 'coop' && this.mpSlot === 0) {
        this.coopWorldTimer += dt;
        if (this.coopWorldTimer >= 0.085) {
          this.coopWorldTimer = 0;
          const boss = this.enemies.find((e) => e.kind === 'warden');
          this.netClient.sendCoopWorld({
            floor: this.floor,
            themeFloor: this.themeFloor,
            floorProgress: Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget)),
            altarPhase: this.altarPhase,
            bossName: boss ? `Citadel Warden · Floor ${this.floor}` : null,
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
    const theme = getFloorTheme(this.floor);
    const braziers = this.props.filter((p) => p.kind === 'brazier');
    if (!braziers.length) return;
    const b = braziers[Math.floor(Math.random() * braziers.length)];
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

    // Passive HP regeneration
    if (p.regenPerSec > 0 && p.hp < p.maxHp) {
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

    if (this.mpDown) {
      p.animState = 'death';
      p.deathTimer += dt;
      return;
    }

    // Trigger Dash
    if (this.input.dashQueued) {
      this.input.dashQueued = false;
      if (p.dashTimer <= 0 && p.dashActiveTimer <= 0) {
        p.dashTimer = p.dashCooldown;
        p.dashActiveTimer = 0.19;
        p.invulnTimer = Math.max(p.invulnTimer, 0.25);
        if (this.mpMode === 'duel_1v1') {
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

    // Trigger Active Special Skills (E = Class Skill, Q = Arc Nova, F = Aegis Pulse, C = Frost Wrath)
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

    // Movement integration
    if (p.dashActiveTimer > 0) {
      p.dashActiveTimer -= dt;
      const dashSpeed = p.moveSpeed * 2.95;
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
    } else {
      const accel = 1 - Math.exp(-18 * dt);
      p.vx += (mx * p.moveSpeed - p.vx) * accel;
      p.vy += (my * p.moveSpeed - p.vy) * accel;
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

    // Update facing & aim direction (smart auto-aim at nearest foe or 1v1 opponent)
    const target = this.findNearestEnemy(p.x, p.y, p.attackRange + 110);
    const pvpTarget =
      this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= p.attackRange + 140
        ? this.remotePlayer
        : null;
    if (pvpTarget) {
      p.aimAngle = Math.atan2(pvpTarget.y - p.y, pvpTarget.x - p.x);
      if (Math.abs(mx) < 0.1 || p.attackAnimTimer > 0) {
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      }
    } else if (target) {
      p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
      if (Math.abs(mx) < 0.1 || p.attackAnimTimer > 0) {
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
      }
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
    if (p.dashActiveTimer > 0) {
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

    // Auto-attack cadence (boosted by Frenzy shrine buff!)
    const attackRateMult = this.frenzyTimer > 0 ? 1.55 : 1;
    p.attackTimer -= dt * attackRateMult;
    if (p.attackTimer <= 0) {
      const targetInRange = this.findNearestEnemy(p.x, p.y, p.attackRange + 55);
      const crateInRange = this.findNearestCrate(p.x, p.y, p.attackRange + 20);
      const oppInRange =
        this.mpMode === 'duel_1v1' &&
        this.remotePlayer?.alive &&
        Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= p.attackRange + 65
          ? this.remotePlayer
          : null;
      if (oppInRange || targetInRange || crateInRange) {
        const aimX = oppInRange ? oppInRange.x : targetInRange ? targetInRange.x : crateInRange!.x;
        const aimY = oppInRange ? oppInRange.y : targetInRange ? targetInRange.y : crateInRange!.y;
        p.aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
        this.performPrimaryAttack();
        p.attackTimer = p.attackCooldown;
        p.attackAnimTimer = 0.24;
      } else {
        p.attackTimer = 0.08;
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

      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive) {
        const dist = Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y);
        const angDiff = Math.abs(normalizeAngle(Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x) - p.aimAngle));
        if (dist <= range + 18 && angDiff <= arc * 0.62) {
          this.sendPvpStrike(p.damage, p.aimAngle, isPaladin ? 210 : 165);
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
      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive) {
        const dist = Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y);
        if (dist <= range + 16 && Math.abs(normalizeAngle(Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x) - p.aimAngle)) <= 1.05) {
          this.sendPvpStrike(p.damage, p.aimAngle, 110);
        }
      }
      for (const e of this.enemies) {
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= range + e.radius && Math.abs(normalizeAngle(Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle)) <= 1.0) {
          this.damageEnemy(e, p.damage, p.aimAngle, 95);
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

  private sendPvpStrike(baseDamage: number, angle: number, knockback: number, guaranteedCrit = false) {
    if (this.mpMode !== 'duel_1v1' || !this.remotePlayer?.alive) return;
    const isCrit = guaranteedCrit || Math.random() < this.player.critChance;
    const dmg = Math.max(2, Math.round(baseDamage * (isCrit ? 1.75 : 1)));
    const opp = this.remotePlayer;
    this.netClient?.sendPvpHit(dmg, Math.cos(angle) * knockback, Math.sin(angle) * knockback, isCrit);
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
      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= r + 16) {
        this.sendPvpStrike(p.damage * 2.4 * skillMult, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 270, true);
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
      if (this.mpMode === 'duel_1v1') this.netClient?.sendSelfHeal(healAmt);
      p.invulnTimer = Math.max(p.invulnTimer, 0.9 + s1Bonus * 0.12);
      this.spawnRing(p.x, p.y, 20, r, 0.42, '#fde047', 6, true);
      if (this.mpMode !== 'solo') {
        this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: r, color: '#fde047', lineWidth: 6 });
      }
      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= r + 16) {
        this.sendPvpStrike(p.damage * 2.2 * skillMult, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 290, true);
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
      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= r + 5) {
        this.sendPvpStrike(p.damage * 2.1 * skillMult, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 180, true);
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
      if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= r + 16) {
        this.sendPvpStrike(p.damage * 2.2 * skillMult, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 200, true);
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
    const p = this.player;
    const tempestLvl = (this.upgradeLevels.get('tempest_coil') ?? 0) + Math.max(0, this.skillRanks.skill2 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    p.skill2Timer = p.skill2Cooldown;
    p.attackAnimTimer = 0.28;
    sound.playLightning();
    this.shakeMag = Math.max(this.shakeMag, 6);

    const maxTargets = 4 + tempestLvl * 2;
    const range = 290 + tempestLvl * 30;
    const dmg = p.damage * (2.15 + tempestLvl * 0.6) * (1 + valorLvl * 0.15);

    this.spawnRing(p.x, p.y, 14, 118, 0.34, '#38bdf8', 5, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: 118, color: '#38bdf8', lineWidth: 5 });
    }
    this.spawnBurst(p.x, p.y, 16, '#7dd3fc', 210);

    if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= range) {
      this.spawnLightningArc(p.x, p.y - 10, this.remotePlayer.x, this.remotePlayer.y, '#38bdf8');
      this.netClient?.sendCombatEvent({
        kind: 'lightning',
        points: [{ x: p.x, y: p.y - 10 }, { x: this.remotePlayer.x, y: this.remotePlayer.y }],
        color: '#38bdf8',
      });
      this.sendPvpStrike(dmg, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 140, true);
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
      this.damageEnemy(target, dmg, Math.atan2(target.y - p.y, target.x - p.x), 120, true);
      prevX = target.x;
      prevY = target.y;
    }

    if (candidates.length === 0 && this.mpMode !== 'duel_1v1') {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        this.spawnLightningArc(p.x, p.y, p.x + Math.cos(ang) * 100, p.y + Math.sin(ang) * 100, '#38bdf8');
      }
    }
  }

  private castAegisPulse() {
    const p = this.player;
    const wardLvl = (this.upgradeLevels.get('sanctuary_ward') ?? 0) + Math.max(0, this.skillRanks.skill3 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    p.skill3Timer = p.skill3Cooldown;
    p.invulnTimer = Math.max(p.invulnTimer, 0.85 + wardLvl * 0.15);
    sound.playPickup('potion');
    this.shakeMag = Math.max(this.shakeMag, 5);

    const radius = 155 + wardLvl * 26;
    const healAmt = Math.round(p.maxHp * (0.16 + wardLvl * 0.05) * (1 + valorLvl * 0.1));
    this.healPlayer(healAmt);
    if (this.mpMode === 'duel_1v1') {
      this.netClient?.sendSelfHeal(healAmt);
    }

    this.spawnRing(p.x, p.y, 16, radius, 0.42, '#34d399', 6, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: radius, color: '#34d399', lineWidth: 6 });
    }
    this.spawnRing(p.x, p.y, 10, radius * 0.65, 0.3, '#a7f3d0', 3);
    this.spawnBurst(p.x, p.y, 20, '#34d399', 220);

    let cleared = 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.fromPlayer && Math.hypot(pr.x - p.x, pr.y - p.y) <= radius + pr.radius) {
        this.spawnBurst(pr.x, pr.y, 4, '#6ee7b7', 90);
        this.projectiles.splice(i, 1);
        cleared += 1;
      }
    }

    const knockForce = 320 + wardLvl * 50;
    const chipDmg = p.damage * (0.95 + wardLvl * 0.25) * (1 + valorLvl * 0.15);
    if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= radius + 16) {
      this.sendPvpStrike(chipDmg, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), knockForce);
    }
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= radius + e.radius) {
        this.damageEnemy(e, chipDmg, Math.atan2(e.y - p.y, e.x - p.x), knockForce);
      }
    }

    if (cleared > 0) {
      this.texts.push({
        x: p.x,
        y: p.y - 38,
        vy: -28,
        text: `WARD +${cleared}`,
        color: '#6ee7b7',
        life: 0.9,
        maxLife: 0.9,
        scale: 1,
      });
    }
  }

  private castFrostWrath() {
    const p = this.player;
    const glacierLvl = (this.upgradeLevels.get('glacier_core') ?? 0) + Math.max(0, this.skillRanks.skill4 - 1);
    const valorLvl = this.upgradeLevels.get('valor_surge') ?? 0;
    p.skill4Timer = p.skill4Cooldown;
    p.attackAnimTimer = 0.28;
    sound.playCast();
    this.shakeMag = Math.max(this.shakeMag, 6);

    const radius = 160 + glacierLvl * 22;
    const dmg = p.damage * (1.75 + glacierLvl * 0.52) * (1 + valorLvl * 0.15);
    const chillDur = 3.2 + glacierLvl * 0.65;

    this.spawnRing(p.x, p.y, 18, radius, 0.44, '#67e8f9', 6, true);
    if (this.mpMode !== 'solo') {
      this.netClient?.sendCombatEvent({ kind: 'ring', x: p.x, y: p.y, maxRadius: radius, color: '#67e8f9', lineWidth: 6 });
    }
    this.spawnRing(p.x, p.y, 10, radius * 0.6, 0.32, '#c084fc', 3);
    this.spawnBurst(p.x, p.y, 20, '#a5f3fc', 230);

    if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && Math.hypot(this.remotePlayer.x - p.x, this.remotePlayer.y - p.y) <= radius + 16) {
      this.sendPvpStrike(dmg, Math.atan2(this.remotePlayer.y - p.y, this.remotePlayer.x - p.x), 185, true);
    }

    for (const e of this.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= radius + e.radius) {
        e.slowTimer = Math.max(e.slowTimer, chillDur);
        this.damageEnemy(e, dmg, Math.atan2(e.y - p.y, e.x - p.x), 170, true);
      }
    }

    const shards = 8 + glacierLvl * 2;
    for (let i = 0; i < shards; i++) {
      const ang = (i / shards) * Math.PI * 2 + p.aimAngle;
      const proj: ProjectileEntity = {
        x: p.x + Math.cos(ang) * 16,
        y: p.y + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 410,
        vy: Math.sin(ang) * 410,
        radius: 6,
        damage: p.damage * (1.0 + glacierLvl * 0.25) * (1 + valorLvl * 0.15),
        life: 0.72,
        maxLife: 0.72,
        fromPlayer: true,
        color: '#67e8f9',
        coreColor: '#ecfeff',
        pierce: 2,
        hitIds: new Set(),
        kind: 'shard',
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
            this.damageEnemy(current, dmg, 0, 45);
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
    const mut = this.meta.mutators;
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
      this.altarPhase = 'boss';
      this.spawnBoss();
      return;
    }

    const diff = DIFFICULTIES[this.meta.difficulty];
    const swarmMult = this.meta.mutators.swarmFrenzy ? 1.45 : 1;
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
    const tier = Math.max(this.floor, this.themeFloor);
    let kind: EnemyKind = 'slime';
    if (tier <= 1) {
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
    const boss = this.spawnEnemy('warden', this.altarX, this.altarY + 54);
    this.spawnRing(boss.x, boss.y, 16, 130, 0.65, '#f43f5e', 6, true);
    this.texts.push({
      x: boss.x,
      y: boss.y - 48,
      vy: -24,
      text: 'WARDEN RISES!',
      color: '#fde047',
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
    };
    const cfg = configs[kind];
    const diff = DIFFICULTIES[this.meta.difficulty];
    const stage = this.meta.selectedMode === 'campaign' ? getStageDef(this.meta.selectedStage) : null;
    const hpBaseScale = stage ? stage.hpScale : theme.enemyHpScale;
    const dmgBaseScale = stage ? stage.dmgScale : theme.enemyDmgScale;
    const mutReward = this.getMutatorRewardMult();
    const turboMult = this.meta.mutators.turboArena ? 1.18 : 1;

    const hp = Math.round(cfg.hp * hpBaseScale * diff.enemyHpMult);
    const dmg = Math.round(cfg.dmg * dmgBaseScale * diff.enemyDmgMult);
    const e: EnemyEntity = {
      id: this.nextEnemyId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: cfg.r,
      facing: 1,
      hp,
      maxHp: hp,
      damage: dmg,
      speed: cfg.spd * turboMult,
      xpValue: Math.round(cfg.xp * (1 + (this.floor - 1) * 0.12)),
      goldChance: cfg.gold,
      scoreValue: Math.round(cfg.score * Math.max(1, this.floor * 0.75) * diff.rewardMult * mutReward),
      animTime: Math.random() * 5,
      hurtTimer: 0,
      knockX: 0,
      knockY: 0,
      attackTimer: kind === 'warden' ? 2.1 : 1.5 + Math.random() * 1.4,
      telegraphTimer: 0,
      telegraphType: 'none',
      chargeDirX: 0,
      chargeDirY: 0,
      chargeActiveTimer: 0,
      slowTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      bossPhase: 0,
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

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.45;
          this.damageEnemy(e, Math.max(5, Math.round(p.damage * 0.3)), 0, 0, false, true);
          if (e.hp <= 0) continue;
        }
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.facing = dx >= 0 ? 1 : -1;

      const slowFactor = e.slowTimer > 0 ? 0.52 : 1;

      if (e.kind === 'imp' || e.kind === 'necro') {
        const isNecro = e.kind === 'necro';
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const baseAng = Math.atan2(dy, dx);
            const count = isNecro ? 3 : 1;
            for (let k = 0; k < count; k++) {
              const ang = baseAng + (k - (count - 1) / 2) * 0.24;
              this.projectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * (isNecro ? 175 : 185),
                vy: Math.sin(ang) * (isNecro ? 175 : 185),
                radius: 7,
                damage: e.damage,
                life: 2.6,
                maxLife: 2.6,
                fromPlayer: false,
                color: isNecro ? '#a855f7' : '#f43f5e',
                coreColor: isNecro ? '#f3e8ff' : '#fde047',
                pierce: 0,
                hitIds: new Set(),
                kind: 'enemyOrb',
                isCrit: false,
                angle: ang,
              });
            }
            e.attackTimer = isNecro ? 3.2 : 2.8 + Math.random() * 1.1;
          }
        } else {
          const desired = isNecro ? 225 : 195;
          const moveScale = dist > desired + 25 ? 1 : dist < desired - 40 ? -0.6 : 0;
          e.vx = (dx / dist) * e.speed * slowFactor * moveScale;
          e.vy = (dy / dist) * e.speed * slowFactor * moveScale;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 350) {
            e.telegraphTimer = 0.52;
            e.telegraphType = 'orb';
          }
        }
      } else if (e.kind === 'wraith') {
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * 320;
          e.vy = e.chargeDirY * 320;
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            e.chargeDirX = dx / dist;
            e.chargeDirY = dy / dist;
            e.chargeActiveTimer = 0.28;
            e.telegraphType = 'none';
            e.attackTimer = 2.6 + Math.random();
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist < 240 && dist > 65) {
            e.telegraphTimer = 0.4;
            e.telegraphType = 'blink';
          }
        }
      } else if (e.kind === 'golem') {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            this.spawnRing(e.x, e.y, 14, 92, 0.34, '#f97316', 4, true);
            if (dist <= 92 + p.radius) {
              this.damagePlayer(Math.round(e.damage * 1.15), 'Crushed by an Obsidian Golem');
            }
            e.telegraphType = 'none';
            e.attackTimer = 3.2;
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && dist <= 105) {
            e.telegraphTimer = 0.65;
            e.telegraphType = 'slam';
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
      } else if (e.kind === 'warden') {
        if (e.chargeActiveTimer > 0) {
          e.chargeActiveTimer -= dt;
          e.vx = e.chargeDirX * 335;
          e.vy = e.chargeDirY * 335;
          if (Math.random() < 0.65) {
            this.particles.push({
              x: e.x,
              y: e.y + 8,
              z: 2,
              vx: 0,
              vy: -10,
              vz: 0,
              size: 4,
              color: '#f43f5e',
              life: 0.25,
              maxLife: 0.25,
              gravity: 0,
              fade: true,
            });
          }
        } else if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer <= 0) {
            if (e.telegraphType === 'slam') {
              this.shakeMag = Math.max(this.shakeMag, 9);
              this.spawnRing(e.x, e.y, 18, 128, 0.36, '#f43f5e', 5, true);
              if (dist <= 128 + p.radius) {
                this.damagePlayer(Math.round(e.damage * 1.15), 'Crushed by the Citadel Warden');
              }
              const orbCount = 8 + Math.min(8, this.floor);
              for (let k = 0; k < orbCount; k++) {
                const ang = (k / orbCount) * Math.PI * 2 + e.bossPhase * 0.25;
                this.projectiles.push({
                  x: e.x,
                  y: e.y,
                  vx: Math.cos(ang) * 185,
                  vy: Math.sin(ang) * 185,
                  radius: 8,
                  damage: Math.round(e.damage * 0.85),
                  life: 2.8,
                  maxLife: 2.8,
                  fromPlayer: false,
                  color: '#fb7185',
                  coreColor: '#fef08a',
                  pierce: 0,
                  hitIds: new Set(),
                  kind: 'enemyOrb',
                  isCrit: false,
                  angle: ang,
                });
              }
            } else if (e.telegraphType === 'charge') {
              e.chargeDirX = dx / dist;
              e.chargeDirY = dy / dist;
              e.chargeActiveTimer = 0.42;
              sound.playDash();
            }
            e.telegraphType = 'none';
            e.bossPhase = (e.bossPhase + 1) % 2;
            e.attackTimer = 2.65;
          }
        } else {
          e.vx = (dx / dist) * e.speed * slowFactor;
          e.vy = (dy / dist) * e.speed * slowFactor;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.telegraphType = e.bossPhase === 0 ? 'slam' : 'charge';
            e.telegraphTimer = 0.72;
          }
        }
      } else {
        e.vx = (dx / dist) * e.speed * slowFactor;
        e.vy = (dy / dist) * e.speed * slowFactor;
      }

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
        }
      }

      e.x += (e.vx + e.knockX) * dt;
      e.y += (e.vy + e.knockY) * dt;
      e.knockX *= Math.exp(-10 * dt);
      e.knockY *= Math.exp(-10 * dt);

      e.x = Math.max(WALL_PAD + e.radius, Math.min(ARENA_W - WALL_PAD - e.radius, e.x));
      e.y = Math.max(WALL_PAD + e.radius + 10, Math.min(ARENA_H - WALL_PAD - e.radius, e.y));

      if (Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 3) {
        const label = e.kind === 'warden' ? 'Slain by the Citadel Warden' : `Fallen on ${this.meta.selectedMode === 'campaign' ? `Stage ${this.floor}` : `Floor ${this.floor}`}`;
        this.damagePlayer(e.damage, label);
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    baseDamage: number,
    angle: number,
    knockback: number,
    guaranteedCrit = false,
    isBurn = false
  ) {
    if (e.hp <= 0) return;
    const isCrit = !isBurn && (guaranteedCrit || Math.random() < this.player.critChance);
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

    const kbResist = e.kind === 'warden' ? 0.12 : e.kind === 'golem' ? 0.25 : e.kind === 'knight' ? 0.45 : 1;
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
      text: isCrit ? `${dmg}!` : `${dmg}`,
      color: isBurn ? '#fb923c' : isCrit ? '#fde047' : '#f8fafc',
      life: isCrit ? 0.65 : 0.48,
      maxLife: isCrit ? 0.65 : 0.48,
      scale: isCrit ? 1.2 : 0.92,
    });

    this.spawnBurst(e.x, e.y, isCrit ? 7 : 3, isBurn ? '#f97316' : isCrit ? '#fde047' : '#fca5a5', isCrit ? 150 : 95);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity) {
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    sound.playEnemyDie();
    this.kills += 1;
    if (this.altarPhase === 'charging') {
      this.floorKills += 1;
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

    const burstColor =
      e.kind === 'slime' ? '#34d399' : e.kind === 'bat' ? '#a78bfa' : e.kind === 'imp' ? '#fb7185' : '#cbd5e1';
    this.spawnBurst(e.x, e.y, e.kind === 'warden' ? 28 : 9, burstColor, e.kind === 'warden' ? 220 : 125);

    // Drop XP gem(s)
    if (e.kind === 'warden') {
      this.hitStop = 0.08;
      this.shakeMag = Math.max(this.shakeMag, 12);
      this.altarPhase = 'portal';
      this.spawnRing(this.altarX, this.altarY, 12, 110, 0.7, '#fde047', 5, true);
      sound.playAscend();
      this.showToast('Warden Defeated!', 'Follow the golden arrow to ascend', '#fde047');
      this.texts.push({
        x: this.altarX,
        y: this.altarY - 26,
        vy: -26,
        text: 'STAIRS UNLOCKED!',
        color: '#fde047',
        life: 2.0,
        maxLife: 2.0,
        scale: 1.25,
      });
      // Boss shower of loot
      const rewardMult = DIFFICULTIES[this.meta.difficulty].rewardMult;
      for (let i = 0; i < 6; i++) {
        this.spawnPickup(e.x + (Math.random() - 0.5) * 44, e.y + (Math.random() - 0.5) * 44, 'xp_lg', Math.round(e.xpValue / 6));
        this.spawnPickup(e.x + (Math.random() - 0.5) * 44, e.y + (Math.random() - 0.5) * 44, 'gold', Math.round(10 * rewardMult));
      }
      this.spawnPickup(e.x, e.y, 'potion', 38);
      this.pushHud();
      return;
    }

    const gemKind = e.xpValue >= 28 ? 'xp_lg' : e.xpValue >= 16 ? 'xp_md' : 'xp_sm';
    this.spawnPickup(e.x, e.y, gemKind, e.xpValue);

    if (Math.random() < e.goldChance) {
      const greedMult = 1 + this.meta.campRanks.greed * 0.2;
      const diffMult = DIFFICULTIES[this.meta.difficulty].rewardMult;
      const mutMult = this.getMutatorRewardMult();
      this.spawnPickup(e.x + 8, e.y + 4, 'gold', Math.max(1, Math.round((2 + this.floor * 0.6) * greedMult * diffMult * mutMult)));
    }
    if (Math.random() < 0.045) {
      this.spawnPickup(e.x - 8, e.y + 4, 'potion', 28);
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
    this.toast = { title, subtitle, color, id: this.nextToastId++, timer: 3.1 };
  }

  private damagePlayer(rawAmount: number, cause: string) {
    if (this.mpMode === 'duel_1v1') return;
    const p = this.player;
    if (p.invulnTimer > 0 || this.state !== 'PLAYING' || this.mpDown) return;
    const dmg = Math.max(3, Math.round(rawAmount - p.armor));
    p.hp -= dmg;
    p.invulnTimer = 0.65;
    p.hurtTimer = 0.26;
    this.shakeMag = Math.max(this.shakeMag, 8);
    this.hitStop = 0.04;
    this.lastRunCause = cause;
    sound.playHurt();

    this.texts.push({
      x: p.x,
      y: p.y - 24,
      vy: -52,
      text: `-${dmg}`,
      color: '#f43f5e',
      life: 0.65,
      maxLife: 0.65,
      scale: 1.15,
    });
    this.spawnBurst(p.x, p.y, 10, '#f43f5e', 140);

    if (p.hp <= 0) {
      p.hp = 0;
      p.animState = 'death';
      p.deathTimer = 0;
      if (this.mpMode === 'coop') {
        this.mpDown = true;
        this.netClient?.sendCoopDown();
        this.showToast('Downed!', 'Teammate can revive you by walking close!', '#f43f5e');
        this.pushHud();
      } else {
        this.finishRun();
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
          if (Math.random() < 0.45) {
            this.spawnPickup(prop.x, prop.y, 'potion', 30);
          } else {
            this.spawnPickup(prop.x, prop.y, 'gold', Math.round(8 * (1 + this.meta.campRanks.greed * 0.2)));
            this.spawnPickup(prop.x + 10, prop.y, 'xp_md', 20);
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
    const greedMult = 1 + this.meta.campRanks.greed * 0.2;
    for (let i = 0; i < 3; i++) {
      this.spawnPickup(prop.x + (Math.random() - 0.5) * 32, prop.y + (Math.random() - 0.5) * 28, 'gold', Math.round((8 + this.floor * 3) * greedMult));
    }
    this.spawnPickup(prop.x, prop.y + 10, 'xp_lg', 32 + this.floor * 6);
    if (this.player.hp < this.player.maxHp * 0.8) {
      this.spawnPickup(prop.x - 12, prop.y + 8, 'potion', 34);
    }
  }

  private updateProjectiles(dt: number) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0 || pr.x < WALL_PAD || pr.x > ARENA_W - WALL_PAD || pr.y < WALL_PAD || pr.y > ARENA_H - WALL_PAD) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Check solid pillars
      let hitWall = false;
      for (const prop of this.props) {
        if (prop.kind === 'pillar' && Math.hypot(pr.x - prop.x, pr.y - prop.y) < prop.radius + pr.radius - 2) {
          hitWall = true;
          this.spawnBurst(pr.x, pr.y, 3, pr.color, 70);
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
        if (this.mpMode === 'duel_1v1' && this.remotePlayer?.alive && !pr.hitIds.has(-999)) {
          if (Math.hypot(pr.x - this.remotePlayer.x, pr.y - this.remotePlayer.y) <= pr.radius + 16) {
            pr.hitIds.add(-999);
            this.sendPvpStrike(pr.damage, pr.angle, 95, pr.isCrit);
            if (pr.pierce <= 0) remove = true;
            else pr.pierce -= 1;
          }
        }
        if (!remove) {
          for (const e of this.enemies) {
            if (pr.hitIds.has(e.id)) continue;
            if (Math.hypot(pr.x - e.x, pr.y - e.y) <= pr.radius + e.radius) {
              pr.hitIds.add(e.id);
              this.damageEnemy(e, pr.damage, pr.angle, 95, pr.isCrit);
              if (pr.kind === 'ember') e.burnTimer = 2.6;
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
        if (pk.kind === 'gold') {
          this.runGold += pk.value;
          this.score += pk.value * 2;
          sound.playPickup('gold');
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
    p.xp += amount;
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
    const pool = UPGRADE_CATALOG.filter((u) => (this.upgradeLevels.get(u.id) ?? 0) < u.maxLevel);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3).map((def) => ({
      def,
      nextLevel: (this.upgradeLevels.get(def.id) ?? 0) + 1,
    }));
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
    if (Math.hypot(this.player.x - this.altarX, this.player.y - this.altarY) < 46) {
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
      const diffMult = DIFFICULTIES[this.meta.difficulty].rewardMult;
      const mutMult = this.getMutatorRewardMult();
      const bonusGold = Math.round(stage.bonusGold * diffMult * mutMult * (0.75 + stars * 0.25));

      this.stageStarsEarned = stars;
      this.stageBonusGold = bonusGold;
      this.score += Math.round((500 * stage.id + stars * 200) * diffMult * mutMult);

      const prevStars = this.meta.stageStars[stage.id] ?? 0;
      if (stars > prevStars) this.meta.stageStars[stage.id] = stars;

      this.nextStageUnlocked = false;
      if (stage.id >= this.meta.unlockedStage && stage.id < CAMPAIGN_STAGES.length) {
        this.meta.unlockedStage = stage.id + 1;
        this.nextStageUnlocked = true;
      }

      this.meta.gold += this.runGold + bonusGold;
      this.meta.totalRuns += 1;
      this.meta.totalKills += this.kills;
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
      saveMeta(this.meta);
      sound.playAscend();
      this.state = 'STAGE_CLEAR';
      this.pushHud();
      return;
    }

    // Endless Tower Mode: climb to next floor
    this.floor += 1;
    this.themeFloor = this.meta.selectedMap > 0 ? this.meta.selectedMap + (this.floor - 1) : this.floor;
    this.mapLayout = getFloorTheme(this.themeFloor).defaultLayout;
    this.floorKills = 0;
    this.floorKillsTarget = 16 + this.floor * 5;
    this.altarPhase = 'charging';
    this.score += Math.round(250 * this.floor * this.getMutatorRewardMult());

    this.player.x = ARENA_W / 2;
    this.player.y = ARENA_H - WALL_PAD - 115;
    this.healPlayer(Math.round(this.player.maxHp * 0.3));
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.setupFloorProps();
    this.cachedThemeKey = '';
    this.floorBannerTimer = 2.6;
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
    this.isNewBestScore = this.score > this.meta.bestScore;
    this.isNewBestFloor = this.floor > this.meta.bestFloor;
    if (this.isNewBestScore) this.meta.bestScore = this.score;
    if (this.isNewBestFloor) this.meta.bestFloor = this.floor;
    if (this.kills > this.meta.bestKills) this.meta.bestKills = this.kills;
    if (this.bestRunCombo > this.meta.bestCombo) this.meta.bestCombo = this.bestRunCombo;
    if (this.timeSeconds > this.meta.bestTime) this.meta.bestTime = this.timeSeconds;
    if (this.meta.difficulty !== 'normal' && this.floor > this.meta.veteranBestFloor) {
      this.meta.veteranBestFloor = this.floor;
    }
    if (this.floor > (this.meta.classBestFloor[this.meta.selectedClass] ?? 1)) {
      this.meta.classBestFloor[this.meta.selectedClass] = this.floor;
    }
    saveMeta(this.meta);
    this.pushHud();
  }

  private spawnPickup(x: number, y: number, kind: PickupEntity['kind'], value: number) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 40 + Math.random() * 65;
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
    const c = document.createElement('canvas');
    c.width = ARENA_W;
    c.height = ARENA_H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;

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

        g.fillStyle = theme.floorCrack;
        g.fillRect(tx, ty, TILE, 2);
        g.fillRect(tx, ty, 2, TILE);
        g.fillStyle = 'rgba(255,255,255,0.035)';
        g.fillRect(tx + 2, ty + 2, TILE - 4, 2);

        const r = rand();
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

    // Distinct architectural floor inlay per map layout
    const cx = ARENA_W / 2;
    const cy = ARENA_H / 2 + 24;
    g.strokeStyle = 'rgba(255,255,255,0.075)';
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
    } else {
      g.beginPath();
      g.arc(cx, cy, 124, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 86, 0, Math.PI * 2);
      g.stroke();
    }

    g.fillStyle = theme.wallFace;
    g.fillRect(WALL_PAD - 14, WALL_PAD - 26, ARENA_W - (WALL_PAD - 14) * 2, 34);
    g.fillStyle = theme.wallTrim;
    g.fillRect(WALL_PAD - 14, WALL_PAD - 26, ARENA_W - (WALL_PAD - 14) * 2, 6);
    g.fillStyle = theme.wallTrim;
    for (let wx = WALL_PAD; wx < ARENA_W - WALL_PAD; wx += 48) {
      g.fillRect(wx, WALL_PAD - 18, 36, 18);
      g.fillStyle = theme.wallTop;
      g.fillRect(wx + 36, WALL_PAD - 20, 4, 22);
      g.fillStyle = theme.wallTrim;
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

    // Clear outer frame
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Camera transform with responsive landscape zoom & micro screen shake
    const sx = (Math.random() - 0.5) * this.shakeMag;
    const sy = (Math.random() - 0.5) * this.shakeMag;
    ctx.save();
    ctx.translate(Math.round(this.viewW / 2 + sx), Math.round(this.viewH / 2 + sy));
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(Math.round(-this.cameraX), Math.round(-this.cameraY));

    // 1. Pre-baked cobblestone arena
    if (this.tilePatternCanvas) {
      ctx.drawImage(this.tilePatternCanvas, 0, 0);
    }

    // 2. Ascend Stairway Altar at top of courtyard (hidden in 1v1 PvP)
    if (this.mpMode !== 'duel_1v1') {
      this.drawAltar(ctx, theme.accent);
    }

    // 3. Expanding ring effects & enemy attack telegraphs (ground plane)
    this.drawTelegraphs(ctx);
    this.drawRings(ctx);

    // 4. Pickups
    this.drawPickups(ctx);

    // 5. Dash afterimage ghosts
    this.drawAfterimages(ctx);

    // 6. Depth-sorted actors (player, remote hero, enemies, props)
    const drawList: Array<{ y: number; draw: () => void }> = [];
    for (const prop of this.props) {
      if (prop.kind === 'crate' && prop.hp <= 0) continue;
      drawList.push({ y: prop.y, draw: () => this.drawProp(ctx, prop) });
    }
    for (const e of this.enemies) {
      drawList.push({ y: e.y, draw: () => this.drawEnemy(ctx, e) });
    }
    if (this.remotePlayer && this.mpMode !== 'solo') {
      const rp = this.remotePlayer;
      drawList.push({ y: rp.y, draw: () => this.drawRemotePlayer(ctx, rp) });
    }
    drawList.push({ y: this.player.y, draw: () => this.drawPlayer(ctx) });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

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

    // Floor climb fade transition
    if (this.floorFadeAlpha > 0) {
      ctx.fillStyle = `rgba(10, 12, 18, ${this.floorFadeAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawWaypoints(ctx: CanvasRenderingContext2D) {
    const targets: Array<{ x: number; y: number; color: string; label: string }> = [];
    if (this.altarPhase === 'portal') {
      targets.push({ x: this.altarX, y: this.altarY, color: '#fde047', label: 'STAIRS' });
    }
    const boss = this.enemies.find((e) => e.kind === 'warden');
    if (boss) {
      targets.push({ x: boss.x, y: boss.y, color: '#fb7185', label: 'WARDEN' });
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
    const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 4.5);

    // Stone stairwell base
    ctx.fillStyle = '#0e1118';
    ctx.fillRect(ax - 38, ay - 26, 76, 52);
    ctx.strokeStyle = this.altarPhase === 'portal' ? '#fde047' : this.altarPhase === 'boss' ? '#f43f5e' : accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(ax - 38, ay - 26, 76, 52);

    // Steps inside stairwell
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#272f42' : '#1b2130';
      ctx.fillRect(ax - 30, ay - 20 + s * 10, 60, 8);
    }

    // Active rune ring & ascent beacon when boss is defeated
    if (this.altarPhase === 'portal') {
      const grad = ctx.createRadialGradient(ax, ay, 8, ax, ay, 68 + pulse * 16);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
      grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ax, ay, 82, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = 'bold 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('▲ ASCEND', ax, ay - 36 - pulse * 5);
    } else if (this.altarPhase === 'charging') {
      const ratio = Math.min(1, this.floorKills / Math.max(1, this.floorKillsTarget));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(ax - 34, ay + 32, 68, 6);
      ctx.fillStyle = accent;
      ctx.fillRect(ax - 34, ay + 32, 68 * ratio, 6);
    }
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D) {
    for (const e of this.enemies) {
      if (e.telegraphTimer <= 0) continue;
      if (e.kind === 'warden' && e.telegraphType === 'slam') {
        const progress = 1 - e.telegraphTimer / 0.72;
        ctx.save();
        ctx.fillStyle = `rgba(244, 63, 94, ${0.14 + progress * 0.2})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 128 * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'warden' && e.telegraphType === 'charge') {
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
        ctx.lineWidth = 14;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(ang) * 165, e.y + Math.sin(ang) * 165);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'golem' && e.telegraphType === 'slam') {
        const progress = 1 - e.telegraphTimer / 0.65;
        ctx.save();
        ctx.fillStyle = `rgba(249, 115, 22, ${0.14 + progress * 0.22})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 92, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 92 * progress, 0, Math.PI * 2);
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
      } else if (e.kind === 'wraith' && e.telegraphType === 'blink') {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'imp' || e.kind === 'necro') {
        ctx.save();
        ctx.strokeStyle = e.kind === 'necro' ? 'rgba(192, 132, 252, 0.8)' : 'rgba(253, 224, 71, 0.7)';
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

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    let frame = 0;
    if (p.animState === 'idle') frame = Math.floor(p.animTime * 4.5);
    else if (p.animState === 'run') frame = Math.floor(p.animTime * 11);
    else if (p.animState === 'attack') frame = Math.min(3, Math.floor((1 - p.attackAnimTimer / 0.24) * 4));
    else if (p.animState === 'dash') frame = Math.floor(p.animTime * 16);
    else if (p.animState === 'death') frame = Math.min(2, Math.floor(p.deathTimer * 3.8));

    const pack = sprites.getHero(this.meta.selectedClass, this.meta.selectedSkin, p.animState, frame);
    const sprite = p.hurtTimer > 0.14 ? pack.flash : pack.normal;
    const w = Math.round(sprite.width * PIXEL_SCALE);
    const h = Math.round(sprite.height * PIXEL_SCALE);

    ctx.save();
    if (p.invulnTimer > 0 && p.animState !== 'death' && Math.floor(this.worldTime * 20) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    ctx.translate(Math.round(p.x), Math.round(p.y - 10));
    ctx.scale(p.facing, 1);
    ctx.drawImage(sprite, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();
  }

  private drawRemotePlayer(ctx: CanvasRenderingContext2D, rp: RemotePlayerSync) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    let frame = 0;
    if (!rp.alive) frame = 2;
    else if (rp.animState === 'idle') frame = Math.floor(rp.animTime * 4.5);
    else if (rp.animState === 'run') frame = Math.floor(rp.animTime * 11);
    else if (rp.animState === 'attack') frame = Math.floor(rp.animTime * 14) % 4;
    else if (rp.animState === 'dash') frame = Math.floor(rp.animTime * 16);

    const state = rp.alive ? rp.animState : 'death';
    const pack = sprites.getHero(rp.heroClass, rp.heroSkin, state, frame);
    const sprite = pack.normal;
    const w = Math.round(sprite.width * PIXEL_SCALE);
    const h = Math.round(sprite.height * PIXEL_SCALE);

    ctx.save();
    if (!rp.alive) ctx.globalAlpha = 0.55;
    ctx.translate(Math.round(rp.x), Math.round(rp.y - 10));
    ctx.scale(rp.facing, 1);
    ctx.drawImage(sprite, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();

    // Overhead name & HP bar
    const bw = 42;
    const bx = Math.round(rp.x - bw / 2);
    const by = Math.round(rp.y - 34);
    ctx.font = 'bold 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090d16';
    ctx.fillText(rp.name, rp.x + 1, by - 4);
    ctx.fillStyle = this.mpMode === 'duel_1v1' ? '#fda4af' : '#6ee7b7';
    ctx.fillText(rp.name, rp.x, by - 5);

    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = this.mpMode === 'duel_1v1' ? '#f43f5e' : '#10b981';
    ctx.fillRect(bx, by, Math.round(bw * Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp)))), 4);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity) {
    const scale = e.kind === 'warden' ? 2.55 : e.kind === 'golem' ? 2.3 : e.kind === 'knight' ? 2.15 : 2.05;
    const frame = Math.floor(e.animTime * (e.kind === 'bat' ? 12 : 7.2));
    const pack = sprites.getEnemy(e.kind, frame);
    const img = e.hurtTimer > 0 ? pack.flash : pack.normal;
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);

    ctx.save();
    ctx.globalAlpha = e.spawnAlpha;
    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + (e.kind === 'warden' ? 24 : 11), e.radius, e.radius * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(Math.round(e.x), Math.round(e.y - (e.kind === 'warden' ? 14 : 6)));
    ctx.scale(e.facing, 1);
    ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), w, h);
    ctx.restore();

    // Small enemy HP bar only when damaged (keeps arena super clean)
    if (e.kind !== 'warden' && e.hp < e.maxHp) {
      const bw = 26;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - h * 0.5 - 12);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = e.slowTimer > 0 ? '#67e8f9' : '#f43f5e';
      ctx.fillRect(bx, by, Math.round(bw * Math.max(0, e.hp / e.maxHp)), 4);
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
    for (const pk of this.pickups) {
      const bob = Math.sin(this.worldTime * 6 + pk.bobOffset) * 3;
      const py = pk.y + bob;
      if (pk.kind === 'gold') {
        const img = sprites.getProp('gold');
        if (img) ctx.drawImage(img, Math.round(pk.x - 8), Math.round(py - 8), 16, 16);
      } else if (pk.kind === 'potion') {
        const img = sprites.getProp('potion');
        if (img) ctx.drawImage(img, Math.round(pk.x - 10), Math.round(py - 10), 20, 20);
      } else {
        const sz = pk.kind === 'xp_lg' ? 7 : pk.kind === 'xp_md' ? 5.5 : 4.5;
        const col = pk.kind === 'xp_lg' ? '#f59e0b' : pk.kind === 'xp_md' ? '#a855f7' : '#38bdf8';
        ctx.save();
        ctx.translate(pk.x, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#090d16';
        ctx.fillRect(-sz - 1, -sz - 1, sz * 2 + 2, sz * 2 + 2);
        ctx.fillStyle = col;
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-sz * 0.45, -sz * 0.45, sz * 0.7, sz * 0.7);
        ctx.restore();
      }
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    const theme = getFloorTheme(this.floor);
    // Floating ambient embers
    for (const em of this.ambientEmbers) {
      ctx.fillStyle = theme.torchColor;
      ctx.globalAlpha = em.a * 0.55;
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
    const boss = this.enemies.find((e) => e.kind === 'warden');
    const theme = getFloorTheme(this.themeFloor);
    const activeUpgrades = [
      ...(this.skillRanks.dash > 1
        ? [{ id: 'skill_dash', name: 'Dash', level: this.skillRanks.dash, accent: '#60a5fa', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill1 > 1
        ? [{ id: 'skill_1', name: HERO_CLASSES[this.meta.selectedClass].skillName, level: this.skillRanks.skill1, accent: '#fbbf24', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill2 > 1
        ? [{ id: 'skill_2', name: 'Arc Nova', level: this.skillRanks.skill2, accent: '#38bdf8', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill3 > 1
        ? [{ id: 'skill_3', name: 'Aegis Pulse', level: this.skillRanks.skill3, accent: '#34d399', kind: 'skill' as const }]
        : []),
      ...(this.skillRanks.skill4 > 1
        ? [{ id: 'skill_4', name: 'Frost Wrath', level: this.skillRanks.skill4, accent: '#67e8f9', kind: 'skill' as const }]
        : []),
      ...Array.from(this.upgradeLevels.entries()).map(([id, level]) => {
        const def = UPGRADE_CATALOG.find((u) => u.id === id)!;
        return { id, name: def.name, level, accent: def.accent, kind: def.kind };
      }),
    ];

    const minimap: MinimapBlip[] = [
      { nx: this.player.x / ARENA_W, ny: this.player.y / ARENA_H, kind: 'player' },
      { nx: this.altarX / ARENA_W, ny: this.altarY / ARENA_H, kind: 'altar' },
    ];
    if (boss) {
      minimap.push({ nx: boss.x / ARENA_W, ny: boss.y / ARENA_H, kind: 'boss' });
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
    const displayFloorLabel =
      this.meta.selectedMode === 'campaign'
        ? `Stage ${stage.id}: ${stage.name}`
        : theme.floorName;

    this.onHudUpdate({
      state: this.state,
      heroClass: this.meta.selectedClass,
      heroSkin: this.meta.selectedSkin,
      difficulty: this.meta.difficulty,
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
          ? `Stage ${stage.id} Warden`
          : `Citadel Warden · Floor ${this.floor}`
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
      dashReadyRatio: 1 - Math.min(1, this.player.dashTimer / Math.max(0.01, this.player.dashCooldown)),
      skillReadyRatio: 1 - Math.min(1, this.player.skillTimer / Math.max(0.01, this.player.skillCooldown)),
      skillName: HERO_CLASSES[this.meta.selectedClass].skillName,
      skill2ReadyRatio: 1 - Math.min(1, this.player.skill2Timer / Math.max(0.01, this.player.skill2Cooldown)),
      skill2Name: 'Arc Nova',
      skill3ReadyRatio: 1 - Math.min(1, this.player.skill3Timer / Math.max(0.01, this.player.skill3Cooldown)),
      skill3Name: 'Aegis Pulse',
      skill4ReadyRatio: 1 - Math.min(1, this.player.skill4Timer / Math.max(0.01, this.player.skill4Cooldown)),
      skill4Name: 'Frost Wrath',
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
              name: this.meta.selectedMode === 'campaign' ? stage.name : theme.floorName,
              alpha: Math.min(1, this.floorBannerTimer * 0.9),
            }
          : null,
      isNewBestScore: this.isNewBestScore,
      isNewBestFloor: this.isNewBestFloor,
      muted: this.meta.muted,
      showMinimap: this.meta.showMinimap,
      lastRunCause: this.lastRunCause,
      mpMatchResult: this.mpMatchResult,
      oppName: this.remotePlayer?.name ?? null,
      oppHp: this.remotePlayer ? Math.max(0, Math.ceil(this.remotePlayer.hp)) : 0,
      oppMaxHp: this.remotePlayer ? this.remotePlayer.maxHp : 0,
      mpCountdown: this.mpCountdown,
    });
  }
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

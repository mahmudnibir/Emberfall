import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowUp,
  Flame,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Pause,
  RotateCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameEngine } from './game/engine';
import {
  CampUpgradeDef,
  DifficultyId,
  EnemyKind,
  GameMode,
  HeroClassId,
  HeroSkinId,
  HudSnapshot,
  MetaProgression,
  MultiplayerMode,
  MutatorFlags,
  RoomLobbyState,
  RoomSummary,
  ShopBoosterId,
  TouchControlMode,
  TouchControlSize,
} from './game/types';
import { loadMeta, getMasteryInfo, getTodayDateKey } from './game/upgrades';
import {
  DailyLeaderboardEntry,
  DuelLeaderboardEntry,
  EndlessLeaderboardEntry,
  fetchDailyLeaderboard,
  fetchDuelLeaderboard,
  fetchEndlessLeaderboard,
  loadCloudSave,
  mergeMetaProgress,
  saveCloudMeta,
  signInWithGoogle,
  signOutAccount,
  submitDailyScore,
  submitDuelRecord,
  submitEndlessScore,
  subscribeAuth,
} from './firebase';
import { fetchOpenRooms, MultiplayerBackendKind, MultiplayerClient } from './game/net';
import {
  CampShrineOverlay,
  GameOverOverlay,
  MpMatchOverOverlay,
  MysteryBoxOverlay,
  PauseOverlay,
  StageClearOverlay,
  TitleOverlay,
} from './components/GameOverlays';
import {
  AegisEmblem,
  ArcNovaEmblem,
  DashEmblem,
  FrostWrathEmblem,
  HeroSkillEmblem,
  JetpackEmblem,
  MobileControls,
  ReviveEmblem,
  ShieldEmblem,
  SwordEmblem,
} from './components/MobileControls';
import { PixelCoin, PixelSkull } from './components/PixelIcons';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatCloudError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      const inner = parsed.error ?? msg;
      if (inner.toLowerCase().includes('permission') || inner.toLowerCase().includes('insufficient')) {
        return 'Firestore permission denied — publish firestore.rules in your Firebase Console.';
      }
      return inner;
    } catch {
      return msg;
    }
  }
  return msg;
}

function loadGuestName(): string {
  try {
    return localStorage.getItem('emberfall_guest_name') || 'Wanderer';
  } catch {
    return 'Wanderer';
  }
}

function buildMetaSyncSig(m: MetaProgression): string {
  return JSON.stringify([
    m.gold,
    m.bestScore,
    m.bestFloor,
    m.bestKills,
    m.bestCombo,
    m.bestTime,
    m.totalRuns,
    m.totalKills,
    m.veteranBestFloor,
    m.selectedClass,
    m.selectedSkin,
    m.unlockedSkins,
    m.difficulty,
    m.unlockedStage,
    m.realm2UnlockedStage,
    m.realm3UnlockedStage,
    m.unlockedHeroes,
    m.stageStars,
    m.campRanks,
    m.claimedAchievements,
    m.relicInventory,
    m.equippedRelics,
    m.dailyStreak,
    m.lastDailyClaimDate,
    m.dailyChallengeBestDate,
    m.dailyChallengeBestScore,
    m.dailyBountyDate,
    m.dailyBountyProgress,
    m.claimedDailyBounties,
    m.weeklyBountyWeek,
    m.weeklyBountyProgress,
    m.claimedWeeklyBounties,
    m.prestigeLevel,
    m.classMasteryXp,
    m.duelElo,
    m.duelWins,
    m.duelLosses,
    m.duelStreak,
    m.bestDuelStreak,
    m.codexKills,
    m.codexClaimed,
    m.boosterCharges,
    m.activeBoosters,
    m.dailyDealDate,
    m.boughtDailyDeals,
  ]);
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const authUserRef = useRef<User | null>(null);
  const cloudReadyRef = useRef<boolean>(false);
  const lastSavedSigRef = useRef<string>('');
  const prevStateRef = useRef<string>('');

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [meta, setMeta] = useState<MetaProgression>(() => loadMeta());
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  const [dismissedToastId, setDismissedToastId] = useState<number | null>(null);
  const [upgradeTrayOpen, setUpgradeTrayOpen] = useState(false);

  const handleSetUpgradeTrayOpen = useCallback((open: boolean) => {
    setUpgradeTrayOpen(open);
    engineRef.current?.setUpgradeTrayOpen(open);
  }, []);

  useEffect(() => {
    if (!hud || hud.state !== 'PLAYING' || hud.skillPoints <= 0) {
      if (upgradeTrayOpen) {
        setUpgradeTrayOpen(false);
        engineRef.current?.setUpgradeTrayOpen(false);
      }
    }
  }, [hud, upgradeTrayOpen]);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [guestName, setGuestName] = useState<string>(() => loadGuestName());

  const [leaderboard, setLeaderboard] = useState<EndlessLeaderboardEntry[]>([]);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [duelLeaderboard, setDuelLeaderboard] = useState<DuelLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  const [mpConnected, setMpConnected] = useState(false);
  const [mpBackend, setMpBackend] = useState<MultiplayerBackendKind>('none');
  const [mpRoom, setMpRoom] = useState<RoomLobbyState | null>(null);
  const [mpPlayerId, setMpPlayerId] = useState('');
  const [mpCountdown, setMpCountdown] = useState(0);
  const [openRooms, setOpenRooms] = useState<RoomSummary[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const todayKey = getTodayDateKey();
      const [endlessRes, dailyRes, duelRes] = await Promise.allSettled([
        fetchEndlessLeaderboard(25),
        fetchDailyLeaderboard(todayKey, 25),
        fetchDuelLeaderboard(25),
      ]);
      const errs: string[] = [];
      if (endlessRes.status === 'fulfilled') setLeaderboard(endlessRes.value);
      else errs.push(formatCloudError(endlessRes.reason));

      if (dailyRes.status === 'fulfilled') setDailyLeaderboard(dailyRes.value);
      else errs.push(formatCloudError(dailyRes.reason));

      if (duelRes.status === 'fulfilled') setDuelLeaderboard(duelRes.value);
      else errs.push(formatCloudError(duelRes.reason));

      if (errs.length > 0) {
        setLeaderboardError(errs[0]);
      }
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const refreshRooms = useCallback(async () => {
    const list = await fetchOpenRooms();
    setOpenRooms(list);
  }, []);

  useEffect(() => {
    const checkEnv = () => {
      const coarse =
        typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 900);
      setIsTouchDevice(coarse);
      setIsPortraitMobile(window.innerWidth < 680 && window.innerHeight > window.innerWidth);
    };
    checkEnv();
    window.addEventListener('resize', checkEnv);
    window.addEventListener('orientationchange', checkEnv);
    return () => {
      window.removeEventListener('resize', checkEnv);
      window.removeEventListener('orientationchange', checkEnv);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
      const activeEngine = engineRef.current;
      if (activeEngine) {
        const m = activeEngine.getMeta();
        setMeta({
          ...m,
          unlockedSkins: [...m.unlockedSkins],
          unlockedHeroes: [...(m.unlockedHeroes ?? ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer'])],
          mutators: { ...m.mutators },
          campRanks: { ...m.campRanks },
          classBestFloor: { ...m.classBestFloor },
          stageStars: { ...m.stageStars },
          claimedAchievements: [...m.claimedAchievements],
          relicInventory: [...m.relicInventory],
          equippedRelics: { ...m.equippedRelics },
          dailyBountyProgress: { ...m.dailyBountyProgress },
          claimedDailyBounties: [...m.claimedDailyBounties],
          weeklyBountyProgress: { ...m.weeklyBountyProgress },
          claimedWeeklyBounties: [...m.claimedWeeklyBounties],
          classMasteryXp: { ...m.classMasteryXp },
          codexKills: { ...(m.codexKills ?? {}) },
          codexClaimed: [...(m.codexClaimed ?? [])],
          boosterCharges: { ...(m.boosterCharges ?? { gold_tonic: 0, xp_surge: 0, shield_cell: 0, revive_feather: 0, skill_core: 0 }) },
          activeBoosters: [...(m.activeBoosters ?? [])],
          boughtDailyDeals: [...(m.boughtDailyDeals ?? [])],
        });
      }
    });
    engineRef.current = engine;
    if (mpClientRef.current) {
      engine.setNetClient(mpClientRef.current);
    }
    const initialMeta = engine.getMeta();
    setMeta({
      ...initialMeta,
      unlockedSkins: [...initialMeta.unlockedSkins],
      unlockedHeroes: [...(initialMeta.unlockedHeroes ?? ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer'])],
      mutators: { ...initialMeta.mutators },
      campRanks: { ...initialMeta.campRanks },
      classBestFloor: { ...initialMeta.classBestFloor },
      stageStars: { ...initialMeta.stageStars },
      claimedAchievements: [...initialMeta.claimedAchievements],
      relicInventory: [...initialMeta.relicInventory],
      equippedRelics: { ...initialMeta.equippedRelics },
      dailyBountyProgress: { ...initialMeta.dailyBountyProgress },
      claimedDailyBounties: [...initialMeta.claimedDailyBounties],
      weeklyBountyProgress: { ...initialMeta.weeklyBountyProgress },
      claimedWeeklyBounties: [...initialMeta.claimedWeeklyBounties],
      classMasteryXp: { ...initialMeta.classMasteryXp },
      codexKills: { ...(initialMeta.codexKills ?? {}) },
      codexClaimed: [...(initialMeta.codexClaimed ?? [])],
      boosterCharges: { ...(initialMeta.boosterCharges ?? { gold_tonic: 0, xp_surge: 0, shield_cell: 0, revive_feather: 0, skill_core: 0 }) },
      activeBoosters: [...(initialMeta.activeBoosters ?? [])],
      boughtDailyDeals: [...(initialMeta.boughtDailyDeals ?? [])],
    });
    engine.start();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      const snap = engineRef.current;
      if (!snap) return;

      if (k === 'escape' || k === 'p') {
        snap.togglePause();
        return;
      }
      if (k === 'm') {
        snap.toggleMute();
        return;
      }
      if (snap.getState() === 'MYSTERY_BOX') {
        if (k === '1' || k === '2' || k === '3') {
          snap.selectMysteryChoice(Number(k) - 1);
          return;
        }
      }
      if ((k === 'r' || k === 'enter') && snap.getState() === 'GAME_OVER') {
        snap.startGame();
        return;
      }
      if (k === 'enter' && snap.getState() === 'STAGE_CLEAR') {
        snap.startNextStage();
        return;
      }
      snap.setKey(e.key, true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setKey(e.key, false);
    };

    const onBlur = () => {
      ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'j', 'r', 'v', '6'].forEach((k) =>
        engineRef.current?.setKey(k, false)
      );
      engineRef.current?.setAttackHeld(false);
      engineRef.current?.setReviveHeld(false);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Initialize Multiplayer WebSocket client & connect callbacks to GameEngine
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;
    engineRef.current?.setNetClient(client);

    client.setCallbacks({
      onConnectionChange: (ok, backend) => {
        setMpConnected(ok);
        if (backend) setMpBackend(backend);
      },
      onRoomJoined: (playerId, _slot, room) => {
        setMpPlayerId(playerId);
        setMpRoom(room);
        setMpError(null);
        setMpCountdown(0);
      },
      onRoomState: (room) => {
        setMpRoom(room);
        if (!room || room.status === 'waiting') {
          setMpCountdown(0);
        }
      },
      onCountdown: (seconds) => setMpCountdown(seconds),
      onMatchStart: (room) => {
        setMpRoom(room);
        setMpCountdown(0);
        setMpError(null);
        engineRef.current?.startMultiplayerMatch(room, client.playerId);
      },
      onRemotePlayer: (player) => engineRef.current?.syncRemotePlayer(player),
      onCombatEvent: (fromId, ev) => engineRef.current?.applyRemoteCombatEvent(ev, fromId),
      onHpSync: (matchTime, players) => engineRef.current?.applyMpHpSync(matchTime, players),
      onPvpDamageTaken: (damage, knockX, knockY, isCrit) =>
        engineRef.current?.applyPvpDamageTaken(damage, knockX, knockY, isCrit),
      onCoopWorld: (world) => engineRef.current?.applyCoopWorld(world),
      onCoopEnemyHit: (enemyId, damage, knockAngle, knockForce, isCrit) =>
        engineRef.current?.applyCoopEnemyHit(enemyId, damage, knockAngle, knockForce, isCrit),
      onCoopPlayerDown: (playerId, bleedout) => engineRef.current?.applyCoopPlayerDown(playerId, bleedout),
      onCoopEliminated: (playerId) => engineRef.current?.applyCoopEliminated(playerId),
      onCoopRevived: (hp) => engineRef.current?.applyCoopRevived(hp),
      onRoundOver: (payload) => engineRef.current?.applyRoundOver(payload),
      onRoundStart: (payload) => engineRef.current?.applyRoundStart(payload),
      onMatchOver: (payload) => engineRef.current?.handleMpMatchOver(payload),
      onError: (msg) => setMpError(msg),
    });

    void client.connect().then(() => {
      setMpBackend(client.backend);
      void refreshRooms();
    });

    return () => {
      client.disconnect();
      mpClientRef.current = null;
    };
  }, [refreshRooms]);

  // Subscribe to Firebase Auth state & synchronize Cloud Save
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      authUserRef.current = user;
      setAuthUser(user);
      cloudReadyRef.current = false;
      mpClientRef.current?.syncAuthState();
      if (user) {
        setMpError(null);
        void refreshRooms();
      }

      if (!user) {
        setCloudStatus('local');
        return;
      }

      setAuthError(null);
      setCloudStatus('syncing');
      try {
        const cloudMeta = await loadCloudSave(user.uid);
        const currentLocal = engineRef.current?.getMeta() ?? loadMeta();
        if (cloudMeta) {
          const merged = mergeMetaProgress(currentLocal, cloudMeta);
          engineRef.current?.applyCloudMeta(merged);
          lastSavedSigRef.current = buildMetaSyncSig(merged);
          await saveCloudMeta(user.uid, user.displayName, merged);
        } else {
          lastSavedSigRef.current = buildMetaSyncSig(currentLocal);
          await saveCloudMeta(user.uid, user.displayName, currentLocal);
        }
        cloudReadyRef.current = true;
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setAuthError(formatCloudError(err));
      }
      void refreshLeaderboard();
    });

    return () => unsub();
  }, [refreshLeaderboard]);

  // Auto-save MetaProgression changes to Firestore when signed in
  useEffect(() => {
    const user = authUserRef.current;
    if (!user || !cloudReadyRef.current) return;
    const sig = buildMetaSyncSig(meta);
    if (sig === lastSavedSigRef.current) return;

    const timer = window.setTimeout(async () => {
      const currentUser = authUserRef.current;
      if (!currentUser || !cloudReadyRef.current) return;
      setCloudStatus('syncing');
      try {
        await saveCloudMeta(currentUser.uid, currentUser.displayName, meta);
        lastSavedSigRef.current = sig;
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setAuthError(formatCloudError(err));
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [meta]);

  // Sync lobby profile if hero class/skin or player name changes while waiting in a room
  useEffect(() => {
    if (!mpRoom || mpRoom.status !== 'waiting') return;
    const activeName = authUser?.displayName || guestName || 'Wanderer';
    mpClientRef.current?.updateProfile({
      name: activeName,
      heroClass: meta.selectedClass,
      heroSkin: meta.selectedSkin,
    });
  }, [mpRoom?.code, mpRoom?.status, authUser?.displayName, guestName, meta.selectedClass, meta.selectedSkin]);

  // Auto-submit Endless, Daily Challenge & 1v1 Ranked stats to Firestore leaderboards
  useEffect(() => {
    const curState = hud?.state ?? '';
    const prevState = prevStateRef.current;
    prevStateRef.current = curState;

    const user = authUserRef.current;
    if (!hud || !user) return;

    if (curState === 'GAME_OVER' && prevState !== 'GAME_OVER' && hud.score > 0) {
      if (hud.gameMode === 'endless') {
        void submitEndlessScore(user.uid, user.displayName, {
          heroClass: hud.heroClass,
          heroSkin: hud.heroSkin,
          difficulty: hud.difficulty,
          floor: hud.floor,
          score: hud.score,
          kills: hud.kills,
          timeSeconds: hud.timeSeconds,
        })
          .then(() => refreshLeaderboard())
          .catch((err) => {
            setLeaderboardError(formatCloudError(err));
          });
      } else if (hud.gameMode === 'daily') {
        void submitDailyScore(user.uid, user.displayName, {
          dateKey: getTodayDateKey(),
          heroClass: hud.heroClass,
          heroSkin: hud.heroSkin,
          floor: hud.floor,
          score: hud.score,
          kills: hud.kills,
          timeSeconds: hud.timeSeconds,
        })
          .then(() => refreshLeaderboard())
          .catch((err) => {
            setLeaderboardError(formatCloudError(err));
          });
      }
    }

    if (
      curState === 'MP_MATCH_OVER' &&
      prevState !== 'MP_MATCH_OVER' &&
      hud.mpMatchResult?.mode === 'duel_1v1'
    ) {
      const latest = engineRef.current?.getMeta() ?? meta;
      const masteryLv = getMasteryInfo(latest.classMasteryXp[hud.heroClass] ?? 0).level;
      void submitDuelRecord(user.uid, user.displayName, {
        elo: latest.duelElo,
        wins: latest.duelWins,
        losses: latest.duelLosses,
        streak: latest.duelStreak,
        bestStreak: latest.bestDuelStreak,
        heroClass: hud.heroClass,
        heroSkin: hud.heroSkin,
        masteryLevel: masteryLv,
      })
        .then(() => refreshLeaderboard())
        .catch((err) => {
          setLeaderboardError(formatCloudError(err));
        });
    }
  }, [hud, meta, refreshLeaderboard]);

  const handleRequestLandscapeFullscreen = () => {
    try {
      const docEl = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        const req = docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.();
        if (req && typeof req.then === 'function') {
          req
            .then(() => {
              const ori = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
              ori?.lock?.('landscape')?.catch(() => {});
            })
            .catch(() => {});
        }
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // fullscreen/orientation API not permitted in restricted sandbox
    }
  };

  const handleSelectClass = (id: HeroClassId) => engineRef.current?.setHeroClass(id);
  const handleUnlockHero = (id: HeroClassId) => engineRef.current?.buyOrUnlockHero(id);
  const handleSelectSkin = (id: HeroSkinId) => engineRef.current?.setHeroSkin(id);
  const handleBuySkin = (id: HeroSkinId) => engineRef.current?.buyHeroSkin(id);
  const handleSelectDifficulty = (id: DifficultyId) => engineRef.current?.setDifficulty(id);
  const handleToggleMutator = (key: keyof MutatorFlags) => engineRef.current?.toggleMutator(key);
  const handleSelectMode = (mode: GameMode) => engineRef.current?.setGameMode(mode);
  const handleSelectStage = (stageId: number) => engineRef.current?.selectStage(stageId);
  const handleSelectMap = (mapIdx: number) => engineRef.current?.setSelectedMap(mapIdx);
  const handleSetTouchMode = (mode: TouchControlMode) => engineRef.current?.setTouchMode(mode);
  const handleSetTouchSize = (size: TouchControlSize) => engineRef.current?.setTouchSize(size);
  const handleToggleForceTouch = () => engineRef.current?.toggleForceTouchControls();
  const handleStart = () => engineRef.current?.startGame();
  const handleNextStage = () => engineRef.current?.startNextStage();
  const handleOpenCamp = () => engineRef.current?.openCampShrine();
  const handleBuyCamp = (id: CampUpgradeDef['id']) => engineRef.current?.buyCampUpgrade(id);
  const handleRefundCamp = () => engineRef.current?.refundCampUpgrades();
  const handleClaimAchievement = (id: string) => engineRef.current?.claimAchievement(id);
  const handlePlayDailyChallenge = () => engineRef.current?.playDailyChallenge();
  const handleForgeRelic = (tier: 'standard' | 'epic') => engineRef.current?.forgeRelic(tier) ?? null;
  const handleEquipRelic = (id: string) => engineRef.current?.equipRelic(id);
  const handleUpgradeRelic = (id: string) => engineRef.current?.upgradeRelic(id);
  const handleSalvageRelic = (id: string) => engineRef.current?.salvageRelic(id);
  const handleFuseRelics = (rarity: 'common' | 'rare' | 'epic') => engineRef.current?.fuseRelics(rarity) ?? null;
  const handleClaimDailyStreak = () => engineRef.current?.claimDailyStreak();
  const handleClaimDailyBounty = (id: string) => engineRef.current?.claimDailyBounty(id);
  const handleClaimWeeklyBounty = (id: string) => engineRef.current?.claimWeeklyBounty(id);
  const handleClaimCodexReward = (kind: EnemyKind, tier: 1 | 2) => engineRef.current?.claimCodexReward(kind, tier);
  const handleBuyBooster = (id: ShopBoosterId) => engineRef.current?.buyBooster(id);
  const handleToggleBooster = (id: ShopBoosterId) => engineRef.current?.toggleActiveBooster(id);
  const handleBuyDailyDeal = (dealId: string) => engineRef.current?.buyDailyDeal(dealId) ?? null;
  const handleAscendCamp = () => engineRef.current?.ascendCamp();
  const handleReturnTitle = () => engineRef.current?.returnToTitle();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleToggleMinimap = () => engineRef.current?.toggleMinimap();
  const handleSelectMystery = (idx: number) => engineRef.current?.selectMysteryChoice(idx);

  const handleChangeGuestName = (name: string) => {
    setGuestName(name);
    try {
      localStorage.setItem('emberfall_guest_name', name);
    } catch {
      // ignore storage errors
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Authorize this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.');
      } else {
        setAuthError(formatCloudError(err));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOutAccount();
    } catch (err) {
      setAuthError(formatCloudError(err));
    }
  };

  const activePlayerName = (authUser?.displayName || guestName || 'Wanderer').trim() || 'Wanderer';

  const handleCreateRoom = (mode: MultiplayerMode, mapTheme: number, isPublic: boolean, roundsToWin = 3) => {
    setMpError(null);
    void mpClientRef.current?.createRoom({
      name: activePlayerName,
      heroClass: meta.selectedClass,
      heroSkin: meta.selectedSkin,
      mode,
      mapTheme,
      isPublic,
      roundsToWin,
    });
  };

  const handleJoinRoom = (code: string) => {
    setMpError(null);
    void mpClientRef.current?.joinRoom({
      code,
      name: activePlayerName,
      heroClass: meta.selectedClass,
      heroSkin: meta.selectedSkin,
    });
  };

  const handleLeaveRoom = () => {
    mpClientRef.current?.leaveRoom();
    setMpRoom(null);
    setMpCountdown(0);
    setMpError(null);
    if (engineRef.current && engineRef.current.getState() !== 'TITLE_MENU') {
      engineRef.current.returnToTitle();
    }
    void refreshRooms();
  };

  const handleToggleReady = () => mpClientRef.current?.toggleReady();
  const handleSwapTeam = () => mpClientRef.current?.swapTeam();
  const handleSetRounds = (roundsToWin: number) => mpClientRef.current?.setRounds(roundsToWin);
  const handleStartMpMatch = () => mpClientRef.current?.startMatch();
  const handleRematch = () => {
    setMpError(null);
    mpClientRef.current?.requestRematch();
  };

  const showActiveHud =
    hud && (hud.state === 'PLAYING' || hud.state === 'PAUSED' || hud.state === 'MYSTERY_BOX');
  const showMobileControls = Boolean(hud && hud.state === 'PLAYING' && (isTouchDevice || hud.forceTouchControls));
  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)) : 0;
  const slayPct = hud ? Math.max(0, Math.min(100, (hud.slayBoostCount / Math.max(1, hud.slayBoostTarget)) * 100)) : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1118]">
      {/* Full-viewport crisp pixel game canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixelated"
        onMouseMove={(e) => engineRef.current?.setMouseClient(e.clientX, e.clientY)}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button === 0) {
            engineRef.current?.setMouseClient(e.clientX, e.clientY);
            engineRef.current?.setAttackHeld(true);
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse') {
            engineRef.current?.setAttackHeld(false);
          }
        }}
        onPointerLeave={() => engineRef.current?.setAttackHeld(false)}
        onPointerCancel={() => engineRef.current?.setAttackHeld(false)}
      />

      {/* Mute button neatly placed bottom-right on Title Screen */}
      {hud && hud.state === 'TITLE_MENU' && (
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="fixed safe-area-bottom-right z-30 min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#151b28]/90 border border-[#2f3950] text-[#e2e8f0] hover:border-[#fbbf24] cursor-pointer"
        >
          {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      )}

      {/* Non-blocking Rotate-for-Landscape hint on portrait phones */}
      {hud && hud.state === 'PLAYING' && isPortraitMobile && !rotateHintDismissed && (
        <div className="fixed top-[104px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-[#141a28]/94 border border-[#fbbf24]/80 px-3 py-1.5 text-[11px] text-[#f8fafc] shadow-lg whitespace-nowrap">
          <RotateCw className="h-3.5 w-3.5 text-[#fbbf24]" />
          <span>Rotate for wider landscape view</span>
          <button
            type="button"
            onClick={() => setRotateHintDismissed(true)}
            aria-label="Dismiss rotate hint"
            className="ml-1 text-[#94a3b8] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Unobtrusive Top Active HUD (safe-area aware for landscape phones!) */}
      {showActiveHud && hud && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-10 safe-area-hud flex flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            {/* Left: HP, XP & Active Buff */}
            <div className="w-32 sm:w-52 flex flex-col gap-0.5 sm:gap-1 bg-[#0e131e]/84 border border-[#2b3449] p-1 sm:p-2">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold tabular-nums leading-tight">
                <span className="text-[#f8fafc]">HP {hud.hp}/{hud.maxHp}</span>
                <span className="font-pixel text-[#fbbf24]">Lv {hud.level}</span>
              </div>
              <div className="h-1.5 sm:h-2.5 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-100 ${hpPct < 30 ? 'bg-[#f43f5e]' : 'bg-[#10b981]'}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <div className="h-1 sm:h-1.5 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-[width] duration-100"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div className="landscape-hide-short flex items-center justify-between text-[9px] sm:text-[10px] text-[#fde047] tabular-nums leading-none pt-0.5">
                <span className="whitespace-nowrap">Skill Boost</span>
                <span>{hud.slayBoostCount}/{hud.slayBoostTarget}</span>
              </div>
              <div className="landscape-hide-short h-1 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className="h-full bg-[#fbbf24] transition-[width] duration-100"
                  style={{ width: `${slayPct}%` }}
                />
              </div>
              {hud.skillPoints > 0 && (
                <button
                  type="button"
                  onClick={() => handleSetUpgradeTrayOpen(!upgradeTrayOpen)}
                  className="pointer-events-auto flex items-center justify-between text-[10px] font-pixel text-[#fde047] hover:text-[#fef9c3] pt-0.5 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1">
                    <ArrowUp className="h-3 w-3" />
                    +{hud.skillPoints} Upgrade
                  </span>
                </button>
              )}
              {hud.shieldHp > 0 && (
                <div className="flex flex-col gap-0.5 pt-0.5">
                  <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-pixel text-[#67e8f9] tabular-nums">
                    <span>SHIELD</span>
                    <span>{hud.shieldHp}/{Math.max(hud.shieldHp, hud.maxShieldHp)}</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#132433] overflow-hidden">
                    <div
                      className="h-full bg-[#67e8f9] transition-[width] duration-100"
                      style={{ width: `${Math.min(100, (hud.shieldHp / Math.max(1, hud.maxShieldHp)) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
              {hud.reviveReady && (
                <div className="text-[9px] font-pixel text-[#fb7185] pt-0.5">
                  ✦ Phoenix Revive Ready
                </div>
              )}
              {hud.activeBuff && (
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#fb923c] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3 w-3" />
                    {hud.activeBuff.label}
                  </span>
                  <span>{hud.activeBuff.timeLeft.toFixed(1)}s</span>
                </div>
              )}
            </div>

            {/* Center: Stage / Floor / Multiplayer Info */}
            <div className="flex flex-col items-center gap-0.5 sm:gap-1 bg-[#0e131e]/86 border border-[#2b3449] px-2.5 sm:px-4 py-1.5 sm:py-2 min-w-[130px] sm:min-w-[230px]">
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-pixel whitespace-nowrap">
                <span
                  className={
                    hud.gameMode === 'duel_1v1'
                      ? 'text-[#f43f5e]'
                      : hud.gameMode === 'team_2v2'
                      ? 'text-[#38bdf8]'
                      : hud.gameMode === 'daily'
                      ? 'text-[#c084fc]'
                      : hud.gameMode === 'campaign' && hud.stageNumber > 36
                      ? 'text-[#67e8f9]'
                      : hud.gameMode === 'campaign' && hud.stageNumber > 18
                      ? 'text-[#2dd4bf]'
                      : 'text-[#fbbf24]'
                  }
                >
                  {hud.gameMode === 'duel_1v1'
                    ? `1v1 · R${hud.mpRoundNumber} · ${formatTime(Math.max(0, 150 - hud.timeSeconds))}`
                    : hud.gameMode === 'team_2v2'
                    ? `2v2 · R${hud.mpRoundNumber} · ${formatTime(Math.max(0, 150 - hud.timeSeconds))}`
                    : hud.gameMode === 'coop'
                    ? `2P Co-op · F${hud.floor}`
                    : hud.gameMode === 'daily'
                    ? `Daily Trial · F${hud.floor}`
                    : hud.gameMode === 'campaign'
                    ? hud.stageNumber > 36
                      ? `Orbital ${hud.stageNumber - 36}`
                      : hud.stageNumber > 18
                      ? `Wilds ${hud.stageNumber - 18}`
                      : `Stage ${hud.stageNumber}`
                    : `Floor ${hud.floor}`}
                </span>
                {hud.isBossRound && hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && (
                  <span className="px-1 py-0.2 bg-[#4c0519] border border-[#fb7185] text-[#fecdd3] text-[9px] font-pixel">
                    BOSS
                  </span>
                )}
                {hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && (
                  <>
                    <span className="hidden md:inline text-[#475569]" aria-hidden="true">·</span>
                    <span className="hidden md:inline text-[#e2e8f0] font-sans font-semibold truncate max-w-[160px]">
                      {hud.gameMode === 'campaign' ? hud.stageName : hud.floorName}
                    </span>
                  </>
                )}
              </div>
              {hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && hud.altarPhase === 'charging' && (
                <div className="w-full h-1.5 bg-[#1f2636] mt-0.5 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-[width] duration-150"
                    style={{ width: `${Math.round(hud.floorProgress * 100)}%` }}
                  />
                </div>
              )}
              {hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && hud.altarPhase === 'portal' && (
                <div className="text-[10px] font-pixel text-[#fde047] whitespace-nowrap">▲ Portal Open</div>
              )}
              {hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && hud.altarPhase === 'boss' && (
                <div className="text-[10px] font-pixel text-[#fb7185] whitespace-nowrap">Boss Active</div>
              )}
            </div>

            {/* Right: Counters, Fullscreen, Minimap, Mute, Pause/Leave */}
            <div className="pointer-events-auto flex items-center gap-1 bg-[#0e131e]/86 border border-[#2b3449] px-1.5 sm:px-2.5 py-1">
              <div className="hidden lg:flex items-center gap-3 text-xs tabular-nums mr-1.5">
                <span className={`inline-flex items-center gap-1.5 ${hud.inSpaceRealm ? 'text-[#67e8f9]' : 'text-[#fbbf24]'}`}>
                  <PixelCoin size={16} />
                  {hud.gold}
                  {hud.coinStreak >= 2 && (
                    <span className="font-pixel text-[10px] text-[#fde047]">x{hud.coinMult.toFixed(1)}</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#e2e8f0]">
                  <PixelSkull size={15} />
                  {hud.kills}
                </span>
                <span className="font-mono text-[#cbd5e1]">{formatTime(hud.timeSeconds)}</span>
              </div>
              <button
                type="button"
                onClick={handleRequestLandscapeFullscreen}
                aria-label="Toggle fullscreen landscape"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleMinimap}
                aria-label="Toggle minimap"
                className={`hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center cursor-pointer ${
                  hud.showMinimap ? 'text-[#fbbf24]' : 'text-[#64748b] hover:text-[#cbd5e1]'
                }`}
              >
                <MapIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              {hud.gameMode === 'duel_1v1' || hud.gameMode === 'team_2v2' || hud.gameMode === 'coop' ? (
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  aria-label="Leave multiplayer match"
                  title="Leave match"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#fda4af] hover:text-[#f43f5e] cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label="Pause game"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* PvP Round Scoreboard */}
          {(hud.gameMode === 'duel_1v1' || hud.gameMode === 'team_2v2') && (
            <div className="mx-auto flex items-center gap-2.5 sm:gap-3 bg-[#0e131e]/92 border border-[#2b3449] px-3 py-1 text-[10px] sm:text-[11px] font-pixel tabular-nums">
              <span className="text-[#38bdf8]">
                BLUE {hud.mpBlueWins}
                {hud.gameMode === 'team_2v2' && (
                  <span className="text-[#93c5fd] ml-1">({hud.mpTeamBlueAlive}/{hud.mpTeamBlueTotal})</span>
                )}
              </span>
              <span className="px-1.5 py-0.5 bg-[#1b2436] border border-[#334155] text-[#fde68a] text-[9px]">
                FT{hud.mpRoundsToWin}
              </span>
              <span className="text-[#f43f5e]">
                {hud.gameMode === 'team_2v2' && (
                  <span className="text-[#fda4af] mr-1">({hud.mpTeamRedAlive}/{hud.mpTeamRedTotal})</span>
                )}
                {hud.mpRedWins} RED
              </span>
            </div>
          )}

          {/* 1v1 Opponent / Co-op Teammate HP Bar */}
          {(hud.gameMode === 'duel_1v1' || hud.gameMode === 'coop') && hud.oppName && hud.oppMaxHp > 0 && (
            <div
              className={`mx-auto w-full max-w-xs bg-[#0e131e]/90 border-2 px-3 py-1 ${
                hud.gameMode === 'duel_1v1' ? 'border-[#f43f5e]/80' : 'border-[#38bdf8]/80'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-pixel tabular-nums mb-0.5">
                <span className={hud.gameMode === 'duel_1v1' ? 'text-[#fda4af]' : 'text-[#7dd3fc]'}>
                  {hud.gameMode === 'duel_1v1' ? `VS ${hud.oppName}` : `Ally · ${hud.oppName}`}
                </span>
                <span className="text-[#f8fafc]">
                  {Math.max(0, hud.oppHp)}/{hud.oppMaxHp}
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#1a2232]">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    hud.gameMode === 'duel_1v1' ? 'bg-[#f43f5e]' : 'bg-[#38bdf8]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.oppHp / hud.oppMaxHp) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Inter-Round Result Banner */}
          {hud.mpRoundBanner && (
            <div className="mx-auto bg-[#0f172a]/95 border-2 border-[#fbbf24] px-4 py-1.5 text-center shadow-lg">
              <div className="font-pixel text-[11px] sm:text-xs text-[#fde68a]">
                ROUND {hud.mpRoundBanner.round} · {hud.mpRoundBanner.winnerName.toUpperCase()}
              </div>
              <div className="font-pixel text-[9px] sm:text-[10px] text-[#e2e8f0] mt-0.5 tabular-nums">
                <span className="text-[#38bdf8]">{hud.mpRoundBanner.blueWins}</span>
                <span className="text-[#64748b] mx-1.5">-</span>
                <span className="text-[#f43f5e]">{hud.mpRoundBanner.redWins}</span>
                <span className="text-[#94a3b8] ml-2">
                  NEXT IN {Math.max(1, Math.ceil(hud.mpRoundBanner.countdown))}S
                </span>
              </div>
            </div>
          )}

          {/* Knocked Down / Revive Progress Banner */}
          {hud.mpDown && (
            <div className="mx-auto bg-[#3b0f1b]/95 border-2 border-[#f43f5e] px-3 py-1 text-[10px] sm:text-xs font-pixel text-[#fecdd3] animate-pulse whitespace-nowrap">
              {hud.downedBleedout > 0
                ? `KNOCKED DOWN (${hud.downedBleedout.toFixed(1)}s) · STAY NEAR ALLY TO REVIVE`
                : 'ELIMINATED · SPECTATING TEAMMATE'}
            </div>
          )}
          {!hud.mpDown && hud.canReviveTeammate && (
            <div className="mx-auto bg-[#0b291e]/95 border-2 border-[#4ade80] px-3 py-1 text-[10px] sm:text-xs font-pixel text-[#bbf7d0] whitespace-nowrap">
              {hud.reviveProgress > 0
                ? `REVIVING ${hud.reviveTargetName ?? 'ALLY'} · ${Math.round(hud.reviveProgress * 100)}%`
                : `HOLD [R] REVIVE NEAR ${hud.reviveTargetName ?? 'ALLY'} (2.0s)`}
            </div>
          )}

          {/* PvP Sudden Death Ring Warning */}
          {(hud.gameMode === 'duel_1v1' || hud.gameMode === 'team_2v2') && hud.duelSuddenDeath && !hud.mpRoundBanner && (
            <div className="mx-auto bg-[#36101b]/92 border border-[#f43f5e] px-3 py-0.5 text-[10px] font-pixel text-[#fecdd3] animate-pulse whitespace-nowrap">
              SUDDEN DEATH · RING {Math.round(hud.duelRingRadius)}px · STAY INSIDE
            </div>
          )}

          {/* Zero-G Space Flight Controls Hint (active status prominent, idle hint subtle & compact) */}
          {hud.inSpaceRealm && hud.state === 'PLAYING' && (hud.braking || hud.jetpackOverheated || hud.jetpackActive || hud.timeSeconds < 8) && (
            <div className={`mx-auto border px-2.5 py-0.5 text-[9px] sm:text-[10px] font-pixel whitespace-nowrap transition-opacity ${
              hud.jetpackOverheated
                ? 'bg-[#3b0f1b]/90 border-[#f43f5e] text-[#fecdd3]'
                : hud.jetpackActive
                ? 'bg-[#361c0a]/88 border-[#fb923c] text-[#fed7aa]'
                : hud.braking
                ? 'bg-[#2e2609]/88 border-[#fde047] text-[#fef08a]'
                : 'bg-[#081226]/70 border-[#67e8f9]/40 text-[#a5f3fc]/90 landscape-hide-short'
            }`}>
              {hud.braking
                ? 'BRAKE'
                : hud.jetpackOverheated
                ? 'JETPACK COOLING'
                : hud.jetpackActive
                ? 'JETPACK ON'
                : 'WASD FLY · HOLD SHIFT JETPACK · SPACE BRAKE'}
            </div>
          )}

          {/* Boss Health Bar when Warden is active */}
          {hud.bossName && hud.bossMaxHp > 0 && (
            <div className="mx-auto w-full max-w-sm bg-[#0e131e]/92 border-2 border-[#e11d48]/85 px-3 py-1">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-pixel tabular-nums mb-0.5">
                <span className="text-[#fda4af]">{hud.bossName}</span>
                <span className="text-[#f8fafc]">{hud.bossHp}/{hud.bossMaxHp}</span>
              </div>
              <div className="h-2 w-full bg-[#24131a]">
                <div
                  className="h-full bg-gradient-to-r from-[#e11d48] to-[#fb7185] transition-[width] duration-100"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Brief Stage / Floor Banner — tucked high so the center field stays wide open */}
      {hud && hud.state === 'PLAYING' && hud.floorBanner && (
        <div
          className="pointer-events-none fixed inset-x-0 top-12 sm:top-16 z-10 flex flex-col items-center justify-center transition-opacity duration-200"
          style={{ opacity: hud.floorBanner.alpha * 0.88 }}
        >
          <div className={`font-pixel text-sm sm:text-xl drop-shadow-[0_2px_0_#090b10] ${hud.gameMode === 'campaign' && hud.floorBanner.floor > 36 ? 'text-[#67e8f9]' : hud.gameMode === 'campaign' && hud.floorBanner.floor > 18 ? 'text-[#2dd4bf]' : 'text-[#fbbf24]'}`}>
            {hud.gameMode === 'campaign'
              ? hud.floorBanner.floor > 36 ? `Orbital ${hud.floorBanner.floor - 36}` : hud.floorBanner.floor > 18 ? `Wilds ${hud.floorBanner.floor - 18}` : `Stage ${hud.floorBanner.floor}`
              : `Floor ${hud.floorBanner.floor}`}
            <span className="ml-2 font-sans text-xs sm:text-sm font-semibold text-[#e2e8f0]/90">
              {hud.floorBanner.name}
            </span>
          </div>
        </div>
      )}

      {/* Slim Non-Blocking Corner Notification (tap to dismiss, never covers center arena) */}
      {hud && hud.state === 'PLAYING' && hud.toast && hud.toast.id !== dismissedToastId && (
        <button
          type="button"
          key={hud.toast.id}
          onClick={() => setDismissedToastId(hud.toast!.id)}
          aria-label="Dismiss notification"
          className={`pointer-events-auto fixed z-20 flex items-center gap-2 bg-[#0a0e17]/82 border border-[#2b3449]/80 border-l-[3px] px-2.5 py-1 text-left shadow-md cursor-pointer transition-opacity max-w-[230px] sm:max-w-[270px] ${
            showMobileControls ? 'top-[52px] right-2' : 'bottom-3 left-3'
          }`}
          style={{ borderLeftColor: hud.toast.color }}
        >
          <div className="min-w-0 leading-tight">
            <div className="font-pixel text-[9px] sm:text-[10px] truncate" style={{ color: hud.toast.color }}>
              {hud.toast.title}
            </div>
            <div className="text-[9px] sm:text-[10px] text-[#cbd5e1] truncate">{hud.toast.subtitle}</div>
          </div>
        </button>
      )}

      {/* Corner Mini-Map Radar (placed above right controls when mobile controls active) */}
      {hud && hud.state === 'PLAYING' && hud.showMinimap && (
        <div
          className={`pointer-events-none fixed z-10 hidden sm:block w-[112px] h-[72px] bg-[#0d111a]/88 border-2 border-[#2d374e] p-1 ${
            showMobileControls ? 'top-16 right-3' : 'bottom-3 right-3'
          }`}
          aria-hidden="true"
        >
          <div className="relative w-full h-full bg-[#151b28]">
            {hud.minimap.map((b, i) => {
              const color =
                b.kind === 'player'
                  ? '#f8fafc'
                  : b.kind === 'altar'
                  ? hud.altarPhase === 'portal'
                    ? '#fde047'
                    : '#94a3b8'
                  : b.kind === 'boss'
                  ? '#f43f5e'
                  : b.kind === 'goblin'
                  ? '#fde047'
                  : b.kind === 'mystery'
                  ? '#e879f9'
                  : b.kind === 'chest'
                  ? '#fbbf24'
                  : '#38bdf8';
              const sz =
                b.kind === 'boss' || b.kind === 'goblin'
                  ? 7
                  : b.kind === 'player' || b.kind === 'altar' || b.kind === 'mystery'
                  ? 5
                  : 4;
              return (
                <span
                  key={`${b.kind}-${i}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 ${b.kind === 'goblin' ? 'animate-pulse rounded-full' : ''}`}
                  style={{
                    left: `${Math.max(5, Math.min(95, b.nx * 100))}%`,
                    top: `${Math.max(6, Math.min(94, b.ny * 100))}%`,
                    width: sz,
                    height: sz,
                    backgroundColor: color,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Desktop Quick-Upgrade Strip (replaces cramped -top-7 pills above individual buttons) */}
      {hud && hud.state === 'PLAYING' && !showMobileControls && hud.skillPoints > 0 && (
        <div className="pointer-events-auto fixed bottom-[84px] left-1/2 -translate-x-1/2 z-20 hidden sm:flex flex-col items-center gap-1.5">
          {upgradeTrayOpen ? (
            <div className="bg-[#0b101b]/95 backdrop-blur-md border-2 border-[#fbbf24] rounded-xl px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.8)]">
              <div className="flex items-center justify-between gap-4 pb-1.5 mb-1.5 border-b border-[#253047]">
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[11px] text-[#fde047] whitespace-nowrap">
                    +{hud.skillPoints} Skill Point{hud.skillPoints > 1 ? 's' : ''}
                  </span>
                  {hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && hud.gameMode !== 'coop' && (
                    <span className="text-[10px] text-[#94a3b8] whitespace-nowrap">· Slow-Mo Active</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.autoUpgradeSkill()}
                    className="px-2.5 py-1 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] border border-[#fef08a] text-[#11151f] font-pixel text-[10px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Auto [U]
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetUpgradeTrayOpen(false)}
                    aria-label="Hide upgrade bar"
                    className="h-6 w-6 rounded-md bg-[#1a2234] hover:bg-[#243048] border border-[#334155] text-[#cbd5e1] flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-stretch gap-1.5">
                {(
                  [
                    {
                      slot: 'dash' as const,
                      name: hud.inSpaceRealm ? 'Jetpack' : hud.dashShortLabel,
                      key: '1',
                      gain: hud.inSpaceRealm ? '+Fuel · +Spd' : '-14% CD · +Spd',
                      color: hud.inSpaceRealm ? '#fb923c' : '#60a5fa',
                      icon: hud.inSpaceRealm ? <JetpackEmblem className="h-4 w-4 shrink-0" /> : <DashEmblem className="h-4 w-4 shrink-0" />,
                    },
                    {
                      slot: 'skill1' as const,
                      name: hud.skillShortLabel,
                      key: '2',
                      gain: '-11% CD · +DMG',
                      color: '#fbbf24',
                      icon: <HeroSkillEmblem className="h-4 w-4 shrink-0" />,
                    },
                    {
                      slot: 'skill2' as const,
                      name: hud.skill2ShortLabel,
                      key: '3',
                      gain: '-11% CD · +Arc',
                      color: '#38bdf8',
                      icon: <ArcNovaEmblem className="h-4 w-4 shrink-0" />,
                    },
                    {
                      slot: 'skill3' as const,
                      name: hud.skill3ShortLabel,
                      key: '4',
                      gain: '-10% CD · +Ward',
                      color: '#34d399',
                      icon: <AegisEmblem className="h-4 w-4 shrink-0" />,
                    },
                    {
                      slot: 'skill4' as const,
                      name: hud.skill4ShortLabel,
                      key: '5',
                      gain: '-11% CD · +Frost',
                      color: '#67e8f9',
                      icon: <FrostWrathEmblem className="h-4 w-4 shrink-0" />,
                    },
                    {
                      slot: 'shield' as const,
                      name: 'Shield',
                      key: '6',
                      gain: '-10% CD · +Block',
                      color: '#22d3ee',
                      icon: <ShieldEmblem className="h-4 w-4 shrink-0" />,
                    },
                  ] as const
                ).map((item) => {
                  const rank = hud.skillRanks[item.slot];
                  const maxed = rank >= hud.skillMaxRank;
                  return (
                    <button
                      key={item.slot}
                      type="button"
                      disabled={maxed}
                      onClick={() => engineRef.current?.upgradeSkill(item.slot)}
                      className={`min-w-[96px] flex flex-col justify-between gap-1 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        maxed
                          ? 'bg-[#101622] border-[#1e293b] opacity-45 cursor-default'
                          : 'bg-[#161f32] hover:bg-[#1e2a42] border-[#334155] hover:border-[#fbbf24] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="flex items-center gap-1 min-w-0">
                          {item.icon}
                          <span className="text-[11px] font-semibold text-[#f8fafc] whitespace-nowrap">{item.name}</span>
                        </span>
                        <span className="font-mono text-[9px] px-1 rounded bg-[#090d16] text-[#cbd5e1]">{item.key}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] whitespace-nowrap">
                        <span style={{ color: maxed ? '#64748b' : item.color }}>{maxed ? 'MAX' : item.gain}</span>
                        <span className="font-mono tabular-nums text-[#fde047]">{maxed ? '5/5' : `${rank}→${rank + 1}`}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSetUpgradeTrayOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-2 border-[#fef9c3] border-b-[3px] border-b-[#78350f] text-[#11151f] font-pixel text-[10px] font-bold shadow-[0_4px_16px_rgba(251,191,36,0.5)] cursor-pointer whitespace-nowrap"
              >
                <ArrowUp className="h-3.5 w-3.5 stroke-[3]" />
                <span>+{hud.skillPoints} Upgrade</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.autoUpgradeSkill()}
                className="px-2.5 py-1.5 rounded-full bg-[#161f32]/95 hover:bg-[#1e2a42] border border-[#fbbf24]/70 text-[#fde047] font-pixel text-[10px] cursor-pointer whitespace-nowrap"
              >
                Auto [U]
              </button>
            </div>
          )}
        </div>
      )}

      {/* Desktop Bottom Multi-Skill Action Bar (hidden when mobile touch controls are active so nothing overlaps) */}
      {hud && hud.state === 'PLAYING' && !showMobileControls && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-end gap-2 bg-[#090d16]/92 border-2 border-[#2b3449] border-b-4 border-b-[#04060b] px-2.5 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.65)]">
          {/* Manual Attack Primary Hold Button */}
          <button
            type="button"
            onPointerDown={() => engineRef.current?.setAttackHeld(true)}
            onPointerUp={() => engineRef.current?.setAttackHeld(false)}
            onPointerLeave={() => engineRef.current?.setAttackHeld(false)}
            onPointerCancel={() => engineRef.current?.setAttackHeld(false)}
            className="pointer-events-auto relative flex flex-col items-center justify-center gap-0.5 px-3.5 py-2 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] bg-gradient-to-b from-[#dc2626] to-[#7f1d1d] border-[#fca5a5] border-b-[#450a0a] text-[#fff1f2] text-xs cursor-pointer shadow-[0_0_14px_rgba(244,63,94,0.4)]"
          >
            <div className="flex items-center gap-1.5">
              <SwordEmblem className="h-5 w-5 shrink-0" />
              <span className="font-pixel text-xs font-bold whitespace-nowrap">Attack</span>
            </div>
            <span className="font-mono text-[9px] text-[#fecdd3]/90">Click / J</span>
          </button>

          {hud.canReviveTeammate && (
            <button
              type="button"
              onPointerDown={() => engineRef.current?.setReviveHeld(true)}
              onPointerUp={() => engineRef.current?.setReviveHeld(false)}
              onPointerLeave={() => engineRef.current?.setReviveHeld(false)}
              onPointerCancel={() => engineRef.current?.setReviveHeld(false)}
              className="pointer-events-auto relative overflow-hidden flex flex-col items-center gap-0.5 px-3 py-2 rounded-md border-2 border-b-4 bg-gradient-to-b from-[#16a34a] to-[#065f46] border-[#86efac] border-b-[#022c22] text-[#ecfdf5] text-xs cursor-pointer animate-pulse"
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#4ade80]/35"
                style={{ width: `${Math.round(hud.reviveProgress * 100)}%` }}
              />
              <div className="relative flex items-center gap-1.5">
                <ReviveEmblem className="h-4 w-4 shrink-0" />
                <span className="font-pixel text-xs font-bold whitespace-nowrap">Revive</span>
              </div>
              <span className="relative font-mono text-[9px]">Hold R (2s)</span>
            </button>
          )}

          {(
            [
              {
                slot: 'dash' as const,
                label: hud.dashSkillName,
                keyCap: hud.inSpaceRealm ? 'Shift' : 'Space',
                boostKey: '1',
                ratio: hud.dashReadyRatio,
                activeCls: hud.inSpaceRealm
                  ? 'bg-gradient-to-b from-[#ea580c] to-[#7c2d12] border-[#fdba74] border-b-[#431407] text-[#ffedd5]'
                  : 'bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] border-[#93c5fd] border-b-[#0f172a] text-[#eff6ff]',
                fillCls: hud.inSpaceRealm ? (hud.jetpackOverheated ? 'bg-[#f43f5e]/45' : 'bg-[#fb923c]/35') : 'bg-[#60a5fa]/30',
                icon: hud.inSpaceRealm ? <JetpackEmblem className="relative h-4 w-4 shrink-0" /> : <DashEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerDash(),
                holdable: hud.inSpaceRealm,
              },
              {
                slot: 'skill1' as const,
                label: hud.skillName,
                keyCap: 'E',
                boostKey: '2',
                ratio: hud.skillReadyRatio,
                activeCls: 'bg-gradient-to-b from-[#d97706] to-[#78350f] border-[#fde047] border-b-[#451a03] text-[#fef3c7]',
                fillCls: 'bg-[#f59e0b]/30',
                icon: <HeroSkillEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerSkill(),
              },
              {
                slot: 'skill2' as const,
                label: hud.skill2Name,
                keyCap: 'Q',
                boostKey: '3',
                ratio: hud.skill2ReadyRatio,
                activeCls: 'bg-gradient-to-b from-[#0284c7] to-[#0c4a6e] border-[#7dd3fc] border-b-[#082f49] text-[#e0f2fe]',
                fillCls: 'bg-[#38bdf8]/30',
                icon: <ArcNovaEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerSkill2(),
              },
              {
                slot: 'skill3' as const,
                label: hud.skill3Name,
                keyCap: 'F',
                boostKey: '4',
                ratio: hud.skill3ReadyRatio,
                activeCls: 'bg-gradient-to-b from-[#059669] to-[#064e3b] border-[#6ee7b7] border-b-[#022c22] text-[#d1fae5]',
                fillCls: 'bg-[#34d399]/30',
                icon: <AegisEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerSkill3(),
              },
              {
                slot: 'skill4' as const,
                label: hud.skill4Name,
                keyCap: 'C',
                boostKey: '5',
                ratio: hud.skill4ReadyRatio,
                activeCls: 'bg-gradient-to-b from-[#0891b2] to-[#164e63] border-[#a5f3fc] border-b-[#083344] text-[#ecfeff]',
                fillCls: 'bg-[#67e8f9]/30',
                icon: <FrostWrathEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerSkill4(),
              },
              {
                slot: 'shield' as const,
                label: 'Aegis Shield',
                keyCap: 'V',
                boostKey: '6',
                ratio: hud.shieldReadyRatio,
                activeCls: hud.shieldActive
                  ? 'bg-gradient-to-b from-[#22d3ee] to-[#0284c7] border-[#ecfeff] border-b-[#083344] text-[#ecfeff] shadow-[0_0_12px_rgba(34,211,238,0.65)]'
                  : 'bg-gradient-to-b from-[#0284c7] to-[#1e3a8a] border-[#67e8f9] border-b-[#0f172a] text-[#e0f2fe]',
                fillCls: 'bg-[#22d3ee]/30',
                icon: <ShieldEmblem className="relative h-4 w-4 shrink-0" />,
                onCast: () => engineRef.current?.triggerShield(),
              },
            ] as const
          ).map((sk) => {
            const rank = hud.skillRanks[sk.slot];
            const canBoost = hud.skillPoints > 0 && rank < hud.skillMaxRank;
            return (
              <div key={sk.slot} className="relative flex flex-col items-center">
                <button
                  type="button"
                  onClick={'holdable' in sk && sk.holdable ? undefined : sk.onCast}
                  onPointerDown={'holdable' in sk && sk.holdable ? () => engineRef.current?.setJetpackHeld(true) : undefined}
                  onPointerUp={'holdable' in sk && sk.holdable ? () => engineRef.current?.setJetpackHeld(false) : undefined}
                  onPointerLeave={'holdable' in sk && sk.holdable ? () => engineRef.current?.setJetpackHeld(false) : undefined}
                  onPointerCancel={'holdable' in sk && sk.holdable ? () => engineRef.current?.setJetpackHeld(false) : undefined}
                  className={`pointer-events-auto relative overflow-hidden flex flex-col gap-1 px-2 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
                    canBoost ? 'ring-1 ring-[#fde047]/80 shadow-[0_0_10px_rgba(251,191,36,0.35)] ' : ''
                  }${
                    ('holdable' in sk && sk.holdable ? !hud.jetpackOverheated && sk.ratio > 0.05 : sk.ratio >= 0.999)
                      ? sk.activeCls
                      : 'holdable' in sk && sk.holdable && hud.jetpackOverheated
                      ? 'bg-[#3b0f1b] border-[#f43f5e] border-b-[#1f070e] text-[#fecdd3]'
                      : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
                  }`}
                >
                  <div
                    className={`absolute inset-y-0 left-0 ${sk.fillCls} transition-[width] duration-75`}
                    style={{ width: `${Math.round(sk.ratio * 100)}%` }}
                  />
                  <div className="relative flex items-center gap-1.5">
                    {sk.icon}
                    <span className="font-semibold whitespace-nowrap">{sk.label}</span>
                    <span className="font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">
                      {sk.keyCap}
                    </span>
                  </div>
                  <div className="relative flex items-center gap-1" aria-label={`Level ${rank}`}>
                    {Array.from({ length: hud.skillMaxRank }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1 flex-1 rounded-[1px] ${
                          i < rank ? 'bg-[#fde047]' : 'bg-[#090d16]/70'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              </div>
            );
          })}

          {hud.combo >= 5 && (
            <span className="font-pixel text-xs text-[#fbbf24] tabular-nums pl-1 whitespace-nowrap self-center">
              {hud.combo}x
            </span>
          )}

          {hud.activeUpgrades.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-[#2d374e] text-[11px] text-[#cbd5e1] tabular-nums self-center">
              {hud.activeUpgrades.slice(0, 3).map((u) => (
                <span key={u.id} style={{ color: u.accent }} className="whitespace-nowrap">
                  {u.name.split(' ')[0]} {u.level}
                </span>
              ))}
              {hud.activeUpgrades.length > 3 && (
                <span className="text-[#94a3b8]">+{hud.activeUpgrades.length - 3}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Touch Controls (Joystick or D-Pad + tiered action buttons + Shield + Revive) */}
      {showMobileControls && hud && (
        <MobileControls
          mode={hud.touchMode}
          size={hud.touchSize}
          inSpaceRealm={hud.inSpaceRealm}
          jetpackActive={hud.jetpackActive}
          jetpackOverheated={hud.jetpackOverheated}
          dashReadyRatio={hud.dashReadyRatio}
          dashLabel={hud.dashShortLabel}
          dashFullName={hud.dashSkillName}
          skillReadyRatio={hud.skillReadyRatio}
          skillLabel={hud.skillShortLabel}
          skillFullName={hud.skillName}
          skill2ReadyRatio={hud.skill2ReadyRatio}
          skill2Label={hud.skill2ShortLabel}
          skill2FullName={hud.skill2Name}
          skill3ReadyRatio={hud.skill3ReadyRatio}
          skill3Label={hud.skill3ShortLabel}
          skill3FullName={hud.skill3Name}
          skill4ReadyRatio={hud.skill4ReadyRatio}
          skill4Label={hud.skill4ShortLabel}
          skill4FullName={hud.skill4Name}
          shieldReadyRatio={hud.shieldReadyRatio}
          shieldActive={hud.shieldActive}
          canReviveTeammate={hud.canReviveTeammate}
          reviveProgress={hud.reviveProgress}
          reviveTargetName={hud.reviveTargetName}
          skillPoints={hud.skillPoints}
          skillRanks={hud.skillRanks}
          skillMaxRank={hud.skillMaxRank}
          isSoloMode={hud.gameMode !== 'duel_1v1' && hud.gameMode !== 'team_2v2' && hud.gameMode !== 'coop'}
          upgradeTrayOpen={upgradeTrayOpen}
          onSetUpgradeTrayOpen={handleSetUpgradeTrayOpen}
          onAutoUpgradeSkill={() => engineRef.current?.autoUpgradeSkill()}
          onMoveVector={(x, y) => engineRef.current?.setJoystick(x, y)}
          onAttack={() => engineRef.current?.triggerAttack()}
          onAttackHold={(held) => engineRef.current?.setAttackHeld(held)}
          onDash={() => engineRef.current?.triggerDash()}
          onJetpackHold={(held) => engineRef.current?.setJetpackHeld(held)}
          onSkill={() => engineRef.current?.triggerSkill()}
          onSkill2={() => engineRef.current?.triggerSkill2()}
          onSkill3={() => engineRef.current?.triggerSkill3()}
          onSkill4={() => engineRef.current?.triggerSkill4()}
          onShield={() => engineRef.current?.triggerShield()}
          onReviveHold={(held) => engineRef.current?.setReviveHeld(held)}
          onUpgradeSkill={(slot) => engineRef.current?.upgradeSkill(slot)}
        />
      )}

      {/* Touch Retro-Brake Button in Space Realm — tucked beside the joystick */}
      {showMobileControls && hud?.inSpaceRealm && (
        <button
          type="button"
          onPointerDown={() => engineRef.current?.setBrakeHeld(true)}
          onPointerUp={() => engineRef.current?.setBrakeHeld(false)}
          onPointerLeave={() => engineRef.current?.setBrakeHeld(false)}
          onPointerCancel={() => engineRef.current?.setBrakeHeld(false)}
          className={`fixed bottom-[140px] left-4 z-20 min-h-[36px] px-3 py-1.5 font-pixel text-[9px] border-2 rounded-full ${
            hud.braking
              ? 'bg-[#fde047] text-[#11151f] border-[#fef9c3]'
              : 'bg-[#0b162c]/86 text-[#67e8f9] border-[#67e8f9]/75'
          }`}
        >
          BRAKE
        </button>
      )}

      {/* State Overlays */}
      {hud?.state === 'TITLE_MENU' && (
        <TitleOverlay
          meta={meta}
          authUser={
            authUser
              ? { uid: authUser.uid, displayName: authUser.displayName, email: authUser.email }
              : null
          }
          authLoading={authLoading}
          authError={authError}
          cloudStatus={cloudStatus}
          guestName={guestName}
          onChangeGuestName={handleChangeGuestName}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          leaderboard={leaderboard}
          dailyLeaderboard={dailyLeaderboard}
          duelLeaderboard={duelLeaderboard}
          leaderboardLoading={leaderboardLoading}
          leaderboardError={leaderboardError}
          onRefreshLeaderboard={refreshLeaderboard}
          mpConnected={mpConnected}
          mpBackend={mpBackend}
          mpRoom={mpRoom}
          mpPlayerId={mpPlayerId}
          mpCountdown={mpCountdown}
          openRooms={openRooms}
          mpError={mpError}
          onRefreshRooms={refreshRooms}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onToggleReady={handleToggleReady}
          onSwapTeam={handleSwapTeam}
          onSetRounds={handleSetRounds}
          onStartMpMatch={handleStartMpMatch}
          onSelectClass={handleSelectClass}
          onUnlockHero={handleUnlockHero}
          onSelectSkin={handleSelectSkin}
          onBuySkin={handleBuySkin}
          onSelectDifficulty={handleSelectDifficulty}
          onToggleMutator={handleToggleMutator}
          onSelectMode={handleSelectMode}
          onSelectStage={handleSelectStage}
          onSelectMap={handleSelectMap}
          onSetTouchMode={handleSetTouchMode}
          onSetTouchSize={handleSetTouchSize}
          onToggleForceTouch={handleToggleForceTouch}
          onRequestLandscapeFullscreen={handleRequestLandscapeFullscreen}
          onBuyCamp={handleBuyCamp}
          onRefundCamp={handleRefundCamp}
          onAscendCamp={handleAscendCamp}
          onClaimAchievement={handleClaimAchievement}
          onPlayDailyChallenge={handlePlayDailyChallenge}
          onForgeRelic={handleForgeRelic}
          onEquipRelic={handleEquipRelic}
          onUpgradeRelic={handleUpgradeRelic}
          onSalvageRelic={handleSalvageRelic}
          onFuseRelics={handleFuseRelics}
          onClaimDailyStreak={handleClaimDailyStreak}
          onClaimDailyBounty={handleClaimDailyBounty}
          onClaimWeeklyBounty={handleClaimWeeklyBounty}
          onClaimCodexReward={handleClaimCodexReward}
          onBuyBooster={handleBuyBooster}
          onToggleBooster={handleToggleBooster}
          onBuyDailyDeal={handleBuyDailyDeal}
          onStart={handleStart}
        />
      )}

      {hud?.state === 'MYSTERY_BOX' && (
        <MysteryBoxOverlay
          choices={hud.mysteryChoices}
          onSelect={handleSelectMystery}
        />
      )}

      {hud?.state === 'CAMP_SHRINE' && (
        <CampShrineOverlay
          meta={meta}
          onBuy={handleBuyCamp}
          onRefund={handleRefundCamp}
          onBack={handleReturnTitle}
          onStart={handleStart}
        />
      )}

      {hud?.state === 'PAUSED' && (
        <PauseOverlay
          hud={hud}
          onResume={handleTogglePause}
          onRestart={handleStart}
          onTitle={handleReturnTitle}
          onSetTouchMode={handleSetTouchMode}
          onToggleForceTouch={handleToggleForceTouch}
        />
      )}

      {hud?.state === 'STAGE_CLEAR' && (
        <StageClearOverlay
          hud={hud}
          meta={meta}
          onNextStage={handleNextStage}
          onReplay={handleStart}
          onOpenCamp={handleOpenCamp}
          onTitle={handleReturnTitle}
        />
      )}

      {hud?.state === 'GAME_OVER' && (
        <GameOverOverlay
          hud={hud}
          meta={meta}
          onPlayAgain={handleStart}
          onOpenCamp={handleOpenCamp}
          onTitle={handleReturnTitle}
        />
      )}

      {hud?.state === 'MP_MATCH_OVER' && hud.mpMatchResult && (
        <MpMatchOverOverlay
          result={hud.mpMatchResult}
          onRematch={handleRematch}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {hud?.state === 'MP_MATCH_OVER' && mpCountdown > 0 && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-40 bg-[#271f0e] border-2 border-[#fbbf24] px-4 py-2 font-pixel text-xs sm:text-sm text-[#fde047] shadow-lg">
          Rematch starting in {mpCountdown}...
        </div>
      )}
    </div>
  );
}

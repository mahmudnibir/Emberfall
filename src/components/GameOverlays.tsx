import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Gift,
  Globe,
  Hammer,
  Heart,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Sword,
  Swords,
  Trash2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  CampUpgradeDef,
  DifficultyId,
  EnemyKind,
  GameMode,
  HeroClassId,
  HeroSkinId,
  HudSnapshot,
  MetaProgression,
  MultiplayerMatchResult,
  MultiplayerMode,
  MutatorFlags,
  MysteryChoice,
  RelicItem,
  RelicSlot,
  RoomLobbyState,
  RoomSummary,
  ShopBoosterId,
  TouchControlMode,
  TouchControlSize,
} from '../game/types';
import {
  ACHIEVEMENTS,
  CAMP_UPGRADES,
  CAMPAIGN_STAGES,
  canClaimDailyStreak,
  CODEX_ENTRIES,
  computeEquippedRelicBonuses,
  countClaimableAchievements,
  countClaimableCodexRewards,
  DAILY_STREAK_REWARDS,
  DIFFICULTIES,
  FLOOR_THEMES,
  formatRelicAffix,
  getAchievementValue,
  getCampCost,
  getCampInvestedGold,
  getDailyBounties,
  getDailyChallengeDef,
  getDailyShopDeals,
  getDuelRankInfo,
  getMasteryInfo,
  getNextDailyStreakDay,
  getRelicUpgradeCost,
  getStageDef,
  getTotalStars,
  getWeeklyBounties,
  HERO_CLASSES,
  HERO_SKINS,
  isCampMaxed,
  isHeroUnlocked,
  isStageUnlocked,
  REALM_META,
  RELIC_RARITY_META,
  SHOP_BOOSTERS,
} from '../game/upgrades';
import type {
  DailyLeaderboardEntry,
  DuelLeaderboardEntry,
  EndlessLeaderboardEntry,
} from '../firebase';
import type { MultiplayerBackendKind } from '../game/net';
import {
  PixelCoin,
  PixelShield,
  PixelStar,
  PixelSword,
  PixelSwords,
  PixelTower,
  PixelUser,
} from './PixelIcons';
import { SocialShareButtons } from './SocialShareButtons';
import { EnemySpritePreview, SpritePreview } from './SpritePreview';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

type HubTab = 'play' | 'levels' | 'heroes' | 'upgrades' | 'multi' | 'ranks' | 'records' | 'codex' | 'controls';
type TopNavId = 'play' | 'levels' | 'heroes' | 'upgrades' | 'more';

function StarRow({ earned, size = 14 }: { earned: number; size?: number }) {
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${earned} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <PixelStar key={n} size={size} filled={n <= earned} />
      ))}
    </div>
  );
}

function StatBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.max(8, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-12 text-[#94a3b8] shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-[#0e131e] border border-[#263044]">
        <div className="h-full transition-[width] duration-200" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="w-8 text-right font-mono text-[11px] text-[#e2e8f0] tabular-nums">{value}</span>
    </div>
  );
}

interface TitleOverlayProps {
  meta: MetaProgression;
  authUser: { uid: string; displayName: string | null; email: string | null } | null;
  authLoading: boolean;
  authError: string | null;
  cloudStatus: 'local' | 'syncing' | 'synced' | 'error';
  guestName: string;
  onChangeGuestName: (name: string) => void;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  leaderboard: EndlessLeaderboardEntry[];
  dailyLeaderboard: DailyLeaderboardEntry[];
  duelLeaderboard: DuelLeaderboardEntry[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  onRefreshLeaderboard: () => void;
  mpConnected: boolean;
  mpBackend: MultiplayerBackendKind;
  mpRoom: RoomLobbyState | null;
  mpPlayerId: string;
  mpCountdown: number;
  openRooms: RoomSummary[];
  mpError: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: (mode: MultiplayerMode, mapTheme: number, isPublic: boolean, roundsToWin?: number) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onSwapTeam: () => void;
  onSetRounds: (roundsToWin: number) => void;
  onStartMpMatch: () => void;
  onSelectClass: (id: HeroClassId) => void;
  onUnlockHero: (id: HeroClassId) => void;
  onSelectSkin: (id: HeroSkinId) => void;
  onBuySkin: (id: HeroSkinId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onToggleMutator: (key: keyof MutatorFlags) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectStage: (stageId: number) => void;
  onSelectMap: (mapIdx: number) => void;
  onSetTouchMode: (mode: TouchControlMode) => void;
  onSetTouchSize: (size: TouchControlSize) => void;
  onToggleForceTouch: () => void;
  onRequestLandscapeFullscreen: () => void;
  onBuyCamp: (id: CampUpgradeDef['id']) => void;
  onRefundCamp: () => void;
  onAscendCamp: () => void;
  onClaimAchievement: (id: string) => void;
  onPlayDailyChallenge: () => void;
  onForgeRelic: (tier: 'standard' | 'epic') => RelicItem | null;
  onEquipRelic: (id: string) => void;
  onUpgradeRelic: (id: string) => void;
  onSalvageRelic: (id: string) => void;
  onFuseRelics: (rarity: 'common' | 'rare' | 'epic') => RelicItem | null;
  onClaimDailyStreak: () => void;
  onClaimDailyBounty: (id: string) => void;
  onClaimWeeklyBounty: (id: string) => void;
  onClaimCodexReward: (kind: EnemyKind, tier: 1 | 2) => void;
  onBuyBooster: (id: ShopBoosterId) => void;
  onToggleBooster: (id: ShopBoosterId) => void;
  onBuyDailyDeal: (dealId: string) => RelicItem | null;
  onStart: () => void;
}

export function TitleOverlay({
  meta,
  authUser,
  authLoading,
  authError,
  cloudStatus,
  guestName,
  onChangeGuestName,
  onGoogleSignIn,
  onSignOut,
  leaderboard,
  dailyLeaderboard,
  duelLeaderboard,
  leaderboardLoading,
  leaderboardError,
  onRefreshLeaderboard,
  mpConnected,
  mpBackend,
  mpRoom,
  mpPlayerId,
  mpCountdown,
  openRooms,
  mpError,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onSwapTeam,
  onSetRounds,
  onStartMpMatch,
  onSelectClass,
  onUnlockHero,
  onSelectSkin,
  onBuySkin,
  onSelectDifficulty,
  onToggleMutator,
  onSelectMode,
  onSelectStage,
  onSelectMap,
  onSetTouchMode,
  onSetTouchSize,
  onToggleForceTouch,
  onRequestLandscapeFullscreen,
  onBuyCamp,
  onRefundCamp,
  onAscendCamp,
  onClaimAchievement,
  onPlayDailyChallenge,
  onForgeRelic,
  onEquipRelic,
  onUpgradeRelic,
  onSalvageRelic,
  onFuseRelics,
  onClaimDailyStreak,
  onClaimDailyBounty,
  onClaimWeeklyBounty,
  onClaimCodexReward,
  onBuyBooster,
  onToggleBooster,
  onBuyDailyDeal,
  onStart,
}: TitleOverlayProps) {
  const [tab, setTab] = useState<HubTab>('play');
  const [playType, setPlayType] = useState<'campaign' | 'endless' | 'daily' | 'duel_1v1' | 'team_2v2' | 'coop'>(() =>
    meta.selectedMode === 'daily' ? 'daily' : meta.selectedMode === 'endless' ? 'endless' : 'campaign'
  );
  const [rankSubTab, setRankSubTab] = useState<'endless' | 'daily' | 'duel'>('endless');
  const [levelRealm, setLevelRealm] = useState<1 | 2 | 3>(() => getStageDef(meta.selectedStage).realm);
  const [codexFilter, setCodexFilter] = useState<'all' | '1' | '2' | '3' | 'special'>('all');
  const [forgeNotice, setForgeNotice] = useState<RelicItem | null>(null);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [mpCreateMode, setMpCreateMode] = useState<MultiplayerMode>('duel_1v1');
  const [mpMapTheme, setMpMapTheme] = useState<number>(1);
  const [mpRoundsToWin, setMpRoundsToWin] = useState<number>(3);
  const [mpPublic, setMpPublic] = useState<boolean>(true);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [showModifiers, setShowModifiers] = useState<boolean>(false);
  const [shopSubTab, setShopSubTab] = useState<'items' | 'camp' | 'relics'>('items');

  const classIds: HeroClassId[] = ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer', 'starweaver'];
  const skinIds: HeroSkinId[] = ['classic', 'ember', 'frost', 'royal', 'abyssal', 'champion'];
  const diffIds: DifficultyId[] = ['normal', 'veteran', 'nightmare', 'torment', 'abyssal'];
  const selected = HERO_CLASSES[meta.selectedClass];
  const selectedSkin = HERO_SKINS[meta.selectedSkin];
  const selectedDiff = DIFFICULTIES[meta.difficulty];
  const selectedStage = getStageDef(meta.selectedStage);
  const claimableCount = countClaimableAchievements(meta);
  const claimableCodex = countClaimableCodexRewards(meta);
  const dailyDef = getDailyChallengeDef();
  const dailyBounties = getDailyBounties();
  const weeklyBounties = getWeeklyBounties();
  const streakClaimable = canClaimDailyStreak(meta);
  const nextStreakDay = getNextDailyStreakDay(meta);
  const nextStreakReward = DAILY_STREAK_REWARDS[nextStreakDay - 1] ?? DAILY_STREAK_REWARDS[0];
  const claimableDailyBounties = dailyBounties.filter(
    (b) => !meta.claimedDailyBounties.includes(b.id) && (meta.dailyBountyProgress[b.metric] ?? 0) >= b.target
  ).length;
  const claimableWeeklyBounties = weeklyBounties.filter(
    (b) => !meta.claimedWeeklyBounties.includes(b.id) && (meta.weeklyBountyProgress[b.metric] ?? 0) >= b.target
  ).length;
  const totalQuestsReady = claimableCount + claimableDailyBounties + claimableWeeklyBounties + (streakClaimable ? 1 : 0);
  const selectedMastery = getMasteryInfo(meta.classMasteryXp[meta.selectedClass] ?? 0);
  const duelRank = getDuelRankInfo(meta.duelElo);
  const investedGold = getCampInvestedGold(meta.campRanks);
  const totalStars = getTotalStars(meta.stageStars);

  const activeMutatorCount =
    (meta.mutators.glassCannon ? 1 : 0) + (meta.mutators.swarmFrenzy ? 1 : 0) + (meta.mutators.turboArena ? 1 : 0);
  const totalRewardMult = Number((selectedDiff.rewardMult * (1 + activeMutatorCount * 0.25)).toFixed(2));

  const moreBadgeCount = totalQuestsReady + claimableCodex;
  const activeTopNav: TopNavId =
    tab === 'play' || tab === 'multi'
      ? 'play'
      : tab === 'levels'
      ? 'levels'
      : tab === 'heroes'
      ? 'heroes'
      : tab === 'upgrades'
      ? 'upgrades'
      : 'more';

  const navItems: Array<{ id: TopNavId; targetTab: HubTab; label: string; note?: string }> = [
    { id: 'play', targetTab: 'play', label: 'Play' },
    { id: 'levels', targetTab: 'levels', label: 'Stages' },
    { id: 'heroes', targetTab: 'heroes', label: 'Heroes' },
    { id: 'upgrades', targetTab: 'upgrades', label: 'Shop' },
    { id: 'more', targetTab: 'records', label: 'More', note: moreBadgeCount > 0 ? `(${moreBadgeCount})` : undefined },
  ];

  const mutatorList: Array<{ key: keyof MutatorFlags; label: string; hint: string }> = [
    { key: 'glassCannon', label: 'Glass Cannon', hint: '+45% DMG · -35% HP' },
    { key: 'swarmFrenzy', label: 'Swarm Frenzy', hint: '+35% Spawn Rate' },
    { key: 'turboArena', label: 'Turbo Arena', hint: '+20% Foe Speed' },
  ];

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const shortProfileName = authUser
    ? (authUser.displayName || authUser.email || 'Hero').split(' ')[0].slice(0, 11)
    : (guestName.trim() || 'Guest').slice(0, 11);

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-gradient-to-b from-[#0b0e15]/80 via-[#0b0e15]/60 to-[#0b0e15]/90 overflow-y-auto custom-scroll">
      {/* Click-away backdrop for header profile popover */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setProfileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Clean single-row top navigation bar with Coin & Profile */}
      <header className="landscape-compact-header relative z-40 w-full max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2 sm:py-3.5 border-b border-[#253046]/80">
        <button
          type="button"
          onClick={() => setTab('play')}
          className="font-pixel text-sm sm:text-xl text-[#fbbf24] whitespace-nowrap shrink-0 cursor-pointer"
        >
          EMBERFALL
        </button>

        <nav className="flex items-center gap-1 sm:gap-3 overflow-x-auto custom-scroll">
          {navItems.map((item) => {
            const active = activeTopNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.targetTab);
                  if (item.targetTab === 'ranks') onRefreshLeaderboard();
                  if (item.targetTab === 'multi') onRefreshRooms();
                }}
                className={`landscape-btn-compact min-h-[36px] sm:min-h-[40px] px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-[#fbbf24] border-b-2 border-[#fbbf24]'
                    : 'text-[#cbd5e1] hover:text-[#f8fafc] border-b-2 border-transparent'
                }`}
              >
                {item.label}
                {item.note && <span className="ml-1 text-[#4ade80] tabular-nums">{item.note}</span>}
              </button>
            );
          })}
        </nav>

        {/* Right Header Cluster: Gold & Profile */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">

          <div
            className="inline-flex items-center gap-1.5 bg-[#0c101a] border-2 border-[#3a2f18] px-2 sm:px-2.5 py-1 font-pixel text-[11px] sm:text-xs text-[#fbbf24] tabular-nums"
            title="Gold Coins"
          >
            <PixelCoin size={17} />
            <span>{meta.gold.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-expanded={profileOpen}
            aria-label="Account profile and cloud save"
            className={`pixel-btn min-h-[34px] inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
              authUser
                ? 'bg-[#152436] border-[#38bdf8]/70 text-[#e0f2fe]'
                : 'bg-[#161d2c] border-[#313c54] text-[#cbd5e1] hover:text-[#f8fafc]'
            }`}
          >
            <PixelUser size={15} />
            <span className="hidden sm:inline max-w-[82px] truncate">{shortProfileName}</span>
            {authUser && (
              <span
                className={`text-[9px] font-pixel ${
                  cloudStatus === 'synced'
                    ? 'text-[#4ade80]'
                    : cloudStatus === 'error'
                    ? 'text-[#f87171]'
                    : 'text-[#fbbf24]'
                }`}
              >
                {cloudStatus === 'synced' ? '●' : '◐'}
              </span>
            )}
          </button>

          {/* Profile & Cloud Account Popover */}
          {profileOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-2 z-50 w-[calc(100vw-1.5rem)] max-w-xs pixel-panel border-[#38bdf8]/60 p-4 flex flex-col gap-3 text-left shadow-2xl">
              {authUser ? (
                <>
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#273248]">
                    <div className="h-9 w-9 bg-[#0c111b] border border-[#38bdf8]/60 flex items-center justify-center shrink-0">
                      <PixelUser size={22} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-pixel text-xs text-[#f8fafc] truncate">
                        {authUser.displayName || 'Citadel Hero'}
                      </div>
                      <div className="text-[11px] text-[#94a3b8] truncate">{authUser.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs bg-[#0e131f] border border-[#263146] px-2.5 py-2">
                    <span className="text-[#94a3b8]">Progress</span>
                    <span
                      className={`font-semibold ${
                        cloudStatus === 'synced'
                          ? 'text-[#4ade80]'
                          : cloudStatus === 'syncing'
                          ? 'text-[#fbbf24]'
                          : 'text-[#f87171]'
                      }`}
                    >
                      {cloudStatus === 'synced'
                        ? 'Cloud Synced'
                        : cloudStatus === 'syncing'
                        ? 'Syncing...'
                        : 'Rules Needed'}
                    </span>
                  </div>
                  {authError && (
                    <div className="bg-[#2a131a] border border-[#f43f5e]/60 px-2.5 py-1.5 text-[11px] text-[#fecdd3]">
                      {authError}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      setProfileOpen(false);
                    }}
                    className="pixel-btn min-h-[38px] inline-flex items-center justify-center gap-1.5 bg-[#1e2638] text-[#e2e8f0] text-xs font-semibold cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 pb-2 border-b border-[#273248]">
                    <div className="h-9 w-9 bg-[#0c111b] border border-[#313c54] flex items-center justify-center shrink-0">
                      <PixelUser size={22} />
                    </div>
                    <div>
                      <div className="font-pixel text-xs text-[#f8fafc]">Guest Mode</div>
                      <div className="text-[11px] text-[#94a3b8]">Saved locally on this device</div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="guest-name-input" className="block text-[11px] text-[#94a3b8] mb-1">
                      Display Name (1v1 / Co-op)
                    </label>
                    <input
                      id="guest-name-input"
                      type="text"
                      value={guestName}
                      maxLength={22}
                      onChange={(e) => onChangeGuestName(e.target.value)}
                      className="w-full min-h-[38px] bg-[#0a0e17] border-2 border-[#2e3a54] focus:border-[#fbbf24] outline-none px-2.5 text-xs text-[#f8fafc]"
                      placeholder="Wanderer"
                    />
                  </div>
                  {authError && (
                    <div className="bg-[#2a131a] border border-[#f43f5e]/60 px-2.5 py-1.5 text-[11px] text-[#fecdd3]">
                      {authError}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={onGoogleSignIn}
                    className="pixel-btn min-h-[42px] inline-flex items-center justify-center gap-2 bg-[#38bdf8] text-[#082f49] font-pixel text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="h-4 w-4" />
                    {authLoading ? 'Signing in...' : 'Google Sign-In'}
                  </button>
                  <p className="text-[10px] text-[#94a3b8] leading-snug">
                    Sign in with Google for cross-device cloud saves &amp; Endless Leaderboard entries.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 w-full max-w-5xl mx-auto flex flex-col px-3 sm:px-6 py-4 sm:py-6">
        {/* Clean Sub-Navigation for More section (Quests / Ranks / Codex / Controls) */}
        {activeTopNav === 'more' && (
          <div className="flex items-center gap-1.5 mb-4 border-b border-[#253046] pb-2 overflow-x-auto custom-scroll">
            {(
              [
                { id: 'records', label: 'Quests', note: totalQuestsReady > 0 ? `(${totalQuestsReady})` : undefined },
                { id: 'ranks', label: 'Ranks' },
                { id: 'codex', label: 'Codex', note: claimableCodex > 0 ? `(${claimableCodex})` : undefined },
                { id: 'controls', label: 'Controls' },
              ] as Array<{ id: HubTab; label: string; note?: string }>
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setTab(sub.id);
                  if (sub.id === 'ranks') onRefreshLeaderboard();
                }}
                className={`min-h-[36px] px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  tab === sub.id
                    ? 'bg-[#222b40] text-[#fbbf24]'
                    : 'text-[#94a3b8] hover:text-[#f8fafc]'
                }`}
              >
                {sub.label}
                {sub.note && <span className="ml-1 text-[#4ade80] tabular-nums">{sub.note}</span>}
              </button>
            ))}
          </div>
        )}

        {tab === 'play' && (
          <div className="my-auto flex flex-col items-center justify-center gap-3">
            {authError && !profileOpen && (
              <div className="w-full max-w-3xl bg-[#2a131a] border border-[#f43f5e]/60 px-3 py-1.5 text-[11px] text-[#fecdd3] text-center">
                {authError}
              </div>
            )}

            {/* Simple, Scannable Centered Play Card */}
            <div className="landscape-compact-panel w-full max-w-3xl pixel-panel p-4 sm:p-6 flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
              {/* Hero Preview */}
              <div className="flex flex-row sm:flex-col items-center gap-3 sm:gap-2 shrink-0 sm:w-36">
                <button
                  type="button"
                  onClick={() => setTab('heroes')}
                  className="bg-[#0e121c] border-2 border-[#313c54] hover:border-[#fbbf24] p-2 transition-colors cursor-pointer"
                  title="Change hero"
                >
                  <SpritePreview hero={meta.selectedClass} skin={meta.selectedSkin} active={true} size={92} />
                </button>
                <div className="text-left sm:text-center">
                  <div className="font-pixel text-sm text-[#f8fafc]">{selected.name}</div>
                  <div className="text-xs text-[#94a3b8] mt-0.5">{selected.role}</div>
                  <button
                    type="button"
                    onClick={() => setTab('heroes')}
                    className="mt-1 text-[11px] text-[#fbbf24] hover:underline cursor-pointer"
                  >
                    Change Hero
                  </button>
                </div>
              </div>

              {/* Mode Selection & Play Button */}
              <div className="flex-1 w-full text-left flex flex-col gap-3.5">
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {(
                    [
                      { id: 'campaign', label: 'Campaign', accent: '#fbbf24', bg: '#22293d', onPick: () => onSelectMode('campaign') },
                      { id: 'endless', label: 'Endless', accent: '#38bdf8', bg: '#142538', onPick: () => onSelectMode('endless') },
                      { id: 'daily', label: 'Daily', accent: '#c084fc', bg: '#241638', onPick: () => onSelectMode('daily') },
                      { id: 'duel_1v1', label: '1v1', accent: '#f43f5e', bg: '#2b1521', onPick: () => setMpCreateMode('duel_1v1') },
                      { id: 'team_2v2', label: '2v2', accent: '#38bdf8', bg: '#172540', onPick: () => setMpCreateMode('team_2v2') },
                      { id: 'coop', label: 'Co-op', accent: '#10b981', bg: '#122926', onPick: () => setMpCreateMode('coop') },
                    ] as const
                  ).map((m) => {
                    const active = playType === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPlayType(m.id);
                          m.onPick();
                        }}
                        className={`min-h-[46px] px-2 py-2 border-2 font-pixel text-xs cursor-pointer transition-colors ${
                          active ? 'text-[#f8fafc]' : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#e2e8f0]'
                        }`}
                        style={active ? { backgroundColor: m.bg, borderColor: m.accent, color: m.accent } : undefined}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {/* Contextual compact controls — only show what matters for the selected mode */}
                {(playType === 'campaign' || playType === 'endless') && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#94a3b8]">
                      <span>
                        {playType === 'campaign'
                          ? `${selectedStage.realm === 3 ? `Orbital ${selectedStage.realmStageIndex}` : selectedStage.realm === 2 ? `Wilds ${selectedStage.realmStageIndex}` : `Stage ${selectedStage.id}`} · ${selectedStage.name}`
                          : meta.selectedMap > 0
                          ? FLOOR_THEMES[meta.selectedMap - 1]?.floorName
                          : 'Tower Climb'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowModifiers((v) => !v)}
                        className="text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer whitespace-nowrap"
                      >
                        {showModifiers ? 'Hide Extras' : `Extras${activeMutatorCount > 0 ? ` (${activeMutatorCount})` : ''}`}
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1 bg-[#0e131e] p-1 border border-[#2a3348]">
                      {diffIds.map((id) => {
                        const d = DIFFICULTIES[id];
                        const active = meta.difficulty === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onSelectDifficulty(id)}
                            className={`min-h-[34px] text-[10px] font-semibold cursor-pointer truncate px-0.5 ${
                              active ? 'bg-[#232c42]' : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                            }`}
                            style={active ? { color: d.accent } : undefined}
                          >
                            {d.name.slice(0, 4)}
                          </button>
                        );
                      })}
                    </div>
                    {showModifiers && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {mutatorList.map((m) => {
                          const on = meta.mutators[m.key];
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => onToggleMutator(m.key)}
                              className={`min-h-[34px] px-2 py-1 border text-left cursor-pointer ${
                                on
                                  ? 'bg-[#271b2e] border-[#c084fc] text-[#f3e8ff]'
                                  : 'bg-[#0e131e] border-[#2a3348] text-[#94a3b8] hover:text-[#e2e8f0]'
                              }`}
                            >
                              <div className="text-[10px] font-semibold truncate">{m.label}</div>
                              <div className="text-[9px] opacity-80 truncate">{m.hint}</div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {playType === 'daily' && (
                  <div className="flex items-center justify-between text-xs text-[#cbd5e1] bg-[#161228] border border-[#c084fc]/50 px-3 py-2">
                    <span className="truncate">{dailyDef.title} · {FLOOR_THEMES[dailyDef.mapTheme - 1]?.floorName}</span>
                    <span className="font-pixel text-[11px] text-[#fde047] tabular-nums shrink-0 ml-2">
                      Best {meta.dailyChallengeBestScore > 0 ? meta.dailyChallengeBestScore.toLocaleString() : '—'}
                    </span>
                  </div>
                )}

                {(playType === 'duel_1v1' || playType === 'team_2v2') && (
                  <div className="flex items-center justify-between gap-2 bg-[#0e131e] border border-[#2a3348] px-3 py-2">
                    <span className="text-xs text-[#cbd5e1]">Rounds to win</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 5].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setMpRoundsToWin(r)}
                          className={`min-h-[32px] min-w-[34px] px-2 font-pixel text-[11px] cursor-pointer ${
                            mpRoundsToWin === r
                              ? 'bg-[#fbbf24] text-[#11151f] font-bold'
                              : 'bg-[#1a2232] text-[#cbd5e1] hover:text-white'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Primary Launch Row */}
                <div className="flex items-center gap-2 pt-0.5">
                  {playType === 'campaign' || playType === 'endless' ? (
                    <>
                      <button
                        type="button"
                        onClick={onStart}
                        className="pixel-btn min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#11151f] font-pixel text-sm font-bold px-5 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Play
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('levels')}
                        className="pixel-btn min-h-[48px] bg-[#1e2638] text-[#e2e8f0] text-xs font-semibold px-4 cursor-pointer whitespace-nowrap"
                      >
                        Stages
                      </button>
                    </>
                  ) : playType === 'daily' ? (
                    <button
                      type="button"
                      onClick={onPlayDailyChallenge}
                      className="pixel-btn min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 bg-[#c084fc] hover:bg-[#d8b4fe] text-[#1a0b2e] font-pixel text-sm font-bold px-5 cursor-pointer whitespace-nowrap"
                    >
                      <Calendar className="h-4 w-4" />
                      Play Daily
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (!mpRoom) {
                            onCreateRoom(playType, mpMapTheme, true, mpRoundsToWin);
                          }
                          setTab('multi');
                          onRefreshRooms();
                        }}
                        className={`pixel-btn min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 font-pixel text-xs sm:text-sm font-bold px-5 cursor-pointer whitespace-nowrap ${
                          playType === 'duel_1v1'
                            ? 'bg-[#f43f5e] text-[#fff1f2]'
                            : playType === 'team_2v2'
                            ? 'bg-[#38bdf8] text-[#082f49]'
                            : 'bg-[#10b981] text-[#052e16]'
                        }`}
                      >
                        <Swords className="h-4 w-4" />
                        {mpRoom ? `Room ${mpRoom.code}` : `Create ${playType === 'duel_1v1' ? '1v1' : playType === 'team_2v2' ? '2v2' : 'Co-op'}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('multi');
                          onRefreshRooms();
                        }}
                        className="pixel-btn min-h-[48px] bg-[#1e2638] text-[#e2e8f0] text-xs font-semibold px-4 cursor-pointer whitespace-nowrap"
                      >
                        Join
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onRequestLandscapeFullscreen}
                    aria-label="Fullscreen"
                    className="pixel-btn min-h-[48px] min-w-[48px] inline-flex items-center justify-center bg-[#1e2638] text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Quiet inline shortcut when daily reward is ready */}
                {streakClaimable && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#253046]">
                    <span className="text-[#fde047] inline-flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5" />
                      Day {nextStreakDay} Reward: {nextStreakReward.label}
                    </span>
                    <button
                      type="button"
                      onClick={onClaimDailyStreak}
                      className="text-[#fbbf24] font-semibold hover:underline cursor-pointer"
                    >
                      Claim
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'levels' && (() => {
          const realmStages = CAMPAIGN_STAGES.filter((s) => s.realm === levelRealm);
          const realmInfo = REALM_META[levelRealm];
          const realmStars = realmStages.reduce((sum, s) => sum + (meta.stageStars[s.id] ?? 0), 0);
          return (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl" style={{ color: realmInfo.accent }}>
                  Realm {levelRealm === 3 ? 'III' : levelRealm === 2 ? 'II' : 'I'}: {realmInfo.name}
                </h2>
                <p className="text-xs text-[#cbd5e1] mt-0.5">
                  {realmInfo.subtitle} · Boss: {realmInfo.bossName}
                </p>
                <p className="text-[11px] mt-1 font-medium" style={{ color: realmInfo.accent }}>
                  Physics &amp; AI: {realmInfo.physicsNote}
                </p>
              </div>
              <div className="flex items-center gap-2 font-pixel text-xs text-[#fde047] tabular-nums">
                <PixelStar size={16} filled />
                {realmStars} / {realmStages.length * 3} Stars
                <span className="text-[#64748b] hidden sm:inline">({totalStars}/{CAMPAIGN_STAGES.length * 3} Total)</span>
              </div>
            </div>

            {/* Realm Switcher: Ember Citadel (1-18), Shattered Wilds (19-36), Orbital Rift (37-54) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([1, 2, 3] as const).map((rId) => {
                const info = REALM_META[rId];
                const rStars = CAMPAIGN_STAGES.filter((s) => s.realm === rId).reduce(
                  (sum, s) => sum + (meta.stageStars[s.id] ?? 0),
                  0
                );
                const active = levelRealm === rId;
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => setLevelRealm(rId)}
                    className={`min-h-[56px] p-3 border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#1a2234]'
                        : 'bg-[#111622] border-[#273147] opacity-80 hover:opacity-100'
                    }`}
                    style={active ? { borderColor: info.accent } : undefined}
                  >
                    <div className="min-w-0">
                      <div className="font-pixel text-xs sm:text-sm truncate" style={{ color: active ? info.accent : '#e2e8f0' }}>
                        {rId === 1 ? 'Realm I · Ember Citadel' : rId === 2 ? 'Realm II · Shattered Wilds' : 'Realm III · Orbital Rift'}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] mt-0.5 truncate">
                        {rId === 1 ? 'Wall-Slam & Shields · Warden' : rId === 2 ? 'Terrain & Packs · Leviathan' : 'Zero-G Bowling · Sovereign'}
                      </div>
                    </div>
                    <div className="text-[10px] font-pixel text-[#fde047] shrink-0 tabular-nums">
                      {rStars}/54 ★
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {realmStages.map((stage) => {
                const unlocked = isStageUnlocked(meta, stage.id);
                const stars = meta.stageStars[stage.id] ?? 0;
                const active = meta.selectedMode === 'campaign' && meta.selectedStage === stage.id;
                const theme = FLOOR_THEMES[(stage.themeFloor - 1) % FLOOR_THEMES.length];
                return (
                  <button
                    key={stage.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectStage(stage.id)}
                    className={`min-h-[104px] p-2.5 text-left flex flex-col justify-between border-2 transition-all ${
                      !unlocked
                        ? 'bg-[#121622]/75 border-[#222a3c] text-[#64748b] cursor-not-allowed opacity-75'
                        : active
                        ? 'bg-[#1d2538] shadow-[0_0_14px_rgba(45,212,191,0.2)] cursor-pointer'
                        : 'bg-[#151b29] border-[#2e3850] hover:border-[#4d5e82] cursor-pointer'
                    }`}
                    style={active ? { borderColor: realmInfo.accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="font-pixel text-xs"
                        style={{ color: active ? realmInfo.accent : '#f8fafc' }}
                      >
                        {stage.realm === 3 ? `O${stage.realmStageIndex}` : stage.realm === 2 ? `W${stage.realmStageIndex}` : stage.id}
                      </span>
                      {unlocked ? <StarRow earned={stars} size={11} /> : <Lock className="h-3 w-3" />}
                    </div>
                    <div className="my-1">
                      <div className="text-[11px] font-semibold leading-tight text-[#e2e8f0] line-clamp-2">
                        {stage.name}
                      </div>
                      <div className="text-[9px] mt-0.5 truncate" style={{ color: unlocked ? theme.accent : '#64748b' }}>
                        {theme.floorName}
                      </div>
                    </div>
                    <div className="text-[9px] font-mono text-[#fbbf24] tabular-nums">
                      +{stage.bonusGold}g · {stage.killGoal} foes
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Endless Tower Map Selection */}
            <div className="pixel-panel p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="text-xs font-pixel text-[#38bdf8]">Endless Tower Arena Map</div>
                <span className="text-[11px] text-[#94a3b8]">Pick a starting map or cycle all {FLOOR_THEMES.length} arenas</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMap(0);
                    onSelectMode('endless');
                  }}
                  className={`min-h-[38px] px-2 py-1 text-[10px] font-semibold border cursor-pointer truncate ${
                    meta.selectedMap === 0
                      ? 'bg-[#1d2b44] border-[#38bdf8] text-[#e0f2fe]'
                      : 'bg-[#121723] border-[#273147] text-[#94a3b8] hover:text-[#e2e8f0]'
                  }`}
                >
                  Auto Cycle
                </button>
                {FLOOR_THEMES.map((theme, idx) => {
                  const mapId = idx + 1;
                  const active = meta.selectedMap === mapId;
                  return (
                    <button
                      key={theme.floorName}
                      type="button"
                      onClick={() => {
                        onSelectMap(mapId);
                        onSelectMode('endless');
                      }}
                      className={`min-h-[38px] px-2 py-1 text-[10px] font-semibold border cursor-pointer truncate ${
                        active
                          ? 'bg-[#1d2538] text-[#f8fafc]'
                          : 'bg-[#121723] border-[#273147] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                      style={active ? { borderColor: theme.accent, color: theme.accent } : undefined}
                      title={`${theme.floorName} (Realm ${theme.realm})`}
                    >
                      {theme.floorName.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  onSelectMode('endless');
                  onStart();
                }}
                className="pixel-btn min-h-[44px] inline-flex items-center gap-2 bg-[#1c283d] border-[#38bdf8] text-[#7dd3fc] font-pixel text-xs px-4 py-2.5 cursor-pointer whitespace-nowrap"
              >
                Play Endless Tower
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectMode('campaign');
                  onStart();
                }}
                className="pixel-btn min-h-[44px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                Play {selectedStage.realm === 3 ? `Orbital ${selectedStage.realmStageIndex}` : selectedStage.realm === 2 ? `Wilds ${selectedStage.realmStageIndex}` : `Stage ${selectedStage.id}`}
              </button>
            </div>
          </div>
          );
        })()}

        {tab === 'heroes' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Heroes</h2>
              <div className="flex items-center gap-1.5 font-pixel text-sm text-[#fbbf24] tabular-nums">
                <PixelCoin size={18} />
                {meta.gold.toLocaleString()}
              </div>
            </div>

            {/* Hero Skin Armory Selector */}
            <div className="pixel-panel p-3 sm:p-4">
              <div className="text-xs font-pixel text-[#e2e8f0] mb-2">Hero Skins &amp; Milestones</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {skinIds.map((skinId) => {
                  const skin = HERO_SKINS[skinId];
                  const unlocked = meta.unlockedSkins.includes(skinId);
                  const equipped = meta.selectedSkin === skinId;
                  const canAfford = skin.cost > 0 && meta.gold >= skin.cost;

                  return (
                    <div
                      key={skinId}
                      className={`p-2.5 border-2 flex flex-col justify-between gap-2 ${
                        equipped ? 'bg-[#1c2438] border-[#fbbf24]' : 'bg-[#131824] border-[#283247]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="bg-[#0e121c] border border-[#2b354b] p-0.5 shrink-0">
                          <SpritePreview hero={meta.selectedClass} skin={skinId} active={true} size={38} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: skin.accent }}>
                            {skin.name}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] line-clamp-1">{skin.tagline}</div>
                        </div>
                      </div>
                      {skin.unlockNote && !unlocked && (
                        <div className="text-[9px] text-[#cbd5e1] leading-tight">{skin.unlockNote}</div>
                      )}
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectSkin(skinId)}
                          className={`pixel-btn min-h-[34px] text-[11px] font-pixel cursor-pointer ${
                            equipped ? 'bg-[#f59e0b] text-[#11151f] font-bold' : 'bg-[#1f283c] text-[#f8fafc]'
                          }`}
                        >
                          {equipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : skin.cost === 0 ? (
                        <div className="min-h-[34px] bg-[#181e2c] border border-[#2b354b] text-[#64748b] flex items-center justify-center gap-1 text-[10px] font-pixel">
                          <Lock className="h-3 w-3" />
                          Milestone
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuySkin(skinId)}
                          className={`pixel-btn min-h-[34px] text-[11px] font-pixel tabular-nums ${
                            canAfford
                              ? 'bg-[#10b981] text-[#052e16] font-bold cursor-pointer'
                              : 'bg-[#1b2230] text-[#64748b] cursor-not-allowed opacity-75'
                          }`}
                        >
                          Unlock {skin.cost}g
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {classIds.map((id) => {
                const cls = HERO_CLASSES[id];
                const unlocked = isHeroUnlocked(meta, id);
                const isSelected = meta.selectedClass === id;
                const mastery = getMasteryInfo(meta.classMasteryXp[id] ?? 0);
                const masteryPct =
                  mastery.level >= 20 ? 100 : Math.min(100, Math.round((mastery.intoLevel / Math.max(1, mastery.neededForNext)) * 100));
                const dmgBonus = (mastery.level - 1) * 2;
                const hpBonus = ((mastery.level - 1) * 1.5).toFixed(1);
                const canAffordUnlock = Boolean(cls.unlockCost && meta.gold >= cls.unlockCost);

                return (
                  <div
                    key={id}
                    className={`pixel-panel p-4 flex flex-col gap-3 border-2 ${
                      !unlocked ? 'border-[#3b4764] opacity-90' : isSelected ? 'border-[#fbbf24]' : 'border-[#2c364d]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`bg-[#0e121c] border border-[#2b354b] p-1 relative ${!unlocked ? 'grayscale' : ''}`}>
                        <SpritePreview hero={id} skin={meta.selectedSkin} active={unlocked} size={62} />
                        {!unlocked && (
                          <div className="absolute inset-0 bg-[#070a10]/55 flex items-center justify-center">
                            <Lock className="h-5 w-5 text-[#67e8f9]" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="font-pixel text-sm sm:text-base text-[#f8fafc] truncate">{cls.name}</div>
                          <span className="px-1.5 py-0.5 bg-[#142236] border border-[#38bdf8]/60 font-pixel text-[9px] text-[#7dd3fc] shrink-0">
                            {unlocked ? `M${mastery.level}` : 'LOCKED'}
                          </span>
                        </div>
                        <div className="text-xs font-medium" style={{ color: cls.accent }}>
                          {cls.role}
                        </div>
                        <div className="text-[11px] text-[#94a3b8] tabular-nums">
                          {unlocked ? `Best Stage ${meta.classBestFloor[id] ?? 1}` : cls.unlockNote ?? 'Locked Hero'}
                        </div>
                      </div>
                    </div>

                    {/* Hero Mastery XP Bar */}
                    <div className="bg-[#111623] border border-[#263147] px-2.5 py-1.5">
                      <div className="flex items-center justify-between text-[10px] tabular-nums">
                        <span className="text-[#7dd3fc] font-semibold">Mastery Lv {mastery.level}/20</span>
                        <span className="text-[#cbd5e1]">
                          +{dmgBonus}% DMG · +{hpBonus}% HP
                        </span>
                      </div>
                      <div className="h-1.5 bg-[#0a0e17] mt-1">
                        <div className="h-full bg-[#38bdf8]" style={{ width: `${masteryPct}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <StatBar label="HP" value={cls.maxHp} max={160} color="#10b981" />
                      <StatBar label="Damage" value={cls.damage} max={30} color="#f87171" />
                      <StatBar label="Speed" value={cls.moveSpeed} max={200} color="#38bdf8" />
                      <StatBar label="Crit %" value={Math.round(cls.critChance * 100)} max={35} color="#fbbf24" />
                      <StatBar label="Armor" value={cls.armor} max={5} color="#94a3b8" />
                    </div>

                    <div className="pt-2 border-t border-[#263044] text-[10px] text-[#cbd5e1] space-y-1">
                      <div><span className="text-[#94a3b8]">Weapon:</span> {cls.weaponName}</div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px]">
                        <div className="col-span-2 truncate" title={cls.dashSkillDesc}><span className="text-[#fb923c] font-mono">SPACE:</span> {cls.dashSkillName}</div>
                        <div className="truncate" title={cls.skillDesc}><span className="text-[#fbbf24] font-mono">E:</span> {cls.skillName}</div>
                        <div className="truncate" title={cls.skill2Desc}><span className="text-[#38bdf8] font-mono">Q:</span> {cls.skill2Name}</div>
                        <div className="truncate" title={cls.skill3Desc}><span className="text-[#34d399] font-mono">F:</span> {cls.skill3Name}</div>
                        <div className="truncate" title={cls.skill4Desc}><span className="text-[#c084fc] font-mono">C:</span> {cls.skill4Name}</div>
                      </div>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectClass(id)}
                        className={`pixel-btn min-h-[42px] mt-auto py-2 text-xs font-pixel cursor-pointer ${
                          isSelected
                            ? 'bg-[#f59e0b] text-[#11151f] font-bold'
                            : 'bg-[#1e2638] text-[#f8fafc]'
                        }`}
                      >
                        {isSelected ? 'Selected' : `Choose ${cls.name}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAffordUnlock}
                        onClick={() => onUnlockHero(id)}
                        className={`pixel-btn min-h-[42px] mt-auto py-2 text-xs font-pixel inline-flex items-center justify-center gap-1.5 ${
                          canAffordUnlock
                            ? 'bg-[#0891b2] text-[#ecfeff] cursor-pointer hover:bg-[#06b6d4]'
                            : 'bg-[#181f2e] text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {cls.unlockCost ? `Unlock · ${cls.unlockCost}g` : 'Locked'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'ranks' && (
          <div className="pixel-panel p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">
                  {rankSubTab === 'endless'
                    ? 'Endless Tower Leaderboard'
                    : rankSubTab === 'daily'
                    ? `Daily Challenge · ${dailyDef.title}`
                    : '1v1 Ranked Ladder'}
                </h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  {rankSubTab === 'endless'
                    ? 'Top personal-best Endless Tower climbs synced with Google Accounts'
                    : rankSubTab === 'daily'
                    ? `24h seeded leaderboard for ${dailyDef.dateKey} (${DIFFICULTIES[dailyDef.difficulty].name})`
                    : 'Competitive 1v1 ELO ratings, win streaks & division standings'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshLeaderboard}
                disabled={leaderboardLoading}
                className="pixel-btn min-h-[40px] inline-flex items-center gap-1.5 bg-[#1e2638] text-[#e2e8f0] text-xs font-semibold px-3 py-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {/* 3 Leaderboard Mode Sub-Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#0e131e] p-1 border border-[#2a344b]">
              {[
                { id: 'endless' as const, label: 'Endless Tower' },
                { id: 'daily' as const, label: 'Daily Trial' },
                { id: 'duel' as const, label: '1v1 Ranked' },
              ].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setRankSubTab(sub.id)}
                  className={`min-h-[38px] text-xs font-pixel cursor-pointer transition-colors ${
                    rankSubTab === sub.id
                      ? 'bg-[#222a3e] text-[#fbbf24] border border-[#fbbf24]/60'
                      : 'text-[#94a3b8] hover:text-[#f8fafc]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {rankSubTab === 'duel' && (
              <div className="bg-[#121826] border border-[#2e3a54] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4" style={{ color: duelRank.color }} />
                  <span className="font-pixel text-xs" style={{ color: duelRank.color }}>
                    {duelRank.tier} Division
                  </span>
                  <span className="text-[#f8fafc] font-semibold tabular-nums">{meta.duelElo} ELO</span>
                </div>
                <div className="flex items-center gap-3 text-[#cbd5e1] tabular-nums">
                  <span>{meta.duelWins}W - {meta.duelLosses}L</span>
                  <span>Streak {meta.duelStreak} (Best {meta.bestDuelStreak})</span>
                </div>
              </div>
            )}

            {!authUser && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141b2b] border border-[#38bdf8]/40 px-3.5 py-2.5 text-xs">
                <span className="text-[#cbd5e1]">
                  Playing as Guest ({guestName || 'Wanderer'}). Sign in with Google to post scores &amp; ELO globally.
                </span>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="pixel-btn min-h-[36px] inline-flex items-center gap-1.5 bg-[#38bdf8] text-[#082f49] font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              </div>
            )}

            {leaderboardError && (
              <div className="bg-[#2a131a] border border-[#f43f5e]/60 px-3.5 py-2.5 text-xs text-[#fecdd3]">
                {leaderboardError}
              </div>
            )}

            {rankSubTab === 'endless' && (
              leaderboardLoading && leaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">Loading Endless rankings...</div>
              ) : leaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">
                  No Endless Tower scores recorded yet. Play Endless mode while signed in to claim Rank #1!
                </div>
              ) : (
                <div className="overflow-x-auto custom-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#29344b] text-[#94a3b8] text-[11px]">
                        <th className="py-2 pr-3 font-semibold">Rank</th>
                        <th className="py-2 pr-3 font-semibold">Hero</th>
                        <th className="py-2 pr-3 font-semibold">Class</th>
                        <th className="py-2 pr-3 font-semibold">Floor</th>
                        <th className="py-2 pr-3 font-semibold hidden sm:table-cell">Kills</th>
                        <th className="py-2 pr-3 font-semibold hidden sm:table-cell">Time</th>
                        <th className="py-2 text-right font-semibold">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((row, i) => {
                        const isMe = authUser?.uid === row.userId;
                        const cls = HERO_CLASSES[row.heroClass] ?? HERO_CLASSES.vanguard;
                        const diff = DIFFICULTIES[row.difficulty] ?? DIFFICULTIES.normal;
                        return (
                          <tr
                            key={row.userId}
                            className={`border-b border-[#1d2536] tabular-nums ${
                              isMe ? 'bg-[#1d283f]/80' : 'hover:bg-[#151c2b]/60'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-pixel text-[11px]">
                              <span
                                className={
                                  i === 0
                                    ? 'text-[#fde047]'
                                    : i === 1
                                    ? 'text-[#e2e8f0]'
                                    : i === 2
                                    ? 'text-[#fdba74]'
                                    : 'text-[#94a3b8]'
                                }
                              >
                                #{i + 1}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-semibold text-[#f8fafc] max-w-[140px] truncate">
                              {row.displayName} {isMe && <span className="text-[#38bdf8] text-[10px]">(You)</span>}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="font-medium" style={{ color: cls.accent }}>
                                {cls.name}
                              </span>
                              <span className="ml-1.5 text-[10px]" style={{ color: diff.accent }}>
                                {diff.name.slice(0, 4)}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-pixel text-[#38bdf8]">F{row.floor}</td>
                            <td className="py-2.5 pr-3 text-[#cbd5e1] hidden sm:table-cell">{row.kills}</td>
                            <td className="py-2.5 pr-3 font-mono text-[#94a3b8] hidden sm:table-cell">
                              {formatTime(row.timeSeconds)}
                            </td>
                            <td className="py-2.5 text-right font-pixel text-[#fbbf24]">
                              {row.score.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {rankSubTab === 'daily' && (
              leaderboardLoading && dailyLeaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">Loading Daily Challenge rankings...</div>
              ) : dailyLeaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">
                  No Daily Trial scores posted today yet. Be the first to set today&apos;s benchmark!
                </div>
              ) : (
                <div className="overflow-x-auto custom-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#29344b] text-[#94a3b8] text-[11px]">
                        <th className="py-2 pr-3 font-semibold">Rank</th>
                        <th className="py-2 pr-3 font-semibold">Hero</th>
                        <th className="py-2 pr-3 font-semibold">Class</th>
                        <th className="py-2 pr-3 font-semibold">Floor</th>
                        <th className="py-2 pr-3 font-semibold hidden sm:table-cell">Kills</th>
                        <th className="py-2 pr-3 font-semibold hidden sm:table-cell">Time</th>
                        <th className="py-2 text-right font-semibold">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailyLeaderboard.map((row, i) => {
                        const isMe = authUser?.uid === row.userId;
                        const cls = HERO_CLASSES[row.heroClass] ?? HERO_CLASSES.vanguard;
                        return (
                          <tr
                            key={row.entryId}
                            className={`border-b border-[#1d2536] tabular-nums ${
                              isMe ? 'bg-[#261a3d]/70' : 'hover:bg-[#151c2b]/60'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-pixel text-[11px] text-[#e879f9]">#{i + 1}</td>
                            <td className="py-2.5 pr-3 font-semibold text-[#f8fafc] max-w-[140px] truncate">
                              {row.displayName} {isMe && <span className="text-[#c084fc] text-[10px]">(You)</span>}
                            </td>
                            <td className="py-2.5 pr-3 font-medium" style={{ color: cls.accent }}>
                              {cls.name}
                            </td>
                            <td className="py-2.5 pr-3 font-pixel text-[#38bdf8]">F{row.floor}</td>
                            <td className="py-2.5 pr-3 text-[#cbd5e1] hidden sm:table-cell">{row.kills}</td>
                            <td className="py-2.5 pr-3 font-mono text-[#94a3b8] hidden sm:table-cell">
                              {formatTime(row.timeSeconds)}
                            </td>
                            <td className="py-2.5 text-right font-pixel text-[#fde047]">
                              {row.score.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {rankSubTab === 'duel' && (
              leaderboardLoading && duelLeaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">Loading 1v1 Ranked Ladder...</div>
              ) : duelLeaderboard.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#94a3b8]">
                  No ranked 1v1 duels recorded yet. Challenge a player in 1v1 Arena!
                </div>
              ) : (
                <div className="overflow-x-auto custom-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#29344b] text-[#94a3b8] text-[11px]">
                        <th className="py-2 pr-3 font-semibold">Rank</th>
                        <th className="py-2 pr-3 font-semibold">Duelist</th>
                        <th className="py-2 pr-3 font-semibold">Tier</th>
                        <th className="py-2 pr-3 font-semibold">Hero</th>
                        <th className="py-2 pr-3 font-semibold">W - L</th>
                        <th className="py-2 pr-3 font-semibold hidden sm:table-cell">Best Streak</th>
                        <th className="py-2 text-right font-semibold">ELO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {duelLeaderboard.map((row, i) => {
                        const isMe = authUser?.uid === row.userId;
                        const cls = HERO_CLASSES[row.heroClass] ?? HERO_CLASSES.vanguard;
                        const rInfo = getDuelRankInfo(row.elo);
                        return (
                          <tr
                            key={row.userId}
                            className={`border-b border-[#1d2536] tabular-nums ${
                              isMe ? 'bg-[#2a1723]/75' : 'hover:bg-[#151c2b]/60'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-pixel text-[11px] text-[#fbbf24]">#{i + 1}</td>
                            <td className="py-2.5 pr-3 font-semibold text-[#f8fafc] max-w-[140px] truncate">
                              {row.displayName} {isMe && <span className="text-[#38bdf8] text-[10px]">(You)</span>}
                            </td>
                            <td className="py-2.5 pr-3 font-pixel text-[10px]" style={{ color: rInfo.color }}>
                              {rInfo.tier}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span style={{ color: cls.accent }}>{cls.name}</span>
                              <span className="ml-1 text-[10px] text-[#94a3b8]">M{row.masteryLevel}</span>
                            </td>
                            <td className="py-2.5 pr-3 text-[#cbd5e1]">{row.wins}W - {row.losses}L</td>
                            <td className="py-2.5 pr-3 text-[#fde047] hidden sm:table-cell">{row.bestStreak}</td>
                            <td className="py-2.5 text-right font-pixel text-[#fbbf24]">{row.elo}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        )}

        {tab === 'multi' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTab('play')}
                  className="text-xs text-[#94a3b8] hover:text-[#fbbf24] cursor-pointer"
                >
                  ← Back
                </button>
                <h2 className="font-pixel text-lg sm:text-2xl text-[#fbbf24]">Online Match</h2>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                {mpConnected ? (
                  <>
                    <Wifi className="h-4 w-4 text-[#4ade80]" />
                    <span className="text-[#4ade80]">
                      {mpBackend === 'cloud_p2p' ? 'Cloud P2P Online' : 'Arena Online'}
                    </span>
                  </>
                ) : mpBackend === 'cloud_p2p' && !authUser ? (
                  <>
                    <WifiOff className="h-4 w-4 text-[#fbbf24]" />
                    <span className="text-[#fbbf24]">Google Sign-In Needed</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-[#fbbf24]" />
                    <span className="text-[#94a3b8]">Connecting to Arena...</span>
                  </>
                )}
              </div>
            </div>

            {/* Ranked 1v1 Standing Banner */}
            <div className="bg-[#121826] border border-[#2d3852] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4" style={{ color: duelRank.color }} />
                <span className="font-pixel text-[11px]" style={{ color: duelRank.color }}>
                  {duelRank.tier}
                </span>
                <span className="text-[#f8fafc] font-semibold tabular-nums">{meta.duelElo} ELO</span>
              </div>
              <div className="flex items-center gap-3 text-[#cbd5e1] tabular-nums">
                <span>Record: {meta.duelWins}W - {meta.duelLosses}L</span>
                <span>Win Streak: {meta.duelStreak}</span>
              </div>
            </div>

            {mpBackend === 'cloud_p2p' && !authUser && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141b2b] border border-[#38bdf8]/40 px-3.5 py-2.5 text-xs">
                <span className="text-[#cbd5e1]">
                  Sign in with Google to create or join live 1v1 &amp; Co-op rooms on this domain.
                </span>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={authLoading}
                  className="pixel-btn min-h-[36px] inline-flex items-center gap-1.5 bg-[#38bdf8] text-[#082f49] font-semibold px-3 py-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {authLoading ? 'Signing in...' : 'Google Sign-In'}
                </button>
              </div>
            )}

            {mpError && (
              <div className="bg-[#2a131a] border border-[#f43f5e]/60 px-3.5 py-2 text-xs text-[#fecdd3]">
                {mpError}
              </div>
            )}

            {!mpRoom ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Create Room Card */}
                <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-3.5">
                  <div className="flex items-center gap-2 text-[#fbbf24]">
                    <Swords className="h-5 w-5" />
                    <h3 className="font-pixel text-base">Create Match Room</h3>
                  </div>

                  <div>
                    <div className="text-xs text-[#94a3b8] mb-1.5">Battle Mode</div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setMpCreateMode('duel_1v1')}
                        className={`min-h-[48px] p-2 border-2 text-left cursor-pointer ${
                          mpCreateMode === 'duel_1v1'
                            ? 'bg-[#2a1822] border-[#f43f5e] text-[#ffe4e6]'
                            : 'bg-[#121723] border-[#29344b] text-[#94a3b8]'
                        }`}
                      >
                        <div className="font-pixel text-[11px]">1v1 Duel</div>
                        <div className="text-[10px] opacity-85 mt-0.5">Solo PvP Arena</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMpCreateMode('team_2v2')}
                        className={`min-h-[48px] p-2 border-2 text-left cursor-pointer ${
                          mpCreateMode === 'team_2v2'
                            ? 'bg-[#172540] border-[#38bdf8] text-[#e0f2fe]'
                            : 'bg-[#121723] border-[#29344b] text-[#94a3b8]'
                        }`}
                      >
                        <div className="font-pixel text-[11px]">2v2 Team</div>
                        <div className="text-[10px] opacity-85 mt-0.5">2v2 + 3s Revive</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMpCreateMode('coop')}
                        className={`min-h-[48px] p-2 border-2 text-left cursor-pointer ${
                          mpCreateMode === 'coop'
                            ? 'bg-[#132922] border-[#10b981] text-[#d1fae5]'
                            : 'bg-[#121723] border-[#29344b] text-[#94a3b8]'
                        }`}
                      >
                        <div className="font-pixel text-[11px]">2P Co-op</div>
                        <div className="text-[10px] opacity-85 mt-0.5">Shared Survival</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#94a3b8] mb-1.5">Arena Map</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {FLOOR_THEMES.slice(0, 8).map((theme, idx) => {
                        const mapId = idx + 1;
                        const active = mpMapTheme === mapId;
                        return (
                          <button
                            key={theme.floorName}
                            type="button"
                            onClick={() => setMpMapTheme(mapId)}
                            className={`min-h-[36px] px-1.5 py-1 text-[10px] font-semibold border truncate cursor-pointer ${
                              active
                                ? 'bg-[#1e2638] text-[#f8fafc]'
                                : 'bg-[#121723] border-[#273147] text-[#94a3b8] hover:text-[#e2e8f0]'
                            }`}
                            style={active ? { borderColor: theme.accent, color: theme.accent } : undefined}
                            title={theme.floorName}
                          >
                            {theme.floorName.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(mpCreateMode === 'duel_1v1' || mpCreateMode === 'team_2v2') && (
                    <div className="flex items-center justify-between bg-[#121723] border border-[#273147] px-3 py-2 text-xs">
                      <span className="text-[#cbd5e1]">Rounds to win</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setMpRoundsToWin(r)}
                            className={`min-h-[30px] min-w-[32px] px-2 font-pixel text-[11px] cursor-pointer ${
                              mpRoundsToWin === r
                                ? 'bg-[#fbbf24] text-[#11151f] font-bold'
                                : 'bg-[#1e2638] text-[#cbd5e1] hover:text-white'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between bg-[#121723] border border-[#273147] px-3 py-2 text-xs">
                    <span className="text-[#cbd5e1] inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#38bdf8]" />
                      Visibility
                    </span>
                    <button
                      type="button"
                      onClick={() => setMpPublic((v) => !v)}
                      className="min-h-[32px] px-2.5 bg-[#1e2638] border border-[#34415e] text-[#f8fafc] font-semibold cursor-pointer"
                    >
                      {mpPublic ? 'Public' : 'Private'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onCreateRoom(mpCreateMode, mpMapTheme, mpPublic, mpRoundsToWin)}
                    className="pixel-btn min-h-[46px] mt-auto bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold cursor-pointer"
                  >
                    Create Room
                  </button>
                </div>

                {/* Join by Code & Open Rooms List */}
                <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#38bdf8]">
                      <Users className="h-5 w-5" />
                      <h3 className="font-pixel text-base">Join Room</h3>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 bg-[#1b2335] border border-[#2e3a54] text-[11px] text-[#cbd5e1] cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Refresh
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      maxLength={6}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      placeholder="ENTER CODE (E.G. A7K2M)"
                      className="flex-1 min-h-[44px] bg-[#0b0f18] border-2 border-[#2b364f] focus:border-[#38bdf8] outline-none px-3 font-pixel text-xs text-[#f8fafc] uppercase"
                    />
                    <button
                      type="button"
                      disabled={joinCodeInput.trim().length < 4}
                      onClick={() => onJoinRoom(joinCodeInput.trim())}
                      className="pixel-btn min-h-[44px] px-4 bg-[#38bdf8] text-[#082f49] font-pixel text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Join
                    </button>
                  </div>

                  <div className="text-xs text-[#94a3b8]">Open Public Rooms</div>
                  <div className="flex-1 min-h-[150px] max-h-[220px] overflow-y-auto custom-scroll flex flex-col gap-2">
                    {openRooms.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-center text-xs text-[#64748b] border border-dashed border-[#273147] p-4">
                        No open public rooms right now. Create one or enter a friend&apos;s room code!
                      </div>
                    ) : (
                      openRooms.map((rm) => {
                        const theme = FLOOR_THEMES[(rm.mapTheme - 1) % FLOOR_THEMES.length];
                        return (
                          <div
                            key={rm.code}
                            className="flex items-center justify-between gap-2 bg-[#141a28] border border-[#2a354d] px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-pixel text-xs text-[#fbbf24]">{rm.code}</span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 ${
                                    rm.mode === 'duel_1v1'
                                      ? 'bg-[#3b1521] text-[#fda4af]'
                                      : rm.mode === 'team_2v2'
                                      ? 'bg-[#152840] text-[#7dd3fc]'
                                      : 'bg-[#122b26] text-[#6ee7b7]'
                                  }`}
                                >
                                  {rm.mode === 'duel_1v1' ? '1v1 Duel' : rm.mode === 'team_2v2' ? '2v2 Team' : 'Co-op'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#cbd5e1] truncate mt-0.5">
                                {rm.hostName} · {theme.floorName}
                                {rm.mode !== 'coop' ? ` · First to ${rm.roundsToWin ?? 3}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJoinRoom(rm.code)}
                              className="pixel-btn min-h-[38px] px-3 bg-[#10b981] text-[#052e16] font-pixel text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              Join ({rm.playerCount}/{rm.mode === 'team_2v2' ? 4 : 2})
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Active Room Lobby */
              <div className="pixel-panel p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#29344b]">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="bg-[#0e131e] border-2 border-[#fbbf24] px-3 py-1.5 flex items-center gap-2">
                      <span className="text-[11px] text-[#94a3b8]">ROOM CODE</span>
                      <span className="font-pixel text-base sm:text-lg text-[#fbbf24]">{mpRoom.code}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(mpRoom.code)}
                        aria-label="Copy room code"
                        className="text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
                      >
                        {copiedCode ? <Check className="h-4 w-4 text-[#4ade80]" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                    <div>
                      <div className="font-pixel text-xs sm:text-sm text-[#f8fafc]">
                        {mpRoom.mode === 'duel_1v1'
                          ? '1v1 Duel'
                          : mpRoom.mode === 'team_2v2'
                          ? '2v2 Team'
                          : 'Co-op'}
                        {mpRoom.mode !== 'coop' && (
                          <span className="ml-2 text-[#fbbf24]">First to {mpRoom.roundsToWin ?? 3}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#94a3b8]">
                        {FLOOR_THEMES[(mpRoom.mapTheme - 1) % FLOOR_THEMES.length].floorName}
                      </div>
                    </div>
                  </div>
                  {mpRoom.hostId === mpPlayerId && mpRoom.mode !== 'coop' && mpRoom.status === 'waiting' && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[#94a3b8]">Rounds:</span>
                      {[1, 2, 3, 5].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onSetRounds(r)}
                          className={`min-h-[32px] min-w-[32px] px-2 font-pixel text-[11px] cursor-pointer ${
                            (mpRoom.roundsToWin ?? 3) === r
                              ? 'bg-[#fbbf24] text-[#11151f] font-bold'
                              : 'bg-[#1a2232] text-[#cbd5e1] hover:text-white'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="pixel-btn min-h-[40px] bg-[#2a1620] border-[#be123c] text-[#fecdd3] text-xs font-semibold px-3.5 py-2 cursor-pointer"
                  >
                    Leave Room
                  </button>
                </div>

                {(mpRoom.status === 'countdown' || mpCountdown > 0) && (
                  <div className="bg-[#271f0e] border-2 border-[#fbbf24] px-4 py-2.5 text-center font-pixel text-sm sm:text-base text-[#fde047]">
                    Match Starting in {mpCountdown || mpRoom.countdown}...
                  </div>
                )}

                {mpRoom.mode === 'team_2v2' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(['blue', 'red'] as const).map((teamKey) => {
                      const teamSlots = teamKey === 'blue' ? [0, 1] : [2, 3];
                      const isBlue = teamKey === 'blue';
                      return (
                        <div
                          key={teamKey}
                          className={`p-3 border-2 flex flex-col gap-2.5 ${
                            isBlue ? 'bg-[#0d192b]/80 border-[#38bdf8]/60' : 'bg-[#26111c]/80 border-[#f43f5e]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`font-pixel text-xs ${isBlue ? 'text-[#38bdf8]' : 'text-[#fda4af]'}`}>
                              {isBlue ? 'BLUE SQUAD' : 'RED SQUAD'}
                            </span>
                            <span className="text-[10px] text-[#94a3b8]">
                              {mpRoom.players.filter((pl) => (pl.team ?? (pl.slot < 2 ? 'blue' : 'red')) === teamKey).length}/2 Players
                            </span>
                          </div>
                          {teamSlots.map((slotIdx) => {
                            const p = mpRoom.players.find((pl) => pl.slot === slotIdx);
                            const isMe = p?.id === mpPlayerId;
                            if (!p) {
                              return (
                                <div
                                  key={slotIdx}
                                  className="min-h-[78px] border border-dashed border-[#334155] bg-[#0b0f18]/65 px-3 py-2 flex items-center justify-center text-[11px] text-[#64748b]"
                                >
                                  Open {isBlue ? 'Blue' : 'Red'} Slot
                                </div>
                              );
                            }
                            const cls = HERO_CLASSES[p.heroClass];
                            const skin = HERO_SKINS[p.heroSkin];
                            return (
                              <div
                                key={p.id}
                                className={`p-2.5 border-2 flex items-center gap-3 ${
                                  p.ready ? 'bg-[#132620] border-[#10b981]' : 'bg-[#151c2b] border-[#2e3a54]'
                                }`}
                              >
                                <div className="bg-[#0b0f18] border border-[#2d3850] p-1 shrink-0">
                                  <SpritePreview hero={p.heroClass} skin={p.heroSkin} active={true} size={46} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    {mpRoom.hostId === p.id && <Crown className="h-3 w-3 text-[#fbbf24] shrink-0" />}
                                    <span className="font-pixel text-xs text-[#f8fafc] truncate">{p.name}</span>
                                    {isMe && <span className="text-[10px] text-[#38bdf8]">(You)</span>}
                                  </div>
                                  <div className="text-[11px] font-medium mt-0.5 truncate" style={{ color: cls.accent }}>
                                    {cls.name} · <span style={{ color: skin.accent }}>{skin.name}</span>
                                  </div>
                                  <div className={`mt-0.5 font-pixel text-[10px] ${p.ready ? 'text-[#4ade80]' : 'text-[#fbbf24]'}`}>
                                    {p.ready ? 'READY' : 'PREPARING'}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[0, 1].map((slotIdx) => {
                      const p = mpRoom.players.find((pl) => pl.slot === slotIdx);
                      const isMe = p?.id === mpPlayerId;
                      if (!p) {
                        return (
                          <div
                            key={slotIdx}
                            className="min-h-[120px] border-2 border-dashed border-[#2b364f] bg-[#0e131e]/70 p-4 flex flex-col items-center justify-center text-center gap-1"
                          >
                            <Users className="h-6 w-6 text-[#475569]" />
                            <div className="font-pixel text-xs text-[#94a3b8]">Waiting for Player 2...</div>
                            <div className="text-[11px] text-[#64748b]">Share room code {mpRoom.code}</div>
                          </div>
                        );
                      }
                      const cls = HERO_CLASSES[p.heroClass];
                      const skin = HERO_SKINS[p.heroSkin];
                      return (
                        <div
                          key={p.id}
                          className={`p-4 border-2 flex items-center gap-3.5 ${
                            p.ready ? 'bg-[#132620] border-[#10b981]' : 'bg-[#151c2b] border-[#2e3a54]'
                          }`}
                        >
                          <div className="bg-[#0b0f18] border border-[#2d3850] p-1 shrink-0">
                            <SpritePreview hero={p.heroClass} skin={p.heroSkin} active={true} size={64} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              {mpRoom.hostId === p.id && <Crown className="h-3.5 w-3.5 text-[#fbbf24] shrink-0" />}
                              <span className="font-pixel text-xs sm:text-sm text-[#f8fafc] truncate">{p.name}</span>
                              {isMe && <span className="text-[10px] text-[#38bdf8]">(You)</span>}
                            </div>
                            <div className="text-xs font-medium mt-0.5" style={{ color: cls.accent }}>
                              {cls.name} · <span style={{ color: skin.accent }}>{skin.name}</span>
                            </div>
                            <div className={`mt-1.5 font-pixel text-[11px] ${p.ready ? 'text-[#4ade80]' : 'text-[#fbbf24]'}`}>
                              {p.ready ? 'READY' : 'PREPARING'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick Hero Picker inside Lobby */}
                <div>
                  <div className="text-[11px] text-[#94a3b8] mb-1.5">Select Your Hero for This Match</div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {classIds.map((id) => {
                      const cls = HERO_CLASSES[id];
                      const unlocked = isHeroUnlocked(meta, id);
                      const active = meta.selectedClass === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => unlocked && onSelectClass(id)}
                          disabled={!unlocked}
                          className={`min-h-[38px] px-1.5 text-[10px] font-pixel border cursor-pointer truncate inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed ${
                            active
                              ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                              : 'bg-[#111623] border-[#273147] text-[#94a3b8] hover:text-[#f8fafc]'
                          }`}
                          style={active ? { color: cls.accent } : undefined}
                        >
                          {!unlocked && <Lock className="h-2.5 w-2.5 shrink-0" />}
                          {cls.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  {mpRoom.mode === 'team_2v2' && (
                    <button
                      type="button"
                      onClick={onSwapTeam}
                      className="pixel-btn min-h-[46px] px-4 bg-[#1a243b] border-[#38bdf8] text-[#7dd3fc] font-pixel text-xs cursor-pointer"
                    >
                      Swap Team
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onToggleReady}
                    className={`pixel-btn min-h-[46px] px-5 font-pixel text-xs sm:text-sm cursor-pointer ${
                      mpRoom.players.find((p) => p.id === mpPlayerId)?.ready
                        ? 'bg-[#1e2638] text-[#cbd5e1]'
                        : 'bg-[#10b981] text-[#052e16] font-bold'
                    }`}
                  >
                    {mpRoom.players.find((p) => p.id === mpPlayerId)?.ready ? 'Unready' : 'Ready Up'}
                  </button>

                  {mpRoom.hostId === mpPlayerId && (() => {
                    const canStart =
                      mpRoom.status !== 'countdown' &&
                      (mpRoom.mode === 'team_2v2'
                        ? mpRoom.players.some((pl) => (pl.team ?? (pl.slot < 2 ? 'blue' : 'red')) === 'blue') &&
                          mpRoom.players.some((pl) => (pl.team ?? (pl.slot < 2 ? 'blue' : 'red')) === 'red')
                        : mpRoom.players.length >= 2);
                    return (
                      <button
                        type="button"
                        disabled={!canStart}
                        onClick={onStartMpMatch}
                        className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-6 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Start Match
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'upgrades' && (() => {
          const campMaxed = isCampMaxed(meta.campRanks);
          const relicBonuses = computeEquippedRelicBonuses(meta);
          const equippedIdSet = new Set(Object.values(meta.equippedRelics).filter(Boolean) as string[]);
          const unequippedByRarity = (r: 'common' | 'rare' | 'epic') =>
            meta.relicInventory.filter((item) => item.rarity === r && !equippedIdSet.has(item.id)).length;
          const rarityOrder: Record<string, number> = { mythic: 4, epic: 3, rare: 2, common: 1 };
          const sortedBag = [...meta.relicInventory].sort((a, b) => {
            const ae = equippedIdSet.has(a.id) ? 1 : 0;
            const be = equippedIdSet.has(b.id) ? 1 : 0;
            if (ae !== be) return be - ae;
            if (rarityOrder[a.rarity] !== rarityOrder[b.rarity]) return rarityOrder[b.rarity] - rarityOrder[a.rarity];
            return b.level - a.level;
          });

          return (
            <div className="flex flex-col gap-4">
              {/* Shop sub-navigation so only 1 focused panel shows at a time */}
              <div className="flex items-center gap-1.5 border-b border-[#253046] pb-2">
                {(
                  [
                    { id: 'items', label: 'Items' },
                    { id: 'camp', label: 'Camp' },
                    { id: 'relics', label: 'Relics' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setShopSubTab(sub.id)}
                    className={`min-h-[36px] px-4 text-xs font-semibold cursor-pointer ${
                      shopSubTab === sub.id ? 'bg-[#222b40] text-[#fbbf24]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {/* Rotating Daily Supply Deals & Run Boosters Shop */}
              {shopSubTab === 'items' && <div className="pixel-panel p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-pixel text-xl sm:text-2xl text-[#67e8f9]">Items &amp; Deals</h2>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Stock up on single-run boosters, energy shields, and daily discounted crates
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 font-pixel text-sm sm:text-base text-[#fbbf24] tabular-nums">
                    <PixelCoin size={19} />
                    {meta.gold.toLocaleString()}
                  </div>
                </div>

                {/* Daily Deals Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {getDailyShopDeals(meta.dailyDealDate).map((deal) => {
                    const bought = (meta.boughtDailyDeals ?? []).includes(deal.id);
                    const canBuy = !bought && meta.gold >= deal.cost;
                    return (
                      <div
                        key={deal.id}
                        className="p-3 bg-[#121726] border-2 flex flex-col justify-between gap-2"
                        style={{ borderColor: bought ? '#263044' : deal.accent }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-pixel text-xs" style={{ color: bought ? '#64748b' : deal.accent }}>
                              {deal.title}
                            </span>
                            <span className="text-[10px] line-through text-[#64748b] tabular-nums">
                              {deal.originalCost}g
                            </span>
                          </div>
                          <p className="text-[11px] text-[#cbd5e1] mt-1">{deal.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => {
                            const r = onBuyDailyDeal(deal.id);
                            if (r) setForgeNotice(r);
                          }}
                          className={`pixel-btn min-h-[38px] w-full font-pixel text-xs tabular-nums ${
                            bought
                              ? 'bg-[#1a2232] text-[#4ade80] cursor-default'
                              : canBuy
                              ? 'bg-[#f59e0b] text-[#11151f] font-bold cursor-pointer'
                              : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-70'
                          }`}
                        >
                          {bought ? 'CLAIMED' : `BUY · ${deal.cost}g`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Consumable Run Boosters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {SHOP_BOOSTERS.map((b) => {
                    const count = meta.boosterCharges?.[b.id] ?? 0;
                    const equipped = (meta.activeBoosters ?? []).includes(b.id) && count > 0;
                    const canAfford = meta.gold >= b.cost && count < b.maxStack;
                    return (
                      <div
                        key={b.id}
                        className="p-3 bg-[#151b2b] border border-[#2d374e] flex flex-col justify-between gap-2"
                        style={equipped ? { borderColor: b.accent } : undefined}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel text-xs" style={{ color: b.accent }}>{b.name}</span>
                            <span className="text-[11px] font-mono text-[#e2e8f0] tabular-nums">
                              x{count}/{b.maxStack}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#cbd5e1] mt-0.5">{b.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyBooster(b.id)}
                            className={`pixel-btn flex-1 min-h-[36px] text-[11px] font-pixel tabular-nums ${
                              canAfford
                                ? 'bg-[#f59e0b] text-[#11151f] font-bold cursor-pointer'
                                : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-70'
                            }`}
                          >
                            Buy {b.cost}g
                          </button>
                          <button
                            type="button"
                            disabled={count <= 0}
                            onClick={() => onToggleBooster(b.id)}
                            className={`pixel-btn min-h-[36px] px-2.5 text-[10px] font-pixel ${
                              equipped
                                ? 'bg-[#0e3a46] border-[#67e8f9] text-[#67e8f9] cursor-pointer'
                                : count > 0
                                ? 'bg-[#1e2638] text-[#cbd5e1] cursor-pointer'
                                : 'bg-[#161c2a] text-[#475569] cursor-not-allowed opacity-60'
                            }`}
                          >
                            {equipped ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>}

              {/* Camp Upgrades & Ascension Prestige */}
              {shopSubTab === 'camp' && <div className="pixel-panel p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Camp Upgrades</h2>
                      {meta.prestigeLevel > 0 && (
                        <span className="px-2 py-0.5 bg-[#2d1f0e] border border-[#fbbf24] font-pixel text-[10px] text-[#fde047]">
                          Prestige {meta.prestigeLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Permanent bonuses kept across every stage and hero
                      {meta.prestigeLevel > 0
                        ? ` · Ascension Aura: +${meta.prestigeLevel * 10}% DMG, +${meta.prestigeLevel * 10}% HP, +${meta.prestigeLevel * 20}% Gold`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {investedGold > 0 && (
                      <button
                        type="button"
                        onClick={onRefundCamp}
                        className="pixel-btn min-h-[40px] inline-flex items-center gap-1.5 bg-[#1e2638] text-[#cbd5e1] text-xs font-semibold px-3 py-2 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Refund ({investedGold}g)
                      </button>
                    )}
                    <div className="flex items-center gap-1.5 font-pixel text-sm sm:text-base text-[#fbbf24] tabular-nums">
                      <PixelCoin size={19} />
                      {meta.gold.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CAMP_UPGRADES.map((def) => {
                    const rank = meta.campRanks[def.id] ?? 0;
                    const maxed = rank >= def.maxRank;
                    const cost = getCampCost(def, rank);
                    const canAfford = !maxed && meta.gold >= cost;

                    return (
                      <div
                        key={def.id}
                        className="flex items-center justify-between gap-3 p-3 bg-[#161c2a] border border-[#2d374e]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel text-xs sm:text-sm text-[#f8fafc]">{def.name}</span>
                            <span className="text-xs text-[#94a3b8] tabular-nums">
                              {rank}/{def.maxRank}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#cbd5e1] mt-0.5">{def.perRankLabel} · {def.description}</p>
                          <div className="flex gap-1 mt-1.5">
                            {Array.from({ length: def.maxRank }).map((_, idx) => (
                              <span
                                key={idx}
                                className={`h-1.5 flex-1 ${idx < rank ? 'bg-[#fbbf24]' : 'bg-[#263044]'}`}
                              />
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyCamp(def.id)}
                          className={`pixel-btn min-h-[42px] px-3 py-2 text-xs font-pixel tabular-nums shrink-0 whitespace-nowrap ${
                            maxed
                              ? 'bg-[#1f2937] text-[#4ade80] cursor-default opacity-85'
                              : canAfford
                              ? 'bg-[#f59e0b] text-[#11151f] cursor-pointer'
                              : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-70'
                          }`}
                        >
                          {maxed ? 'MAX' : `${cost}g`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Camp Ascension Strip */}
                <div className="mt-4 bg-[#121725] border border-[#323d59] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-pixel text-xs text-[#fde047] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Camp Ascension (Prestige {meta.prestigeLevel + 1})
                    </div>
                    <p className="text-[11px] text-[#94a3b8] mt-0.5">
                      Max all 6 Camp Ranks to Ascend: resets ranks for permanent +10% DMG, +10% HP, +20% Gold &amp; +300g bonus.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!campMaxed}
                    onClick={onAscendCamp}
                    className={`pixel-btn min-h-[40px] px-4 text-xs font-pixel shrink-0 whitespace-nowrap ${
                      campMaxed
                        ? 'bg-[#c084fc] text-[#1a0b2e] font-bold cursor-pointer'
                        : 'bg-[#1a2030] text-[#64748b] cursor-not-allowed opacity-70'
                    }`}
                  >
                    {campMaxed ? `Ascend (+300g)` : 'Max Camp to Ascend'}
                  </button>
                </div>
              </div>}

              {/* Blacksmith Forge & Endless Relic Loot */}
              {shopSubTab === 'relics' && <div className="pixel-panel p-4 sm:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[#fbbf24]">
                      <Hammer className="h-5 w-5" />
                      <h2 className="font-pixel text-lg sm:text-xl">Blacksmith Forge &amp; Relics</h2>
                    </div>
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Equip 3 Relics ({meta.relicInventory.length}/36 in Bag) · Earned from Wardens, Stages &amp; Forge
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={meta.gold < 120}
                      onClick={() => {
                        const r = onForgeRelic('standard');
                        if (r) setForgeNotice(r);
                      }}
                      className="pixel-btn min-h-[38px] px-3 bg-[#f59e0b] text-[#11151f] font-pixel text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Forge Relic (120g)
                    </button>
                    <button
                      type="button"
                      disabled={meta.gold < 380}
                      onClick={() => {
                        const r = onForgeRelic('epic');
                        if (r) setForgeNotice(r);
                      }}
                      className="pixel-btn min-h-[38px] px-3 bg-[#c084fc] text-[#1a0b2e] font-pixel text-[11px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Epic Forge (380g)
                    </button>
                  </div>
                </div>

                {forgeNotice && (
                  <div
                    className="px-3 py-2 border-2 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: RELIC_RARITY_META[forgeNotice.rarity].bg,
                      borderColor: RELIC_RARITY_META[forgeNotice.rarity].border,
                    }}
                  >
                    <div className="min-w-0">
                      <span className="font-pixel text-[11px]" style={{ color: RELIC_RARITY_META[forgeNotice.rarity].color }}>
                        Forged {RELIC_RARITY_META[forgeNotice.rarity].label}: {forgeNotice.name}
                      </span>
                      <span className="ml-2 text-[#cbd5e1]">
                        ({forgeNotice.affixes.map((af) => formatRelicAffix(af, forgeNotice.level)).join(' · ')})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setForgeNotice(null)}
                      className="text-[#cbd5e1] hover:text-white cursor-pointer shrink-0"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* 3 Equipped Relic Slots */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['weapon', 'ring', 'amulet'] as RelicSlot[]).map((slot) => {
                    const eqId = meta.equippedRelics[slot];
                    const item = eqId ? meta.relicInventory.find((r) => r.id === eqId) : null;
                    const rMeta = item ? RELIC_RARITY_META[item.rarity] : null;
                    return (
                      <div
                        key={slot}
                        className="p-3 border-2 flex flex-col justify-between gap-1.5"
                        style={{
                          backgroundColor: rMeta ? rMeta.bg : '#111622',
                          borderColor: rMeta ? rMeta.border : '#273147',
                        }}
                      >
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="uppercase font-pixel text-[#94a3b8]">{slot} Slot</span>
                          {item && rMeta && (
                            <span className="font-pixel" style={{ color: rMeta.color }}>
                              {rMeta.label} Lv{item.level}
                            </span>
                          )}
                        </div>
                        {item && rMeta ? (
                          <>
                            <div className="font-semibold text-xs text-[#f8fafc] truncate">{item.name}</div>
                            <div className="text-[10px] text-[#cbd5e1] space-y-0.5">
                              {item.affixes.map((af, idx) => (
                                <div key={idx}>{formatRelicAffix(af, item.level)}</div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="py-2 text-[11px] text-[#64748b]">Empty — equip from bag below</div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Combined Relic Summary + Fuse Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#111623] border border-[#263147] px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2 text-[#cbd5e1]">
                    <span className="text-[#94a3b8] font-semibold">Active Relic Bonuses:</span>
                    {relicBonuses.damagePct > 0 && <span className="text-[#f87171]">+{Math.round(relicBonuses.damagePct)}% DMG</span>}
                    {relicBonuses.maxHp > 0 && <span className="text-[#4ade80]">+{Math.round(relicBonuses.maxHp)} HP</span>}
                    {relicBonuses.critPct > 0 && <span className="text-[#fbbf24]">+{Math.round(relicBonuses.critPct)}% Crit</span>}
                    {relicBonuses.speedPct > 0 && <span className="text-[#38bdf8]">+{Math.round(relicBonuses.speedPct)}% SPD</span>}
                    {relicBonuses.armor > 0 && <span className="text-[#cbd5e1]">+{Math.round(relicBonuses.armor)} ARM</span>}
                    {relicBonuses.goldPct > 0 && <span className="text-[#fde047]">+{Math.round(relicBonuses.goldPct)}% Gold</span>}
                    {relicBonuses.cooldownPct > 0 && <span className="text-[#c084fc]">-{Math.round(relicBonuses.cooldownPct)}% CD</span>}
                    {relicBonuses.regen > 0 && <span className="text-[#34d399]">+{relicBonuses.regen.toFixed(1)} HP/s</span>}
                    {Object.values(relicBonuses).every((v) => v <= 0) && (
                      <span className="text-[#64748b]">None equipped</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['common', 'rare', 'epic'] as const).map((tier) => {
                      const cnt = unequippedByRarity(tier);
                      const nextName = tier === 'common' ? 'Rare' : tier === 'rare' ? 'Epic' : 'Mythic';
                      return (
                        <button
                          key={tier}
                          type="button"
                          disabled={cnt < 3}
                          onClick={() => {
                            const f = onFuseRelics(tier);
                            if (f) setForgeNotice(f);
                          }}
                          className="min-h-[30px] px-2 py-1 bg-[#1b2336] border border-[#32405e] text-[10px] text-[#e2e8f0] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          Fuse 3 {RELIC_RARITY_META[tier].label}→{nextName} ({cnt}/3)
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Relic Inventory Bag */}
                {sortedBag.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#64748b] border border-dashed border-[#273147]">
                    No Relics yet. Forge one above, claim Daily Streak Chests, or defeat Citadel Wardens!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {sortedBag.map((item) => {
                      const rMeta = RELIC_RARITY_META[item.rarity];
                      const isEquipped = meta.equippedRelics[item.slot] === item.id;
                      const upCost = getRelicUpgradeCost(item);
                      const canUpgrade = item.level < 5 && meta.gold >= upCost;
                      const salvageGain = rMeta.salvageGold + (item.level - 1) * 18;

                      return (
                        <div
                          key={item.id}
                          className="p-3 border-2 flex flex-col justify-between gap-2"
                          style={{
                            backgroundColor: rMeta.bg,
                            borderColor: isEquipped ? '#fbbf24' : rMeta.border,
                          }}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-pixel text-[11px] truncate" style={{ color: rMeta.color }}>
                                {item.name}
                              </span>
                              <span className="text-[10px] font-mono text-[#e2e8f0] shrink-0">
                                Lv {item.level}/5
                              </span>
                            </div>
                            <div className="text-[10px] text-[#94a3b8] uppercase mb-1">
                              {rMeta.label} {item.slot} {isEquipped ? '· EQUIPPED' : ''}
                            </div>
                            <div className="text-[11px] text-[#cbd5e1] space-y-0.5">
                              {item.affixes.map((af, idx) => (
                                <div key={idx}>{formatRelicAffix(af, item.level)}</div>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => onEquipRelic(item.id)}
                              className={`flex-1 min-h-[32px] px-2 text-[10px] font-pixel cursor-pointer ${
                                isEquipped
                                  ? 'bg-[#fbbf24] text-[#11151f] font-bold'
                                  : 'bg-[#1f293d] text-[#f8fafc] border border-[#344363]'
                              }`}
                            >
                              {isEquipped ? 'Unequip' : 'Equip'}
                            </button>
                            {item.level < 5 && (
                              <button
                                type="button"
                                disabled={!canUpgrade}
                                onClick={() => onUpgradeRelic(item.id)}
                                className="min-h-[32px] px-2 bg-[#132b24] border border-[#10b981]/60 text-[10px] font-pixel text-[#4ade80] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                              >
                                +{upCost}g
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSalvageRelic(item.id)}
                              title={`Salvage for +${salvageGain}g`}
                              className="min-h-[32px] px-2 bg-[#2a151e] border border-[#be123c]/60 text-[10px] text-[#fda4af] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              {salvageGain}g
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>}
            </div>
          );
        })()}

        {tab === 'records' && (
          <div className="flex flex-col gap-4">
            {/* 7-Day Daily Streak Chest */}
            <div className="pixel-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-pixel text-lg sm:text-xl text-[#fbbf24] flex items-center gap-2">
                    <Gift className="h-5 w-5" />
                    7-Day Daily Streak Chest
                  </h2>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Log in daily for scaling gold and guaranteed Rare, Epic &amp; Mythic Relics
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!streakClaimable}
                  onClick={onClaimDailyStreak}
                  className={`pixel-btn min-h-[40px] px-4 font-pixel text-xs cursor-pointer ${
                    streakClaimable
                      ? 'bg-[#f59e0b] text-[#11151f] font-bold'
                      : 'bg-[#1a2232] text-[#4ade80] cursor-default opacity-80'
                  }`}
                >
                  {streakClaimable ? `Claim Day ${nextStreakDay}` : `Day ${Math.max(1, meta.dailyStreak)} Claimed`}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                {DAILY_STREAK_REWARDS.map((r) => {
                  const claimedToday = !streakClaimable && r.day <= meta.dailyStreak;
                  const alreadyPassed = streakClaimable && r.day < nextStreakDay;
                  const isCurrentTarget = streakClaimable && r.day === nextStreakDay;
                  return (
                    <div
                      key={r.day}
                      className={`p-2.5 border-2 text-center flex flex-col justify-between gap-1 ${
                        isCurrentTarget
                          ? 'bg-[#2a200e] border-[#fbbf24]'
                          : claimedToday || alreadyPassed
                          ? 'bg-[#122620] border-[#10b981]/60'
                          : 'bg-[#141a27] border-[#263046]'
                      }`}
                    >
                      <div className="font-pixel text-[10px] text-[#cbd5e1]">Day {r.day}</div>
                      <div className="font-pixel text-xs text-[#fbbf24]">+{r.gold}g</div>
                      {r.relic ? (
                        <div className="text-[9px] font-semibold uppercase" style={{ color: RELIC_RARITY_META[r.relic].color }}>
                          +{RELIC_RARITY_META[r.relic].label} Relic
                        </div>
                      ) : (
                        <div className="text-[9px] text-[#94a3b8]">Gold Chest</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Daily & Weekly Bounties */}
            <div className="pixel-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="font-pixel text-lg sm:text-xl text-[#38bdf8]">Daily &amp; Weekly Bounties</h2>
                <span className="text-xs text-[#94a3b8]">Reset daily &amp; weekly</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {dailyBounties.map((b) => {
                  const val = meta.dailyBountyProgress[b.metric] ?? 0;
                  const pct = Math.min(100, Math.round((val / b.target) * 100));
                  const done = val >= b.target;
                  const claimed = meta.claimedDailyBounties.includes(b.id);
                  return (
                    <div key={b.id} className="flex items-center justify-between gap-3 p-3 bg-[#151c2b] border border-[#2d3852]">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-pixel px-1.5 py-0.5 bg-[#12263a] text-[#38bdf8]">DAILY</span>
                          <span className="font-pixel text-xs text-[#f8fafc] truncate">{b.title}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="flex-1 h-1.5 bg-[#0e131e]">
                            <div className={`h-full ${done ? 'bg-[#4ade80]' : 'bg-[#38bdf8]'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-[#cbd5e1] tabular-nums">
                            {Math.min(val, b.target)}/{b.target}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!done || claimed}
                        onClick={() => onClaimDailyBounty(b.id)}
                        className={`pixel-btn min-h-[38px] px-3 text-[11px] font-pixel shrink-0 ${
                          claimed
                            ? 'bg-[#1a2232] text-[#4ade80] cursor-default opacity-80'
                            : done
                            ? 'bg-[#10b981] text-[#052e16] font-bold cursor-pointer'
                            : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-75'
                        }`}
                      >
                        {claimed ? 'DONE' : `+${b.rewardGold}g${b.rewardRelicRarity ? ' +Relic' : ''}`}
                      </button>
                    </div>
                  );
                })}
                {weeklyBounties.map((b) => {
                  const val = meta.weeklyBountyProgress[b.metric] ?? 0;
                  const pct = Math.min(100, Math.round((val / b.target) * 100));
                  const done = val >= b.target;
                  const claimed = meta.claimedWeeklyBounties.includes(b.id);
                  return (
                    <div key={b.id} className="flex items-center justify-between gap-3 p-3 bg-[#1c162b] border border-[#4c3473]">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-pixel px-1.5 py-0.5 bg-[#2e1b4a] text-[#e879f9]">WEEKLY</span>
                          <span className="font-pixel text-xs text-[#f8fafc] truncate">{b.title}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="flex-1 h-1.5 bg-[#0e131e]">
                            <div className={`h-full ${done ? 'bg-[#4ade80]' : 'bg-[#c084fc]'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-[#cbd5e1] tabular-nums">
                            {Math.min(val, b.target)}/{b.target}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!done || claimed}
                        onClick={() => onClaimWeeklyBounty(b.id)}
                        className={`pixel-btn min-h-[38px] px-3 text-[11px] font-pixel shrink-0 ${
                          claimed
                            ? 'bg-[#1a2232] text-[#4ade80] cursor-default opacity-80'
                            : done
                            ? 'bg-[#c084fc] text-[#1a0b2e] font-bold cursor-pointer'
                            : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-75'
                        }`}
                      >
                        {claimed ? 'DONE' : `+${b.rewardGold}g +${RELIC_RARITY_META[b.rewardRelicRarity ?? 'epic'].label}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pixel-panel p-4 sm:p-5">
              <h2 className="font-pixel text-lg sm:text-xl text-[#fbbf24] mb-3">Lifetime Records</h2>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                {[
                  { label: 'Best Stage', value: meta.bestFloor },
                  { label: 'Stars', value: `${totalStars}/${CAMPAIGN_STAGES.length * 3}` },
                  { label: 'Best Score', value: meta.bestScore.toLocaleString() },
                  { label: 'Best Kills', value: meta.bestKills },
                  { label: 'Best Combo', value: `${meta.bestCombo}x` },
                  { label: 'Longest', value: formatTime(meta.bestTime) },
                ].map((stat) => (
                  <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-2.5">
                    <div className="text-[10px] sm:text-[11px] text-[#94a3b8]">{stat.label}</div>
                    <div className="font-pixel text-xs sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pixel-panel p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-pixel text-lg sm:text-xl text-[#fbbf24]">Milestones</h2>
                <span className="text-xs text-[#cbd5e1] tabular-nums">
                  {meta.claimedAchievements.length}/{ACHIEVEMENTS.length} Claimed
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ACHIEVEMENTS.map((a) => {
                  const val = getAchievementValue(meta, a.metric);
                  const pct = Math.min(100, Math.round((val / a.target) * 100));
                  const done = val >= a.target;
                  const claimed = meta.claimedAchievements.includes(a.id);

                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 p-3 bg-[#161c2a] border border-[#2d374e]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-pixel text-xs text-[#f8fafc]">{a.name}</span>
                          {claimed && <Check className="h-3.5 w-3.5 text-[#4ade80]" />}
                        </div>
                        <p className="text-[11px] text-[#94a3b8] mt-0.5">{a.description}</p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="flex-1 h-1.5 bg-[#0e131e]">
                            <div className={`h-full ${done ? 'bg-[#4ade80]' : 'bg-[#f59e0b]'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-[#cbd5e1] tabular-nums">
                            {Math.min(val, a.target)}/{a.target}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!done || claimed}
                        onClick={() => onClaimAchievement(a.id)}
                        className={`pixel-btn min-h-[40px] px-3 py-1.5 text-xs font-pixel tabular-nums shrink-0 whitespace-nowrap ${
                          claimed
                            ? 'bg-[#1a2232] text-[#4ade80] cursor-default opacity-80'
                            : done
                            ? 'bg-[#10b981] text-[#052e16] font-bold cursor-pointer'
                            : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-75'
                        }`}
                      >
                        {claimed ? 'DONE' : `+${a.rewardGold}g`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'codex' && (() => {
          const killsMap = meta.codexKills ?? {};
          const claimedList = meta.codexClaimed ?? [];
          const discoveredCount = CODEX_ENTRIES.filter((e) => (killsMap[e.kind] ?? 0) > 0).length;
          const totalKillsLogged = CODEX_ENTRIES.reduce((sum, e) => sum + (killsMap[e.kind] ?? 0), 0);
          const filteredEntries = CODEX_ENTRIES.filter((e) => {
            if (codexFilter === '1') return e.realm === 1;
            if (codexFilter === '2') return e.realm === 2;
            if (codexFilter === '3') return e.realm === 3;
            if (codexFilter === 'special') return e.role === 'Boss' || e.realm === 'event';
            return true;
          });
          const specialCount = CODEX_ENTRIES.filter((e) => e.role === 'Boss' || e.realm === 'event').length;
          const set1Count = CODEX_ENTRIES.filter((e) => e.realm === 1).length;
          const set2Count = CODEX_ENTRIES.filter((e) => e.realm === 2).length;
          const set3Count = CODEX_ENTRIES.filter((e) => e.realm === 3).length;

          return (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Enemy Codex</h2>
                  <p className="text-xs text-[#cbd5e1] mt-0.5">
                    Study weaknesses, track elites &amp; bosses, and claim gold bounties.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="bg-[#111622] border border-[#2b3449] px-2.5 py-1 text-[#e2e8f0]">
                    <span className="font-pixel text-[#38bdf8]">{discoveredCount}/{CODEX_ENTRIES.length}</span> Discovered
                  </span>
                  <span className="bg-[#111622] border border-[#2b3449] px-2.5 py-1 text-[#cbd5e1]">
                    {totalKillsLogged.toLocaleString()} Slain
                  </span>
                  {claimableCodex > 0 && (
                    <span className="bg-[#0e2a1e] border border-[#10b981] px-2.5 py-1 font-pixel text-[10px] text-[#4ade80]">
                      {claimableCodex} Ready
                    </span>
                  )}
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${CODEX_ENTRIES.length})` },
                    { id: '1', label: `Realm I (${set1Count})` },
                    { id: '2', label: `Realm II (${set2Count})` },
                    { id: '3', label: `Realm III (${set3Count})` },
                    { id: 'special', label: `Bosses & Events (${specialCount})` },
                  ] as const
                ).map((f) => {
                  const active = codexFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCodexFilter(f.id)}
                      className={`min-h-[34px] px-3 py-1 border-2 font-pixel text-[10px] cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#22293d] border-[#fbbf24] text-[#fef3c7]'
                          : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* Elemental Combos Quick Guide */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="bg-[#111827] border border-[#38bdf8]/40 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-pixel text-[10px] text-[#7dd3fc]">Thermal Shatter</span>
                  <span className="text-[#94a3b8]">Frost + Fire · +Burst DMG</span>
                </div>
                <div className="bg-[#111827] border border-[#fde047]/40 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-pixel text-[10px] text-[#fde047]">Conduct</span>
                  <span className="text-[#94a3b8]">Wet/Shock + Bolt · Chain</span>
                </div>
                <div className="bg-[#111827] border border-[#4ade80]/40 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-pixel text-[10px] text-[#86efac]">Toxic Flare</span>
                  <span className="text-[#94a3b8]">Poison + Fire · Blast</span>
                </div>
              </div>

              {/* Bestiary Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredEntries.map((entry) => {
                  const kills = killsMap[entry.kind] ?? 0;
                  const discovered = kills > 0;
                  const claimed1 = claimedList.includes(`${entry.kind}_1`);
                  const claimed2 = claimedList.includes(`${entry.kind}_2`);
                  const ready1 = !claimed1 && kills >= entry.goal1;
                  const ready2 = !claimed2 && kills >= entry.goal2;
                  const goalPct = Math.min(100, Math.round((kills / entry.goal2) * 100));

                  return (
                    <div
                      key={entry.kind}
                      className={`p-3 border-2 flex flex-col justify-between gap-2.5 transition-colors ${
                        ready1 || ready2
                          ? 'bg-[#132028] border-[#10b981]'
                          : entry.role === 'Boss'
                          ? 'bg-[#1b1322] border-[#f43f5e]/55'
                          : entry.realm === 'event'
                          ? 'bg-[#1f1c12] border-[#fde047]/55'
                          : 'bg-[#121826] border-[#293349]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="bg-[#0b0f18] border border-[#2a344c] p-1 shrink-0">
                          <EnemySpritePreview
                            kind={entry.kind}
                            size={56}
                            accent={entry.accent}
                            discovered={discovered}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <div
                              className="font-pixel text-[11px] truncate"
                              style={{ color: discovered ? entry.accent : '#94a3b8' }}
                            >
                              {discovered ? entry.name : 'Undiscovered'}
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px] font-semibold">
                            <span
                              className="px-1.5 py-0.5 bg-[#0c111d] border border-[#2b354d] text-[#cbd5e1]"
                              style={{
                                borderColor:
                                  entry.role === 'Boss'
                                    ? 'rgba(244,63,94,0.55)'
                                    : entry.realm === 'event'
                                    ? 'rgba(253,224,71,0.55)'
                                    : undefined,
                              }}
                            >
                              {entry.role}
                            </span>
                            <span className="px-1.5 py-0.5 bg-[#0c111d] border border-[#2b354d] text-[#94a3b8]">
                              {entry.realm === 'event' ? 'Event' : entry.realm === 3 ? 'Realm III' : entry.realm === 2 ? 'Realm II' : 'Realm I'}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] text-[#94a3b8] truncate">{entry.biome}</div>
                        </div>
                      </div>

                      <div className="text-[10px] leading-snug">
                        <div className="text-[#fde68a] font-semibold truncate">
                          Weakness: <span className="text-[#f8fafc] font-normal">{entry.weakness}</span>
                        </div>
                        <p className="text-[#94a3b8] mt-0.5 line-clamp-2">
                          {discovered ? entry.lore : 'Defeat one in battle to reveal its entry.'}
                        </p>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[10px] tabular-nums">
                          <span className="text-[#cbd5e1]">Slain: {kills}</span>
                          <span className="text-[#94a3b8]">Mastery {entry.goal2}</span>
                        </div>
                        <div className="h-1.5 bg-[#0b0f18] border border-[#253046] overflow-hidden">
                          <div
                            className="h-full transition-[width] duration-200"
                            style={{ width: `${goalPct}%`, backgroundColor: entry.accent }}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            disabled={!ready1}
                            onClick={() => onClaimCodexReward(entry.kind, 1)}
                            className={`min-h-[30px] px-2 text-[9px] font-pixel border transition-colors ${
                              claimed1
                                ? 'bg-[#121927] border-[#263148] text-[#4ade80] cursor-default'
                                : ready1
                                ? 'bg-[#10b981] border-[#6ee7b7] text-[#052e16] font-bold cursor-pointer'
                                : 'bg-[#0e131f] border-[#253046] text-[#64748b] cursor-not-allowed'
                            }`}
                          >
                            {claimed1 ? 'DONE' : `${entry.goal1} → +${entry.reward1}g`}
                          </button>
                          <button
                            type="button"
                            disabled={!ready2}
                            onClick={() => onClaimCodexReward(entry.kind, 2)}
                            className={`min-h-[30px] px-2 text-[9px] font-pixel border transition-colors ${
                              claimed2
                                ? 'bg-[#121927] border-[#263148] text-[#4ade80] cursor-default'
                                : ready2
                                ? 'bg-[#f59e0b] border-[#fde047] text-[#11151f] font-bold cursor-pointer'
                                : 'bg-[#0e131f] border-[#253046] text-[#64748b] cursor-not-allowed'
                            }`}
                          >
                            {claimed2 ? 'DONE' : `${entry.goal2} → +${entry.reward2}g`}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {tab === 'controls' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Mobile & Touch Controls Options */}
            <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[#fbbf24]">
                <Smartphone className="h-5 w-5" />
                <h2 className="font-pixel text-lg">Mobile Options</h2>
              </div>

              <div>
                <div className="text-xs text-[#94a3b8] mb-1.5">Movement Control Style</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSetTouchMode('joystick')}
                    className={`min-h-[44px] border-2 text-xs font-pixel cursor-pointer ${
                      meta.touchMode === 'joystick'
                        ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                        : 'bg-[#141a27] border-[#2b3449] text-[#cbd5e1]'
                    }`}
                  >
                    Joystick
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTouchMode('dpad')}
                    className={`min-h-[44px] border-2 text-xs font-pixel cursor-pointer ${
                      meta.touchMode === 'dpad'
                        ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                        : 'bg-[#141a27] border-[#2b3449] text-[#cbd5e1]'
                    }`}
                  >
                    D-Pad
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#94a3b8] mb-1.5">On-Screen Button Size</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSetTouchSize('compact')}
                    className={`min-h-[44px] border-2 text-xs font-semibold cursor-pointer ${
                      meta.touchSize === 'compact'
                        ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                        : 'bg-[#141a27] border-[#2b3449] text-[#cbd5e1]'
                    }`}
                  >
                    Compact
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTouchSize('large')}
                    className={`min-h-[44px] border-2 text-xs font-semibold cursor-pointer ${
                      meta.touchSize === 'large'
                        ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                        : 'bg-[#141a27] border-[#2b3449] text-[#cbd5e1]'
                    }`}
                  >
                    Large Thumb
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onToggleForceTouch}
                  className={`pixel-btn min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 text-xs font-semibold px-3 cursor-pointer ${
                    meta.forceTouchControls
                      ? 'bg-[#10b981] text-[#052e16]'
                      : 'bg-[#1e2638] text-[#e2e8f0]'
                  }`}
                >
                  <Gamepad2 className="h-4 w-4" />
                  {meta.forceTouchControls ? 'Touch Buttons: Always On' : 'Touch Buttons: Auto'}
                </button>
                <button
                  type="button"
                  onClick={onRequestLandscapeFullscreen}
                  className="pixel-btn min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs font-bold px-4 cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="h-4 w-4" />
                  Landscape Fullscreen
                </button>
              </div>
            </div>

            {/* Quick Keyboard & Objective Guide */}
            <div className="pixel-panel p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-[#38bdf8]">
                <BookOpen className="h-5 w-5" />
                <h2 className="font-pixel text-lg">How to Play</h2>
              </div>
              <ul className="space-y-2 text-xs text-[#cbd5e1]">
                <li className="flex items-center justify-between gap-2 border-b border-[#232d42] pb-1.5">
                  <span>Move</span>
                  <span className="font-pixel text-[10px] text-[#f8fafc]">WASD / Arrows</span>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-[#232d42] pb-1.5">
                  <span>Attack</span>
                  <span className="font-pixel text-[10px] text-[#fbbf24]">Click / J</span>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-[#232d42] pb-1.5">
                  <span>Dash / Jetpack</span>
                  <span className="font-pixel text-[10px] text-[#fb923c]">Space / Shift</span>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-[#232d42] pb-1.5">
                  <span>Skills</span>
                  <span className="font-pixel text-[10px] text-[#38bdf8]">E · Q · F · C</span>
                </li>
                <li className="flex items-center justify-between gap-2 border-b border-[#232d42] pb-1.5">
                  <span>Shield</span>
                  <span className="font-pixel text-[10px] text-[#67e8f9]">V</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span>Revive Ally (2s)</span>
                  <span className="font-pixel text-[10px] text-[#4ade80]">Hold R</span>
                </li>
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function MysteryIcon({ icon, color }: { icon: MysteryChoice['icon']; color: string }) {
  const props = { className: 'h-6 w-6', style: { color } };
  switch (icon) {
    case 'sword':
      return <Sword {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'bolt':
      return <Zap {...props} />;
    case 'gold':
      return <PixelCoin size={24} />;
    case 'flame':
      return <Flame {...props} />;
    case 'shield':
      return <Shield {...props} />;
  }
}

interface MysteryBoxOverlayProps {
  choices: MysteryChoice[];
  onSelect: (index: number) => void;
}

export function MysteryBoxOverlay({ choices, onSelect }: MysteryBoxOverlayProps) {
  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/82 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-3xl pixel-panel border-[#c084fc] p-4 sm:p-6 my-auto">
        <div className="mb-2 sm:mb-5">
          <h2 className="landscape-compact-title font-pixel text-xl sm:text-3xl text-[#e879f9]">Mystery Chest</h2>
          <p className="landscape-hide-short text-xs sm:text-sm text-[#cbd5e1]">
            Choose 1 battle blessing to aid your fight
          </p>
        </div>

        <div className="landscape-grid-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {choices.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(idx)}
              className="group min-h-[48px] flex sm:flex-col justify-between items-center sm:items-stretch gap-2 text-left p-2.5 sm:p-4 bg-[#1a1830] border-2 border-[#433366] hover:border-[#e879f9] hover:bg-[#241f3f] transition-all cursor-pointer"
            >
              <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-0 flex-1 min-w-0">
                <div className="flex items-center justify-between sm:w-full gap-2 sm:mb-1.5">
                  <div className="h-8 w-8 sm:h-10 sm:w-10 flex items-center justify-center bg-[#0f0e1c] border border-[#3d2e5c] shrink-0">
                    <MysteryIcon icon={c.icon} color={c.accent} />
                  </div>
                  <span className="hidden sm:inline font-mono text-xs text-[#a78bfa] tabular-nums">
                    [{idx + 1}]
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-pixel text-[11px] sm:text-sm text-[#f8fafc] leading-tight">{c.title}</div>
                  <p className="text-[10px] sm:text-xs text-[#cbd5e1] mt-0.5 leading-snug">{c.subtitle}</p>
                </div>
              </div>
              <div className="landscape-hide-short sm:mt-2 sm:pt-2 sm:border-t sm:border-[#342850] text-xs font-semibold text-[#e879f9] shrink-0">
                Claim
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface CampShrineOverlayProps {
  meta: MetaProgression;
  onBuy: (id: CampUpgradeDef['id']) => void;
  onRefund: () => void;
  onBack: () => void;
  onStart: () => void;
}

export function CampShrineOverlay({ meta, onBuy, onRefund, onBack, onStart }: CampShrineOverlayProps) {
  const investedGold = getCampInvestedGold(meta.campRanks);

  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/84 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-3xl pixel-panel p-4 sm:p-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 sm:mb-4">
          <div>
            <h2 className="landscape-compact-title font-pixel text-xl sm:text-2xl text-[#fbbf24]">Camp Upgrades</h2>
            <p className="landscape-hide-short text-xs text-[#94a3b8]">Permanent bonuses kept across every run</p>
          </div>
          <div className="flex items-center gap-2">
            {investedGold > 0 && (
              <button
                type="button"
                onClick={onRefund}
                className="landscape-btn-compact pixel-btn min-h-[38px] inline-flex items-center gap-1 bg-[#1e2638] text-[#cbd5e1] text-xs font-semibold px-2.5 py-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Refund ({investedGold}g)
              </button>
            )}
            <div className="flex items-center gap-1.5 font-pixel text-sm sm:text-base text-[#fbbf24] tabular-nums">
              <PixelCoin size={18} />
              {meta.gold.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="landscape-grid-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CAMP_UPGRADES.map((def) => {
            const rank = meta.campRanks[def.id] ?? 0;
            const maxed = rank >= def.maxRank;
            const cost = getCampCost(def, rank);
            const canAfford = !maxed && meta.gold >= cost;

            return (
              <div
                key={def.id}
                className="flex items-center justify-between gap-2 p-2 sm:p-3 bg-[#181f2e] border border-[#2d374e]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-pixel text-[11px] sm:text-sm text-[#f8fafc] truncate">{def.name}</span>
                    <span className="text-[10px] sm:text-xs text-[#94a3b8] tabular-nums shrink-0">{rank}/{def.maxRank}</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-[#cbd5e1] mt-0.5 truncate">{def.perRankLabel} · {def.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(def.id)}
                  className={`landscape-btn-compact pixel-btn min-h-[38px] px-2.5 py-1.5 text-[11px] font-pixel tabular-nums shrink-0 whitespace-nowrap ${
                    maxed
                      ? 'bg-[#1f2937] text-[#4ade80] cursor-default opacity-85'
                      : canAfford
                      ? 'bg-[#f59e0b] text-[#11151f] cursor-pointer'
                      : 'bg-[#1e2433] text-[#64748b] cursor-not-allowed opacity-70'
                  }`}
                >
                  {maxed ? 'MAX' : `${cost}g`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-3 sm:mt-5 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#1f2738] text-[#e2e8f0] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            Main Menu
          </button>
          <button
            type="button"
            onClick={onStart}
            className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-5 py-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseOverlayProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onSetTouchMode: (mode: TouchControlMode) => void;
  onToggleForceTouch: () => void;
}

export function PauseOverlay({
  hud,
  onResume,
  onRestart,
  onTitle,
  onSetTouchMode,
  onToggleForceTouch,
}: PauseOverlayProps) {
  const diff = DIFFICULTIES[hud.difficulty];
  const hero = HERO_CLASSES[hud.heroClass];

  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/78 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel landscape-tight-gap w-full max-w-lg pixel-panel p-4 sm:p-6 flex flex-col gap-2.5 sm:gap-3.5 my-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#fbbf24]">
            <Pause className="h-4 w-4 sm:h-5 sm:w-5" />
            <h2 className="landscape-compact-title font-pixel text-xl sm:text-2xl">Paused</h2>
          </div>
          <div className="text-xs font-semibold truncate" style={{ color: diff.accent }}>
            {hero.name} · {diff.name}
          </div>
        </div>

        <div className="grid grid-cols-6 gap-1 sm:gap-1.5 text-center">
          {[
            { label: 'DMG', value: hud.stats.damage },
            { label: 'SPD', value: hud.stats.moveSpeed },
            { label: 'Crit', value: `${hud.stats.critChance}%` },
            { label: 'ARM', value: hud.stats.armor },
            { label: 'Atk/s', value: hud.stats.attackSpeed },
            { label: 'Mag', value: hud.stats.magnetRadius },
          ].map((s) => (
            <div key={s.label} className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
              <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">{s.label}</div>
              <div className="font-mono text-[11px] sm:text-sm font-bold text-[#f8fafc] tabular-nums">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Quick Mobile Control Toggles inside Pause */}
        <div className="flex flex-wrap items-center gap-2 bg-[#151b28] border border-[#283247] p-2 text-xs">
          <span className="text-[#94a3b8] mr-auto">Touch Controls</span>
          <button
            type="button"
            onClick={() => onSetTouchMode(hud.touchMode === 'joystick' ? 'dpad' : 'joystick')}
            className="landscape-btn-compact min-h-[34px] px-2.5 bg-[#1e2638] border border-[#35415c] text-[#f8fafc] font-semibold cursor-pointer"
          >
            {hud.touchMode === 'joystick' ? 'Joystick' : 'D-Pad'}
          </button>
          <button
            type="button"
            onClick={onToggleForceTouch}
            className={`landscape-btn-compact min-h-[34px] px-2.5 border font-semibold cursor-pointer ${
              hud.forceTouchControls
                ? 'bg-[#10b981] border-[#34d399] text-[#052e16]'
                : 'bg-[#1e2638] border-[#35415c] text-[#cbd5e1]'
            }`}
          >
            {hud.forceTouchControls ? 'Always On' : 'Auto'}
          </button>
        </div>

        {hud.activeUpgrades.length > 0 && (
          <div className="bg-[#151b28] border border-[#283247] p-2">
            <div className="flex items-center gap-1.5 text-[10px] text-[#94a3b8] mb-0.5">
              <Swords className="h-3 w-3" />
              Active Build
            </div>
            <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums max-h-14 overflow-y-auto custom-scroll">
              {hud.activeUpgrades.map((u) => (
                <span key={u.id} style={{ color: u.accent }} className="font-medium">
                  {u.name} Lv {u.level}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <button
            type="button"
            onClick={onResume}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#222a3d] text-[#f8fafc] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#19202f] text-[#cbd5e1] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface StageClearOverlayProps {
  hud: HudSnapshot;
  meta: MetaProgression;
  onNextStage: () => void;
  onReplay: () => void;
  onOpenCamp: () => void;
  onTitle: () => void;
}

export function StageClearOverlay({
  hud,
  meta,
  onNextStage,
  onReplay,
  onOpenCamp,
  onTitle,
}: StageClearOverlayProps) {
  const hero = HERO_CLASSES[hud.heroClass];
  const curStage = getStageDef(hud.stageNumber);
  const hasNext = curStage.realm === 3 ? hud.stageNumber < 54 : curStage.realm === 2 ? hud.stageNumber < 36 : hud.stageNumber < 18;
  const stageLabel = curStage.realm === 3 ? `Orbital ${curStage.realmStageIndex}` : curStage.realm === 2 ? `Wilds ${curStage.realmStageIndex}` : `Stage ${hud.stageNumber}`;
  const nextLabel = curStage.realm === 3 ? `Orbital ${curStage.realmStageIndex + 1}` : curStage.realm === 2 ? `Wilds ${curStage.realmStageIndex + 1}` : `Stage ${hud.stageNumber + 1}`;

  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/85 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-2xl pixel-panel p-4 sm:p-6 text-center my-auto border-[#fbbf24]">
        <div className="flex items-center justify-center gap-3 mb-1.5 sm:mb-2">
          <StarRow earned={hud.stageStarsEarned} size={26} />
          <div className="text-left">
            <h2 className="landscape-compact-title font-pixel text-xl sm:text-3xl text-[#fde047]">{stageLabel} Clear!</h2>
            <p className="text-[11px] sm:text-sm text-[#cbd5e1] leading-tight">
              {hud.stageName}
              {hud.nextStageUnlocked && <span className="ml-2 font-pixel text-[10px] text-[#4ade80]">· {nextLabel} Unlocked</span>}
            </p>
          </div>
        </div>

        <div className="mt-2.5 sm:mt-4 grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
          {[
            { label: 'Bonus', value: `+${hud.stageBonusGold}g` },
            { label: 'Score', value: hud.score.toLocaleString() },
            { label: 'Time', value: formatTime(hud.timeSeconds) },
            { label: 'Kills', value: hud.kills },
            { label: 'Combo', value: `${hud.bestRunCombo}x` },
            { label: 'Bank', value: meta.gold.toLocaleString() },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
              <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">{stat.label}</div>
              <div className="font-pixel text-[11px] sm:text-xs text-[#f8fafc] tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        {hud.lastDropRelic && (
          <div
            className="mt-2 sm:mt-3 p-2 border-2 text-left"
            style={{
              backgroundColor: RELIC_RARITY_META[hud.lastDropRelic.rarity].bg,
              borderColor: RELIC_RARITY_META[hud.lastDropRelic.rarity].border,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-pixel">
              <span style={{ color: RELIC_RARITY_META[hud.lastDropRelic.rarity].color }}>
                Relic · {hud.lastDropRelic.name} ({RELIC_RARITY_META[hud.lastDropRelic.rarity].label})
              </span>
              <span className="text-[#94a3b8] uppercase">{hud.lastDropRelic.slot}</span>
            </div>
            <div className="text-[10px] text-[#cbd5e1] mt-0.5 truncate">
              {hud.lastDropRelic.affixes.map((af) => formatRelicAffix(af, hud.lastDropRelic!.level)).join(' · ')}
            </div>
          </div>
        )}

        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2">
          {hasNext ? (
            <button
              type="button"
              onClick={onNextStage}
              className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-5 py-2 cursor-pointer whitespace-nowrap"
            >
              {nextLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onTitle}
              className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-2 bg-[#10b981] text-[#052e16] font-pixel text-xs sm:text-sm font-bold px-5 py-2 cursor-pointer whitespace-nowrap"
            >
              <Trophy className="h-4 w-4" />
              Victory!
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#20283b] text-[#f8fafc] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#1e2638] text-[#fbbf24] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            Upgrades
          </button>
        </div>

        <div className="mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-[#283247]">
          <SocialShareButtons
            floor={hud.stageNumber}
            score={hud.score}
            kills={hud.kills}
            heroName={hero.name}
          />
        </div>
      </div>
    </div>
  );
}

interface GameOverOverlayProps {
  hud: HudSnapshot;
  meta: MetaProgression;
  onPlayAgain: () => void;
  onOpenCamp: () => void;
  onTitle: () => void;
}

export function GameOverOverlay({ hud, meta, onPlayAgain, onOpenCamp, onTitle }: GameOverOverlayProps) {
  const hero = HERO_CLASSES[hud.heroClass];
  const diff = DIFFICULTIES[hud.difficulty];

  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/85 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-2xl pixel-panel p-4 sm:p-6 text-center my-auto">
        <div className="flex items-center justify-center gap-3 mb-1.5 sm:mb-2">
          <div className="bg-[#0e121b] border border-[#2c364d] px-2 pt-0.5 shrink-0">
            <SpritePreview hero={hud.heroClass} skin={hud.heroSkin} active={false} size={44} />
          </div>
          <div className="text-left">
            <h2 className="landscape-compact-title font-pixel text-xl sm:text-3xl text-[#f43f5e]">Run Ended</h2>
            <p className="text-[11px] sm:text-sm text-[#cbd5e1] leading-tight">
              {hud.lastRunCause} · <span style={{ color: diff.accent }}>{diff.name}</span>
              {(hud.isNewBestScore || hud.isNewBestFloor) && (
                <span className="ml-2 font-pixel text-[10px] text-[#fde047]">
                  ★ {hud.isNewBestFloor ? `Best ${hud.floor}` : `Best ${hud.score.toLocaleString()}`}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-2.5 sm:mt-4 grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
          {[
            { label: hud.gameMode === 'campaign' ? 'Stage' : 'Floor', value: `${hud.floor}` },
            { label: 'Score', value: hud.score.toLocaleString() },
            { label: 'Kills', value: hud.kills.toLocaleString() },
            { label: 'Combo', value: `${hud.bestRunCombo}x` },
            { label: 'Time', value: formatTime(hud.timeSeconds) },
            { label: 'Gold', value: `+${hud.gold}` },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
              <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">{stat.label}</div>
              <div className="font-pixel text-[11px] sm:text-xs text-[#f8fafc] tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        {hud.lastDropRelic && (
          <div
            className="mt-2 sm:mt-3 p-2 border-2 text-left"
            style={{
              backgroundColor: RELIC_RARITY_META[hud.lastDropRelic.rarity].bg,
              borderColor: RELIC_RARITY_META[hud.lastDropRelic.rarity].border,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-pixel">
              <span style={{ color: RELIC_RARITY_META[hud.lastDropRelic.rarity].color }}>
                Relic · {hud.lastDropRelic.name} ({RELIC_RARITY_META[hud.lastDropRelic.rarity].label})
              </span>
              <span className="text-[#94a3b8] uppercase">{hud.lastDropRelic.slot}</span>
            </div>
            <div className="text-[10px] text-[#cbd5e1] mt-0.5 truncate">
              {hud.lastDropRelic.affixes.map((af) => formatRelicAffix(af, hud.lastDropRelic!.level)).join(' · ')}
            </div>
          </div>
        )}

        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-5 py-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-1.5 bg-[#20283b] text-[#f8fafc] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            <PixelCoin size={15} />
            Upgrades ({meta.gold})
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#181f2e] text-[#cbd5e1] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            Menu
          </button>
        </div>

        <div className="mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-[#283247]">
          <p className="landscape-hide-short text-xs text-[#94a3b8] mb-2">Share your run</p>
          <SocialShareButtons
            floor={hud.floor}
            score={hud.score}
            kills={hud.kills}
            heroName={hero.name}
          />
        </div>
      </div>
    </div>
  );
}

interface MpMatchOverOverlayProps {
  result: MultiplayerMatchResult;
  lastDropRelic?: RelicItem | null;
  onRematch: () => void;
  onLeaveRoom: () => void;
}

export function MpMatchOverOverlay({ result, lastDropRelic, onRematch, onLeaveRoom }: MpMatchOverOverlayProps) {
  const rank = result.newElo !== undefined ? getDuelRankInfo(result.newElo) : null;
  const delta = result.eloDelta ?? 0;

  return (
    <div className="landscape-compact-overlay fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#070a10]/86 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-2xl pixel-panel p-4 sm:p-6 text-center my-auto border-[#fbbf24]">
        <div className="flex items-center justify-center gap-2.5 mb-1.5 sm:mb-2">
          <Trophy className={`h-7 w-7 sm:h-10 sm:w-10 ${result.won ? 'text-[#fde047]' : 'text-[#94a3b8]'}`} />
          <div className="text-left">
            <h2 className={`landscape-compact-title font-pixel text-xl sm:text-3xl ${result.won ? 'text-[#fde047]' : 'text-[#f43f5e]'}`}>
              {result.mode === 'duel_1v1'
                ? result.won
                  ? 'Duel Victory!'
                  : 'Duel Defeat'
                : result.mode === 'team_2v2'
                ? result.won
                  ? 'Team Victory!'
                  : 'Team Defeat'
                : 'Co-op Summary'}
            </h2>
            <p className="text-[11px] sm:text-sm text-[#cbd5e1] leading-tight">
              {result.reason} · Winner: <span className="text-[#fbbf24] font-semibold">{result.winnerName}</span>
            </p>
          </div>
        </div>

        {(result.mode === 'duel_1v1' || result.mode === 'team_2v2') && result.newElo !== undefined && rank && (
          <div className="mt-2 bg-[#121826] border border-[#2f3b58] px-3 py-1.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4" style={{ color: rank.color }} />
              <span className="font-pixel" style={{ color: rank.color }}>{rank.tier}</span>
            </div>
            <div className="font-pixel tabular-nums text-[#f8fafc]">
              {result.newElo} ELO{' '}
              <span className={delta >= 0 ? 'text-[#4ade80]' : 'text-[#f43f5e]'}>
                ({delta >= 0 ? `+${delta}` : delta})
              </span>
            </div>
          </div>
        )}

        <div className="mt-2.5 sm:mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="bg-[#151b28] border border-[#38bdf8]/50 p-2 sm:p-3">
            <div className="text-[10px] text-[#38bdf8] font-semibold truncate">{result.myName}</div>
            {result.mode !== 'coop' && result.myWins !== undefined && (
              <div className="font-pixel text-lg sm:text-xl text-[#fde047] tabular-nums">{result.myWins}</div>
            )}
            <div className="font-pixel text-[11px] text-[#f8fafc] mt-0.5 tabular-nums">{result.myKills} KOs</div>
          </div>
          <div className="bg-[#151b28] border border-[#f43f5e]/50 p-2 sm:p-3">
            <div className="text-[10px] text-[#fda4af] font-semibold truncate">{result.oppName}</div>
            {result.mode !== 'coop' && result.oppWins !== undefined && (
              <div className="font-pixel text-lg sm:text-xl text-[#fda4af] tabular-nums">{result.oppWins}</div>
            )}
            <div className="font-pixel text-[11px] text-[#f8fafc] mt-0.5 tabular-nums">{result.oppKills} KOs</div>
          </div>
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
          <div className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
            <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">Time</div>
            <div className="font-pixel text-[11px] sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">
              {formatTime(result.timeSeconds)}
            </div>
          </div>
          <div className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
            <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">Score</div>
            <div className="font-pixel text-[11px] sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#151b28] border border-[#283247] p-1.5 sm:p-2">
            <div className="text-[9px] sm:text-[10px] text-[#94a3b8]">Gold Earned</div>
            <div className="font-pixel text-[11px] sm:text-sm text-[#fbbf24] tabular-nums mt-0.5">
              +{result.goldEarned}
            </div>
          </div>
        </div>

        {lastDropRelic && (
          <div
            className="mt-2 p-2 border-2 text-left"
            style={{
              backgroundColor: RELIC_RARITY_META[lastDropRelic.rarity].bg,
              borderColor: RELIC_RARITY_META[lastDropRelic.rarity].border,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-pixel">
              <span style={{ color: RELIC_RARITY_META[lastDropRelic.rarity].color }}>
                Spoils · {lastDropRelic.name} ({RELIC_RARITY_META[lastDropRelic.rarity].label})
              </span>
              <span className="text-[#94a3b8] uppercase">{lastDropRelic.slot}</span>
            </div>
            <div className="text-[10px] text-[#cbd5e1] mt-0.5 truncate">
              {lastDropRelic.affixes.map((af) => formatRelicAffix(af, lastDropRelic.level)).join(' · ')}
            </div>
          </div>
        )}

        <div className="mt-3 sm:mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onRematch}
            className="landscape-btn-compact pixel-btn min-h-[42px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-5 py-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Rematch
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="landscape-btn-compact pixel-btn min-h-[42px] bg-[#1e2638] text-[#e2e8f0] text-xs sm:text-sm font-semibold px-4 py-2 cursor-pointer whitespace-nowrap"
          >
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
}

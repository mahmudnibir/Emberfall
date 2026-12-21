import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Crosshair,
  Crown,
  Flame,
  Footprints,
  Gamepad2,
  Globe,
  Heart,
  Lock,
  LogIn,
  LogOut,
  Magnet,
  Maximize2,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Snowflake,
  Sword,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  CampUpgradeDef,
  DifficultyId,
  GameMode,
  HeroClassId,
  HeroSkinId,
  HudSnapshot,
  MetaProgression,
  MultiplayerMatchResult,
  MultiplayerMode,
  MutatorFlags,
  MysteryChoice,
  RoomLobbyState,
  RoomSummary,
  TouchControlMode,
  TouchControlSize,
  UpgradeDef,
} from '../game/types';
import {
  ACHIEVEMENTS,
  CAMP_UPGRADES,
  CAMPAIGN_STAGES,
  countClaimableAchievements,
  DIFFICULTIES,
  FLOOR_THEMES,
  getAchievementValue,
  getCampCost,
  getCampInvestedGold,
  getStageDef,
  getTotalStars,
  HERO_CLASSES,
  HERO_SKINS,
} from '../game/upgrades';
import type { EndlessLeaderboardEntry } from '../firebase';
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
import { SpritePreview } from './SpritePreview';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function UpgradeIcon({ iconKey, color }: { iconKey: UpgradeDef['iconKey']; color: string }) {
  const props = { className: 'h-5 w-5 sm:h-6 sm:w-6', style: { color } };
  switch (iconKey) {
    case 'blade':
      return <Sword {...props} />;
    case 'orbit':
      return <Orbit {...props} />;
    case 'bolt':
      return <Zap {...props} />;
    case 'frost':
      return <Snowflake {...props} />;
    case 'volley':
      return <Crosshair {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'boots':
      return <Footprints {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'crit':
      return <Crosshair {...props} />;
    case 'magnet':
      return <Magnet {...props} />;
    case 'leech':
      return <Heart {...props} />;
  }
}

type HubTab = 'play' | 'levels' | 'heroes' | 'upgrades' | 'ranks' | 'multi' | 'records' | 'controls';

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
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  onRefreshLeaderboard: () => void;
  mpConnected: boolean;
  mpRoom: RoomLobbyState | null;
  mpPlayerId: string;
  mpCountdown: number;
  openRooms: RoomSummary[];
  mpError: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: (mode: MultiplayerMode, mapTheme: number, isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onStartMpMatch: () => void;
  onSelectClass: (id: HeroClassId) => void;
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
  onClaimAchievement: (id: string) => void;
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
  leaderboardLoading,
  leaderboardError,
  onRefreshLeaderboard,
  mpConnected,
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
  onStartMpMatch,
  onSelectClass,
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
  onClaimAchievement,
  onStart,
}: TitleOverlayProps) {
  const [tab, setTab] = useState<HubTab>('play');
  const [playType, setPlayType] = useState<'campaign' | 'endless' | 'duel_1v1' | 'coop'>(() =>
    meta.selectedMode === 'endless' ? 'endless' : 'campaign'
  );
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [mpCreateMode, setMpCreateMode] = useState<MultiplayerMode>('duel_1v1');
  const [mpMapTheme, setMpMapTheme] = useState<number>(1);
  const [mpPublic, setMpPublic] = useState<boolean>(true);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const classIds: HeroClassId[] = ['vanguard', 'arcanist', 'ranger', 'shadowblade', 'paladin', 'pyromancer'];
  const skinIds: HeroSkinId[] = ['classic', 'ember', 'frost', 'royal'];
  const diffIds: DifficultyId[] = ['normal', 'veteran', 'nightmare', 'torment', 'abyssal'];
  const selected = HERO_CLASSES[meta.selectedClass];
  const selectedSkin = HERO_SKINS[meta.selectedSkin];
  const selectedDiff = DIFFICULTIES[meta.difficulty];
  const selectedStage = getStageDef(meta.selectedStage);
  const claimableCount = countClaimableAchievements(meta);
  const investedGold = getCampInvestedGold(meta.campRanks);
  const totalStars = getTotalStars(meta.stageStars);

  const activeMutatorCount =
    (meta.mutators.glassCannon ? 1 : 0) + (meta.mutators.swarmFrenzy ? 1 : 0) + (meta.mutators.turboArena ? 1 : 0);
  const totalRewardMult = Number((selectedDiff.rewardMult * (1 + activeMutatorCount * 0.25)).toFixed(2));

  const navItems: Array<{ id: HubTab; label: string; note?: string }> = [
    { id: 'play', label: 'Play' },
    { id: 'levels', label: 'Levels' },
    { id: 'heroes', label: 'Heroes' },
    { id: 'upgrades', label: 'Upgrades' },
    { id: 'ranks', label: 'Ranks' },
    { id: 'multi', label: '1v1 / Co-op', note: mpRoom ? `(${mpRoom.players.length}/2)` : undefined },
    { id: 'records', label: 'Quests', note: claimableCount > 0 ? `(${claimableCount})` : undefined },
    { id: 'controls', label: 'Controls' },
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
      <header className="landscape-compact-header relative z-40 w-full max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-[#253046]/80">
        <button
          type="button"
          onClick={() => setTab('play')}
          className="font-pixel text-sm sm:text-xl text-[#fbbf24] whitespace-nowrap shrink-0 cursor-pointer"
        >
          EMBERFALL
        </button>

        <nav className="flex items-center gap-0.5 sm:gap-1.5 overflow-x-auto custom-scroll">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  if (item.id === 'ranks') onRefreshLeaderboard();
                  if (item.id === 'multi') onRefreshRooms();
                }}
                className={`min-h-[40px] px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        {/* Right Header Cluster: Stars (lg+), Pixel Coin Gold, and Profile Popover Trigger */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden lg:inline-flex items-center gap-1.5 bg-[#0c101a] border-2 border-[#2a344b] px-2 py-1 font-pixel text-[11px] text-[#fde047] tabular-nums">
            <PixelStar size={14} filled />
            <span>{totalStars}/{CAMPAIGN_STAGES.length * 3}</span>
          </div>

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
      <main className="flex-1 w-full max-w-5xl mx-auto flex flex-col justify-center px-3 sm:px-6 py-4 sm:py-6">
        {tab === 'play' && (
          <div className="flex flex-col items-center justify-center gap-3">
            {authError && !profileOpen && (
              <div className="w-full max-w-3xl bg-[#2a131a] border border-[#f43f5e]/60 px-3 py-1.5 text-[11px] text-[#fecdd3] text-center">
                {authError}
              </div>
            )}

            {/* Clean Centered Play Launcher Card */}
            <div className="landscape-compact-panel w-full max-w-3xl pixel-panel p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
              {/* Hero Showcase Column */}
              <div className="flex flex-row sm:flex-col items-center gap-3 sm:gap-2 shrink-0 sm:w-40">
                <button
                  type="button"
                  onClick={() => setTab('heroes')}
                  className="bg-[#0e121c] border-2 border-[#313c54] hover:border-[#fbbf24] p-2 transition-colors cursor-pointer"
                  title="Customize Hero & Skin"
                >
                  <SpritePreview hero={meta.selectedClass} skin={meta.selectedSkin} active={true} size={92} />
                </button>
                <div className="text-left sm:text-center">
                  <div className="font-pixel text-sm sm:text-base text-[#f8fafc]">{selected.name}</div>
                  <div className="text-[11px] font-medium" style={{ color: selected.accent }}>
                    {selected.role}
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('heroes')}
                    className="mt-0.5 text-[10px] hover:underline cursor-pointer"
                    style={{ color: selectedSkin.accent }}
                  >
                    {selectedSkin.name} · Change
                  </button>
                  <div className="mt-2 hidden sm:flex items-center justify-center gap-2 text-[10px] text-[#94a3b8] tabular-nums">
                    <span>Best F{meta.bestFloor}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#fde047]">
                      <PixelStar size={11} filled />
                      {totalStars}
                    </span>
                  </div>
                </div>
              </div>

              {/* Play Type & Launch Controls */}
              <div className="flex-1 w-full text-left flex flex-col gap-3">
                {/* 4 Play Type Options */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1.5">
                    <span className="font-semibold text-[#cbd5e1]">Play Type</span>
                    {(playType === 'campaign' || playType === 'endless') && (
                      <button
                        type="button"
                        onClick={() => setTab('levels')}
                        className="text-[#fbbf24] hover:underline font-medium cursor-pointer truncate max-w-[210px]"
                      >
                        {playType === 'campaign'
                          ? `Stage ${selectedStage.id}: ${selectedStage.name}`
                          : meta.selectedMap > 0
                          ? FLOOR_THEMES[meta.selectedMap - 1]?.floorName
                          : 'All 8 Tower Maps'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPlayType('campaign');
                        onSelectMode('campaign');
                      }}
                      className={`min-h-[54px] p-2 border-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        playType === 'campaign'
                          ? 'bg-[#22293d] border-[#fbbf24] text-[#fef3c7]'
                          : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel text-[11px]">Campaign</span>
                        <PixelSword size={14} />
                      </div>
                      <span className="text-[10px] opacity-80 truncate">Stage {selectedStage.id}/{CAMPAIGN_STAGES.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlayType('endless');
                        onSelectMode('endless');
                      }}
                      className={`min-h-[54px] p-2 border-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        playType === 'endless'
                          ? 'bg-[#142538] border-[#38bdf8] text-[#e0f2fe]'
                          : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel text-[11px]">Endless</span>
                        <PixelTower size={14} />
                      </div>
                      <span className="text-[10px] opacity-80 truncate">Ranked Climb</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlayType('duel_1v1');
                        setMpCreateMode('duel_1v1');
                      }}
                      className={`min-h-[54px] p-2 border-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        playType === 'duel_1v1'
                          ? 'bg-[#2b1521] border-[#f43f5e] text-[#ffe4e6]'
                          : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel text-[11px]">1v1 Duel</span>
                        <PixelSwords size={14} />
                      </div>
                      <span className="text-[10px] opacity-80 truncate">PvP Arena</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPlayType('coop');
                        setMpCreateMode('coop');
                      }}
                      className={`min-h-[54px] p-2 border-2 flex flex-col justify-between text-left transition-colors cursor-pointer ${
                        playType === 'coop'
                          ? 'bg-[#122926] border-[#10b981] text-[#d1fae5]'
                          : 'bg-[#0e131e] border-[#263046] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-pixel text-[11px]">2P Co-op</span>
                        <PixelShield size={14} />
                      </div>
                      <span className="text-[10px] opacity-80 truncate">Team Survival</span>
                    </button>
                  </div>
                </div>

                {/* Hero & Difficulty Strip */}
                <div className={`grid gap-2 ${playType === 'campaign' || playType === 'endless' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mb-1">
                      <span>Hero</span>
                      <button type="button" onClick={() => setTab('heroes')} className="text-[#fbbf24] hover:underline cursor-pointer">
                        Skins &amp; Stats
                      </button>
                    </div>
                    <div className="grid grid-cols-6 md:grid-cols-3 gap-1 bg-[#0e131e] p-1 border border-[#2a3348]">
                      {classIds.map((id) => {
                        const cls = HERO_CLASSES[id];
                        const active = meta.selectedClass === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onSelectClass(id)}
                            className={`min-h-[34px] text-[10px] font-pixel cursor-pointer truncate px-1 ${
                              active ? 'bg-[#232c42] text-[#fbbf24]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
                            }`}
                            style={active ? { color: cls.accent } : undefined}
                          >
                            {cls.name.slice(0, 5)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(playType === 'campaign' || playType === 'endless') && (
                    <div>
                      <div className="text-[11px] text-[#94a3b8] mb-1 truncate">
                        <span style={{ color: selectedDiff.accent }}>{selectedDiff.name}</span> · {totalRewardMult}× Gold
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
                              title={d.name}
                            >
                              {d.name.slice(0, 4)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Compact Mutators for Solo Runs OR Room Info for Multiplayer */}
                {playType === 'campaign' || playType === 'endless' ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    {mutatorList.map((m) => {
                      const on = meta.mutators[m.key];
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => onToggleMutator(m.key)}
                          className={`min-h-[36px] px-2 py-1 border text-left transition-colors cursor-pointer ${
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
                ) : (
                  <div className="bg-[#0e131e] border border-[#2a3348] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#cbd5e1]">
                      {mpRoom
                        ? `Active Room: ${mpRoom.code} (${mpRoom.players.length}/2)`
                        : playType === 'duel_1v1'
                        ? 'Fight another player live with 5-digit room codes or open lobbies.'
                        : 'Survive endless floors with a friend — stand near fallen ally to revive.'}
                    </span>
                  </div>
                )}

                {/* Primary Launch Row */}
                <div className="flex items-center gap-2 pt-0.5">
                  {playType === 'campaign' || playType === 'endless' ? (
                    <>
                      <button
                        type="button"
                        onClick={onStart}
                        className="pixel-btn min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#11151f] font-pixel text-sm sm:text-base font-bold px-5 py-2.5 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
                        {playType === 'campaign' ? `Play Stage ${selectedStage.id}` : 'Play Endless'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('levels')}
                        className="pixel-btn min-h-[48px] bg-[#1e2638] text-[#e2e8f0] text-xs sm:text-sm font-semibold px-3.5 cursor-pointer whitespace-nowrap"
                      >
                        Stages
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (!mpRoom) {
                            onCreateRoom(playType, mpMapTheme, true);
                          }
                          setTab('multi');
                          onRefreshRooms();
                        }}
                        className={`pixel-btn min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 font-pixel text-xs sm:text-sm font-bold px-5 py-2.5 cursor-pointer whitespace-nowrap ${
                          playType === 'duel_1v1'
                            ? 'bg-[#f43f5e] text-[#fff1f2]'
                            : 'bg-[#10b981] text-[#052e16]'
                        }`}
                      >
                        <Swords className="h-4 w-4" />
                        {mpRoom
                          ? `Open Room (${mpRoom.code})`
                          : playType === 'duel_1v1'
                          ? 'Create 1v1 Room'
                          : 'Create Co-op Room'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('multi');
                          onRefreshRooms();
                        }}
                        className="pixel-btn min-h-[48px] bg-[#1e2638] text-[#e2e8f0] text-xs sm:text-sm font-semibold px-3.5 cursor-pointer whitespace-nowrap"
                      >
                        Join / Browse
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onRequestLandscapeFullscreen}
                    aria-label="Fullscreen landscape mode"
                    className="pixel-btn min-h-[48px] min-w-[48px] inline-flex items-center justify-center bg-[#1e2638] text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'levels' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Citadel Levels ({CAMPAIGN_STAGES.length})</h2>
                <p className="text-xs text-[#cbd5e1] mt-0.5">
                  Clear stages across 8 biomes and 5 arena layouts to unlock the next and earn up to 3 stars.
                </p>
              </div>
              <div className="flex items-center gap-2 font-pixel text-xs text-[#fde047] tabular-nums">
                <PixelStar size={16} filled />
                {totalStars} / {CAMPAIGN_STAGES.length * 3} Stars
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {CAMPAIGN_STAGES.map((stage) => {
                const unlocked = stage.id <= meta.unlockedStage;
                const stars = meta.stageStars[stage.id] ?? 0;
                const active = meta.selectedMode === 'campaign' && meta.selectedStage === stage.id;
                const theme = FLOOR_THEMES[(stage.themeFloor - 1) % FLOOR_THEMES.length];
                return (
                  <button
                    key={stage.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectStage(stage.id)}
                    className={`min-h-[100px] p-2.5 text-left flex flex-col justify-between border-2 transition-all ${
                      !unlocked
                        ? 'bg-[#121622]/75 border-[#222a3c] text-[#64748b] cursor-not-allowed opacity-75'
                        : active
                        ? 'bg-[#1d2538] border-[#fbbf24] shadow-[0_0_14px_rgba(245,158,11,0.2)] cursor-pointer'
                        : 'bg-[#151b29] border-[#2e3850] hover:border-[#4d5e82] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-pixel text-xs ${active ? 'text-[#fbbf24]' : 'text-[#f8fafc]'}`}>
                        {stage.id}
                      </span>
                      {unlocked ? <StarRow earned={stars} size={11} /> : <Lock className="h-3 w-3" />}
                    </div>
                    <div className="my-1">
                      <div className="text-[11px] font-semibold leading-tight text-[#e2e8f0] line-clamp-2">
                        {stage.name}
                      </div>
                      <div className="text-[9px] mt-0.5 truncate" style={{ color: unlocked ? theme.accent : '#64748b' }}>
                        {stage.subtitle}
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
                <span className="text-[11px] text-[#94a3b8]">Pick a starting map or cycle all 8 arenas</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-1.5">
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
                      title={theme.floorName}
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
                Play Stage {selectedStage.id}
              </button>
            </div>
          </div>
        )}

        {tab === 'heroes' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Heroes & Skins</h2>
                <p className="text-xs sm:text-sm text-[#cbd5e1] mt-0.5">
                  6 distinct hero classes with unlockable armor skins
                </p>
              </div>
              <div className="flex items-center gap-1.5 font-pixel text-sm text-[#fbbf24] tabular-nums">
                <PixelCoin size={18} />
                {meta.gold.toLocaleString()}
              </div>
            </div>

            {/* Hero Skin Armory Selector */}
            <div className="pixel-panel p-3 sm:p-4">
              <div className="text-xs font-pixel text-[#e2e8f0] mb-2">Hero Skins</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {skinIds.map((skinId) => {
                  const skin = HERO_SKINS[skinId];
                  const unlocked = meta.unlockedSkins.includes(skinId);
                  const equipped = meta.selectedSkin === skinId;
                  const canAfford = meta.gold >= skin.cost;

                  return (
                    <div
                      key={skinId}
                      className={`p-2.5 border-2 flex flex-col justify-between gap-2 ${
                        equipped ? 'bg-[#1c2438] border-[#fbbf24]' : 'bg-[#131824] border-[#283247]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="bg-[#0e121c] border border-[#2b354b] p-0.5 shrink-0">
                          <SpritePreview hero={meta.selectedClass} skin={skinId} active={true} size={40} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: skin.accent }}>
                            {skin.name}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] line-clamp-1">{skin.tagline}</div>
                        </div>
                      </div>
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
                const isSelected = meta.selectedClass === id;
                return (
                  <div
                    key={id}
                    className={`pixel-panel p-4 flex flex-col gap-3 border-2 ${
                      isSelected ? 'border-[#fbbf24]' : 'border-[#2c364d]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-[#0e121c] border border-[#2b354b] p-1">
                        <SpritePreview hero={id} skin={meta.selectedSkin} active={true} size={62} />
                      </div>
                      <div>
                        <div className="font-pixel text-sm sm:text-base text-[#f8fafc]">{cls.name}</div>
                        <div className="text-xs font-medium" style={{ color: cls.accent }}>
                          {cls.role}
                        </div>
                        <div className="text-[11px] text-[#94a3b8] tabular-nums">
                          Best Stage {meta.classBestFloor[id] ?? 1}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <StatBar label="HP" value={cls.maxHp} max={160} color="#10b981" />
                      <StatBar label="Damage" value={cls.damage} max={30} color="#f87171" />
                      <StatBar label="Speed" value={cls.moveSpeed} max={200} color="#38bdf8" />
                      <StatBar label="Crit %" value={Math.round(cls.critChance * 100)} max={35} color="#fbbf24" />
                      <StatBar label="Armor" value={cls.armor} max={5} color="#94a3b8" />
                    </div>

                    <div className="pt-2 border-t border-[#263044] text-[11px] text-[#cbd5e1] space-y-0.5">
                      <div><span className="text-[#94a3b8]">Weapon:</span> {cls.weaponName}</div>
                      <div><span className="text-[#94a3b8]">Skill:</span> <span style={{ color: cls.accent }}>{cls.skillName}</span></div>
                    </div>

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
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Endless Tower Leaderboard</h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  Top personal-best Endless Tower climbs synced with Google Accounts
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

            {!authUser && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141b2b] border border-[#38bdf8]/40 px-3.5 py-2.5 text-xs">
                <span className="text-[#cbd5e1]">
                  Playing as Guest ({guestName || 'Wanderer'}). Sign in with Google to post your Endless runs globally.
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

            {leaderboardLoading && leaderboard.length === 0 ? (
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
            )}
          </div>
        )}

        {tab === 'multi' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Multiplayer &amp; 1v1 Arena</h2>
                <p className="text-xs text-[#cbd5e1] mt-0.5">
                  Battle live in 1v1 Duels or team up in 2-Player Co-op Survival — works with Google or Guest accounts
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                {mpConnected ? (
                  <>
                    <Wifi className="h-4 w-4 text-[#4ade80]" />
                    <span className="text-[#4ade80]">Arena Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-[#94a3b8]" />
                    <span className="text-[#94a3b8]">Connecting on room join</span>
                  </>
                )}
              </div>
            </div>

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
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMpCreateMode('duel_1v1')}
                        className={`min-h-[48px] p-2.5 border-2 text-left cursor-pointer ${
                          mpCreateMode === 'duel_1v1'
                            ? 'bg-[#2a1822] border-[#f43f5e] text-[#ffe4e6]'
                            : 'bg-[#121723] border-[#29344b] text-[#94a3b8]'
                        }`}
                      >
                        <div className="font-pixel text-xs">1v1 Duel</div>
                        <div className="text-[10px] opacity-85 mt-0.5">PvP Arena Combat</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMpCreateMode('coop')}
                        className={`min-h-[48px] p-2.5 border-2 text-left cursor-pointer ${
                          mpCreateMode === 'coop'
                            ? 'bg-[#152836] border-[#38bdf8] text-[#e0f2fe]'
                            : 'bg-[#121723] border-[#29344b] text-[#94a3b8]'
                        }`}
                      >
                        <div className="font-pixel text-xs">2P Co-op</div>
                        <div className="text-[10px] opacity-85 mt-0.5">Shared Survival + Revive</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-[#94a3b8] mb-1.5">Arena Map</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {FLOOR_THEMES.map((theme, idx) => {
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

                  <div className="flex items-center justify-between bg-[#121723] border border-[#273147] px-3 py-2 text-xs">
                    <span className="text-[#cbd5e1] inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-[#38bdf8]" />
                      Room Visibility
                    </span>
                    <button
                      type="button"
                      onClick={() => setMpPublic((v) => !v)}
                      className="min-h-[32px] px-2.5 bg-[#1e2638] border border-[#34415e] text-[#f8fafc] font-semibold cursor-pointer"
                    >
                      {mpPublic ? 'Public (Listed)' : 'Private (Code Only)'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onCreateRoom(mpCreateMode, mpMapTheme, mpPublic)}
                    className="pixel-btn min-h-[46px] mt-auto bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold cursor-pointer"
                  >
                    Create {mpCreateMode === 'duel_1v1' ? '1v1 Duel Room' : 'Co-op Room'}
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
                                      : 'bg-[#122b3d] text-[#7dd3fc]'
                                  }`}
                                >
                                  {rm.mode === 'duel_1v1' ? '1v1 Duel' : 'Co-op'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#cbd5e1] truncate mt-0.5">
                                Host: {rm.hostName} · {theme.floorName}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJoinRoom(rm.code)}
                              className="pixel-btn min-h-[38px] px-3 bg-[#10b981] text-[#052e16] font-pixel text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              Join ({rm.playerCount}/2)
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
                        {mpRoom.mode === 'duel_1v1' ? '1v1 Duel Arena' : '2-Player Co-op Survival'}
                      </div>
                      <div className="text-[11px] text-[#94a3b8]">
                        Map: {FLOOR_THEMES[(mpRoom.mapTheme - 1) % FLOOR_THEMES.length].floorName}
                      </div>
                    </div>
                  </div>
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

                {/* 2 Player Slots */}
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

                {/* Quick Hero Picker inside Lobby */}
                <div>
                  <div className="text-[11px] text-[#94a3b8] mb-1.5">Select Your Hero for This Match</div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {classIds.map((id) => {
                      const cls = HERO_CLASSES[id];
                      const active = meta.selectedClass === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectClass(id)}
                          className={`min-h-[38px] px-2 text-[10px] font-pixel border cursor-pointer truncate ${
                            active
                              ? 'bg-[#232c42] border-[#fbbf24] text-[#fbbf24]'
                              : 'bg-[#111623] border-[#273147] text-[#94a3b8] hover:text-[#f8fafc]'
                          }`}
                          style={active ? { color: cls.accent } : undefined}
                        >
                          {cls.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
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

                  {mpRoom.hostId === mpPlayerId && (
                    <button
                      type="button"
                      disabled={mpRoom.players.length < 2 || mpRoom.status === 'countdown'}
                      onClick={onStartMpMatch}
                      className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold px-6 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Start Match
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'upgrades' && (
          <div className="pixel-panel p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Camp Upgrades</h2>
                <p className="text-xs text-[#94a3b8] mt-0.5">Permanent bonuses kept across every stage and hero</p>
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
          </div>
        )}

        {tab === 'records' && (
          <div className="flex flex-col gap-4">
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
                <h2 className="font-pixel text-lg sm:text-xl text-[#fbbf24]">Quests</h2>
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
              <ul className="space-y-2 text-xs text-[#cbd5e1] leading-relaxed">
                <li><span className="text-[#f8fafc] font-semibold">Move:</span> WASD / Arrow keys, or mobile Joystick / D-Pad</li>
                <li><span className="text-[#f8fafc] font-semibold">Attack:</span> Auto-attacks nearest foe, or tap <span className="text-[#fbbf24]">ATK</span> on mobile for burst strikes</li>
                <li><span className="text-[#f8fafc] font-semibold">Dash [Space]:</span> Fast dodge with brief invulnerability frames</li>
                <li><span className="text-[#f8fafc] font-semibold">Skills [E / Q / F / C]:</span> Signature (E), Arc Nova (Q), Aegis Pulse (F), and Frost Wrath (C)</li>
                <li><span className="text-[#f8fafc] font-semibold">Skill Drafts [U]:</span> Level-ups &amp; kills bank Skill Drafts without interrupting combat — tap Draft whenever ready</li>
                <li><span className="text-[#f8fafc] font-semibold">Mystery Boxes:</span> Touch glowing purple chests in the arena to pick 1 of 3 combat blessings</li>
                <li><span className="text-[#f8fafc] font-semibold">Stage Stars:</span> Clear stage (1★) · 50%+ HP left (2★) · Beat par time or 15x combo (3★)</li>
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

interface LevelUpOverlayProps {
  level: number;
  reason?: 'level' | 'slays';
  choices: Array<{ def: UpgradeDef; nextLevel: number }>;
  rerollsLeft: number;
  onSelect: (index: number) => void;
  onReroll: () => void;
}

export function LevelUpOverlay({ level, reason = 'level', choices, rerollsLeft, onSelect, onReroll }: LevelUpOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/82 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-3xl pixel-panel p-4 sm:p-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-5">
          <div>
            <h2 className="font-pixel text-xl sm:text-3xl text-[#fbbf24]">
              {reason === 'slays' ? 'Skill Draft!' : `Level ${level}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#cbd5e1]">
              {reason === 'slays' ? 'Elimination bonus — pick one upgrade' : 'Pick one upgrade'}
            </p>
          </div>
          <button
            type="button"
            disabled={rerollsLeft <= 0}
            onClick={onReroll}
            className={`pixel-btn min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-pixel tabular-nums whitespace-nowrap ${
              rerollsLeft > 0
                ? 'bg-[#222c42] text-[#f8fafc] cursor-pointer hover:bg-[#2c3854]'
                : 'bg-[#171c28] text-[#64748b] cursor-not-allowed opacity-70'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reroll ({rerollsLeft})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {choices.map(({ def, nextLevel }, idx) => (
            <button
              key={def.id}
              type="button"
              onClick={() => onSelect(idx)}
              className="group min-h-[48px] flex sm:flex-col justify-between items-center sm:items-stretch gap-3 text-left p-3 sm:p-4 bg-[#1a2030] border-2 border-[#303b54] hover:border-[#fbbf24] hover:bg-[#222b40] transition-all cursor-pointer"
            >
              <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-0 flex-1">
                <div className="flex items-center justify-between sm:w-full gap-2 sm:mb-2">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 flex items-center justify-center bg-[#0f1420] border border-[#2c364d] shrink-0">
                    <UpgradeIcon iconKey={def.iconKey} color={def.accent} />
                  </div>
                  <span className="hidden sm:inline font-mono text-xs text-[#94a3b8] tabular-nums">
                    [{idx + 1}] Lv {nextLevel}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-pixel text-xs sm:text-sm text-[#f8fafc]">{def.name}</div>
                  <div className="text-[11px] font-medium capitalize" style={{ color: def.accent }}>
                    {def.kind} · Lv {nextLevel}
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#cbd5e1] mt-1 leading-snug">{def.description(nextLevel)}</p>
                </div>
              </div>
              <div className="sm:mt-3 sm:pt-2 sm:border-t sm:border-[#2a3348] text-xs font-semibold text-[#fbbf24] shrink-0">
                Pick
              </div>
            </button>
          ))}
        </div>
      </div>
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/82 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-3xl pixel-panel border-[#c084fc] p-4 sm:p-6 my-auto">
        <div className="mb-3 sm:mb-5">
          <h2 className="font-pixel text-xl sm:text-3xl text-[#e879f9]">Mystery Chest</h2>
          <p className="text-xs sm:text-sm text-[#cbd5e1]">
            Choose 1 battle blessing to aid your fight
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {choices.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(idx)}
              className="group min-h-[48px] flex sm:flex-col justify-between items-center sm:items-stretch gap-3 text-left p-3 sm:p-4 bg-[#1a1830] border-2 border-[#433366] hover:border-[#e879f9] hover:bg-[#241f3f] transition-all cursor-pointer"
            >
              <div className="flex sm:flex-col items-center sm:items-start gap-3 sm:gap-0 flex-1">
                <div className="flex items-center justify-between sm:w-full gap-2 sm:mb-2">
                  <div className="h-10 w-10 flex items-center justify-center bg-[#0f0e1c] border border-[#3d2e5c] shrink-0">
                    <MysteryIcon icon={c.icon} color={c.accent} />
                  </div>
                  <span className="hidden sm:inline font-mono text-xs text-[#a78bfa] tabular-nums">
                    [{idx + 1}]
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-pixel text-xs sm:text-sm text-[#f8fafc]">{c.title}</div>
                  <p className="text-[11px] sm:text-xs text-[#cbd5e1] mt-1 leading-snug">{c.subtitle}</p>
                </div>
              </div>
              <div className="sm:mt-3 sm:pt-2 sm:border-t sm:border-[#342850] text-xs font-semibold text-[#e879f9] shrink-0">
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/84 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="w-full max-w-2xl pixel-panel p-4 sm:p-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-pixel text-xl sm:text-2xl text-[#fbbf24]">Camp Upgrades</h2>
            <p className="text-xs text-[#94a3b8]">Permanent bonuses kept across every run</p>
          </div>
          <div className="flex items-center gap-2.5">
            {investedGold > 0 && (
              <button
                type="button"
                onClick={onRefund}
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
                className="flex items-center justify-between gap-3 p-3 bg-[#181f2e] border border-[#2d374e]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-xs sm:text-sm text-[#f8fafc]">{def.name}</span>
                    <span className="text-xs text-[#94a3b8] tabular-nums">{rank}/{def.maxRank}</span>
                  </div>
                  <p className="text-[11px] text-[#cbd5e1] mt-0.5">{def.perRankLabel} · {def.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(def.id)}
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

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pixel-btn min-h-[44px] bg-[#1f2738] text-[#e2e8f0] text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Main Menu
          </button>
          <button
            type="button"
            onClick={onStart}
            className="pixel-btn min-h-[44px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/78 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-lg pixel-panel p-4 sm:p-6 flex flex-col gap-3.5 my-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#fbbf24]">
            <Pause className="h-5 w-5" />
            <h2 className="font-pixel text-xl sm:text-2xl">Paused</h2>
          </div>
          <div className="text-xs font-semibold truncate" style={{ color: diff.accent }}>
            {hero.name} · {diff.name}
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
          {[
            { label: 'DMG', value: hud.stats.damage },
            { label: 'SPD', value: hud.stats.moveSpeed },
            { label: 'Crit', value: `${hud.stats.critChance}%` },
            { label: 'ARM', value: hud.stats.armor },
            { label: 'Atk/s', value: hud.stats.attackSpeed },
            { label: 'Mag', value: hud.stats.magnetRadius },
          ].map((s) => (
            <div key={s.label} className="bg-[#151b28] border border-[#283247] p-2">
              <div className="text-[10px] text-[#94a3b8]">{s.label}</div>
              <div className="font-mono text-xs sm:text-sm font-bold text-[#f8fafc] tabular-nums">{s.value}</div>
            </div>
          ))}
        </div>

        {/* Quick Mobile Control Toggles inside Pause */}
        <div className="flex flex-wrap items-center gap-2 bg-[#151b28] border border-[#283247] p-2.5 text-xs">
          <span className="text-[#94a3b8] mr-auto">Touch Controls</span>
          <button
            type="button"
            onClick={() => onSetTouchMode(hud.touchMode === 'joystick' ? 'dpad' : 'joystick')}
            className="min-h-[38px] px-3 bg-[#1e2638] border border-[#35415c] text-[#f8fafc] font-semibold cursor-pointer"
          >
            {hud.touchMode === 'joystick' ? 'Joystick' : 'D-Pad'}
          </button>
          <button
            type="button"
            onClick={onToggleForceTouch}
            className={`min-h-[38px] px-3 border font-semibold cursor-pointer ${
              hud.forceTouchControls
                ? 'bg-[#10b981] border-[#34d399] text-[#052e16]'
                : 'bg-[#1e2638] border-[#35415c] text-[#cbd5e1]'
            }`}
          >
            {hud.forceTouchControls ? 'Always On' : 'Auto'}
          </button>
        </div>

        {hud.activeUpgrades.length > 0 && (
          <div className="bg-[#151b28] border border-[#283247] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[#94a3b8] mb-1">
              <Swords className="h-3.5 w-3.5" />
              Active Build
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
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
            className="pixel-btn min-h-[46px] bg-[#f59e0b] text-[#11151f] font-pixel text-xs sm:text-sm font-bold cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="pixel-btn min-h-[46px] bg-[#222a3d] text-[#f8fafc] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="pixel-btn min-h-[46px] bg-[#19202f] text-[#cbd5e1] font-semibold text-xs sm:text-sm cursor-pointer"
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
  const hasNext = hud.stageNumber < CAMPAIGN_STAGES.length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/85 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-lg pixel-panel p-5 sm:p-6 text-center my-auto border-[#fbbf24]">
        <div className="flex justify-center mb-2">
          <StarRow earned={hud.stageStarsEarned} size={32} />
        </div>
        <h2 className="font-pixel text-2xl sm:text-3xl text-[#fde047]">Stage {hud.stageNumber} Clear!</h2>
        <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1">{hud.stageName}</p>
        {hud.nextStageUnlocked && (
          <div className="mt-1.5 text-xs font-pixel text-[#4ade80]">
            Stage {hud.stageNumber + 1} Unlocked
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            { label: 'Bonus Gold', value: `+${hud.stageBonusGold}` },
            { label: 'Score', value: hud.score.toLocaleString() },
            { label: 'Time', value: formatTime(hud.timeSeconds) },
            { label: 'Kills', value: hud.kills },
            { label: 'Combo', value: `${hud.bestRunCombo}x` },
            { label: 'Bank Gold', value: meta.gold.toLocaleString() },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-2">
              <div className="text-[10px] text-[#94a3b8]">{stat.label}</div>
              <div className="font-pixel text-xs sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {hasNext ? (
            <button
              type="button"
              onClick={onNextStage}
              className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
            >
              Stage {hud.stageNumber + 1}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onTitle}
              className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#10b981] text-[#052e16] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
            >
              <Trophy className="h-4 w-4" />
              Victory!
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="pixel-btn min-h-[46px] bg-[#20283b] text-[#f8fafc] text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="pixel-btn min-h-[46px] bg-[#1e2638] text-[#fbbf24] text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Upgrades
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#283247]">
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/85 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-lg pixel-panel p-5 sm:p-6 text-center my-auto">
        <div className="flex justify-center mb-2">
          <div className="bg-[#0e121b] border border-[#2c364d] px-3 pt-1">
            <SpritePreview hero={hud.heroClass} skin={hud.heroSkin} active={false} size={56} />
          </div>
        </div>

        <h2 className="font-pixel text-2xl sm:text-3xl text-[#f43f5e]">Run Ended</h2>
        <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1">
          {hud.lastRunCause} · <span style={{ color: diff.accent }}>{diff.name}</span>
        </p>

        {(hud.isNewBestScore || hud.isNewBestFloor) && (
          <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-pixel text-[#fde047]">
            <Trophy className="h-4 w-4" />
            {hud.isNewBestFloor ? `New Best: ${hud.floor}` : `New Best Score: ${hud.score.toLocaleString()}`}
          </div>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            { label: hud.gameMode === 'campaign' ? 'Stage' : 'Floor', value: `${hud.floor}` },
            { label: 'Score', value: hud.score.toLocaleString() },
            { label: 'Kills', value: hud.kills.toLocaleString() },
            { label: 'Best Combo', value: `${hud.bestRunCombo}x` },
            { label: 'Time', value: formatTime(hud.timeSeconds) },
            { label: 'Gold', value: `+${hud.gold}` },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-2">
              <div className="text-[10px] text-[#94a3b8]">{stat.label}</div>
              <div className="font-pixel text-xs sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="pixel-btn min-h-[46px] inline-flex items-center gap-1.5 bg-[#20283b] text-[#f8fafc] text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <PixelCoin size={16} />
            Upgrades ({meta.gold})
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="pixel-btn min-h-[46px] bg-[#181f2e] text-[#cbd5e1] text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Menu
          </button>
        </div>

        <div className="mt-4 pt-3 border-t border-[#283247]">
          <p className="text-xs text-[#94a3b8] mb-2">Share your run</p>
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
  onRematch: () => void;
  onLeaveRoom: () => void;
}

export function MpMatchOverOverlay({ result, onRematch, onLeaveRoom }: MpMatchOverOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a10]/86 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="landscape-compact-panel w-full max-w-lg pixel-panel p-5 sm:p-6 text-center my-auto border-[#fbbf24]">
        <div className="flex justify-center mb-2">
          <Trophy className={`h-10 w-10 ${result.won ? 'text-[#fde047]' : 'text-[#94a3b8]'}`} />
        </div>

        <h2 className={`font-pixel text-2xl sm:text-3xl ${result.won ? 'text-[#fde047]' : 'text-[#f43f5e]'}`}>
          {result.mode === 'duel_1v1' ? (result.won ? 'Duel Victory!' : 'Duel Defeat') : 'Co-op Summary'}
        </h2>
        <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1">
          {result.reason} · Winner: <span className="text-[#fbbf24] font-semibold">{result.winnerName}</span>
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-center">
          <div className="bg-[#151b28] border border-[#38bdf8]/50 p-3">
            <div className="text-[11px] text-[#38bdf8] font-semibold truncate">{result.myName} (You)</div>
            <div className="font-pixel text-sm text-[#f8fafc] mt-1 tabular-nums">{result.myKills} Kills</div>
          </div>
          <div className="bg-[#151b28] border border-[#f43f5e]/50 p-3">
            <div className="text-[11px] text-[#fda4af] font-semibold truncate">{result.oppName}</div>
            <div className="font-pixel text-sm text-[#f8fafc] mt-1 tabular-nums">{result.oppKills} Kills</div>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
          <div className="bg-[#151b28] border border-[#283247] p-2">
            <div className="text-[10px] text-[#94a3b8]">Time</div>
            <div className="font-pixel text-xs sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">
              {formatTime(result.timeSeconds)}
            </div>
          </div>
          <div className="bg-[#151b28] border border-[#283247] p-2">
            <div className="text-[10px] text-[#94a3b8]">Score</div>
            <div className="font-pixel text-xs sm:text-sm text-[#f8fafc] tabular-nums mt-0.5">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#151b28] border border-[#283247] p-2">
            <div className="text-[10px] text-[#94a3b8]">Gold Earned</div>
            <div className="font-pixel text-xs sm:text-sm text-[#fbbf24] tabular-nums mt-0.5">
              +{result.goldEarned}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="pixel-btn min-h-[46px] inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Rematch
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="pixel-btn min-h-[46px] bg-[#1e2638] text-[#e2e8f0] text-xs sm:text-sm font-semibold px-5 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
}

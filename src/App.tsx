import { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Flame,
  Map as MapIcon,
  Maximize2,
  Pause,
  RotateCw,
  Skull,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GameEngine } from './game/engine';
import {
  CampUpgradeDef,
  DifficultyId,
  GameMode,
  HeroClassId,
  HeroSkinId,
  HudSnapshot,
  MetaProgression,
  MutatorFlags,
  TouchControlMode,
  TouchControlSize,
} from './game/types';
import { loadMeta } from './game/upgrades';
import {
  CampShrineOverlay,
  GameOverOverlay,
  LevelUpOverlay,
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
  MobileControls,
} from './components/MobileControls';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [meta, setMeta] = useState<MetaProgression>(() => loadMeta());
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);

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
          mutators: { ...m.mutators },
          campRanks: { ...m.campRanks },
          classBestFloor: { ...m.classBestFloor },
          stageStars: { ...m.stageStars },
          claimedAchievements: [...m.claimedAchievements],
        });
      }
    });
    engineRef.current = engine;
    const initialMeta = engine.getMeta();
    setMeta({
      ...initialMeta,
      unlockedSkins: [...initialMeta.unlockedSkins],
      mutators: { ...initialMeta.mutators },
      campRanks: { ...initialMeta.campRanks },
      classBestFloor: { ...initialMeta.classBestFloor },
      stageStars: { ...initialMeta.stageStars },
      claimedAchievements: [...initialMeta.claimedAchievements],
    });
    engine.start();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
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
      if (snap.getState() === 'LEVEL_UP') {
        if (k === '1' || k === '2' || k === '3') {
          snap.selectUpgrade(Number(k) - 1);
          return;
        }
        if (k === 'r') {
          snap.rerollUpgrades();
          return;
        }
      }
      if (snap.getState() === 'MYSTERY_BOX') {
        if (k === '1' || k === '2' || k === '3') {
          snap.selectMysteryChoice(Number(k) - 1);
          return;
        }
      }
      if (snap.getState() === 'PLAYING' && k === 'u') {
        snap.openPendingDraft();
        return;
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
      ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].forEach((k) =>
        engineRef.current?.setKey(k, false)
      );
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
  const handleReturnTitle = () => engineRef.current?.returnToTitle();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleToggleMinimap = () => engineRef.current?.toggleMinimap();
  const handleSelectUpgrade = (idx: number) => engineRef.current?.selectUpgrade(idx);
  const handleOpenPendingDraft = () => engineRef.current?.openPendingDraft();
  const handleSelectMystery = (idx: number) => engineRef.current?.selectMysteryChoice(idx);
  const handleReroll = () => engineRef.current?.rerollUpgrades();

  const showActiveHud =
    hud && (hud.state === 'PLAYING' || hud.state === 'PAUSED' || hud.state === 'LEVEL_UP' || hud.state === 'MYSTERY_BOX');
  const showMobileControls = Boolean(hud && hud.state === 'PLAYING' && (isTouchDevice || hud.forceTouchControls));
  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)) : 0;
  const slayPct = hud ? Math.max(0, Math.min(100, (hud.slayDraftCount / Math.max(1, hud.slayDraftTarget)) * 100)) : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1118]">
      {/* Full-viewport crisp pixel game canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixelated"
        onMouseMove={(e) => engineRef.current?.setMouseClient(e.clientX, e.clientY)}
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
        <div className="pointer-events-none fixed inset-x-0 top-0 z-10 safe-area-hud flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            {/* Left: HP, XP & Active Buff */}
            <div className="w-36 sm:w-52 flex flex-col gap-1 bg-[#0e131e]/86 border border-[#2b3449] p-1.5 sm:p-2">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold tabular-nums">
                <span className="text-[#f8fafc]">HP {hud.hp}/{hud.maxHp}</span>
                <span className="font-pixel text-[#fbbf24]">Lv {hud.level}</span>
              </div>
              <div className="h-2 sm:h-2.5 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-100 ${hpPct < 30 ? 'bg-[#f43f5e]' : 'bg-[#10b981]'}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <div className="h-1.5 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-[width] duration-100"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-[#fde047] tabular-nums leading-none pt-0.5">
                <span className="whitespace-nowrap">Skill Draft</span>
                <span>{hud.slayDraftCount}/{hud.slayDraftTarget}</span>
              </div>
              <div className="h-1 w-full bg-[#1f2636] overflow-hidden">
                <div
                  className="h-full bg-[#fbbf24] transition-[width] duration-100"
                  style={{ width: `${slayPct}%` }}
                />
              </div>
              {hud.pendingDrafts > 0 && (
                <button
                  type="button"
                  onClick={handleOpenPendingDraft}
                  className="pointer-events-auto mt-0.5 min-h-[34px] w-full px-2.5 py-1 bg-gradient-to-b from-[#f59e0b] to-[#b45309] border border-[#fde047] border-b-[3px] border-b-[#78350f] text-[#11151f] font-pixel text-[9px] sm:text-[10px] font-bold flex items-center justify-between cursor-pointer active:translate-y-[1px]"
                >
                  <span>Draft Skill (+{hud.pendingDrafts})</span>
                  <span className="hidden sm:inline font-mono text-[9px]">[U]</span>
                </button>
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

            {/* Center: Stage / Floor & Progress */}
            <div className="flex flex-col items-center gap-0.5 sm:gap-1 bg-[#0e131e]/86 border border-[#2b3449] px-2.5 sm:px-4 py-1.5 sm:py-2 min-w-[120px] sm:min-w-[220px]">
              <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-pixel whitespace-nowrap">
                <span className="text-[#fbbf24]">
                  {hud.gameMode === 'campaign' ? `Stage ${hud.stageNumber}` : `Floor ${hud.floor}`}
                </span>
                <span className="hidden md:inline text-[#475569]" aria-hidden="true">·</span>
                <span className="hidden md:inline text-[#e2e8f0] font-sans font-semibold truncate max-w-[160px]">
                  {hud.gameMode === 'campaign' ? hud.stageName : hud.floorName}
                </span>
              </div>
              {hud.altarPhase === 'charging' && (
                <div className="w-full h-1.5 bg-[#1f2636] mt-0.5 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-[width] duration-150"
                    style={{ width: `${Math.round(hud.floorProgress * 100)}%` }}
                  />
                </div>
              )}
              {hud.altarPhase === 'portal' && (
                <div className="text-[10px] font-pixel text-[#fde047] whitespace-nowrap">▲ Stairs Open</div>
              )}
              {hud.altarPhase === 'boss' && (
                <div className="text-[10px] font-pixel text-[#fb7185] whitespace-nowrap">Warden Active</div>
              )}
            </div>

            {/* Right: Counters, Fullscreen, Minimap, Mute, Pause (44px tap targets on touch!) */}
            <div className="pointer-events-auto flex items-center gap-1 bg-[#0e131e]/86 border border-[#2b3449] px-1.5 sm:px-2.5 py-1">
              <div className="hidden lg:flex items-center gap-3 text-xs tabular-nums mr-1.5">
                <span className="inline-flex items-center gap-1 text-[#fbbf24]">
                  <Coins className="h-3.5 w-3.5" />
                  {hud.gold}
                </span>
                <span className="inline-flex items-center gap-1 text-[#e2e8f0]">
                  <Skull className="h-3.5 w-3.5 text-[#94a3b8]" />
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
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label="Pause game"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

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

      {/* Dramatic Stage / Floor Banner */}
      {hud && hud.state === 'PLAYING' && hud.floorBanner && (
        <div
          className="pointer-events-none fixed inset-x-0 top-20 sm:top-24 z-10 flex flex-col items-center justify-center transition-opacity duration-300"
          style={{ opacity: hud.floorBanner.alpha }}
        >
          <div className="font-pixel text-lg sm:text-3xl text-[#fbbf24] drop-shadow-[0_3px_0_#090b10]">
            {hud.gameMode === 'campaign' ? `Stage ${hud.floorBanner.floor}` : `Floor ${hud.floorBanner.floor}`}
          </div>
          <div className="text-xs sm:text-sm font-semibold text-[#e2e8f0] drop-shadow-[0_2px_0_#090b10]">
            {hud.floorBanner.name}
          </div>
        </div>
      )}

      {/* Compact Milestone / Shrine Toast */}
      {hud && hud.state === 'PLAYING' && hud.toast && (
        <div
          key={hud.toast.id}
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 bg-[#0e131e]/92 border-2 px-3.5 py-1.5 text-center shadow-lg ${
            showMobileControls ? 'top-[76px]' : 'bottom-20'
          }`}
          style={{ borderColor: hud.toast.color }}
        >
          <div className="font-pixel text-[11px] sm:text-xs" style={{ color: hud.toast.color }}>
            {hud.toast.title}
          </div>
          <div className="text-[10px] sm:text-[11px] text-[#e2e8f0]">{hud.toast.subtitle}</div>
        </div>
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
                  : b.kind === 'mystery'
                  ? '#e879f9'
                  : b.kind === 'chest'
                  ? '#fbbf24'
                  : '#38bdf8';
              const sz = b.kind === 'boss' ? 7 : b.kind === 'player' || b.kind === 'altar' || b.kind === 'mystery' ? 5 : 4;
              return (
                <span
                  key={`${b.kind}-${i}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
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

      {/* Desktop Bottom Multi-Skill Action Bar (hidden when mobile touch controls are active so nothing overlaps) */}
      {hud && hud.state === 'PLAYING' && !showMobileControls && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2 bg-[#090d16]/92 border-2 border-[#2b3449] border-b-4 border-b-[#04060b] px-2.5 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.65)]">
          {/* Dash [Space] */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerDash()}
            className={`pointer-events-auto relative overflow-hidden flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
              hud.dashReadyRatio >= 0.999
                ? 'bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] border-[#93c5fd] border-b-[#0f172a] text-[#eff6ff]'
                : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
            }`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#60a5fa]/30 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }}
            />
            <DashEmblem className="relative h-4 w-4 shrink-0" />
            <span className="relative font-semibold whitespace-nowrap">Dash</span>
            <span className="relative font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">Space</span>
          </button>

          {/* Hero Signature Skill [E] */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerSkill()}
            className={`pointer-events-auto relative overflow-hidden flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
              hud.skillReadyRatio >= 0.999
                ? 'bg-gradient-to-b from-[#d97706] to-[#78350f] border-[#fde047] border-b-[#451a03] text-[#fef3c7]'
                : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
            }`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#f59e0b]/30 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.skillReadyRatio * 100)}%` }}
            />
            <HeroSkillEmblem className="relative h-4 w-4 shrink-0" />
            <span className="relative font-semibold whitespace-nowrap">{hud.skillName}</span>
            <span className="relative font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">E</span>
          </button>

          {/* Arc Nova [Q] */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerSkill2()}
            className={`pointer-events-auto relative overflow-hidden flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
              hud.skill2ReadyRatio >= 0.999
                ? 'bg-gradient-to-b from-[#0284c7] to-[#0c4a6e] border-[#7dd3fc] border-b-[#082f49] text-[#e0f2fe]'
                : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
            }`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#38bdf8]/30 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.skill2ReadyRatio * 100)}%` }}
            />
            <ArcNovaEmblem className="relative h-4 w-4 shrink-0" />
            <span className="relative font-semibold whitespace-nowrap">{hud.skill2Name}</span>
            <span className="relative font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">Q</span>
          </button>

          {/* Aegis Pulse [F] */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerSkill3()}
            className={`pointer-events-auto relative overflow-hidden flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
              hud.skill3ReadyRatio >= 0.999
                ? 'bg-gradient-to-b from-[#059669] to-[#064e3b] border-[#6ee7b7] border-b-[#022c22] text-[#d1fae5]'
                : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
            }`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#34d399]/30 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.skill3ReadyRatio * 100)}%` }}
            />
            <AegisEmblem className="relative h-4 w-4 shrink-0" />
            <span className="relative font-semibold whitespace-nowrap">{hud.skill3Name}</span>
            <span className="relative font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">F</span>
          </button>

          {/* Frost Wrath [C] */}
          <button
            type="button"
            onClick={() => engineRef.current?.triggerSkill4()}
            className={`pointer-events-auto relative overflow-hidden flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-b-4 active:border-b-2 active:translate-y-[2px] text-xs cursor-pointer transition-all ${
              hud.skill4ReadyRatio >= 0.999
                ? 'bg-gradient-to-b from-[#0891b2] to-[#164e63] border-[#a5f3fc] border-b-[#083344] text-[#ecfeff]'
                : 'bg-[#171d2c] border-[#334155] border-b-[#0b0f18] text-[#94a3b8]'
            }`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#67e8f9]/30 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.skill4ReadyRatio * 100)}%` }}
            />
            <FrostWrathEmblem className="relative h-4 w-4 shrink-0" />
            <span className="relative font-semibold whitespace-nowrap">{hud.skill4Name}</span>
            <span className="relative font-mono text-[9px] px-1 rounded bg-[#090d16]/75 text-[#cbd5e1]">C</span>
          </button>

          {hud.pendingDrafts > 0 && (
            <button
              type="button"
              onClick={handleOpenPendingDraft}
              className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-gradient-to-b from-[#f59e0b] to-[#b45309] border-2 border-[#fde047] border-b-4 border-b-[#78350f] text-[#11151f] font-pixel text-[10px] font-bold cursor-pointer whitespace-nowrap active:translate-y-[2px]"
            >
              <span>Draft +{hud.pendingDrafts}</span>
              <span className="font-mono text-[9px] px-1 rounded bg-[#11151f]/20">U</span>
            </button>
          )}

          {hud.combo >= 5 && (
            <span className="font-pixel text-xs text-[#fbbf24] tabular-nums pl-1 whitespace-nowrap">
              {hud.combo}x
            </span>
          )}

          {hud.activeUpgrades.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-[#2d374e] text-[11px] text-[#cbd5e1] tabular-nums">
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

      {/* Mobile Touch Controls (Joystick or D-Pad + deep beveled logo action buttons) */}
      {showMobileControls && hud && (
        <MobileControls
          mode={hud.touchMode}
          size={hud.touchSize}
          dashReadyRatio={hud.dashReadyRatio}
          skillReadyRatio={hud.skillReadyRatio}
          skill2ReadyRatio={hud.skill2ReadyRatio}
          skill3ReadyRatio={hud.skill3ReadyRatio}
          skill4ReadyRatio={hud.skill4ReadyRatio}
          onMoveVector={(x, y) => engineRef.current?.setJoystick(x, y)}
          onAttack={() => engineRef.current?.triggerAttack()}
          onDash={() => engineRef.current?.triggerDash()}
          onSkill={() => engineRef.current?.triggerSkill()}
          onSkill2={() => engineRef.current?.triggerSkill2()}
          onSkill3={() => engineRef.current?.triggerSkill3()}
          onSkill4={() => engineRef.current?.triggerSkill4()}
        />
      )}

      {/* State Overlays */}
      {hud?.state === 'TITLE_MENU' && (
        <TitleOverlay
          meta={meta}
          onSelectClass={handleSelectClass}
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
          onClaimAchievement={handleClaimAchievement}
          onStart={handleStart}
        />
      )}

      {hud?.state === 'LEVEL_UP' && (
        <LevelUpOverlay
          level={hud.level}
          reason={hud.draftReason}
          choices={hud.upgradeChoices}
          rerollsLeft={hud.rerollsLeft}
          onSelect={handleSelectUpgrade}
          onReroll={handleReroll}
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
    </div>
  );
}

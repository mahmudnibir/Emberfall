import React, { useEffect, useRef, useState } from 'react';
import { Coins, Pause, Skull, Volume2, VolumeX, Wind, Sparkles } from 'lucide-react';
import { GameEngine } from './game/engine';
import { CampUpgradeDef, HeroClassId, HudSnapshot, MetaProgression } from './game/types';
import { loadMeta } from './game/upgrades';
import {
  CampShrineOverlay,
  GameOverOverlay,
  LevelUpOverlay,
  PauseOverlay,
  TitleOverlay,
} from './components/GameOverlays';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number; id: number } | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [meta, setMeta] = useState<MetaProgression>(() => loadMeta());
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch(
      typeof window !== 'undefined' &&
        (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window)
    );
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
      const activeEngine = engineRef.current;
      if (activeEngine) {
        const m = activeEngine.getMeta();
        setMeta({ ...m, campRanks: { ...m.campRanks }, classBestFloor: { ...m.classBestFloor } });
      }
    });
    engineRef.current = engine;
    const initialMeta = engine.getMeta();
    setMeta({ ...initialMeta, campRanks: { ...initialMeta.campRanks }, classBestFloor: { ...initialMeta.classBestFloor } });
    engine.start();

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);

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
      if (k === '1' || k === '2' || k === '3') {
        snap.selectUpgrade(Number(k) - 1);
        return;
      }
      if ((k === 'r' || k === 'enter') && snap.getState() === 'GAME_OVER') {
        snap.startGame();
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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleSelectClass = (id: HeroClassId) => engineRef.current?.setHeroClass(id);
  const handleStart = () => engineRef.current?.startGame();
  const handleOpenCamp = () => engineRef.current?.openCampShrine();
  const handleBuyCamp = (id: CampUpgradeDef['id']) => engineRef.current?.buyCampUpgrade(id);
  const handleReturnTitle = () => engineRef.current?.returnToTitle();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleSelectUpgrade = (idx: number) => engineRef.current?.selectUpgrade(idx);

  // Touch virtual joystick handlers
  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      id: touch.identifier,
    };
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const origin = joyOriginRef.current;
    if (!origin) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === origin.id);
    if (!touch) return;
    const maxR = 38;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setJoyKnob({ x: nx, y: ny });
    engineRef.current?.setJoystick(nx / maxR, ny / maxR);
  };

  const handleJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setJoystick(0, 0);
  };

  const showActiveHud = hud && (hud.state === 'PLAYING' || hud.state === 'PAUSED' || hud.state === 'LEVEL_UP');
  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)) : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1118]">
      {/* Full-viewport crisp pixel game canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full pixelated"
        onMouseMove={(e) => engineRef.current?.setMouseClient(e.clientX, e.clientY)}
      />

      {/* Mute button available in corner on Title Screen */}
      {hud && hud.state === 'TITLE_MENU' && (
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          className="fixed top-4 right-4 z-30 h-10 w-10 flex items-center justify-center bg-[#151b28]/90 border border-[#2f3950] text-[#e2e8f0] hover:border-[#fbbf24] cursor-pointer"
        >
          {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      )}

      {/* Unobtrusive Top Active HUD */}
      {showActiveHud && hud && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-10 p-3 sm:p-4 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            {/* Left: HP & XP meters with explicit numbers */}
            <div className="w-44 sm:w-56 flex flex-col gap-1.5 bg-[#0e131e]/82 border border-[#2b3449] p-2">
              <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                <span className="text-[#f8fafc]">HP {hud.hp}/{hud.maxHp}</span>
                <span className="font-pixel text-[#fbbf24]">Lv {hud.level}</span>
              </div>
              <div className="h-2.5 w-full bg-[#1f2636] overflow-hidden">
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
            </div>

            {/* Center: Floor & Tower Ascent progress */}
            <div className="hidden sm:flex flex-col items-center gap-1 bg-[#0e131e]/82 border border-[#2b3449] px-4 py-2 min-w-[210px]">
              <div className="flex items-center gap-2 text-xs font-pixel">
                <span className="text-[#fbbf24]">Floor {hud.floor}</span>
                <span className="text-[#475569]" aria-hidden="true">·</span>
                <span className="text-[#e2e8f0] font-sans font-semibold">{hud.floorName}</span>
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
                <div className="text-[11px] font-pixel text-[#fde047]">▲ Stairs Unlocked</div>
              )}
              {hud.altarPhase === 'boss' && (
                <div className="text-[11px] font-pixel text-[#fb7185]">Defeat Warden</div>
              )}
            </div>

            {/* Right: Gold, Kills, Timer, Audio, Pause */}
            <div className="pointer-events-auto flex items-center gap-2 bg-[#0e131e]/82 border border-[#2b3449] px-3 py-1.5">
              <div className="hidden md:flex items-center gap-3 text-xs tabular-nums mr-1">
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
                onClick={handleToggleMute}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                className="h-8 w-8 flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label="Pause game"
                className="h-8 w-8 flex items-center justify-center text-[#cbd5e1] hover:text-[#fbbf24] cursor-pointer"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile compact Floor line */}
          <div className="flex sm:hidden items-center justify-center gap-2 text-[11px] font-pixel text-[#fbbf24] tabular-nums">
            <span>F{hud.floor}</span>
            <span className="text-[#475569]">·</span>
            <span className="text-[#e2e8f0]">{hud.kills} Slays</span>
            <span className="text-[#475569]">·</span>
            <span>{formatTime(hud.timeSeconds)}</span>
          </div>

          {/* Boss Health Bar when Floor Warden is active */}
          {hud.bossName && hud.bossMaxHp > 0 && (
            <div className="mx-auto w-full max-w-md bg-[#0e131e]/90 border-2 border-[#e11d48]/80 px-3 py-1.5 mt-1">
              <div className="flex items-center justify-between text-[11px] font-pixel tabular-nums mb-1">
                <span className="text-[#fda4af]">{hud.bossName}</span>
                <span className="text-[#f8fafc]">{hud.bossHp}/{hud.bossMaxHp}</span>
              </div>
              <div className="h-2.5 w-full bg-[#24131a]">
                <div
                  className="h-full bg-gradient-to-r from-[#e11d48] to-[#fb7185] transition-[width] duration-100"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dramatic Floor Ascent Banner */}
      {hud && hud.state === 'PLAYING' && hud.floorBanner && (
        <div
          className="pointer-events-none fixed inset-x-0 top-24 z-10 flex flex-col items-center justify-center transition-opacity duration-300"
          style={{ opacity: hud.floorBanner.alpha }}
        >
          <div className="font-pixel text-xl sm:text-3xl text-[#fbbf24] drop-shadow-[0_3px_0_#090b10]">
            Floor {hud.floorBanner.floor}
          </div>
          <div className="text-xs sm:text-sm font-semibold text-[#e2e8f0] drop-shadow-[0_2px_0_#090b10]">
            {hud.floorBanner.name}
          </div>
        </div>
      )}

      {/* Desktop Bottom Cooldown Bar & Active Build Summary */}
      {hud && hud.state === 'PLAYING' && (
        <div className="pointer-events-none fixed bottom-3 left-1/2 -translate-x-1/2 z-10 hidden sm:flex items-center gap-2.5 bg-[#0e131e]/82 border border-[#2b3449] px-3 py-2">
          <button
            type="button"
            onClick={() => engineRef.current?.triggerDash()}
            className="pointer-events-auto relative overflow-hidden flex items-center gap-2 px-3 py-1.5 bg-[#1b2232] border border-[#36425d] text-xs cursor-pointer"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#38bdf8]/22 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }}
            />
            <Wind className="relative h-3.5 w-3.5 text-[#7dd3fc]" />
            <span className="relative font-semibold text-[#f8fafc] whitespace-nowrap">Dash</span>
            <span className="relative font-mono text-[10px] text-[#94a3b8]">Space</span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.triggerSkill()}
            className="pointer-events-auto relative overflow-hidden flex items-center gap-2 px-3 py-1.5 bg-[#1b2232] border border-[#36425d] text-xs cursor-pointer"
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#f59e0b]/26 transition-[width] duration-75"
              style={{ width: `${Math.round(hud.skillReadyRatio * 100)}%` }}
            />
            <Sparkles className="relative h-3.5 w-3.5 text-[#fbbf24]" />
            <span className="relative font-semibold text-[#f8fafc] whitespace-nowrap">{hud.skillName}</span>
            <span className="relative font-mono text-[10px] text-[#94a3b8]">E</span>
          </button>

          {hud.combo >= 5 && (
            <span className="font-pixel text-xs text-[#fbbf24] tabular-nums pl-1 whitespace-nowrap">
              {hud.combo}x
            </span>
          )}

          {hud.activeUpgrades.length > 0 && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#2d374e] text-[11px] text-[#cbd5e1] tabular-nums">
              {hud.activeUpgrades.slice(0, 4).map((u) => (
                <span key={u.id} style={{ color: u.accent }} className="whitespace-nowrap">
                  {u.name.split(' ')[0]} {u.level}
                </span>
              ))}
              {hud.activeUpgrades.length > 4 && (
                <span className="text-[#94a3b8]">+{hud.activeUpgrades.length - 4}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Touch Controls for mobile / tablet players */}
      {hud && hud.state === 'PLAYING' && isTouch && (
        <>
          <div
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            className="fixed bottom-5 left-5 z-20 h-24 w-24 rounded-full bg-[#111622]/55 border-2 border-[#3b4764]/80 flex items-center justify-center touch-none"
          >
            <div
              className="h-10 w-10 rounded-full bg-[#fbbf24]/80 border-2 border-[#fef3c7]/80 pointer-events-none"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>
          <div className="fixed bottom-5 right-5 z-20 flex items-center gap-3">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerDash()}
              className="h-14 w-14 rounded-full bg-[#1c283d]/85 border-2 border-[#38bdf8] text-[#e0f2fe] font-pixel text-[10px] active:scale-95"
            >
              DASH
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.triggerSkill()}
              className="h-16 w-16 rounded-full bg-[#3b2509]/85 border-2 border-[#fbbf24] text-[#fef08a] font-pixel text-[10px] active:scale-95"
            >
              SKILL
            </button>
          </div>
        </>
      )}

      {/* State Overlays */}
      {hud?.state === 'TITLE_MENU' && (
        <TitleOverlay
          meta={meta}
          onSelectClass={handleSelectClass}
          onStart={handleStart}
          onOpenCamp={handleOpenCamp}
        />
      )}

      {hud?.state === 'LEVEL_UP' && (
        <LevelUpOverlay
          level={hud.level}
          choices={hud.upgradeChoices}
          onSelect={handleSelectUpgrade}
        />
      )}

      {hud?.state === 'CAMP_SHRINE' && (
        <CampShrineOverlay
          meta={meta}
          onBuy={handleBuyCamp}
          onBack={handleReturnTitle}
          onStart={handleStart}
        />
      )}

      {hud?.state === 'PAUSED' && (
        <PauseOverlay
          onResume={handleTogglePause}
          onRestart={handleStart}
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

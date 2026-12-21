import {
  Coins,
  Crosshair,
  Flame,
  Footprints,
  Heart,
  Magnet,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sword,
  Trophy,
  Zap,
} from 'lucide-react';
import { CampUpgradeDef, HeroClassId, HudSnapshot, MetaProgression, UpgradeDef } from '../game/types';
import { CAMP_UPGRADES, getCampCost, HERO_CLASSES } from '../game/upgrades';
import { SocialShareButtons } from './SocialShareButtons';
import { SpritePreview } from './SpritePreview';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function UpgradeIcon({ iconKey, color }: { iconKey: UpgradeDef['iconKey']; color: string }) {
  const props = { className: 'h-6 w-6', style: { color } };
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

interface TitleOverlayProps {
  meta: MetaProgression;
  onSelectClass: (id: HeroClassId) => void;
  onStart: () => void;
  onOpenCamp: () => void;
}

export function TitleOverlay({ meta, onSelectClass, onStart, onOpenCamp }: TitleOverlayProps) {
  const classIds: HeroClassId[] = ['vanguard', 'arcanist', 'ranger'];
  const selected = HERO_CLASSES[meta.selectedClass];

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-4 sm:p-6 bg-gradient-to-b from-[#0b0e15]/68 via-[#0b0e15]/52 to-[#0b0e15]/84 overflow-y-auto custom-scroll">
      <div className="w-full max-w-3xl flex flex-col items-center gap-6 my-auto">
        {/* Crisp RPG Wordmark */}
        <div className="text-center">
          <h1
            className="font-pixel text-4xl sm:text-6xl tracking-wide text-[#fbbf24] drop-shadow-[0_4px_0_#090b10]"
            style={{ textWrap: 'balance' }}
          >
            EMBERFALL
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#cbd5e1] max-w-lg mx-auto">
            Slay the horde, defeat each Floor Warden, and ascend the citadel.
          </p>
        </div>

        {/* Unboxed Best Records */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#e2e8f0] tabular-nums">
          <span>Best Floor {meta.bestFloor}</span>
          <span className="text-[#475569]" aria-hidden="true">·</span>
          <span>Best Score {meta.bestScore.toLocaleString()}</span>
          <span className="text-[#475569]" aria-hidden="true">·</span>
          <span className="text-[#fbbf24]">{meta.gold.toLocaleString()} Gold</span>
        </div>

        {/* 3 Hero Class Cards with Live Animated Pixel Sprites */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
          {classIds.map((id) => {
            const cls = HERO_CLASSES[id];
            const isSelected = meta.selectedClass === id;
            const bestForClass = meta.classBestFloor[id] ?? 1;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectClass(id)}
                className={`group flex sm:flex-col items-center gap-3 p-4 text-left sm:text-center border-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#1b2232]/95 border-[#fbbf24] shadow-[0_0_24px_rgba(245,158,11,0.22)]'
                    : 'bg-[#141925]/88 border-[#2b3449] hover:border-[#4b5a7a]'
                }`}
              >
                <div className="flex items-center justify-center bg-[#0e121c] border border-[#2a344a] p-1">
                  <SpritePreview hero={id} active={isSelected} size={76} />
                </div>
                <div className="min-w-0 flex-1 sm:flex-none">
                  <div className="font-pixel text-base text-[#f8fafc] whitespace-nowrap">{cls.name}</div>
                  <div className="text-xs font-medium mt-0.5" style={{ color: cls.accent }}>
                    {cls.role}
                  </div>
                  <p className="text-xs text-[#94a3b8] mt-1.5 leading-snug">{cls.portraitNote}</p>
                  <div className="mt-2 text-[11px] text-[#cbd5e1] tabular-nums">
                    HP {cls.maxHp} · DMG {cls.damage} · F{bestForClass}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="pixel-btn inline-flex items-center gap-2.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#11151f] font-pixel text-base sm:text-lg font-bold px-8 py-3.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="h-5 w-5 fill-current" />
            Play Game
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="pixel-btn inline-flex items-center gap-2 bg-[#1c2435] hover:bg-[#263047] text-[#f8fafc] font-semibold text-sm px-5 py-3.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Coins className="h-4 w-4 text-[#fbbf24]" />
            Upgrades ({meta.gold})
          </button>
        </div>

        {/* Quiet controls line */}
        <p className="text-xs text-[#94a3b8] text-center">
          Move: WASD / Arrows · Dash: Space · {selected.skillName}: E · Auto-Attack Enabled
        </p>
      </div>
    </div>
  );
}

interface LevelUpOverlayProps {
  level: number;
  choices: Array<{ def: UpgradeDef; nextLevel: number }>;
  onSelect: (index: number) => void;
}

export function LevelUpOverlay({ level, choices, onSelect }: LevelUpOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/78 backdrop-blur-[2px]">
      <div className="w-full max-w-3xl pixel-panel p-5 sm:p-6">
        <div className="text-center mb-5">
          <h2 className="font-pixel text-2xl sm:text-3xl text-[#fbbf24]">Level {level}</h2>
          <p className="text-sm text-[#cbd5e1] mt-1">Choose one upgrade to strengthen your build</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map(({ def, nextLevel }, idx) => (
            <button
              key={def.id}
              type="button"
              onClick={() => onSelect(idx)}
              className="group flex flex-col justify-between text-left p-4 bg-[#1a2030] border-2 border-[#303b54] hover:border-[#fbbf24] hover:bg-[#222b40] transition-all cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="h-10 w-10 flex items-center justify-center bg-[#0f1420] border border-[#2c364d]">
                    <UpgradeIcon iconKey={def.iconKey} color={def.accent} />
                  </div>
                  <span className="font-mono text-xs text-[#94a3b8] tabular-nums">[{idx + 1}] Lv {nextLevel}</span>
                </div>
                <div className="font-pixel text-sm text-[#f8fafc]">{def.name}</div>
                <div className="text-[11px] font-medium mt-0.5 capitalize" style={{ color: def.accent }}>
                  {def.kind}
                </div>
                <p className="text-xs text-[#cbd5e1] mt-2 leading-relaxed">{def.description(nextLevel)}</p>
              </div>
              <div className="mt-4 pt-2 border-t border-[#2a3348] text-xs font-semibold text-[#fbbf24] group-hover:translate-x-0.5 transition-transform">
                Select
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
  onBack: () => void;
  onStart: () => void;
}

export function CampShrineOverlay({ meta, onBuy, onBack, onStart }: CampShrineOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/82 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="w-full max-w-2xl pixel-panel p-5 sm:p-6 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-pixel text-2xl text-[#fbbf24]">Camp Upgrades</h2>
            <p className="text-xs text-[#94a3b8] mt-1">Permanent bonuses kept across every run</p>
          </div>
          <div className="flex items-center gap-1.5 font-pixel text-base text-[#fbbf24] tabular-nums">
            <Coins className="h-5 w-5" />
            {meta.gold.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CAMP_UPGRADES.map((def) => {
            const rank = meta.campRanks[def.id] ?? 0;
            const maxed = rank >= def.maxRank;
            const cost = getCampCost(def, rank);
            const canAfford = !maxed && meta.gold >= cost;

            return (
              <div
                key={def.id}
                className="flex items-center justify-between gap-3 p-3.5 bg-[#181f2e] border border-[#2d374e]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-pixel text-sm text-[#f8fafc]">{def.name}</span>
                    <span className="text-xs text-[#94a3b8] tabular-nums">
                      {rank}/{def.maxRank}
                    </span>
                  </div>
                  <p className="text-xs text-[#cbd5e1] mt-0.5">{def.perRankLabel} · {def.description}</p>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onBuy(def.id)}
                  className={`pixel-btn px-3 py-2 text-xs font-pixel tabular-nums shrink-0 whitespace-nowrap ${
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

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pixel-btn bg-[#1f2738] text-[#e2e8f0] text-sm font-semibold px-4 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onStart}
            className="pixel-btn inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            Play Game
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseOverlayProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseOverlay({ onResume, onRestart, onTitle }: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/72 backdrop-blur-[2px]">
      <div className="w-full max-w-xs pixel-panel p-6 text-center flex flex-col gap-3">
        <div className="flex items-center justify-center gap-2 text-[#fbbf24]">
          <Pause className="h-5 w-5" />
          <h2 className="font-pixel text-2xl">Paused</h2>
        </div>
        <button
          type="button"
          onClick={onResume}
          className="pixel-btn mt-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold py-3 cursor-pointer"
        >
          Resume
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="pixel-btn bg-[#222a3d] text-[#f8fafc] font-semibold text-sm py-2.5 cursor-pointer"
        >
          Restart Run
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="pixel-btn bg-[#19202f] text-[#cbd5e1] font-semibold text-sm py-2.5 cursor-pointer"
        >
          Main Menu
        </button>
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

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/82 backdrop-blur-[2px] overflow-y-auto custom-scroll">
      <div className="w-full max-w-lg pixel-panel p-6 text-center my-auto">
        <div className="flex justify-center mb-2">
          <div className="bg-[#0e121b] border border-[#2c364d] px-3 pt-1">
            <SpritePreview hero={hud.heroClass} active={false} size={64} />
          </div>
        </div>

        <h2 className="font-pixel text-3xl text-[#f43f5e]">Run Ended</h2>
        <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1">{hud.lastRunCause}</p>

        {(hud.isNewBestScore || hud.isNewBestFloor) && (
          <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-pixel text-[#fde047]">
            <Trophy className="h-4 w-4" />
            {hud.isNewBestFloor ? `New Best Floor: ${hud.floor}` : `New Best Score: ${hud.score.toLocaleString()}`}
          </div>
        )}

        {/* Crisp tabular run breakdown */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2 text-left">
          {[
            { label: 'Floor', value: `${hud.floor}` },
            { label: 'Score', value: hud.score.toLocaleString() },
            { label: 'Kills', value: hud.kills.toLocaleString() },
            { label: 'Time', value: formatTime(hud.timeSeconds) },
            { label: 'Gold Earned', value: `+${hud.gold}` },
            { label: 'Level', value: `${hud.level}` },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#151b28] border border-[#283247] p-2.5">
              <div className="text-[11px] text-[#94a3b8]">{stat.label}</div>
              <div className="font-pixel text-base text-[#f8fafc] tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Play Again primary action */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="pixel-btn inline-flex items-center gap-2 bg-[#f59e0b] text-[#11151f] font-pixel text-sm font-bold px-6 py-3 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenCamp}
            className="pixel-btn inline-flex items-center gap-1.5 bg-[#20283b] text-[#f8fafc] text-sm font-semibold px-4 py-3 cursor-pointer whitespace-nowrap"
          >
            <Coins className="h-4 w-4 text-[#fbbf24]" />
            Upgrades ({meta.gold})
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="pixel-btn bg-[#181f2e] text-[#cbd5e1] text-sm font-semibold px-4 py-3 cursor-pointer whitespace-nowrap"
          >
            Menu
          </button>
        </div>

        {/* Authentic original social media share bar */}
        <div className="mt-5 pt-4 border-t border-[#283247]">
          <p className="text-xs text-[#94a3b8] mb-2.5">Share your run</p>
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

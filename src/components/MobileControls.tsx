import React, { useRef, useState } from 'react';
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import { SkillRanks, SkillSlotId, TouchControlMode, TouchControlSize } from '../game/types';

/* ── Original deep-embossed inline SVG game crest emblems ────────────────── */

export function SwordEmblem({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M25.5 5.5L26.5 6.5L14 19L12 17L24.5 4.5L25.5 5.5Z"
        fill="#fef2f2"
        stroke="#450a0a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M26 6L13 18.5" stroke="#fca5a5" strokeWidth="1.2" strokeLinecap="round" />
      <path
        d="M9.5 14.5L17.5 22.5L15.2 24.8L11.7 21.3L7.2 25.8L5.2 23.8L9.7 19.3L7.2 16.8L9.5 14.5Z"
        fill="#fbbf24"
        stroke="#451a03"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="5.7" cy="25.3" r="1.8" fill="#fef08a" stroke="#451a03" strokeWidth="1.2" />
    </svg>
  );
}

export function DashEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M17 7L27 16L17 25V19.5H11V12.5H17V7Z"
        fill="#e0f2fe"
        stroke="#082f49"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M4.5 12H10.5M3 16H9M5.5 20H10.5" stroke="#7dd3fc" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18.5 10.5L24.2 16L18.5 21.5" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function JetpackEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="5" width="7.5" height="15" rx="3.2" fill="#e2e8f0" stroke="#431407" strokeWidth="1.5" />
      <rect x="17.5" y="5" width="7.5" height="15" rx="3.2" fill="#e2e8f0" stroke="#431407" strokeWidth="1.5" />
      <rect x="13" y="8.5" width="6" height="5" fill="#94a3b8" stroke="#431407" strokeWidth="1.2" />
      <circle cx="16" cy="11" r="1.4" fill="#67e8f9" />
      <path d="M8.5 20L10.75 28L13 20H8.5Z" fill="#fb923c" />
      <path d="M19 20L21.25 28L23.5 20H19Z" fill="#fb923c" />
      <path d="M9.6 20L10.75 24.8L11.9 20H9.6Z" fill="#fef08a" />
      <path d="M20.1 20L21.25 24.8L22.4 20H20.1Z" fill="#fef08a" />
    </svg>
  );
}

export function HeroSkillEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3L19.6 11.4L28.5 12.2L21.7 18.2L23.8 27L16 22.3L8.2 27L10.3 18.2L3.5 12.2L12.4 11.4L16 3Z"
        fill="#fef08a"
        stroke="#451a03"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 7.8L18.1 12.7L23.3 13.2L19.4 16.7L20.6 21.8L16 19.1L11.4 21.8L12.6 16.7L8.7 13.2L13.9 12.7L16 7.8Z"
        fill="#f59e0b"
      />
      <circle cx="16" cy="15.6" r="2.2" fill="#fffbeb" />
    </svg>
  );
}

export function ArcNovaEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M18.5 3.5L7.5 17.5H15.2L13.5 28.5L24.5 14.5H16.8L18.5 3.5Z"
        fill="#e0f2fe"
        stroke="#0c4a6e"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M17.2 7.5L11.2 15.8H16.3L15.1 24" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="7" r="1.6" fill="#7dd3fc" />
      <circle cx="7" cy="24" r="1.4" fill="#7dd3fc" />
    </svg>
  );
}

export function AegisEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3.5L26 7.6V15.4C26 21.8 21.6 26.7 16 28.7C10.4 26.7 6 21.8 6 15.4V7.6L16 3.5Z"
        fill="#d1fae5"
        stroke="#064e3b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 6.4L23.2 9.4V15.2C23.2 20.1 19.9 23.8 16 25.4C12.1 23.8 8.8 20.1 8.8 15.2V9.4L16 6.4Z"
        fill="#10b981"
      />
      <path d="M16 10.2V21.2M10.5 15.7H21.5" stroke="#ecfdf5" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function FrostWrathEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3V29M5.5 9.5L26.5 22.5M26.5 9.5L5.5 22.5"
        stroke="#cffafe"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M13 6L16 9.5L19 6M13 26L16 22.5L19 26M7 13L11 14L9.5 10M25 13L21 14L22.5 10M7 19L11 18L9.5 22M25 19L21 18L22.5 22"
        stroke="#67e8f9"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="3.2" fill="#e0f2fe" stroke="#164e63" strokeWidth="1.4" />
    </svg>
  );
}

export function ShieldEmblem({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3L27 7.5V15.5C27 22.3 22.2 27.4 16 29.3C9.8 27.4 5 22.3 5 15.5V7.5L16 3Z"
        fill="#cffafe"
        stroke="#083344"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 6L24 9.3V15.3C24 20.6 20.5 24.4 16 26C11.5 24.4 8 20.6 8 15.3V9.3L16 6Z"
        fill="#06b6d4"
      />
      <path
        d="M16 6V26"
        stroke="#ecfeff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ReviveEmblem({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="#064e3b" stroke="#6ee7b7" strokeWidth="2" />
      <path d="M16 9V23M9 16H23" stroke="#ecfdf5" strokeWidth="3.6" strokeLinecap="round" />
    </svg>
  );
}

/* ── Reusable deep 3D-beveled logo button ────────────────────────────────── */

interface DeepGameButtonProps {
  label: string;
  ratio: number;
  sizeClass: string;
  accentHex: string;
  topBg: string;
  bottomBg: string;
  lipColor: string;
  ringColor: string;
  textColor: string;
  readyGlow?: string;
  ariaLabel: string;
  onTrigger: () => void;
  onPressStart?: () => void;
  onPressEnd?: () => void;
  isFuelMode?: boolean;
  isOverheated?: boolean;
  icon: React.ReactNode;
  isPrimary?: boolean;
  isActive?: boolean;
  rank?: number;
  maxRank?: number;
  canUpgrade?: boolean;
}

function DeepGameButton({
  label,
  ratio,
  sizeClass,
  accentHex,
  topBg,
  bottomBg,
  lipColor,
  ringColor,
  textColor,
  readyGlow,
  ariaLabel,
  onTrigger,
  onPressStart,
  onPressEnd,
  isFuelMode = false,
  isOverheated = false,
  icon,
  isPrimary = false,
  isActive = false,
  rank,
  maxRank,
  canUpgrade = false,
}: DeepGameButtonProps) {
  const ready = isFuelMode ? !isOverheated && ratio > 0.05 : ratio >= 0.999;

  return (
    <div
      className="relative rounded-full p-[2.5px] bg-[#060910]/90 shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
      style={{
        boxShadow: canUpgrade
          ? '0 6px 14px rgba(0,0,0,0.7), 0 0 18px rgba(251,191,36,0.55)'
          : isActive
          ? `0 6px 16px rgba(0,0,0,0.75), 0 0 22px ${accentHex}`
          : ready && readyGlow
          ? `0 6px 14px rgba(0,0,0,0.7), 0 0 18px ${readyGlow}`
          : '0 6px 14px rgba(0,0,0,0.65)',
      }}
    >
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          if (onPressStart) onPressStart();
          else onTrigger();
        }}
        onPointerUp={() => {
          if (onPressEnd) onPressEnd();
        }}
        onPointerLeave={() => {
          if (onPressEnd) onPressEnd();
        }}
        onPointerCancel={() => {
          if (onPressEnd) onPressEnd();
        }}
        aria-label={ariaLabel}
        style={{
          background:
            ready || isActive
              ? `linear-gradient(180deg, ${topBg} 0%, ${bottomBg} 100%)`
              : isOverheated
              ? 'linear-gradient(180deg, #7f1d1d 0%, #310a0a 100%)'
              : 'linear-gradient(180deg, #1b2232 0%, #0f1420 100%)',
          borderColor: ready || isActive ? ringColor : isOverheated ? '#f43f5e' : '#334155',
          borderBottomColor: ready || isActive ? lipColor : '#090d16',
        }}
        className={`${sizeClass} relative overflow-hidden rounded-full border-2 ${
          isPrimary ? 'border-b-[7px] active:border-b-[2px] active:translate-y-[5px]' : 'border-b-[5px] active:border-b-[2px] active:translate-y-[3px]'
        } flex flex-col items-center justify-center transition-all duration-75 touch-none cursor-pointer select-none`}
      >
        {/* Top glossy arc sheen */}
        <span
          className="pointer-events-none absolute inset-x-[14%] top-[7%] h-[34%] rounded-full"
          style={{
            background: ready
              ? 'linear-gradient(180deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.06) 100%)'
              : 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Cooldown / Fuel rising fill overlay */}
        {(!ready || (isFuelMode && ratio < 0.999)) && (
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-75"
            style={{
              height: `${Math.max(0, Math.min(100, Math.round(ratio * 100)))}%`,
              background: isOverheated ? 'rgba(244,63,94,0.35)' : `${accentHex}55`,
              borderTop: `2px solid ${isOverheated ? '#fda4af' : `${accentHex}cc`}`,
            }}
          />
        )}

        {/* Inner emblem */}
        <span className={`relative z-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] ${ready || isActive ? 'opacity-100' : 'opacity-60 grayscale-[0.45]'}`}>
          {icon}
        </span>

        {/* Crisp short label */}
        <span
          className={`relative z-10 font-pixel ${isPrimary ? 'text-[9px] sm:text-[10px]' : 'text-[7px] sm:text-[8px]'} leading-none tracking-tight mt-0.5 whitespace-nowrap drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]`}
          style={{ color: ready || isActive ? textColor : '#cbd5e1' }}
        >
          {label}
        </span>

        {/* Skill rank pips (Lv 1..5 pips) */}
        {rank !== undefined && maxRank !== undefined && (
          <span className="relative z-10 flex items-center gap-[1.5px] mt-[2px]" aria-hidden="true">
            {Array.from({ length: maxRank }).map((_, idx) => (
              <span
                key={idx}
                className={`h-[2.5px] w-[4px] rounded-[1px] ${
                  idx < rank ? 'bg-[#fde047] shadow-[0_0_4px_rgba(253,224,71,0.8)]' : 'bg-[#090d16]/75'
                }`}
              />
            ))}
          </span>
        )}
      </button>
    </div>
  );
}

/* ── Main Mobile Controls Overlay ────────────────────────────────────────── */

interface MobileControlsProps {
  mode: TouchControlMode;
  size: TouchControlSize;
  inSpaceRealm: boolean;
  jetpackActive: boolean;
  jetpackOverheated: boolean;
  dashReadyRatio: number;
  dashLabel: string;
  dashFullName: string;
  skillReadyRatio: number;
  skillLabel: string;
  skillFullName: string;
  skill2ReadyRatio: number;
  skill2Label: string;
  skill2FullName: string;
  skill3ReadyRatio: number;
  skill3Label: string;
  skill3FullName: string;
  skill4ReadyRatio: number;
  skill4Label: string;
  skill4FullName: string;
  shieldReadyRatio: number;
  shieldActive: boolean;
  canReviveTeammate: boolean;
  reviveProgress: number;
  reviveTargetName: string | null;
  skillPoints: number;
  skillRanks: SkillRanks;
  skillMaxRank: number;
  isSoloMode: boolean;
  upgradeTrayOpen: boolean;
  onSetUpgradeTrayOpen: (open: boolean) => void;
  onAutoUpgradeSkill: () => void;
  onMoveVector: (x: number, y: number) => void;
  onAttack: () => void;
  onAttackHold: (held: boolean) => void;
  onDash: () => void;
  onJetpackHold: (held: boolean) => void;
  onSkill: () => void;
  onSkill2: () => void;
  onSkill3: () => void;
  onSkill4: () => void;
  onShield: () => void;
  onReviveHold: (held: boolean) => void;
  onUpgradeSkill: (slot: SkillSlotId) => void;
}

export function MobileControls({
  mode,
  size,
  inSpaceRealm,
  jetpackActive,
  jetpackOverheated,
  dashReadyRatio,
  dashLabel,
  dashFullName,
  skillReadyRatio,
  skillLabel,
  skillFullName,
  skill2ReadyRatio,
  skill2Label,
  skill2FullName,
  skill3ReadyRatio,
  skill3Label,
  skill3FullName,
  skill4ReadyRatio,
  skill4Label,
  skill4FullName,
  shieldReadyRatio,
  shieldActive,
  canReviveTeammate,
  reviveProgress,
  reviveTargetName,
  skillPoints,
  skillRanks,
  skillMaxRank,
  isSoloMode,
  upgradeTrayOpen,
  onSetUpgradeTrayOpen,
  onAutoUpgradeSkill,
  onMoveVector,
  onAttack,
  onAttackHold,
  onDash,
  onJetpackHold,
  onSkill,
  onSkill2,
  onSkill3,
  onSkill4,
  onShield,
  onReviveHold,
  onUpgradeSkill,
}: MobileControlsProps) {
  const originRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const dpadStateRef = useRef({ up: false, down: false, left: false, right: false });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState({ up: false, down: false, left: false, right: false });

  const isLarge = size === 'large';
  const maxR = isLarge ? 44 : 36;

  // Virtual Joystick handlers (supports touch & pointer)
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    originRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      id: e.pointerId,
    };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const o = originRef.current;
    if (!o) return;
    const dx = clientX - o.x;
    const dy = clientY - o.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setKnob({ x: nx, y: ny });
    onMoveVector(nx / maxR, ny / maxR);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (originRef.current?.id !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (originRef.current?.id !== e.pointerId) return;
    originRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
  };

  // D-Pad press helper
  const setDir = (dir: 'up' | 'down' | 'left' | 'right', pressed: boolean) => {
    dpadStateRef.current = { ...dpadStateRef.current, [dir]: pressed };
    setActiveDir({ ...dpadStateRef.current });
    const s = dpadStateRef.current;
    let mx = (s.right ? 1 : 0) - (s.left ? 1 : 0);
    let my = (s.down ? 1 : 0) - (s.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    onMoveVector(mx, my);
  };

  const dpadBtnSize = isLarge ? 'h-13 w-13' : 'h-11 w-11';
  // Clearly differentiated tiers: Primary Attack (largest) > Signature & Mobility (medium) > Secondary & Shield (compact)
  const atkSize = isLarge ? 'h-[78px] w-[78px]' : 'h-[66px] w-[66px]';
  const primarySkillSize = isLarge ? 'h-[54px] w-[54px]' : 'h-[46px] w-[46px]';
  const secondarySkillSize = isLarge ? 'h-[44px] w-[44px]' : 'h-[38px] w-[38px]';
  const atkIconCls = isLarge ? 'h-9 w-9' : 'h-7 w-7';
  const primaryIconCls = isLarge ? 'h-5 w-5' : 'h-4 w-4';
  const secondaryIconCls = isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <>
      {/* Left Thumb Movement Zone */}
      <div className="fixed safe-area-bottom-left z-20 select-none touch-none">
        {mode === 'joystick' ? (
          <div
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className={`${isLarge ? 'h-32 w-32' : 'h-28 w-28'} rounded-full bg-[#090d16]/70 border-2 border-[#3b4764] border-b-[5px] border-b-[#04060b] shadow-[inset_0_4px_12px_rgba(0,0,0,0.75),0_6px_14px_rgba(0,0,0,0.5)] flex items-center justify-center touch-none cursor-pointer`}
            aria-label="Virtual movement joystick"
          >
            <div className="pointer-events-none h-[68%] w-[68%] rounded-full border border-dashed border-[#475569]/60 flex items-center justify-center">
              <div
                className={`${isLarge ? 'h-14 w-14' : 'h-12 w-12'} rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] border-2 border-[#fef3c7] border-b-[5px] border-b-[#78350f] shadow-[0_6px_12px_rgba(0,0,0,0.7)] pointer-events-none transition-transform duration-75 flex items-center justify-center`}
                style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              >
                <span className="h-3 w-3 rounded-full bg-[#fef9c3]/75 shadow-inner" />
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 grid-rows-3 gap-1 p-1.5 rounded-xl bg-[#070a12]/80 border-2 border-[#2a344a] border-b-[5px] border-b-[#030408] shadow-[0_8px_18px_rgba(0,0,0,0.65)]">
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('up', true)}
              onPointerUp={() => setDir('up', false)}
              onPointerLeave={() => setDir('up', false)}
              onPointerCancel={() => setDir('up', false)}
              aria-label="Move up"
              className={`${dpadBtnSize} rounded-lg flex items-center justify-center border-2 transition-all duration-75 touch-none ${
                activeDir.up
                  ? 'bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#11151f] border-[#fef3c7] border-b-2 translate-y-[3px]'
                  : 'bg-gradient-to-b from-[#2b364d] to-[#151b29] text-[#f1f5f9] border-[#4f5f82] border-b-[5px] border-b-[#0a0e17]'
              }`}
            >
              <ChevronUp className="h-6 w-6 drop-shadow" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('left', true)}
              onPointerUp={() => setDir('left', false)}
              onPointerLeave={() => setDir('left', false)}
              onPointerCancel={() => setDir('left', false)}
              aria-label="Move left"
              className={`${dpadBtnSize} rounded-lg flex items-center justify-center border-2 transition-all duration-75 touch-none ${
                activeDir.left
                  ? 'bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#11151f] border-[#fef3c7] border-b-2 translate-y-[3px]'
                  : 'bg-gradient-to-b from-[#2b364d] to-[#151b29] text-[#f1f5f9] border-[#4f5f82] border-b-[5px] border-b-[#0a0e17]'
              }`}
            >
              <ChevronLeft className="h-6 w-6 drop-shadow" />
            </button>
            <div className="rounded-md bg-[#0b101b] border border-[#232c40] flex items-center justify-center">
              <span className="h-2.5 w-2.5 rounded-full bg-[#334155]" />
            </div>
            <button
              type="button"
              onPointerDown={() => setDir('right', true)}
              onPointerUp={() => setDir('right', false)}
              onPointerLeave={() => setDir('right', false)}
              onPointerCancel={() => setDir('right', false)}
              aria-label="Move right"
              className={`${dpadBtnSize} rounded-lg flex items-center justify-center border-2 transition-all duration-75 touch-none ${
                activeDir.right
                  ? 'bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#11151f] border-[#fef3c7] border-b-2 translate-y-[3px]'
                  : 'bg-gradient-to-b from-[#2b364d] to-[#151b29] text-[#f1f5f9] border-[#4f5f82] border-b-[5px] border-b-[#0a0e17]'
              }`}
            >
              <ChevronRight className="h-6 w-6 drop-shadow" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('down', true)}
              onPointerUp={() => setDir('down', false)}
              onPointerLeave={() => setDir('down', false)}
              onPointerCancel={() => setDir('down', false)}
              aria-label="Move down"
              className={`${dpadBtnSize} rounded-lg flex items-center justify-center border-2 transition-all duration-75 touch-none ${
                activeDir.down
                  ? 'bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#11151f] border-[#fef3c7] border-b-2 translate-y-[3px]'
                  : 'bg-gradient-to-b from-[#2b364d] to-[#151b29] text-[#f1f5f9] border-[#4f5f82] border-b-[5px] border-b-[#0a0e17]'
              }`}
            >
              <ChevronDown className="h-6 w-6 drop-shadow" />
            </button>
            <div />
          </div>
        )}
      </div>

      {/* Contextual Hold-to-Revive Button when standing beside a knocked-down teammate */}
      {canReviveTeammate && (
        <div className="fixed bottom-[124px] sm:bottom-[142px] left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1 select-none touch-none">
          <div className="rounded-full p-[3px] bg-[#060910]/95 shadow-[0_0_24px_rgba(16,185,129,0.7)] animate-pulse">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onReviveHold(true);
              }}
              onPointerUp={() => onReviveHold(false)}
              onPointerLeave={() => onReviveHold(false)}
              onPointerCancel={() => onReviveHold(false)}
              aria-label={`Hold to revive ${reviveTargetName || 'teammate'}`}
              className="relative overflow-hidden h-[60px] w-[60px] rounded-full border-2 border-[#6ee7b7] border-b-[5px] border-b-[#022c22] bg-gradient-to-b from-[#10b981] to-[#065f46] flex flex-col items-center justify-center touch-none cursor-pointer"
            >
              <span
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#fde047]/45 border-t-2 border-[#fef08a] transition-[height] duration-75"
                style={{ height: `${Math.round(Math.max(0, Math.min(1, reviveProgress)) * 100)}%` }}
              />
              <ReviveEmblem className="relative z-10 h-6 w-6" />
              <span className="relative z-10 font-pixel text-[8px] text-[#ecfdf5] leading-none mt-0.5">REVIVE</span>
            </button>
          </div>
          <span className="font-pixel text-[9px] text-[#6ee7b7] bg-[#070a12]/85 px-2 py-0.5 border border-[#10b981]/60 whitespace-nowrap">
            {reviveProgress > 0 ? `REVIVING ${Math.round(reviveProgress * 100)}%` : `HOLD · ${reviveTargetName || 'ALLY'}`}
          </span>
        </div>
      )}

      {/* Quick-Pick Mobile Skill Upgrade Tray & Beacon (no tiny corner dots!) */}
      {skillPoints > 0 && (
        <>
          {upgradeTrayOpen && (
            <div
              className="fixed inset-x-0 bottom-[102px] sm:bottom-[118px] z-40 px-2.5 flex justify-center select-none touch-none"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="w-full max-w-[460px] bg-[#0b101b]/95 backdrop-blur-md border-2 border-[#fbbf24] rounded-xl p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.8)]">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#253047]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-pixel text-[11px] text-[#fde047] whitespace-nowrap">
                      +{skillPoints} Upgrade{skillPoints > 1 ? 's' : ''}
                    </span>
                    {isSoloMode && (
                      <span className="text-[10px] text-[#94a3b8] whitespace-nowrap">· Slow-Mo</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onAutoUpgradeSkill();
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-[#f59e0b] border border-[#fef08a] text-[#11151f] font-pixel text-[10px] font-bold active:translate-y-[1px] cursor-pointer whitespace-nowrap"
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onSetUpgradeTrayOpen(false);
                      }}
                      aria-label="Close upgrade menu"
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-[#1a2234] border border-[#334155] text-[#cbd5e1] flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        slot: 'dash' as const,
                        name: inSpaceRealm ? 'Jetpack' : dashLabel,
                        gain: inSpaceRealm ? '+Fuel · +Spd' : '-14% CD · +Spd',
                        color: inSpaceRealm ? '#fb923c' : '#60a5fa',
                        icon: inSpaceRealm ? <JetpackEmblem className="h-4 w-4 shrink-0" /> : <DashEmblem className="h-4 w-4 shrink-0" />,
                      },
                      {
                        slot: 'skill1' as const,
                        name: skillLabel,
                        gain: '-11% CD · +DMG',
                        color: '#fbbf24',
                        icon: <HeroSkillEmblem className="h-4 w-4 shrink-0" />,
                      },
                      {
                        slot: 'skill2' as const,
                        name: skill2Label,
                        gain: '-11% CD · +Arc',
                        color: '#38bdf8',
                        icon: <ArcNovaEmblem className="h-4 w-4 shrink-0" />,
                      },
                      {
                        slot: 'skill3' as const,
                        name: skill3Label,
                        gain: '-10% CD · +Ward',
                        color: '#34d399',
                        icon: <AegisEmblem className="h-4 w-4 shrink-0" />,
                      },
                      {
                        slot: 'skill4' as const,
                        name: skill4Label,
                        gain: '-11% CD · +Frost',
                        color: '#67e8f9',
                        icon: <FrostWrathEmblem className="h-4 w-4 shrink-0" />,
                      },
                      {
                        slot: 'shield' as const,
                        name: 'Shield',
                        gain: '-10% CD · +Block',
                        color: '#22d3ee',
                        icon: <ShieldEmblem className="h-4 w-4 shrink-0" />,
                      },
                    ] as const
                  ).map((item) => {
                    const rank = skillRanks[item.slot];
                    const maxed = rank >= skillMaxRank;
                    return (
                      <button
                        key={item.slot}
                        type="button"
                        disabled={maxed}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!maxed) onUpgradeSkill(item.slot);
                        }}
                        className={`min-h-[54px] flex flex-col items-start justify-between rounded-lg border px-2 py-1.5 text-left transition-colors ${
                          maxed
                            ? 'bg-[#101622] border-[#1e293b] opacity-45 cursor-default'
                            : 'bg-[#161f32] hover:bg-[#1e2a42] active:bg-[#263552] border-[#334155] cursor-pointer'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between gap-1">
                          <span className="flex items-center gap-1 min-w-0">
                            {item.icon}
                            <span className="text-[11px] font-semibold text-[#f8fafc] truncate">{item.name}</span>
                          </span>
                          <span className="text-[9px] font-mono tabular-nums text-[#fde047] shrink-0">
                            {maxed ? 'MAX' : `${rank}→${rank + 1}`}
                          </span>
                        </div>
                        <span className="text-[9px] font-medium leading-tight whitespace-nowrap" style={{ color: maxed ? '#64748b' : item.color }}>
                          {maxed ? 'Max Rank' : item.gain}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Dedicated bottom-center Upgrade Trigger (clean ≥44px thumb target) */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 select-none touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSetUpgradeTrayOpen(!upgradeTrayOpen);
              }}
              aria-label={`Open skill upgrades (${skillPoints} available)`}
              className="min-h-[44px] px-3.5 rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-2 border-[#fef9c3] border-b-[4px] border-b-[#78350f] text-[#11151f] font-pixel text-[11px] font-bold flex items-center gap-1.5 shadow-[0_6px_18px_rgba(251,191,36,0.5)] cursor-pointer active:translate-y-[1px] whitespace-nowrap"
            >
              <ArrowUp className="h-4 w-4 stroke-[3]" />
              <span>+{skillPoints} Upgrade</span>
            </button>
          </div>
        </>
      )}

      {/* Right Thumb Differentiated Action Cluster (No key badges or tiny corner dots on mobile!) */}
      <div className="fixed safe-area-bottom-right z-20 flex flex-col items-end gap-1.5 sm:gap-2 select-none touch-none">
        {/* Compact Secondary Row: Hero Skills + Universal Shield */}
        <div className="flex items-end gap-1.5 pr-0.5">
          <DeepGameButton
            label="SHIELD"
            ratio={shieldReadyRatio}
            sizeClass={secondarySkillSize}
            accentHex="#22d3ee"
            topBg="#0891b2"
            bottomBg="#164e63"
            lipColor="#083344"
            ringColor="#67e8f9"
            textColor="#ecfeff"
            readyGlow="rgba(34,211,238,0.5)"
            ariaLabel="Energy Shield defensive barrier"
            onTrigger={onShield}
            isActive={shieldActive}
            icon={<ShieldEmblem className={secondaryIconCls} />}
            rank={skillRanks.shield}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.shield < skillMaxRank}
          />

          <DeepGameButton
            label={skill2Label}
            ratio={skill2ReadyRatio}
            sizeClass={secondarySkillSize}
            accentHex="#38bdf8"
            topBg="#0284c7"
            bottomBg="#0c4a6e"
            lipColor="#082f49"
            ringColor="#7dd3fc"
            textColor="#e0f2fe"
            readyGlow="rgba(56,189,248,0.45)"
            ariaLabel={`${skill2FullName} skill`}
            onTrigger={onSkill2}
            icon={<ArcNovaEmblem className={secondaryIconCls} />}
            rank={skillRanks.skill2}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.skill2 < skillMaxRank}
          />

          <DeepGameButton
            label={skill3Label}
            ratio={skill3ReadyRatio}
            sizeClass={secondarySkillSize}
            accentHex="#34d399"
            topBg="#059669"
            bottomBg="#064e3b"
            lipColor="#022c22"
            ringColor="#6ee7b7"
            textColor="#d1fae5"
            readyGlow="rgba(52,211,153,0.45)"
            ariaLabel={`${skill3FullName} skill`}
            onTrigger={onSkill3}
            icon={<AegisEmblem className={secondaryIconCls} />}
            rank={skillRanks.skill3}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.skill3 < skillMaxRank}
          />

          <DeepGameButton
            label={skill4Label}
            ratio={skill4ReadyRatio}
            sizeClass={secondarySkillSize}
            accentHex="#67e8f9"
            topBg="#0e7490"
            bottomBg="#164e63"
            lipColor="#083344"
            ringColor="#a5f3fc"
            textColor="#ecfeff"
            readyGlow="rgba(103,232,249,0.48)"
            ariaLabel={`${skill4FullName} skill`}
            onTrigger={onSkill4}
            icon={<FrostWrathEmblem className={secondaryIconCls} />}
            rank={skillRanks.skill4}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.skill4 < skillMaxRank}
          />
        </div>

        {/* Primary Arc: Medium Mobility + Medium Signature + Largest Primary Attack */}
        <div className="flex items-end gap-1.5 sm:gap-2">
          <DeepGameButton
            label={dashLabel}
            ratio={dashReadyRatio}
            sizeClass={primarySkillSize}
            accentHex={inSpaceRealm ? '#fb923c' : '#60a5fa'}
            topBg={inSpaceRealm ? (jetpackActive ? '#f97316' : '#ea580c') : '#2563eb'}
            bottomBg={inSpaceRealm ? '#7c2d12' : '#1e3a8a'}
            lipColor={inSpaceRealm ? '#431407' : '#0f172a'}
            ringColor={inSpaceRealm ? '#fdba74' : '#93c5fd'}
            textColor={inSpaceRealm ? '#ffedd5' : '#dbeafe'}
            readyGlow={inSpaceRealm ? 'rgba(251,146,60,0.52)' : 'rgba(96,165,250,0.4)'}
            ariaLabel={inSpaceRealm ? 'Hold to fire Jetpack thrusters' : `${dashFullName} dodge`}
            onTrigger={onDash}
            onPressStart={inSpaceRealm ? () => onJetpackHold(true) : undefined}
            onPressEnd={inSpaceRealm ? () => onJetpackHold(false) : undefined}
            isFuelMode={inSpaceRealm}
            isOverheated={inSpaceRealm && jetpackOverheated}
            icon={inSpaceRealm ? <JetpackEmblem className={primaryIconCls} /> : <DashEmblem className={primaryIconCls} />}
            rank={skillRanks.dash}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.dash < skillMaxRank}
          />

          <DeepGameButton
            label={skillLabel}
            ratio={skillReadyRatio}
            sizeClass={primarySkillSize}
            accentHex="#fbbf24"
            topBg="#d97706"
            bottomBg="#78350f"
            lipColor="#451a03"
            ringColor="#fde047"
            textColor="#fef3c7"
            readyGlow="rgba(251,191,36,0.52)"
            ariaLabel={`${skillFullName} signature skill`}
            onTrigger={onSkill}
            icon={<HeroSkillEmblem className={primaryIconCls} />}
            rank={skillRanks.skill1}
            maxRank={skillMaxRank}
            canUpgrade={skillPoints > 0 && skillRanks.skill1 < skillMaxRank}
          />

          <DeepGameButton
            label="ATK"
            ratio={1}
            sizeClass={atkSize}
            accentHex="#ef4444"
            topBg="#dc2626"
            bottomBg="#7f1d1d"
            lipColor="#450a0a"
            ringColor="#fca5a5"
            textColor="#fee2e2"
            readyGlow="rgba(239,68,68,0.48)"
            ariaLabel="Primary Attack (tap or hold)"
            onTrigger={onAttack}
            onPressStart={() => {
              onAttack();
              onAttackHold(true);
            }}
            onPressEnd={() => onAttackHold(false)}
            icon={<SwordEmblem className={atkIconCls} />}
            isPrimary
          />
        </div>
      </div>
    </>
  );
}

import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Sparkles, Sword, Wind } from 'lucide-react';
import { TouchControlMode, TouchControlSize } from '../game/types';

interface MobileControlsProps {
  mode: TouchControlMode;
  size: TouchControlSize;
  dashReadyRatio: number;
  skillReadyRatio: number;
  onMoveVector: (x: number, y: number) => void;
  onAttack: () => void;
  onDash: () => void;
  onSkill: () => void;
}

export function MobileControls({
  mode,
  size,
  dashReadyRatio,
  skillReadyRatio,
  onMoveVector,
  onAttack,
  onDash,
  onSkill,
}: MobileControlsProps) {
  const originRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const dpadStateRef = useRef({ up: false, down: false, left: false, right: false });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState({ up: false, down: false, left: false, right: false });

  const isLarge = size === 'large';
  const maxR = isLarge ? 44 : 36;

  // Virtual Joystick handlers (supports touch & pointer!)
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
  const skillBtnClass = isLarge ? 'h-[74px] w-[74px]' : 'h-[62px] w-[62px]';
  const secBtnClass = isLarge ? 'h-[58px] w-[58px]' : 'h-[50px] w-[50px]';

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
            className={`${isLarge ? 'h-32 w-32' : 'h-26 w-26'} rounded-full bg-[#0e131e]/55 border-2 border-[#3b4764]/85 flex items-center justify-center backdrop-blur-[1px] touch-none cursor-pointer`}
            aria-label="Virtual movement joystick"
          >
            <div
              className={`${isLarge ? 'h-13 w-13' : 'h-11 w-11'} rounded-full bg-[#fbbf24]/85 border-2 border-[#fef3c7]/90 shadow-lg pointer-events-none transition-transform duration-75`}
              style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            />
          </div>
        ) : (
          <div className="grid grid-cols-3 grid-rows-3 gap-1 p-1 bg-[#0e131e]/40 border border-[#2f3a52]/65">
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('up', true)}
              onPointerUp={() => setDir('up', false)}
              onPointerLeave={() => setDir('up', false)}
              onPointerCancel={() => setDir('up', false)}
              aria-label="Move up"
              className={`${dpadBtnSize} flex items-center justify-center border-2 transition-colors touch-none ${
                activeDir.up ? 'bg-[#fbbf24] text-[#11151f] border-[#fef3c7]' : 'bg-[#151b29]/82 text-[#e2e8f0] border-[#394563]'
              }`}
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('left', true)}
              onPointerUp={() => setDir('left', false)}
              onPointerLeave={() => setDir('left', false)}
              onPointerCancel={() => setDir('left', false)}
              aria-label="Move left"
              className={`${dpadBtnSize} flex items-center justify-center border-2 transition-colors touch-none ${
                activeDir.left ? 'bg-[#fbbf24] text-[#11151f] border-[#fef3c7]' : 'bg-[#151b29]/82 text-[#e2e8f0] border-[#394563]'
              }`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center justify-center bg-[#0d111a]/60 border border-[#263044]" />
            <button
              type="button"
              onPointerDown={() => setDir('right', true)}
              onPointerUp={() => setDir('right', false)}
              onPointerLeave={() => setDir('right', false)}
              onPointerCancel={() => setDir('right', false)}
              aria-label="Move right"
              className={`${dpadBtnSize} flex items-center justify-center border-2 transition-colors touch-none ${
                activeDir.right ? 'bg-[#fbbf24] text-[#11151f] border-[#fef3c7]' : 'bg-[#151b29]/82 text-[#e2e8f0] border-[#394563]'
              }`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => setDir('down', true)}
              onPointerUp={() => setDir('down', false)}
              onPointerLeave={() => setDir('down', false)}
              onPointerCancel={() => setDir('down', false)}
              aria-label="Move down"
              className={`${dpadBtnSize} flex items-center justify-center border-2 transition-colors touch-none ${
                activeDir.down ? 'bg-[#fbbf24] text-[#11151f] border-[#fef3c7]' : 'bg-[#151b29]/82 text-[#e2e8f0] border-[#394563]'
              }`}
            >
              <ChevronDown className="h-5 w-5" />
            </button>
            <div />
          </div>
        )}
      </div>

      {/* Right Thumb Action Cluster (ATK / DASH / SKILL) */}
      <div className="fixed safe-area-bottom-right z-20 flex items-end gap-2.5 select-none touch-none">
        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDash();
            }}
            aria-label="Dash"
            className={`${secBtnClass} relative overflow-hidden rounded-full bg-[#101c2d]/88 border-2 border-[#38bdf8] text-[#e0f2fe] flex flex-col items-center justify-center active:scale-95 transition-transform touch-none`}
          >
            <span
              className="absolute inset-x-0 bottom-0 bg-[#38bdf8]/25 pointer-events-none"
              style={{ height: `${Math.round(dashReadyRatio * 100)}%` }}
            />
            <Wind className="relative h-4 w-4" />
            <span className="relative font-pixel text-[9px] leading-none mt-0.5">DASH</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onAttack();
            }}
            aria-label="Attack burst"
            className={`${secBtnClass} rounded-full bg-[#2a151b]/88 border-2 border-[#f87171] text-[#fee2e2] flex flex-col items-center justify-center active:scale-95 transition-transform touch-none`}
          >
            <Sword className="h-4 w-4" />
            <span className="font-pixel text-[9px] leading-none mt-0.5">ATK</span>
          </button>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onSkill();
          }}
          aria-label="Special skill"
          className={`${skillBtnClass} relative overflow-hidden rounded-full border-2 flex flex-col items-center justify-center active:scale-95 transition-transform touch-none ${
            skillReadyRatio >= 1
              ? 'bg-[#452a08]/92 border-[#fde047] text-[#fef08a] shadow-[0_0_16px_rgba(251,191,36,0.45)]'
              : 'bg-[#1a1815]/88 border-[#785923] text-[#cbd5e1]'
          }`}
        >
          <span
            className="absolute inset-x-0 bottom-0 bg-[#f59e0b]/30 pointer-events-none"
            style={{ height: `${Math.round(skillReadyRatio * 100)}%` }}
          />
          <Sparkles className="relative h-5 w-5" />
          <span className="relative font-pixel text-[10px] leading-none mt-0.5">SKILL</span>
        </button>
      </div>
    </>
  );
}

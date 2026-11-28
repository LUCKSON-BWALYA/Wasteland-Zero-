import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { InputManager } from '../game/controls/InputManager';
import type { ControlSettings, HUDStateSnapshot } from '../game/types';

interface MobileControlsProps {
  inputMgr: InputManager;
  settings: ControlSettings;
  hud: HUDStateSnapshot;
  onPause: () => void;
}

interface StickKnob {
  active: boolean;
  ox: number;
  oy: number;
}

export function MobileControls({ inputMgr, settings, hud, onPause }: MobileControlsProps) {
  const [moveKnob, setMoveKnob] = useState<StickKnob>({ active: false, ox: 0, oy: 0 });
  const [aimKnob, setAimKnob] = useState<StickKnob>({ active: false, ox: 0, oy: 0 });

  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const moveCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxRadius = 46;

  const handleStickDown = (
    kind: 'move' | 'aim',
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (kind === 'move') {
      movePointerId.current = e.pointerId;
      moveCenter.current = { x: cx, y: cy };
    } else {
      aimPointerId.current = e.pointerId;
      aimCenter.current = { x: cx, y: cy };
    }
    updateStick(kind, e.clientX, e.clientY);
  };

  const handleStickMove = (
    kind: 'move' | 'aim',
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (kind === 'move' && movePointerId.current !== e.pointerId) return;
    if (kind === 'aim' && aimPointerId.current !== e.pointerId) return;
    updateStick(kind, e.clientX, e.clientY);
  };

  const handleStickUp = (
    kind: 'move' | 'aim',
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (kind === 'move' && movePointerId.current === e.pointerId) {
      movePointerId.current = null;
      inputMgr.moveStick = { active: false, dx: 0, dy: 0, magnitude: 0 };
      setMoveKnob({ active: false, ox: 0, oy: 0 });
    }
    if (kind === 'aim' && aimPointerId.current === e.pointerId) {
      aimPointerId.current = null;
      inputMgr.aimStick = { active: false, dx: 0, dy: 0, magnitude: 0 };
      setAimKnob({ active: false, ox: 0, oy: 0 });
    }
  };

  const updateStick = (kind: 'move' | 'aim', clientX: number, clientY: number) => {
    const center = kind === 'move' ? moveCenter.current : aimCenter.current;
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    const mag = Math.min(1, clamped / maxRadius);
    const state = {
      active: true,
      dx: dist > 2 ? dx / dist : 0,
      dy: dist > 2 ? dy / dist : 0,
      magnitude: mag,
    };

    if (kind === 'move') {
      inputMgr.moveStick = state;
      setMoveKnob({ active: true, ox, oy });
    } else {
      inputMgr.aimStick = state;
      setAimKnob({ active: true, ox, oy });
    }
  };

  const moveStickEl = (
    <div
      role="application"
      aria-label="Movement virtual joystick"
      onPointerDown={(e) => handleStickDown('move', e)}
      onPointerMove={(e) => handleStickMove('move', e)}
      onPointerUp={(e) => handleStickUp('move', e)}
      onPointerCancel={(e) => handleStickUp('move', e)}
      className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[rgba(14,18,20,0.55)] border-2 border-white/25 touch-none flex items-center justify-center"
    >
      <span className="absolute bottom-2 text-[9px] font-bold tracking-widest text-white/40 pointer-events-none">
        MOVE
      </span>
      <div
        className="w-12 h-12 rounded-full bg-[#76ff3a]/75 border-2 border-white/70 pointer-events-none"
        style={{
          transform: `translate(${moveKnob.ox}px, ${moveKnob.oy}px)`,
        }}
      />
    </div>
  );

  const rightClusterEl = (
    <div className="pointer-events-auto flex items-end gap-3 touch-none">
      {/* Utility buttons column */}
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Reload weapon"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputMgr.triggerTouchAction('reload');
            }}
            className="w-12 h-12 rounded-full bg-[rgba(14,18,20,0.78)] active:bg-[#334155] border border-white/25 text-[11px] font-bold text-[#e8ecea] flex items-center justify-center"
          >
            RLD
          </button>
          <button
            type="button"
            aria-label="Switch weapon"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputMgr.triggerTouchAction('switch');
            }}
            className="w-12 h-12 rounded-full bg-[rgba(14,18,20,0.78)] active:bg-[#334155] border border-white/25 text-[11px] font-bold text-[#fef08a] flex items-center justify-center"
          >
            SWP
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Dash"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputMgr.triggerTouchAction('dash');
            }}
            className={`w-12 h-12 rounded-full border text-[11px] font-bold flex items-center justify-center ${
              hud.dashCooldown <= 0.05
                ? 'bg-[#0284c7]/80 border-[#7dd3fc] text-white'
                : 'bg-[rgba(14,18,20,0.65)] border-white/15 text-[#9ca8a3]'
            }`}
          >
            DSH
          </button>
          <button
            type="button"
            aria-label="Special ability"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputMgr.triggerTouchAction('special');
            }}
            className={`w-12 h-12 rounded-full border text-[11px] font-bold flex items-center justify-center ${
              hud.specialCooldown <= 0.05
                ? 'bg-[#4d7c0f]/85 border-[#76ff3a] text-white'
                : 'bg-[rgba(14,18,20,0.65)] border-white/15 text-[#9ca8a3]'
            }`}
          >
            SPC
          </button>
        </div>
      </div>

      {/* Aim joystick + Fire hold button */}
      <div className="flex flex-col items-center gap-2">
        {!settings.autoFire && (
          <button
            type="button"
            aria-label="Fire weapon"
            onPointerDown={(e) => {
              e.stopPropagation();
              inputMgr.touchFiring = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              inputMgr.touchFiring = false;
            }}
            onPointerCancel={() => {
              inputMgr.touchFiring = false;
            }}
            className="w-14 h-14 rounded-full bg-[#dc2626]/85 active:bg-[#ef4444] border-2 border-[#fca5a5] text-xs font-bold tracking-wider text-white flex items-center justify-center"
          >
            FIRE
          </button>
        )}

        <div
          role="application"
          aria-label="Aiming virtual joystick"
          onPointerDown={(e) => handleStickDown('aim', e)}
          onPointerMove={(e) => handleStickMove('aim', e)}
          onPointerUp={(e) => handleStickUp('aim', e)}
          onPointerCancel={(e) => handleStickUp('aim', e)}
          className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[rgba(14,18,20,0.55)] border-2 border-[#f59e0b]/45 touch-none flex items-center justify-center"
        >
          <span className="absolute bottom-2 text-[9px] font-bold tracking-widest text-[#f59e0b]/55 pointer-events-none">
            AIM
          </span>
          <div
            className="w-12 h-12 rounded-full bg-[#f59e0b]/80 border-2 border-white/75 pointer-events-none"
            style={{
              transform: `translate(${aimKnob.ox}px, ${aimKnob.oy}px)`,
            }}
          />
        </div>
      </div>

      <button
        type="button"
        aria-label="Pause"
        onClick={onPause}
        className="sr-only"
      >
        Pause
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-x-0 bottom-0 pointer-events-none safe-area-pad z-30 flex items-end justify-between px-4 pb-4"
      style={{ opacity: settings.controlOpacity }}
    >
      {settings.swapSticks ? rightClusterEl : moveStickEl}
      {settings.swapSticks ? moveStickEl : rightClusterEl}
    </div>
  );
}

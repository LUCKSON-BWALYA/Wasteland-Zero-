import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import type { InputManager } from '../game/controls/InputManager';
import type { ControlSettings, HUDStateSnapshot, MobileControlId } from '../game/types';

interface MobileControlsProps {
  inputMgr: InputManager;
  settings: ControlSettings;
  hud: HUDStateSnapshot;
  onPause?: () => void;
}

interface StickKnob {
  active: boolean;
  ox: number;
  oy: number;
}

function CircularProgressRing({
  size,
  progress,
  strokeColor,
  trackColor = 'rgba(255,255,255,0.14)',
}: {
  size: number;
  progress: number; // 0..1
  strokeColor: string;
  trackColor?: string;
}) {
  const strokeWidth = 2.5;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="absolute inset-0 -rotate-90 pointer-events-none"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset] duration-75"
      />
    </svg>
  );
}

export function MobileControls({ inputMgr, settings, hud, onPause }: MobileControlsProps) {
  const [moveKnob, setMoveKnob] = useState<StickKnob>({ active: false, ox: 0, oy: 0 });
  const [aimKnob, setAimKnob] = useState<StickKnob>({ active: false, ox: 0, oy: 0 });
  const [firingPressed, setFiringPressed] = useState(false);

  const movePointerId = useRef<number | null>(null);
  const aimPointerId = useRef<number | null>(null);
  const moveCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const aimCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isCompact = settings.mobileLayout === 'compact';
  const stickDiameter = isCompact ? 84 : 94;
  const maxRadius = isCompact ? 32 : 36;
  const aimDiameter = isCompact ? 78 : 86;
  const btnScale = Math.max(0.75, Math.min(1.35, settings.mobileButtonScale ?? 1));
  const offsets = settings.mobileButtonOffsets ?? {};

  const getControlTransform = (id: MobileControlId): CSSProperties => {
    const off = offsets[id];
    const x = off?.x ?? 0;
    const y = off?.y ?? 0;
    return {
      transform: `translate(${x}px, ${y}px) scale(${btnScale})`,
    };
  };

  const activeWeapon = hud.activeSlot === 0 ? hud.weapons[0] : hud.weapons[1] ?? hud.weapons[0];
  const canSwitchWeapon = hud.weapons[1] !== null;
  const canReload =
    !activeWeapon.isTemporarySpecial && !activeWeapon.reloading && activeWeapon.reserveAmmo > 0;
  const dashReady = hud.dashCooldown <= 0.05;
  const dashProgress =
    hud.dashMaxCooldown > 0 ? 1 - hud.dashCooldown / hud.dashMaxCooldown : 1;
  const specialReady = hud.specialCooldown <= 0.05;
  const specialProgress =
    hud.specialMaxCooldown > 0 ? 1 - hud.specialCooldown / hud.specialMaxCooldown : 1;
  const hasInteractPrompt = Boolean(hud.nearbyPrompt);
  const interactAccent = hud.nearbyPrompt?.accentColor ?? '#38bdf8';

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
      style={{
        width: stickDiameter,
        height: stickDiameter,
        ...getControlTransform('moveStick'),
        transformOrigin: settings.swapSticks ? 'bottom right' : 'bottom left',
      }}
      role="application"
      aria-label="Movement virtual joystick"
      onPointerDown={(e) => handleStickDown('move', e)}
      onPointerMove={(e) => handleStickMove('move', e)}
      onPointerUp={(e) => handleStickUp('move', e)}
      onPointerCancel={(e) => handleStickUp('move', e)}
      className="pointer-events-auto relative rounded-full bg-[rgba(10,14,16,0.34)] border border-white/22 shadow-[0_2px_12px_rgba(0,0,0,0.45)] touch-none flex items-center justify-center transition-colors"
    >
      {/* Minimalist directional ticks */}
      <span className="absolute top-1.5 w-0.5 h-1.5 rounded-full bg-white/30 pointer-events-none" />
      <span className="absolute bottom-1.5 w-0.5 h-1.5 rounded-full bg-white/30 pointer-events-none" />
      <span className="absolute left-1.5 h-0.5 w-1.5 rounded-full bg-white/30 pointer-events-none" />
      <span className="absolute right-1.5 h-0.5 w-1.5 rounded-full bg-white/30 pointer-events-none" />
      <div
        className={`w-9 h-9 rounded-full border pointer-events-none transition-colors duration-75 ${
          moveKnob.active
            ? 'bg-[#76ff3a]/55 border-[#bef264] shadow-[0_0_12px_rgba(118,255,58,0.4)]'
            : 'bg-white/18 border-white/45'
        }`}
        style={{
          transform: `translate(${moveKnob.ox}px, ${moveKnob.oy}px)`,
        }}
      />
    </div>
  );

  const actionGrid = (
    <div className="flex flex-col gap-2 items-end">
      {/* Top arc: Interact (Pick Up / Use) + Reload + Weapon Switch */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid="mobile-interact-btn"
          aria-label="Pick up or interact"
          style={{
            ...getControlTransform('interact'),
            borderColor: hasInteractPrompt ? `${interactAccent}cc` : undefined,
            boxShadow: hasInteractPrompt ? `0 0 12px ${interactAccent}44` : undefined,
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            inputMgr.triggerTouchAction('interact');
          }}
          className={`relative w-10 h-10 rounded-full bg-[rgba(10,14,16,0.62)] border flex items-center justify-center transition-transform duration-100 active:scale-90 touch-none shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            hasInteractPrompt ? 'text-white opacity-100' : 'border-white/25 text-[#cbd5e1] opacity-90'
          }`}
        >
          <span
            className="font-mono-num text-[10px] font-bold tracking-wider"
            style={hasInteractPrompt ? { color: interactAccent } : undefined}
          >
            USE
          </span>
        </button>

        <button
          type="button"
          aria-label="Reload weapon"
          style={getControlTransform('reload')}
          onPointerDown={(e) => {
            e.stopPropagation();
            inputMgr.triggerTouchAction('reload');
          }}
          className={`relative w-10 h-10 rounded-full bg-[rgba(10,14,16,0.52)] border flex items-center justify-center transition-transform duration-100 active:scale-90 touch-none shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            activeWeapon.reloading
              ? 'border-[#f59e0b]/80 text-[#fef08a]'
              : canReload
                ? 'border-white/25 text-[#e8ecea]'
                : 'border-white/10 text-white/35'
          }`}
        >
          {activeWeapon.reloading && (
            <CircularProgressRing
              size={40}
              progress={activeWeapon.reloadProgress}
              strokeColor="#f59e0b"
            />
          )}
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <polyline points="21 3 21 9 15 9" />
          </svg>
        </button>

        <button
          type="button"
          aria-label="Switch weapon"
          style={getControlTransform('switch')}
          onPointerDown={(e) => {
            e.stopPropagation();
            inputMgr.triggerTouchAction('switch');
          }}
          className={`relative w-10 h-10 rounded-full bg-[rgba(10,14,16,0.52)] border flex items-center justify-center transition-transform duration-100 active:scale-90 touch-none shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            canSwitchWeapon
              ? 'border-[#fef08a]/50 text-[#fef08a]'
              : 'border-white/12 text-white/35'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M7 16V4m0 0L3 8m4-4l4 4" />
            <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
          </svg>
          {canSwitchWeapon && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#0b0e10] border border-white/25 font-mono-num text-[8px] font-bold text-[#fef08a] flex items-center justify-center">
              {hud.activeSlot + 1}
            </span>
          )}
        </button>
      </div>

      {/* Bottom arc: Dash + Special Ability */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Dash"
          style={getControlTransform('dash')}
          onPointerDown={(e) => {
            e.stopPropagation();
            inputMgr.triggerTouchAction('dash');
          }}
          className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-100 active:scale-90 touch-none shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            dashReady
              ? 'bg-[rgba(14,42,58,0.62)] border border-[#38bdf8]/75 text-[#e0f2fe] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
              : 'bg-[rgba(10,14,16,0.48)] border border-white/12 text-white/40'
          }`}
        >
          {!dashReady && (
            <CircularProgressRing size={44} progress={dashProgress} strokeColor="#38bdf8" />
          )}
          <svg
            viewBox="0 0 24 24"
            className="w-4.5 h-4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M13 5l7 7-7 7" />
            <path d="M4 12h15" />
          </svg>
        </button>

        <button
          type="button"
          aria-label="Special ability"
          style={getControlTransform('special')}
          onPointerDown={(e) => {
            e.stopPropagation();
            inputMgr.triggerTouchAction('special');
          }}
          className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-100 active:scale-90 touch-none shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${
            specialReady
              ? 'bg-[rgba(24,48,16,0.68)] border border-[#76ff3a]/80 text-[#ecfccb] shadow-[0_0_14px_rgba(118,255,58,0.32)]'
              : 'bg-[rgba(10,14,16,0.48)] border border-white/12 text-white/40'
          }`}
        >
          {!specialReady && (
            <CircularProgressRing size={48} progress={specialProgress} strokeColor="#76ff3a" />
          )}
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        </button>
      </div>
    </div>
  );

  const aimFireColumn = (
    <div className="flex flex-col items-center gap-2">
      {/* Compact circular Fire trigger */}
      <button
        type="button"
        aria-label="Fire weapon"
        style={getControlTransform('fire')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          setFiringPressed(true);
          inputMgr.touchFiring = true;
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setFiringPressed(false);
          inputMgr.touchFiring = false;
        }}
        onPointerCancel={() => {
          setFiringPressed(false);
          inputMgr.touchFiring = false;
        }}
        className={`w-13 h-13 rounded-full border flex items-center justify-center transition-all duration-100 touch-none shadow-[0_2px_12px_rgba(0,0,0,0.45)] ${
          firingPressed
            ? 'scale-90 bg-[rgba(220,38,38,0.72)] border-[#fca5a5] text-white shadow-[0_0_16px_rgba(239,68,68,0.45)]'
            : settings.autoFire
              ? 'bg-[rgba(10,14,16,0.42)] border-[#76ff3a]/50 text-[#bef264]'
              : 'bg-[rgba(140,24,24,0.46)] border-[#ef4444]/70 text-[#fecaca]'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5.5 h-5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="7" />
          <line x1="12" y1="2" x2="12" y2="6" />
          <line x1="12" y1="18" x2="12" y2="22" />
          <line x1="2" y1="12" x2="6" y2="12" />
          <line x1="18" y1="12" x2="22" y2="12" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
      </button>

      {/* Compact Aim Virtual Stick */}
      <div
        style={{
          width: aimDiameter,
          height: aimDiameter,
          ...getControlTransform('aimStick'),
        }}
        role="application"
        aria-label="Aiming virtual joystick"
        onPointerDown={(e) => handleStickDown('aim', e)}
        onPointerMove={(e) => handleStickMove('aim', e)}
        onPointerUp={(e) => handleStickUp('aim', e)}
        onPointerCancel={(e) => handleStickUp('aim', e)}
        className="relative rounded-full bg-[rgba(10,14,16,0.34)] border border-[#f59e0b]/40 shadow-[0_2px_12px_rgba(0,0,0,0.45)] touch-none flex items-center justify-center"
      >
        <span className="absolute w-4 h-4 rounded-full border border-white/20 pointer-events-none" />
        <div
          className={`w-8.5 h-8.5 rounded-full border pointer-events-none transition-colors duration-75 ${
            aimKnob.active
              ? 'bg-[#f59e0b]/65 border-[#fef08a] shadow-[0_0_12px_rgba(245,158,11,0.45)]'
              : 'bg-[#f59e0b]/30 border-[#fde68a]/65'
          }`}
          style={{
            transform: `translate(${aimKnob.ox}px, ${aimKnob.oy}px)`,
          }}
        />
      </div>
    </div>
  );

  const rightClusterEl = (
    <div
      style={{
        transformOrigin: settings.swapSticks ? 'bottom left' : 'bottom right',
      }}
      className={`pointer-events-auto flex items-end gap-2.5 touch-none ${
        settings.swapSticks ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {actionGrid}
      {aimFireColumn}
    </div>
  );

  return (
    <div
      data-testid="mobile-controls"
      className="fixed inset-x-0 bottom-0 pointer-events-none safe-area-pad z-30 flex items-end justify-between px-3 pb-3 sm:px-4 sm:pb-4"
      style={{ opacity: settings.controlOpacity }}
    >
      {settings.swapSticks ? rightClusterEl : moveStickEl}
      {settings.swapSticks ? moveStickEl : rightClusterEl}
    </div>
  );
}

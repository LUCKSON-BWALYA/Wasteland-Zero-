import { DEFAULT_KEY_BINDINGS } from '../data/loopProgression';
import type { KeyBindAction, KeyBindingsConfig } from '../types';

export interface VirtualStickState {
  active: boolean;
  dx: number; // -1..1
  dy: number; // -1..1
  magnitude: number; // 0..1
}

export type TouchActionId = 'reload' | 'dash' | 'special' | 'interact' | 'switch' | 'pause';

export class InputManager {
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private pointerDown = false;
  private rightClickJustPressed = false;
  private pendingWeaponCycle: -1 | 0 | 1 = 0;
  private lastWheelCycleMs = 0;
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private hasPointerMoved = false;

  public moveStick: VirtualStickState = { active: false, dx: 0, dy: 0, magnitude: 0 };
  public aimStick: VirtualStickState = { active: false, dx: 0, dy: 0, magnitude: 0 };
  public touchFiring = false;
  public touchControlsActive = false;
  private pendingTouchActions = new Set<TouchActionId>();

  public sensitivity = 1.0;
  public autoFire = false;
  public hapticsEnabled = true;
  public keyBindings: KeyBindingsConfig = { ...DEFAULT_KEY_BINDINGS };

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;

  constructor() {
    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundBlur = this.clearAll.bind(this);
    this.boundVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) this.clearAll();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeyDown);
      window.addEventListener('keyup', this.boundKeyUp);
      window.addEventListener('blur', this.boundBlur);
      document.addEventListener('visibilitychange', this.boundVisibility);
    }
  }

  destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeyDown);
      window.removeEventListener('keyup', this.boundKeyUp);
      window.removeEventListener('blur', this.boundBlur);
      document.removeEventListener('visibilitychange', this.boundVisibility);
    }
  }

  setKeyBindings(bindings: KeyBindingsConfig): void {
    this.keyBindings = { ...DEFAULT_KEY_BINDINGS, ...bindings };
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (!this.keysHeld.has(code)) {
      this.keysJustPressed.add(code);
    }
    this.keysHeld.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  clearAll(): void {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.pointerDown = false;
    this.rightClickJustPressed = false;
    this.pendingWeaponCycle = 0;
    this.touchFiring = false;
    this.moveStick = { active: false, dx: 0, dy: 0, magnitude: 0 };
    this.aimStick = { active: false, dx: 0, dy: 0, magnitude: 0 };
    this.pendingTouchActions.clear();
  }

  setTouchControlsActive(active: boolean): void {
    this.touchControlsActive = active;
    if (active) {
      this.pointerDown = false;
      this.rightClickJustPressed = false;
    }
  }

  setDesktopPointer(screenX: number, screenY: number, isDown?: boolean): void {
    this.pointerScreenX = screenX;
    this.pointerScreenY = screenY;
    this.hasPointerMoved = true;
    if (typeof isDown === 'boolean') {
      this.pointerDown = isDown;
    }
  }

  setPointerDown(isDown: boolean): void {
    this.pointerDown = isDown;
  }

  triggerRightClick(): void {
    this.rightClickJustPressed = true;
  }

  consumeRightClick(): boolean {
    if (this.rightClickJustPressed) {
      this.rightClickJustPressed = false;
      return true;
    }
    return false;
  }

  triggerWeaponCycle(dir: -1 | 1, nowMs = Date.now()): boolean {
    if (nowMs - this.lastWheelCycleMs < 90) {
      return false;
    }
    this.lastWheelCycleMs = nowMs;
    this.pendingWeaponCycle = dir;
    return true;
  }

  consumeWeaponCycle(): -1 | 0 | 1 {
    const dir = this.pendingWeaponCycle;
    this.pendingWeaponCycle = 0;
    return dir;
  }

  triggerTouchAction(action: TouchActionId): void {
    this.pendingTouchActions.add(action);
    this.vibrate(14);
  }

  vibrate(ms: number): void {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore unsupported browsers
      }
    }
  }

  consumeJustPressed(code: string): boolean {
    if (this.keysJustPressed.has(code)) {
      this.keysJustPressed.delete(code);
      return true;
    }
    return false;
  }

  private getActionFallbackCodes(action: KeyBindAction): string[] {
    const primary = this.keyBindings[action];
    const codes = primary ? [primary] : [];
    if (action === 'dash' && primary === 'Space') codes.push('ShiftLeft');
    if (action === 'pause' && primary === 'Escape') codes.push('KeyP');
    if (action === 'moveUp' && primary === 'KeyW') codes.push('ArrowUp');
    if (action === 'moveDown' && primary === 'KeyS') codes.push('ArrowDown');
    if (action === 'moveLeft' && primary === 'KeyA') codes.push('ArrowLeft');
    if (action === 'moveRight' && primary === 'KeyD') codes.push('ArrowRight');
    return codes;
  }

  isActionHeld(action: KeyBindAction): boolean {
    for (const code of this.getActionFallbackCodes(action)) {
      if (this.keysHeld.has(code)) return true;
    }
    return false;
  }

  consumeActionPressed(action: KeyBindAction): boolean {
    for (const code of this.getActionFallbackCodes(action)) {
      if (this.keysJustPressed.has(code)) {
        this.keysJustPressed.delete(code);
        return true;
      }
    }
    return false;
  }

  consumeTouchAction(action: TouchActionId): boolean {
    if (this.pendingTouchActions.has(action)) {
      this.pendingTouchActions.delete(action);
      return true;
    }
    return false;
  }

  endFrame(): void {
    this.keysJustPressed.clear();
    this.pendingTouchActions.clear();
    this.rightClickJustPressed = false;
    this.pendingWeaponCycle = 0;
  }

  getMoveVector(): { x: number; y: number } {
    if (this.moveStick.active && this.moveStick.magnitude > 0.08) {
      const scaled = Math.min(1, this.moveStick.magnitude * this.sensitivity);
      const len = Math.hypot(this.moveStick.dx, this.moveStick.dy) || 1;
      return {
        x: (this.moveStick.dx / len) * scaled,
        y: (this.moveStick.dy / len) * scaled,
      };
    }

    let x = 0;
    let y = 0;
    if (this.isActionHeld('moveLeft')) x -= 1;
    if (this.isActionHeld('moveRight')) x += 1;
    if (this.isActionHeld('moveUp')) y -= 1;
    if (this.isActionHeld('moveDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  isFiring(): boolean {
    return this.pointerDown || this.touchFiring || this.aimStick.magnitude > 0.55;
  }

  getPointerScreen(): { x: number; y: number; active: boolean } {
    return { x: this.pointerScreenX, y: this.pointerScreenY, active: this.hasPointerMoved };
  }
}

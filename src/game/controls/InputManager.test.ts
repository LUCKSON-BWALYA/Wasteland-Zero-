import test from 'node:test';
import assert from 'node:assert/strict';
import { InputManager } from './InputManager';

test('InputManager normalizes WASD diagonal movement and clears held keys on clearAll', () => {
  const input = new InputManager();
  try {
    // Simulate keydown/keyup internally via private event handlers
    const anyInput = input as unknown as {
      onKeyDown: (e: { code: string }) => void;
      onKeyUp: (e: { code: string }) => void;
    };

    anyInput.onKeyDown({ code: 'KeyW' });
    anyInput.onKeyDown({ code: 'KeyD' });
    const diag = input.getMoveVector();
    assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 0.001);
    assert.ok(diag.x > 0 && diag.y < 0);

    anyInput.onKeyUp({ code: 'KeyW' });
    const right = input.getMoveVector();
    assert.deepEqual(right, { x: 1, y: 0 });

    input.clearAll();
    assert.deepEqual(input.getMoveVector(), { x: 0, y: 0 });
  } finally {
    input.destroy();
  }
});

test('InputManager handles right-click special trigger and debounced mouse wheel weapon cycling', () => {
  const input = new InputManager();
  try {
    assert.equal(input.consumeRightClick(), false);
    input.triggerRightClick();
    assert.equal(input.consumeRightClick(), true);
    assert.equal(input.consumeRightClick(), false);

    // Wheel weapon cycle accepts first event and debounces rapid bounce within 90ms
    assert.equal(input.triggerWeaponCycle(1, 1000), true);
    assert.equal(input.triggerWeaponCycle(-1, 1030), false);
    assert.equal(input.consumeWeaponCycle(), 1);
    assert.equal(input.consumeWeaponCycle(), 0);

    // Subsequent scroll after debounce window triggers cleanly
    assert.equal(input.triggerWeaponCycle(-1, 1120), true);
    assert.equal(input.consumeWeaponCycle(), -1);

    // endFrame clears unconsumed edge triggers
    input.triggerRightClick();
    input.triggerWeaponCycle(1, 1300);
    input.endFrame();
    assert.equal(input.consumeRightClick(), false);
    assert.equal(input.consumeWeaponCycle(), 0);
  } finally {
    input.destroy();
  }
});

test('InputManager isolates desktop firing state when switching to touch mode', () => {
  const input = new InputManager();
  try {
    input.setDesktopPointer(400, 300, true);
    assert.equal(input.isFiring(), true);

    input.setTouchControlsActive(true);
    assert.equal(input.touchControlsActive, true);
    assert.equal(input.isFiring(), false);

    input.touchFiring = true;
    assert.equal(input.isFiring(), true);

    input.clearAll();
    assert.equal(input.isFiring(), false);
  } finally {
    input.destroy();
  }
});

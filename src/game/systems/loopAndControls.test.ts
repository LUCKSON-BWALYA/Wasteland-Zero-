import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBAT_SHRINES,
  DEFAULT_KEY_BINDINGS,
  detectKeyBindConflicts,
  formatKeyCodeLabel,
  getLoopBossTitle,
  getLoopUniverse,
  getLoopUnlockedWeaponForTransition,
  LOOP_CHARACTER_ASCENSIONS,
} from '../data/loopProgression';
import { computeSpecialWeaponStats, SPECIAL_WEAPON_LIST } from '../data/specialWeapons';
import { SaveSystem } from './SaveSystem';

function installMemoryStorage(): Record<string, string> {
  const store: Record<string, string> = {};
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = String(v);
      },
      removeItem: (k: string) => {
        delete store[k];
      },
      clear: () => {
        for (const k of Object.keys(store)) delete store[k];
      },
    },
  });
  return store;
}

test('Keybind formatting and duplicate conflict detection work accurately', () => {
  assert.equal(formatKeyCodeLabel('KeyE'), 'E');
  assert.equal(formatKeyCodeLabel('Space'), 'SPACE');
  assert.equal(formatKeyCodeLabel('Escape'), 'ESC');
  assert.equal(formatKeyCodeLabel('ArrowUp'), 'UP');

  const noConflicts = detectKeyBindConflicts(DEFAULT_KEY_BINDINGS);
  assert.equal(noConflicts.size, 0);

  const withConflict = detectKeyBindConflicts({
    ...DEFAULT_KEY_BINDINGS,
    interact: 'KeyR',
  });
  assert.equal(withConflict.has('interact'), true);
  assert.equal(withConflict.has('reload'), true);
  assert.equal(withConflict.has('dash'), false);
});

test('SaveSystem defaults autoPickupWeapons to false and persists custom keyboard & mobile layout', () => {
  installMemoryStorage();
  const saveSys = new SaveSystem();
  const initial = saveSys.getData();

  assert.equal(initial.settings.autoPickupWeapons, false);
  assert.equal(initial.settings.mobileButtonScale, 1);
  assert.deepEqual(initial.settings.keyBindings, DEFAULT_KEY_BINDINGS);

  // Update custom keybinds, mobile button scale, and clamped offsets
  const updated = saveSys.updateSettings({
    autoPickupWeapons: true,
    mobileLayout: 'custom',
    mobileButtonScale: 1.8, // should clamp to 1.35
    mobileButtonOffsets: {
      dash: { x: 350, y: -40 }, // x should clamp to 260
    },
    keyBindings: {
      ...initial.settings.keyBindings,
      interact: 'KeyG',
      dash: 'ShiftLeft',
    },
  });

  assert.equal(updated.settings.autoPickupWeapons, true);
  assert.equal(updated.settings.mobileLayout, 'custom');
  assert.equal(updated.settings.mobileButtonScale, 1.35);
  assert.deepEqual(updated.settings.mobileButtonOffsets.dash, { x: 260, y: -40 });
  assert.equal(updated.settings.keyBindings.interact, 'KeyG');
  assert.equal(updated.settings.keyBindings.dash, 'ShiftLeft');

  // Reload from localStorage and verify persistence
  const reloaded = new SaveSystem().getData();
  assert.equal(reloaded.settings.autoPickupWeapons, true);
  assert.equal(reloaded.settings.keyBindings.interact, 'KeyG');
  assert.deepEqual(reloaded.settings.mobileButtonOffsets.dash, { x: 260, y: -40 });

  // Reset control settings restores defaults cleanly
  const reset = saveSys.resetControlSettings();
  assert.equal(reset.settings.autoPickupWeapons, false);
  assert.equal(reset.settings.mobileLayout, 'standard');
  assert.equal(reset.settings.mobileButtonScale, 1);
  assert.deepEqual(reset.settings.mobileButtonOffsets, {});
  assert.deepEqual(reset.settings.keyBindings, DEFAULT_KEY_BINDINGS);
});

test('Campaign loop progression scales universes, unlocks hidden weapons, and unlocks survivor ascensions', () => {
  installMemoryStorage();
  const saveSys = new SaveSystem();

  assert.equal(getLoopUniverse(0), null);
  const loop1 = getLoopUniverse(1)!;
  const loop2 = getLoopUniverse(2)!;
  const loop4 = getLoopUniverse(4)!;
  assert.equal(loop1.name, 'PARADOX SECTOR');
  assert.ok(loop2.enemyHpMult > loop1.enemyHpMult);
  assert.ok(loop4.enemyHpMult > loop2.enemyHpMult);
  assert.equal(getLoopBossTitle('the_reactor', 'The Reactor', 1), 'PARADOX The Reactor');

  assert.equal(getLoopUnlockedWeaponForTransition(1), 'chrono_carbine');
  assert.equal(getLoopUnlockedWeaponForTransition(2), 'singularity_lance');

  const res1 = saveSys.recordLoopReached(1, 'raven');
  assert.equal(res1.unlockedWeapon, 'chrono_carbine');
  assert.equal(res1.unlockedAbility, 'raven');
  assert.ok(saveSys.getData().unlockedWeapons.includes('chrono_carbine'));
  assert.ok(saveSys.getData().unlockedLoopAbilities.includes('raven'));
  assert.equal(saveSys.getData().stats.bestLoop, 1);

  const res2 = saveSys.recordLoopReached(2, 'vex');
  assert.equal(res2.unlockedWeapon, 'singularity_lance');
  assert.equal(res2.unlockedAbility, 'vex');
  assert.ok(saveSys.getData().unlockedWeapons.includes('singularity_lance'));
  assert.equal(saveSys.getData().stats.bestLoop, 2);

  // All 10 characters have loop ascensions & shrines are defined
  assert.equal(Object.keys(LOOP_CHARACTER_ASCENSIONS).length, 10);
  assert.equal(COMBAT_SHRINES.length, 4);

  // All 5 Special Weapons define finite inRunCharges & cooldown
  for (const sw of SPECIAL_WEAPON_LIST) {
    const s = computeSpecialWeaponStats(sw.id, 1);
    assert.ok(s.inRunCharges >= 10, `${sw.id} should have finite in-run charges`);
    assert.ok(s.cooldown > 0, `${sw.id} should have positive cooldown`);
  }
});

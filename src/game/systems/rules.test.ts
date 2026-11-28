import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProjectileDamage,
  computePlayerStats,
  generateArenaLayout,
  getRegionForWave,
  getWaveConfig,
  getXpThreshold,
  rollMutationChoices,
  rollWeaponRarity,
} from './rules';

test('generateArenaLayout guarantees open spawn clearing and bounded coordinates', () => {
  const layout = generateArenaLayout('dustlands', 42);
  assert.equal(layout.cols, 34);
  assert.equal(layout.rows, 24);

  const { tx, ty } = layout.playerSpawn;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      assert.equal(
        layout.tiles[ty + dy][tx + dx],
        'floor',
        `Expected open floor around spawn at (${tx + dx}, ${ty + dy})`,
      );
    }
  }

  assert.ok(layout.enemySpawns.length >= 10, 'Should provide enemy spawn points away from center');
  for (const sp of layout.enemySpawns) {
    const dist = Math.hypot(sp.tx - tx, sp.ty - ty);
    assert.ok(dist >= 6.5, 'Enemy spawns must keep safe distance from player spawn');
  }

  assert.equal(layout.floorVariants.length, layout.rows);
  assert.equal(layout.wallVariants.length, layout.rows);
  for (let y = 0; y < layout.rows; y++) {
    for (let x = 0; x < layout.cols; x++) {
      assert.ok(layout.floorVariants[y][x] >= 0 && layout.floorVariants[y][x] <= 5);
      assert.ok(layout.wallVariants[y][x] >= 0 && layout.wallVariants[y][x] <= 2);
    }
  }
  const layoutB = generateArenaLayout('dustlands', 42);
  assert.deepEqual(layout.floorVariants, layoutB.floorVariants);
  assert.deepEqual(layout.decorProps, layoutB.decorProps);
});

test('computePlayerStats applies character passives, upgrades, and mutations', () => {
  const baseRaven = computePlayerStats(
    'raven',
    { heavy_impact: 2, critical_strike: 2, extra_vitality: 1 },
    {
      hull_plating: 2,
      weapon_calibration: 1,
      field_boots: 1,
      salvage_magnet: 0,
      reserve_ammo: 0,
    },
    0.8,
  );

  // Raven base 110 + 2*12 + 1*30 = 164
  assert.equal(baseRaven.maxHp, 164);
  assert.equal(baseRaven.critChance, 0.24);
  assert.ok(baseRaven.damageMultiplier > 1.5);

  const lowHpAdrenaline = computePlayerStats(
    'vex',
    { adrenaline: 1 },
    {
      hull_plating: 0,
      weapon_calibration: 0,
      field_boots: 0,
      salvage_magnet: 0,
      reserve_ammo: 0,
    },
    0.4,
  );
  assert.ok(lowHpAdrenaline.moveSpeed > 255);
  assert.ok(lowHpAdrenaline.fireRateMultiplier > 1.15);
});

test('calculateProjectileDamage handles crits and rarity multipliers', () => {
  const normal = calculateProjectileDamage('revolver', 'common', 1.0, 0, 1.85, 0.99);
  assert.equal(normal.damage, 28);
  assert.equal(normal.isCrit, false);

  const critEpic = calculateProjectileDamage('revolver', 'epic', 1.0, 0.5, 2.0, 0.1);
  assert.equal(critEpic.isCrit, true);
  assert.ok(critEpic.damage > 80);
});

test('rollMutationChoices respects maxStacks and incompatibility', () => {
  const choices = rollMutationChoices(
    { explosive_rounds: 1, regeneration: 3 },
    3,
    () => 0.1,
  );
  assert.equal(choices.length, 3);
  for (const c of choices) {
    assert.notEqual(c.id, 'regeneration');
    assert.notEqual(c.id, 'toxic_blood');
  }
});

test('wave progression and region assignment scale across modes', () => {
  assert.equal(getRegionForWave(1, 'campaign'), 'dustlands');
  assert.equal(getRegionForWave(3, 'campaign'), 'dustlands');
  assert.equal(getRegionForWave(4, 'campaign'), 'toxic_marsh');
  assert.equal(getRegionForWave(10, 'campaign'), 'reactor_core');

  const wave1 = getWaveConfig(1, 'survival');
  const wave6 = getWaveConfig(6, 'survival');
  assert.equal(wave1.isBossWave, false);
  assert.equal(wave6.isBossWave, true);
  assert.ok(wave6.hpScale > wave1.hpScale);
  assert.ok(getXpThreshold(3) > getXpThreshold(1));
  assert.ok(['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(rollWeaponRarity(5)));
});

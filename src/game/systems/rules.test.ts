import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_LIST, CHARACTER_VARIANTS } from '../data/characters';
import {
  advanceMutationCharge,
  calculateProjectileDamage,
  calculateWaveClearScrapBonus,
  computePlayerStats,
  generateArenaLayout,
  getRegionForWave,
  getWaveConfig,
  getXpThreshold,
  rollMutationChoices,
  rollWeaponRarity,
} from './rules';
import { getPermanentUpgradeCost, PERMANENT_UPGRADES } from './SaveSystem';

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
      rapid_holster: 0,
      field_boots: 1,
      reactor_capacitor: 0,
      nano_armor: 0,
      salvage_magnet: 0,
      reserve_ammo: 0,
    },
    0.8,
  );

  // Raven base 110 + 2*14 + 1*30 = 168
  assert.equal(baseRaven.maxHp, 168);
  assert.equal(baseRaven.critChance, 0.24);
  assert.ok(baseRaven.damageMultiplier > 1.5);

  const lowHpAdrenaline = computePlayerStats(
    'vex',
    { adrenaline: 1 },
    {
      hull_plating: 0,
      weapon_calibration: 0,
      rapid_holster: 0,
      field_boots: 0,
      reactor_capacitor: 0,
      nano_armor: 0,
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

test('Phase B roster has 10 survivors, variants, and evolution scaling', () => {
  assert.equal(CHARACTER_LIST.length, 10);
  assert.ok(CHARACTER_VARIANTS.length >= 20);

  const emptyUpgrades = {
    hull_plating: 0,
    weapon_calibration: 0,
    rapid_holster: 0,
    field_boots: 0,
    reactor_capacitor: 0,
    nano_armor: 0,
    salvage_magnet: 0,
    reserve_ammo: 0,
  };

  const nyx = computePlayerStats('nyx', {}, emptyUpgrades, 1.0);
  assert.equal(nyx.critChance, 0.16);

  const brute = computePlayerStats('brute', {}, emptyUpgrades, 1.0);
  assert.equal(brute.damageMitigation, 0.22);
  assert.equal(brute.knockbackMultiplier, 1.25);

  const patch = computePlayerStats('patch', {}, emptyUpgrades, 1.0, 'patch_gold_rig');
  assert.ok(Math.abs(patch.scrapMultiplier - 1.35 * 1.2) < 0.001);
  assert.equal(patch.ammoYieldMultiplier, 1.25);
  assert.equal(patch.fireRateMultiplier, 1.1);

  const morph = computePlayerStats('morph', {}, emptyUpgrades, 1.0);
  assert.equal(morph.eliteBossDamageMultiplier, 1.25);

  const zero = computePlayerStats('zero', {}, emptyUpgrades, 1.0);
  assert.equal(zero.critMultiplier, 2.2);
  assert.equal(zero.projectileSpeedMultiplier, 1.2);
  assert.equal(zero.projectileRangeMultiplier, 1.15);

  const echo = computePlayerStats('echo', {}, emptyUpgrades, 1.0, 'echo_void_pulse');
  assert.equal(echo.cooldownMultiplier, 0.8);
  assert.equal(echo.nuclearSpecialBlast, true);
  assert.ok(echo.moveSpeed > 240);

  const bloodReaperLow = computePlayerStats('raven', {}, emptyUpgrades, 0.4, 'raven_blood_reaper', 3);
  assert.equal(bloodReaperLow.maxHp, 110 + 24);
  assert.equal(bloodReaperLow.healOnKill, 4);
  assert.ok(bloodReaperLow.damageMultiplier > 1.18 * 1.12 * 1.2);

  const ghost = computePlayerStats('raven', {}, emptyUpgrades, 1.0, 'raven_nuclear_ghost');
  assert.equal(ghost.nuclearSpecialBlast, true);

  const siege = computePlayerStats('unit09', {}, emptyUpgrades, 1.0, 'unit09_siege_frame');
  assert.equal(siege.maxHp, 150 + 20);
  assert.equal(siege.scrapMultiplier, 1.15);
});

test('Phase 2 rebalanced permanent upgrades and wave scrap bonuses apply cleanly', () => {
  assert.equal(PERMANENT_UPGRADES.length, 8);
  const magnetDef = PERMANENT_UPGRADES.find((u) => u.id === 'salvage_magnet')!;
  assert.equal(getPermanentUpgradeCost(magnetDef, 0), 20);
  assert.equal(getPermanentUpgradeCost(magnetDef, 2), 50);

  const upgradedStats = computePlayerStats(
    'raven',
    {},
    {
      hull_plating: 2,
      weapon_calibration: 2,
      rapid_holster: 3,
      field_boots: 2,
      reactor_capacitor: 3,
      nano_armor: 3,
      salvage_magnet: 2,
      reserve_ammo: 2,
    },
    1.0,
  );
  assert.equal(upgradedStats.maxHp, 110 + 28);
  assert.equal(upgradedStats.moveSpeed, 215 + 20);
  assert.ok(Math.abs(upgradedStats.fireRateMultiplier - 1.15) < 0.001);
  assert.ok(Math.abs(upgradedStats.reloadMultiplier - 0.76) < 0.001);
  assert.ok(Math.abs(upgradedStats.cooldownMultiplier - 0.82) < 0.001);
  assert.equal(upgradedStats.maxShield, 18);
  assert.ok(Math.abs(upgradedStats.damageMitigation - 0.12) < 0.001);
  assert.equal(upgradedStats.magnetRadius, 72 + 48);
  assert.ok(Math.abs(upgradedStats.scrapMultiplier - 1.16) < 0.001);
  assert.ok(Math.abs(upgradedStats.reserveBonusRatio - 1.36) < 0.001);
  assert.ok(Math.abs(upgradedStats.ammoYieldMultiplier - 1.2) < 0.001);

  assert.equal(calculateWaveClearScrapBonus(1, 1), 18);
  assert.equal(calculateWaveClearScrapBonus(3, 1.5), 45);
});

test('Phase 4 advanceMutationCharge banks single and multi-level charges cleanly', () => {
  const partial = advanceMutationCharge(0, 1, 55, 30);
  assert.equal(partial.gainedCharges, 0);
  assert.equal(partial.level, 1);
  assert.equal(partial.xp, 30);
  assert.equal(partial.xpToNext, 55);

  const single = advanceMutationCharge(30, 1, 55, 35);
  assert.equal(single.gainedCharges, 1);
  assert.equal(single.level, 2);
  assert.equal(single.xp, 10);
  assert.equal(single.xpToNext, getXpThreshold(2));

  // Massive boss XP burst should cleanly grant 2+ banked mutation charges with bounded remainder
  const multi = advanceMutationCharge(0, 1, 55, 220);
  assert.ok(multi.gainedCharges >= 2);
  assert.ok(multi.xp < multi.xpToNext);
  assert.equal(multi.level, 1 + multi.gainedCharges);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_LIST, CHARACTER_VARIANTS, EVOLUTION_COSTS } from '../data/characters';
import { BOSSES, ENEMIES } from '../data/enemies';
import {
  computeCodexProgress,
  DATA_FRAGMENTS,
  evaluateSecretArenaAccess,
  pickSecretArenaForWave,
  SECRET_ARENAS,
  SECRET_ARENA_ORDER,
  SECRET_LOCATIONS,
  SECRET_NPCS,
} from '../data/secrets';
import {
  advanceMutationCharge,
  calculateProjectileDamage,
  calculateWaveClearScrapBonus,
  calculateWaveScrapBreakdown,
  computePlayerStats,
  generateArenaLayout,
  getRegionForWave,
  getWaveConfig,
  getXpThreshold,
  rollBossScrapReward,
  rollEnemyScrapDrop,
  rollMutationChoices,
  rollWeaponRarity,
} from './rules';
import {
  createDefaultSaveData,
  getPermanentUpgradeCost,
  PERMANENT_UPGRADES,
  SaveSystem,
} from './SaveSystem';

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
  assert.ok(layout.hiddenStashes.length >= 2 && layout.hiddenStashes.length <= 3);
  assert.ok(layout.secretRoom, 'Should carve a secret alcove behind a cracked wall');
  if (layout.secretRoom) {
    assert.equal(layout.tiles[layout.secretRoom.wallTile.ty][layout.secretRoom.wallTile.tx], 'wall');
    assert.equal(layout.tiles[layout.secretRoom.chestPoint.ty][layout.secretRoom.chestPoint.tx], 'floor');
  }
  const layoutB = generateArenaLayout('dustlands', 42);
  assert.deepEqual(layout.floorVariants, layoutB.floorVariants);
  assert.deepEqual(layout.decorProps, layoutB.decorProps);
  assert.deepEqual(layout.hiddenStashes, layoutB.hiddenStashes);
  assert.deepEqual(layout.secretRoom, layoutB.secretRoom);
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
      precision_optics: 0,
    },
    0.8,
  );

  // Raven base 110 + 2*16 + 1*30 = 172
  assert.equal(baseRaven.maxHp, 172);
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
      precision_optics: 0,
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
    precision_optics: 0,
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

test('Scrap Economy rebalance: escalating upgrade tree costs, bounded ranks, and tiered scrap drops', () => {
  assert.equal(PERMANENT_UPGRADES.length, 9);
  assert.equal(EVOLUTION_COSTS[0], 1000);

  const hullDef = PERMANENT_UPGRADES.find((u) => u.id === 'hull_plating')!;
  const bootsDef = PERMANENT_UPGRADES.find((u) => u.id === 'field_boots')!;
  const holsterDef = PERMANENT_UPGRADES.find((u) => u.id === 'rapid_holster')!;
  const ammoDef = PERMANENT_UPGRADES.find((u) => u.id === 'reserve_ammo')!;
  const calibDef = PERMANENT_UPGRADES.find((u) => u.id === 'weapon_calibration')!;
  const opticsDef = PERMANENT_UPGRADES.find((u) => u.id === 'precision_optics')!;
  const capDef = PERMANENT_UPGRADES.find((u) => u.id === 'reactor_capacitor')!;
  const armorDef = PERMANENT_UPGRADES.find((u) => u.id === 'nano_armor')!;

  assert.equal(getPermanentUpgradeCost(hullDef, 0), 150);
  assert.equal(getPermanentUpgradeCost(bootsDef, 0), 200);
  assert.equal(getPermanentUpgradeCost(holsterDef, 0), 250);
  assert.equal(getPermanentUpgradeCost(ammoDef, 0), 300);
  assert.equal(getPermanentUpgradeCost(calibDef, 0), 350);
  assert.equal(getPermanentUpgradeCost(opticsDef, 0), 400);
  assert.equal(getPermanentUpgradeCost(capDef, 0), 500);
  assert.equal(getPermanentUpgradeCost(armorDef, 0), 700);
  assert.ok(getPermanentUpgradeCost(hullDef, 1) > getPermanentUpgradeCost(hullDef, 0));
  assert.equal(getPermanentUpgradeCost(hullDef, hullDef.maxLevel), 0);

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
      precision_optics: 2,
    },
    1.0,
  );
  assert.equal(upgradedStats.maxHp, 110 + 32);
  assert.equal(upgradedStats.moveSpeed, 215 + 20);
  assert.ok(Math.abs(upgradedStats.fireRateMultiplier - 1.12) < 0.001);
  assert.ok(Math.abs(upgradedStats.reloadMultiplier - 0.76) < 0.001);
  assert.ok(Math.abs(upgradedStats.cooldownMultiplier - 0.79) < 0.001);
  assert.ok(Math.abs(upgradedStats.specialPowerMultiplier - 1.3) < 0.001);
  assert.equal(upgradedStats.maxShield, 24);
  assert.ok(Math.abs(upgradedStats.damageMitigation - 0.15) < 0.001);
  assert.equal(upgradedStats.magnetRadius, 72 + 48);
  assert.ok(Math.abs(upgradedStats.scrapMultiplier - 1.12) < 0.001);
  assert.ok(Math.abs(upgradedStats.reserveBonusRatio - 1.36) < 0.001);
  assert.ok(Math.abs(upgradedStats.ammoYieldMultiplier - 1.2) < 0.001);
  assert.ok(Math.abs(upgradedStats.critChance - 0.08) < 0.001);
  assert.ok(Math.abs(upgradedStats.critMultiplier - 2.01) < 0.001);

  // Ordinary enemies do not drop scrap 100% of the time and yield tiered ranges
  const noDrop = rollEnemyScrapDrop(ENEMIES.crawler, { rng: () => 0.9 });
  assert.equal(noDrop.amount, 0);
  const seq = [0.1, 0.5, 0.5];
  let idx = 0;
  const basicDrop = rollEnemyScrapDrop(ENEMIES.crawler, { rng: () => seq[idx++] ?? 0.5 });
  assert.ok(basicDrop.amount >= 1 && basicDrop.amount <= 3);

  const miniDrop = rollEnemyScrapDrop(ENEMIES.brute, { isMiniBoss: true, rng: () => 0.5 });
  assert.ok(miniDrop.amount >= 12 && miniDrop.amount <= 20);

  const wardenDrop = rollBossScrapReward(BOSSES.the_warden, () => 0.5);
  assert.ok(wardenDrop >= 25 && wardenDrop <= 40);
  const reactorDrop = rollBossScrapReward(BOSSES.the_reactor, () => 0.5);
  assert.ok(reactorDrop >= 40 && reactorDrop <= 60);

  const baseClear = calculateWaveClearScrapBonus(1, 1);
  const skilledClear = calculateWaveScrapBreakdown(1, 1, {
    noDamage: true,
    efficientClear: true,
    challengeCompleted: true,
  });
  assert.equal(baseClear, 8);
  assert.ok(skilledClear.total > baseClear + 15);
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

test('Hidden Arenas: 5 secret arenas, unique bosses/enemies, 10 fragments, 3 NPCs, and access progression', () => {
  assert.equal(SECRET_ARENA_ORDER.length, 5);
  assert.equal(DATA_FRAGMENTS.length, 10);
  assert.equal(SECRET_NPCS.length, 3);

  const uniqueBosses = new Set<string>();
  for (const id of SECRET_ARENA_ORDER) {
    const def = SECRET_ARENAS[id];
    assert.ok(def, `Missing secret arena ${id}`);
    assert.ok(BOSSES[def.bossId], `Missing boss ${def.bossId}`);
    uniqueBosses.add(def.bossId);
    for (const enemyId of def.enemyPool) {
      assert.ok(ENEMIES[enemyId], `Missing enemy ${enemyId}`);
    }
  }
  assert.equal(uniqueBosses.size, 5);

  const baseSave = createDefaultSaveData();
  const baseCtx = {
    save: baseSave,
    characterId: 'raven' as const,
    variantId: 'raven_standard',
    wave: 1,
    equippedWeaponIds: ['revolver' as const],
  };

  assert.equal(evaluateSecretArenaAccess('forgotten_bunker', baseCtx).unlocked, true);
  assert.equal(evaluateSecretArenaAccess('toxic_nest', baseCtx).unlocked, false);
  assert.equal(evaluateSecretArenaAccess('blacksite', baseCtx).unlocked, false);
  assert.equal(evaluateSecretArenaAccess('sunken_reactor', baseCtx).unlocked, false);
  assert.equal(evaluateSecretArenaAccess('void_chamber', baseCtx).unlocked, false);

  // Character / item / discovery unlocks
  assert.equal(
    evaluateSecretArenaAccess('toxic_nest', { ...baseCtx, characterId: 'toxin' }).unlocked,
    true,
  );
  assert.equal(
    evaluateSecretArenaAccess('blacksite', { ...baseCtx, characterId: 'unit09' }).unlocked,
    true,
  );
  assert.equal(
    evaluateSecretArenaAccess('sunken_reactor', {
      ...baseCtx,
      equippedWeaponIds: ['plasma_rifle'],
    }).unlocked,
    true,
  );
  assert.equal(
    evaluateSecretArenaAccess('void_chamber', {
      ...baseCtx,
      save: {
        ...baseSave,
        discoveredSecretArenas: ['forgotten_bunker', 'toxic_nest'],
      },
    }).unlocked,
    true,
  );

  // pickSecretArenaForWave always yields an unlocked arena
  const picked = pickSecretArenaForWave(1, 99, baseCtx);
  assert.equal(picked, 'forgotten_bunker');
});

test('Hidden Arenas: layouts guarantee reachable secret doors, switches, passages, teleporters, and altars', () => {
  for (const normalRegion of ['dustlands', 'toxic_marsh', 'iron_ruins', 'reactor_core'] as const) {
    const layout = generateArenaLayout(normalRegion, 777);
    assert.ok(layout.secretRoom, `${normalRegion} should generate secretRoom`);
    assert.ok(layout.concealedPassage, `${normalRegion} should generate concealedPassage`);
    assert.ok(layout.keycardDoor, `${normalRegion} should generate keycardDoor`);
    assert.ok(layout.hiddenSwitch, `${normalRegion} should generate hiddenSwitch`);
    assert.ok(layout.clueBeacon, `${normalRegion} should generate clueBeacon`);
    assert.ok(layout.secretTeleporter, `${normalRegion} should generate secretTeleporter`);
    assert.ok(layout.npcPoint, `${normalRegion} should generate npcPoint`);
    assert.ok(layout.fragmentPoint, `${normalRegion} should generate fragmentPoint`);
    assert.equal(layout.tiles[layout.hiddenSwitch!.ty][layout.hiddenSwitch!.tx], 'floor');
    assert.equal(layout.tiles[layout.secretTeleporter!.ty][layout.secretTeleporter!.tx], 'floor');
    assert.equal(layout.tiles[layout.clueBeacon!.ty][layout.clueBeacon!.tx], 'floor');
  }

  for (const secretId of SECRET_ARENA_ORDER) {
    const layout = generateArenaLayout(secretId, 1234);
    assert.equal(layout.regionId, secretId);
    assert.ok(layout.bossAltarPoint, `${secretId} should generate bossAltarPoint`);
    assert.ok(layout.fragmentPoint, `${secretId} should generate fragmentPoint`);
    assert.equal(layout.tiles[layout.bossAltarPoint!.ty][layout.bossAltarPoint!.tx], 'floor');
    assert.equal(layout.tiles[layout.playerSpawn.ty][layout.playerSpawn.tx], 'floor');
  }
});

test('SaveSystem persists and resets discovered secret arenas, fragments, and NPCs', () => {
  const store = new Map<string, string>();
  const prevStorage = globalThis.localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };

  try {
    const sys = new SaveSystem();
    assert.equal(sys.recordSecretArenaDiscovered('forgotten_bunker'), true);
    assert.equal(sys.recordSecretArenaDiscovered('forgotten_bunker'), false);
    assert.equal(sys.recordSecretArenaCleared('forgotten_bunker'), true);
    assert.equal(sys.recordSecretLocationDiscovered('breakable_wall'), true);
    assert.equal(sys.recordSecretLocationDiscovered('breakable_wall'), false);
    assert.equal(sys.recordSecretLocationDiscovered('hidden_switch'), true);
    assert.equal(sys.recordDataFragment('frag_01_bunker_manifest'), true);
    assert.equal(sys.recordSecretNpcMet('kael'), true);

    const reloaded = new SaveSystem();
    const d = reloaded.getData();
    assert.deepEqual(d.discoveredSecretArenas, ['forgotten_bunker']);
    assert.deepEqual(d.clearedSecretArenas, ['forgotten_bunker']);
    assert.deepEqual(d.discoveredSecretLocations, ['breakable_wall', 'hidden_switch']);
    assert.deepEqual(d.collectedFragments, ['frag_01_bunker_manifest']);
    assert.deepEqual(d.secretNpcsMet, ['kael']);

    const codex = computeCodexProgress(d);
    assert.equal(SECRET_LOCATIONS.length, 8);
    assert.equal(codex.arenasDiscovered, 1);
    assert.equal(codex.arenasCleared, 1);
    assert.equal(codex.locationsDiscovered, 2);
    assert.equal(codex.fragmentsCollected, 1);
    assert.equal(codex.npcsMet, 1);
    assert.ok(codex.overallPercent > 0 && codex.overallPercent < 100);

    reloaded.resetProgress();
    assert.equal(reloaded.getData().discoveredSecretArenas.length, 0);
    assert.equal(reloaded.getData().discoveredSecretLocations.length, 0);
    assert.equal(reloaded.getData().collectedFragments.length, 0);
  } finally {
    (globalThis as unknown as { localStorage: Storage }).localStorage = prevStorage;
  }
});

test('SaveSystem persists HUD/Control settings, clamps ranges, and restores defaults cleanly', () => {
  const store = new Map<string, string>();
  const prevStorage = globalThis.localStorage;
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };

  try {
    const sys = new SaveSystem();
    const updated = sys.updateSettings({
      controlMode: 'mobile',
      hudScale: 1.9,
      hudVisibility: 'compact',
      showWaveObjective: false,
      showCombatStats: false,
      swapSticks: true,
      autoFire: true,
      controlOpacity: 0.1,
      musicVolume: 0.25,
      muted: true,
    });

    assert.equal(updated.settings.controlMode, 'mobile');
    assert.equal(updated.settings.showTouchControls, 'always');
    assert.equal(updated.settings.hudScale, 1.25);
    assert.equal(updated.settings.controlOpacity, 0.35);
    assert.equal(updated.settings.hudVisibility, 'compact');
    assert.equal(updated.settings.showWaveObjective, false);

    // Restore Default Controls resets control/HUD preferences while keeping audio levels
    const restored = sys.resetControlSettings();
    assert.equal(restored.settings.controlMode, 'auto');
    assert.equal(restored.settings.showTouchControls, 'auto');
    assert.equal(restored.settings.hudScale, 1.0);
    assert.equal(restored.settings.hudVisibility, 'full');
    assert.equal(restored.settings.showWaveObjective, true);
    assert.equal(restored.settings.showCombatStats, true);
    assert.equal(restored.settings.swapSticks, false);
    assert.equal(restored.settings.autoFire, false);
    assert.equal(restored.settings.musicVolume, 0.25);
    assert.equal(restored.settings.muted, true);
  } finally {
    (globalThis as unknown as { localStorage: Storage }).localStorage = prevStorage;
  }
});


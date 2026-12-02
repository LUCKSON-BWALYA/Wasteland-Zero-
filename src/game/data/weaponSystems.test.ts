import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTACHMENT_LIST,
  isAttachmentCompatibleWithWeapon,
  validateAttachmentConfiguration,
} from './attachments';
import {
  computeSpecialWeaponStats,
  evaluateSpecialWeaponChallenge,
  SPECIAL_WEAPON_LIST,
} from './specialWeapons';
import {
  computeModifiedWeaponStats,
  createDefaultWeaponProgress,
  getWeaponStatAvailableCap,
  getWeaponStatMaxCap,
  MAX_WEAPON_LEVEL,
  WEAPON_STAT_CATEGORIES,
} from './weaponProgression';
import { WEAPON_LIST, WEAPONS } from './weapons';
import { SaveSystem } from '../systems/SaveSystem';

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

test('All 17 armory weapons define valid categories and computeModifiedWeaponStats scales & clamps safely', () => {
  assert.equal(WEAPON_LIST.length, 17);
  assert.equal(WEAPON_STAT_CATEGORIES.length, 9);

  for (const w of WEAPON_LIST) {
    assert.ok(w.category, `${w.id} must define a category`);
    const base = computeModifiedWeaponStats(w.id, createDefaultWeaponProgress());
    assert.equal(base.level, 1);
    assert.equal(base.damage, WEAPONS[w.id].damage);
    assert.equal(base.magSize, WEAPONS[w.id].magSize);
  }

  // Maxed assault rifle + attachments must scale positively yet obey safe balance caps
  const boosted = computeModifiedWeaponStats('assault_rifle', {
    level: MAX_WEAPON_LEVEL,
    statRanks: {
      damage: 5,
      fireRate: 4,
      accuracy: 5,
      reloadSpeed: 4,
      magCapacity: 5,
      critDamage: 4,
      projectileSpeed: 4,
      stability: 5,
      range: 5,
    },
    attachments: {
      optic: 'tactical_scope',
      barrel: 'heavy_barrel',
      magazine: 'high_cap_mag',
      grip: 'stabilizing_grip',
      special_mod: 'ap_rounds',
    },
  });
  const stock = computeModifiedWeaponStats('assault_rifle', createDefaultWeaponProgress());
  assert.ok(boosted.damage > stock.damage);
  assert.ok(boosted.magSize > stock.magSize);
  assert.ok(boosted.spreadDeg < stock.spreadDeg);
  assert.ok(boosted.recoilMult < stock.recoilMult);
  assert.ok(boosted.armorPenetration >= 0.35);
  assert.ok(boosted.estimatedDps > stock.estimatedDps);
  // Balance clamping check: damage never exceeds 1.65x base
  assert.ok(boosted.damage <= Math.round(WEAPONS.assault_rifle.damage * 1.65) + 1);
});

test('Attachment compatibility enforces class and weapon-specific rules with clear reasons', () => {
  assert.equal(ATTACHMENT_LIST.length, 23);

  // Sniper scope on shotgun is incompatible
  const sniperOnShotgun = isAttachmentCompatibleWithWeapon('adv_sniper_scope', 'shotgun');
  assert.equal(sniperOnShotgun.compatible, false);
  assert.ok(sniperOnShotgun.reason && sniperOnShotgun.reason.length > 0);

  // Suppressor on flamethrower or railgun is incompatible
  assert.equal(isAttachmentCompatibleWithWeapon('suppressor', 'flamethrower').compatible, false);
  assert.equal(isAttachmentCompatibleWithWeapon('suppressor', 'railgun').compatible, false);

  // Cryo rounds on flamethrower is incompatible
  assert.equal(isAttachmentCompatibleWithWeapon('cryo_rounds', 'flamethrower').compatible, false);

  // Valid loadout on sniper_rifle passes validation
  const validSniper = validateAttachmentConfiguration('sniper_rifle', {
    optic: 'adv_sniper_scope',
    barrel: 'precision_barrel',
    magazine: 'quick_reload_mag',
    grip: 'stabilizing_grip',
    special_mod: 'ap_rounds',
  });
  assert.equal(validSniper.valid, true);
  assert.equal(validSniper.errors.length, 0);

  // Invalid multi-slot or mismatched config is rejected
  const invalidConfig = validateAttachmentConfiguration('shotgun', {
    optic: 'adv_sniper_scope',
    barrel: 'extended_mag' as unknown as 'suppressor',
  });
  assert.equal(invalidConfig.valid, false);
  assert.ok(invalidConfig.errors.length >= 2);
});

test('Weapon stat caps gate progression behind weapon chassis level', () => {
  assert.equal(getWeaponStatAvailableCap('pistol', 1, 'damage'), 1);
  assert.equal(getWeaponStatAvailableCap('pistol', 3, 'damage'), 3);
  assert.equal(
    getWeaponStatAvailableCap('pistol', 5, 'damage'),
    getWeaponStatMaxCap('pistol', 'damage'),
  );
  // Heavy weapon magCapacity max cap is 3 even at level 5
  assert.equal(getWeaponStatAvailableCap('rocket_launcher', 5, 'magCapacity'), 3);
});

test('SaveSystem v2->v3 migration, weapon upgrades, builds, and Special Weapon lifecycle', () => {
  const store = installMemoryStorage();
  // Seed a legacy v2 save
  store['wasteland_zero_save_v1'] = JSON.stringify({
    version: 2,
    scrap: 2000,
    selectedCharacter: 'raven',
    unlockedWeapons: ['pistol', 'revolver', 'shotgun', 'assault_rifle'],
    stats: {
      runsPlayed: 4,
      victories: 1,
      totalKills: 120,
      bossesDefeated: 2,
      highScore: 4200,
      bestWave: 7,
      bestSurvivalSeconds: 300,
    },
  });

  const saveSys = new SaveSystem();
  const data = saveSys.getData();
  assert.equal(data.version, 3);
  assert.equal(data.scrap, 2000);
  assert.equal(data.specialChallenges.bossKills, 2);
  assert.ok(data.unlockedAttachments.includes('red_dot'));

  // Grant materials & test weapon level + stat gating
  saveSys.addMaterials({ weaponParts: 30, advancedComponents: 20, energyCores: 10 });

  // Upgrade assault_rifle Damage rank 1 succeeds, rank 2 fails until Weapon Level 2
  const stat1 = saveSys.upgradeWeaponStat('assault_rifle', 'damage');
  assert.equal(stat1.ok, true);
  const stat2Gated = saveSys.upgradeWeaponStat('assault_rifle', 'damage');
  assert.equal(stat2Gated.ok, false);
  assert.match(stat2Gated.reason ?? '', /Level 2/i);

  const lvl2 = saveSys.upgradeWeaponLevel('assault_rifle');
  assert.equal(lvl2.ok, true);
  assert.equal(saveSys.getWeaponProgress('assault_rifle').level, 2);

  const stat2Unlocked = saveSys.upgradeWeaponStat('assault_rifle', 'damage');
  assert.equal(stat2Unlocked.ok, true);

  // Craft & equip attachment + save/rename/apply/restore build
  const craftSupp = saveSys.unlockAttachment('suppressor');
  assert.equal(craftSupp.ok, true);
  const eqSupp = saveSys.equipAttachment('assault_rifle', 'barrel', 'suppressor');
  assert.equal(eqSupp.ok, true);

  // Incompatibility blocked when equipping sniper scope on shotgun
  saveSys.unlockAttachment('adv_sniper_scope');
  const eqBad = saveSys.equipAttachment('shotgun', 'optic', 'adv_sniper_scope');
  assert.equal(eqBad.ok, false);

  const savedBuild = saveSys.saveWeaponBuild('assault_rifle', 'Stealth AR');
  assert.equal(savedBuild.ok, true);
  assert.ok(savedBuild.buildId);
  saveSys.renameWeaponBuild('assault_rifle', savedBuild.buildId!, 'Night Ops');
  assert.equal(saveSys.getWeaponProgress('assault_rifle').savedBuilds[0].name, 'Night Ops');

  saveSys.restoreDefaultWeaponConfig('assault_rifle');
  assert.equal(saveSys.getWeaponProgress('assault_rifle').attachments.barrel, undefined);

  const reapplied = saveSys.applyWeaponBuild('assault_rifle', savedBuild.buildId!);
  assert.equal(reapplied.ok, true);
  assert.equal(saveSys.getWeaponProgress('assault_rifle').attachments.barrel, 'suppressor');

  // Special Weapons lineup (all 5 exist and scale cleanly)
  assert.equal(SPECIAL_WEAPON_LIST.length, 5);
  saveSys.grantSpecialFragment('thunder_hammer', 5);
  saveSys.advanceSpecialChallenges({ electricKillsOrHits: 40 });
  const evalThunder = evaluateSpecialWeaponChallenge(
    'thunder_hammer',
    saveSys.getData().specialWeapons.thunder_hammer,
    saveSys.getData().specialChallenges,
  );
  assert.equal(evalThunder.canUnlock, true);

  const unlockThunder = saveSys.unlockSpecialWeapon('thunder_hammer');
  assert.equal(unlockThunder.ok, true);
  assert.equal(saveSys.getData().specialWeapons.thunder_hammer?.state, 'unlocked');

  // Upgrade unlocked Thunder Hammer
  saveSys.grantSpecialFragment('thunder_hammer', 2);
  const upgThunder = saveSys.upgradeSpecialWeapon('thunder_hammer');
  assert.equal(upgThunder.ok, true);
  assert.equal(saveSys.getData().specialWeapons.thunder_hammer?.level, 2);

  const statsL1 = computeSpecialWeaponStats('thunder_hammer', 1);
  const statsL2 = computeSpecialWeaponStats('thunder_hammer', 2);
  assert.ok(statsL2.damage > statsL1.damage);
  assert.ok(statsL1.inRunCharges > 0);
  assert.ok(statsL2.inRunCharges > statsL1.inRunCharges);
});

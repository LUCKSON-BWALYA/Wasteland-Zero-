import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIAL_WEAPON_LIST } from '../data/specialWeapons';
import { WEAPON_LIST, WEAPONS } from '../data/weapons';
import {
  computeWeaponTransform,
  resolveArchetypeForVisual,
  SPECIAL_WEAPON_ATTACH_SPECS,
  WEAPON_ATTACH_SPECS,
} from './WeaponAttachment';
import type { CharacterId } from '../types';

test('Armory contains all 17 weapons and 5 special weapons with matching attachment specs', () => {
  assert.equal(WEAPON_LIST.length, 17);
  for (const w of WEAPON_LIST) {
    assert.ok(WEAPONS[w.id], `Missing weapon definition for ${w.id}`);
    const spec = WEAPON_ATTACH_SPECS[w.id];
    assert.ok(spec, `Missing WEAPON_ATTACH_SPECS entry for ${w.id}`);
    assert.ok(spec.barrelLengthPx > 0, `${w.id} barrelLengthPx must be positive`);
    assert.ok(spec.gripOriginX > 0 && spec.gripOriginX < 1);
    assert.ok(spec.gripOriginY > 0 && spec.gripOriginY < 1);
  }
  for (const sw of SPECIAL_WEAPON_LIST) {
    const sSpec = SPECIAL_WEAPON_ATTACH_SPECS[sw.id];
    assert.ok(sSpec, `Missing SPECIAL_WEAPON_ATTACH_SPECS entry for ${sw.id}`);
    const tf = computeWeaponTransform({
      playerX: 100,
      playerY: 100,
      aimAngle: 0,
      characterId: 'raven',
      weaponId: 'pistol',
      customSpec: sSpec,
      animState: 'idle',
    });
    assert.ok(tf.muzzleX > tf.x);
  }
});

test('computeWeaponTransform anchors, flips, layers, recoils, and projects exact muzzle tip', () => {
  // Aiming right -> unflipped, foreground depth, muzzle extends right
  const right = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'raven',
    weaponId: 'revolver',
    animState: 'idle',
    shootProgress: 0,
  });
  assert.equal(right.flipY, false);
  assert.equal(right.depth, 7);
  assert.ok(right.muzzleX > right.x + 15);
  assert.ok(right.muzzleY < right.y); // barrel sits slightly above grip

  // Aiming left -> flipped vertically so grip stays upright after PI rotation, muzzle extends left
  const left = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: Math.PI,
    characterId: 'raven',
    weaponId: 'revolver',
    animState: 'idle',
    shootProgress: 0,
  });
  assert.equal(left.flipY, true);
  assert.equal(left.depth, 7);
  assert.ok(left.muzzleX < left.x - 15);
  assert.ok(left.muzzleY < left.y);

  // Aiming sharply upward -> layers behind torso (depth = 5)
  const up = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: -Math.PI / 2,
    characterId: 'unit09',
    weaponId: 'railgun',
    animState: 'walk',
    animFrameOffset: 1,
  });
  assert.equal(up.depth, 5);
  assert.ok(up.muzzleY < up.y - 25);

  // Shooting recoil pushes weapon backward relative to aim direction
  const firing = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'raven',
    weaponId: 'shotgun',
    animState: 'shoot',
    shootProgress: 1,
  });
  const resting = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'raven',
    weaponId: 'shotgun',
    animState: 'idle',
    shootProgress: 0,
  });
  assert.ok(firing.x < resting.x, 'Recoil kick should pull weapon backward along X');
  assert.ok(firing.rotation < resting.rotation, 'Muzzle climb tilts upward when aiming right');

  // Reloading tilts weapon and lowers grip slightly
  const reloading = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'morph',
    weaponId: 'cryo_blaster',
    animState: 'reload',
    reloadProgress: 0.5,
  });
  assert.ok(reloading.rotation > 0.4);
  assert.ok(reloading.y > 202);

  // Recoil scale & barrel extension modifiers affect kickback and muzzle projection
  const extendedMuzzle = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'raven',
    weaponId: 'assault_rifle',
    animState: 'shoot',
    shootProgress: 1,
    recoilScale: 0.4,
    barrelExtendPx: 8,
  });
  const standardMuzzle = computeWeaponTransform({
    playerX: 100,
    playerY: 200,
    aimAngle: 0,
    characterId: 'raven',
    weaponId: 'assault_rifle',
    animState: 'shoot',
    shootProgress: 1,
    recoilScale: 1.0,
    barrelExtendPx: 0,
  });
  assert.ok(extendedMuzzle.x > standardMuzzle.x, 'Reduced recoilScale kicks back less');
  assert.ok(extendedMuzzle.muzzleX > standardMuzzle.muzzleX, 'Extended barrel projects muzzle further');
});

test('resolveArchetypeForVisual maps all 10 survivors and special variants', () => {
  const chars: CharacterId[] = [
    'raven',
    'vex',
    'toxin',
    'unit09',
    'nyx',
    'brute',
    'patch',
    'morph',
    'zero',
    'echo',
  ];
  for (const id of chars) {
    assert.ok(resolveArchetypeForVisual(id));
  }
  assert.equal(resolveArchetypeForVisual('raven', 'raven_blood_reaper'), 'reaper');
  assert.equal(resolveArchetypeForVisual('raven', 'raven_nuclear_ghost'), 'ghost');
});

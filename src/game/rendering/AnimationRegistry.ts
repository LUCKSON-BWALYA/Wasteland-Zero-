import Phaser from 'phaser';
import { CHARACTER_LIST } from '../data/characters';
import { BOSSES, ENEMIES } from '../data/enemies';
import { REGION_ORDER } from '../data/regions';
import type { BossId, EnemyId } from '../types';

function defineAnim(
  scene: Phaser.Scene,
  key: string,
  sheetKey: string,
  start: number,
  end: number,
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key) || !scene.textures.exists(sheetKey)) return;
  scene.anims.create({
    key,
    frames: scene.anims.generateFrameNumbers(sheetKey, { start, end }),
    frameRate,
    repeat,
  });
}

export function registerAllAnimations(scene: Phaser.Scene): void {
  // Character state animations
  for (const ch of CHARACTER_LIST) {
    const sheet = `sheet_char_${ch.id}`;
    defineAnim(scene, `anim_${ch.id}_idle`, sheet, 0, 1, 3, -1);
    defineAnim(scene, `anim_${ch.id}_walk`, sheet, 2, 5, 9, -1);
    defineAnim(scene, `anim_${ch.id}_run`, sheet, 6, 9, 13, -1);
    defineAnim(scene, `anim_${ch.id}_shoot`, sheet, 10, 10, 16, 0);
    defineAnim(scene, `anim_${ch.id}_reload`, sheet, 11, 12, 6, -1);
    defineAnim(scene, `anim_${ch.id}_hurt`, sheet, 13, 13, 12, 0);
    defineAnim(scene, `anim_${ch.id}_dash`, sheet, 14, 14, 14, 0);
    defineAnim(scene, `anim_${ch.id}_special`, sheet, 15, 16, 12, 0);
    defineAnim(scene, `anim_${ch.id}_death`, sheet, 17, 19, 8, 0);
  }

  // Enemy animations
  for (const id of Object.keys(ENEMIES) as EnemyId[]) {
    const sheet = `sheet_enemy_${id}`;
    defineAnim(scene, `anim_enemy_${id}_move`, sheet, 0, 2, 7, -1);
    defineAnim(scene, `anim_enemy_${id}_windup`, sheet, 3, 4, 9, -1);
    defineAnim(scene, `anim_enemy_${id}_death`, sheet, 5, 7, 12, 0);
  }

  // Boss animations
  for (const id of Object.keys(BOSSES) as BossId[]) {
    const sheet = `sheet_boss_${id}`;
    defineAnim(scene, `anim_boss_${id}_move`, sheet, 0, 2, 6, -1);
    defineAnim(scene, `anim_boss_${id}_windup`, sheet, 3, 4, 8, -1);
    defineAnim(scene, `anim_boss_${id}_death`, sheet, 5, 7, 9, 0);
  }

  // Environment hazards & portal
  for (const regId of REGION_ORDER) {
    defineAnim(scene, `anim_hazard_${regId}`, `sheet_hazard_${regId}`, 0, 3, 5, -1);
  }
  defineAnim(scene, 'anim_portal_exit', 'sheet_portal_exit', 0, 3, 8, -1);

  // Pickups & VFX
  defineAnim(scene, 'anim_pickup_xp', 'sheet_pickup_xp', 0, 3, 7, -1);
  defineAnim(scene, 'anim_pickup_scrap', 'sheet_pickup_scrap', 0, 3, 7, -1);
  defineAnim(scene, 'anim_pickup_medkit', 'sheet_pickup_medkit', 0, 3, 6, -1);
  defineAnim(scene, 'anim_pickup_ammo', 'sheet_pickup_ammo', 0, 3, 6, -1);
  defineAnim(scene, 'anim_muzzle_flash', 'sheet_muzzle_flash', 0, 2, 28, 0);
  defineAnim(scene, 'anim_explosion', 'sheet_explosion', 0, 4, 16, 0);
}

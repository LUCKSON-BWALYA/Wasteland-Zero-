import Phaser from 'phaser';
import { CHARACTER_LIST, CHARACTER_VARIANTS } from '../data/characters';
import { BOSSES, ENEMIES } from '../data/enemies';
import { ALL_ARENA_THEME_ORDER } from '../data/regions';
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

function registerCharSheetAnims(scene: Phaser.Scene, prefix: string, sheet: string): void {
  defineAnim(scene, `anim_${prefix}_idle`, sheet, 0, 1, 3, -1);
  defineAnim(scene, `anim_${prefix}_walk`, sheet, 2, 5, 9, -1);
  defineAnim(scene, `anim_${prefix}_run`, sheet, 6, 9, 13, -1);
  defineAnim(scene, `anim_${prefix}_shoot`, sheet, 10, 10, 16, 0);
  defineAnim(scene, `anim_${prefix}_reload`, sheet, 11, 12, 6, -1);
  defineAnim(scene, `anim_${prefix}_hurt`, sheet, 13, 13, 12, 0);
  defineAnim(scene, `anim_${prefix}_dash`, sheet, 14, 14, 14, 0);
  defineAnim(scene, `anim_${prefix}_special`, sheet, 15, 16, 12, 0);
  defineAnim(scene, `anim_${prefix}_death`, sheet, 17, 19, 8, 0);
}

export function registerAllAnimations(scene: Phaser.Scene): void {
  // Base character state animations
  for (const ch of CHARACTER_LIST) {
    registerCharSheetAnims(scene, ch.id, `sheet_char_${ch.id}`);
  }
  // Variant skin state animations
  for (const v of CHARACTER_VARIANTS) {
    registerCharSheetAnims(scene, v.id, `sheet_variant_${v.id}`);
  }

  // Enemy animations (12-frame layout)
  for (const id of Object.keys(ENEMIES) as EnemyId[]) {
    const sheet = `sheet_enemy_${id}`;
    defineAnim(scene, `anim_enemy_${id}_idle`, sheet, 11, 11, 4, -1);
    defineAnim(scene, `anim_enemy_${id}_move`, sheet, 0, 2, 8, -1);
    defineAnim(scene, `anim_enemy_${id}_windup`, sheet, 3, 4, 10, -1);
    defineAnim(scene, `anim_enemy_${id}_attack`, sheet, 5, 6, 14, 0);
    defineAnim(scene, `anim_enemy_${id}_hurt`, sheet, 7, 7, 12, 0);
    defineAnim(scene, `anim_enemy_${id}_death`, sheet, 8, 10, 12, 0);
  }

  // Boss animations
  for (const id of Object.keys(BOSSES) as BossId[]) {
    const sheet = `sheet_boss_${id}`;
    defineAnim(scene, `anim_boss_${id}_move`, sheet, 0, 2, 6, -1);
    defineAnim(scene, `anim_boss_${id}_windup`, sheet, 3, 4, 8, -1);
    defineAnim(scene, `anim_boss_${id}_death`, sheet, 5, 7, 9, 0);
  }

  // Environment hazards & portals
  for (const regId of ALL_ARENA_THEME_ORDER) {
    defineAnim(scene, `anim_hazard_${regId}`, `sheet_hazard_${regId}`, 0, 3, 5, -1);
  }
  defineAnim(scene, 'anim_portal_exit', 'sheet_portal_exit', 0, 3, 8, -1);
  defineAnim(scene, 'anim_secret_teleporter', 'sheet_secret_teleporter', 0, 3, 7, -1);

  // Pickups & VFX
  defineAnim(scene, 'anim_pickup_xp', 'sheet_pickup_xp', 0, 3, 7, -1);
  defineAnim(scene, 'anim_pickup_scrap', 'sheet_pickup_scrap', 0, 3, 7, -1);
  defineAnim(scene, 'anim_pickup_medkit', 'sheet_pickup_medkit', 0, 3, 6, -1);
  defineAnim(scene, 'anim_pickup_ammo', 'sheet_pickup_ammo', 0, 3, 6, -1);
  defineAnim(scene, 'anim_muzzle_flash', 'sheet_muzzle_flash', 0, 2, 28, 0);
  defineAnim(scene, 'anim_explosion', 'sheet_explosion', 0, 4, 16, 0);
}

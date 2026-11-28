import Phaser from 'phaser';
import { generateCharacterTextures } from './CharacterSprites';
import { generateBossTextures, generateEnemyTextures } from './EnemySprites';
import { generateEnvironmentTextures } from './EnvironmentTextures';
import { generateWeaponAndFxTextures } from './FxAndItemTextures';

export function generateAllTextures(scene: Phaser.Scene): void {
  generateCharacterTextures(scene);
  generateEnemyTextures(scene);
  generateBossTextures(scene);
  generateEnvironmentTextures(scene);
  generateWeaponAndFxTextures(scene);
}

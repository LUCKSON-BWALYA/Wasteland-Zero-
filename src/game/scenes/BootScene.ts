import Phaser from 'phaser';
import { registerAllAnimations } from '../rendering/AnimationRegistry';
import { generateAllTextures } from '../rendering/TextureGenerator';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    generateAllTextures(this);
    registerAllAnimations(this);
    this.scene.start('MenuBackgroundScene');
  }
}

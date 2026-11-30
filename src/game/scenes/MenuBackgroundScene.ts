import Phaser from 'phaser';
import { ARENA_THEMES } from '../data/regions';
import { computeWeaponTransform } from '../rendering/WeaponAttachment';
import { generateArenaLayout } from '../systems/rules';

export class MenuBackgroundScene extends Phaser.Scene {
  private camAngle = 0;
  private centerX = 720;
  private centerY = 520;
  private ashParticles: Array<{ sprite: Phaser.GameObjects.Image; vx: number; vy: number }> = [];
  private hazardLights: Phaser.GameObjects.Image[] = [];
  private pulseTime = 0;

  constructor() {
    super({ key: 'MenuBackgroundScene' });
  }

  create(): void {
    this.ashParticles = [];
    this.hazardLights = [];
    const layout = generateArenaLayout('dustlands', 9021);
    const region = ARENA_THEMES[layout.regionId];
    const ts = layout.tileSize;

    this.cameras.main.setBackgroundColor(region.ambientTint);

    for (let y = 0; y < layout.rows; y++) {
      for (let x = 0; x < layout.cols; x++) {
        const kind = layout.tiles[y][x];
        const px = x * ts + ts / 2;
        const py = y * ts + ts / 2;
        const fVar = layout.floorVariants[y]?.[x] ?? (x + y) % 2;
        this.add.image(px, py, `tile_floor_${layout.regionId}_${fVar}`).setDepth(0);

        if (kind === 'wall') {
          const wVar = layout.wallVariants[y]?.[x] ?? 0;
          this.add.image(px, py, `tile_wall_${layout.regionId}_${wVar}`).setDepth(2);
          if (y + 1 < layout.rows && layout.tiles[y + 1][x] !== 'wall') {
            this.add.rectangle(px, py + ts * 0.5 + 4, ts, 8, 0x000000, 0.28).setDepth(1);
          }
        } else if (kind === 'hazard') {
          const haz = this.add.sprite(px, py, `sheet_hazard_${layout.regionId}`).setDepth(1);
          haz.play(`anim_hazard_${layout.regionId}`);
          const light = this.add
            .image(px, py, 'fx_light_amber')
            .setDepth(7)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.5)
            .setScale(1.1);
          this.hazardLights.push(light);
        } else if (kind === 'crate') {
          this.add.image(px, py + 12, 'fx_shadow').setDepth(1).setAlpha(0.65);
          this.add.image(px, py, (x + y) % 2 === 0 ? 'prop_crate' : 'prop_crate_1').setDepth(2);
        } else if (kind === 'barrel') {
          this.add.image(px, py + 12, 'fx_shadow').setDepth(1).setAlpha(0.65);
          this.add.image(px, py, 'prop_barrel').setDepth(2);
        }
      }
    }

    for (const dp of layout.decorProps) {
      this.add.image(dp.x, dp.y, `decor_${layout.regionId}_${dp.kind}`).setDepth(1).setAlpha(0.9);
    }

    // Swirling exit portal with cyan lighting pool
    this.add
      .image(layout.portalPoint.x, layout.portalPoint.y, 'fx_light_cyan')
      .setDepth(7)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.6)
      .setScale(1.5);
    const portal = this.add.sprite(layout.portalPoint.x, layout.portalPoint.y, 'sheet_portal_exit').setDepth(3);
    portal.play('anim_portal_exit');

    // Idle survivor silhouette with shadow & warm campfire-like radial glow
    this.add
      .image(layout.playerSpawn.x, layout.playerSpawn.y, 'fx_light_amber')
      .setDepth(7)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.42)
      .setScale(1.3);
    this.add.image(layout.playerSpawn.x, layout.playerSpawn.y + 13, 'fx_shadow').setDepth(3);
    const hero = this.add.sprite(layout.playerSpawn.x, layout.playerSpawn.y, 'sheet_char_raven').setDepth(4);
    hero.play('anim_raven_idle');
    const wx = computeWeaponTransform({
      playerX: layout.playerSpawn.x,
      playerY: layout.playerSpawn.y,
      aimAngle: -0.15,
      characterId: 'raven',
      weaponId: 'revolver',
      animState: 'idle',
    });
    this.add
      .image(wx.x, wx.y, 'weapon_revolver')
      .setOrigin(wx.originX, wx.originY)
      .setRotation(wx.rotation)
      .setDepth(5);

    // Ambient wasteland dust & embers
    for (let i = 0; i < 44; i++) {
      const sp = this.add
        .image(
          Phaser.Math.Between(100, layout.cols * ts - 100),
          Phaser.Math.Between(100, layout.rows * ts - 100),
          'particle_pixel',
        )
        .setDepth(8)
        .setTint(i % 4 === 0 ? 0x76ff3a : i % 2 === 0 ? 0xf59e0b : 0xd6d3d1)
        .setAlpha(0.45)
        .setScale(i % 3 === 0 ? 0.85 : 0.6);
      this.ashParticles.push({
        sprite: sp,
        vx: Phaser.Math.FloatBetween(-22, 26),
        vy: Phaser.Math.FloatBetween(-16, -4),
      });
    }

    this.centerX = layout.playerSpawn.x;
    this.centerY = layout.playerSpawn.y;
    this.cameras.main.setZoom(1.18);
    this.cameras.main.centerOn(this.centerX, this.centerY);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.pulseTime += dt;
    this.camAngle += dt * 0.22;
    const ox = Math.cos(this.camAngle) * 110;
    const oy = Math.sin(this.camAngle * 0.8) * 70;
    this.cameras.main.centerOn(this.centerX + ox, this.centerY + oy);

    for (let i = 0; i < this.hazardLights.length; i++) {
      this.hazardLights[i].setAlpha(0.42 + Math.sin(this.pulseTime * 3.5 + i) * 0.14);
    }

    for (const p of this.ashParticles) {
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.sprite.y < 60) p.sprite.y = 980;
      if (p.sprite.x < 60) p.sprite.x = 1380;
      if (p.sprite.x > 1380) p.sprite.x = 60;
    }
  }
}

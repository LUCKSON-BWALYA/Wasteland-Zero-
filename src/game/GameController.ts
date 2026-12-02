import Phaser from 'phaser';
import { InputManager } from './controls/InputManager';
import { MultiplayerClient } from './net/MultiplayerClient';
import { BootScene } from './scenes/BootScene';
import { GameScene, type GameSceneCallbacks } from './scenes/GameScene';
import { MenuBackgroundScene } from './scenes/MenuBackgroundScene';
import { AudioManager } from './systems/AudioManager';
import { SaveSystem } from './systems/SaveSystem';
import type { CharacterId, GameMode, MutationId, SecretArenaId } from './types';

export class GameController {
  public readonly inputMgr: InputManager;
  public readonly saveSys: SaveSystem;
  public readonly audio: AudioManager;
  public readonly mpClient: MultiplayerClient;
  private game: Phaser.Game | null = null;
  private callbacks: GameSceneCallbacks;

  constructor(callbacks: GameSceneCallbacks) {
    this.callbacks = callbacks;
    this.inputMgr = new InputManager();
    this.saveSys = new SaveSystem();
    this.audio = new AudioManager();
    this.mpClient = new MultiplayerClient();

    const settings = this.saveSys.getData().settings;
    this.applySettingsToRuntime(settings);
  }

  mount(parent: HTMLElement): void {
    if (this.game) return;
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || 1280,
      height: parent.clientHeight || 720,
      backgroundColor: '#0b0d0e',
      pixelArt: true,
      roundPixels: true,
      antialias: false,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [BootScene, MenuBackgroundScene, GameScene],
    });
  }

  destroy(): void {
    this.audio.stopMusic();
    this.mpClient.disconnect();
    this.inputMgr.destroy();
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
  }

  applySettingsToRuntime(settings = this.saveSys.getData().settings): void {
    this.inputMgr.autoFire = settings.autoFire;
    this.inputMgr.sensitivity = settings.joystickSensitivity;
    this.inputMgr.hapticsEnabled = settings.hapticsEnabled;
    this.inputMgr.setKeyBindings(settings.keyBindings);
    this.audio.applySettings(settings);
  }

  startMenuAmbience(): void {
    if (!this.game) return;
    this.audio.stopMusic();
    if (this.game.scene.isActive('GameScene')) {
      this.game.scene.stop('GameScene');
    }
    if (!this.game.scene.isActive('MenuBackgroundScene')) {
      this.game.scene.start('MenuBackgroundScene');
    }
  }

  startNewRun(
    mode: GameMode,
    characterId: CharacterId,
    variantId?: string,
    useCoop = false,
  ): void {
    if (!this.game) return;
    this.audio.unlock();
    this.inputMgr.clearAll();
    const resolvedVariantId = variantId ?? this.saveSys.getSelectedVariantId(characterId);
    const activeMpClient = useCoop && this.mpClient.isInActiveRoom() ? this.mpClient : null;

    if (this.game.scene.isActive('MenuBackgroundScene')) {
      this.game.scene.stop('MenuBackgroundScene');
    }

    if (this.game.scene.isActive('GameScene')) {
      const gs = this.game.scene.getScene('GameScene') as GameScene;
      gs.restartRun(mode, characterId, resolvedVariantId, activeMpClient);
      gs.setPaused(false);
    } else {
      this.game.scene.start('GameScene', {
        inputMgr: this.inputMgr,
        saveSys: this.saveSys,
        audio: this.audio,
        callbacks: this.callbacks,
        mode,
        characterId,
        variantId: resolvedVariantId,
        mpClient: activeMpClient,
      });
    }
  }

  pauseGame(): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.setPaused(true);
    }
  }

  resumeGame(): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.setPaused(false);
    }
  }

  applyMutation(id: MutationId): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.applyMutation(id);
    }
  }

  grantXp(amount: number): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.grantXp(amount);
    }
  }

  clearWaveForTest(): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.clearWaveForTest();
    }
  }

  enterSecretArenaForTest(arenaId: SecretArenaId): void {
    if (!this.game) return;
    const gs = this.game.scene.getScene('GameScene') as GameScene | undefined;
    if (gs && this.game.scene.isActive('GameScene')) {
      gs.enterSecretArenaForTest(arenaId);
    }
  }
}

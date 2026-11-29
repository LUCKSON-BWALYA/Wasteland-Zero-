import Phaser from 'phaser';
import { CHARACTERS, getDefaultVariantId } from '../data/characters';
import { BOSSES, ENEMIES } from '../data/enemies';
import { REGIONS } from '../data/regions';
import { RARITY_MULTIPLIERS, WEAPONS, WEAPON_LIST } from '../data/weapons';
import { InputManager } from '../controls/InputManager';
import { getVariantSheetKey } from '../rendering/CharacterSprites';
import {
  computeWeaponTransform,
  WEAPON_ATTACH_SPECS,
  type WeaponAnimState,
} from '../rendering/WeaponAttachment';
import { AudioManager } from '../systems/AudioManager';
import {
  applyWallSlideAndSeparation,
  computeEnemyAiStep,
  selectBestTarget,
  type AiTargetPoint,
  type SeparationNeighbor,
} from '../systems/enemyAi';
import {
  advanceMutationCharge,
  ArenaLayout,
  calculateProjectileDamage,
  calculateWaveScrapBreakdown,
  computePlayerStats,
  generateArenaLayout,
  getWaveConfig,
  getXpThreshold,
  rollBossScrapReward,
  rollEnemyScrapDrop,
  rollMutationChoices,
  rollWeaponRarity,
} from '../systems/rules';
import { SaveSystem } from '../systems/SaveSystem';
import type { MultiplayerClient } from '../net/MultiplayerClient';
import type {
  NetPickupState,
  PlayerAnimState,
  RoomState,
  ServerMessage,
  WorldSnapshotPayload,
} from '../../shared/multiplayerProtocol';
import type {
  BossId,
  CharacterId,
  EnemyId,
  GameMode,
  HUDStateSnapshot,
  MutationDef,
  MutationId,
  RegionId,
  RunSummary,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from '../types';

export interface GameSceneCallbacks {
  onHudUpdate: (snapshot: HUDStateSnapshot) => void;
  onMutationChoice: (choices: MutationDef[]) => void;
  onPauseRequested: () => void;
  onRunEnded: (summary: RunSummary) => void;
}

interface WallBox {
  x: number;
  y: number;
  w: number;
  h: number;
  sprite: Phaser.GameObjects.Image;
}

interface DestructibleProp {
  kind: 'crate' | 'barrel' | 'stash' | 'secret_wall' | 'vault_chest';
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  alive: boolean;
}

interface HazardZone {
  x: number;
  y: number;
  radius: number;
  sprite: Phaser.GameObjects.Sprite;
  light: Phaser.GameObjects.Image;
  damage: number;
}

interface ProjectileObj {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  isCrit: boolean;
  knockback: number;
  rangeLeft: number;
  piercingLeft: number;
  explosiveRadius: number;
  blastRatio: number;
  isToxic: boolean;
  isFlame: boolean;
  isCryo: boolean;
  chainCount: number;
  trailAccum: number;
  textureKey: string;
  hitIds: Set<number>;
  sprite: Phaser.GameObjects.Image;
}

interface EnemyObj {
  uid: number;
  active: boolean;
  defId: EnemyId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  shieldCooldown: number;
  speed: number;
  damage: number;
  radius: number;
  attackCooldown: number;
  windupTimer: number;
  windupDuration: number;
  isWindingUp: boolean;
  hasAttackToken: boolean;
  flashTimer: number;
  attackAnimTimer: number;
  hurtAnimTimer: number;
  chargeBurstTimer: number;
  chargeDirX: number;
  chargeDirY: number;
  chargeHitDone: boolean;
  evadeCooldown: number;
  evadeTimer: number;
  evadeDirX: number;
  evadeDirY: number;
  rallyTimer: number;
  rallyPulseCooldown: number;
  slowTimer: number;
  slowKind: 'toxic' | 'cryo';
  koTimer: number;
  strafeDir: number;
  chargeTargetX: number;
  chargeTargetY: number;
  facingLeft: boolean;
  lastAnimKey: string;
  isMiniBoss: boolean;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  telegraphGfx: Phaser.GameObjects.Graphics;
  hpBarGfx: Phaser.GameObjects.Graphics;
}

interface BossObj {
  active: boolean;
  defId: BossId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  phase: number;
  actionTimer: number;
  telegraphTimer: number;
  pendingPattern: 'shockwave' | 'charge' | 'radial' | 'summon' | 'laser' | null;
  targetX: number;
  targetY: number;
  flashTimer: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  telegraphGfx: Phaser.GameObjects.Graphics;
}

interface PickupObj {
  uid: number;
  active: boolean;
  kind: 'xp' | 'scrap' | 'medkit' | 'ammo' | 'weapon';
  x: number;
  y: number;
  value: number;
  weaponId?: WeaponId;
  rarity?: WeaponRarity;
  ttl: number;
  bobPhase: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  label?: Phaser.GameObjects.Text;
}

interface RemotePlayerObj {
  id: string;
  name: string;
  characterId: CharacterId;
  variantId: string;
  isHost: boolean;
  connected: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  aimAngle: number;
  animState: PlayerAnimState;
  weaponId: WeaponId;
  hp: number;
  maxHp: number;
  shield: number;
  down: boolean;
  kills: number;
  lastAnim: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  weaponSprite: Phaser.GameObjects.Image;
  shieldRing: Phaser.GameObjects.Arc;
  reviveRing: Phaser.GameObjects.Arc;
  nameText: Phaser.GameObjects.Text;
  hpGfx: Phaser.GameObjects.Graphics;
}

interface ParticleObj {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  sprite: Phaser.GameObjects.Image;
}

interface CasingObj {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotVel: number;
  life: number;
  maxLife: number;
  sprite: Phaser.GameObjects.Image;
}

interface ExplosionObj {
  active: boolean;
  life: number;
  sprite: Phaser.GameObjects.Sprite;
  light: Phaser.GameObjects.Image;
}

interface DecalObj {
  sprite: Phaser.GameObjects.Image;
}

interface AmbientMote {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  phase: number;
}

interface FloatingTextObj {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: Phaser.GameObjects.Text;
}

interface TurretObj {
  active: boolean;
  x: number;
  y: number;
  life: number;
  fireCooldown: number;
  angle: number;
  baseSprite: Phaser.GameObjects.Image;
  headSprite: Phaser.GameObjects.Image;
}

export class GameScene extends Phaser.Scene {
  private inputMgr!: InputManager;
  private saveSys!: SaveSystem;
  private audio!: AudioManager;
  private callbacks!: GameSceneCallbacks;

  private mode: GameMode = 'survival';
  private characterId: CharacterId = 'raven';
  private variantId = 'raven_standard';

  // Co-op multiplayer state
  private mpClient: MultiplayerClient | null = null;
  private mpRoom: RoomState | null = null;
  private mpLocalId: string | null = null;
  private mpUnsubMsg: (() => void) | null = null;
  private mpUnsubState: (() => void) | null = null;
  private remotePlayers = new Map<string, RemotePlayerObj>();
  private netInputTimer = 0;
  private netSnapshotTimer = 0;
  private playerDowned = false;
  private localReviveProgress = 0;
  private revivingTargetId: string | null = null;
  private revivingTimer = 0;
  private coopWaitingMutation = false;
  private guestEnemiesRemaining = 0;
  private nextPickupUid = 1;

  // Run state
  private isPaused = false;
  private isEnding = false;
  private hasFinishedRun = false;
  private endBeatTimer = 0;
  private pendingEndVictory = false;
  private hitstopTimer = 0;
  private trauma = 0;

  private wave = 1;
  private regionId: RegionId = 'dustlands';
  private score = 0;
  private kills = 0;
  private bossesDefeated = 0;
  private scrapEarned = 0;
  private elapsedSeconds = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Player state
  private playerX = 720;
  private playerY = 520;
  private playerVx = 0;
  private playerVy = 0;
  private playerAimAngle = 0;
  private playerHp = 100;
  private playerShield = 0;
  private shieldRegenDelay = 0;
  private unit09ShieldTimer = 0;
  private stealthTimer = 0;
  private mutantFormTimer = 0;
  private echoSpeedTimer = 0;
  private invulnTimer = 0;
  private flashTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private specialCooldown = 0;
  private shootAnimTimer = 0;
  private hurtAnimTimer = 0;
  private specialAnimTimer = 0;
  private lastPlayerAnim = '';
  private xp = 0;
  private level = 1;
  private xpToNext = 55;
  private pendingMutations = 0;
  private regenAccum = 0;
  private hazardTickTimer = 0;

  private mutations: Partial<Record<MutationId, number>> = {};
  private weaponSlots: [WeaponInstance, WeaponInstance | null] = [
    {
      defId: 'revolver',
      rarity: 'common',
      magAmmo: 6,
      reserveAmmo: 60,
      reloading: false,
      reloadProgress: 0,
    },
    null,
  ];
  private activeSlot: 0 | 1 = 0;
  private fireCooldown = 0;

  // Arena & Wave state
  private layout!: ArenaLayout;
  private arenaGroup!: Phaser.GameObjects.Group;
  private wallBoxes: WallBox[] = [];
  private props: DestructibleProp[] = [];
  private hazards: HazardZone[] = [];
  private portalSprite!: Phaser.GameObjects.Sprite;
  private portalLight!: Phaser.GameObjects.Image;
  private portalActive = false;

  private waveEnemiesToSpawn = 0;
  private waveSpawnTimer = 0;
  private waveClearDelay = 0;
  private waveRewardGranted = false;
  private endOfWaveMutationResolved = false;
  private nextEnemyUid = 1;
  private waveTookDamage = false;
  private waveElapsedSeconds = 0;
  private waveChallengeType: 'no_damage' | 'speed_clear' | 'stash_hunter' | 'precision' = 'no_damage';
  private waveCritKills = 0;
  private waveStashesOpened = 0;
  private secretRoomDiscovered = false;
  private secretChestPoint: { x: number; y: number } | null = null;
  private miniBossSpawnedInWave = false;

  // Visuals & Pools
  private playerSprite!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerLight!: Phaser.GameObjects.Image;
  private playerWeaponSprite!: Phaser.GameObjects.Image;
  private playerShieldRing!: Phaser.GameObjects.Arc;
  private muzzleFlashSprite!: Phaser.GameObjects.Sprite;
  private muzzleLight!: Phaser.GameObjects.Image;
  private muzzleFlashTimer = 0;
  private aimReticle!: Phaser.GameObjects.Graphics;

  private projectiles: ProjectileObj[] = [];
  private enemies: EnemyObj[] = [];
  private boss!: BossObj;
  private pickups: PickupObj[] = [];
  private particles: ParticleObj[] = [];
  private casings: CasingObj[] = [];
  private explosions: ExplosionObj[] = [];
  private decals: DecalObj[] = [];
  private decalCursor = 0;
  private ambientMotes: AmbientMote[] = [];
  private floatingTexts: FloatingTextObj[] = [];
  private turrets: TurretObj[] = [];

  private hudSyncTimer = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data: {
    inputMgr: InputManager;
    saveSys: SaveSystem;
    audio: AudioManager;
    callbacks: GameSceneCallbacks;
    mode: GameMode;
    characterId: CharacterId;
    variantId?: string;
    mpClient?: MultiplayerClient | null;
  }): void {
    this.inputMgr = data.inputMgr;
    this.saveSys = data.saveSys;
    this.audio = data.audio;
    this.callbacks = data.callbacks;
    this.mode = data.mode;
    this.characterId = data.characterId;
    this.variantId = data.variantId ?? getDefaultVariantId(data.characterId);
    this.bindMultiplayerClient(data.mpClient ?? null);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.onScaleResize);
      this.unbindMultiplayerClient();
      this.clearRemotePlayers();
    });
    this.resetRunState();
    this.initPools();
    const initialSeed = this.isCoop() && this.mpRoom ? this.mpRoom.seed : Math.floor(Math.random() * 1_000_000);
    this.buildArena(this.regionId, initialSeed);
    this.createPlayerVisuals();
    this.syncRemotePlayersFromRoom();
    this.setupPointerListeners();
    this.startWave(1);
    this.audio.startMusic('combat');
    this.pushHudSnapshot();
  }

  private resetRunState(): void {
    const save = this.saveSys.getData();
    const char = CHARACTERS[this.characterId];
    this.isPaused = false;
    this.isEnding = false;
    this.hasFinishedRun = false;
    this.endBeatTimer = 0;
    this.pendingEndVictory = false;
    this.hitstopTimer = 0;
    this.trauma = 0;

    this.wave = 1;
    this.regionId = 'dustlands';
    this.score = 0;
    this.kills = 0;
    this.bossesDefeated = 0;
    this.scrapEarned = 0;
    this.elapsedSeconds = 0;
    this.waveTookDamage = false;
    this.waveElapsedSeconds = 0;
    this.waveChallengeType = 'no_damage';
    this.waveCritKills = 0;
    this.waveStashesOpened = 0;
    this.secretRoomDiscovered = false;
    this.secretChestPoint = null;
    this.miniBossSpawnedInWave = false;

    this.mutations = {};
    const stats = computePlayerStats(
      this.characterId,
      this.mutations,
      save.permanentUpgrades,
      1,
      this.variantId,
      this.saveSys.getSurvivorRank(this.characterId),
    );
    this.playerHp = stats.maxHp;
    this.playerShield = stats.maxShield;
    this.playerDowned = false;
    this.localReviveProgress = 0;
    this.revivingTargetId = null;
    this.revivingTimer = 0;
    this.coopWaitingMutation = false;
    this.guestEnemiesRemaining = 0;
    this.shieldRegenDelay = 0;
    this.unit09ShieldTimer = 0;
    this.stealthTimer = 0;
    this.mutantFormTimer = 0;
    this.echoSpeedTimer = 0;
    this.invulnTimer = 1.0; // Safe opening spawn grace
    this.flashTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.specialCooldown = 0;
    this.shootAnimTimer = 0;
    this.hurtAnimTimer = 0;
    this.specialAnimTimer = 0;
    this.lastPlayerAnim = '';
    this.xp = 0;
    this.level = 1;
    this.xpToNext = getXpThreshold(1);
    this.pendingMutations = 0;
    this.regenAccum = 0;

    const primaryDef = WEAPONS[char.startingWeapon];
    const sidearmId: WeaponId = char.startingWeapon === 'revolver' ? 'shotgun' : 'revolver';
    const sidearmDef = WEAPONS[sidearmId];

    this.weaponSlots = [
      {
        defId: primaryDef.id,
        rarity: 'common',
        magAmmo: primaryDef.magSize,
        reserveAmmo: Math.round(primaryDef.reserveMax * 0.65 * stats.reserveBonusRatio),
        reloading: false,
        reloadProgress: 0,
      },
      {
        defId: sidearmDef.id,
        rarity: 'common',
        magAmmo: sidearmDef.magSize,
        reserveAmmo: Math.round(sidearmDef.reserveMax * 0.55 * stats.reserveBonusRatio),
        reloading: false,
        reloadProgress: 0,
      },
    ];
    this.activeSlot = 0;
    this.fireCooldown = 0;
    this.portalActive = false;
  }

  private initPools(): void {
    this.projectiles = [];
    for (let i = 0; i < 96; i++) {
      const sprite = this.add.image(-9999, -9999, 'proj_bullet').setDepth(6).setVisible(false);
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        damage: 0,
        isCrit: false,
        knockback: 0,
        rangeLeft: 0,
        piercingLeft: 0,
        explosiveRadius: 0,
        blastRatio: 0,
        isToxic: false,
        isFlame: false,
        isCryo: false,
        chainCount: 0,
        trailAccum: 0,
        textureKey: 'proj_bullet',
        hitIds: new Set<number>(),
        sprite,
      });
    }

    this.enemies = [];
    for (let i = 0; i < 34; i++) {
      const shadow = this.add.image(-9999, -9999, 'fx_shadow').setDepth(4).setVisible(false);
      const sprite = this.add.sprite(-9999, -9999, 'sheet_enemy_crawler').setDepth(5).setVisible(false);
      const telegraphGfx = this.add.graphics().setDepth(4).setVisible(false);
      const hpBarGfx = this.add.graphics().setDepth(8).setVisible(false);
      this.enemies.push({
        uid: this.nextEnemyUid++,
        active: false,
        defId: 'crawler',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        hp: 0,
        maxHp: 1,
        shieldHp: 0,
        maxShieldHp: 0,
        shieldCooldown: 0,
        speed: 100,
        damage: 10,
        radius: 14,
        attackCooldown: 0,
        windupTimer: 0,
        windupDuration: 0.4,
        isWindingUp: false,
        hasAttackToken: false,
        flashTimer: 0,
        attackAnimTimer: 0,
        hurtAnimTimer: 0,
        chargeBurstTimer: 0,
        chargeDirX: 1,
        chargeDirY: 0,
        chargeHitDone: false,
        evadeCooldown: 0,
        evadeTimer: 0,
        evadeDirX: 0,
        evadeDirY: 0,
        rallyTimer: 0,
        rallyPulseCooldown: 0,
        slowTimer: 0,
        slowKind: 'toxic',
        koTimer: 0,
        strafeDir: 1,
        chargeTargetX: 0,
        chargeTargetY: 0,
        facingLeft: false,
        lastAnimKey: '',
        isMiniBoss: false,
        sprite,
        shadow,
        telegraphGfx,
        hpBarGfx,
      });
    }

    this.boss = {
      active: false,
      defId: 'the_warden',
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      hp: 0,
      maxHp: 1,
      radius: 36,
      phase: 1,
      actionTimer: 1.5,
      telegraphTimer: 0,
      pendingPattern: null,
      targetX: 0,
      targetY: 0,
      flashTimer: 0,
      shadow: this.add.image(-9999, -9999, 'fx_shadow').setDepth(4).setScale(2.1).setVisible(false),
      sprite: this.add.sprite(-9999, -9999, 'sheet_boss_the_warden').setDepth(6).setVisible(false),
      telegraphGfx: this.add.graphics().setDepth(4).setVisible(false),
    };

    this.pickups = [];
    for (let i = 0; i < 64; i++) {
      const shadow = this.add.image(-9999, -9999, 'fx_shadow').setDepth(2).setScale(0.65).setVisible(false);
      const glow = this.add
        .image(-9999, -9999, 'fx_light_green')
        .setDepth(2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.45)
        .setAlpha(0.5)
        .setVisible(false);
      const sprite = this.add.sprite(-9999, -9999, 'sheet_pickup_xp').setDepth(3).setVisible(false);
      this.pickups.push({
        uid: this.nextPickupUid++,
        active: false,
        kind: 'xp',
        x: 0,
        y: 0,
        value: 0,
        ttl: 0,
        bobPhase: i * 0.7,
        sprite,
        shadow,
        glow,
      });
    }

    this.particles = [];
    for (let i = 0; i < 180; i++) {
      const sprite = this.add.image(-9999, -9999, 'particle_pixel').setDepth(9).setVisible(false);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.3,
        size: 1,
        drag: 0.92,
        sprite,
      });
    }

    this.casings = [];
    for (let i = 0; i < 36; i++) {
      const sprite = this.add.image(-9999, -9999, 'fx_casing').setDepth(1).setVisible(false);
      this.casings.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rotVel: 0,
        life: 0,
        maxLife: 1.4,
        sprite,
      });
    }

    this.explosions = [];
    for (let i = 0; i < 12; i++) {
      const light = this.add
        .image(-9999, -9999, 'fx_light_amber')
        .setDepth(10)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
      const sprite = this.add.sprite(-9999, -9999, 'sheet_explosion').setDepth(10).setVisible(false);
      this.explosions.push({
        active: false,
        life: 0,
        sprite,
        light,
      });
    }

    this.decals = [];
    this.decalCursor = 0;
    for (let i = 0; i < 40; i++) {
      const sprite = this.add.image(-9999, -9999, 'decal_scorch').setDepth(1).setVisible(false);
      this.decals.push({ sprite });
    }

    this.ambientMotes = [];
    for (let i = 0; i < 34; i++) {
      const sprite = this.add
        .image(
          Phaser.Math.Between(60, 1440),
          Phaser.Math.Between(60, 1000),
          'particle_pixel',
        )
        .setDepth(11)
        .setAlpha(0.35)
        .setScale(i % 3 === 0 ? 0.8 : 0.5);
      this.ambientMotes.push({
        sprite,
        vx: Phaser.Math.FloatBetween(-20, 26),
        vy: Phaser.Math.FloatBetween(-16, 6),
        phase: i * 0.5,
      });
    }

    this.floatingTexts = [];
    for (let i = 0; i < 24; i++) {
      const text = this.add
        .text(-9999, -9999, '', {
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090b0c',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(12)
        .setVisible(false);
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -38,
        life: 0,
        maxLife: 0.55,
        text,
      });
    }

    this.turrets = [];
    for (let i = 0; i < 3; i++) {
      const baseSprite = this.add.image(-9999, -9999, 'prop_turret_base').setDepth(4).setVisible(false);
      const headSprite = this.add.image(-9999, -9999, 'prop_turret_head').setDepth(5).setVisible(false);
      this.turrets.push({
        active: false,
        x: 0,
        y: 0,
        life: 0,
        fireCooldown: 0,
        angle: 0,
        baseSprite,
        headSprite,
      });
    }
  }

  private clearActiveEntities(): void {
    for (const p of this.projectiles) {
      p.active = false;
      p.sprite.setVisible(false);
    }
    for (const e of this.enemies) {
      e.active = false;
      e.sprite.setVisible(false);
      e.shadow.setVisible(false);
      e.telegraphGfx.setVisible(false);
      e.hpBarGfx.setVisible(false);
    }
    this.boss.active = false;
    this.boss.sprite.setVisible(false);
    this.boss.shadow.setVisible(false);
    this.boss.telegraphGfx.setVisible(false);
    for (const pk of this.pickups) {
      pk.active = false;
      pk.sprite.setVisible(false);
      pk.shadow.setVisible(false);
      pk.glow.setVisible(false);
      pk.label?.destroy();
      pk.label = undefined;
    }
    for (const c of this.casings) {
      c.active = false;
      c.sprite.setVisible(false);
    }
    for (const ex of this.explosions) {
      ex.active = false;
      ex.sprite.setVisible(false);
      ex.light.setVisible(false);
    }
    for (const d of this.decals) {
      d.sprite.setVisible(false);
    }
    for (const t of this.turrets) {
      t.active = false;
      t.baseSprite.setVisible(false);
      t.headSprite.setVisible(false);
    }
  }

  private buildArena(regionId: RegionId, seed: number): void {
    this.regionId = regionId;
    if (this.arenaGroup) {
      this.arenaGroup.clear(true, true);
    }
    this.arenaGroup = this.add.group();
    this.wallBoxes = [];
    this.props = [];
    this.hazards = [];

    this.layout = generateArenaLayout(regionId, seed);
    const region = REGIONS[regionId];
    const ts = this.layout.tileSize;
    this.cameras.main.setBackgroundColor(region.ambientTint);

    const lightKey =
      regionId === 'toxic_marsh'
        ? 'fx_light_green'
        : regionId === 'iron_ruins'
          ? 'fx_light_cyan'
          : regionId === 'reactor_core'
            ? 'fx_light_red'
            : 'fx_light_amber';

    for (let y = 0; y < this.layout.rows; y++) {
      for (let x = 0; x < this.layout.cols; x++) {
        const px = x * ts + ts / 2;
        const py = y * ts + ts / 2;
        const fVar = this.layout.floorVariants[y]?.[x] ?? (x + y) % 2;
        const floor = this.add.image(px, py, `tile_floor_${regionId}_${fVar}`).setDepth(0);
        this.arenaGroup.add(floor);

        const tile = this.layout.tiles[y][x];
        if (tile === 'wall') {
          const isSecretWall =
            this.layout.secretRoom &&
            this.layout.secretRoom.wallTile.tx === x &&
            this.layout.secretRoom.wallTile.ty === y;
          if (isSecretWall) {
            const wall = this.add.image(px, py, 'prop_secret_wall').setDepth(2);
            const shadow = this.add.image(px, py + 12, 'fx_shadow').setDepth(1).setAlpha(0.5);
            this.arenaGroup.add(shadow);
            this.arenaGroup.add(wall);
            this.props.push({
              kind: 'secret_wall',
              x: px,
              y: py,
              w: ts,
              h: ts,
              hp: 42,
              sprite: wall,
              shadow,
              alive: true,
            });
          } else {
            const wVar = this.layout.wallVariants[y]?.[x] ?? 0;
            const wall = this.add.image(px, py, `tile_wall_${regionId}_${wVar}`).setDepth(2);
            this.arenaGroup.add(wall);
            if (y + 1 < this.layout.rows && this.layout.tiles[y + 1][x] !== 'wall') {
              const wallShadow = this.add
                .rectangle(px, py + ts * 0.5 + 4, ts, 8, 0x000000, 0.28)
                .setDepth(1);
              this.arenaGroup.add(wallShadow);
            }
            this.wallBoxes.push({ x: px, y: py, w: ts, h: ts, sprite: wall });
          }
        } else if (tile === 'hazard') {
          const haz = this.add.sprite(px, py, `sheet_hazard_${regionId}`).setDepth(1);
          haz.play(`anim_hazard_${regionId}`);
          const light = this.add
            .image(px, py, lightKey)
            .setDepth(7)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.48)
            .setScale(1.05);
          this.arenaGroup.add(haz);
          this.arenaGroup.add(light);
          this.hazards.push({ x: px, y: py, radius: ts * 0.44, sprite: haz, light, damage: 7 });
        } else if (tile === 'crate') {
          const shadow = this.add.image(px, py + 12, 'fx_shadow').setDepth(1).setAlpha(0.65);
          const crate = this.add
            .image(px, py, (x + y) % 2 === 0 ? 'prop_crate' : 'prop_crate_1')
            .setDepth(2);
          this.arenaGroup.add(shadow);
          this.arenaGroup.add(crate);
          this.props.push({
            kind: 'crate',
            x: px,
            y: py,
            w: 34,
            h: 28,
            hp: 24,
            sprite: crate,
            shadow,
            alive: true,
          });
        } else if (tile === 'barrel') {
          const shadow = this.add.image(px, py + 12, 'fx_shadow').setDepth(1).setAlpha(0.65);
          const barrel = this.add
            .image(px, py, regionId === 'toxic_marsh' ? 'prop_barrel_1' : 'prop_barrel')
            .setDepth(2);
          this.arenaGroup.add(shadow);
          this.arenaGroup.add(barrel);
          this.props.push({
            kind: 'barrel',
            x: px,
            y: py,
            w: 28,
            h: 28,
            hp: 18,
            sprite: barrel,
            shadow,
            alive: true,
          });
        }
      }
    }

    // Hidden reinforced salvage stashes tucked near perimeter cover
    for (const hs of this.layout.hiddenStashes) {
      const shadow = this.add.image(hs.x, hs.y + 12, 'fx_shadow').setDepth(1).setAlpha(0.65);
      const glint = this.add
        .image(hs.x, hs.y, 'fx_light_amber')
        .setDepth(1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.28)
        .setScale(0.65);
      const stash = this.add.image(hs.x, hs.y, 'prop_hidden_stash').setDepth(2);
      this.arenaGroup.add(shadow);
      this.arenaGroup.add(glint);
      this.arenaGroup.add(stash);
      this.props.push({
        kind: 'stash',
        x: hs.x,
        y: hs.y,
        w: 34,
        h: 28,
        hp: 28,
        sprite: stash,
        shadow,
        alive: true,
      });
    }

    // Secret room vault chest behind destructible cracked wall
    this.secretRoomDiscovered = false;
    if (this.layout.secretRoom) {
      const cp = this.layout.secretRoom.chestPoint;
      this.secretChestPoint = { x: cp.x, y: cp.y };
      const shadow = this.add.image(cp.x, cp.y + 10, 'fx_shadow').setDepth(1).setAlpha(0.65);
      const vault = this.add.image(cp.x, cp.y, 'prop_vault_chest').setDepth(2);
      this.arenaGroup.add(shadow);
      this.arenaGroup.add(vault);
      this.props.push({
        kind: 'vault_chest',
        x: cp.x,
        y: cp.y,
        w: 32,
        h: 26,
        hp: 20,
        sprite: vault,
        shadow,
        alive: true,
      });
    } else {
      this.secretChestPoint = null;
    }

    // Non-blocking regional decorative props
    for (const dp of this.layout.decorProps) {
      const decor = this.add
        .image(dp.x, dp.y, `decor_${regionId}_${dp.kind}`)
        .setDepth(1)
        .setAlpha(0.9);
      this.arenaGroup.add(decor);
    }

    // Exit portal (inactive until boss/region clear)
    this.portalLight = this.add
      .image(this.layout.portalPoint.x, this.layout.portalPoint.y, 'fx_light_cyan')
      .setDepth(7)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.65)
      .setScale(1.5)
      .setVisible(false);
    this.portalSprite = this.add
      .sprite(this.layout.portalPoint.x, this.layout.portalPoint.y, 'sheet_portal_exit')
      .setDepth(2)
      .setVisible(false)
      .setAlpha(0.95);
    this.portalSprite.play('anim_portal_exit');
    this.arenaGroup.add(this.portalLight);
    this.arenaGroup.add(this.portalSprite);
    this.portalActive = false;

    // Retheme ambient regional atmosphere particles
    const moteColor =
      regionId === 'toxic_marsh'
        ? 0x76ff3a
        : regionId === 'iron_ruins'
          ? 0x38bdf8
          : regionId === 'reactor_core'
            ? 0xef4444
            : 0xf59e0b;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      this.ambientMotes[i].sprite.setTint(i % 2 === 0 ? moteColor : 0xd6d3d1);
    }

    // Place 1 starter loot cache in arena
    for (const lp of this.layout.lootPoints.slice(0, 2)) {
      this.spawnPickup('ammo', lp.x, lp.y, 1);
    }

    let spawnX = this.layout.playerSpawn.x;
    let spawnY = this.layout.playerSpawn.y;
    if (this.isCoop() && this.mpRoom && this.mpLocalId) {
      const slotIdx = Math.max(0, this.mpRoom.players.findIndex((p) => p.id === this.mpLocalId));
      const offsets: Array<[number, number]> = [
        [-44, 0],
        [44, 0],
        [0, -44],
        [0, 44],
      ];
      const [ox, oy] = offsets[slotIdx % offsets.length];
      spawnX += ox;
      spawnY += oy;
    }
    this.playerX = spawnX;
    this.playerY = spawnY;

    const worldW = this.layout.cols * ts;
    const worldH = this.layout.rows * ts;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setZoom(this.getResponsiveZoom());
  }

  private getResponsiveZoom(): number {
    const minDim = Math.min(this.scale.width, this.scale.height);
    if (minDim < 520) return 1.05;
    if (minDim < 800) return 1.2;
    return 1.32;
  }

  private createPlayerVisuals(): void {
    this.playerLight = this.add
      .image(this.playerX, this.playerY, 'fx_light_amber')
      .setDepth(1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32)
      .setScale(1.35);

    this.playerShadow = this.add.image(this.playerX, this.playerY + 13, 'fx_shadow').setDepth(4);

    this.playerShieldRing = this.add
      .circle(this.playerX, this.playerY, 22, 0x38bdf8, 0.14)
      .setStrokeStyle(2, 0x38bdf8, 0.85)
      .setDepth(4)
      .setVisible(false);

    const sheetKey = getVariantSheetKey(this.characterId, this.variantId);
    this.playerSprite = this.add
      .sprite(this.playerX, this.playerY, sheetKey)
      .setDepth(6);
    this.playerSprite.play(`anim_${this.variantId}_idle`);

    const activeWeapon = this.weaponSlots[this.activeSlot]!;
    const spec = WEAPON_ATTACH_SPECS[activeWeapon.defId];
    this.playerWeaponSprite = this.add
      .image(this.playerX, this.playerY, `weapon_${activeWeapon.defId}`)
      .setOrigin(spec.gripOriginX, spec.gripOriginY)
      .setDepth(7);

    this.muzzleLight = this.add
      .image(this.playerX, this.playerY, 'fx_light_white')
      .setDepth(8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.95)
      .setVisible(false);

    this.muzzleFlashSprite = this.add
      .sprite(this.playerX, this.playerY, 'sheet_muzzle_flash')
      .setDepth(8)
      .setVisible(false);

    this.aimReticle = this.add.graphics().setDepth(15);

    this.cameras.main.startFollow(this.playerSprite, true, 0.14, 0.14);
  }

  private onScaleResize = (): void => {
    if (!this.cameras?.main || !this.scene?.isActive()) return;
    this.cameras.main.setZoom(this.getResponsiveZoom());
  };

  private setupPointerListeners(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.inputMgr.setDesktopPointer(pointer.x, pointer.y);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (pointer.leftButtonDown()) {
        this.inputMgr.setDesktopPointer(pointer.x, pointer.y, true);
      }
    });
    this.input.on('pointerup', () => {
      this.inputMgr.setPointerDown(false);
    });
    this.scale.off('resize', this.onScaleResize);
    this.scale.on('resize', this.onScaleResize);
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    const cfg = getWaveConfig(waveNum, this.mode);
    const coopPlayers = this.isCoop() && this.mpRoom ? Math.max(1, this.mpRoom.players.filter((p) => p.connected).length) : 1;

    // If region changed, rebuild procedural arena for new region
    if (cfg.regionId !== this.regionId) {
      this.clearActiveEntities();
      const waveSeed =
        this.isCoop() && this.mpRoom
          ? this.mpRoom.seed + waveNum * 997
          : Math.floor(Math.random() * 1_000_000);
      this.buildArena(cfg.regionId, waveSeed);
      this.playerSprite.setPosition(this.playerX, this.playerY);
      this.cameras.main.centerOn(this.playerX, this.playerY);
      this.invulnTimer = Math.max(this.invulnTimer, 1.2);
    }

    // Revive downed player on wave transition in co-op
    if (this.isCoop() && this.playerDowned) {
      const stats = this.getCurrentPlayerStats();
      this.playerDowned = false;
      this.playerHp = Math.max(1, Math.round(stats.maxHp * 0.55));
      this.invulnTimer = 1.6;
      this.spawnFloatingText(this.playerX, this.playerY - 26, 'SQUAD REVIVED!', '#76ff3a');
    }

    const coopCountMult = coopPlayers > 1 ? 1 + (coopPlayers - 1) * 0.45 : 1;
    this.waveEnemiesToSpawn = this.isCoopGuest() ? 0 : Math.round(cfg.enemyCount * coopCountMult);
    this.waveSpawnTimer = waveNum === 1 ? 0.9 : 0.4; // Approachable opening moment
    this.waveRewardGranted = false;
    this.endOfWaveMutationResolved = false;
    this.coopWaitingMutation = false;
    this.waveTookDamage = false;
    this.waveElapsedSeconds = 0;
    this.waveCritKills = 0;
    this.waveStashesOpened = 0;
    this.miniBossSpawnedInWave = false;
    if (cfg.isBossWave) {
      this.waveChallengeType = waveNum % 2 === 0 ? 'precision' : 'no_damage';
    } else {
      const mod = waveNum % 4;
      this.waveChallengeType =
        mod === 1
          ? 'speed_clear'
          : mod === 2
            ? 'stash_hunter'
            : mod === 3
              ? 'precision'
              : 'no_damage';
    }
    this.portalActive = false;
    this.portalSprite.setVisible(false);
    this.portalLight.setVisible(false);

    const regName = REGIONS[this.regionId].name;
    this.showBanner(
      cfg.isBossWave ? `${regName} — BOSS INCOMING` : `${regName} — WAVE ${waveNum}`,
      2.3,
    );

    if (cfg.isBossWave) {
      if (!this.isCoopGuest()) {
        this.spawnBoss(REGIONS[this.regionId].bossId);
      }
      this.audio.playBossWarning();
      this.audio.startMusic('boss');
    } else {
      this.audio.startMusic('combat');
    }
  }

  private showBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public setPaused(paused: boolean, fromNetwork = false): void {
    this.isPaused = paused;
    if (paused) {
      this.inputMgr.clearAll();
    }
    if (!fromNetwork && this.isCoopHost() && this.mpClient && this.pendingMutations === 0) {
      this.mpClient.send({ type: 'game:pause', paused });
    }
  }

  public applyMutation(id: MutationId): void {
    this.mutations[id] = (this.mutations[id] ?? 0) + 1;
    if (id === 'extra_vitality') {
      const stats = this.getCurrentPlayerStats();
      this.playerHp = Math.min(stats.maxHp, this.playerHp + 30);
    }
    if (id === 'energy_shield') {
      const stats = this.getCurrentPlayerStats();
      this.playerShield = stats.maxShield;
    }

    this.pendingMutations = Math.max(0, this.pendingMutations - 1);
    if (this.pendingMutations > 0 && this.presentNextPendingMutation()) {
      this.pushHudSnapshot();
      return;
    }

    this.pendingMutations = 0;
    this.endOfWaveMutationResolved = true;
    if (this.isCoop() && this.mpClient) {
      this.coopWaitingMutation = (this.mpRoom?.waitingMutationIds.filter((w) => w !== this.mpLocalId).length ?? 0) > 0;
      this.mpClient.send({ type: 'player:mutation_done' });
    }
    this.setPaused(false, true);
    this.pushHudSnapshot();
  }

  private presentNextPendingMutation(): boolean {
    if (this.pendingMutations <= 0) return false;
    const choices = rollMutationChoices(this.mutations, 3);
    if (choices.length === 0) {
      this.pendingMutations = 0;
      return false;
    }
    if (this.isCoop() && this.mpClient) {
      this.mpClient.send({ type: 'player:mutation_lock', pendingCount: this.pendingMutations });
    }
    this.setPaused(true, true);
    this.pushHudSnapshot();
    this.callbacks.onMutationChoice(choices);
    return true;
  }

  public restartRun(mode: GameMode, characterId: CharacterId, variantId?: string, mpClient?: MultiplayerClient | null): void {
    this.mode = mode;
    this.characterId = characterId;
    this.variantId = variantId ?? getDefaultVariantId(characterId);
    if (mpClient !== undefined) {
      this.bindMultiplayerClient(mpClient);
    }
    this.clearActiveEntities();
    this.resetRunState();
    const initialSeed = this.isCoop() && this.mpRoom ? this.mpRoom.seed : Math.floor(Math.random() * 1_000_000);
    this.buildArena('dustlands', initialSeed);
    const sheetKey = getVariantSheetKey(this.characterId, this.variantId);
    this.playerSprite.setTexture(sheetKey, 0);
    this.playerSprite.setPosition(this.playerX, this.playerY).setAlpha(1).setScale(1);
    this.playerShadow.setPosition(this.playerX, this.playerY + 13).setVisible(true);
    this.playerLight.setPosition(this.playerX, this.playerY).setVisible(true);
    this.playerSprite.play(`anim_${this.variantId}_idle`);
    this.lastPlayerAnim = `anim_${this.variantId}_idle`;
    this.playerWeaponSprite.setTexture(`weapon_${this.weaponSlots[0]!.defId}`).setVisible(true);
    this.syncRemotePlayersFromRoom();
    this.cameras.main.centerOn(this.playerX, this.playerY);
    this.startWave(1);
    this.audio.startMusic('combat');
    this.pushHudSnapshot();
  }

  private getCurrentPlayerStats() {
    const save = this.saveSys.getData();
    const hpRatio = this.playerHp / Math.max(1, CHARACTERS[this.characterId].maxHp);
    return computePlayerStats(
      this.characterId,
      this.mutations,
      save.permanentUpgrades,
      hpRatio,
      this.variantId,
      this.saveSys.getSurvivorRank(this.characterId),
    );
  }

  update(_time: number, delta: number): void {
    const rawDt = Math.min(delta / 1000, 0.05);

    // Pause shortcut check even when not ending
    if (!this.isEnding) {
      if (
        this.inputMgr.consumeJustPressed('Escape') ||
        this.inputMgr.consumeJustPressed('KeyP') ||
        this.inputMgr.consumeTouchAction('pause')
      ) {
        if (!this.isPaused) {
          this.setPaused(true);
          this.callbacks.onPauseRequested();
          this.inputMgr.endFrame();
          return;
        }
      }
    }

    if (this.isPaused) {
      this.inputMgr.endFrame();
      return;
    }

    // Handle defeat/victory brief beat
    if (this.isEnding) {
      this.updateParticles(rawDt);
      this.updateExplosions(rawDt);
      this.updateCameraShake(rawDt);
      if (!this.hasFinishedRun) {
        this.endBeatTimer -= rawDt;
        if (this.endBeatTimer <= 0) {
          this.finishRunNow();
        }
      }
      this.inputMgr.endFrame();
      return;
    }

    // Hitstop freeze frames (visual shakes & particles keep updating)
    this.updateCameraShake(rawDt);
    this.updateParticles(rawDt);
    this.updateCasings(rawDt);
    this.updateExplosions(rawDt);
    this.updateAmbientEffects(rawDt);
    this.updateFloatingTexts(rawDt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.inputMgr.endFrame();
      return;
    }

    const dt = rawDt;
    this.elapsedSeconds += dt;
    if (!this.waveRewardGranted) {
      this.waveElapsedSeconds += dt;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (
      !this.secretRoomDiscovered &&
      this.secretChestPoint &&
      !this.isCoopGuest() &&
      Math.hypot(this.playerX - this.secretChestPoint.x, this.playerY - this.secretChestPoint.y) <= 32
    ) {
      this.secretRoomDiscovered = true;
      const stats = this.getCurrentPlayerStats();
      const discoveryBonus = Math.round(18 * stats.scrapMultiplier);
      this.scrapEarned += discoveryBonus;
      this.score += discoveryBonus * 6;
      this.audio.playLevelUp();
      this.showBanner(`SECRET ALCOVE DISCOVERED! +${discoveryBonus} SCRAP`, 2.2);
      this.spawnFloatingText(this.secretChestPoint.x, this.secretChestPoint.y - 24, `SECRET +${discoveryBonus} SCRAP`, '#fef08a');
    }

    this.updatePlayer(dt);
    this.updateRemotePlayers(dt);
    this.updateTurrets(dt);
    this.updateProjectiles(dt);
    if (this.isCoopGuest()) {
      this.interpolateGuestEntities(dt);
    } else {
      this.updateEnemies(dt);
      this.updateBoss(dt);
      this.updatePickups(dt);
      this.updateWaveAndPortal(dt);
    }

    if (this.isCoop()) {
      this.syncCoopNetwork(dt);
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }

    this.inputMgr.endFrame();
  }

  private updateCameraShake(dt: number): void {
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
      const shake = this.trauma * this.trauma * 10;
      this.cameras.main.setFollowOffset(
        (Math.random() * 2 - 1) * shake,
        (Math.random() * 2 - 1) * shake,
      );
    } else {
      this.cameras.main.setFollowOffset(0, 0);
    }
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private updatePlayer(dt: number): void {
    const stats = this.getCurrentPlayerStats();

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.shootAnimTimer > 0) this.shootAnimTimer -= dt;
    if (this.hurtAnimTimer > 0) this.hurtAnimTimer -= dt;
    if (this.specialAnimTimer > 0) this.specialAnimTimer -= dt;
    if (this.stealthTimer > 0) this.stealthTimer -= dt;
    if (this.mutantFormTimer > 0) this.mutantFormTimer -= dt;
    if (this.echoSpeedTimer > 0) this.echoSpeedTimer -= dt;
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashSprite.setVisible(false);
        this.muzzleLight.setVisible(false);
      }
    }

    // Regeneration mutation
    if (stats.regenPerSecond > 0 && this.playerHp < stats.maxHp) {
      this.regenAccum += stats.regenPerSecond * dt;
      if (this.regenAccum >= 1) {
        const heal = Math.floor(this.regenAccum);
        this.regenAccum -= heal;
        this.playerHp = Math.min(stats.maxHp, this.playerHp + heal);
      }
    }

    // Shield recharge (from Reactive Shield mutation or Unit-09 barrier)
    if (this.unit09ShieldTimer > 0) {
      this.unit09ShieldTimer -= dt;
      if (this.unit09ShieldTimer <= 0) {
        this.playerShield = Math.min(this.playerShield, stats.maxShield);
      }
    }
    if (stats.maxShield > 0 && this.playerShield < stats.maxShield) {
      if (this.shieldRegenDelay > 0) {
        this.shieldRegenDelay -= dt;
      } else {
        this.playerShield = Math.min(stats.maxShield, this.playerShield + 14 * dt);
      }
    }

    // Weapon switching
    const switchTriggered =
      this.inputMgr.consumeJustPressed('KeyQ') ||
      this.inputMgr.consumeTouchAction('switch');
    if (switchTriggered && this.weaponSlots[1] !== null) {
      this.activeSlot = this.activeSlot === 0 ? 1 : 0;
      this.playerWeaponSprite.setTexture(`weapon_${this.weaponSlots[this.activeSlot]!.defId}`);
      this.audio.playUiClick();
      this.pushHudSnapshot();
    } else if (this.inputMgr.consumeJustPressed('Digit1')) {
      this.activeSlot = 0;
      this.playerWeaponSprite.setTexture(`weapon_${this.weaponSlots[0].defId}`);
      this.pushHudSnapshot();
    } else if (this.inputMgr.consumeJustPressed('Digit2') && this.weaponSlots[1]) {
      this.activeSlot = 1;
      this.playerWeaponSprite.setTexture(`weapon_${this.weaponSlots[1].defId}`);
      this.pushHudSnapshot();
    }

    const weapon = this.weaponSlots[this.activeSlot]!;
    const weaponDef = WEAPONS[weapon.defId];

    // Reloading
    if (
      (this.inputMgr.consumeJustPressed('KeyR') || this.inputMgr.consumeTouchAction('reload')) &&
      !weapon.reloading &&
      weapon.magAmmo < weaponDef.magSize &&
      weapon.reserveAmmo > 0
    ) {
      this.startReload(weapon);
    }

    if (weapon.reloading) {
      const reloadDuration = weaponDef.reloadTime * stats.reloadMultiplier;
      weapon.reloadProgress += dt / Math.max(0.25, reloadDuration);
      if (weapon.reloadProgress >= 1) {
        const needed = weaponDef.magSize - weapon.magAmmo;
        const load = Math.min(needed, weapon.reserveAmmo);
        weapon.magAmmo += load;
        weapon.reserveAmmo -= load;
        weapon.reloading = false;
        weapon.reloadProgress = 0;
        this.pushHudSnapshot();
      }
    }

    // Movement
    const move = this.inputMgr.getMoveVector();

    if (this.playerDowned) {
      // Crawling state while awaiting squadmate revive
      this.playerVx = move.x * stats.moveSpeed * 0.34;
      this.playerVy = move.y * stats.moveSpeed * 0.34;
      this.playerX += this.playerVx * dt;
      this.playerY += this.playerVy * dt;
      const resolved = this.resolveCircleObstacles(this.playerX, this.playerY, 12);
      this.playerX = resolved.x;
      this.playerY = resolved.y;
      const downAnim = `anim_${this.variantId}_death`;
      if (downAnim !== this.lastPlayerAnim) {
        this.playerSprite.play(downAnim, true);
        this.lastPlayerAnim = downAnim;
      }
      this.playerSprite.setPosition(this.playerX, this.playerY).setAlpha(0.75);
      this.playerShadow.setPosition(this.playerX, this.playerY + 16);
      this.playerLight.setPosition(this.playerX, this.playerY);
      this.playerWeaponSprite.setVisible(false);
      this.playerShieldRing.setVisible(false);
      this.drawAimReticle();
      return;
    }

    this.playerWeaponSprite.setVisible(true);

    // Dash input
    const dashRequested =
      this.inputMgr.consumeJustPressed('Space') ||
      this.inputMgr.consumeJustPressed('ShiftLeft') ||
      this.inputMgr.consumeTouchAction('dash');
    if (dashRequested && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashTimer = 0.16;
      const baseDashCd = this.characterId === 'vex' ? 1.15 : 1.7;
      this.dashCooldown = baseDashCd * stats.cooldownMultiplier;
      this.invulnTimer = Math.max(this.invulnTimer, 0.22);
      if (Math.hypot(move.x, move.y) > 0.1) {
        this.dashDirX = move.x;
        this.dashDirY = move.y;
      } else {
        this.dashDirX = Math.cos(this.playerAimAngle);
        this.dashDirY = Math.sin(this.playerAimAngle);
      }
      this.audio.playDash();
      this.spawnParticleBurst(this.playerX, this.playerY, 8, 0x7dd3fc, 130);
    }

    // Special Ability input
    const specialRequested =
      this.inputMgr.consumeJustPressed('KeyE') ||
      this.inputMgr.consumeTouchAction('special');
    if (specialRequested && this.specialCooldown <= 0) {
      this.activateCharacterSpecial();
    }

    const activeSpeedMult =
      (this.mutantFormTimer > 0 ? 1.3 : 1) * (this.echoSpeedTimer > 0 ? 1.24 : 1);

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = stats.moveSpeed * 3.1 * activeSpeedMult;
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVy = this.dashDirY * dashSpeed;
      if (Math.random() < 0.7) {
        this.spawnParticleBurst(this.playerX, this.playerY, 1, 0x38bdf8, 40);
      }
    } else {
      const targetVx = move.x * stats.moveSpeed * activeSpeedMult;
      const targetVy = move.y * stats.moveSpeed * activeSpeedMult;
      const accel = 16;
      this.playerVx += (targetVx - this.playerVx) * Math.min(1, accel * dt);
      this.playerVy += (targetVy - this.playerVy) * Math.min(1, accel * dt);
    }

    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;

    const resolved = this.resolveCircleObstacles(this.playerX, this.playerY, 12);
    this.playerX = resolved.x;
    this.playerY = resolved.y;

    // Aiming (virtual aim stick -> auto-aim target if autoFire -> mouse pointer)
    let autoFireTargetFound = false;
    if (this.inputMgr.aimStick.active && this.inputMgr.aimStick.magnitude > 0.12) {
      this.playerAimAngle = Math.atan2(this.inputMgr.aimStick.dy, this.inputMgr.aimStick.dx);
    } else if (this.inputMgr.autoFire) {
      const nearest = this.findNearestHostile(this.playerX, this.playerY, 520);
      if (nearest) {
        this.playerAimAngle = Math.atan2(nearest.y - this.playerY, nearest.x - this.playerX);
        autoFireTargetFound = true;
      } else if (Math.hypot(move.x, move.y) > 0.15) {
        this.playerAimAngle = Math.atan2(move.y, move.x);
      }
    } else {
      const ptr = this.inputMgr.getPointerScreen();
      if (ptr.active) {
        const worldPt = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
        this.playerAimAngle = Math.atan2(worldPt.y - this.playerY, worldPt.x - this.playerX);
      }
    }

    // Firing
    const wantsFire =
      this.inputMgr.isFiring() || (this.inputMgr.autoFire && autoFireTargetFound);
    if (wantsFire && this.fireCooldown <= 0 && !weapon.reloading) {
      this.fireActiveWeapon(weapon, stats);
    }

    // Hazard zone check
    this.hazardTickTimer -= dt;
    if (this.hazardTickTimer <= 0) {
      for (const hz of this.hazards) {
        if (Math.hypot(this.playerX - hz.x, this.playerY - hz.y) < hz.radius + 8) {
          this.hazardTickTimer = 0.65;
          const mult = this.characterId === 'toxin' ? 0.35 : 1;
          this.damagePlayer(Math.round(hz.damage * mult));
          break;
        }
      }
    }

    // State-driven 16-bit character animation selection
    const speedMag = Math.hypot(this.playerVx, this.playerVy);
    let animState: WeaponAnimState = 'idle';
    if (this.dashTimer > 0) {
      animState = 'dash';
    } else if (this.specialAnimTimer > 0) {
      animState = 'special';
    } else if (this.hurtAnimTimer > 0) {
      animState = 'hurt';
    } else if (this.shootAnimTimer > 0) {
      animState = 'shoot';
    } else if (weapon.reloading) {
      animState = 'reload';
    } else if (speedMag > 215) {
      animState = 'run';
    } else if (speedMag > 24) {
      animState = 'walk';
    }

    const desiredAnim = `anim_${this.variantId}_${animState}`;
    if (desiredAnim !== this.lastPlayerAnim) {
      this.playerSprite.play(desiredAnim, true);
      this.lastPlayerAnim = desiredAnim;
    }

    // Update player visuals, shadow, and radial light
    const charScale = this.mutantFormTimer > 0 ? 1.24 : 1;
    this.playerSprite.setPosition(this.playerX, this.playerY);
    this.playerSprite.setFlipX(Math.cos(this.playerAimAngle) < 0);
    this.playerSprite.setScale(charScale);
    this.playerShadow.setPosition(this.playerX, this.playerY + 16);
    this.playerLight.setPosition(this.playerX, this.playerY);

    if (this.flashTimer > 0) {
      this.playerSprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    } else if (this.stealthTimer > 0) {
      this.playerSprite.setAlpha(0.38);
      this.playerSprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xc084fc);
    } else if (this.mutantFormTimer > 0) {
      this.playerSprite.setAlpha(1);
      this.playerSprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xa3e635);
    } else if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0) {
      this.playerSprite.setAlpha(0.55);
      this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    } else {
      this.playerSprite.setAlpha(1);
      this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }

    const animFrameOffset = this.playerSprite.anims.currentFrame?.index ?? 0;
    const weaponXform = computeWeaponTransform({
      playerX: this.playerX,
      playerY: this.playerY,
      aimAngle: this.playerAimAngle,
      characterId: this.characterId,
      variantId: this.variantId,
      weaponId: weapon.defId,
      animState,
      animFrameOffset,
      shootProgress: Math.max(0, this.shootAnimTimer / 0.11),
      reloadProgress: weapon.reloadProgress,
      scaleMult: charScale,
    });

    this.playerWeaponSprite
      .setPosition(weaponXform.x, weaponXform.y)
      .setOrigin(weaponXform.originX, weaponXform.originY)
      .setRotation(weaponXform.rotation)
      .setFlipY(weaponXform.flipY)
      .setDepth(weaponXform.depth)
      .setScale(weaponXform.scale)
      .setAlpha(this.stealthTimer > 0 ? 0.45 : 1);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashSprite
        .setPosition(weaponXform.muzzleX, weaponXform.muzzleY)
        .setRotation(weaponXform.rotation)
        .setDepth(weaponXform.depth + 1);
      this.muzzleLight.setPosition(weaponXform.muzzleX, weaponXform.muzzleY);
    }

    if (this.playerShield > 0) {
      this.playerShieldRing.setPosition(this.playerX, this.playerY).setVisible(true);
    } else {
      this.playerShieldRing.setVisible(false);
    }

    this.drawAimReticle();
  }

  private drawAimReticle(): void {
    this.aimReticle.clear();
    const ptr = this.inputMgr.getPointerScreen();
    if (!ptr.active || this.inputMgr.aimStick.active) return;
    const worldPt = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    this.aimReticle.lineStyle(2, 0x76ff3a, 0.85);
    this.aimReticle.strokeCircle(worldPt.x, worldPt.y, 9);
    this.aimReticle.fillStyle(0xf59e0b, 0.95);
    this.aimReticle.fillCircle(worldPt.x, worldPt.y, 2);
  }

  private startReload(weapon: WeaponInstance): void {
    if (weapon.reloading || weapon.reserveAmmo <= 0) return;
    weapon.reloading = true;
    weapon.reloadProgress = 0;
    this.audio.playReload();
    this.pushHudSnapshot();
  }

  private fireActiveWeapon(
    weapon: WeaponInstance,
    stats: ReturnType<typeof computePlayerStats>,
  ): void {
    const def = WEAPONS[weapon.defId];
    if (weapon.magAmmo <= 0) {
      if (weapon.reserveAmmo > 0) {
        this.startReload(weapon);
      }
      return;
    }

    weapon.magAmmo -= 1;
    const rarityMult = RARITY_MULTIPLIERS[weapon.rarity];
    const mutantRateBoost = this.mutantFormTimer > 0 ? 1.35 : 1;
    const effectiveRate =
      def.fireRate * rarityMult.fireRate * stats.fireRateMultiplier * mutantRateBoost;
    this.fireCooldown = 1 / effectiveRate;

    const charScale = this.mutantFormTimer > 0 ? 1.24 : 1;
    const animFrameOffset = this.playerSprite.anims.currentFrame?.index ?? 0;
    const weaponXform = computeWeaponTransform({
      playerX: this.playerX,
      playerY: this.playerY,
      aimAngle: this.playerAimAngle,
      characterId: this.characterId,
      variantId: this.variantId,
      weaponId: weapon.defId,
      animState: 'shoot',
      animFrameOffset,
      shootProgress: 0, // Muzzle position before recoil
      reloadProgress: 0,
      scaleMult: charScale,
    });

    // Safe muzzle origin: pull back slightly if barrel tip is inside an adjacent wall
    let muzzleX = weaponXform.muzzleX;
    let muzzleY = weaponXform.muzzleY;
    if (this.pointHitsWall(muzzleX, muzzleY)) {
      muzzleX = (this.playerX + weaponXform.muzzleX) * 0.5;
      muzzleY = (this.playerY + weaponXform.muzzleY) * 0.5;
      if (this.pointHitsWall(muzzleX, muzzleY)) {
        muzzleX = this.playerX;
        muzzleY = this.playerY;
      }
    }

    const effectiveDmgMult =
      stats.damageMultiplier * (this.mutantFormTimer > 0 ? 1.35 : 1);
    const effectiveCritChance = Math.min(
      0.95,
      stats.critChance + (this.stealthTimer > 0 ? 0.45 : 0),
    );

    const texKey = def.isFlame
      ? 'proj_flame'
      : def.isCryo
        ? 'proj_cryo'
        : def.isTesla
          ? 'proj_tesla'
          : def.isLaser
            ? 'proj_laser'
            : def.isRail
              ? 'proj_rail'
              : def.isExperimental
                ? 'proj_void'
                : def.id === 'plasma_rifle'
                  ? 'proj_plasma'
                  : def.isEnergy
                    ? 'proj_energy'
                    : def.explosiveRadius
                      ? 'proj_rocket'
                      : def.pellets > 1
                        ? 'proj_shell'
                        : 'proj_bullet';

    for (let i = 0; i < def.pellets; i++) {
      const spreadRad = Phaser.Math.DegToRad(
        (Math.random() - 0.5) * 2 * def.spreadDeg,
      );
      const angle = this.playerAimAngle + spreadRad;
      const dmgRoll = calculateProjectileDamage(
        weapon.defId,
        weapon.rarity,
        effectiveDmgMult,
        effectiveCritChance,
        stats.critMultiplier,
      );

      const spd = def.projectileSpeed * stats.projectileSpeedMultiplier;
      this.spawnProjectile({
        fromPlayer: true,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        damage: dmgRoll.damage,
        isCrit: dmgRoll.isCrit,
        knockback: def.knockback * stats.knockbackMultiplier,
        rangeLeft: def.range * stats.projectileRangeMultiplier,
        piercingLeft: def.piercing ?? 0,
        explosiveRadius: def.explosiveRadius ?? 0,
        blastRatio: stats.explosiveBlastRatio,
        isToxic: this.characterId === 'toxin',
        isFlame: Boolean(def.isFlame),
        isCryo: Boolean(def.isCryo),
        chainCount: def.chainCount ?? 0,
        texture: texKey,
        angle,
      });
    }

    if (def.isRail) {
      const beamEndX = muzzleX + Math.cos(this.playerAimAngle) * 260;
      const beamEndY = muzzleY + Math.sin(this.playerAimAngle) * 260;
      const beam = this.add.graphics().setDepth(8);
      beam.lineStyle(3, 0x22d3ee, 0.9);
      beam.lineBetween(muzzleX, muzzleY, beamEndX, beamEndY);
      this.tweens.add({
        targets: beam,
        alpha: 0,
        duration: 140,
        onComplete: () => beam.destroy(),
      });
    }

    const spec = WEAPON_ATTACH_SPECS[weapon.defId];
    this.shootAnimTimer = 0.11;
    this.muzzleFlashSprite
      .setPosition(weaponXform.muzzleX, weaponXform.muzzleY)
      .setRotation(this.playerAimAngle)
      .setTint(spec.muzzleColor)
      .setScale(spec.muzzleScale)
      .setDepth(weaponXform.depth + 1)
      .setVisible(true);
    this.muzzleFlashSprite.play('anim_muzzle_flash');
    this.muzzleLight
      .setPosition(weaponXform.muzzleX, weaponXform.muzzleY)
      .setTint(spec.muzzleColor)
      .setAlpha(0.75)
      .setVisible(true);
    this.muzzleFlashTimer = 0.065;
    if (!def.isFlame && !def.isEnergy) {
      this.spawnCasing(weaponXform.x, weaponXform.y, this.playerAimAngle);
    }
    this.audio.playShot(weapon.defId);
    this.addTrauma(def.explosiveRadius ? 0.34 : def.pellets > 1 ? 0.2 : 0.09);

    if (this.isCoop() && this.mpClient) {
      this.mpClient.send({
        type: 'shot:fired',
        payload: {
          weaponId: weapon.defId,
          x: muzzleX,
          y: muzzleY,
          aimAngle: this.playerAimAngle,
          damageMultiplier: effectiveDmgMult,
        },
      });
    }

    // Recoil kick
    this.playerVx -= Math.cos(this.playerAimAngle) * Math.min(90, def.knockback * 0.25);
    this.playerVy -= Math.sin(this.playerAimAngle) * Math.min(90, def.knockback * 0.25);

    if (weapon.magAmmo === 0 && weapon.reserveAmmo > 0) {
      this.startReload(weapon);
    }
  }

  private spawnTurretAt(x: number, y: number): void {
    const slot = this.turrets.find((t) => !t.active) ?? this.turrets[0];
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.life = 11.0;
    slot.fireCooldown = 0.2;
    slot.angle = this.playerAimAngle;
    slot.baseSprite.setPosition(x, y + 6).setVisible(true);
    slot.headSprite.setPosition(x, y).setRotation(slot.angle).setVisible(true);
    this.spawnParticleBurst(x, y, 12, 0xfbbf24, 120);
  }

  private updateTurrets(dt: number): void {
    const stats = this.getCurrentPlayerStats();
    for (const t of this.turrets) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        t.baseSprite.setVisible(false);
        t.headSprite.setVisible(false);
        this.spawnParticleBurst(t.x, t.y, 10, 0xfbbf24, 90);
        continue;
      }

      if (t.fireCooldown > 0) t.fireCooldown -= dt;
      const target = this.findNearestHostile(t.x, t.y, 380);
      if (target) {
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        t.headSprite.setRotation(t.angle);
        t.headSprite.setFlipY(Math.cos(t.angle) < 0);
        if (t.fireCooldown <= 0) {
          t.fireCooldown = 0.26;
          const mx = t.x + Math.cos(t.angle) * 14;
          const my = t.y + Math.sin(t.angle) * 14;
          this.spawnProjectile({
            fromPlayer: true,
            x: mx,
            y: my,
            vx: Math.cos(t.angle) * 760,
            vy: Math.sin(t.angle) * 760,
            damage: Math.round(16 * stats.damageMultiplier),
            isCrit: Math.random() < stats.critChance,
            knockback: 70,
            rangeLeft: 420,
            piercingLeft: 0,
            explosiveRadius: 0,
            blastRatio: 0,
            isToxic: false,
            isFlame: false,
            texture: 'proj_bullet',
            angle: t.angle,
          });
          this.audio.playShot('smg');
        }
      }
    }
  }

  private activateCharacterSpecial(): void {
    const char = CHARACTERS[this.characterId];
    const stats = this.getCurrentPlayerStats();
    const spMult = stats.specialPowerMultiplier;
    this.specialCooldown = char.specialCooldown * stats.cooldownMultiplier;
    this.specialAnimTimer = 0.32;

    if (this.characterId === 'raven') {
      // 5-round high-velocity piercing fan
      for (let i = -2; i <= 2; i++) {
        const angle = this.playerAimAngle + i * 0.09;
        this.spawnProjectile({
          fromPlayer: true,
          x: this.playerX + Math.cos(angle) * 18,
          y: this.playerY + Math.sin(angle) * 18,
          vx: Math.cos(angle) * 960,
          vy: Math.sin(angle) * 960,
          damage: Math.round(42 * stats.damageMultiplier * spMult),
          isCrit: true,
          knockback: 220,
          rangeLeft: 700,
          piercingLeft: 2,
          explosiveRadius: 0,
          blastRatio: stats.explosiveBlastRatio,
          isToxic: false,
          isFlame: false,
          texture: 'proj_energy',
          angle,
        });
      }
      this.audio.playShot('sniper_rifle');
      this.addTrauma(0.28);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'OVERCHARGE!', '#fef08a');
    } else if (this.characterId === 'vex') {
      this.dashTimer = 0.24;
      this.invulnTimer = Math.max(this.invulnTimer, 0.38);
      this.dashDirX = Math.cos(this.playerAimAngle);
      this.dashDirY = Math.sin(this.playerAimAngle);
      this.dealAreaDamage(this.playerX, this.playerY, 92, Math.round(36 * stats.damageMultiplier * spMult), 0x38bdf8, true);
      this.audio.playDash();
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'PHASE SURGE!', '#7dd3fc');
    } else if (this.characterId === 'toxin') {
      this.dealAreaDamage(this.playerX, this.playerY, 155, Math.round(68 * stats.damageMultiplier * spMult), 0x76ff3a, true);
      for (const e of this.enemies) {
        if (e.active && Math.hypot(e.x - this.playerX, e.y - this.playerY) < 165) {
          e.slowTimer = 3.5;
        }
      }
      this.audio.playExplosion();
      this.addTrauma(0.32);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'TOXIC NOVA!', '#bef264');
    } else if (this.characterId === 'unit09') {
      this.playerShield = Math.max(this.playerShield, stats.maxShield + Math.round(55 * spMult));
      this.unit09ShieldTimer = 6.0;
      this.audio.playLevelUp();
      this.spawnParticleBurst(this.playerX, this.playerY, 16, 0x38bdf8, 160);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'AEGIS SHIELD!', '#38bdf8');
    } else if (this.characterId === 'nyx') {
      this.stealthTimer = 3.2;
      this.invulnTimer = Math.max(this.invulnTimer, 0.4);
      this.audio.playDash();
      this.spawnParticleBurst(this.playerX, this.playerY, 16, 0xc084fc, 140);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'PHANTOM CLOAK!', '#c084fc');
    } else if (this.characterId === 'brute') {
      this.dealAreaDamage(
        this.playerX,
        this.playerY,
        168,
        Math.round(86 * stats.damageMultiplier * spMult),
        0xfb923c,
        true,
      );
      this.spawnDecal('decal_scorch', this.playerX, this.playerY, 0xffffff, 0.68);
      this.audio.playExplosion();
      this.addTrauma(0.48);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'TECTONIC SLAM!', '#fb923c');
    } else if (this.characterId === 'patch') {
      const tx = this.playerX + Math.cos(this.playerAimAngle) * 28;
      const ty = this.playerY + Math.sin(this.playerAimAngle) * 28;
      const pos = this.resolveCircleObstacles(tx, ty, 14);
      this.spawnTurretAt(pos.x, pos.y);
      this.audio.playLevelUp();
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'TURRET DEPLOYED!', '#fde047');
    } else if (this.characterId === 'morph') {
      this.mutantFormTimer = 5.5;
      this.audio.playLevelUp();
      this.spawnParticleBurst(this.playerX, this.playerY, 18, 0xa3e635, 160);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'FERAL SURGE!', '#a3e635');
    } else if (this.characterId === 'zero') {
      const angle = this.playerAimAngle;
      this.spawnProjectile({
        fromPlayer: true,
        x: this.playerX + Math.cos(angle) * 20,
        y: this.playerY + Math.sin(angle) * 20,
        vx: Math.cos(angle) * 1350,
        vy: Math.sin(angle) * 1350,
        damage: Math.round(118 * stats.damageMultiplier * spMult),
        isCrit: true,
        knockback: 290,
        rangeLeft: 950,
        piercingLeft: 6,
        explosiveRadius: 0,
        blastRatio: stats.explosiveBlastRatio,
        isToxic: false,
        isFlame: false,
        texture: 'proj_energy',
        angle,
      });
      this.audio.playShot('sniper_rifle');
      this.addTrauma(0.32);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'RAIL PIERCER!', '#93c5fd');
    } else if (this.characterId === 'echo') {
      this.echoSpeedTimer = 1.9;
      this.dealAreaDamage(
        this.playerX,
        this.playerY,
        185,
        Math.round(52 * stats.damageMultiplier * spMult),
        0x5eead4,
        true,
      );
      for (const p of this.projectiles) {
        if (p.active && !p.fromPlayer && Math.hypot(p.x - this.playerX, p.y - this.playerY) <= 190) {
          p.active = false;
          p.sprite.setVisible(false);
          this.spawnParticleBurst(p.x, p.y, 4, 0x5eead4, 80);
        }
      }
      this.audio.playExplosion();
      this.addTrauma(0.28);
      this.spawnFloatingText(this.playerX, this.playerY - 24, 'SONIC PULSE!', '#5eead4');
    }

    // Nuclear Ghost / Void Pulse variant perk: special attacks emit a radioactive blast!
    if (stats.nuclearSpecialBlast) {
      this.dealAreaDamage(
        this.playerX,
        this.playerY,
        142,
        Math.round(54 * stats.damageMultiplier * spMult),
        0x84cc16,
        true,
      );
      for (const e of this.enemies) {
        if (e.active && Math.hypot(e.x - this.playerX, e.y - this.playerY) < 150) {
          e.slowTimer = Math.max(e.slowTimer, 2.2);
        }
      }
      this.spawnParticleBurst(this.playerX, this.playerY, 18, 0x84cc16, 175);
    }

    if (this.isCoop() && this.mpClient) {
      this.mpClient.send({
        type: 'special:used',
        payload: {
          characterId: this.characterId,
          x: this.playerX,
          y: this.playerY,
          aimAngle: this.playerAimAngle,
        },
      });
    }

    this.pushHudSnapshot();
  }

  private spawnProjectile(opts: {
    fromPlayer: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    damage: number;
    isCrit: boolean;
    knockback: number;
    rangeLeft: number;
    piercingLeft: number;
    explosiveRadius: number;
    blastRatio: number;
    isToxic: boolean;
    isFlame: boolean;
    isCryo?: boolean;
    chainCount?: number;
    texture: string;
    angle: number;
  }): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.x = opts.x;
    slot.y = opts.y;
    slot.vx = opts.vx;
    slot.vy = opts.vy;
    slot.damage = opts.damage;
    slot.isCrit = opts.isCrit;
    slot.knockback = opts.knockback;
    slot.rangeLeft = opts.rangeLeft;
    slot.piercingLeft = opts.piercingLeft;
    slot.explosiveRadius = opts.explosiveRadius;
    slot.blastRatio = opts.blastRatio;
    slot.isToxic = opts.isToxic;
    slot.isFlame = opts.isFlame;
    slot.isCryo = Boolean(opts.isCryo);
    slot.chainCount = opts.chainCount ?? 0;
    slot.trailAccum = 0;
    slot.textureKey = opts.texture;
    slot.hitIds.clear();
    slot.sprite
      .setTexture(opts.texture)
      .setPosition(opts.x, opts.y)
      .setRotation(opts.angle)
      .setAlpha(1)
      .setVisible(true);
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const stepX = p.vx * dt;
      const stepY = p.vy * dt;
      const stepDist = Math.hypot(stepX, stepY);
      p.x += stepX;
      p.y += stepY;
      p.rangeLeft -= stepDist;
      p.sprite.setPosition(p.x, p.y);
      if (p.isFlame) {
        p.sprite.setAlpha(Math.max(0.25, p.rangeLeft / 245));
      } else {
        p.trailAccum += stepDist;
        if (p.trailAccum >= 22) {
          p.trailAccum = 0;
          const isEnergyTex =
            p.textureKey === 'proj_energy' ||
            p.textureKey === 'proj_toxic' ||
            p.textureKey === 'proj_plasma' ||
            p.textureKey === 'proj_laser' ||
            p.textureKey === 'proj_cryo' ||
            p.textureKey === 'proj_tesla' ||
            p.textureKey === 'proj_rail' ||
            p.textureKey === 'proj_void';
          const trailTex =
            p.textureKey === 'proj_rocket'
              ? 'fx_trail_smoke'
              : isEnergyTex
                ? 'fx_trail_plasma'
                : 'fx_trail_bullet';
          const trailTint =
            p.textureKey === 'proj_cryo'
              ? 0x38bdf8
              : p.textureKey === 'proj_laser'
                ? 0xf43f5e
                : p.textureKey === 'proj_tesla'
                  ? 0x60a5fa
                  : p.textureKey === 'proj_rail'
                    ? 0x22d3ee
                    : p.textureKey === 'proj_void'
                      ? 0xc084fc
                      : p.fromPlayer
                        ? p.isToxic
                          ? 0x76ff3a
                          : 0xffffff
                        : 0xef4444;
          this.spawnTrailParticle(
            p.x,
            p.y,
            Math.atan2(p.vy, p.vx),
            trailTex,
            trailTint,
          );
        }
      }

      if (p.rangeLeft <= 0) {
        if (p.explosiveRadius > 0) {
          this.detonateExplosion(p.x, p.y, p.explosiveRadius, p.damage);
        }
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }

      // Check wall collisions
      if (this.pointHitsWall(p.x, p.y)) {
        if (p.explosiveRadius > 0) {
          this.detonateExplosion(p.x, p.y, p.explosiveRadius, p.damage);
        } else {
          this.spawnParticleBurst(p.x, p.y, 4, 0xfbbf24, 90);
        }
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }

      // Check destructible props
      let hitProp = false;
      for (const prop of this.props) {
        if (!prop.alive) continue;
        if (
          Math.abs(p.x - prop.x) < prop.w * 0.55 &&
          Math.abs(p.y - prop.y) < prop.h * 0.55
        ) {
          if (this.isCoopGuest() && p.fromPlayer && this.mpClient) {
            this.mpClient.send({
              type: 'prop:hit',
              payload: { x: prop.x, y: prop.y, damage: p.damage },
            });
            this.spawnParticleBurst(prop.x, prop.y, 4, 0xd97706, 70);
          } else {
            this.damageProp(prop, p.damage);
          }
          if (p.explosiveRadius > 0) {
            this.detonateExplosion(p.x, p.y, p.explosiveRadius, p.damage);
          }
          p.active = false;
          p.sprite.setVisible(false);
          hitProp = true;
          break;
        }
      }
      if (hitProp) continue;

      if (p.fromPlayer) {
        let consumed = false;
        // Check boss hit
        if (this.boss.active && !p.hitIds.has(99999)) {
          if (Math.hypot(p.x - this.boss.x, p.y - this.boss.y) <= this.boss.radius + 6) {
            p.hitIds.add(99999);
            if (this.isCoopGuest() && this.mpClient) {
              this.mpClient.send({
                type: 'enemy:hit',
                payload: {
                  enemyUid: -1,
                  damage: p.damage,
                  isCrit: p.isCrit,
                  kbX: 0,
                  kbY: 0,
                  isToxic: false,
                  isCryo: false,
                },
              });
              this.spawnParticleBurst(p.x, p.y, 5, p.isCrit ? 0xfacc15 : 0xf97316, 110);
              this.audio.playHit(true);
            } else {
              this.damageBoss(p.damage, p.isCrit);
            }
            if (p.explosiveRadius > 0) {
              this.detonateExplosion(p.x, p.y, p.explosiveRadius, p.damage);
              consumed = true;
            } else if (p.blastRatio > 0) {
              this.dealAreaDamage(p.x, p.y, 58, Math.round(p.damage * p.blastRatio), 0xf97316, true);
            }
            if (p.piercingLeft > 0) {
              p.piercingLeft -= 1;
            } else {
              consumed = true;
            }
          }
        }

        // Check enemies
        if (!consumed) {
          for (const e of this.enemies) {
            if (!e.active || e.koTimer > 0 || p.hitIds.has(e.uid)) continue;
            if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + 6) {
              p.hitIds.add(e.uid);
              const dirLen = Math.hypot(p.vx, p.vy) || 1;
              const kbX = (p.vx / dirLen) * p.knockback;
              const kbY = (p.vy / dirLen) * p.knockback;
              if (this.isCoopGuest() && this.mpClient) {
                this.mpClient.send({
                  type: 'enemy:hit',
                  payload: {
                    enemyUid: e.uid,
                    damage: p.damage,
                    isCrit: p.isCrit,
                    kbX,
                    kbY,
                    isToxic: p.isToxic,
                    isCryo: p.isCryo,
                  },
                });
                this.audio.playHit(p.isCrit);
                this.spawnParticleBurst(e.x, e.y, p.isCrit ? 8 : 4, p.isCrit ? 0xfacc15 : 0x76ff3a, 100);
                this.spawnFloatingText(e.x, e.y - e.radius, p.isCrit ? `${p.damage}!` : `${p.damage}`, p.isCrit ? '#facc15' : '#ffffff');
              } else {
                this.damageEnemy(
                  e,
                  p.damage,
                  p.isCrit,
                  kbX,
                  kbY,
                  p.isToxic || p.isCryo,
                  p.isCryo ? 'cryo' : 'toxic',
                );
              }
              if (p.chainCount > 0 && !this.isCoopGuest()) {
                this.triggerChainLightning(e, Math.round(p.damage * 0.65), p.chainCount);
              }
              if (p.explosiveRadius > 0) {
                this.detonateExplosion(p.x, p.y, p.explosiveRadius, p.damage);
                consumed = true;
                break;
              } else if (p.blastRatio > 0 && !this.isCoopGuest()) {
                this.dealAreaDamage(p.x, p.y, 56, Math.round(p.damage * p.blastRatio), 0xf97316, true);
              }
              if (p.piercingLeft > 0) {
                p.piercingLeft -= 1;
              } else {
                consumed = true;
                break;
              }
            }
          }
        }

        if (consumed) {
          p.active = false;
          p.sprite.setVisible(false);
        }
      } else {
        // Enemy projectile hitting player
        if (!this.playerDowned && Math.hypot(p.x - this.playerX, p.y - this.playerY) <= 13) {
          this.damagePlayer(p.damage);
          p.active = false;
          p.sprite.setVisible(false);
        }
      }
    }
  }

  private damageProp(prop: DestructibleProp, amount: number): void {
    if (!prop.alive || prop.hp <= 0) return;
    prop.hp -= amount;
    this.spawnParticleBurst(
      prop.x,
      prop.y,
      5,
      prop.kind === 'stash' || prop.kind === 'vault_chest' ? 0xfacc15 : 0xd97706,
      80,
    );
    if (prop.hp <= 0) {
      prop.alive = false;
      prop.sprite.setVisible(false);
      prop.shadow.setVisible(false);
      if (prop.kind === 'barrel') {
        this.detonateExplosion(prop.x, prop.y, 96, 58, true);
      } else if (prop.kind === 'secret_wall') {
        this.audio.playExplosion();
        this.addTrauma(0.26);
        this.spawnParticleBurst(prop.x, prop.y, 18, 0xa8a29e, 140);
        this.spawnFloatingText(prop.x, prop.y - 14, 'CRACKED WALL OPEN!', '#fef08a');
      } else if (prop.kind === 'vault_chest') {
        this.waveStashesOpened += 1;
        this.audio.playLevelUp();
        this.spawnParticleBurst(prop.x, prop.y, 16, 0xfacc15, 140);
        for (let i = 0; i < 3; i++) {
          this.spawnPickup(
            'scrap',
            prop.x + (i - 1) * 14,
            prop.y + (i % 2 === 0 ? -8 : 8),
            4 + Math.floor(Math.random() * 3),
          );
        }
        this.spawnPickup('ammo', prop.x, prop.y + 14, 1);
        this.spawnRandomWeaponDrop(prop.x, prop.y - 10);
      } else if (prop.kind === 'stash') {
        this.waveStashesOpened += 1;
        const stashScrap = 6 + Math.floor(Math.random() * 7); // 6–12 scrap
        this.spawnPickup('scrap', prop.x, prop.y, stashScrap);
        if (Math.random() < 0.35) {
          this.spawnPickup('ammo', prop.x + 12, prop.y + 6, 1);
        }
        if (Math.random() < 0.16) {
          this.spawnRandomWeaponDrop(prop.x - 10, prop.y - 6);
        }
        this.spawnFloatingText(prop.x, prop.y - 16, 'HIDDEN STASH!', '#fbbf24');
      } else {
        const roll = Math.random();
        if (roll < 0.42) this.spawnPickup('ammo', prop.x, prop.y, 1);
        else if (roll < 0.66) this.spawnPickup('medkit', prop.x, prop.y, 20);
        else this.spawnPickup('scrap', prop.x, prop.y, 2 + Math.floor(Math.random() * 3));
      }
    }
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    canHurtPlayer = false,
  ): void {
    this.audio.playExplosion();
    this.addTrauma(0.45);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    this.spawnParticleBurst(x, y, 20, 0xf97316, 220);
    this.spawnParticleBurst(x, y, 10, 0xfef08a, 140);
    this.spawnExplosionVisual(x, y, radius);
    this.spawnDecal('decal_scorch', x, y, 0xffffff, 0.72);

    this.dealAreaDamage(x, y, radius, damage, 0xf97316, false);

    if (canHurtPlayer && Math.hypot(this.playerX - x, this.playerY - y) <= radius) {
      this.damagePlayer(Math.round(damage * 0.45));
    }
  }

  private dealAreaDamage(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fxColor: number,
    showRing: boolean,
  ): void {
    if (showRing) {
      this.spawnParticleBurst(x, y, 12, fxColor, 150);
      const ring = this.add.circle(x, y, radius, fxColor, 0.16).setStrokeStyle(2, fxColor, 0.85).setDepth(7);
      this.tweens.add({
        targets: ring,
        alpha: 0,
        duration: 220,
        onComplete: () => ring.destroy(),
      });
    }

    for (const e of this.enemies) {
      if (!e.active || e.koTimer > 0) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.radius) {
        const dx = (e.x - x) / Math.max(1, dist);
        const dy = (e.y - y) / Math.max(1, dist);
        this.damageEnemy(e, damage, false, dx * 220, dy * 220, false);
      }
    }

    if (this.boss.active && Math.hypot(this.boss.x - x, this.boss.y - y) <= radius + this.boss.radius) {
      this.damageBoss(damage, false);
    }
  }

  private triggerChainLightning(source: EnemyObj, chainDamage: number, hops: number): void {
    const visited = new Set<number>([source.uid]);
    let curX = source.x;
    let curY = source.y;
    const bolt = this.add.graphics().setDepth(9);
    bolt.lineStyle(2, 0x93c5fd, 0.95);

    for (let h = 0; h < hops; h++) {
      let best: EnemyObj | null = null;
      let bestDist = 140;
      for (const e of this.enemies) {
        if (!e.active || e.koTimer > 0 || visited.has(e.uid)) continue;
        const d = Math.hypot(e.x - curX, e.y - curY);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (!best) break;
      visited.add(best.uid);
      const midX = (curX + best.x) * 0.5 + (Math.random() - 0.5) * 14;
      const midY = (curY + best.y) * 0.5 + (Math.random() - 0.5) * 14;
      bolt.lineBetween(curX, curY, midX, midY);
      bolt.lineBetween(midX, midY, best.x, best.y);
      this.damageEnemy(best, chainDamage, false, 0, 0, false);
      this.spawnParticleBurst(best.x, best.y, 5, 0x60a5fa, 100);
      curX = best.x;
      curY = best.y;
    }

    this.tweens.add({
      targets: bolt,
      alpha: 0,
      duration: 140,
      onComplete: () => bolt.destroy(),
    });
  }

  private damageEnemy(
    e: EnemyObj,
    damage: number,
    isCrit: boolean,
    kbX: number,
    kbY: number,
    applySlow: boolean,
    slowKind: 'toxic' | 'cryo' = 'toxic',
  ): void {
    if (!e.active || e.koTimer > 0 || e.hp <= 0) return;
    const stats = this.getCurrentPlayerStats();
    const isHeavyOrElite = e.defId === 'elite' || e.defId === 'brute';
    let remainingDmg = isHeavyOrElite
      ? Math.round(damage * stats.eliteBossDamageMultiplier)
      : damage;

    // Tactical energy shield absorption (e.g. Elite Tactician)
    let hitShield = false;
    if (e.shieldHp > 0) {
      const absorbed = Math.min(e.shieldHp, remainingDmg);
      e.shieldHp -= absorbed;
      remainingDmg -= absorbed;
      hitShield = true;
      this.spawnParticleBurst(e.x, e.y, 5, 0x38bdf8, 120);
    }

    e.hp -= remainingDmg;
    e.flashTimer = 0.07;
    if (!e.isWindingUp && e.chargeBurstTimer <= 0) {
      e.hurtAnimTimer = 0.14;
    }
    e.vx += kbX * (e.defId === 'brute' ? 0.45 : 1);
    e.vy += kbY * (e.defId === 'brute' ? 0.45 : 1);
    if (applySlow) {
      e.slowTimer = Math.max(e.slowTimer, slowKind === 'cryo' ? 2.6 : 1.8);
      e.slowKind = slowKind;
    }

    this.audio.playHit(isCrit);
    this.spawnParticleBurst(
      e.x,
      e.y,
      isCrit ? 9 : 5,
      hitShield && remainingDmg <= 0
        ? 0x38bdf8
        : isCrit
          ? 0xfacc15
          : slowKind === 'cryo' && applySlow
            ? 0x38bdf8
            : 0x76ff3a,
      110,
    );
    const totalShown = isHeavyOrElite
      ? Math.round(damage * stats.eliteBossDamageMultiplier)
      : damage;
    this.spawnFloatingText(
      e.x,
      e.y - e.radius,
      isCrit ? `${totalShown}!` : `${totalShown}`,
      hitShield && remainingDmg <= 0 ? '#38bdf8' : isCrit ? '#facc15' : '#ffffff',
    );

    if (e.hp <= 0) {
      const wasPrimedExploder = e.defId === 'exploder' && e.isWindingUp;
      const def = ENEMIES[e.defId];
      e.koTimer = 0.3;
      e.hasAttackToken = false;
      e.isWindingUp = false;
      e.chargeBurstTimer = 0;
      e.telegraphGfx.setVisible(false);
      e.hpBarGfx.setVisible(false);
      e.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      e.sprite.play(`anim_enemy_${e.defId}_death`);
      this.spawnDecal('decal_ichor', e.x, e.y, Number(def.color.replace('#', '0x')), 0.65);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
      this.kills += 1;
      if (isCrit) {
        this.waveCritKills += 1;
      }
      this.score += def.scoreValue * (e.isMiniBoss ? 3 : 1);

      if (wasPrimedExploder) {
        const chainR = Math.round((def.explodeRadius ?? 88) * 0.72);
        this.detonateExplosion(e.x, e.y, chainR, Math.round(e.damage * 0.7), true);
      }

      const killHeal = stats.healOnKill + (this.mutantFormTimer > 0 ? 3 : 0);
      if (killHeal > 0 && this.playerHp < stats.maxHp && !this.playerDowned) {
        this.playerHp = Math.min(stats.maxHp, this.playerHp + killHeal);
      }

      this.dropEnemyLoot(e);
    }
  }

  private dropEnemyLoot(e: EnemyObj): void {
    const def = ENEMIES[e.defId];
    const stats = this.getCurrentPlayerStats();
    this.spawnPickup('xp', e.x, e.y, def.xpValue * (e.isMiniBoss ? 2 : 1));
    const scrapDrop = rollEnemyScrapDrop(def, { isMiniBoss: e.isMiniBoss });
    if (scrapDrop.amount > 0) {
      this.spawnPickup('scrap', e.x + 8, e.y - 6, scrapDrop.amount);
      if (scrapDrop.isRareBonus) {
        this.spawnFloatingText(e.x, e.y - 22, 'RARE SALVAGE!', '#fef08a');
      }
    }
    const ammoChance = (e.isMiniBoss ? 0.55 : 0.14) * stats.ammoYieldMultiplier;
    if (Math.random() < ammoChance) {
      this.spawnPickup('ammo', e.x - 10, e.y + 6, 1);
    } else if (Math.random() < (e.isMiniBoss ? 0.35 : 0.08)) {
      this.spawnPickup('medkit', e.x - 10, e.y + 6, e.isMiniBoss ? 30 : 22);
    } else if (Math.random() < (e.isMiniBoss ? 0.45 : 0.055)) {
      this.spawnRandomWeaponDrop(e.x, e.y);
    }
  }

  private spawnRandomWeaponDrop(x: number, y: number): void {
    const unlocked = this.saveSys.getData().unlockedWeapons;
    const candidates = WEAPON_LIST.filter((w) => unlocked.includes(w.id));
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? WEAPONS.shotgun;
    const rarity = rollWeaponRarity(this.wave);
    this.spawnPickup('weapon', x, y, 1, chosen.id, rarity);
  }

  private damageBoss(damage: number, isCrit: boolean): void {
    if (!this.boss.active || this.boss.hp <= 0) return;
    const stats = this.getCurrentPlayerStats();
    const finalDamage = Math.round(damage * stats.eliteBossDamageMultiplier);
    this.boss.hp -= finalDamage;
    this.boss.flashTimer = 0.06;
    if (this.boss.hp < this.boss.maxHp * 0.5 && this.boss.phase === 1) {
      this.boss.phase = 2;
      this.showBanner(`${BOSSES[this.boss.defId].name} ENRAGED!`, 1.8);
      this.addTrauma(0.35);
    }
    this.audio.playHit(true);
    this.spawnParticleBurst(this.boss.x, this.boss.y, 6, isCrit ? 0xfacc15 : 0xf97316, 120);
    if (Math.random() < 0.4 || isCrit) {
      this.spawnFloatingText(
        this.boss.x + (Math.random() - 0.5) * 24,
        this.boss.y - this.boss.radius,
        isCrit ? `${finalDamage}!` : `${finalDamage}`,
        isCrit ? '#facc15' : '#f8fafc',
      );
    }

    if (this.boss.hp <= 0) {
      const def = BOSSES[this.boss.defId];
      this.boss.active = false;
      this.boss.sprite.setVisible(false);
      this.boss.shadow.setVisible(false);
      this.boss.telegraphGfx.setVisible(false);
      this.bossesDefeated += 1;
      this.score += def.scoreValue;
      const baseBossScrap = rollBossScrapReward(def);
      const totalBossScrap = Math.round(baseBossScrap * stats.scrapMultiplier);
      const orbEach = Math.max(2, Math.floor(baseBossScrap * 0.1));
      const directBossScrap = Math.max(0, totalBossScrap - Math.round(orbEach * 3 * stats.scrapMultiplier));
      this.scrapEarned += directBossScrap;
      this.gainXp(def.xpValue);
      this.detonateExplosion(this.boss.x, this.boss.y, 120, 0);
      this.spawnFloatingText(this.boss.x, this.boss.y - 26, `+${totalBossScrap} BOSS SCRAP`, '#fbbf24');
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        this.spawnPickup('scrap', this.boss.x + Math.cos(ang) * 26, this.boss.y + Math.sin(ang) * 26, orbEach);
      }
      this.spawnPickup('medkit', this.boss.x - 16, this.boss.y, 35);
      this.spawnPickup('ammo', this.boss.x + 16, this.boss.y, 1);
      this.spawnRandomWeaponDrop(this.boss.x, this.boss.y + 18);

      // Campaign completion after final boss!
      if (this.mode === 'campaign' && this.boss.defId === 'the_reactor') {
        this.triggerRunEnd(true);
      }
    }
  }

  private damagePlayer(rawAmount: number): void {
    if (this.invulnTimer > 0 || this.isEnding || this.playerDowned) return;
    const stats = this.getCurrentPlayerStats();
    let dmg = Math.max(1, Math.round(rawAmount * (1 - stats.damageMitigation)));

    this.shieldRegenDelay = 4.0;
    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, dmg);
      this.playerShield -= absorbed;
      dmg -= absorbed;
      this.spawnParticleBurst(this.playerX, this.playerY, 8, 0x38bdf8, 120);
    }

    if (dmg > 0) {
      this.playerHp = Math.max(0, this.playerHp - dmg);
      this.waveTookDamage = true;
      this.flashTimer = 0.08;
      this.hurtAnimTimer = 0.16;
      this.spawnFloatingText(this.playerX, this.playerY - 20, `-${dmg}`, '#ef4444');
    }

    this.invulnTimer = 0.55;
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.addTrauma(0.38);
    this.audio.playPlayerHurt();
    this.inputMgr.vibrate(28);

    // Toxic blood mutation retaliation
    if (stats.toxicBloodStacks > 0) {
      this.dealAreaDamage(
        this.playerX,
        this.playerY,
        96,
        18 * stats.toxicBloodStacks,
        0x76ff3a,
        true,
      );
    }

    if (this.playerHp <= 0) {
      const alivePeers = this.getAliveRemotePlayerCount();
      if (this.isCoop() && alivePeers > 0) {
        this.playerDowned = true;
        this.showBanner('DOWNED — SQUADMATES CAN REVIVE YOU', 2.4);
        this.spawnFloatingText(this.playerX, this.playerY - 24, 'DOWNED!', '#ef4444');
      } else {
        this.triggerRunEnd(false);
      }
    }
    this.pushHudSnapshot();
  }

  private triggerRunEnd(victory: boolean, fromNetwork = false): void {
    if (this.isEnding) return;
    this.isEnding = true;
    this.pendingEndVictory = victory;
    this.endBeatTimer = 0.55;
    this.audio.stopMusic();
    this.spawnParticleBurst(
      this.playerX,
      this.playerY,
      24,
      victory ? 0x76ff3a : 0xef4444,
      180,
    );
    if (!victory) {
      this.playerWeaponSprite.setVisible(false);
      this.playerSprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      this.playerSprite.play(`anim_${this.variantId}_death`);
    }
    if (!fromNetwork && this.isCoopHost() && this.mpClient) {
      this.mpClient.send({
        type: 'run:ended',
        victory,
        score: this.score,
        wave: this.wave,
        kills: this.kills,
        scrapEarned: this.scrapEarned,
      });
    }
    this.pushHudSnapshot();
  }

  private finishRunNow(): void {
    if (this.hasFinishedRun) return;
    this.hasFinishedRun = true;

    const bossHpPct = this.boss.active
      ? Math.max(1, Math.round((this.boss.hp / this.boss.maxHp) * 100))
      : undefined;

    const summary = this.saveSys.recordRun({
      victory: this.pendingEndVictory,
      mode: this.mode,
      characterId: this.characterId,
      variantId: this.variantId,
      regionName: REGIONS[this.regionId].name,
      wave: this.wave,
      level: this.level,
      kills: this.kills,
      bossesDefeated: this.bossesDefeated,
      score: this.score,
      scrapEarned: this.scrapEarned,
      elapsedSeconds: this.elapsedSeconds,
      bossHpRemainingPct: bossHpPct,
    });

    this.callbacks.onRunEnded(summary);
  }

  private getEnemyTargetPoints(): AiTargetPoint[] {
    const targets: AiTargetPoint[] = [];
    if (!this.playerDowned && this.stealthTimer <= 0) {
      targets.push({ id: 'local', x: this.playerX, y: this.playerY, weight: 1 });
    }
    for (const rp of this.remotePlayers.values()) {
      if (rp.connected && !rp.down) {
        targets.push({ id: rp.id, x: rp.x, y: rp.y, weight: 1 });
      }
    }
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      if (t.active) {
        targets.push({ id: `turret_${i}`, x: t.x, y: t.y, weight: 1.8 });
      }
    }
    return targets;
  }

  private damageTargetAt(x: number, y: number, radius: number, amount: number): void {
    if (!this.playerDowned && Math.hypot(this.playerX - x, this.playerY - y) <= radius) {
      this.damagePlayer(amount);
    }
  }

  private updateEnemies(dt: number): void {
    let activeAttackTokens = this.enemies.filter((e) => e.active && e.hasAttackToken).length;
    const maxTokens = 5;

    const targets = this.getEnemyTargetPoints();
    const neighbors: SeparationNeighbor[] = [];
    for (const other of this.enemies) {
      if (other.active && other.koTimer <= 0) {
        neighbors.push({ uid: other.uid, x: other.x, y: other.y, radius: other.radius });
      }
    }

    for (const e of this.enemies) {
      if (!e.active) continue;

      if (e.koTimer > 0) {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.85;
        e.vy *= 0.85;
        e.hpBarGfx.setVisible(false);
        e.sprite.setPosition(e.x, e.y).setAlpha(Math.max(0.15, e.koTimer / 0.3));
        e.shadow.setPosition(e.x, e.y + e.radius * 0.72).setAlpha(Math.max(0, e.koTimer / 0.3));
        if (e.koTimer <= 0) {
          e.active = false;
          e.sprite.setVisible(false);
          e.shadow.setVisible(false);
        }
        continue;
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.attackAnimTimer > 0) e.attackAnimTimer -= dt;
      if (e.hurtAnimTimer > 0) e.hurtAnimTimer -= dt;
      if (e.evadeCooldown > 0) e.evadeCooldown -= dt;
      if (e.evadeTimer > 0) e.evadeTimer -= dt;
      if (e.rallyTimer > 0) e.rallyTimer -= dt;
      if (e.shieldCooldown > 0) e.shieldCooldown -= dt;
      if (e.rallyPulseCooldown > 0) e.rallyPulseCooldown -= dt;

      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        e.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      } else if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        e.sprite
          .setTintMode(Phaser.TintModes.MULTIPLY)
          .setTint(e.slowKind === 'cryo' ? 0x38bdf8 : 0x76ff3a);
      } else if (e.rallyTimer > 0) {
        e.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xfef08a);
      } else {
        e.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }

      const def = ENEMIES[e.defId];
      const chosenTarget = selectBestTarget(e.x, e.y, targets);
      const tx = chosenTarget ? chosenTarget.x : this.playerX;
      const ty = chosenTarget ? chosenTarget.y : this.playerY;
      const stealthedOnly = targets.length === 0;

      // Elite Tactician shield recharge & pack rally pulse
      if (def.id === 'elite') {
        if (e.shieldHp <= 0 && e.shieldCooldown <= 0 && e.maxShieldHp > 0) {
          e.shieldHp = Math.round(e.maxShieldHp * 0.65);
          e.shieldCooldown = 9.0;
          this.spawnParticleBurst(e.x, e.y, 8, 0x38bdf8, 110);
        }
        if (e.rallyPulseCooldown <= 0 && !e.isWindingUp) {
          e.rallyPulseCooldown = 7.5;
          let rallied = 0;
          for (const ally of this.enemies) {
            if (!ally.active || ally.koTimer > 0 || ally.uid === e.uid) continue;
            if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 210) {
              ally.rallyTimer = 3.2;
              rallied += 1;
            }
          }
          if (rallied > 0) {
            e.attackAnimTimer = 0.24;
            const ring = this.add.circle(e.x, e.y, 190, 0xc084fc, 0.08).setStrokeStyle(2, 0xc084fc, 0.75).setDepth(4);
            this.tweens.add({
              targets: ring,
              alpha: 0,
              scale: 1.08,
              duration: 320,
              onComplete: () => ring.destroy(),
            });
          }
        }
      }

      // Brute charging shoulder slam burst
      if (e.chargeBurstTimer > 0) {
        e.chargeBurstTimer -= dt;
        const chargeSpd = e.speed * 3.15 * (e.slowTimer > 0 ? 0.65 : 1);
        e.x += e.chargeDirX * chargeSpd * dt;
        e.y += e.chargeDirY * chargeSpd * dt;
        const resolved = this.resolveCircleObstacles(e.x, e.y, e.radius);
        e.x = resolved.x;
        e.y = resolved.y;
        if (Math.random() < 0.6) {
          this.spawnParticleBurst(e.x, e.y, 2, 0xf97316, 70);
        }
        if (!e.chargeHitDone && Math.hypot(tx - e.x, ty - e.y) <= e.radius + 22) {
          e.chargeHitDone = true;
          this.damageTargetAt(e.x, e.y, e.radius + 26, e.damage);
          this.addTrauma(0.24);
        }
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_attack`, e.chargeDirX < 0);
        e.sprite.setPosition(e.x, e.y);
        e.shadow.setPosition(e.x, e.y + e.radius * 0.72);
        this.drawEnemyStatusOverlays(e, def);
        continue;
      }

      // Telegraph windup resolution
      if (e.isWindingUp) {
        e.windupTimer -= dt;
        this.drawEnemyTelegraph(e, def);
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_windup`, e.chargeTargetX < e.x);
        if (e.windupTimer <= 0) {
          e.isWindingUp = false;
          e.hasAttackToken = false;
          e.telegraphGfx.setVisible(false);
          e.attackCooldown = def.attackCooldown;
          this.executeEnemyAttack(e, def, tx, ty);
        }
        e.sprite.setPosition(e.x, e.y);
        e.shadow.setPosition(e.x, e.y + e.radius * 0.72);
        this.drawEnemyStatusOverlays(e, def);
        continue;
      }

      const steer = computeEnemyAiStep({
        uid: e.uid,
        policy: def.policy,
        x: e.x,
        y: e.y,
        speed: e.speed,
        targetX: tx,
        targetY: ty,
        elapsedSeconds: this.elapsedSeconds,
        strafeDir: e.strafeDir,
        slowTimer: e.slowTimer,
        rallyTimer: e.rallyTimer,
        stealthedTarget: stealthedOnly,
        evadeTimer: e.evadeTimer,
        evadeDirX: e.evadeDirX,
        evadeDirY: e.evadeDirY,
      });

      // Scavenger lateral sidestep evade burst when closing or targeted
      if (
        def.policy === 'flanker' &&
        e.evadeCooldown <= 0 &&
        e.evadeTimer <= 0 &&
        steer.dist > 95 &&
        steer.dist < 270 &&
        !stealthedOnly
      ) {
        e.evadeTimer = 0.22;
        e.evadeCooldown = 3.2;
        e.evadeDirX = -steer.ny * e.strafeDir;
        e.evadeDirY = steer.nx * e.strafeDir;
        e.strafeDir = -e.strafeDir;
        this.spawnParticleBurst(e.x, e.y, 4, 0xfbbf24, 90);
      }

      const avoided = applyWallSlideAndSeparation(
        e.uid,
        e.x,
        e.y,
        e.radius,
        steer.desiredVx,
        steer.desiredVy,
        e.strafeDir,
        neighbors,
        (px, py) => this.pointHitsWall(px, py),
      );
      if (avoided.reverseStrafe) {
        e.strafeDir = -e.strafeDir;
      }

      e.vx = e.vx * 0.78 + avoided.vx * 0.22;
      e.vy = e.vy * 0.78 + avoided.vy * 0.22;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      const resolved = this.resolveCircleObstacles(e.x, e.y, e.radius);
      e.x = resolved.x;
      e.y = resolved.y;
      e.facingLeft = steer.facingLeft;
      e.sprite.setPosition(e.x, e.y);
      e.shadow.setPosition(e.x, e.y + e.radius * 0.72);

      const moveSpeedMag = Math.hypot(e.vx, e.vy);
      if (e.attackAnimTimer > 0) {
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_attack`, e.facingLeft);
      } else if (e.hurtAnimTimer > 0) {
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_hurt`, e.facingLeft);
      } else if (moveSpeedMag < 10) {
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_idle`, e.facingLeft);
      } else {
        this.playEnemyAnim(e, `anim_enemy_${e.defId}_move`, e.facingLeft);
      }

      this.drawEnemyStatusOverlays(e, def);

      // Start attack windup if in range & token available
      if (!stealthedOnly && e.attackCooldown <= 0 && steer.dist <= def.attackRange) {
        if (def.policy === 'kamikaze' || activeAttackTokens < maxTokens) {
          e.isWindingUp = true;
          e.windupDuration = def.windupTime;
          e.windupTimer = def.windupTime;
          e.hasAttackToken = true;
          e.chargeTargetX = tx;
          e.chargeTargetY = ty;
          activeAttackTokens += 1;
        }
      }

      // Direct melee contact for crawlers/brutes
      if (
        !stealthedOnly &&
        steer.dist <= e.radius + 11 &&
        e.attackCooldown <= 0 &&
        !def.projectileSpeed &&
        def.policy !== 'kamikaze'
      ) {
        this.damageTargetAt(e.x, e.y, e.radius + 16, e.damage);
        e.attackCooldown = def.attackCooldown;
        e.attackAnimTimer = 0.2;
      }
    }
  }

  private playEnemyAnim(e: EnemyObj, animKey: string, facingLeft: boolean): void {
    e.sprite.setFlipX(facingLeft);
    if (e.lastAnimKey !== animKey) {
      e.sprite.play(animKey, true);
      e.lastAnimKey = animKey;
    }
  }

  private drawEnemyStatusOverlays(e: EnemyObj, def: typeof ENEMIES[EnemyId]): void {
    const g = e.hpBarGfx;
    const showBar =
      e.isMiniBoss ||
      e.hp < e.maxHp ||
      e.shieldHp > 0 ||
      def.id === 'elite' ||
      def.id === 'brute' ||
      e.rallyTimer > 0;
    if (!showBar) {
      g.setVisible(false);
      return;
    }
    g.clear().setVisible(true);

    if (e.isMiniBoss) {
      g.lineStyle(2, 0xfbbf24, 0.85);
      g.strokeCircle(e.x, e.y, e.radius + 7);
    } else if (e.shieldHp > 0) {
      g.lineStyle(2, 0x38bdf8, 0.72);
      g.strokeCircle(e.x, e.y, e.radius + 5);
    } else if (e.rallyTimer > 0) {
      g.lineStyle(1.5, 0xfacc15, 0.58);
      g.strokeCircle(e.x, e.y, e.radius + 4);
    }

    if (e.isMiniBoss || e.hp < e.maxHp || e.shieldHp > 0) {
      const barW = Math.max(24, e.radius * 1.9);
      const barX = e.x - barW * 0.5;
      const barY = e.y - e.radius - 10;
      g.fillStyle(0x090b0c, 0.85);
      g.fillRect(barX - 1, barY - 1, barW + 2, e.maxShieldHp > 0 ? 7 : 5);
      const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      g.fillStyle(
        e.isMiniBoss
          ? 0xfbbf24
          : def.id === 'elite'
            ? 0xc084fc
            : def.id === 'brute'
              ? 0xf97316
              : 0xef4444,
        1,
      );
      g.fillRect(barX, barY, barW * hpRatio, 3);
      if (e.maxShieldHp > 0 && e.shieldHp > 0) {
        const shRatio = Math.max(0, Math.min(1, e.shieldHp / e.maxShieldHp));
        g.fillStyle(0x38bdf8, 1);
        g.fillRect(barX, barY + 3, barW * shRatio, 2);
      }
    }
  }

  private drawEnemyTelegraph(e: EnemyObj, def: typeof ENEMIES[EnemyId]): void {
    e.telegraphGfx.clear().setVisible(true);
    const progress = 1 - Math.max(0, e.windupTimer / Math.max(0.05, e.windupDuration));
    if (def.policy === 'kamikaze') {
      const r = def.explodeRadius ?? 88;
      e.telegraphGfx.lineStyle(2, 0xef4444, 0.9);
      e.telegraphGfx.fillStyle(0xef4444, 0.14 + progress * 0.24);
      e.telegraphGfx.fillCircle(e.x, e.y, r * (0.4 + progress * 0.6));
      e.telegraphGfx.strokeCircle(e.x, e.y, r);
    } else if (def.policy === 'juggernaut') {
      const ang = Math.atan2(e.chargeTargetY - e.y, e.chargeTargetX - e.x);
      const endX = e.x + Math.cos(ang) * 145;
      const endY = e.y + Math.sin(ang) * 145;
      e.telegraphGfx.lineStyle(12, 0xf97316, 0.28 + progress * 0.32);
      e.telegraphGfx.lineBetween(e.x, e.y, endX, endY);
      e.telegraphGfx.lineStyle(2, 0xfef08a, 0.85);
      e.telegraphGfx.strokeCircle(e.x, e.y, e.radius + 10);
    } else if (def.projectileSpeed) {
      e.telegraphGfx.lineStyle(1.5, def.id === 'spitter' ? 0x76ff3a : 0xfacc15, 0.45 + progress * 0.45);
      e.telegraphGfx.lineBetween(e.x, e.y, e.chargeTargetX, e.chargeTargetY);
    } else {
      e.telegraphGfx.lineStyle(2, 0xf97316, 0.85);
      e.telegraphGfx.strokeCircle(e.x, e.y, e.radius + 14);
    }
  }

  private executeEnemyAttack(
    e: EnemyObj,
    def: typeof ENEMIES[EnemyId],
    tx = this.playerX,
    ty = this.playerY,
  ): void {
    e.attackAnimTimer = 0.24;
    const dist = Math.hypot(tx - e.x, ty - e.y);

    if (def.policy === 'kamikaze') {
      const r = def.explodeRadius ?? 88;
      this.detonateExplosion(e.x, e.y, r, e.damage, true);
      e.active = false;
      e.sprite.setVisible(false);
      e.shadow.setVisible(false);
      e.hpBarGfx.setVisible(false);
      return;
    }

    if (def.policy === 'juggernaut') {
      const ang = Math.atan2(e.chargeTargetY - e.y, e.chargeTargetX - e.x);
      e.chargeDirX = Math.cos(ang);
      e.chargeDirY = Math.sin(ang);
      e.chargeBurstTimer = 0.26;
      e.chargeHitDone = false;
      this.spawnParticleBurst(e.x, e.y, 10, 0xf97316, 130);
      return;
    }

    if (def.projectileSpeed) {
      const baseAngle = Math.atan2(ty - e.y, tx - e.x);
      const offsets =
        def.id === 'elite'
          ? [-0.22, 0, 0.22]
          : def.id === 'scavenger'
            ? [-0.1, 0.1]
            : def.id === 'drone'
              ? [-0.07, 0.07]
              : [0];
      for (const offset of offsets) {
        const a = baseAngle + offset;
        this.spawnProjectile({
          fromPlayer: false,
          x: e.x,
          y: e.y,
          vx: Math.cos(a) * def.projectileSpeed,
          vy: Math.sin(a) * def.projectileSpeed,
          damage: e.damage,
          isCrit: false,
          knockback: 0,
          rangeLeft: 500,
          piercingLeft: 0,
          explosiveRadius: 0,
          blastRatio: 0,
          isToxic: def.id === 'spitter',
          isFlame: false,
          texture: def.id === 'spitter' ? 'proj_toxic' : 'proj_enemy',
          angle: a,
        });
      }
      return;
    }

    // Melee lunge / slam
    if (dist <= def.attackRange + 26) {
      this.damageTargetAt(e.x, e.y, def.attackRange + 28, e.damage);
    }
  }

  private spawnBoss(bossId: BossId): void {
    const def = BOSSES[bossId];
    const spawnPt =
      this.layout.enemySpawns[Math.floor(Math.random() * this.layout.enemySpawns.length)] ??
      this.layout.portalPoint;

    this.boss.active = true;
    this.boss.defId = bossId;
    this.boss.x = spawnPt.x;
    this.boss.y = spawnPt.y;
    this.boss.vx = 0;
    this.boss.vy = 0;
    this.boss.maxHp = Math.round(def.maxHp * (1 + Math.floor((this.wave - 1) / 3) * 0.35));
    this.boss.hp = this.boss.maxHp;
    this.boss.radius = def.radius;
    this.boss.phase = 1;
    this.boss.actionTimer = 1.6;
    this.boss.telegraphTimer = 0;
    this.boss.pendingPattern = null;
    this.boss.flashTimer = 0;
    this.boss.sprite
      .setTexture(`sheet_boss_${bossId}`, 0)
      .setPosition(spawnPt.x, spawnPt.y)
      .setVisible(true)
      .clearTint();
    this.boss.sprite.play(`anim_boss_${bossId}_move`);
    this.boss.shadow.setPosition(spawnPt.x, spawnPt.y + def.radius * 0.75).setVisible(true);
    this.boss.telegraphGfx.clear().setVisible(false);
  }

  private updateBoss(dt: number): void {
    if (!this.boss.active) return;
    const def = BOSSES[this.boss.defId];

    if (this.boss.flashTimer > 0) {
      this.boss.flashTimer -= dt;
      this.boss.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    } else {
      this.boss.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    }

    const dx = this.playerX - this.boss.x;
    const dy = this.playerY - this.boss.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    if (this.boss.pendingPattern) {
      this.boss.telegraphTimer -= dt;
      this.drawBossTelegraph();
      this.boss.sprite.play(`anim_boss_${this.boss.defId}_windup`, true);
      if (this.boss.telegraphTimer <= 0) {
        this.executeBossPattern();
        this.boss.pendingPattern = null;
        this.boss.telegraphGfx.setVisible(false);
        this.boss.actionTimer = this.boss.phase === 2 ? 1.55 : 2.15;
      }
      this.boss.sprite.setPosition(this.boss.x, this.boss.y);
      this.boss.shadow.setPosition(this.boss.x, this.boss.y + this.boss.radius * 0.75);
      return;
    }

    // Move steadily toward player
    const speed = def.speed * (this.boss.phase === 2 ? 1.2 : 1);
    this.boss.x += nx * speed * dt;
    this.boss.y += ny * speed * dt;
    const resolved = this.resolveCircleObstacles(this.boss.x, this.boss.y, this.boss.radius);
    this.boss.x = resolved.x;
    this.boss.y = resolved.y;
    this.boss.sprite.setPosition(this.boss.x, this.boss.y).setFlipX(nx < 0);
    this.boss.sprite.play(`anim_boss_${this.boss.defId}_move`, true);
    this.boss.shadow.setPosition(this.boss.x, this.boss.y + this.boss.radius * 0.75);

    if (dist <= this.boss.radius + 12) {
      this.damagePlayer(def.contactDamage);
    }

    this.boss.actionTimer -= dt;
    if (this.boss.actionTimer <= 0) {
      this.chooseBossPattern();
    }
  }

  private chooseBossPattern(): void {
    const id = this.boss.defId;
    this.boss.targetX = this.playerX;
    this.boss.targetY = this.playerY;

    if (id === 'the_warden') {
      const dist = Math.hypot(this.playerX - this.boss.x, this.playerY - this.boss.y);
      this.boss.pendingPattern = dist < 140 ? 'shockwave' : 'charge';
      this.boss.telegraphTimer = 0.65;
    } else if (id === 'toxic_queen') {
      this.boss.pendingPattern = Math.random() < 0.45 ? 'summon' : 'radial';
      this.boss.telegraphTimer = 0.6;
    } else if (id === 'iron_titan') {
      this.boss.pendingPattern = Math.random() < 0.5 ? 'laser' : 'radial';
      this.boss.telegraphTimer = 0.72;
    } else {
      const r = Math.random();
      this.boss.pendingPattern = r < 0.35 ? 'shockwave' : r < 0.7 ? 'radial' : 'summon';
      this.boss.telegraphTimer = 0.58;
    }
  }

  private drawBossTelegraph(): void {
    const g = this.boss.telegraphGfx;
    g.clear().setVisible(true);
    const pat = this.boss.pendingPattern;
    if (pat === 'shockwave') {
      g.lineStyle(3, 0xf59e0b, 0.9);
      g.fillStyle(0xf59e0b, 0.16);
      g.fillCircle(this.boss.x, this.boss.y, 150);
      g.strokeCircle(this.boss.x, this.boss.y, 150);
    } else if (pat === 'charge' || pat === 'laser') {
      const color = pat === 'laser' ? 0xef4444 : 0xf59e0b;
      g.lineStyle(pat === 'laser' ? 8 : 4, color, 0.55);
      g.lineBetween(this.boss.x, this.boss.y, this.boss.targetX, this.boss.targetY);
    } else {
      g.lineStyle(3, 0x76ff3a, 0.85);
      g.strokeCircle(this.boss.x, this.boss.y, this.boss.radius + 16);
    }
  }

  private executeBossPattern(): void {
    const pat = this.boss.pendingPattern;
    if (pat === 'shockwave') {
      this.audio.playExplosion();
      this.addTrauma(0.45);
      this.spawnParticleBurst(this.boss.x, this.boss.y, 24, 0xf59e0b, 220);
      if (Math.hypot(this.playerX - this.boss.x, this.playerY - this.boss.y) <= 155) {
        this.damagePlayer(28);
      }
    } else if (pat === 'charge') {
      const a = Math.atan2(this.boss.targetY - this.boss.y, this.boss.targetX - this.boss.x);
      this.boss.x += Math.cos(a) * 140;
      this.boss.y += Math.sin(a) * 140;
      const resolved = this.resolveCircleObstacles(this.boss.x, this.boss.y, this.boss.radius);
      this.boss.x = resolved.x;
      this.boss.y = resolved.y;
      if (Math.hypot(this.playerX - this.boss.x, this.playerY - this.boss.y) <= this.boss.radius + 22) {
        this.damagePlayer(26);
      }
    } else if (pat === 'radial') {
      const count = this.boss.phase === 2 ? 14 : 10;
      const base = Math.atan2(this.playerY - this.boss.y, this.playerX - this.boss.x);
      for (let i = 0; i < count; i++) {
        const a = base + (i / count) * Math.PI * 2;
        this.spawnProjectile({
          fromPlayer: false,
          x: this.boss.x,
          y: this.boss.y,
          vx: Math.cos(a) * 285,
          vy: Math.sin(a) * 285,
          damage: 18,
          isCrit: false,
          knockback: 0,
          rangeLeft: 620,
          piercingLeft: 0,
          explosiveRadius: 0,
          blastRatio: 0,
          isToxic: this.boss.defId === 'toxic_queen',
          isFlame: false,
          texture: this.boss.defId === 'toxic_queen' ? 'proj_toxic' : 'proj_enemy',
          angle: a,
        });
      }
    } else if (pat === 'laser') {
      const a = Math.atan2(this.boss.targetY - this.boss.y, this.boss.targetX - this.boss.x);
      for (let i = 0; i < 6; i++) {
        const spread = (i - 2.5) * 0.06;
        this.spawnProjectile({
          fromPlayer: false,
          x: this.boss.x,
          y: this.boss.y,
          vx: Math.cos(a + spread) * 440,
          vy: Math.sin(a + spread) * 440,
          damage: 20,
          isCrit: false,
          knockback: 0,
          rangeLeft: 680,
          piercingLeft: 0,
          explosiveRadius: 0,
          blastRatio: 0,
          isToxic: false,
          isFlame: false,
          texture: 'proj_enemy',
          angle: a + spread,
        });
      }
      this.audio.playShot('energy_cannon');
    } else if (pat === 'summon') {
      const spawnId: EnemyId = this.boss.defId === 'the_reactor' ? 'drone' : 'crawler';
      this.spawnEnemy(spawnId, this.boss.x - 40, this.boss.y + 30);
      this.spawnEnemy(spawnId, this.boss.x + 40, this.boss.y + 30);
    }
  }

  private spawnEnemy(defId: EnemyId, x?: number, y?: number, isMiniBoss = false): void {
    const slot = this.enemies.find((e) => !e.active);
    if (!slot) return;
    const def = ENEMIES[defId];
    const cfg = getWaveConfig(this.wave, this.mode);

    let sx = x;
    let sy = y;
    if (sx === undefined || sy === undefined) {
      const candidates = this.layout.enemySpawns.filter(
        (sp) => Math.hypot(sp.x - this.playerX, sp.y - this.playerY) >= 240,
      );
      const chosen =
        candidates[Math.floor(Math.random() * candidates.length)] ??
        this.layout.enemySpawns[0] ??
        this.layout.portalPoint;
      sx = chosen.x;
      sy = chosen.y;
    }

    slot.active = true;
    slot.isMiniBoss = isMiniBoss;
    slot.defId = defId;
    slot.x = sx;
    slot.y = sy;
    slot.vx = 0;
    slot.vy = 0;
    slot.maxHp = Math.round(def.maxHp * cfg.hpScale * (isMiniBoss ? 2.25 : 1));
    slot.hp = slot.maxHp;
    slot.maxShieldHp = defId === 'elite' ? Math.round(slot.maxHp * 0.35) : isMiniBoss ? Math.round(slot.maxHp * 0.25) : 0;
    slot.shieldHp = slot.maxShieldHp;
    slot.shieldCooldown = 0;
    slot.speed = def.speed * cfg.speedScale * (isMiniBoss ? 1.08 : 1);
    slot.damage = Math.round(def.damage * (isMiniBoss ? 1.25 : 1));
    slot.radius = Math.round(def.radius * (isMiniBoss ? 1.22 : 1));
    slot.attackCooldown = 0.4 + Math.random() * 0.5;
    slot.windupTimer = 0;
    slot.windupDuration = def.windupTime;
    slot.isWindingUp = false;
    slot.hasAttackToken = false;
    slot.flashTimer = 0;
    slot.attackAnimTimer = 0;
    slot.hurtAnimTimer = 0;
    slot.chargeBurstTimer = 0;
    slot.chargeDirX = 1;
    slot.chargeDirY = 0;
    slot.chargeHitDone = false;
    slot.evadeCooldown = 1.0 + Math.random() * 1.5;
    slot.evadeTimer = 0;
    slot.evadeDirX = 0;
    slot.evadeDirY = 0;
    slot.rallyTimer = 0;
    slot.rallyPulseCooldown = 2.0 + Math.random() * 2.5;
    slot.slowTimer = 0;
    slot.slowKind = 'toxic';
    slot.koTimer = 0;
    slot.strafeDir = Math.random() < 0.5 ? 1 : -1;
    slot.facingLeft = false;
    slot.lastAnimKey = '';
    slot.sprite
      .setTexture(`sheet_enemy_${defId}`, 0)
      .setPosition(sx, sy)
      .setScale(isMiniBoss ? 1.26 : 1)
      .setAlpha(1)
      .clearTint()
      .setVisible(true);
    slot.sprite.play(`anim_enemy_${defId}_move`);
    slot.lastAnimKey = `anim_enemy_${defId}_move`;
    slot.shadow
      .setPosition(sx, sy + slot.radius * 0.72)
      .setScale(slot.radius > 17 ? 1.45 : 0.9)
      .setAlpha(0.9)
      .setVisible(true);
    slot.telegraphGfx.clear().setVisible(false);
    slot.hpBarGfx.clear().setVisible(false);
    if (isMiniBoss) {
      this.spawnFloatingText(sx, sy - 26, 'CHAMPION!', '#fbbf24');
    }
  }

  private updateWaveAndPortal(dt: number): void {
    const cfg = getWaveConfig(this.wave, this.mode);
    const activeEnemyCount = this.enemies.filter((e) => e.active).length;

    if (this.waveEnemiesToSpawn > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0 && activeEnemyCount < cfg.maxConcurrent) {
        const pool = cfg.enemyPool;
        const spawnChampion =
          !this.miniBossSpawnedInWave &&
          !cfg.isBossWave &&
          this.wave >= 2 &&
          this.waveEnemiesToSpawn === 1;
        const heavyPool = pool.filter((id) => id === 'brute' || id === 'elite');
        const chosen =
          spawnChampion && heavyPool.length > 0
            ? heavyPool[Math.floor(Math.random() * heavyPool.length)]
            : pool[Math.floor(Math.random() * pool.length)];
        if (spawnChampion) this.miniBossSpawnedInWave = true;
        this.spawnEnemy(chosen, undefined, undefined, spawnChampion);
        this.waveEnemiesToSpawn -= 1;
        this.waveSpawnTimer = cfg.spawnInterval;
      }
      return;
    }

    if (activeEnemyCount === 0 && !this.boss.active) {
      if (!this.waveRewardGranted) {
        this.waveRewardGranted = true;
        const stats = this.getCurrentPlayerStats();
        const noDamage = !this.waveTookDamage;
        const efficientClear = this.waveElapsedSeconds <= (cfg.isBossWave ? 55 : 28);
        const challengeCompleted =
          this.waveChallengeType === 'no_damage'
            ? noDamage
            : this.waveChallengeType === 'speed_clear'
              ? this.waveElapsedSeconds <= 28
              : this.waveChallengeType === 'stash_hunter'
                ? this.waveStashesOpened >= 1
                : this.waveCritKills >= (cfg.isBossWave ? 3 : 4);
        const breakdown = calculateWaveScrapBreakdown(this.wave, stats.scrapMultiplier, {
          noDamage: noDamage && this.waveChallengeType !== 'no_damage',
          efficientClear: efficientClear && this.waveChallengeType !== 'speed_clear',
          challengeCompleted,
        });
        this.scrapEarned += breakdown.total;
        this.score += breakdown.total * 5;
        const tags: string[] = [];
        if (breakdown.noDamage > 0) tags.push('FLAWLESS');
        if (breakdown.efficient > 0) tags.push('FAST');
        if (breakdown.challenge > 0) tags.push('OBJECTIVE');
        const tagText = tags.length > 0 ? ` (${tags.join(' · ')})` : '';
        this.spawnFloatingText(
          this.playerX,
          this.playerY - 30,
          `+${breakdown.total} WAVE SCRAP${tagText}`,
          breakdown.noDamage > 0 ? '#76ff3a' : '#fbbf24',
        );
        this.pushHudSnapshot();
      }

      this.waveClearDelay += dt;

      if (!this.endOfWaveMutationResolved && this.pendingMutations > 0 && this.waveClearDelay >= 0.65) {
        if (this.presentNextPendingMutation()) {
          return;
        }
        this.endOfWaveMutationResolved = true;
      }

      if (this.pendingMutations > 0) {
        return;
      }

      // In co-op, wait until all connected squadmates finish choosing mutations
      if (this.isCoop() && this.mpRoom && this.mpRoom.waitingMutationIds.length > 0) {
        this.coopWaitingMutation = true;
        return;
      }
      this.coopWaitingMutation = false;

      const nextCfg = getWaveConfig(this.wave + 1, this.mode);
      if (nextCfg.regionId !== this.regionId) {
        if (!this.portalActive) {
          this.portalActive = true;
          this.portalSprite.setVisible(true);
          this.portalLight.setVisible(true);
          this.showBanner('SECTOR CLEAR — ENTER EXIT PORTAL', 3.0);
        }
        const playerNearPortal =
          Math.hypot(this.playerX - this.layout.portalPoint.x, this.playerY - this.layout.portalPoint.y) <= 34 ||
          Array.from(this.remotePlayers.values()).some(
            (rp) => rp.connected && !rp.down && Math.hypot(rp.x - this.layout.portalPoint.x, rp.y - this.layout.portalPoint.y) <= 34,
          );
        if (playerNearPortal) {
          this.waveClearDelay = 0;
          this.startWave(this.wave + 1);
        }
      } else if (this.waveClearDelay >= 1.35) {
        this.waveClearDelay = 0;
        this.startWave(this.wave + 1);
      }
    }
  }

  private spawnPickup(
    kind: PickupObj['kind'],
    x: number,
    y: number,
    value: number,
    weaponId?: WeaponId,
    rarity?: WeaponRarity,
  ): void {
    const slot = this.pickups.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.value = value;
    slot.weaponId = weaponId;
    slot.rarity = rarity;
    slot.ttl = 26;

    if (kind === 'weapon' && weaponId) {
      slot.sprite.anims.stop();
      slot.sprite.setTexture(`weapon_${weaponId}`);
      const rColor = rarity ? Number(RARITY_MULTIPLIERS[rarity].color.replace('#', '0x')) : 0xfacc15;
      slot.glow.setTexture('fx_light_white').setTint(rColor).setScale(0.72).setAlpha(0.62);
    } else {
      const sheet =
        kind === 'medkit'
          ? 'sheet_pickup_medkit'
          : kind === 'ammo'
            ? 'sheet_pickup_ammo'
            : kind === 'scrap'
              ? 'sheet_pickup_scrap'
              : 'sheet_pickup_xp';
      const glowTex =
        kind === 'medkit'
          ? 'fx_light_red'
          : kind === 'ammo'
            ? 'fx_light_cyan'
            : kind === 'scrap'
              ? 'fx_light_amber'
              : 'fx_light_green';
      slot.sprite.setTexture(sheet, 0);
      slot.sprite.play(`anim_pickup_${kind}`);
      slot.glow.setTexture(glowTex).setTint(0xffffff).setScale(0.45).setAlpha(0.45);
    }

    slot.sprite.setPosition(x, y).setVisible(true);
    slot.shadow.setPosition(x, y + 8).setVisible(true);
    slot.glow.setPosition(x, y).setVisible(true);
    slot.label?.destroy();
    slot.label = undefined;
    if (kind === 'weapon' && weaponId && rarity) {
      slot.label = this.add
        .text(x, y - 18, `${RARITY_MULTIPLIERS[rarity].label} ${WEAPONS[weaponId].name}`, {
          fontFamily: 'IBM Plex Mono, monospace',
          fontSize: '10px',
          color: RARITY_MULTIPLIERS[rarity].color,
          stroke: '#090b0c',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(10);
    }
  }

  private updatePickups(dt: number): void {
    const stats = this.getCurrentPlayerStats();
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      pk.ttl -= dt;
      if (pk.ttl <= 0) {
        pk.active = false;
        pk.sprite.setVisible(false);
        pk.shadow.setVisible(false);
        pk.glow.setVisible(false);
        pk.label?.destroy();
        pk.label = undefined;
        continue;
      }

      const dx = this.playerX - pk.x;
      const dy = this.playerY - pk.y;
      const dist = Math.hypot(dx, dy);

      if (pk.kind !== 'weapon' && dist < stats.magnetRadius) {
        const pull = 280 * dt;
        pk.x += (dx / Math.max(1, dist)) * pull;
        pk.y += (dy / Math.max(1, dist)) * pull;
      }

      const bob = Math.sin(this.elapsedSeconds * 4.6 + pk.bobPhase) * 2.4;
      pk.sprite.setPosition(pk.x, pk.y + bob);
      pk.shadow.setPosition(pk.x, pk.y + 8);
      pk.glow
        .setPosition(pk.x, pk.y + bob)
        .setAlpha((pk.kind === 'weapon' ? 0.58 : 0.36) + Math.sin(this.elapsedSeconds * 5.2 + pk.bobPhase) * 0.14);
      if (pk.label) {
        pk.label.setPosition(pk.x, pk.y - 18 + bob);
      }

      if (dist <= 22 && !this.playerDowned) {
        if (this.isCoopGuest() && this.mpClient) {
          this.mpClient.send({ type: 'pickup:collect', payload: { pickupId: pk.uid } });
          pk.active = false;
          pk.sprite.setVisible(false);
          pk.shadow.setVisible(false);
          pk.glow.setVisible(false);
          pk.label?.destroy();
          pk.label = undefined;
        } else {
          this.collectPickup(pk);
        }
      }
    }
  }

  private collectPickup(pk: PickupObj): void {
    const stats = this.getCurrentPlayerStats();
    this.audio.playPickup();

    if (pk.kind === 'xp') {
      this.gainXp(pk.value);
    } else if (pk.kind === 'scrap') {
      const gained = Math.max(1, Math.round(pk.value * stats.scrapMultiplier));
      this.scrapEarned += gained;
      this.score += gained * 5;
      this.spawnFloatingText(pk.x, pk.y - 10, `+${gained} SCRAP`, '#f59e0b');
    } else if (pk.kind === 'medkit') {
      this.playerHp = Math.min(stats.maxHp, this.playerHp + pk.value);
      this.spawnFloatingText(pk.x, pk.y - 10, `+${pk.value} HP`, '#4ade80');
    } else if (pk.kind === 'ammo') {
      for (const w of this.weaponSlots) {
        if (!w) continue;
        const def = WEAPONS[w.defId];
        const add = Math.round(def.magSize * 1.5 * stats.ammoYieldMultiplier);
        const cap = Math.round(def.reserveMax * stats.reserveBonusRatio);
        w.reserveAmmo = Math.min(cap, w.reserveAmmo + add);
      }
      this.spawnFloatingText(pk.x, pk.y - 10, '+AMMO', '#38bdf8');
    } else if (pk.kind === 'weapon' && pk.weaponId && pk.rarity) {
      this.equipPickedWeapon(pk.weaponId, pk.rarity);
    }

    pk.active = false;
    pk.sprite.setVisible(false);
    pk.shadow.setVisible(false);
    pk.glow.setVisible(false);
    pk.label?.destroy();
    pk.label = undefined;
    this.pushHudSnapshot();
  }

  private equipPickedWeapon(weaponId: WeaponId, rarity: WeaponRarity): void {
    const def = WEAPONS[weaponId];
    const stats = this.getCurrentPlayerStats();
    const newInst: WeaponInstance = {
      defId: weaponId,
      rarity,
      magAmmo: def.magSize,
      reserveAmmo: Math.round(def.reserveMax * 0.65 * stats.reserveBonusRatio),
      reloading: false,
      reloadProgress: 0,
    };

    if (this.weaponSlots[1] === null) {
      this.weaponSlots[1] = newInst;
      this.activeSlot = 1;
    } else if (this.weaponSlots[0].defId === weaponId) {
      this.weaponSlots[0] = newInst;
      this.activeSlot = 0;
    } else if (this.weaponSlots[1].defId === weaponId) {
      this.weaponSlots[1] = newInst;
      this.activeSlot = 1;
    } else {
      this.weaponSlots[this.activeSlot] = newInst;
    }
    this.playerWeaponSprite.setTexture(`weapon_${weaponId}`);
    this.spawnFloatingText(
      this.playerX,
      this.playerY - 22,
      `${RARITY_MULTIPLIERS[rarity].label} ${def.name}`,
      RARITY_MULTIPLIERS[rarity].color,
    );
  }

  public grantXp(amount: number): void {
    this.gainXp(amount);
    this.pushHudSnapshot();
  }

  public clearWaveForTest(): void {
    this.waveEnemiesToSpawn = 0;
    for (const e of this.enemies) {
      if (!e.active) continue;
      e.active = false;
      e.sprite.setVisible(false);
      e.shadow.setVisible(false);
      e.telegraphGfx.setVisible(false);
    }
    if (this.boss.active) {
      this.boss.active = false;
      this.boss.sprite.setVisible(false);
      this.boss.shadow.setVisible(false);
      this.boss.telegraphGfx.setVisible(false);
    }
    this.pushHudSnapshot();
  }

  private gainXp(amount: number): void {
    const res = advanceMutationCharge(this.xp, this.level, this.xpToNext, amount);
    this.xp = res.xp;
    this.level = res.level;
    this.xpToNext = res.xpToNext;

    if (res.gainedCharges > 0) {
      this.pendingMutations += res.gainedCharges;
      this.audio.playLevelUp();
      this.spawnFloatingText(this.playerX, this.playerY - 26, 'MUTATION READY!', '#76ff3a');
      this.showBanner(
        `MUTATION CHARGE READY (${this.pendingMutations}) — CLEAR WAVE TO EVOLVE`,
        2.1,
      );
    }
  }

  private findNearestHostile(x: number, y: number, maxRange: number): { x: number; y: number } | null {
    let bestDist = maxRange;
    let best: { x: number; y: number } | null = null;
    if (this.boss.active) {
      const d = Math.hypot(this.boss.x - x, this.boss.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: this.boss.x, y: this.boss.y };
      }
    }
    for (const e of this.enemies) {
      if (!e.active || e.koTimer > 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: e.x, y: e.y };
      }
    }
    return best;
  }

  private pointHitsWall(x: number, y: number): boolean {
    for (const w of this.wallBoxes) {
      if (Math.abs(x - w.x) < w.w * 0.5 && Math.abs(y - w.y) < w.h * 0.5) {
        return true;
      }
    }
    return false;
  }

  private resolveCircleObstacles(x: number, y: number, r: number): { x: number; y: number } {
    let rx = x;
    let ry = y;
    const boxes: Array<{ x: number; y: number; w: number; h: number }> = this.wallBoxes;
    for (const box of boxes) {
      const halfW = box.w * 0.5;
      const halfH = box.h * 0.5;
      const nearestX = Phaser.Math.Clamp(rx, box.x - halfW, box.x + halfW);
      const nearestY = Phaser.Math.Clamp(ry, box.y - halfH, box.y + halfH);
      const dx = rx - nearestX;
      const dy = ry - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = r - dist;
        rx += (dx / dist) * overlap;
        ry += (dy / dist) * overlap;
      }
    }
    for (const prop of this.props) {
      if (!prop.alive) continue;
      const halfW = prop.w * 0.5;
      const halfH = prop.h * 0.5;
      const nearestX = Phaser.Math.Clamp(rx, prop.x - halfW, prop.x + halfW);
      const nearestY = Phaser.Math.Clamp(ry, prop.y - halfH, prop.y + halfH);
      const dx = rx - nearestX;
      const dy = ry - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = r - dist;
        rx += (dx / dist) * overlap;
        ry += (dy / dist) * overlap;
      }
    }
    return { x: rx, y: ry };
  }

  private spawnParticleBurst(x: number, y: number, count: number, color: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.maxLife = 0.18 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = 0.7 + Math.random() * 0.7;
      p.drag = 0.92;
      p.sprite
        .setTexture('particle_pixel')
        .setPosition(x, y)
        .setRotation(0)
        .setTint(color)
        .setAlpha(1)
        .setScale(p.size)
        .setVisible(true);
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  private spawnTrailParticle(x: number, y: number, angle: number, texture: string, tint: number): void {
    const slot = this.particles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = 0;
    slot.maxLife = 0.14;
    slot.life = slot.maxLife;
    slot.size = 1;
    slot.drag = 1;
    slot.sprite
      .setTexture(texture)
      .setPosition(x, y)
      .setRotation(angle)
      .setTint(tint)
      .setAlpha(0.75)
      .setScale(1)
      .setVisible(true);
  }

  private spawnCasing(x: number, y: number, aimAngle: number): void {
    const slot = this.casings.find((c) => !c.active);
    if (!slot) return;
    const ejectAngle = aimAngle + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 0.5);
    const spd = 75 + Math.random() * 45;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(ejectAngle) * spd;
    slot.vy = Math.sin(ejectAngle) * spd;
    slot.rotVel = (Math.random() - 0.5) * 18;
    slot.maxLife = 1.45;
    slot.life = slot.maxLife;
    slot.sprite.setPosition(x, y).setAlpha(0.9).setRotation(Math.random() * 6).setVisible(true);
  }

  private spawnExplosionVisual(x: number, y: number, radius: number): void {
    const slot = this.explosions.find((ex) => !ex.active);
    if (!slot) return;
    const scale = Math.max(0.85, radius / 42);
    slot.active = true;
    slot.life = 0.34;
    slot.sprite
      .setTexture('sheet_explosion', 0)
      .setPosition(x, y)
      .setScale(scale)
      .setVisible(true);
    slot.sprite.play('anim_explosion');
    slot.light
      .setPosition(x, y)
      .setScale(scale * 1.45)
      .setAlpha(0.88)
      .setVisible(true);
  }

  private spawnDecal(texture: string, x: number, y: number, tint: number, alpha: number): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    slot.sprite
      .setTexture(texture)
      .setPosition(x, y)
      .setRotation(Math.random() * Math.PI * 2)
      .setTint(tint)
      .setAlpha(alpha)
      .setVisible(true);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.setVisible(false);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.sprite.setPosition(p.x, p.y).setAlpha(p.life / p.maxLife);
    }
  }

  private updateCasings(dt: number): void {
    for (const c of this.casings) {
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        c.sprite.setVisible(false);
        continue;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= 0.86;
      c.vy *= 0.86;
      c.rotVel *= 0.9;
      c.sprite
        .setPosition(c.x, c.y)
        .setRotation(c.sprite.rotation + c.rotVel * dt)
        .setAlpha(Math.min(0.9, (c.life / c.maxLife) * 2.2));
    }
  }

  private updateExplosions(dt: number): void {
    for (const ex of this.explosions) {
      if (!ex.active) continue;
      ex.life -= dt;
      ex.light.setAlpha(Math.max(0, (ex.life / 0.34) * 0.85));
      if (ex.life <= 0) {
        ex.active = false;
        ex.sprite.setVisible(false);
        ex.light.setVisible(false);
      }
    }
  }

  private updateAmbientEffects(dt: number): void {
    const cam = this.cameras.main;
    const minX = cam.scrollX - 40;
    const maxX = cam.scrollX + cam.width / cam.zoom + 40;
    const minY = cam.scrollY - 40;
    const maxY = cam.scrollY + cam.height / cam.zoom + 40;

    for (const m of this.ambientMotes) {
      m.sprite.x += m.vx * dt;
      m.sprite.y += m.vy * dt;
      m.sprite.setAlpha(0.22 + Math.sin(this.elapsedSeconds * 2.4 + m.phase) * 0.14);
      if (m.sprite.x < minX) m.sprite.x = maxX;
      else if (m.sprite.x > maxX) m.sprite.x = minX;
      if (m.sprite.y < minY) m.sprite.y = maxY;
      else if (m.sprite.y > maxY) m.sprite.y = minY;
    }

    for (let i = 0; i < this.hazards.length; i++) {
      this.hazards[i].light.setAlpha(0.4 + Math.sin(this.elapsedSeconds * 3.8 + i) * 0.14);
    }
    if (this.portalActive) {
      this.portalLight.setAlpha(0.55 + Math.sin(this.elapsedSeconds * 4.5) * 0.16);
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    const slot = this.floatingTexts.find((f) => !f.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -38;
    slot.maxLife = 0.58;
    slot.life = slot.maxLife;
    slot.text.setText(msg).setColor(color).setPosition(x, y).setAlpha(1).setVisible(true);
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        ft.text.setVisible(false);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.text.setPosition(ft.x, ft.y).setAlpha(Math.min(1, (ft.life / ft.maxLife) * 1.4));
    }
  }

  private pushHudSnapshot(): void {
    const stats = this.getCurrentPlayerStats();
    const char = CHARACTERS[this.characterId];
    const w0 = this.weaponSlots[0];
    const w1 = this.weaponSlots[1];

    const toSnap = (w: WeaponInstance | null) => {
      if (!w) return null;
      const def = WEAPONS[w.defId];
      return {
        id: w.defId,
        name: def.name,
        role: def.role,
        rarity: w.rarity,
        magAmmo: w.magAmmo,
        magSize: def.magSize,
        reserveAmmo: w.reserveAmmo,
        reloading: w.reloading,
        reloadProgress: w.reloadProgress,
        ammoType: def.ammoType,
      };
    };

    const activeEnemies = this.enemies.filter((e) => e.active && e.koTimer <= 0).length;
    const bossSnap = this.boss.active
      ? {
          id: this.boss.defId,
          name: BOSSES[this.boss.defId].name,
          subtitle: BOSSES[this.boss.defId].subtitle,
          hp: Math.max(0, Math.round(this.boss.hp)),
          maxHp: this.boss.maxHp,
          phase: this.boss.phase,
          accentColor: BOSSES[this.boss.defId].accentColor,
        }
      : null;

    const coopSquad =
      this.isCoop() && this.mpRoom
        ? this.mpRoom.players
            .filter((p) => p.id !== this.mpLocalId)
            .map((p) => ({
              id: p.id,
              name: p.name,
              characterId: p.characterId,
              variantId: p.variantId,
              hp: p.hp,
              maxHp: p.maxHp,
              down: p.down,
              connected: p.connected,
              isHost: p.isHost,
              kills: p.kills,
            }))
        : undefined;

    const cfg = getWaveConfig(this.wave, this.mode);
    const critGoal = cfg.isBossWave ? 3 : 4;
    const waveObjectiveText = this.waveRewardGranted
      ? null
      : this.waveChallengeType === 'speed_clear'
        ? this.waveElapsedSeconds <= 28
          ? `OBJ: CLEAR <28s (${Math.floor(this.waveElapsedSeconds)}s)`
          : 'OBJ: SPEED BONUS MISSED'
        : this.waveChallengeType === 'stash_hunter'
          ? this.waveStashesOpened >= 1
            ? 'OBJ: STASH CRACKED ✓'
            : 'OBJ: BREAK 1 HIDDEN STASH'
          : this.waveChallengeType === 'precision'
            ? this.waveCritKills >= critGoal
              ? `OBJ: CRIT KILLS ${critGoal}/${critGoal} ✓`
              : `OBJ: CRIT KILLS ${this.waveCritKills}/${critGoal}`
            : this.waveTookDamage
              ? 'OBJ: FLAWLESS BROKEN'
              : 'OBJ: CLEAR UNHARMED';

    this.callbacks.onHudUpdate({
      hp: Math.max(0, Math.round(this.playerHp)),
      maxHp: stats.maxHp,
      shield: Math.round(this.playerShield),
      maxShield: Math.max(stats.maxShield, this.unit09ShieldTimer > 0 ? Math.round(55 * stats.specialPowerMultiplier) : 0),
      xp: Math.round(this.xp),
      xpToNext: this.xpToNext,
      level: this.level,
      pendingMutations: this.pendingMutations,
      wave: this.wave,
      regionId: this.regionId,
      regionName: REGIONS[this.regionId].name,
      enemiesRemaining: this.isCoopGuest()
        ? this.guestEnemiesRemaining
        : activeEnemies + this.waveEnemiesToSpawn + (this.boss.active ? 1 : 0),
      portalActive: this.portalActive,
      score: this.score,
      scrapEarned: this.scrapEarned,
      kills: this.kills,
      elapsedSeconds: this.elapsedSeconds,
      specialCooldown: Math.max(0, this.specialCooldown),
      specialMaxCooldown: char.specialCooldown * stats.cooldownMultiplier,
      specialName: char.specialName,
      dashCooldown: Math.max(0, this.dashCooldown),
      dashMaxCooldown: (this.characterId === 'vex' ? 1.15 : 1.7) * stats.cooldownMultiplier,
      activeSlot: this.activeSlot,
      weapons: [toSnap(w0)!, toSnap(w1)],
      mutations: { ...this.mutations },
      boss: bossSnap,
      bannerText: this.coopWaitingMutation ? 'WAITING FOR SQUAD EVOLUTIONS...' : this.bannerText,
      waveObjectiveText,
      lowHp: this.playerHp > 0 && this.playerHp / stats.maxHp <= 0.32,
      downed: this.playerDowned,
      reviveProgress: this.localReviveProgress,
      coopRoomCode: this.mpRoom?.code,
      coopIsHost: this.isCoopHost(),
      coopWaitingMutation: this.coopWaitingMutation,
      coopSquad,
    });
  }

  // ============================================================
  // CO-OP MULTIPLAYER RUNTIME HELPERS
  // ============================================================

  private isCoop(): boolean {
    return Boolean(this.mpClient && this.mpRoom && this.mpLocalId);
  }

  private isCoopHost(): boolean {
    return Boolean(this.isCoop() && this.mpRoom!.hostId === this.mpLocalId);
  }

  private isCoopGuest(): boolean {
    return Boolean(this.isCoop() && this.mpRoom!.hostId !== this.mpLocalId);
  }

  private getAliveRemotePlayerCount(): number {
    let alive = 0;
    for (const rp of this.remotePlayers.values()) {
      if (rp.connected && !rp.down) alive += 1;
    }
    return alive;
  }

  private bindMultiplayerClient(client: MultiplayerClient | null): void {
    this.unbindMultiplayerClient();
    this.mpClient = client;
    if (!client) {
      this.mpRoom = null;
      this.mpLocalId = null;
      return;
    }
    const st = client.getState();
    this.mpRoom = st.room;
    this.mpLocalId = st.playerId;

    this.mpUnsubState = client.subscribeState((next) => {
      this.mpRoom = next.room;
      this.mpLocalId = next.playerId;
      if (next.room) {
        this.syncRemotePlayersFromRoom();
      }
    });

    this.mpUnsubMsg = client.subscribeMessages((msg) => {
      this.handleMultiplayerMessage(msg);
    });
  }

  private unbindMultiplayerClient(): void {
    this.mpUnsubMsg?.();
    this.mpUnsubMsg = null;
    this.mpUnsubState?.();
    this.mpUnsubState = null;
  }

  private clearRemotePlayers(): void {
    for (const rp of this.remotePlayers.values()) {
      rp.sprite.destroy();
      rp.shadow.destroy();
      rp.weaponSprite.destroy();
      rp.shieldRing.destroy();
      rp.reviveRing.destroy();
      rp.nameText.destroy();
      rp.hpGfx.destroy();
    }
    this.remotePlayers.clear();
  }

  private syncRemotePlayersFromRoom(): void {
    if (!this.mpRoom || !this.mpLocalId || !this.add) return;
    const seen = new Set<string>();
    for (const p of this.mpRoom.players) {
      if (p.id === this.mpLocalId) continue;
      seen.add(p.id);
      let rp = this.remotePlayers.get(p.id);
      if (!rp) {
        const sheetKey = getVariantSheetKey(p.characterId, p.variantId);
        const shadow = this.add.image(p.x, p.y + 13, 'fx_shadow').setDepth(4);
        const shieldRing = this.add
          .circle(p.x, p.y, 22, 0x38bdf8, 0.14)
          .setStrokeStyle(2, 0x38bdf8, 0.85)
          .setDepth(4)
          .setVisible(false);
        const reviveRing = this.add
          .circle(p.x, p.y, 28, 0x76ff3a, 0.1)
          .setStrokeStyle(2, 0x76ff3a, 0.9)
          .setDepth(4)
          .setVisible(false);
        const sprite = this.add.sprite(p.x, p.y, sheetKey).setDepth(6);
        sprite.play(`anim_${p.variantId}_idle`);
        const spec = WEAPON_ATTACH_SPECS[p.weaponId];
        const weaponSprite = this.add
          .image(p.x, p.y, `weapon_${p.weaponId}`)
          .setOrigin(spec.gripOriginX, spec.gripOriginY)
          .setDepth(7);
        const nameText = this.add
          .text(p.x, p.y - 30, p.name, {
            fontFamily: 'IBM Plex Mono, monospace',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#7dd3fc',
            stroke: '#090b0c',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(12);
        const hpGfx = this.add.graphics().setDepth(12);

        rp = {
          id: p.id,
          name: p.name,
          characterId: p.characterId,
          variantId: p.variantId,
          isHost: p.isHost,
          connected: p.connected,
          x: p.x,
          y: p.y,
          targetX: p.x,
          targetY: p.y,
          aimAngle: p.aimAngle,
          animState: p.animState,
          weaponId: p.weaponId,
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield,
          down: p.down,
          kills: p.kills,
          lastAnim: '',
          sprite,
          shadow,
          weaponSprite,
          shieldRing,
          reviveRing,
          nameText,
          hpGfx,
        };
        this.remotePlayers.set(p.id, rp);
      } else {
        rp.name = p.name;
        rp.isHost = p.isHost;
        rp.connected = p.connected;
        rp.targetX = p.x;
        rp.targetY = p.y;
        rp.aimAngle = p.aimAngle;
        rp.animState = p.animState;
        if (rp.weaponId !== p.weaponId) {
          rp.weaponId = p.weaponId;
          rp.weaponSprite.setTexture(`weapon_${p.weaponId}`);
        }
        rp.hp = p.hp;
        rp.maxHp = p.maxHp;
        rp.shield = p.shield;
        rp.down = p.down;
        rp.kills = p.kills;
      }
    }

    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!seen.has(id)) {
        rp.sprite.destroy();
        rp.shadow.destroy();
        rp.weaponSprite.destroy();
        rp.shieldRing.destroy();
        rp.reviveRing.destroy();
        rp.nameText.destroy();
        rp.hpGfx.destroy();
        this.remotePlayers.delete(id);
      }
    }
  }

  private updateRemotePlayers(dt: number): void {
    let nearDownTarget: RemotePlayerObj | null = null;

    for (const rp of this.remotePlayers.values()) {
      if (!rp.connected) {
        rp.sprite.setAlpha(0.3);
        rp.weaponSprite.setVisible(false);
        rp.nameText.setText(`${rp.name} (OFFLINE)`);
        continue;
      }

      const lerpAlpha = Math.min(1, dt * 15);
      rp.x += (rp.targetX - rp.x) * lerpAlpha;
      rp.y += (rp.targetY - rp.y) * lerpAlpha;

      const anim = rp.down ? `anim_${rp.variantId}_death` : `anim_${rp.variantId}_${rp.animState}`;
      if (rp.lastAnim !== anim) {
        rp.sprite.play(anim, true);
        rp.lastAnim = anim;
      }
      rp.sprite.setPosition(rp.x, rp.y).setFlipX(Math.cos(rp.aimAngle) < 0).setAlpha(rp.down ? 0.65 : 1);
      rp.shadow.setPosition(rp.x, rp.y + 16);
      rp.nameText.setPosition(rp.x, rp.y - 32).setText(rp.down ? `${rp.name} [REVIVE]` : rp.name);
      rp.nameText.setColor(rp.down ? '#fca5a5' : '#7dd3fc');

      if (rp.down) {
        rp.weaponSprite.setVisible(false);
        rp.shieldRing.setVisible(false);
        rp.reviveRing.setPosition(rp.x, rp.y).setVisible(true);
        if (!this.playerDowned && Math.hypot(rp.x - this.playerX, rp.y - this.playerY) <= 52) {
          nearDownTarget = rp;
        }
      } else {
        rp.reviveRing.setVisible(false);
        rp.weaponSprite.setVisible(true);
        const frameIdx = rp.sprite.anims.currentFrame?.index ?? 0;
        const wx = computeWeaponTransform({
          playerX: rp.x,
          playerY: rp.y,
          aimAngle: rp.aimAngle,
          characterId: rp.characterId,
          variantId: rp.variantId,
          weaponId: rp.weaponId,
          animState: rp.animState,
          animFrameOffset: frameIdx,
          shootProgress: rp.animState === 'shoot' ? 0.5 : 0,
          reloadProgress: 0,
          scaleMult: 1,
        });
        rp.weaponSprite
          .setPosition(wx.x, wx.y)
          .setOrigin(wx.originX, wx.originY)
          .setRotation(wx.rotation)
          .setFlipY(wx.flipY)
          .setDepth(wx.depth)
          .setScale(wx.scale);
        rp.shieldRing.setPosition(rp.x, rp.y).setVisible(rp.shield > 0);
      }

      rp.hpGfx.clear();
      const bw = 28;
      rp.hpGfx.fillStyle(0x090b0c, 0.85);
      rp.hpGfx.fillRect(rp.x - bw * 0.5 - 1, rp.y - 25, bw + 2, 5);
      rp.hpGfx.fillStyle(rp.down ? 0xef4444 : 0x76ff3a, 1);
      rp.hpGfx.fillRect(rp.x - bw * 0.5, rp.y - 24, bw * Math.max(0, Math.min(1, rp.hp / Math.max(1, rp.maxHp))), 3);
    }

    // Revive downed squadmate by standing nearby for 1.6s
    if (nearDownTarget && this.mpClient) {
      if (this.revivingTargetId !== nearDownTarget.id) {
        this.revivingTargetId = nearDownTarget.id;
        this.revivingTimer = 0;
      }
      this.revivingTimer += dt;
      this.localReviveProgress = Math.min(1, this.revivingTimer / 1.6);
      if (this.revivingTimer >= 1.6) {
        this.mpClient.send({
          type: 'player:revive',
          payload: { targetId: nearDownTarget.id },
        });
        this.spawnFloatingText(nearDownTarget.x, nearDownTarget.y - 26, 'REVIVED!', '#76ff3a');
        this.revivingTargetId = null;
        this.revivingTimer = 0;
        this.localReviveProgress = 0;
      }
    } else {
      this.revivingTargetId = null;
      this.revivingTimer = 0;
      this.localReviveProgress = 0;
    }
  }

  private syncCoopNetwork(dt: number): void {
    if (!this.mpClient || !this.mpRoom) return;

    this.netInputTimer += dt;
    if (this.netInputTimer >= 0.05) {
      this.netInputTimer = 0;
      const stats = this.getCurrentPlayerStats();
      const activeW = this.weaponSlots[this.activeSlot]!;
      const speedMag = Math.hypot(this.playerVx, this.playerVy);
      const animState: PlayerAnimState = this.playerDowned
        ? 'death'
        : this.dashTimer > 0
          ? 'dash'
          : this.specialAnimTimer > 0
            ? 'special'
            : this.hurtAnimTimer > 0
              ? 'hurt'
              : this.shootAnimTimer > 0
                ? 'shoot'
                : activeW.reloading
                  ? 'reload'
                  : speedMag > 215
                    ? 'run'
                    : speedMag > 24
                      ? 'walk'
                      : 'idle';

      this.mpClient.send({
        type: 'player:input',
        x: Math.round(this.playerX * 10) / 10,
        y: Math.round(this.playerY * 10) / 10,
        vx: Math.round(this.playerVx),
        vy: Math.round(this.playerVy),
        aimAngle: Math.round(this.playerAimAngle * 1000) / 1000,
        animState,
        weaponId: activeW.defId,
        hp: Math.round(this.playerHp),
        maxHp: stats.maxHp,
        shield: Math.round(this.playerShield),
        down: this.playerDowned,
        kills: this.kills,
        level: this.level,
        reviveProgress: this.localReviveProgress,
      });
    }

    if (this.isCoopHost()) {
      // Check squad wipe (if local is down and no remote alive)
      if (this.playerDowned && this.getAliveRemotePlayerCount() === 0 && !this.isEnding) {
        this.triggerRunEnd(false);
      }

      this.netSnapshotTimer += dt;
      if (this.netSnapshotTimer >= 0.055) {
        this.netSnapshotTimer = 0;
        const activeEnemies = this.enemies
          .filter((e) => e.active && e.koTimer <= 0)
          .slice(0, 34)
          .map((e) => ({
            uid: e.uid,
            defId: e.defId,
            x: Math.round(e.x),
            y: Math.round(e.y),
            vx: Math.round(e.vx),
            vy: Math.round(e.vy),
            hp: Math.round(e.hp),
            maxHp: e.maxHp,
            shieldHp: Math.round(e.shieldHp),
            maxShieldHp: e.maxShieldHp,
            facingLeft: e.facingLeft,
            isWindingUp: e.isWindingUp,
            windupRatio: e.isWindingUp ? Math.max(0, 1 - e.windupTimer / Math.max(0.05, e.windupDuration)) : 0,
            rallyTimer: e.rallyTimer > 0 ? 1 : 0,
            slowTimer: e.slowTimer > 0 ? 1 : 0,
            slowKind: e.slowKind,
            attackAnim: e.attackAnimTimer > 0,
            hurtAnim: e.hurtAnimTimer > 0,
          }));

        const pickups: NetPickupState[] = this.pickups
          .filter((pk) => pk.active)
          .slice(0, 48)
          .map((pk) => ({
            id: pk.uid,
            kind: pk.kind,
            x: Math.round(pk.x),
            y: Math.round(pk.y),
            value: pk.value,
            weaponId: pk.weaponId,
            rarity: pk.rarity,
          }));

        const payload: WorldSnapshotPayload = {
          wave: this.wave,
          regionId: this.regionId,
          enemiesRemaining: activeEnemies.length + this.waveEnemiesToSpawn + (this.boss.active ? 1 : 0),
          portalActive: this.portalActive,
          score: this.score,
          scrapEarned: this.scrapEarned,
          kills: this.kills,
          xp: Math.round(this.xp),
          xpToNext: this.xpToNext,
          level: this.level,
          elapsedSeconds: Math.round(this.elapsedSeconds * 10) / 10,
          bannerText: this.bannerText,
          enemies: activeEnemies,
          boss: this.boss.active
            ? {
                defId: this.boss.defId,
                x: Math.round(this.boss.x),
                y: Math.round(this.boss.y),
                hp: Math.round(this.boss.hp),
                maxHp: this.boss.maxHp,
                phase: this.boss.phase,
                pendingPattern: this.boss.pendingPattern,
                targetX: Math.round(this.boss.targetX),
                targetY: Math.round(this.boss.targetY),
                facingLeft: this.playerX < this.boss.x,
              }
            : null,
          pickups,
        };

        this.mpClient.send({ type: 'world:snapshot', payload });
      }
    }
  }

  private handleMultiplayerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'game:paused':
        this.setPaused(msg.paused, true);
        break;
      case 'shot:fired': {
        const p = msg.payload;
        if (p.playerId === this.mpLocalId) break;
        const def = WEAPONS[p.weaponId];
        const tex = def.isFlame
          ? 'proj_flame'
          : def.isCryo
            ? 'proj_cryo'
            : def.isTesla
              ? 'proj_tesla'
              : def.isLaser
                ? 'proj_laser'
                : def.isRail
                  ? 'proj_rail'
                  : def.isExperimental
                    ? 'proj_void'
                    : def.isEnergy
                      ? 'proj_energy'
                      : def.explosiveRadius
                        ? 'proj_rocket'
                        : def.pellets > 1
                          ? 'proj_shell'
                          : 'proj_bullet';
        for (let i = 0; i < def.pellets; i++) {
          const ang = p.aimAngle + (Math.random() - 0.5) * 0.08 * def.pellets;
          this.spawnProjectile({
            fromPlayer: true,
            x: p.x,
            y: p.y,
            vx: Math.cos(ang) * def.projectileSpeed,
            vy: Math.sin(ang) * def.projectileSpeed,
            damage: 0, // visual peer shot; authoritative owner processes hit claim
            isCrit: false,
            knockback: 0,
            rangeLeft: def.range * 0.9,
            piercingLeft: def.piercing ?? 0,
            explosiveRadius: 0,
            blastRatio: 0,
            isToxic: false,
            isFlame: Boolean(def.isFlame),
            texture: tex,
            angle: ang,
          });
        }
        this.audio.playShot(p.weaponId);
        break;
      }
      case 'special:used': {
        const p = msg.payload;
        if (p.playerId === this.mpLocalId) break;
        this.spawnParticleBurst(p.x, p.y, 14, 0x7dd3fc, 150);
        this.spawnFloatingText(p.x, p.y - 24, 'SPECIAL!', '#7dd3fc');
        break;
      }
      case 'enemy:hit': {
        if (!this.isCoopHost()) break;
        const h = msg.payload;
        if (h.enemyUid === -1) {
          this.damageBoss(h.damage, h.isCrit);
        } else {
          const target = this.enemies.find((e) => e.active && e.koTimer <= 0 && e.uid === h.enemyUid);
          if (target) {
            this.damageEnemy(
              target,
              h.damage,
              h.isCrit,
              h.kbX,
              h.kbY,
              h.isToxic || h.isCryo,
              h.isCryo ? 'cryo' : 'toxic',
            );
          }
        }
        break;
      }
      case 'prop:hit': {
        if (!this.isCoopHost()) break;
        const prop = this.props.find(
          (pr) => pr.alive && Math.hypot(pr.x - msg.payload.x, pr.y - msg.payload.y) < 32,
        );
        if (prop) {
          this.damageProp(prop, msg.payload.damage);
        }
        break;
      }
      case 'pickup:collect': {
        if (!this.isCoopHost()) break;
        const pk = this.pickups.find((p) => p.active && p.uid === msg.payload.pickupId);
        if (pk) {
          this.collectPickup(pk);
        }
        break;
      }
      case 'player:revive': {
        if (msg.payload.targetId === this.mpLocalId && this.playerDowned) {
          const stats = this.getCurrentPlayerStats();
          this.playerDowned = false;
          this.playerHp = Math.max(1, Math.round(stats.maxHp * 0.45));
          this.invulnTimer = 1.6;
          this.audio.playLevelUp();
          this.spawnFloatingText(this.playerX, this.playerY - 26, 'REVIVED!', '#76ff3a');
          this.pushHudSnapshot();
        }
        break;
      }
      case 'wave:advance': {
        this.coopWaitingMutation = false;
        this.pushHudSnapshot();
        break;
      }
      case 'world:snapshot': {
        if (!this.isCoopGuest()) break;
        this.applyGuestWorldSnapshot(msg.payload);
        break;
      }
      case 'run:ended': {
        if (this.isCoopGuest()) {
          this.score = msg.score;
          this.wave = msg.wave;
          this.kills = msg.kills;
          this.scrapEarned = msg.scrapEarned;
          this.triggerRunEnd(msg.victory, true);
        }
        break;
      }
      default:
        break;
    }
  }

  private applyGuestWorldSnapshot(snap: WorldSnapshotPayload): void {
    if (snap.wave !== this.wave) {
      this.startWave(snap.wave);
    }
    this.score = snap.score;
    this.scrapEarned = snap.scrapEarned;
    this.kills = snap.kills;
    this.guestEnemiesRemaining = snap.enemiesRemaining;
    this.portalActive = snap.portalActive;
    this.portalSprite.setVisible(snap.portalActive);
    this.portalLight.setVisible(snap.portalActive);
    if (snap.bannerText && snap.bannerText !== this.bannerText) {
      this.showBanner(snap.bannerText, 1.8);
    }

    // Sync shared squad XP & mutation charge notifications
    if (snap.level > this.level) {
      const gained = snap.level - this.level;
      this.pendingMutations += gained;
      this.level = snap.level;
      this.xp = snap.xp;
      this.xpToNext = snap.xpToNext;
      this.audio.playLevelUp();
      this.spawnFloatingText(this.playerX, this.playerY - 26, 'MUTATION READY!', '#76ff3a');
      this.showBanner(`MUTATION CHARGE READY (${this.pendingMutations}) — CLEAR WAVE TO EVOLVE`, 2.0);
    } else {
      this.xp = snap.xp;
      this.xpToNext = snap.xpToNext;
    }

    // Sync active enemies
    const incomingUids = new Set(snap.enemies.map((ne) => ne.uid));
    for (const e of this.enemies) {
      if (e.active && !incomingUids.has(e.uid)) {
        e.active = false;
        e.sprite.setVisible(false);
        e.shadow.setVisible(false);
        e.telegraphGfx.setVisible(false);
        e.hpBarGfx.setVisible(false);
      }
    }
    for (const ne of snap.enemies) {
      let e = this.enemies.find((slot) => slot.active && slot.uid === ne.uid);
      if (!e) {
        e = this.enemies.find((slot) => !slot.active);
        if (!e) continue;
        e.uid = ne.uid;
        e.active = true;
        e.defId = ne.defId;
        e.x = ne.x;
        e.y = ne.y;
        e.radius = ENEMIES[ne.defId].radius;
        e.sprite.setTexture(`sheet_enemy_${ne.defId}`, 0).setVisible(true).setAlpha(1);
        e.shadow.setVisible(true);
      }
      e.defId = ne.defId;
      e.chargeTargetX = ne.x;
      e.chargeTargetY = ne.y;
      e.vx = ne.vx;
      e.vy = ne.vy;
      e.hp = ne.hp;
      e.maxHp = ne.maxHp;
      e.shieldHp = ne.shieldHp;
      e.maxShieldHp = ne.maxShieldHp;
      e.facingLeft = ne.facingLeft;
      e.isWindingUp = ne.isWindingUp;
      e.rallyTimer = ne.rallyTimer;
      e.slowTimer = ne.slowTimer;
      e.slowKind = ne.slowKind;
      e.attackAnimTimer = ne.attackAnim ? 0.15 : 0;
      e.hurtAnimTimer = ne.hurtAnim ? 0.1 : 0;
      const anim = ne.isWindingUp
        ? `anim_enemy_${ne.defId}_windup`
        : ne.attackAnim
          ? `anim_enemy_${ne.defId}_attack`
          : ne.hurtAnim
            ? `anim_enemy_${ne.defId}_hurt`
            : `anim_enemy_${ne.defId}_move`;
      this.playEnemyAnim(e, anim, ne.facingLeft);
      this.drawEnemyStatusOverlays(e, ENEMIES[ne.defId]);
    }

    // Check guest end-of-wave mutation modal when host clears wave
    if (
      snap.enemies.length === 0 &&
      !snap.boss &&
      !this.endOfWaveMutationResolved &&
      this.pendingMutations > 0
    ) {
      if (!this.presentNextPendingMutation()) {
        this.endOfWaveMutationResolved = true;
      }
    }

    // Sync Boss
    if (snap.boss) {
      this.boss.active = true;
      this.boss.defId = snap.boss.defId;
      this.boss.targetX = snap.boss.x;
      this.boss.targetY = snap.boss.y;
      this.boss.hp = snap.boss.hp;
      this.boss.maxHp = snap.boss.maxHp;
      this.boss.phase = snap.boss.phase;
      this.boss.radius = BOSSES[snap.boss.defId].radius;
      this.boss.sprite
        .setTexture(`sheet_boss_${snap.boss.defId}`, 0)
        .setPosition(snap.boss.x, snap.boss.y)
        .setFlipX(snap.boss.facingLeft)
        .setVisible(true);
      this.boss.shadow.setPosition(snap.boss.x, snap.boss.y + this.boss.radius * 0.75).setVisible(true);
    } else if (this.boss.active) {
      this.boss.active = false;
      this.boss.sprite.setVisible(false);
      this.boss.shadow.setVisible(false);
      this.boss.telegraphGfx.setVisible(false);
    }

    // Sync Pickups
    const incomingPk = new Set(snap.pickups.map((p) => p.id));
    for (const pk of this.pickups) {
      if (pk.active && !incomingPk.has(pk.uid)) {
        pk.active = false;
        pk.sprite.setVisible(false);
        pk.shadow.setVisible(false);
        pk.glow.setVisible(false);
        pk.label?.destroy();
        pk.label = undefined;
      }
    }
    for (const np of snap.pickups) {
      let pk = this.pickups.find((slot) => slot.active && slot.uid === np.id);
      if (!pk) {
        pk = this.pickups.find((slot) => !slot.active);
        if (!pk) continue;
        pk.uid = np.id;
        this.spawnPickup(np.kind, np.x, np.y, np.value, np.weaponId, np.rarity);
        pk.uid = np.id;
      } else {
        pk.x = np.x;
        pk.y = np.y;
      }
    }
  }

  private interpolateGuestEntities(dt: number): void {
    const alpha = Math.min(1, dt * 16);
    for (const e of this.enemies) {
      if (!e.active) continue;
      e.x += (e.chargeTargetX - e.x) * alpha;
      e.y += (e.chargeTargetY - e.y) * alpha;
      e.sprite.setPosition(e.x, e.y);
      e.shadow.setPosition(e.x, e.y + e.radius * 0.72);
      this.drawEnemyStatusOverlays(e, ENEMIES[e.defId]);
    }

    const stats = this.getCurrentPlayerStats();
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      const dist = Math.hypot(this.playerX - pk.x, this.playerY - pk.y);
      const bob = Math.sin(this.elapsedSeconds * 4.6 + pk.bobPhase) * 2.4;
      pk.sprite.setPosition(pk.x, pk.y + bob);
      pk.shadow.setPosition(pk.x, pk.y + 8);
      pk.glow.setPosition(pk.x, pk.y + bob);
      if (pk.label) pk.label.setPosition(pk.x, pk.y - 18 + bob);
      if (dist <= Math.min(34, stats.magnetRadius * 0.35) && !this.playerDowned && this.mpClient) {
        this.mpClient.send({ type: 'pickup:collect', payload: { pickupId: pk.uid } });
        this.audio.playPickup();
        pk.active = false;
        pk.sprite.setVisible(false);
        pk.shadow.setVisible(false);
        pk.glow.setVisible(false);
        pk.label?.destroy();
        pk.label = undefined;
      }
    }
  }
}

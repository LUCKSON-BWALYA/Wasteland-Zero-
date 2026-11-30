import type {
  DamageType,
  ResistanceProfile,
  StatusApplicationInput,
} from './combat/types';

export type {
  DamageType,
  EnvironmentTag,
  ReactionId,
  ResistanceProfile,
  StatusEffectId,
} from './combat/types';

export type GameScreenState =
  | 'title'
  | 'playing'
  | 'paused'
  | 'mutation'
  | 'gameover'
  | 'victory';

export type MenuModal =
  | 'none'
  | 'characters'
  | 'armory'
  | 'upgrades'
  | 'codex'
  | 'statistics'
  | 'settings'
  | 'multiplayer';

export type GameMode = 'survival' | 'campaign' | 'endless';

export type CharacterId =
  | 'raven'
  | 'vex'
  | 'toxin'
  | 'unit09'
  | 'nyx'
  | 'brute'
  | 'patch'
  | 'morph'
  | 'zero'
  | 'echo';

export type VariantUnlockType = 'default' | 'wave' | 'boss' | 'scrap';

export interface CharacterVariantDef {
  id: string;
  characterId: CharacterId;
  name: string;
  unlockType: VariantUnlockType;
  unlockWave?: number;
  unlockBosses?: number;
  unlockCost?: number;
  unlockLabel: string;
  summary: string;
  accentColor: string;
  /** Gameplay perk identifier handled cleanly by rules/scene */
  perkId:
    | 'standard'
    | 'blood_reaper'
    | 'nuclear_ghost'
    | 'overdrive'
    | 'juggernaut'
    | 'scavenger_gold'
    | 'void_walker';
}

export type WeaponId =
  | 'pistol'
  | 'revolver'
  | 'shotgun'
  | 'assault_rifle'
  | 'smg'
  | 'sniper_rifle'
  | 'rocket_launcher'
  | 'flamethrower'
  | 'plasma_rifle'
  | 'laser_shotgun'
  | 'tesla_cannon'
  | 'railgun'
  | 'cryo_blaster'
  | 'energy_cannon'
  | 'void_splitter';

export type WeaponRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

export type AmmoType = 'bullet' | 'shell' | 'explosive' | 'energy';

export type EnemyId =
  | 'crawler'
  | 'spitter'
  | 'brute'
  | 'scavenger'
  | 'drone'
  | 'exploder'
  | 'elite'
  | 'bunker_trooper'
  | 'brood_mite'
  | 'security_mech'
  | 'reactor_wraith'
  | 'void_stalker';

export type BossId =
  | 'the_warden'
  | 'toxic_queen'
  | 'iron_titan'
  | 'the_reactor'
  | 'bunker_commander'
  | 'brood_alpha'
  | 'aegis_prototype'
  | 'core_leviathan'
  | 'void_harbinger';

export type RegionId = 'dustlands' | 'toxic_marsh' | 'iron_ruins' | 'reactor_core';

export type SecretArenaId =
  | 'forgotten_bunker'
  | 'toxic_nest'
  | 'blacksite'
  | 'sunken_reactor'
  | 'void_chamber';

export type ArenaThemeId = RegionId | SecretArenaId;

export type MutationId =
  | 'regeneration'
  | 'adrenaline'
  | 'explosive_rounds'
  | 'toxic_blood'
  | 'rapid_reload'
  | 'heavy_impact'
  | 'extra_vitality'
  | 'critical_strike'
  | 'energy_shield'
  | 'ammo_scavenger'
  | 'cryo_mastery'
  | 'volatile_blood'
  | 'conductive_skin'
  | 'toxic_metabolism'
  | 'nuclear_resonance';

export type PermanentUpgradeId =
  | 'hull_plating'
  | 'weapon_calibration'
  | 'rapid_holster'
  | 'field_boots'
  | 'reactor_capacitor'
  | 'nano_armor'
  | 'salvage_magnet'
  | 'reserve_ammo'
  | 'precision_optics';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  maxHp: number;
  moveSpeed: number;
  damageMultiplier: number;
  passiveName: string;
  passiveDesc: string;
  specialName: string;
  specialDesc: string;
  specialCooldown: number; // seconds
  startingWeapon: WeaponId;
  unlockCost: number; // 0 = unlocked by default
  primaryColor: string;
  accentColor: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  ammoType: AmmoType;
  damage: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  reserveMax: number;
  pellets: number;
  spreadDeg: number;
  projectileSpeed: number;
  range: number;
  knockback: number;
  piercing?: number;
  explosiveRadius?: number;
  isFlame?: boolean;
  isEnergy?: boolean;
  isCryo?: boolean;
  isTesla?: boolean;
  isLaser?: boolean;
  isRail?: boolean;
  isExperimental?: boolean;
  chainCount?: number;
  slowDuration?: number;
  damageType?: DamageType;
  statusProcs?: StatusApplicationInput[];
  color: string;
  unlockCost: number;
}

export interface WeaponInstance {
  defId: WeaponId;
  rarity: WeaponRarity;
  magAmmo: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number; // 0..1
}

export type EnemyMovementPolicy =
  | 'swarmer'
  | 'kiter'
  | 'juggernaut'
  | 'flanker'
  | 'orbiter'
  | 'kamikaze'
  | 'elite_tactician';

export interface EnemyDef {
  id: EnemyId;
  name: string;
  policy: EnemyMovementPolicy;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  windupTime: number;
  xpValue: number;
  scrapValue: number;
  scrapMin: number;
  scrapMax: number;
  scrapDropChance: number;
  radius: number;
  color: string;
  projectileSpeed?: number;
  explodeRadius?: number;
  primaryDamageType?: DamageType;
  armor?: number;
  resistanceProfile?: ResistanceProfile;
  scoreValue: number;
}

export interface BossDef {
  id: BossId;
  name: string;
  subtitle: string;
  regionId: ArenaThemeId;
  maxHp: number;
  speed: number;
  contactDamage: number;
  radius: number;
  xpValue: number;
  scrapValue: number;
  scrapMin: number;
  scrapMax: number;
  isSecretOrFinal?: boolean;
  primaryDamageType?: DamageType;
  armor?: number;
  resistanceProfile?: ResistanceProfile;
  scoreValue: number;
  accentColor: string;
}

export interface MutationDef {
  id: MutationId;
  name: string;
  category: 'Combat' | 'Survival' | 'Utility';
  summary: string;
  maxStacks: number;
  accentColor: string;
  incompatibleWith?: MutationId[];
}

export interface RegionDef {
  id: ArenaThemeId;
  name: string;
  subtitle: string;
  floorPrimary: string;
  floorSecondary: string;
  wallColor: string;
  wallHighlight: string;
  hazardType: 'rad_vent' | 'acid_pool' | 'shock_pylon' | 'plasma_fissure' | 'void_rift';
  hazardColor: string;
  ambientTint: string;
  enemyPool: EnemyId[];
  bossId: BossId;
}

export interface SecretArenaDef {
  id: SecretArenaId;
  name: string;
  subtitle: string;
  musicTheme: 'bunker' | 'nest' | 'blacksite' | 'sunken' | 'void';
  challengeTitle: string;
  challengeDesc: string;
  unlockRequirementLabel: string;
  specialLootSummary: string;
  lootPool: WeaponId[];
  completionScrapBonus: number;
  firstClearScrapBonus: number;
  enemyCount: number;
  spawnInterval: number;
  hazardCount: number;
  enemyPool: EnemyId[];
  bossId: BossId;
  accentColor: string;
}

export interface DataFragmentDef {
  id: string;
  code: string;
  title: string;
  arenaHint: string;
  lore: string;
}

export interface SecretNpcDef {
  id: 'kael' | 'vance' | 'orlov';
  name: string;
  title: string;
  accentColor: string;
  boonSummary: string;
  dialogue: string;
}

export type SecretLocationId =
  | 'breakable_wall'
  | 'concealed_passage'
  | 'hidden_switch'
  | 'keycard_vault'
  | 'clue_beacon'
  | 'secret_teleporter'
  | 'treasure_room'
  | 'boss_altar';

export interface SecretLocationDef {
  id: SecretLocationId;
  name: string;
  category: string;
  accentColor: string;
  howToFind: string;
  rewardSummary: string;
}

export type ControlMode = 'auto' | 'desktop' | 'mobile';
export type HudVisibilityMode = 'full' | 'compact' | 'minimal';
export type MobileControlLayout = 'standard' | 'compact';

export interface ControlSettings {
  controlMode: ControlMode;
  autoFire: boolean;
  joystickSensitivity: number; // 0.5 .. 2.0
  showTouchControls: 'auto' | 'always' | 'off';
  mobileLayout: MobileControlLayout;
  controlOpacity: number; // 0.35 .. 1.0
  hudScale: number; // 0.75 .. 1.25
  hudVisibility: HudVisibilityMode;
  showWaveObjective: boolean;
  showCombatStats: boolean;
  swapSticks: boolean;
  hapticsEnabled: boolean;
  musicVolume: number; // 0 .. 1
  sfxVolume: number; // 0 .. 1
  muted: boolean;
}

export interface PermanentUpgradesState {
  hull_plating: number;
  weapon_calibration: number;
  rapid_holster: number;
  field_boots: number;
  reactor_capacitor: number;
  nano_armor: number;
  salvage_magnet: number;
  reserve_ammo: number;
  precision_optics: number;
}

export interface SaveData {
  version: number;
  scrap: number;
  selectedCharacter: CharacterId;
  selectedMode: GameMode;
  unlockedCharacters: CharacterId[];
  unlockedWeapons: WeaponId[];
  selectedVariants: Partial<Record<CharacterId, string>>;
  unlockedVariants: string[];
  survivorRanks: Partial<Record<CharacterId, number>>;
  permanentUpgrades: PermanentUpgradesState;
  settings: ControlSettings;
  discoveredSecretArenas: SecretArenaId[];
  clearedSecretArenas: SecretArenaId[];
  discoveredSecretLocations: SecretLocationId[];
  collectedFragments: string[];
  secretNpcsMet: string[];
  stats: {
    runsPlayed: number;
    victories: number;
    totalKills: number;
    bossesDefeated: number;
    highScore: number;
    bestWave: number;
    bestSurvivalSeconds: number;
  };
}

export interface HUDWeaponSnapshot {
  id: WeaponId;
  name: string;
  role: string;
  rarity: WeaponRarity;
  magAmmo: number;
  magSize: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  ammoType: AmmoType;
}

export interface HUDBossSnapshot {
  id: BossId;
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  phase: number;
  accentColor: string;
}

export interface HUDStateSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  xp: number;
  xpToNext: number;
  level: number;
  pendingMutations: number;
  wave: number;
  regionId: ArenaThemeId;
  regionName: string;
  activeSecretArena?: {
    id: SecretArenaId;
    name: string;
    challengeTitle: string;
    accentColor: string;
  } | null;
  hasKeycard?: boolean;
  fragmentsCount?: number;
  secretClueText?: string | null;
  enemiesRemaining: number;
  portalActive: boolean;
  score: number;
  scrapEarned: number;
  kills: number;
  elapsedSeconds: number;
  specialCooldown: number;
  specialMaxCooldown: number;
  specialName: string;
  dashCooldown: number;
  dashMaxCooldown: number;
  activeSlot: 0 | 1;
  weapons: [HUDWeaponSnapshot, HUDWeaponSnapshot | null];
  mutations: Partial<Record<MutationId, number>>;
  boss: HUDBossSnapshot | null;
  bannerText: string | null;
  waveObjectiveText?: string | null;
  lowHp: boolean;
  downed?: boolean;
  reviveProgress?: number;
  coopRoomCode?: string;
  coopIsHost?: boolean;
  coopWaitingMutation?: boolean;
  coopSquad?: Array<{
    id: string;
    name: string;
    characterId: CharacterId;
    variantId: string;
    hp: number;
    maxHp: number;
    down: boolean;
    connected: boolean;
    isHost: boolean;
    kills: number;
  }>;
}

export interface RunSummary {
  victory: boolean;
  mode: GameMode;
  characterId: CharacterId;
  variantId?: string;
  regionName: string;
  wave: number;
  level: number;
  kills: number;
  bossesDefeated: number;
  score: number;
  scrapEarned: number;
  elapsedSeconds: number;
  highScore: number;
  isNewBest: boolean;
  bossHpRemainingPct?: number;
  newlyUnlockedVariants?: string[];
}

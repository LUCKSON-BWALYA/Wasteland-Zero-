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
  | 'void_splitter'
  | 'chrono_carbine'
  | 'singularity_lance';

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

export type WeaponCategory =
  | 'pistol'
  | 'smg'
  | 'shotgun'
  | 'rifle'
  | 'sniper'
  | 'heavy'
  | 'flame'
  | 'energy';

export type WeaponUpgradeStatKey =
  | 'damage'
  | 'fireRate'
  | 'accuracy'
  | 'reloadSpeed'
  | 'magCapacity'
  | 'critDamage'
  | 'projectileSpeed'
  | 'stability'
  | 'range';

export type WeaponAttachmentSlot =
  | 'optic'
  | 'barrel'
  | 'magazine'
  | 'grip'
  | 'special_mod';

export type WeaponAttachmentId =
  | 'red_dot'
  | 'holo_sight'
  | 'tactical_scope'
  | 'adv_sniper_scope'
  | 'suppressor'
  | 'extended_barrel'
  | 'precision_barrel'
  | 'heavy_barrel'
  | 'compensator'
  | 'extended_mag'
  | 'quick_reload_mag'
  | 'high_cap_mag'
  | 'specialized_ammo_mag'
  | 'tactical_grip'
  | 'vertical_grip'
  | 'stabilizing_grip'
  | 'heavy_combat_grip'
  | 'ap_rounds'
  | 'incendiary_rounds'
  | 'cryo_rounds'
  | 'electrical_ammo'
  | 'crit_module'
  | 'recoil_module';

export type EquippedAttachmentsMap = Partial<Record<WeaponAttachmentSlot, WeaponAttachmentId>>;

export interface WeaponBuildConfig {
  id: string;
  name: string;
  attachments: EquippedAttachmentsMap;
  createdAt: number;
}

export interface WeaponProgressState {
  level: number; // 1..5
  statRanks: Partial<Record<WeaponUpgradeStatKey, number>>;
  attachments: EquippedAttachmentsMap;
  savedBuilds: WeaponBuildConfig[];
  activeBuildId: string | null;
}

export type SpecialWeaponId =
  | 'thunder_hammer'
  | 'leopard_fire_crossbow'
  | 'void_reaper'
  | 'frostbite_cannon'
  | 'apocalypse';

export type SpecialWeaponDiscoveryState = 'unknown' | 'discovered' | 'unlocked';

export interface WeaponMaterials {
  weaponParts: number;
  advancedComponents: number;
  energyCores: number;
}

export interface SpecialWeaponChallengeProgress {
  bossKills: number;
  electricKillsOrHits: number;
  critKills: number;
  voidOrSecretSurvived: number;
  cryoShatterHits: number;
  highWaveOrReactorCleared: number;
}

export interface SpecialWeaponSaveEntry {
  state: SpecialWeaponDiscoveryState;
  level: number; // 1..5 once unlocked
  fragments: number; // 0..5+
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  category: WeaponCategory;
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
  isLoopHidden?: boolean;
  loopUnlockRequirement?: number;
}

export interface WeaponInstance {
  defId: WeaponId;
  rarity: WeaponRarity;
  magAmmo: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadProgress: number; // 0..1
  isTemporarySpecial?: boolean;
  specialWeaponId?: SpecialWeaponId;
  finiteCharges?: number;
  maxFiniteCharges?: number;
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
export type MobileControlLayout = 'standard' | 'compact' | 'custom';

export type KeyBindAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'reload'
  | 'dash'
  | 'interact'
  | 'switchWeapon'
  | 'special'
  | 'pause';

export type KeyBindingsConfig = Record<KeyBindAction, string>;

export type MobileControlId =
  | 'moveStick'
  | 'aimStick'
  | 'fire'
  | 'reload'
  | 'switch'
  | 'dash'
  | 'special'
  | 'interact';

export type MobileControlOffsets = Partial<Record<MobileControlId, { x: number; y: number }>>;

export interface ControlSettings {
  controlMode: ControlMode;
  autoFire: boolean;
  autoPickupWeapons: boolean;
  joystickSensitivity: number; // 0.5 .. 2.0
  showTouchControls: 'auto' | 'always' | 'off';
  mobileLayout: MobileControlLayout;
  mobileButtonScale: number; // 0.75 .. 1.35
  mobileButtonOffsets: MobileControlOffsets;
  controlOpacity: number; // 0.35 .. 1.0
  hudScale: number; // 0.75 .. 1.25
  hudVisibility: HudVisibilityMode;
  showWaveObjective: boolean;
  showCombatStats: boolean;
  swapSticks: boolean;
  hapticsEnabled: boolean;
  keyBindings: KeyBindingsConfig;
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
  materials: WeaponMaterials;
  selectedCharacter: CharacterId;
  selectedMode: GameMode;
  unlockedCharacters: CharacterId[];
  unlockedWeapons: WeaponId[];
  unlockedLoopAbilities: CharacterId[];
  unlockedAttachments: WeaponAttachmentId[];
  weaponProgression: Partial<Record<WeaponId, WeaponProgressState>>;
  equippedSpecialWeapon: SpecialWeaponId | null;
  specialWeapons: Partial<Record<SpecialWeaponId, SpecialWeaponSaveEntry>>;
  specialChallenges: SpecialWeaponChallengeProgress;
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
    bestLoop: number;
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
  upgradeLevel?: number;
  attachments?: EquippedAttachmentsMap;
  isTemporarySpecial?: boolean;
  specialWeaponId?: SpecialWeaponId;
  specialAccentColor?: string;
  finiteCharges?: number;
  maxFiniteCharges?: number;
}

export interface HUDSpecialWeaponSnapshot {
  id: SpecialWeaponId;
  name: string;
  categoryLabel: string;
  accentColor: string;
  level: number;
  cooldown: number;
  maxCooldown: number;
  charges: number;
  maxCharges: number;
  heat: number; // 0..100 (for Apocalypse instability/heat)
  overheated: boolean;
  resourceLabel: string;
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

export interface HUDNearbyPrompt {
  kind: 'weapon' | 'shrine' | 'extract' | 'rift';
  label: string;
  keyLabel: string;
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
  loopCount?: number;
  loopUniverseName?: string | null;
  loopAnomalyName?: string | null;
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
  comboCount?: number;
  overdriveActive?: boolean;
  specialCooldown: number;
  specialMaxCooldown: number;
  specialName: string;
  dashCooldown: number;
  dashMaxCooldown: number;
  activeSlot: 0 | 1;
  weapons: [HUDWeaponSnapshot, HUDWeaponSnapshot | null];
  nearbyPrompt?: HUDNearbyPrompt | null;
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
  loopCount?: number;
  level: number;
  kills: number;
  bossesDefeated: number;
  score: number;
  scrapEarned: number;
  materialsEarned?: Partial<WeaponMaterials>;
  elapsedSeconds: number;
  highScore: number;
  isNewBest: boolean;
  bossHpRemainingPct?: number;
  newlyUnlockedVariants?: string[];
  newlyDiscoveredSpecials?: SpecialWeaponId[];
  newlyUnlockedHiddenWeapons?: WeaponId[];
  newlyUnlockedLoopAbilities?: CharacterId[];
  achievementsEarned?: string[];
}

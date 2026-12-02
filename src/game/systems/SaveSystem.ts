import {
  CHARACTERS,
  CHARACTER_VARIANTS,
  DEFAULT_UNLOCKED_VARIANTS,
  EVOLUTION_COSTS,
  getDefaultVariantId,
  getVariantById,
} from '../data/characters';
import {
  DEFAULT_UNLOCKED_ATTACHMENTS,
  ATTACHMENTS,
  isAttachmentCompatibleWithWeapon,
  validateAttachmentConfiguration,
} from '../data/attachments';
import {
  SPECIAL_WEAPON_ORDER,
  SPECIAL_WEAPONS,
  evaluateSpecialWeaponChallenge,
  getSpecialWeaponUpgradeCost,
} from '../data/specialWeapons';
import {
  MAX_WEAPON_LEVEL,
  canAffordCost,
  createDefaultWeaponProgress,
  getWeaponLevelUpgradeCost,
  getWeaponStatAvailableCap,
  getWeaponStatUpgradeCost,
} from '../data/weaponProgression';
import { WEAPONS } from '../data/weapons';
import {
  DEFAULT_KEY_BINDINGS,
  getLoopUnlockedWeaponForTransition,
  KEY_BIND_ORDER,
  MOBILE_CONTROL_META,
} from '../data/loopProgression';
import type {
  CharacterId,
  ControlSettings,
  EquippedAttachmentsMap,
  GameMode,
  KeyBindingsConfig,
  MobileControlOffsets,
  PermanentUpgradeId,
  RunSummary,
  SaveData,
  SecretArenaId,
  SecretLocationId,
  SpecialWeaponChallengeProgress,
  SpecialWeaponId,
  SpecialWeaponSaveEntry,
  WeaponAttachmentId,
  WeaponAttachmentSlot,
  WeaponId,
  WeaponMaterials,
  WeaponProgressState,
  WeaponUpgradeStatKey,
} from '../types';

const STORAGE_KEY = 'wasteland_zero_save_v1';

export interface PermanentUpgradeDef {
  id: PermanentUpgradeId;
  tier: 1 | 2 | 3;
  category: string;
  name: string;
  desc: string;
  statSummary: string;
  maxLevel: number;
  costs: readonly number[];
}

export const PERMANENT_UPGRADES: PermanentUpgradeDef[] = [
  {
    id: 'hull_plating',
    tier: 1,
    category: 'Survivability',
    name: 'Reinforced Vest',
    desc: '+16 maximum HP per rank across all survivors.',
    statSummary: '+16 Max HP / rank',
    maxLevel: 5,
    costs: [150, 240, 360, 520, 720],
  },
  {
    id: 'salvage_magnet',
    tier: 1,
    category: 'Logistics',
    name: 'Salvage Magnet',
    desc: '+24px pickup radius & +6% scrap yield per rank.',
    statSummary: '+24px Magnet · +6% Scrap / rank',
    maxLevel: 4,
    costs: [175, 275, 400, 560],
  },
  {
    id: 'field_boots',
    tier: 1,
    category: 'Mobility',
    name: 'Kinetic Treads',
    desc: '+10 movement speed per rank for agile evasion.',
    statSummary: '+10 Move Speed / rank',
    maxLevel: 5,
    costs: [200, 320, 480, 680, 920],
  },
  {
    id: 'rapid_holster',
    tier: 1,
    category: 'Handling',
    name: 'Quick-Load Rig',
    desc: '+8% faster reload speed & +4% fire rate per rank.',
    statSummary: '+8% Reload · +4% ROF / rank',
    maxLevel: 5,
    costs: [250, 400, 580, 800, 1080],
  },
  {
    id: 'reserve_ammo',
    tier: 2,
    category: 'Munitions',
    name: 'Tactical Bandolier',
    desc: '+18% max reserve ammo & +10% ammo drop yield per rank.',
    statSummary: '+18% Reserve · +10% Ammo / rank',
    maxLevel: 5,
    costs: [300, 460, 660, 900, 1200],
  },
  {
    id: 'weapon_calibration',
    tier: 2,
    category: 'Firepower',
    name: 'Ballistic Rifling',
    desc: '+7% weapon damage per rank across every firearm.',
    statSummary: '+7% Weapon DMG / rank',
    maxLevel: 5,
    costs: [350, 540, 780, 1080, 1450],
  },
  {
    id: 'precision_optics',
    tier: 2,
    category: 'Precision',
    name: 'Precision Optics',
    desc: '+4% critical hit chance & +8% critical hit damage per rank.',
    statSummary: '+4% Crit · +8% Crit DMG / rank',
    maxLevel: 5,
    costs: [400, 620, 890, 1220, 1600],
  },
  {
    id: 'reactor_capacitor',
    tier: 3,
    category: 'Special Tech',
    name: 'Flux Capacitor',
    desc: '-7% dash & special cooldowns and +10% special ability power per rank.',
    statSummary: '-7% CD · +10% Special Power / rank',
    maxLevel: 5,
    costs: [500, 760, 1080, 1480, 1950],
  },
  {
    id: 'nano_armor',
    tier: 3,
    category: 'Apex Defense',
    name: 'Reactive Carapace',
    desc: '+5% damage resistance & +8 rechargeable energy shield per rank.',
    statSummary: '+5% Armor · +8 Shield / rank',
    maxLevel: 4,
    costs: [700, 1050, 1500, 2100],
  },
];

export function getPermanentUpgradeCost(
  def: Pick<PermanentUpgradeDef, 'costs'>,
  currentRank: number,
): number {
  const idx = Math.max(0, Math.floor(currentRank));
  if (idx >= def.costs.length) return 0;
  return def.costs[idx];
}

export function getDefaultControlSettings(): ControlSettings {
  return {
    controlMode: 'auto',
    autoFire: false,
    autoPickupWeapons: false,
    joystickSensitivity: 1.0,
    showTouchControls: 'auto',
    mobileLayout: 'standard',
    mobileButtonScale: 1.0,
    mobileButtonOffsets: {},
    controlOpacity: 0.78,
    hudScale: 1.0,
    hudVisibility: 'full',
    showWaveObjective: true,
    showCombatStats: true,
    swapSticks: false,
    hapticsEnabled: true,
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
    musicVolume: 0.45,
    sfxVolume: 0.75,
    muted: false,
  };
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function normalizeKeyBindings(
  raw: Partial<KeyBindingsConfig> | undefined,
  base: KeyBindingsConfig,
): KeyBindingsConfig {
  const out: KeyBindingsConfig = { ...DEFAULT_KEY_BINDINGS, ...base };
  if (!raw || typeof raw !== 'object') return out;
  for (const action of KEY_BIND_ORDER) {
    const val = raw[action];
    if (typeof val === 'string' && val.trim().length > 0) {
      out[action] = val.trim();
    }
  }
  return out;
}

function normalizeMobileOffsets(
  raw: MobileControlOffsets | undefined,
  base: MobileControlOffsets,
): MobileControlOffsets {
  const source = raw ?? base ?? {};
  const out: MobileControlOffsets = {};
  for (const meta of MOBILE_CONTROL_META) {
    const pt = source[meta.id];
    if (pt && typeof pt === 'object') {
      out[meta.id] = {
        x: Math.round(clampNumber(pt.x, -260, 260, 0)),
        y: Math.round(clampNumber(pt.y, -220, 220, 0)),
      };
    }
  }
  return out;
}

export function normalizeControlSettings(
  raw?: Partial<ControlSettings>,
  base: ControlSettings = getDefaultControlSettings(),
): ControlSettings {
  const merged = { ...base, ...(raw ?? {}) };
  // Keep controlMode and legacy showTouchControls synchronized
  let controlMode = merged.controlMode;
  let showTouchControls = merged.showTouchControls;
  if (raw && raw.controlMode !== undefined && raw.showTouchControls === undefined) {
    showTouchControls =
      raw.controlMode === 'desktop' ? 'off' : raw.controlMode === 'mobile' ? 'always' : 'auto';
  } else if (raw && raw.showTouchControls !== undefined && raw.controlMode === undefined) {
    controlMode =
      raw.showTouchControls === 'off'
        ? 'desktop'
        : raw.showTouchControls === 'always'
          ? 'mobile'
          : 'auto';
  }
  if (controlMode !== 'auto' && controlMode !== 'desktop' && controlMode !== 'mobile') {
    controlMode = 'auto';
  }
  if (
    showTouchControls !== 'auto' &&
    showTouchControls !== 'always' &&
    showTouchControls !== 'off'
  ) {
    showTouchControls =
      controlMode === 'desktop' ? 'off' : controlMode === 'mobile' ? 'always' : 'auto';
  }

  const mobileLayout =
    merged.mobileLayout === 'compact' || merged.mobileLayout === 'custom'
      ? merged.mobileLayout
      : 'standard';

  return {
    controlMode,
    autoFire: Boolean(merged.autoFire),
    autoPickupWeapons: Boolean(merged.autoPickupWeapons),
    joystickSensitivity: clampNumber(merged.joystickSensitivity, 0.5, 2.0, 1.0),
    showTouchControls,
    mobileLayout,
    mobileButtonScale: clampNumber(merged.mobileButtonScale, 0.75, 1.35, 1.0),
    mobileButtonOffsets: normalizeMobileOffsets(raw?.mobileButtonOffsets, base.mobileButtonOffsets),
    controlOpacity: clampNumber(merged.controlOpacity, 0.35, 1.0, 0.78),
    hudScale: clampNumber(merged.hudScale, 0.75, 1.25, 1.0),
    hudVisibility:
      merged.hudVisibility === 'compact' || merged.hudVisibility === 'minimal'
        ? merged.hudVisibility
        : 'full',
    showWaveObjective: merged.showWaveObjective !== false,
    showCombatStats: merged.showCombatStats !== false,
    swapSticks: Boolean(merged.swapSticks),
    hapticsEnabled: merged.hapticsEnabled !== false,
    keyBindings: normalizeKeyBindings(raw?.keyBindings, base.keyBindings),
    musicVolume: clampNumber(merged.musicVolume, 0, 1, 0.45),
    sfxVolume: clampNumber(merged.sfxVolume, 0, 1, 0.75),
    muted: Boolean(merged.muted),
  };
}

export function createDefaultSpecialWeaponsMap(): Partial<
  Record<SpecialWeaponId, SpecialWeaponSaveEntry>
> {
  const out: Partial<Record<SpecialWeaponId, SpecialWeaponSaveEntry>> = {};
  for (const id of SPECIAL_WEAPON_ORDER) {
    out[id] = { state: 'unknown', level: 1, fragments: 0 };
  }
  return out;
}

export function createDefaultSaveData(): SaveData {
  return {
    version: 3,
    scrap: 0,
    materials: {
      weaponParts: 4,
      advancedComponents: 0,
      energyCores: 0,
    },
    selectedCharacter: 'raven',
    selectedMode: 'survival',
    unlockedCharacters: ['raven'],
    unlockedWeapons: ['pistol', 'revolver', 'shotgun', 'assault_rifle', 'smg'],
    unlockedLoopAbilities: [],
    unlockedAttachments: [...DEFAULT_UNLOCKED_ATTACHMENTS],
    weaponProgression: {},
    equippedSpecialWeapon: null,
    specialWeapons: createDefaultSpecialWeaponsMap(),
    specialChallenges: {
      bossKills: 0,
      electricKillsOrHits: 0,
      critKills: 0,
      voidOrSecretSurvived: 0,
      cryoShatterHits: 0,
      highWaveOrReactorCleared: 0,
    },
    selectedVariants: {
      raven: 'raven_standard',
    },
    unlockedVariants: [...DEFAULT_UNLOCKED_VARIANTS],
    survivorRanks: {},
    permanentUpgrades: {
      hull_plating: 0,
      weapon_calibration: 0,
      rapid_holster: 0,
      field_boots: 0,
      reactor_capacitor: 0,
      nano_armor: 0,
      salvage_magnet: 0,
      reserve_ammo: 0,
      precision_optics: 0,
    },
    settings: getDefaultControlSettings(),
    discoveredSecretArenas: [],
    clearedSecretArenas: [],
    discoveredSecretLocations: [],
    collectedFragments: [],
    secretNpcsMet: [],
    stats: {
      runsPlayed: 0,
      victories: 0,
      totalKills: 0,
      bossesDefeated: 0,
      highScore: 0,
      bestWave: 0,
      bestLoop: 0,
      bestSurvivalSeconds: 0,
    },
  };
}

export class SaveSystem {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    const defaults = createDefaultSaveData();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const mergedUnlockedVariants = new Set<string>([
        ...defaults.unlockedVariants,
        ...(Array.isArray(parsed.unlockedVariants) ? parsed.unlockedVariants : []),
      ]);
      const mergedUnlockedAttachments = new Set<WeaponAttachmentId>([
        ...defaults.unlockedAttachments,
        ...(Array.isArray(parsed.unlockedAttachments) ? parsed.unlockedAttachments : []),
      ]);
      const mergedSpecialWeapons = createDefaultSpecialWeaponsMap();
      if (parsed.specialWeapons) {
        for (const id of SPECIAL_WEAPON_ORDER) {
          const entry = parsed.specialWeapons[id];
          if (entry) {
            mergedSpecialWeapons[id] = {
              state:
                entry.state === 'unlocked' || entry.state === 'discovered'
                  ? entry.state
                  : 'unknown',
              level: clampNumber(entry.level, 1, 5, 1),
              fragments: Math.max(0, Math.floor(entry.fragments ?? 0)),
            };
          }
        }
      }

      const rawBosses =
        typeof parsed.stats?.bossesDefeated === 'number' ? parsed.stats.bossesDefeated : 0;

      return {
        ...defaults,
        ...parsed,
        version: 3,
        scrap:
          typeof parsed.scrap === 'number' && Number.isFinite(parsed.scrap)
            ? Math.max(0, Math.round(parsed.scrap))
            : defaults.scrap,
        materials: {
          weaponParts: Math.max(
            0,
            Math.round(parsed.materials?.weaponParts ?? defaults.materials.weaponParts),
          ),
          advancedComponents: Math.max(
            0,
            Math.round(
              parsed.materials?.advancedComponents ?? defaults.materials.advancedComponents,
            ),
          ),
          energyCores: Math.max(
            0,
            Math.round(parsed.materials?.energyCores ?? defaults.materials.energyCores),
          ),
        },
        unlockedAttachments: Array.from(mergedUnlockedAttachments),
        weaponProgression: { ...(parsed.weaponProgression ?? {}) },
        equippedSpecialWeapon:
          parsed.equippedSpecialWeapon &&
          mergedSpecialWeapons[parsed.equippedSpecialWeapon]?.state === 'unlocked'
            ? parsed.equippedSpecialWeapon
            : null,
        specialWeapons: mergedSpecialWeapons,
        specialChallenges: {
          ...defaults.specialChallenges,
          ...(parsed.specialChallenges ?? {}),
          bossKills: Math.max(rawBosses, parsed.specialChallenges?.bossKills ?? 0),
        },
        permanentUpgrades: {
          ...defaults.permanentUpgrades,
          ...(parsed.permanentUpgrades ?? {}),
        },
        settings: normalizeControlSettings(parsed.settings, defaults.settings),
        stats: {
          ...defaults.stats,
          ...(parsed.stats ?? {}),
        },
        selectedVariants: {
          ...defaults.selectedVariants,
          ...(parsed.selectedVariants ?? {}),
        },
        unlockedVariants: Array.from(mergedUnlockedVariants),
        survivorRanks: {
          ...(parsed.survivorRanks ?? {}),
        },
        unlockedCharacters: Array.isArray(parsed.unlockedCharacters)
          ? parsed.unlockedCharacters
          : defaults.unlockedCharacters,
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
          ? Array.from(new Set<WeaponId>(['pistol', ...parsed.unlockedWeapons]))
          : defaults.unlockedWeapons,
        unlockedLoopAbilities: Array.isArray(parsed.unlockedLoopAbilities)
          ? Array.from(new Set<CharacterId>(parsed.unlockedLoopAbilities))
          : defaults.unlockedLoopAbilities,
        discoveredSecretArenas: Array.isArray(parsed.discoveredSecretArenas)
          ? Array.from(new Set<SecretArenaId>(parsed.discoveredSecretArenas))
          : defaults.discoveredSecretArenas,
        clearedSecretArenas: Array.isArray(parsed.clearedSecretArenas)
          ? Array.from(new Set<SecretArenaId>(parsed.clearedSecretArenas))
          : defaults.clearedSecretArenas,
        discoveredSecretLocations: Array.isArray(parsed.discoveredSecretLocations)
          ? Array.from(new Set<SecretLocationId>(parsed.discoveredSecretLocations))
          : defaults.discoveredSecretLocations,
        collectedFragments: Array.isArray(parsed.collectedFragments)
          ? Array.from(new Set<string>(parsed.collectedFragments))
          : defaults.collectedFragments,
        secretNpcsMet: Array.isArray(parsed.secretNpcsMet)
          ? Array.from(new Set<string>(parsed.secretNpcsMet))
          : defaults.secretNpcsMet,
      };
    } catch {
      return defaults;
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  getData(): SaveData {
    return this.data;
  }

  getSelectedVariantId(charId: CharacterId = this.data.selectedCharacter): string {
    const vId = this.data.selectedVariants[charId];
    if (vId && this.data.unlockedVariants.includes(vId)) {
      return vId;
    }
    return getDefaultVariantId(charId);
  }

  getSurvivorRank(charId: CharacterId): number {
    return this.data.survivorRanks[charId] ?? 0;
  }

  updateSettings(partial: Partial<ControlSettings>): SaveData {
    this.data.settings = normalizeControlSettings(partial, this.data.settings);
    this.save();
    return this.data;
  }

  resetControlSettings(): SaveData {
    const defaults = getDefaultControlSettings();
    this.data.settings = {
      ...defaults,
      musicVolume: this.data.settings.musicVolume,
      sfxVolume: this.data.settings.sfxVolume,
      muted: this.data.settings.muted,
    };
    this.save();
    return this.data;
  }

  selectCharacter(id: CharacterId): SaveData {
    if (this.data.unlockedCharacters.includes(id)) {
      this.data.selectedCharacter = id;
      if (!this.data.selectedVariants[id]) {
        this.data.selectedVariants[id] = getDefaultVariantId(id);
      }
      this.save();
    }
    return this.data;
  }

  selectVariant(charId: CharacterId, variantId: string): SaveData {
    const v = getVariantById(variantId);
    if (!v || v.characterId !== charId) return this.data;
    if (v.unlockType === 'default' || this.data.unlockedVariants.includes(variantId)) {
      this.data.selectedVariants[charId] = variantId;
      this.save();
    }
    return this.data;
  }

  unlockVariantWithScrap(variantId: string): { ok: boolean; data: SaveData } {
    const v = getVariantById(variantId);
    if (!v) return { ok: false, data: this.data };
    if (this.data.unlockedVariants.includes(variantId)) {
      this.data.selectedVariants[v.characterId] = variantId;
      this.save();
      return { ok: true, data: this.data };
    }
    const cost = v.unlockCost ?? 120;
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.unlockedVariants.push(variantId);
    this.data.selectedVariants[v.characterId] = variantId;
    this.save();
    return { ok: true, data: this.data };
  }

  evolveSurvivor(charId: CharacterId): { ok: boolean; data: SaveData } {
    if (!this.data.unlockedCharacters.includes(charId)) {
      return { ok: false, data: this.data };
    }
    const rank = this.getSurvivorRank(charId);
    if (rank >= EVOLUTION_COSTS.length) return { ok: false, data: this.data };
    const cost = EVOLUTION_COSTS[rank];
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.survivorRanks[charId] = rank + 1;
    this.save();
    return { ok: true, data: this.data };
  }

  selectMode(mode: GameMode): SaveData {
    this.data.selectedMode = mode;
    this.save();
    return this.data;
  }

  unlockCharacter(id: CharacterId): { ok: boolean; data: SaveData } {
    if (this.data.unlockedCharacters.includes(id)) {
      this.data.selectedCharacter = id;
      this.save();
      return { ok: true, data: this.data };
    }
    const cost = CHARACTERS[id].unlockCost;
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.unlockedCharacters.push(id);
    this.data.selectedCharacter = id;
    if (!this.data.selectedVariants[id]) {
      this.data.selectedVariants[id] = getDefaultVariantId(id);
    }
    this.save();
    return { ok: true, data: this.data };
  }

  unlockWeapon(id: WeaponId): { ok: boolean; data: SaveData } {
    if (this.data.unlockedWeapons.includes(id)) {
      return { ok: true, data: this.data };
    }
    const cost = WEAPONS[id].unlockCost;
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.unlockedWeapons.push(id);
    this.save();
    return { ok: true, data: this.data };
  }

  buyPermanentUpgrade(id: PermanentUpgradeId): { ok: boolean; data: SaveData } {
    const def = PERMANENT_UPGRADES.find((u) => u.id === id);
    if (!def) return { ok: false, data: this.data };
    const rank = this.data.permanentUpgrades[id] ?? 0;
    if (rank >= def.maxLevel) return { ok: false, data: this.data };
    const cost = getPermanentUpgradeCost(def, rank);
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.permanentUpgrades[id] = rank + 1;
    this.save();
    return { ok: true, data: this.data };
  }

  recordRun(summary: Omit<RunSummary, 'highScore' | 'isNewBest'>): RunSummary {
    const prevBest = this.data.stats.highScore;
    const isNewBest = summary.score > prevBest;
    const earned = Number.isFinite(summary.scrapEarned)
      ? Math.max(0, Math.round(summary.scrapEarned))
      : 0;

    this.data.scrap = Math.max(0, Math.round(this.data.scrap)) + earned;
    this.data.stats.runsPlayed += 1;
    if (summary.victory) this.data.stats.victories += 1;
    this.data.stats.totalKills += summary.kills;
    this.data.stats.bossesDefeated += summary.bossesDefeated;
    this.data.stats.highScore = Math.max(prevBest, summary.score);
    this.data.stats.bestWave = Math.max(this.data.stats.bestWave, summary.wave);
    this.data.stats.bestLoop = Math.max(this.data.stats.bestLoop, summary.loopCount ?? 0);
    this.data.stats.bestSurvivalSeconds = Math.max(
      this.data.stats.bestSurvivalSeconds,
      Math.round(summary.elapsedSeconds),
    );

    const newlyUnlockedVariants: string[] = [];
    for (const v of CHARACTER_VARIANTS) {
      if (this.data.unlockedVariants.includes(v.id)) continue;
      const charMatches = v.characterId === summary.characterId;
      if (v.unlockType === 'wave' && v.unlockWave && summary.wave >= v.unlockWave) {
        if (charMatches || v.characterId === 'raven') {
          this.data.unlockedVariants.push(v.id);
          newlyUnlockedVariants.push(v.name);
        }
      } else if (
        v.unlockType === 'boss' &&
        v.unlockBosses &&
        summary.bossesDefeated >= v.unlockBosses
      ) {
        if (charMatches || (v.characterId === 'raven' && summary.victory)) {
          this.data.unlockedVariants.push(v.id);
          newlyUnlockedVariants.push(v.name);
        }
      }
    }

    this.save();

    return {
      ...summary,
      highScore: this.data.stats.highScore,
      isNewBest,
      newlyUnlockedVariants,
    };
  }

  getWeaponProgress(weaponId: WeaponId): WeaponProgressState {
    const existing = this.data.weaponProgression[weaponId];
    if (existing) return existing;
    return createDefaultWeaponProgress();
  }

  private ensureWeaponProgress(weaponId: WeaponId): WeaponProgressState {
    if (!this.data.weaponProgression[weaponId]) {
      this.data.weaponProgression[weaponId] = createDefaultWeaponProgress();
    }
    return this.data.weaponProgression[weaponId]!;
  }

  private spendCost(cost: { scrap: number; materials: Partial<WeaponMaterials> }): boolean {
    if (!canAffordCost(this.data.scrap, this.data.materials, cost)) return false;
    this.data.scrap -= cost.scrap;
    this.data.materials.weaponParts -= cost.materials.weaponParts ?? 0;
    this.data.materials.advancedComponents -= cost.materials.advancedComponents ?? 0;
    this.data.materials.energyCores -= cost.materials.energyCores ?? 0;
    return true;
  }

  addMaterials(delta: Partial<WeaponMaterials>): SaveData {
    this.data.materials.weaponParts = Math.max(
      0,
      this.data.materials.weaponParts + Math.round(delta.weaponParts ?? 0),
    );
    this.data.materials.advancedComponents = Math.max(
      0,
      this.data.materials.advancedComponents + Math.round(delta.advancedComponents ?? 0),
    );
    this.data.materials.energyCores = Math.max(
      0,
      this.data.materials.energyCores + Math.round(delta.energyCores ?? 0),
    );
    this.save();
    return this.data;
  }

  upgradeWeaponLevel(weaponId: WeaponId): { ok: boolean; data: SaveData; reason?: string } {
    if (!this.data.unlockedWeapons.includes(weaponId)) {
      return { ok: false, data: this.data, reason: 'Weapon not unlocked' };
    }
    const prog = this.ensureWeaponProgress(weaponId);
    if (prog.level >= MAX_WEAPON_LEVEL) {
      return { ok: false, data: this.data, reason: 'Max weapon level reached' };
    }
    const cost = getWeaponLevelUpgradeCost(weaponId, prog.level);
    if (!cost || !this.spendCost(cost)) {
      return { ok: false, data: this.data, reason: 'Insufficient Scrap or Materials' };
    }
    prog.level += 1;
    this.save();
    return { ok: true, data: this.data };
  }

  upgradeWeaponStat(
    weaponId: WeaponId,
    stat: WeaponUpgradeStatKey,
  ): { ok: boolean; data: SaveData; reason?: string } {
    if (!this.data.unlockedWeapons.includes(weaponId)) {
      return { ok: false, data: this.data, reason: 'Weapon not unlocked' };
    }
    const prog = this.ensureWeaponProgress(weaponId);
    const currentRank = prog.statRanks[stat] ?? 0;
    const cap = getWeaponStatAvailableCap(weaponId, prog.level, stat);
    if (currentRank >= cap) {
      return {
        ok: false,
        data: this.data,
        reason:
          prog.level < MAX_WEAPON_LEVEL
            ? `Upgrade weapon to Level ${prog.level + 1} to unlock next rank`
            : 'Category cap reached',
      };
    }
    const cost = getWeaponStatUpgradeCost(weaponId, stat, currentRank);
    if (!cost || !this.spendCost(cost)) {
      return { ok: false, data: this.data, reason: 'Insufficient Scrap or Materials' };
    }
    prog.statRanks[stat] = currentRank + 1;
    this.save();
    return { ok: true, data: this.data };
  }

  unlockAttachment(attId: WeaponAttachmentId): { ok: boolean; data: SaveData; reason?: string } {
    if (this.data.unlockedAttachments.includes(attId)) {
      return { ok: true, data: this.data };
    }
    const def = ATTACHMENTS[attId];
    if (!def) return { ok: false, data: this.data, reason: 'Unknown attachment' };
    if (!this.spendCost(def.unlockCost)) {
      return { ok: false, data: this.data, reason: 'Insufficient Scrap or Materials' };
    }
    this.data.unlockedAttachments.push(attId);
    this.save();
    return { ok: true, data: this.data };
  }

  equipAttachment(
    weaponId: WeaponId,
    slot: WeaponAttachmentSlot,
    attId: WeaponAttachmentId | null,
  ): { ok: boolean; data: SaveData; reason?: string } {
    const prog = this.ensureWeaponProgress(weaponId);
    if (attId === null) {
      delete prog.attachments[slot];
      prog.activeBuildId = null;
      this.save();
      return { ok: true, data: this.data };
    }

    if (!this.data.unlockedAttachments.includes(attId)) {
      return { ok: false, data: this.data, reason: 'Craft attachment first' };
    }
    const def = ATTACHMENTS[attId];
    if (!def || def.slot !== slot) {
      return { ok: false, data: this.data, reason: 'Invalid attachment slot' };
    }
    const compat = isAttachmentCompatibleWithWeapon(attId, weaponId);
    if (!compat.compatible) {
      return { ok: false, data: this.data, reason: compat.reason };
    }

    const nextMap: EquippedAttachmentsMap = { ...prog.attachments, [slot]: attId };
    const validation = validateAttachmentConfiguration(weaponId, nextMap);
    if (!validation.valid) {
      return { ok: false, data: this.data, reason: validation.errors[0] };
    }

    prog.attachments = nextMap;
    prog.activeBuildId = null;
    this.save();
    return { ok: true, data: this.data };
  }

  saveWeaponBuild(
    weaponId: WeaponId,
    name: string,
  ): { ok: boolean; data: SaveData; buildId?: string } {
    const prog = this.ensureWeaponProgress(weaponId);
    const trimmed = name.trim().slice(0, 24) || `Build ${prog.savedBuilds.length + 1}`;
    const buildId = `bld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (prog.savedBuilds.length >= 4) {
      prog.savedBuilds.shift();
    }
    prog.savedBuilds.push({
      id: buildId,
      name: trimmed,
      attachments: { ...prog.attachments },
      createdAt: Date.now(),
    });
    prog.activeBuildId = buildId;
    this.save();
    return { ok: true, data: this.data, buildId };
  }

  renameWeaponBuild(weaponId: WeaponId, buildId: string, nextName: string): SaveData {
    const prog = this.ensureWeaponProgress(weaponId);
    const found = prog.savedBuilds.find((b) => b.id === buildId);
    if (found) {
      const clean = nextName.trim().slice(0, 24);
      if (clean) found.name = clean;
      this.save();
    }
    return this.data;
  }

  applyWeaponBuild(weaponId: WeaponId, buildId: string): { ok: boolean; data: SaveData } {
    const prog = this.ensureWeaponProgress(weaponId);
    const found = prog.savedBuilds.find((b) => b.id === buildId);
    if (!found) return { ok: false, data: this.data };
    const valid = validateAttachmentConfiguration(weaponId, found.attachments);
    if (!valid.valid) return { ok: false, data: this.data };
    prog.attachments = { ...found.attachments };
    prog.activeBuildId = buildId;
    this.save();
    return { ok: true, data: this.data };
  }

  deleteWeaponBuild(weaponId: WeaponId, buildId: string): SaveData {
    const prog = this.ensureWeaponProgress(weaponId);
    prog.savedBuilds = prog.savedBuilds.filter((b) => b.id !== buildId);
    if (prog.activeBuildId === buildId) prog.activeBuildId = null;
    this.save();
    return this.data;
  }

  restoreDefaultWeaponConfig(weaponId: WeaponId): SaveData {
    const prog = this.ensureWeaponProgress(weaponId);
    prog.attachments = {};
    prog.activeBuildId = null;
    this.save();
    return this.data;
  }

  discoverSpecialWeapon(id: SpecialWeaponId): boolean {
    const cur = this.data.specialWeapons[id] ?? { state: 'unknown', level: 1, fragments: 0 };
    if (cur.state !== 'unknown') return false;
    cur.state = 'discovered';
    this.data.specialWeapons[id] = cur;
    this.save();
    return true;
  }

  grantSpecialFragment(id: SpecialWeaponId, amount = 1): { newlyDiscovered: boolean; count: number } {
    const cur = this.data.specialWeapons[id] ?? { state: 'unknown', level: 1, fragments: 0 };
    const newlyDiscovered = cur.state === 'unknown';
    if (newlyDiscovered) {
      cur.state = 'discovered';
    }
    cur.fragments += Math.max(1, Math.floor(amount));
    this.data.specialWeapons[id] = cur;
    this.save();
    return { newlyDiscovered, count: cur.fragments };
  }

  advanceSpecialChallenges(
    delta: Partial<SpecialWeaponChallengeProgress>,
  ): SaveData {
    const sc = this.data.specialChallenges;
    if (delta.bossKills) sc.bossKills += delta.bossKills;
    if (delta.electricKillsOrHits) sc.electricKillsOrHits += delta.electricKillsOrHits;
    if (delta.critKills) sc.critKills += delta.critKills;
    if (delta.voidOrSecretSurvived) sc.voidOrSecretSurvived = Math.max(sc.voidOrSecretSurvived, delta.voidOrSecretSurvived);
    if (delta.cryoShatterHits) sc.cryoShatterHits += delta.cryoShatterHits;
    if (delta.highWaveOrReactorCleared) sc.highWaveOrReactorCleared = Math.max(sc.highWaveOrReactorCleared, delta.highWaveOrReactorCleared);
    this.save();
    return this.data;
  }

  unlockSpecialWeapon(id: SpecialWeaponId): { ok: boolean; data: SaveData; reason?: string } {
    const def = SPECIAL_WEAPONS[id];
    const entry = this.data.specialWeapons[id] ?? { state: 'unknown', level: 1, fragments: 0 };
    if (entry.state === 'unlocked') {
      this.data.equippedSpecialWeapon = id;
      this.save();
      return { ok: true, data: this.data };
    }
    const evalRes = evaluateSpecialWeaponChallenge(id, entry, this.data.specialChallenges);
    if (!evalRes.canUnlock) {
      return {
        ok: false,
        data: this.data,
        reason: !evalRes.challengeMet
          ? 'Complete acquisition challenge first'
          : `Need ${def.fragmentsRequired} fragments`,
      };
    }
    if (!this.spendCost(def.craftCost)) {
      return { ok: false, data: this.data, reason: 'Insufficient Scrap or Materials' };
    }
    entry.state = 'unlocked';
    entry.fragments = Math.max(0, entry.fragments - def.fragmentsRequired);
    entry.level = Math.max(1, entry.level);
    this.data.specialWeapons[id] = entry;
    this.data.equippedSpecialWeapon = id;
    this.save();
    return { ok: true, data: this.data };
  }

  equipSpecialWeapon(id: SpecialWeaponId | null): { ok: boolean; data: SaveData } {
    if (id === null) {
      this.data.equippedSpecialWeapon = null;
      this.save();
      return { ok: true, data: this.data };
    }
    const entry = this.data.specialWeapons[id];
    if (!entry || entry.state !== 'unlocked') {
      return { ok: false, data: this.data };
    }
    this.data.equippedSpecialWeapon = id;
    this.save();
    return { ok: true, data: this.data };
  }

  upgradeSpecialWeapon(id: SpecialWeaponId): { ok: boolean; data: SaveData; reason?: string } {
    const entry = this.data.specialWeapons[id];
    if (!entry || entry.state !== 'unlocked') {
      return { ok: false, data: this.data, reason: 'Special weapon locked' };
    }
    const cost = getSpecialWeaponUpgradeCost(entry.level);
    if (!cost) {
      return { ok: false, data: this.data, reason: 'Max level reached' };
    }
    if (entry.fragments < cost.fragments) {
      return { ok: false, data: this.data, reason: `Need ${cost.fragments} Fragments` };
    }
    if (!this.spendCost({ scrap: cost.scrap, materials: cost.materials })) {
      return { ok: false, data: this.data, reason: 'Insufficient Scrap or Materials' };
    }
    entry.fragments -= cost.fragments;
    entry.level += 1;
    this.save();
    return { ok: true, data: this.data };
  }

  recordSecretArenaDiscovered(id: SecretArenaId): boolean {
    if (this.data.discoveredSecretArenas.includes(id)) return false;
    this.data.discoveredSecretArenas.push(id);
    if (id === 'void_chamber' || id === 'blacksite') {
      this.discoverSpecialWeapon('void_reaper');
    }
    if (id === 'sunken_reactor') {
      this.discoverSpecialWeapon('frostbite_cannon');
    }
    this.save();
    return true;
  }

  recordSecretArenaCleared(id: SecretArenaId): boolean {
    if (!this.data.discoveredSecretArenas.includes(id)) {
      this.data.discoveredSecretArenas.push(id);
    }
    this.data.specialChallenges.voidOrSecretSurvived = Math.max(
      1,
      this.data.specialChallenges.voidOrSecretSurvived,
    );
    if (this.data.clearedSecretArenas.includes(id)) {
      this.save();
      return false;
    }
    this.data.clearedSecretArenas.push(id);
    this.save();
    return true;
  }

  recordDataFragment(fragmentId: string): boolean {
    if (this.data.collectedFragments.includes(fragmentId)) return false;
    this.data.collectedFragments.push(fragmentId);
    this.save();
    return true;
  }

  recordSecretNpcMet(npcId: string): boolean {
    if (this.data.secretNpcsMet.includes(npcId)) return false;
    this.data.secretNpcsMet.push(npcId);
    this.save();
    return true;
  }

  recordSecretLocationDiscovered(id: SecretLocationId): boolean {
    if (this.data.discoveredSecretLocations.includes(id)) return false;
    this.data.discoveredSecretLocations.push(id);
    this.save();
    return true;
  }

  recordLoopReached(
    loopCount: number,
    characterId: CharacterId,
  ): { unlockedWeapon: WeaponId | null; unlockedAbility: CharacterId | null } {
    this.data.stats.bestLoop = Math.max(this.data.stats.bestLoop, loopCount);
    let unlockedWeapon: WeaponId | null = null;
    for (let l = 1; l <= loopCount; l++) {
      const candidate = getLoopUnlockedWeaponForTransition(l);
      if (candidate && !this.data.unlockedWeapons.includes(candidate)) {
        this.data.unlockedWeapons.push(candidate);
        unlockedWeapon = candidate;
      }
    }
    let unlockedAbility: CharacterId | null = null;
    if (loopCount >= 1 && !this.data.unlockedLoopAbilities.includes(characterId)) {
      this.data.unlockedLoopAbilities.push(characterId);
      unlockedAbility = characterId;
    }
    this.save();
    return { unlockedWeapon, unlockedAbility };
  }

  resetProgress(): SaveData {
    this.data = createDefaultSaveData();
    this.save();
    return this.data;
  }
}

import {
  CHARACTERS,
  CHARACTER_VARIANTS,
  DEFAULT_UNLOCKED_VARIANTS,
  EVOLUTION_COSTS,
  getDefaultVariantId,
  getVariantById,
} from '../data/characters';
import { WEAPONS } from '../data/weapons';
import type {
  CharacterId,
  ControlSettings,
  GameMode,
  PermanentUpgradeId,
  RunSummary,
  SaveData,
  WeaponId,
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

export function createDefaultSaveData(): SaveData {
  return {
    version: 2,
    scrap: 0,
    selectedCharacter: 'raven',
    selectedMode: 'survival',
    unlockedCharacters: ['raven'],
    unlockedWeapons: ['pistol', 'revolver', 'shotgun', 'assault_rifle', 'smg'],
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
    settings: {
      autoFire: false,
      joystickSensitivity: 1.0,
      showTouchControls: 'auto',
      controlOpacity: 0.78,
      swapSticks: false,
      hapticsEnabled: true,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      muted: false,
    },
    stats: {
      runsPlayed: 0,
      victories: 0,
      totalKills: 0,
      bossesDefeated: 0,
      highScore: 0,
      bestWave: 0,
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
      return {
        ...defaults,
        ...parsed,
        version: 2,
        scrap:
          typeof parsed.scrap === 'number' && Number.isFinite(parsed.scrap)
            ? Math.max(0, Math.round(parsed.scrap))
            : defaults.scrap,
        permanentUpgrades: {
          ...defaults.permanentUpgrades,
          ...(parsed.permanentUpgrades ?? {}),
        },
        settings: {
          ...defaults.settings,
          ...(parsed.settings ?? {}),
        },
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
    this.data.settings = { ...this.data.settings, ...partial };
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

  resetProgress(): SaveData {
    this.data = createDefaultSaveData();
    this.save();
    return this.data;
  }
}

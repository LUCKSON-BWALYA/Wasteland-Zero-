import { CHARACTERS } from '../data/characters';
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

export const PERMANENT_UPGRADES: Array<{
  id: PermanentUpgradeId;
  name: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}> = [
  {
    id: 'hull_plating',
    name: 'Reinforced Vest',
    desc: '+12 maximum HP per rank across all survivors.',
    maxLevel: 6,
    baseCost: 35,
    costStep: 25,
  },
  {
    id: 'weapon_calibration',
    name: 'Ballistic Rifling',
    desc: '+6% weapon damage per rank.',
    maxLevel: 6,
    baseCost: 45,
    costStep: 35,
  },
  {
    id: 'field_boots',
    name: 'Kinetic Treads',
    desc: '+10 movement speed per rank.',
    maxLevel: 5,
    baseCost: 30,
    costStep: 25,
  },
  {
    id: 'salvage_magnet',
    name: 'Salvage Magnet',
    desc: '+22px pickup attraction radius per rank.',
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    id: 'reserve_ammo',
    name: 'Tactical Bandolier',
    desc: '+15% reserve ammo capacity per rank.',
    maxLevel: 5,
    baseCost: 30,
    costStep: 25,
  },
];

export function createDefaultSaveData(): SaveData {
  return {
    version: 1,
    scrap: 0,
    selectedCharacter: 'raven',
    selectedMode: 'survival',
    unlockedCharacters: ['raven'],
    unlockedWeapons: ['revolver', 'shotgun', 'assault_rifle', 'smg'],
    permanentUpgrades: {
      hull_plating: 0,
      weapon_calibration: 0,
      field_boots: 0,
      salvage_magnet: 0,
      reserve_ammo: 0,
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
      return {
        ...defaults,
        ...parsed,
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
        unlockedCharacters: Array.isArray(parsed.unlockedCharacters)
          ? parsed.unlockedCharacters
          : defaults.unlockedCharacters,
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
          ? parsed.unlockedWeapons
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

  updateSettings(partial: Partial<ControlSettings>): SaveData {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
    return this.data;
  }

  selectCharacter(id: CharacterId): SaveData {
    if (this.data.unlockedCharacters.includes(id)) {
      this.data.selectedCharacter = id;
      this.save();
    }
    return this.data;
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
    const rank = this.data.permanentUpgrades[id];
    if (rank >= def.maxLevel) return { ok: false, data: this.data };
    const cost = def.baseCost + rank * def.costStep;
    if (this.data.scrap < cost) return { ok: false, data: this.data };
    this.data.scrap -= cost;
    this.data.permanentUpgrades[id] = rank + 1;
    this.save();
    return { ok: true, data: this.data };
  }

  recordRun(summary: Omit<RunSummary, 'highScore' | 'isNewBest'>): RunSummary {
    const prevBest = this.data.stats.highScore;
    const isNewBest = summary.score > prevBest;

    this.data.scrap += summary.scrapEarned;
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
    this.save();

    return {
      ...summary,
      highScore: this.data.stats.highScore,
      isNewBest,
    };
  }

  resetProgress(): SaveData {
    this.data = createDefaultSaveData();
    this.save();
    return this.data;
  }
}

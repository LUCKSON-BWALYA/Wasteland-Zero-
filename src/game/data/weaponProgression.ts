import type { DamageType, StatusApplicationInput } from '../combat/types';
import type {
  EquippedAttachmentsMap,
  WeaponCategory,
  WeaponId,
  WeaponMaterials,
  WeaponProgressState,
  WeaponUpgradeStatKey,
} from '../types';
import { ATTACHMENTS, isAttachmentCompatibleWithWeapon } from './attachments';
import { WEAPONS } from './weapons';

export const MAX_WEAPON_LEVEL = 5;

export interface WeaponStatCategoryDef {
  key: WeaponUpgradeStatKey;
  label: string;
  shortLabel: string;
  desc: string;
  unitSuffix: string;
  /** Per-rank relative effect used for UI readout */
  perRankSummary: string;
}

export const WEAPON_STAT_CATEGORIES: WeaponStatCategoryDef[] = [
  {
    key: 'damage',
    label: 'Damage',
    shortLabel: 'DMG',
    desc: 'Increases base projectile impact damage.',
    unitSuffix: '%',
    perRankSummary: '+6% Base DMG / rank',
  },
  {
    key: 'fireRate',
    label: 'Fire Rate',
    shortLabel: 'ROF',
    desc: 'Accelerates cycling speed and shots per second.',
    unitSuffix: '%',
    perRankSummary: '+5% Fire Rate / rank',
  },
  {
    key: 'accuracy',
    label: 'Accuracy',
    shortLabel: 'ACC',
    desc: 'Tightens projectile dispersion and cone spread.',
    unitSuffix: '%',
    perRankSummary: '-9% Spread / rank',
  },
  {
    key: 'reloadSpeed',
    label: 'Reload Speed',
    shortLabel: 'RLD',
    desc: 'Reduces magazine reload duration.',
    unitSuffix: '%',
    perRankSummary: '-7% Reload Time / rank',
  },
  {
    key: 'magCapacity',
    label: 'Magazine Capacity',
    shortLabel: 'MAG',
    desc: 'Expands magazine and reserve ammunition capacity.',
    unitSuffix: '%',
    perRankSummary: '+12% Mag & Reserve / rank',
  },
  {
    key: 'critDamage',
    label: 'Critical Damage',
    shortLabel: 'CRIT',
    desc: 'Boosts critical strike multiplier and precision.',
    unitSuffix: '%',
    perRankSummary: '+12% Crit DMG & +1.5% Crit / rank',
  },
  {
    key: 'projectileSpeed',
    label: 'Projectile Speed',
    shortLabel: 'VEL',
    desc: 'Increases projectile travel velocity.',
    unitSuffix: '%',
    perRankSummary: '+8% Velocity / rank',
  },
  {
    key: 'stability',
    label: 'Stability',
    shortLabel: 'STB',
    desc: 'Dampens weapon recoil kickback and muzzle climb.',
    unitSuffix: '%',
    perRankSummary: '-11% Recoil / rank',
  },
  {
    key: 'range',
    label: 'Range',
    shortLabel: 'RNG',
    desc: 'Extends effective projectile travel distance.',
    unitSuffix: '%',
    perRankSummary: '+8% Effective Range / rank',
  },
];

const CATEGORY_CAPS: Record<WeaponCategory, Record<WeaponUpgradeStatKey, number>> = {
  pistol: {
    damage: 4,
    fireRate: 4,
    accuracy: 4,
    reloadSpeed: 5,
    magCapacity: 4,
    critDamage: 5,
    projectileSpeed: 4,
    stability: 4,
    range: 4,
  },
  smg: {
    damage: 4,
    fireRate: 4,
    accuracy: 5,
    reloadSpeed: 5,
    magCapacity: 5,
    critDamage: 4,
    projectileSpeed: 4,
    stability: 5,
    range: 4,
  },
  shotgun: {
    damage: 4,
    fireRate: 3,
    accuracy: 4,
    reloadSpeed: 5,
    magCapacity: 4,
    critDamage: 4,
    projectileSpeed: 3,
    stability: 4,
    range: 4,
  },
  rifle: {
    damage: 5,
    fireRate: 4,
    accuracy: 5,
    reloadSpeed: 4,
    magCapacity: 5,
    critDamage: 4,
    projectileSpeed: 4,
    stability: 5,
    range: 5,
  },
  sniper: {
    damage: 5,
    fireRate: 3,
    accuracy: 4,
    reloadSpeed: 5,
    magCapacity: 3,
    critDamage: 5,
    projectileSpeed: 5,
    stability: 4,
    range: 5,
  },
  heavy: {
    damage: 4,
    fireRate: 3,
    accuracy: 3,
    reloadSpeed: 5,
    magCapacity: 3,
    critDamage: 3,
    projectileSpeed: 4,
    stability: 4,
    range: 4,
  },
  flame: {
    damage: 4,
    fireRate: 3,
    accuracy: 2,
    reloadSpeed: 5,
    magCapacity: 5,
    critDamage: 3,
    projectileSpeed: 3,
    stability: 3,
    range: 4,
  },
  energy: {
    damage: 5,
    fireRate: 4,
    accuracy: 4,
    reloadSpeed: 4,
    magCapacity: 4,
    critDamage: 5,
    projectileSpeed: 4,
    stability: 4,
    range: 5,
  },
};

export function createDefaultWeaponProgress(): WeaponProgressState {
  return {
    level: 1,
    statRanks: {},
    attachments: {},
    savedBuilds: [],
    activeBuildId: null,
  };
}

export function getWeaponStatMaxCap(weaponId: WeaponId, stat: WeaponUpgradeStatKey): number {
  const weapon = WEAPONS[weaponId];
  return CATEGORY_CAPS[weapon.category][stat] ?? 4;
}

export function getWeaponStatAvailableCap(
  weaponId: WeaponId,
  weaponLevel: number,
  stat: WeaponUpgradeStatKey,
): number {
  const maxCap = getWeaponStatMaxCap(weaponId, stat);
  const clampedLevel = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(weaponLevel)));
  return Math.min(maxCap, clampedLevel);
}

export interface UpgradeCost {
  scrap: number;
  materials: Partial<WeaponMaterials>;
}

/**
 * Escalating cost for upgrading Weapon Level (1->2 .. 4->5).
 * Energy/Sniper/Heavy weapons require Energy Cores at higher levels.
 */
export function getWeaponLevelUpgradeCost(weaponId: WeaponId, currentLevel: number): UpgradeCost | null {
  if (currentLevel >= MAX_WEAPON_LEVEL) return null;
  const weapon = WEAPONS[weaponId];
  const isAdvancedTier =
    weapon.isEnergy || weapon.isRail || weapon.isExperimental || weapon.category === 'heavy' || weapon.category === 'sniper';

  const table: Record<number, UpgradeCost> = {
    1: { scrap: 90, materials: { weaponParts: 4 } },
    2: { scrap: 165, materials: { weaponParts: 7, advancedComponents: 2 } },
    3: {
      scrap: 270,
      materials: {
        weaponParts: 10,
        advancedComponents: 5,
        energyCores: isAdvancedTier ? 1 : 0,
      },
    },
    4: {
      scrap: 410,
      materials: {
        weaponParts: 14,
        advancedComponents: 8,
        energyCores: isAdvancedTier ? 3 : 1,
      },
    },
  };
  return table[currentLevel] ?? null;
}

export function getWeaponStatUpgradeCost(
  weaponId: WeaponId,
  stat: WeaponUpgradeStatKey,
  currentRank: number,
): UpgradeCost | null {
  const cap = getWeaponStatMaxCap(weaponId, stat);
  if (currentRank >= cap) return null;
  const weapon = WEAPONS[weaponId];
  const isEnergy = Boolean(weapon.isEnergy);

  const scrapBase = stat === 'damage' || stat === 'critDamage' || stat === 'fireRate' ? 55 : 45;
  const scrap = Math.round(scrapBase * Math.pow(1.45, currentRank));
  const weaponParts = 2 + currentRank * 2;
  const advancedComponents = currentRank >= 2 ? currentRank - 1 : 0;
  const energyCores = currentRank >= 3 && isEnergy ? 1 : 0;

  return {
    scrap,
    materials: {
      weaponParts,
      ...(advancedComponents > 0 ? { advancedComponents } : {}),
      ...(energyCores > 0 ? { energyCores } : {}),
    },
  };
}

export function canAffordCost(
  scrap: number,
  materials: WeaponMaterials,
  cost: UpgradeCost,
): boolean {
  if (scrap < cost.scrap) return false;
  if ((cost.materials.weaponParts ?? 0) > materials.weaponParts) return false;
  if ((cost.materials.advancedComponents ?? 0) > materials.advancedComponents) return false;
  if ((cost.materials.energyCores ?? 0) > materials.energyCores) return false;
  return true;
}

export interface ComputedWeaponStats {
  level: number;
  damage: number;
  fireRate: number;
  spreadDeg: number;
  reloadTime: number;
  magSize: number;
  reserveMax: number;
  projectileSpeed: number;
  range: number;
  knockback: number;
  piercing: number;
  chainCount: number;
  recoilMult: number; // 1.0 baseline, lower = better stability
  noiseScale: number; // 1.0 baseline, < 1 = suppressed
  critChanceBonus: number;
  critDamageBonus: number;
  armorPenetration: number;
  damageType: DamageType;
  bonusStatusProcs: StatusApplicationInput[];
  /** DPS estimate for Armory comparison cards */
  estimatedDps: number;
}

/**
 * Pure deterministic calculation combining base WeaponDef + Weapon Level + 9 Stat Ranks + Equipped Attachments.
 * Guarantees balanced safe caps so no weapon breaks gameplay limits.
 */
export function computeModifiedWeaponStats(
  weaponId: WeaponId,
  progress?: Partial<WeaponProgressState> | null,
  overrideAttachments?: EquippedAttachmentsMap,
): ComputedWeaponStats {
  const def = WEAPONS[weaponId];
  const level = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(progress?.level ?? 1)));
  const ranks = progress?.statRanks ?? {};
  const attachments = overrideAttachments ?? progress?.attachments ?? {};

  // Chassis level bonus: +3.5% damage and +2% handling per level above 1 (max +14% dmg at Lvl 5)
  const lvlBonus = level - 1;

  let dmgMult = 1 + lvlBonus * 0.035 + (ranks.damage ?? 0) * 0.06;
  let rofMult = 1 + lvlBonus * 0.02 + (ranks.fireRate ?? 0) * 0.05;
  let spreadMult = 1 - (ranks.accuracy ?? 0) * 0.09;
  let reloadMult = 1 - (ranks.reloadSpeed ?? 0) * 0.07;
  let magMult = 1 + (ranks.magCapacity ?? 0) * 0.12;
  let reserveMult = 1 + (ranks.magCapacity ?? 0) * 0.1;
  let projSpeedMult = 1 + (ranks.projectileSpeed ?? 0) * 0.08;
  let recoilMult = 1 - (ranks.stability ?? 0) * 0.11;
  let rangeMult = 1 + (ranks.range ?? 0) * 0.08;
  let knockbackMult = 1;
  let critChanceBonus = (ranks.critDamage ?? 0) * 0.015;
  let critDamageBonus = (ranks.critDamage ?? 0) * 0.12;
  let armorPenetration = 0;
  let piercingBonus = 0;
  let chainBonus = 0;
  let noiseScale = 1.0;
  let damageType: DamageType = def.damageType ?? 'physical';
  const bonusStatusProcs: StatusApplicationInput[] = [];

  for (const attId of Object.values(attachments)) {
    if (!attId) continue;
    const compat = isAttachmentCompatibleWithWeapon(attId, weaponId);
    if (!compat.compatible) continue;
    const mod = ATTACHMENTS[attId]?.modifiers;
    if (!mod) continue;

    if (mod.damageMult) dmgMult += mod.damageMult;
    if (mod.fireRateMult) rofMult += mod.fireRateMult;
    if (mod.spreadMult) spreadMult += mod.spreadMult;
    if (mod.reloadTimeMult) reloadMult += mod.reloadTimeMult;
    if (mod.magSizeMult) magMult += mod.magSizeMult;
    if (mod.reserveMult) reserveMult += mod.reserveMult;
    if (mod.projectileSpeedMult) projSpeedMult += mod.projectileSpeedMult;
    if (mod.recoilMult) recoilMult += mod.recoilMult;
    if (mod.rangeMult) rangeMult += mod.rangeMult;
    if (mod.knockbackMult) knockbackMult += mod.knockbackMult;
    if (mod.critChanceBonus) critChanceBonus += mod.critChanceBonus;
    if (mod.critDamageBonus) critDamageBonus += mod.critDamageBonus;
    if (mod.armorPenetration) armorPenetration += mod.armorPenetration;
    if (mod.piercingBonus) piercingBonus += mod.piercingBonus;
    if (mod.chainBonus) chainBonus += mod.chainBonus;
    if (mod.noiseScale !== undefined) noiseScale *= mod.noiseScale;
    if (mod.damageTypeOverride) damageType = mod.damageTypeOverride;
    if (mod.bonusStatusProcs) bonusStatusProcs.push(...mod.bonusStatusProcs);
  }

  // Controlled balance clamping
  dmgMult = Math.max(0.65, Math.min(1.65, dmgMult));
  rofMult = Math.max(0.6, Math.min(1.5, rofMult));
  spreadMult = Math.max(0.18, Math.min(1.35, spreadMult));
  reloadMult = Math.max(0.42, Math.min(1.45, reloadMult));
  magMult = Math.max(0.65, Math.min(2.1, magMult));
  reserveMult = Math.max(0.75, Math.min(1.85, reserveMult));
  projSpeedMult = Math.max(0.7, Math.min(1.65, projSpeedMult));
  recoilMult = Math.max(0.2, Math.min(1.25, recoilMult));
  rangeMult = Math.max(0.7, Math.min(1.65, rangeMult));
  noiseScale = Math.max(0.5, Math.min(1.3, noiseScale));

  const damage = Math.max(1, Math.round(def.damage * dmgMult));
  const fireRate = Number((def.fireRate * rofMult).toFixed(2));
  const spreadDeg = Number(Math.max(0.1, def.spreadDeg * spreadMult).toFixed(2));
  const reloadTime = Number(Math.max(0.35, def.reloadTime * reloadMult).toFixed(2));
  const magRankMinAdd = (ranks.magCapacity ?? 0) > 0 && magMult > 1 ? 1 : 0;
  const magSize = Math.max(1, Math.round(def.magSize * magMult) + magRankMinAdd);
  const reserveMax = Math.max(magSize * 2, Math.round(def.reserveMax * reserveMult));
  const projectileSpeed = Math.round(def.projectileSpeed * projSpeedMult);
  const range = Math.round(def.range * rangeMult);
  const knockback = Math.round(def.knockback * knockbackMult);
  const piercing = (def.piercing ?? 0) + piercingBonus;
  const chainCount = (def.chainCount ?? 0) + chainBonus;

  const shotDamage = damage * def.pellets * (1 + critChanceBonus * (0.85 + critDamageBonus));
  const cycleTime = magSize / Math.max(0.2, fireRate) + reloadTime;
  const estimatedDps = Math.round((shotDamage * magSize) / Math.max(0.5, cycleTime));

  return {
    level,
    damage,
    fireRate,
    spreadDeg,
    reloadTime,
    magSize,
    reserveMax,
    projectileSpeed,
    range,
    knockback,
    piercing,
    chainCount,
    recoilMult: Number(recoilMult.toFixed(2)),
    noiseScale: Number(noiseScale.toFixed(2)),
    critChanceBonus: Number(Math.min(0.45, critChanceBonus).toFixed(3)),
    critDamageBonus: Number(Math.min(1.2, critDamageBonus).toFixed(2)),
    armorPenetration: Number(Math.min(0.75, armorPenetration).toFixed(2)),
    damageType,
    bonusStatusProcs,
    estimatedDps,
  };
}

export function getWeaponConfigSignature(
  weaponId: WeaponId,
  progress?: Partial<WeaponProgressState> | null,
): string {
  const lvl = progress?.level ?? 1;
  const atts = progress?.attachments ?? {};
  const parts = [
    weaponId,
    `L${lvl}`,
    atts.optic ?? '-',
    atts.barrel ?? '-',
    atts.magazine ?? '-',
    atts.grip ?? '-',
    atts.special_mod ?? '-',
  ];
  return parts.join('_');
}

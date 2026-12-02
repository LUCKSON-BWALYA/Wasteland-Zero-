import type { StatusApplicationInput, DamageType } from '../combat/types';
import type {
  EquippedAttachmentsMap,
  WeaponAttachmentId,
  WeaponAttachmentSlot,
  WeaponCategory,
  WeaponId,
  WeaponMaterials,
} from '../types';
import { WEAPONS } from './weapons';

export interface AttachmentStatModifiers {
  damageMult?: number; // e.g. 0.10 = +10%
  fireRateMult?: number; // e.g. -0.06 = -6%
  spreadMult?: number; // e.g. -0.20 = -20% spread (tighter)
  reloadTimeMult?: number; // e.g. -0.15 = 15% faster reload, +0.12 = 12% slower
  magSizeMult?: number; // e.g. 0.35 = +35% mag size
  reserveMult?: number; // e.g. 0.20 = +20% reserve
  critChanceBonus?: number; // e.g. 0.08 = +8% crit chance
  critDamageBonus?: number; // e.g. 0.20 = +0.20x crit multiplier
  projectileSpeedMult?: number;
  recoilMult?: number; // e.g. -0.25 = 25% less recoil kick/climb
  rangeMult?: number;
  knockbackMult?: number;
  armorPenetration?: number; // 0..1
  piercingBonus?: number;
  chainBonus?: number;
  noiseScale?: number; // 1.0 = normal aggro/noise, 0.65 = suppressed
  damageTypeOverride?: DamageType;
  bonusStatusProcs?: StatusApplicationInput[];
}

export interface WeaponAttachmentDef {
  id: WeaponAttachmentId;
  name: string;
  slot: WeaponAttachmentSlot;
  tier: 1 | 2 | 3;
  desc: string;
  pros: string[];
  cons: string[];
  compatibleCategories: WeaponCategory[];
  excludedWeaponIds?: WeaponId[];
  incompatibleWith?: WeaponAttachmentId[];
  modifiers: AttachmentStatModifiers;
  unlockCost: {
    scrap: number;
    materials: Partial<WeaponMaterials>;
  };
  accentColor: string;
}

export const ATTACHMENT_SLOTS: Array<{ id: WeaponAttachmentSlot; label: string; short: string }> = [
  { id: 'optic', label: 'Optics', short: 'OPTIC' },
  { id: 'barrel', label: 'Barrel', short: 'BARREL' },
  { id: 'magazine', label: 'Magazine', short: 'MAG' },
  { id: 'grip', label: 'Grip', short: 'GRIP' },
  { id: 'special_mod', label: 'Special Mod', short: 'MOD' },
];

export const DEFAULT_UNLOCKED_ATTACHMENTS: WeaponAttachmentId[] = [
  'red_dot',
  'extended_mag',
  'tactical_grip',
];

export const ATTACHMENTS: Record<WeaponAttachmentId, WeaponAttachmentDef> = {
  // === OPTICS (4) ===
  red_dot: {
    id: 'red_dot',
    name: 'Red Dot Sight',
    slot: 'optic',
    tier: 1,
    desc: 'Compact reflex sight projecting a sharp targeting reticle for rapid acquisition.',
    pros: ['+6% Crit Chance', '-14% Spread'],
    cons: ['+5% Reload Time'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'energy'],
    modifiers: {
      critChanceBonus: 0.06,
      spreadMult: -0.14,
      reloadTimeMult: 0.05,
    },
    unlockCost: { scrap: 0, materials: {} },
    accentColor: '#ef4444',
  },
  holo_sight: {
    id: 'holo_sight',
    name: 'Holographic Sight',
    slot: 'optic',
    tier: 1,
    desc: 'Wide-window holographic ring stabilized for close-to-mid firefights.',
    pros: ['-22% Spread', '-10% Recoil'],
    cons: ['-5% Range'],
    compatibleCategories: ['smg', 'shotgun', 'rifle', 'heavy', 'energy'],
    modifiers: {
      spreadMult: -0.22,
      recoilMult: -0.1,
      rangeMult: -0.05,
    },
    unlockCost: { scrap: 65, materials: { weaponParts: 3 } },
    accentColor: '#38bdf8',
  },
  tactical_scope: {
    id: 'tactical_scope',
    name: 'Tactical Scope',
    slot: 'optic',
    tier: 2,
    desc: 'Mid-range magnified ACOG housing improving range and critical precision.',
    pros: ['+18% Range', '+18% Crit DMG', '-18% Spread'],
    cons: ['-6% Fire Rate'],
    compatibleCategories: ['rifle', 'sniper', 'heavy', 'energy'],
    excludedWeaponIds: ['rocket_launcher'],
    modifiers: {
      rangeMult: 0.18,
      critDamageBonus: 0.18,
      spreadMult: -0.18,
      fireRateMult: -0.06,
    },
    unlockCost: { scrap: 120, materials: { weaponParts: 5, advancedComponents: 2 } },
    accentColor: '#22d3ee',
  },
  adv_sniper_scope: {
    id: 'adv_sniper_scope',
    name: 'Advanced Sniper Scope',
    slot: 'optic',
    tier: 3,
    desc: 'Long-range ballistic telemetry optic calibrated for extreme-distance lethality.',
    pros: ['+30% Range', '+10% Crit Chance', '+32% Crit DMG', '-34% Spread'],
    cons: ['-14% Fire Rate', '+10% Reload Time'],
    compatibleCategories: ['rifle', 'sniper', 'energy'],
    excludedWeaponIds: ['void_splitter'],
    modifiers: {
      rangeMult: 0.3,
      critChanceBonus: 0.1,
      critDamageBonus: 0.32,
      spreadMult: -0.34,
      fireRateMult: -0.14,
      reloadTimeMult: 0.1,
    },
    unlockCost: { scrap: 210, materials: { weaponParts: 6, advancedComponents: 4, energyCores: 1 } },
    accentColor: '#93c5fd',
  },

  // === BARRELS (5) ===
  suppressor: {
    id: 'suppressor',
    name: 'Suppressor',
    slot: 'barrel',
    tier: 2,
    desc: 'Baffled acoustic dampener reducing muzzle report, enemy alert range, and recoil.',
    pros: ['-35% Noise / Alert Radius', '-16% Recoil', '-10% Spread'],
    cons: ['-8% Range', '-6% Projectile Speed'],
    compatibleCategories: ['pistol', 'smg', 'rifle', 'sniper'],
    excludedWeaponIds: ['railgun', 'plasma_rifle'],
    modifiers: {
      noiseScale: 0.65,
      recoilMult: -0.16,
      spreadMult: -0.1,
      rangeMult: -0.08,
      projectileSpeedMult: -0.06,
    },
    unlockCost: { scrap: 95, materials: { weaponParts: 4, advancedComponents: 1 } },
    accentColor: '#94a3b8',
  },
  extended_barrel: {
    id: 'extended_barrel',
    name: 'Extended Barrel',
    slot: 'barrel',
    tier: 1,
    desc: 'Elongated rifled shroud boosting muzzle velocity and effective engagement distance.',
    pros: ['+18% Range', '+14% Projectile Speed', '-12% Spread'],
    cons: ['+8% Reload Time', '-5% Fire Rate'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'energy'],
    modifiers: {
      rangeMult: 0.18,
      projectileSpeedMult: 0.14,
      spreadMult: -0.12,
      reloadTimeMult: 0.08,
      fireRateMult: -0.05,
    },
    unlockCost: { scrap: 85, materials: { weaponParts: 4 } },
    accentColor: '#cbd5e1',
  },
  precision_barrel: {
    id: 'precision_barrel',
    name: 'Precision Barrel',
    slot: 'barrel',
    tier: 2,
    desc: 'Match-grade fluted barrel tightening shot grouping and boosting critical output.',
    pros: ['+10% Damage', '-28% Spread', '+15% Crit DMG'],
    cons: ['-8% Fire Rate'],
    compatibleCategories: ['pistol', 'rifle', 'sniper', 'energy'],
    modifiers: {
      damageMult: 0.1,
      spreadMult: -0.28,
      critDamageBonus: 0.15,
      fireRateMult: -0.08,
    },
    unlockCost: { scrap: 145, materials: { weaponParts: 5, advancedComponents: 3 } },
    accentColor: '#38bdf8',
  },
  heavy_barrel: {
    id: 'heavy_barrel',
    name: 'Heavy Barrel',
    slot: 'barrel',
    tier: 2,
    desc: 'Thick-walled reinforced barrel sustaining high-pressure rounds with reduced climb.',
    pros: ['+16% Damage', '-20% Recoil'],
    cons: ['-10% Fire Rate', '+10% Reload Time'],
    compatibleCategories: ['shotgun', 'rifle', 'sniper', 'heavy', 'flame'],
    modifiers: {
      damageMult: 0.16,
      recoilMult: -0.2,
      fireRateMult: -0.1,
      reloadTimeMult: 0.1,
    },
    unlockCost: { scrap: 135, materials: { weaponParts: 5, advancedComponents: 2 } },
    accentColor: '#f59e0b',
  },
  compensator: {
    id: 'compensator',
    name: 'Compensator',
    slot: 'barrel',
    tier: 1,
    desc: 'Vented muzzle brake redirecting propellant gas to tame automatic kick.',
    pros: ['-30% Recoil', '+8% Fire Rate'],
    cons: ['-6% Range', '+15% Noise'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle'],
    modifiers: {
      recoilMult: -0.3,
      fireRateMult: 0.08,
      rangeMult: -0.06,
      noiseScale: 1.15,
    },
    unlockCost: { scrap: 70, materials: { weaponParts: 3 } },
    accentColor: '#fbbf24',
  },

  // === MAGAZINES (4) ===
  extended_mag: {
    id: 'extended_mag',
    name: 'Extended Magazine',
    slot: 'magazine',
    tier: 1,
    desc: 'Lengthened feed housing offering extra shots before reloading.',
    pros: ['+35% Magazine Capacity'],
    cons: ['+12% Reload Time'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'flame', 'energy'],
    modifiers: {
      magSizeMult: 0.35,
      reloadTimeMult: 0.12,
    },
    unlockCost: { scrap: 0, materials: {} },
    accentColor: '#f59e0b',
  },
  quick_reload_mag: {
    id: 'quick_reload_mag',
    name: 'Quick Reload Magazine',
    slot: 'magazine',
    tier: 1,
    desc: 'Flared speed-pull mag with textured grip tabs for rapid cycling.',
    pros: ['-26% Reload Time'],
    cons: ['-12% Magazine Capacity'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'energy'],
    modifiers: {
      reloadTimeMult: -0.26,
      magSizeMult: -0.12,
    },
    unlockCost: { scrap: 80, materials: { weaponParts: 3 } },
    accentColor: '#76ff3a',
  },
  high_cap_mag: {
    id: 'high_cap_mag',
    name: 'High-Capacity Magazine',
    slot: 'magazine',
    tier: 3,
    desc: 'Heavy drum / overcharged cell bank built for relentless sustained fire.',
    pros: ['+60% Magazine Capacity', '+20% Reserve Ammo'],
    cons: ['+22% Reload Time', '-5% Fire Rate'],
    compatibleCategories: ['smg', 'shotgun', 'rifle', 'flame', 'energy'],
    modifiers: {
      magSizeMult: 0.6,
      reserveMult: 0.2,
      reloadTimeMult: 0.22,
      fireRateMult: -0.05,
    },
    unlockCost: { scrap: 175, materials: { weaponParts: 6, advancedComponents: 3 } },
    accentColor: '#fb923c',
  },
  specialized_ammo_mag: {
    id: 'specialized_ammo_mag',
    name: 'Specialized Ammunition Magazine',
    slot: 'magazine',
    tier: 2,
    desc: 'Tuned feed chamber delivering pressurized high-impact rounds.',
    pros: ['+12% Damage', '+15% Armor Penetration'],
    cons: ['-15% Magazine Capacity', '+10% Reload Time'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'energy'],
    modifiers: {
      damageMult: 0.12,
      armorPenetration: 0.15,
      magSizeMult: -0.15,
      reloadTimeMult: 0.1,
    },
    unlockCost: { scrap: 150, materials: { weaponParts: 4, advancedComponents: 3 } },
    accentColor: '#c084fc',
  },

  // === GRIPS (4) ===
  tactical_grip: {
    id: 'tactical_grip',
    name: 'Tactical Grip',
    slot: 'grip',
    tier: 1,
    desc: 'Angled polymer foregrip balancing smooth handling with quicker reloads.',
    pros: ['-16% Recoil', '-8% Reload Time'],
    cons: ['+5% Spread'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'flame', 'energy'],
    modifiers: {
      recoilMult: -0.16,
      reloadTimeMult: -0.08,
      spreadMult: 0.05,
    },
    unlockCost: { scrap: 0, materials: {} },
    accentColor: '#94a3b8',
  },
  vertical_grip: {
    id: 'vertical_grip',
    name: 'Vertical Grip',
    slot: 'grip',
    tier: 1,
    desc: 'Full-hand forward post reducing barrel climb and tightening automatic dispersion.',
    pros: ['-24% Recoil', '-12% Spread'],
    cons: ['-5% Fire Rate'],
    compatibleCategories: ['smg', 'shotgun', 'rifle', 'heavy', 'flame', 'energy'],
    modifiers: {
      recoilMult: -0.24,
      spreadMult: -0.12,
      fireRateMult: -0.05,
    },
    unlockCost: { scrap: 75, materials: { weaponParts: 3 } },
    accentColor: '#64748b',
  },
  stabilizing_grip: {
    id: 'stabilizing_grip',
    name: 'Stabilizing Grip',
    slot: 'grip',
    tier: 2,
    desc: 'Gyro-damped chassis mount locking aim steady for high-value critical shots.',
    pros: ['-28% Recoil', '+16% Crit DMG', '-10% Spread'],
    cons: ['+8% Reload Time'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'energy'],
    modifiers: {
      recoilMult: -0.28,
      critDamageBonus: 0.16,
      spreadMult: -0.1,
      reloadTimeMult: 0.08,
    },
    unlockCost: { scrap: 130, materials: { weaponParts: 4, advancedComponents: 2 } },
    accentColor: '#38bdf8',
  },
  heavy_combat_grip: {
    id: 'heavy_combat_grip',
    name: 'Heavy Combat Grip',
    slot: 'grip',
    tier: 3,
    desc: 'Reinforced steel brace absorbing heavy kickback while boosting impact force.',
    pros: ['+8% Damage', '-22% Recoil', '+22% Knockback'],
    cons: ['-7% Fire Rate', '+8% Reload Time'],
    compatibleCategories: ['shotgun', 'rifle', 'sniper', 'heavy', 'flame', 'energy'],
    modifiers: {
      damageMult: 0.08,
      recoilMult: -0.22,
      knockbackMult: 0.22,
      fireRateMult: -0.07,
      reloadTimeMult: 0.08,
    },
    unlockCost: { scrap: 165, materials: { weaponParts: 5, advancedComponents: 3 } },
    accentColor: '#f97316',
  },

  // === SPECIAL MODIFICATIONS (6) ===
  ap_rounds: {
    id: 'ap_rounds',
    name: 'Armor-Piercing Rounds',
    slot: 'special_mod',
    tier: 2,
    desc: 'Tungsten-core penetrators punching clean through armored brutes and targets.',
    pros: ['+35% Armor Penetration', '+1 Piercing', '+8% Damage'],
    cons: ['-10% Fire Rate'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy'],
    excludedWeaponIds: ['rocket_launcher'],
    modifiers: {
      armorPenetration: 0.35,
      piercingBonus: 1,
      damageMult: 0.08,
      fireRateMult: -0.1,
    },
    unlockCost: { scrap: 155, materials: { weaponParts: 5, advancedComponents: 3 } },
    accentColor: '#e2e8f0',
  },
  incendiary_rounds: {
    id: 'incendiary_rounds',
    name: 'Incendiary Rounds',
    slot: 'special_mod',
    tier: 2,
    desc: 'Phosphorus-tipped munitions igniting enemies on hit with thermal burning.',
    pros: ['Applies Burning DoT (55%)', 'Fire Elemental Conversion'],
    cons: ['-10% Magazine Capacity'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'flame'],
    excludedWeaponIds: ['cryo_blaster'],
    modifiers: {
      magSizeMult: -0.1,
      damageTypeOverride: 'fire',
      bonusStatusProcs: [{ statusId: 'burning', chance: 0.55, tickDamage: 6, duration: 3.2 }],
    },
    unlockCost: { scrap: 165, materials: { weaponParts: 4, advancedComponents: 2, energyCores: 1 } },
    accentColor: '#f97316',
  },
  cryo_rounds: {
    id: 'cryo_rounds',
    name: 'Cryogenic Rounds',
    slot: 'special_mod',
    tier: 2,
    desc: 'Liquid-nitrogen capsules chilling and freezing targets for Shatter combos.',
    pros: ['Applies Freezing Chill (65%)', 'Cryogenic Conversion'],
    cons: ['-8% Projectile Speed'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'energy'],
    excludedWeaponIds: ['flamethrower'],
    modifiers: {
      projectileSpeedMult: -0.08,
      damageTypeOverride: 'cryogenic',
      bonusStatusProcs: [{ statusId: 'freezing', chance: 0.65, intensity: 28, duration: 3.0 }],
    },
    unlockCost: { scrap: 175, materials: { weaponParts: 4, advancedComponents: 2, energyCores: 1 } },
    accentColor: '#38bdf8',
  },
  electrical_ammo: {
    id: 'electrical_ammo',
    name: 'Electrical Ammunition',
    slot: 'special_mod',
    tier: 3,
    desc: 'Arc-capacitive slugs jolting targets with Shock and arcing between nearby foes.',
    pros: ['Applies Shock & Electricity', '+1 Chain Arc', 'Electric Conversion'],
    cons: ['+10% Reload Time'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'energy'],
    excludedWeaponIds: ['flamethrower'],
    modifiers: {
      reloadTimeMult: 0.1,
      chainBonus: 1,
      damageTypeOverride: 'electric',
      bonusStatusProcs: [
        { statusId: 'electricity', chance: 0.65, tickDamage: 5, duration: 2.6 },
        { statusId: 'shock', chance: 0.5, intensity: 32, duration: 2.5 },
      ],
    },
    unlockCost: { scrap: 220, materials: { weaponParts: 4, advancedComponents: 4, energyCores: 2 } },
    accentColor: '#60a5fa',
  },
  crit_module: {
    id: 'crit_module',
    name: 'Critical Hit Module',
    slot: 'special_mod',
    tier: 3,
    desc: 'Ballistic weakpoint processor calibrating shots toward lethal vital strikes.',
    pros: ['+12% Crit Chance', '+28% Crit DMG'],
    cons: ['-8% Fire Rate'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'energy'],
    modifiers: {
      critChanceBonus: 0.12,
      critDamageBonus: 0.28,
      fireRateMult: -0.08,
    },
    unlockCost: { scrap: 205, materials: { weaponParts: 5, advancedComponents: 3, energyCores: 1 } },
    accentColor: '#facc15',
  },
  recoil_module: {
    id: 'recoil_module',
    name: 'Recoil Control Module',
    slot: 'special_mod',
    tier: 2,
    desc: 'Active counter-mass dampener delivering laser-flat sustained fire control.',
    pros: ['-38% Recoil', '-18% Spread'],
    cons: ['-6% Projectile Speed'],
    compatibleCategories: ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'heavy', 'energy'],
    modifiers: {
      recoilMult: -0.38,
      spreadMult: -0.18,
      projectileSpeedMult: -0.06,
    },
    unlockCost: { scrap: 145, materials: { weaponParts: 4, advancedComponents: 3 } },
    accentColor: '#4ade80',
  },
};

export const ATTACHMENT_LIST: WeaponAttachmentDef[] = Object.values(ATTACHMENTS);

export function isAttachmentCompatibleWithWeapon(
  attachmentId: WeaponAttachmentId,
  weaponId: WeaponId,
): { compatible: boolean; reason?: string } {
  const att = ATTACHMENTS[attachmentId];
  const weapon = WEAPONS[weaponId];
  if (!att || !weapon) {
    return { compatible: false, reason: 'Invalid weapon or attachment' };
  }
  if (!att.compatibleCategories.includes(weapon.category)) {
    return {
      compatible: false,
      reason: `Incompatible with ${weapon.category.toUpperCase()} class`,
    };
  }
  if (att.excludedWeaponIds?.includes(weaponId)) {
    return {
      compatible: false,
      reason: `Not mountable on ${weapon.name}`,
    };
  }
  return { compatible: true };
}

export function validateAttachmentConfiguration(
  weaponId: WeaponId,
  equipped: EquippedAttachmentsMap,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const slotsSeen = new Set<WeaponAttachmentSlot>();

  for (const [slotKey, attId] of Object.entries(equipped) as Array<
    [WeaponAttachmentSlot, WeaponAttachmentId | undefined]
  >) {
    if (!attId) continue;
    const def = ATTACHMENTS[attId];
    if (!def) {
      errors.push(`Unknown attachment ${attId}`);
      continue;
    }
    if (def.slot !== slotKey) {
      errors.push(`${def.name} belongs in ${def.slot}, not ${slotKey}`);
    }
    if (slotsSeen.has(def.slot)) {
      errors.push(`Multiple attachments in slot ${def.slot}`);
    }
    slotsSeen.add(def.slot);

    const compat = isAttachmentCompatibleWithWeapon(attId, weaponId);
    if (!compat.compatible) {
      errors.push(`${def.name}: ${compat.reason}`);
    }

    if (def.incompatibleWith) {
      for (const conflictId of def.incompatibleWith) {
        if (Object.values(equipped).includes(conflictId)) {
          errors.push(`${def.name} conflicts with ${ATTACHMENTS[conflictId].name}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function getCompatibleAttachmentsForSlot(
  weaponId: WeaponId,
  slot: WeaponAttachmentSlot,
): WeaponAttachmentDef[] {
  return ATTACHMENT_LIST.filter(
    (att) => att.slot === slot && isAttachmentCompatibleWithWeapon(att.id, weaponId).compatible,
  );
}

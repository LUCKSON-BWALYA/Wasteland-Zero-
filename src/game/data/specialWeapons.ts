import type { DamageType } from '../combat/types';
import type {
  SpecialWeaponChallengeProgress,
  SpecialWeaponId,
  SpecialWeaponSaveEntry,
  WeaponMaterials,
} from '../types';

export interface SpecialWeaponDef {
  id: SpecialWeaponId;
  orderNumber: string;
  name: string;
  categoryLabel: string;
  shortTag: string;
  accentColor: string;
  secondaryColor: string;
  signatureAbilityName: string;
  signatureAbilityDesc: string;
  lore: string;
  unknownTeaser: string;
  discoveryHint: string;
  challengeTitle: string;
  challengeDesc: string;
  fragmentsRequired: number;
  craftCost: {
    scrap: number;
    materials: Partial<WeaponMaterials>;
  };
  damageType: DamageType;
  baseDamage: number;
  baseCooldown: number;
  maxCharges: number;
  inRunCharges: number;
  usesHeat?: boolean;
  resourceLabel: string;
}

export const SPECIAL_WEAPON_ORDER: SpecialWeaponId[] = [
  'thunder_hammer',
  'leopard_fire_crossbow',
  'void_reaper',
  'frostbite_cannon',
  'apocalypse',
];

export const SPECIAL_WEAPONS: Record<SpecialWeaponId, SpecialWeaponDef> = {
  thunder_hammer: {
    id: 'thunder_hammer',
    orderNumber: '01',
    name: 'Thunder Hammer',
    categoryLabel: 'Electricity · Heavy Melee · Chain Attacks',
    shortTag: 'ELEC MELEE',
    accentColor: '#38bdf8',
    secondaryColor: '#93c5fd',
    signatureAbilityName: 'THUNDERCLAP',
    signatureAbilityDesc:
      'Sweeps an arc of high-voltage melee devastation, chaining lightning across up to 5 nearby enemies and releasing a radial electric shockwave that stuns targets.',
    lore: 'Forged from salvaged railgun coils and a siege hydraulic ram, the Thunder Hammer discharges capacitor banks on kinetic impact.',
    unknownTeaser: 'High-voltage melee resonance detected in automated robotics facilities.',
    discoveryHint: 'Encounter Iron Titan, Aegis Prototype, or recover a Thunder Hammer Fragment.',
    challengeTitle: 'STORM BREAKER',
    challengeDesc: 'Defeat 1 Boss & land 35 Electric hits/kills, plus collect 5 Thunder Fragments.',
    fragmentsRequired: 5,
    craftCost: { scrap: 260, materials: { weaponParts: 8, advancedComponents: 5, energyCores: 2 } },
    damageType: 'electric',
    baseDamage: 125,
    baseCooldown: 0.72,
    maxCharges: 2,
    inRunCharges: 16,
    resourceLabel: 'ARC CHARGES',
  },
  leopard_fire_crossbow: {
    id: 'leopard_fire_crossbow',
    orderNumber: '02',
    name: 'Leopard Fire Crossbow',
    categoryLabel: 'Fire · Precision · Explosive Bolts',
    shortTag: 'FIRE BOLTS',
    accentColor: '#f97316',
    secondaryColor: '#fef08a',
    signatureAbilityName: "PREDATOR'S INFERNO",
    signatureAbilityDesc:
      'Fires a high-velocity piercing incendiary bolt that detonates into an explosive fireball and leaves burning ground fire zones.',
    lore: 'Designed by desert marksmen who fused compound carbon limbs with pressurized thermite tips for silent ambush annihilation.',
    unknownTeaser: 'Thermal precision bolt signatures logged across wasteland killzones.',
    discoveryHint: 'Score Critical Kills or loot Secret Treasure Stashes for Fire Crossbow Fragments.',
    challengeTitle: 'APEX PRECISION',
    challengeDesc: 'Score 30 Critical Kills & defeat 1 Boss, plus collect 5 Inferno Fragments.',
    fragmentsRequired: 5,
    craftCost: { scrap: 280, materials: { weaponParts: 10, advancedComponents: 4, energyCores: 2 } },
    damageType: 'fire',
    baseDamage: 112,
    baseCooldown: 0.56,
    maxCharges: 3,
    inRunCharges: 18,
    resourceLabel: 'THERMITE BOLTS',
  },
  void_reaper: {
    id: 'void_reaper',
    orderNumber: '03',
    name: 'Void Reaper',
    categoryLabel: 'Gravity · Darkness · Enemy Absorption',
    shortTag: 'GRAV SCYTHE',
    accentColor: '#c084fc',
    secondaryColor: '#e9d5ff',
    signatureAbilityName: 'BLACK HOLE',
    signatureAbilityDesc:
      'Cleaves with dark-matter blades and tears open a gravitational Black Hole vortex that drags enemies inward, absorbs slain foes to restore Hull & Shield, and implodes.',
    lore: 'Recovered from the first Dimensional Fracture, its obsidian edge drinks kinetic energy and bends local gravity around the wielder.',
    unknownTeaser: 'Anomalous gravitational distortion spikes detected near dimensional rifts.',
    discoveryHint: 'Discover a Hidden Arena, survive Wave 5+, or recover a Void Fragment.',
    challengeTitle: 'EVENT HORIZON',
    challengeDesc: 'Clear 1 Secret Arena or reach Wave 6+, plus collect 5 Void Fragments.',
    fragmentsRequired: 5,
    craftCost: { scrap: 340, materials: { weaponParts: 8, advancedComponents: 6, energyCores: 4 } },
    damageType: 'energy',
    baseDamage: 108,
    baseCooldown: 0.92,
    maxCharges: 1,
    inRunCharges: 12,
    resourceLabel: 'VOID CHARGES',
  },
  frostbite_cannon: {
    id: 'frostbite_cannon',
    orderNumber: '04',
    name: 'Frostbite Cannon',
    categoryLabel: 'Ice · Freezing · Shattering',
    shortTag: 'CRYO SHATTER',
    accentColor: '#22d3ee',
    secondaryColor: '#e0f2fe',
    signatureAbilityName: 'ABSOLUTE ZERO',
    signatureAbilityDesc:
      'Projects a pressurized cryogenic wave that freezes hostiles solid and shatters already-frozen targets for massive crystalline burst damage.',
    lore: 'Built from sub-level reactor coolant manifolds, the Frostbite Cannon flashes ambient moisture into razor ice crystals.',
    unknownTeaser: 'Sub-zero cryogenic discharge telemetry archived in flooded reactor vaults.',
    discoveryHint: 'Use Cryo weapons, encounter Core Leviathan, or find a Frostbite Fragment.',
    challengeTitle: 'DEEP FREEZE',
    challengeDesc: 'Land 25 Cryo/Shatter hits & defeat 1 Boss, plus collect 5 Cryo Fragments.',
    fragmentsRequired: 5,
    craftCost: { scrap: 310, materials: { weaponParts: 9, advancedComponents: 6, energyCores: 3 } },
    damageType: 'cryogenic',
    baseDamage: 118,
    baseCooldown: 0.78,
    maxCharges: 2,
    inRunCharges: 16,
    resourceLabel: 'CRYO CELLS',
  },
  apocalypse: {
    id: 'apocalypse',
    orderNumber: '05',
    name: 'Apocalypse',
    categoryLabel: 'Explosives · Lock-On · Massive Destruction',
    shortTag: 'LOCK-ON SALVO',
    accentColor: '#ef4444',
    secondaryColor: '#fb923c',
    signatureAbilityName: 'EXTINCTION PROTOCOL',
    signatureAbilityDesc:
      'Locks onto up to 5 enemies simultaneously, launching twin-barreled homing warheads that blanket the arena in massive detonations and scorched fire zones. Builds heat instability on fire.',
    lore: 'Decommissioned orbital-defense ordnance strapped into a twin-tube man-portable frame. Warning decals forbid sustained firing without cooling.',
    unknownTeaser: 'OMEGA-CLASS twin-bore ordnance blueprints encrypted beneath Reactor Core.',
    discoveryHint: 'Defeat The Reactor, survive Wave 8+, or recover an Apocalypse Fragment.',
    challengeTitle: 'DOOMSDAY CLEARANCE',
    challengeDesc: 'Defeat The Reactor or reach Wave 8+, plus collect 5 Omega Fragments.',
    fragmentsRequired: 5,
    craftCost: { scrap: 460, materials: { weaponParts: 12, advancedComponents: 9, energyCores: 5 } },
    damageType: 'explosive',
    baseDamage: 145,
    baseCooldown: 1.05,
    maxCharges: 1,
    inRunCharges: 10,
    usesHeat: true,
    resourceLabel: 'OMEGA SALVOS',
  },
};

export const SPECIAL_WEAPON_LIST: SpecialWeaponDef[] = SPECIAL_WEAPON_ORDER.map(
  (id) => SPECIAL_WEAPONS[id],
);

export function getSpecialWeaponUpgradeCost(
  currentLevel: number,
): { scrap: number; materials: Partial<WeaponMaterials>; fragments: number } | null {
  if (currentLevel >= 5) return null;
  const table: Record<number, { scrap: number; materials: Partial<WeaponMaterials>; fragments: number }> = {
    1: { scrap: 180, materials: { weaponParts: 6, advancedComponents: 3, energyCores: 1 }, fragments: 1 },
    2: { scrap: 280, materials: { weaponParts: 8, advancedComponents: 5, energyCores: 2 }, fragments: 2 },
    3: { scrap: 400, materials: { weaponParts: 12, advancedComponents: 7, energyCores: 3 }, fragments: 2 },
    4: { scrap: 560, materials: { weaponParts: 16, advancedComponents: 10, energyCores: 5 }, fragments: 3 },
  };
  return table[currentLevel] ?? null;
}

export interface SpecialWeaponStats {
  level: number;
  damage: number;
  cooldown: number;
  maxCharges: number;
  inRunCharges: number;
  radiusScale: number;
}

export function computeSpecialWeaponStats(id: SpecialWeaponId, level = 1): SpecialWeaponStats {
  const def = SPECIAL_WEAPONS[id];
  const clamped = Math.max(1, Math.min(5, Math.floor(level)));
  const bonus = clamped - 1;
  return {
    level: clamped,
    damage: Math.round(def.baseDamage * (1 + bonus * 0.14)),
    cooldown: Number((def.baseCooldown * Math.max(0.72, 1 - bonus * 0.06)).toFixed(2)),
    maxCharges: def.maxCharges + (clamped >= 4 && def.maxCharges < 3 ? 1 : 0),
    inRunCharges: def.inRunCharges + bonus * 2,
    radiusScale: Number((1 + bonus * 0.08).toFixed(2)),
  };
}

export interface SpecialChallengeEvaluation {
  challengeMet: boolean;
  fragmentsMet: boolean;
  canUnlock: boolean;
  progressText: string;
  progressRatio: number;
}

export function evaluateSpecialWeaponChallenge(
  id: SpecialWeaponId,
  entry: SpecialWeaponSaveEntry | undefined,
  challenges: SpecialWeaponChallengeProgress,
): SpecialChallengeEvaluation {
  const def = SPECIAL_WEAPONS[id];
  const fragments = entry?.fragments ?? 0;
  const fragmentsMet = fragments >= def.fragmentsRequired;

  let challengeMet = false;
  let progressText = '';
  let progressRatio = 0;

  switch (id) {
    case 'thunder_hammer': {
      const bossOk = challenges.bossKills >= 1;
      const elec = Math.min(35, challenges.electricKillsOrHits);
      challengeMet = bossOk && elec >= 35;
      progressText = `Bosses ${Math.min(1, challenges.bossKills)}/1 · Electric Hits ${elec}/35`;
      progressRatio = (Math.min(1, challenges.bossKills) * 0.4 + (elec / 35) * 0.6);
      break;
    }
    case 'leopard_fire_crossbow': {
      const bossOk = challenges.bossKills >= 1;
      const crits = Math.min(30, challenges.critKills);
      challengeMet = bossOk && crits >= 30;
      progressText = `Bosses ${Math.min(1, challenges.bossKills)}/1 · Crit Kills ${crits}/30`;
      progressRatio = (Math.min(1, challenges.bossKills) * 0.35 + (crits / 30) * 0.65);
      break;
    }
    case 'void_reaper': {
      const voidOk = challenges.voidOrSecretSurvived >= 1;
      challengeMet = voidOk;
      progressText = voidOk
        ? 'Void / Secret Endurance Complete ✓'
        : 'Clear 1 Secret Arena or reach Wave 6+';
      progressRatio = voidOk ? 1 : 0;
      break;
    }
    case 'frostbite_cannon': {
      const bossOk = challenges.bossKills >= 1;
      const cryo = Math.min(25, challenges.cryoShatterHits);
      challengeMet = bossOk && cryo >= 25;
      progressText = `Bosses ${Math.min(1, challenges.bossKills)}/1 · Cryo/Shatter ${cryo}/25`;
      progressRatio = (Math.min(1, challenges.bossKills) * 0.35 + (cryo / 25) * 0.65);
      break;
    }
    case 'apocalypse': {
      const omegaOk = challenges.highWaveOrReactorCleared >= 1;
      challengeMet = omegaOk;
      progressText = omegaOk
        ? 'Reactor / Wave 8+ Clearance Complete ✓'
        : 'Defeat The Reactor or reach Wave 8+';
      progressRatio = omegaOk ? 1 : 0;
      break;
    }
  }

  return {
    challengeMet,
    fragmentsMet,
    canUnlock: challengeMet && fragmentsMet,
    progressText,
    progressRatio: Number(Math.max(0, Math.min(1, progressRatio)).toFixed(2)),
  };
}

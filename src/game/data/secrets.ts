import type {
  CharacterId,
  DataFragmentDef,
  SaveData,
  SecretArenaDef,
  SecretArenaId,
  SecretLocationDef,
  SecretNpcDef,
  WeaponId,
} from '../types';
import { WEAPONS } from './weapons';

export const SECRET_ARENAS: Record<SecretArenaId, SecretArenaDef> = {
  forgotten_bunker: {
    id: 'forgotten_bunker',
    name: 'THE FORGOTTEN BUNKER',
    subtitle: 'Concealed Pre-War Military Vault',
    musicTheme: 'bunker',
    challengeTitle: 'KILL-BOX CROSSFIRE',
    challengeDesc: 'Breach the reinforced garrison and defeat the Bunker Commander.',
    unlockRequirementLabel: 'Open to all survivors (crack the secret switch or Keycard Door)',
    specialLootSummary: 'Advanced Military Firearms (AR-4, M82 Sniper, Hellbore Launcher)',
    lootPool: ['assault_rifle', 'sniper_rifle', 'rocket_launcher'],
    completionScrapBonus: 22,
    firstClearScrapBonus: 35,
    enemyCount: 12,
    spawnInterval: 0.74,
    hazardCount: 3,
    enemyPool: ['bunker_trooper', 'scavenger', 'drone'],
    bossId: 'bunker_commander',
    accentColor: '#f59e0b',
  },
  toxic_nest: {
    id: 'toxic_nest',
    name: 'THE TOXIC NEST',
    subtitle: 'Subterranean Mutant Breeding Pit',
    musicTheme: 'nest',
    challengeTitle: 'BIOHAZARD SURGE',
    challengeDesc: 'Navigate dense acid pools against swarming Brood Mites and Brood Alpha.',
    unlockRequirementLabel: 'Deploy as Toxin/Morph, reach Wave 2+, or clear The Forgotten Bunker',
    specialLootSummary: 'Bio-Mutagen XP Surge + Incendiary & Cryo Arms',
    lootPool: ['flamethrower', 'cryo_blaster', 'plasma_rifle'],
    completionScrapBonus: 26,
    firstClearScrapBonus: 42,
    enemyCount: 16,
    spawnInterval: 0.6,
    hazardCount: 9,
    enemyPool: ['brood_mite', 'spitter', 'exploder'],
    bossId: 'brood_alpha',
    accentColor: '#76ff3a',
  },
  blacksite: {
    id: 'blacksite',
    name: 'THE BLACKSITE',
    subtitle: 'Classified Robotics & Weapons Lab',
    musicTheme: 'blacksite',
    challengeTitle: 'LOCKDOWN PROTOCOL',
    challengeDesc: 'Disable shielded Security Mechs and destroy the Aegis Prototype.',
    unlockRequirementLabel: 'Collect 2+ Data Fragments, defeat 1+ Boss, or deploy as Unit-09 / Vex / Echo',
    specialLootSummary: 'Classified Lab Tech (Prism Scattergun, Voltaic Tesla Cannon)',
    lootPool: ['laser_shotgun', 'tesla_cannon', 'plasma_rifle'],
    completionScrapBonus: 32,
    firstClearScrapBonus: 50,
    enemyCount: 14,
    spawnInterval: 0.72,
    hazardCount: 6,
    enemyPool: ['security_mech', 'drone', 'elite'],
    bossId: 'aegis_prototype',
    accentColor: '#38bdf8',
  },
  sunken_reactor: {
    id: 'sunken_reactor',
    name: 'THE SUNKEN REACTOR',
    subtitle: 'Flooded Sub-Level Core Chamber',
    musicTheme: 'sunken',
    challengeTitle: 'THERMAL MELTDOWN',
    challengeDesc: 'Survive plasma fissures and phase-wraith ambushes to fell Core Leviathan.',
    unlockRequirementLabel: 'Carry/unlock an Energy Weapon, defeat 1+ Boss, or deploy as Zero / Patch',
    specialLootSummary: 'Experimental Energy Arsenals (Hyperion Railgun, Ion Arc Cannon)',
    lootPool: ['railgun', 'energy_cannon', 'tesla_cannon'],
    completionScrapBonus: 38,
    firstClearScrapBonus: 60,
    enemyCount: 15,
    spawnInterval: 0.68,
    hazardCount: 7,
    enemyPool: ['reactor_wraith', 'security_mech', 'exploder'],
    bossId: 'core_leviathan',
    accentColor: '#22d3ee',
  },
  void_chamber: {
    id: 'void_chamber',
    name: 'THE VOID CHAMBER',
    subtitle: 'Fractured Singularity Dimension',
    musicTheme: 'void',
    challengeTitle: 'DIMENSIONAL COLLAPSE',
    challengeDesc: 'Endure extreme dimensional distortion and banish The Void Harbinger.',
    unlockRequirementLabel: 'Discover 2+ Secret Arenas, 4+ Fragments, Wave 5+, or Void Walker skin',
    specialLootSummary: 'Exclusive Singularitex Core + Bonus Mutation + Void Cache',
    lootPool: ['void_splitter', 'railgun', 'tesla_cannon'],
    completionScrapBonus: 50,
    firstClearScrapBonus: 85,
    enemyCount: 18,
    spawnInterval: 0.58,
    hazardCount: 8,
    enemyPool: ['void_stalker', 'reactor_wraith', 'security_mech', 'elite'],
    bossId: 'void_harbinger',
    accentColor: '#c084fc',
  },
};

export const SECRET_ARENA_ORDER: SecretArenaId[] = [
  'forgotten_bunker',
  'toxic_nest',
  'blacksite',
  'sunken_reactor',
  'void_chamber',
];

export const DATA_FRAGMENTS: DataFragmentDef[] = [
  {
    id: 'frag_01_bunker_manifest',
    code: 'LOG-01',
    title: 'Vault Lockdown Order',
    arenaHint: 'Dustlands / Forgotten Bunker',
    lore: 'Command sealed Bunker 7-A moments before the fallout wave hit. Heavy ordnance remains racked inside.',
  },
  {
    id: 'frag_02_bunker_cipher',
    code: 'LOG-02',
    title: 'Commander Keycard Cipher',
    arenaHint: 'Forgotten Bunker',
    lore: 'Override switches wired behind false concrete bulkheads route directly to the sub-level teleporter.',
  },
  {
    id: 'frag_03_spore_strain',
    code: 'LOG-03',
    title: 'Mutagenic Strain X-14',
    arenaHint: 'Toxic Marsh / Toxic Nest',
    lore: 'Runoff catalyzed hyper-rapid gestation beneath the marsh. Brood Mites hatch within seconds of tremor alerts.',
  },
  {
    id: 'frag_04_queen_pheromone',
    code: 'LOG-04',
    title: 'Nest Hive Telemetry',
    arenaHint: 'Toxic Nest',
    lore: 'Brood Alpha regulates colony aggression through acidic spore vents lining the subterranean cavern.',
  },
  {
    id: 'frag_05_blacksite_ledger',
    code: 'LOG-05',
    title: 'Blacksite Blackbox',
    arenaHint: 'Iron Ruins / Blacksite',
    lore: 'Division 9 tested autonomous Aegis chassis here without oversight. Only keycard holders survived purge.',
  },
  {
    id: 'frag_06_aegis_blueprint',
    code: 'LOG-06',
    title: 'Aegis Shield Matrix',
    arenaHint: 'The Blacksite',
    lore: 'Prototype energy barriers deflect ballistic rounds until sustained plasma or critical fire fractures the core.',
  },
  {
    id: 'frag_07_coolant_breach',
    code: 'LOG-07',
    title: 'Sunken Sub-Level Map',
    arenaHint: 'Sunken Reactor',
    lore: 'Auxiliary cooling shafts flooded below Sector 4, hiding experimental railgun prototypes inside armored vaults.',
  },
  {
    id: 'frag_08_thermal_resonance',
    code: 'LOG-08',
    title: 'Phase Wraith Telemetry',
    arenaHint: 'Sunken Reactor',
    lore: 'Superheated coolant ionized containment engineers into phase-shifting anomalies guarding Core Leviathan.',
  },
  {
    id: 'frag_09_rift_coordinates',
    code: 'LOG-09',
    title: 'Singularity Coordinates',
    arenaHint: 'Reactor Core / Void Chamber',
    lore: 'When the primary core fractured, space folded inward—anchoring a pocket dimension rich in Singularitex.',
  },
  {
    id: 'frag_10_harbinger_echo',
    code: 'LOG-10',
    title: 'Echo of the Harbinger',
    arenaHint: 'The Void Chamber',
    lore: 'Inside the Void Chamber, time repeats every fracture. Those who fell the Harbinger claim its core.',
  },
];

export const SECRET_NPCS: SecretNpcDef[] = [
  {
    id: 'kael',
    name: 'Archivist Kael',
    title: 'Rogue Data Runner',
    accentColor: '#38bdf8',
    boonSummary: '+1 Data Fragment · +1 Keycard · +25% Mutation XP',
    dialogue: '"Decrypted these sector coordinates off a dead scout. Take the keycard—don\'t waste it."',
  },
  {
    id: 'vance',
    name: 'Quartermaster Vance',
    title: 'Ex-Bunker Armorer',
    accentColor: '#f59e0b',
    boonSummary: 'Full Ammo Resupply · Rare/Epic Weapon Cache · +10 Scrap',
    dialogue: '"Still breathing out here? Grab what\'s left in my stash and put it through their armor."',
  },
  {
    id: 'orlov',
    name: 'Dr. Orlov',
    title: 'Blacksite Defector',
    accentColor: '#c084fc',
    boonSummary: '+45 HP Repair · Energy Shield Recharge · +10% Crit Boost',
    dialogue: '"The containment labs weren\'t abandoned—they were sealed. Patch up before stepping into the rift."',
  },
];

export const SECRET_LOCATIONS: SecretLocationDef[] = [
  {
    id: 'breakable_wall',
    name: 'Cracked Alcove Walls',
    category: 'Structural Breach',
    accentColor: '#f59e0b',
    howToFind: 'Spot fractured masonry along sector walls and shatter it with gunfire or blasts.',
    rewardSummary: 'Reveals hidden vault chests, rare weapon drops, and keycard caches.',
  },
  {
    id: 'concealed_passage',
    name: 'Concealed Masonry Passages',
    category: 'Hidden Corridor',
    accentColor: '#eab308',
    howToFind: 'Follow faint scanner compass pings into reinforced double-wall tunnels.',
    rewardSummary: 'Connects side chambers to encrypted Data Fragments and flank routes.',
  },
  {
    id: 'hidden_switch',
    name: 'Hidden Override Switches',
    category: 'Tactical Mechanism',
    accentColor: '#76ff3a',
    howToFind: 'Step over or shoot floor-mounted pressure switches tucked behind sector cover.',
    rewardSummary: 'Powers up the sector Secret Teleporter for immediate extraction to a Hidden Arena.',
  },
  {
    id: 'keycard_vault',
    name: 'Keycard Security Doors',
    category: 'Classified Lock',
    accentColor: '#38bdf8',
    howToFind: 'Recover a cyan Security Keycard from elite enemies, stashes, or Archivist Kael.',
    rewardSummary: 'Unlocks sealed vault chambers, awards +200 Score, and activates linked teleporters.',
  },
  {
    id: 'clue_beacon',
    name: 'Environmental Scanner Beacons',
    category: 'Recon Telemetry',
    accentColor: '#22d3ee',
    howToFind: 'Approach pulsing cyan telemetry beacons inside normal sectors.',
    rewardSummary: 'Broadcasts compass bearings to nearby cracked walls, switches, and teleporters.',
  },
  {
    id: 'secret_teleporter',
    name: 'Dimensional Secret Teleporters',
    category: 'Portal Gateway',
    accentColor: '#c084fc',
    howToFind: 'Power via Hidden Switch or Keycard Door, then step onto the illuminated pad.',
    rewardSummary: 'Transports your squad directly into an unlocked Hidden Arena.',
  },
  {
    id: 'treasure_room',
    name: 'Hidden Treasure Vaults',
    category: 'High-Value Cache',
    accentColor: '#fbbf24',
    howToFind: 'Break into secret alcoves or open reinforced gold vault chests and hidden stashes.',
    rewardSummary: 'Drops dense scrap bursts, ammunition, keycards, and rare firearms.',
  },
  {
    id: 'boss_altar',
    name: 'Secret Boss Summon Altars',
    category: 'Apex Encounter',
    accentColor: '#ef4444',
    howToFind: 'Step onto the crimson ritual/reactor altar inside any Hidden Arena.',
    rewardSummary: 'Awakens the Hidden Arena Boss immediately for high-tier scrap and weapon rewards.',
  },
];

export interface CodexProgressSummary {
  arenasDiscovered: number;
  arenasCleared: number;
  totalArenas: number;
  locationsDiscovered: number;
  totalLocations: number;
  fragmentsCollected: number;
  totalFragments: number;
  npcsMet: number;
  totalNpcs: number;
  overallPercent: number;
}

export function computeCodexProgress(
  save: Pick<
    SaveData,
    | 'discoveredSecretArenas'
    | 'clearedSecretArenas'
    | 'discoveredSecretLocations'
    | 'collectedFragments'
    | 'secretNpcsMet'
  >,
): CodexProgressSummary {
  const totalArenas = SECRET_ARENA_ORDER.length;
  const totalLocations = SECRET_LOCATIONS.length;
  const totalFragments = DATA_FRAGMENTS.length;
  const totalNpcs = SECRET_NPCS.length;

  const arenasDiscovered = new Set([
    ...save.discoveredSecretArenas,
    ...save.clearedSecretArenas,
  ]).size;
  const arenasCleared = new Set(save.clearedSecretArenas).size;
  const locationsDiscovered = new Set(save.discoveredSecretLocations ?? []).size;
  const fragmentsCollected = new Set(save.collectedFragments).size;
  const npcsMet = new Set(save.secretNpcsMet).size;

  const earned =
    arenasDiscovered + arenasCleared + locationsDiscovered + fragmentsCollected + npcsMet;
  const maxPoints = totalArenas * 2 + totalLocations + totalFragments + totalNpcs;
  const overallPercent = maxPoints > 0 ? Math.min(100, Math.round((earned / maxPoints) * 100)) : 0;

  return {
    arenasDiscovered,
    arenasCleared,
    totalArenas,
    locationsDiscovered,
    totalLocations,
    fragmentsCollected,
    totalFragments,
    npcsMet,
    totalNpcs,
    overallPercent,
  };
}

export interface SecretAccessContext {
  save: Pick<
    SaveData,
    | 'discoveredSecretArenas'
    | 'clearedSecretArenas'
    | 'collectedFragments'
    | 'unlockedWeapons'
    | 'stats'
  >;
  characterId: CharacterId;
  variantId?: string;
  wave: number;
  equippedWeaponIds: WeaponId[];
}

export function evaluateSecretArenaAccess(
  arenaId: SecretArenaId,
  ctx: SecretAccessContext,
): { unlocked: boolean; reason: string } {
  const { save, characterId, variantId, wave, equippedWeaponIds } = ctx;
  const alreadyDiscovered = save.discoveredSecretArenas.includes(arenaId);
  if (alreadyDiscovered) {
    return { unlocked: true, reason: 'Coordinates already logged' };
  }

  switch (arenaId) {
    case 'forgotten_bunker':
      return { unlocked: true, reason: 'Accessible via Secret Teleporter' };

    case 'toxic_nest': {
      const ok =
        characterId === 'toxin' ||
        characterId === 'morph' ||
        wave >= 2 ||
        save.clearedSecretArenas.includes('forgotten_bunker') ||
        save.stats.bestWave >= 3;
      return {
        unlocked: ok,
        reason: ok
          ? 'Bio-signature verified'
          : 'Requires Toxin/Morph, Wave 2+, or Forgotten Bunker clear',
      };
    }

    case 'blacksite': {
      const ok =
        save.collectedFragments.length >= 2 ||
        save.stats.bossesDefeated >= 1 ||
        characterId === 'unit09' ||
        characterId === 'vex' ||
        characterId === 'echo';
      return {
        unlocked: ok,
        reason: ok
          ? 'Division 9 clearance accepted'
          : 'Requires 2+ Data Fragments, 1 Boss kill, or Unit-09/Vex/Echo',
      };
    }

    case 'sunken_reactor': {
      const hasEnergyLoadout = equippedWeaponIds.some((id) => Boolean(WEAPONS[id]?.isEnergy));
      const hasEnergyUnlock = save.unlockedWeapons.some((id) => Boolean(WEAPONS[id]?.isEnergy));
      const ok =
        hasEnergyLoadout ||
        hasEnergyUnlock ||
        save.stats.bossesDefeated >= 1 ||
        characterId === 'zero' ||
        characterId === 'patch';
      return {
        unlocked: ok,
        reason: ok
          ? 'Core resonance matched'
          : 'Requires an Energy Weapon, 1 Boss kill, or Zero/Patch',
      };
    }

    case 'void_chamber': {
      const ok =
        save.discoveredSecretArenas.length >= 2 ||
        save.collectedFragments.length >= 4 ||
        wave >= 5 ||
        variantId === 'zero_void_walker';
      return {
        unlocked: ok,
        reason: ok
          ? 'Dimensional tether stabilized'
          : 'Requires 2+ Hidden Arenas discovered, 4+ Fragments, or Wave 5+',
      };
    }
  }
}

/**
 * Picks an engaging, deterministically biased Hidden Arena entrance for a normal wave.
 * Guarantees at least one unlocked hidden arena is reachable even on a brand-new save.
 */
export function pickSecretArenaForWave(
  wave: number,
  seed: number,
  ctx: SecretAccessContext,
): SecretArenaId {
  const candidates: SecretArenaId[] =
    wave <= 1
      ? ['forgotten_bunker', 'toxic_nest', 'blacksite']
      : wave <= 3
        ? ['toxic_nest', 'blacksite', 'forgotten_bunker', 'sunken_reactor']
        : ['blacksite', 'sunken_reactor', 'void_chamber', 'toxic_nest', 'forgotten_bunker'];

  const unlockedCandidates = candidates.filter(
    (id) => evaluateSecretArenaAccess(id, ctx).unlocked,
  );
  // Prefer undiscovered unlocked arenas first so players naturally discover all 5!
  const undiscovered = unlockedCandidates.filter(
    (id) => !ctx.save.discoveredSecretArenas.includes(id),
  );
  const pool =
    undiscovered.length > 0
      ? undiscovered
      : unlockedCandidates.length > 0
        ? unlockedCandidates
        : (['forgotten_bunker'] as SecretArenaId[]);
  const idx = Math.abs(seed + wave * 7) % pool.length;
  return pool[idx];
}

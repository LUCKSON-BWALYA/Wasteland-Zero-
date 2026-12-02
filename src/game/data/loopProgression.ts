import type {
  BossId,
  CharacterId,
  KeyBindAction,
  KeyBindingsConfig,
  MobileControlId,
  WeaponId,
} from '../types';

export const DEFAULT_KEY_BINDINGS: KeyBindingsConfig = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  reload: 'KeyR',
  dash: 'Space',
  interact: 'KeyE',
  switchWeapon: 'KeyQ',
  special: 'KeyF',
  pause: 'Escape',
};

export const KEY_BIND_LABELS: Record<KeyBindAction, { label: string; desc: string }> = {
  moveUp: { label: 'Move Up', desc: 'Strafe / advance north' },
  moveDown: { label: 'Move Down', desc: 'Retreat / move south' },
  moveLeft: { label: 'Move Left', desc: 'Strafe west' },
  moveRight: { label: 'Move Right', desc: 'Strafe east' },
  reload: { label: 'Reload', desc: 'Reload active weapon magazine' },
  dash: { label: 'Dash / Phase Counter', desc: 'Evade & parry nearby bullets' },
  interact: { label: 'Pick Up / Interact', desc: 'Equip ground weapons, shrines & portals' },
  switchWeapon: { label: 'Switch Weapon', desc: 'Toggle primary & sidearm slots' },
  special: { label: 'Character Special', desc: 'Trigger survivor special (or Right Click)' },
  pause: { label: 'Pause Menu', desc: 'Pause / resume active run' },
};

export const KEY_BIND_ORDER: KeyBindAction[] = [
  'moveUp',
  'moveDown',
  'moveLeft',
  'moveRight',
  'reload',
  'dash',
  'interact',
  'switchWeapon',
  'special',
  'pause',
];

export const MOBILE_CONTROL_META: Array<{ id: MobileControlId; label: string; short: string }> = [
  { id: 'moveStick', label: 'Move Stick', short: 'MOVE' },
  { id: 'aimStick', label: 'Aim Stick', short: 'AIM' },
  { id: 'fire', label: 'Fire Button', short: 'FIRE' },
  { id: 'dash', label: 'Dash / Parry', short: 'DASH' },
  { id: 'special', label: 'Special Ability', short: 'SPC' },
  { id: 'reload', label: 'Reload', short: 'RLD' },
  { id: 'switch', label: 'Swap Weapon', short: 'SWP' },
  { id: 'interact', label: 'Pick Up / Use', short: 'USE' },
];

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '---';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'SPACE';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'Escape':
      return 'ESC';
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DOWN';
    case 'ArrowLeft':
      return 'LEFT';
    case 'ArrowRight':
      return 'RIGHT';
    case 'Tab':
      return 'TAB';
    case 'Enter':
      return 'ENTER';
    default:
      return code.toUpperCase();
  }
}

export function detectKeyBindConflicts(bindings: KeyBindingsConfig): Set<KeyBindAction> {
  const counts = new Map<string, KeyBindAction[]>();
  for (const action of KEY_BIND_ORDER) {
    const code = bindings[action];
    if (!code) continue;
    const list = counts.get(code) ?? [];
    list.push(action);
    counts.set(code, list);
  }
  const conflicts = new Set<KeyBindAction>();
  for (const actions of counts.values()) {
    if (actions.length > 1) {
      for (const a of actions) conflicts.add(a);
    }
  }
  return conflicts;
}

export interface LoopUniverseDef {
  loopNumber: number;
  name: string;
  subtitle: string;
  anomalyId: 'volatile_echoes' | 'hyper_gravity' | 'chromatic_surge' | 'temporal_overclock';
  anomalyName: string;
  anomalyDesc: string;
  ambientHex: string;
  accentColor: string;
  enemyHpMult: number;
  enemySpeedMult: number;
  enemyCountMult: number;
  bossPrefix: string;
  specialDropChance: number;
}

const LOOP_UNIVERSES: LoopUniverseDef[] = [
  {
    loopNumber: 1,
    name: 'PARADOX SECTOR',
    subtitle: 'Timeline fracture — enemies blink & detonate unstable echoes',
    anomalyId: 'volatile_echoes',
    anomalyName: 'VOLATILE ECHOES',
    anomalyDesc: 'Enemies gain +35% HP, +12% Speed, and elites release void splitters.',
    ambientHex: '#181028',
    accentColor: '#c084fc',
    enemyHpMult: 1.38,
    enemySpeedMult: 1.12,
    enemyCountMult: 1.25,
    bossPrefix: 'PARADOX',
    specialDropChance: 0.34,
  },
  {
    loopNumber: 2,
    name: 'CHROMATIC ABYSS',
    subtitle: 'Quantum refraction — hyper-aggro mutants & Singularity surges',
    anomalyId: 'chromatic_surge',
    anomalyName: 'CHROMATIC SURGE',
    anomalyDesc: 'Enemies fire erratic radial bursts; +35% Crit & Special drop rate.',
    ambientHex: '#0a1f2b',
    accentColor: '#22d3ee',
    enemyHpMult: 1.82,
    enemySpeedMult: 1.2,
    enemyCountMult: 1.4,
    bossPrefix: 'APEX',
    specialDropChance: 0.45,
  },
  {
    loopNumber: 3,
    name: 'SINGULARITY RIFT',
    subtitle: 'Collapse point — relentless apex horrors across warped sectors',
    anomalyId: 'temporal_overclock',
    anomalyName: 'TEMPORAL OVERCLOCK',
    anomalyDesc: 'Extreme enemy speed & boss phases; maximum Special & Scrap yield.',
    ambientHex: '#230b16',
    accentColor: '#f43f5e',
    enemyHpMult: 2.35,
    enemySpeedMult: 1.28,
    enemyCountMult: 1.55,
    bossPrefix: 'OMEGA',
    specialDropChance: 0.58,
  },
];

export function getLoopUniverse(loopCount: number): LoopUniverseDef | null {
  if (loopCount <= 0) return null;
  if (loopCount <= LOOP_UNIVERSES.length) {
    return LOOP_UNIVERSES[loopCount - 1]!;
  }
  const extra = loopCount - LOOP_UNIVERSES.length;
  const base = LOOP_UNIVERSES[LOOP_UNIVERSES.length - 1]!;
  return {
    ...base,
    loopNumber: loopCount,
    name: `ENTROPY NEXUS ${loopCount}`,
    enemyHpMult: Number((base.enemyHpMult + extra * 0.52).toFixed(2)),
    enemySpeedMult: Number(Math.min(1.55, base.enemySpeedMult + extra * 0.05).toFixed(2)),
    enemyCountMult: Number(Math.min(2.1, base.enemyCountMult + extra * 0.14).toFixed(2)),
    bossPrefix: `OMEGA-${loopCount}`,
    specialDropChance: Math.min(0.75, base.specialDropChance + extra * 0.06),
  };
}

export function getLoopBossTitle(bossId: BossId, baseName: string, loopCount: number): string {
  const univ = getLoopUniverse(loopCount);
  if (!univ) return baseName;
  void bossId;
  return `${univ.bossPrefix} ${baseName}`;
}

export function getLoopUnlockedWeaponForTransition(nextLoop: number): WeaponId | null {
  if (nextLoop === 1) return 'chrono_carbine';
  if (nextLoop === 2) return 'singularity_lance';
  return null;
}

export interface LoopAscensionDef {
  characterId: CharacterId;
  name: string;
  desc: string;
  accentColor: string;
}

export const LOOP_CHARACTER_ASCENSIONS: Record<CharacterId, LoopAscensionDef> = {
  raven: {
    characterId: 'raven',
    name: 'Deadeye Echo',
    desc: '+25% Crit Damage & Overcharge shots fire twin ricochet bolts in Loops.',
    accentColor: '#fbbf24',
  },
  vex: {
    characterId: 'vex',
    name: 'Quantum Step',
    desc: 'Phase Surge chains lightning on arrival & Dash cooldown -22%.',
    accentColor: '#38bdf8',
  },
  toxin: {
    characterId: 'toxin',
    name: 'Plague Catalyst',
    desc: 'Slain poisoned foes erupt in corrosive acid clouds.',
    accentColor: '#76ff3a',
  },
  unit09: {
    characterId: 'unit09',
    name: 'Bastion Matrix',
    desc: '+35 Max Shield & Aegis Barrier reflects enemy bullets.',
    accentColor: '#60a5fa',
  },
  nyx: {
    characterId: 'nyx',
    name: 'Shadow Execution',
    desc: 'Cloak attacks guarantee +30% execution burst & speed.',
    accentColor: '#c084fc',
  },
  brute: {
    characterId: 'brute',
    name: 'Seismic Tremor',
    desc: 'Tectonic Slam radius +35% & reflects incoming fire.',
    accentColor: '#fb923c',
  },
  patch: {
    characterId: 'patch',
    name: 'Auto-Fabricator',
    desc: 'Turrets fire hyper-rounds & +20% Scrap/Charge efficiency.',
    accentColor: '#facc15',
  },
  morph: {
    characterId: 'morph',
    name: 'Apex Adaptation',
    desc: 'Feral Surge restores +6 HP on kill & boosts melee shockwaves.',
    accentColor: '#a3e635',
  },
  zero: {
    characterId: 'zero',
    name: 'Rail Singularity',
    desc: 'Dimensional shots pierce +3 targets & gain +25% Crit Chance.',
    accentColor: '#94a3b8',
  },
  echo: {
    characterId: 'echo',
    name: 'Resonance Nova',
    desc: 'Resonance Blast knocks back & reflects hostile projectiles.',
    accentColor: '#22d3ee',
  },
};

export interface CombatShrineDef {
  id: 'blood_forge' | 'overclocked_barrel' | 'ricochet_matrix' | 'phase_capacitor';
  name: string;
  costLabel: string;
  boonDesc: string;
  accentColor: string;
}

export const COMBAT_SHRINES: CombatShrineDef[] = [
  {
    id: 'blood_forge',
    name: 'BLOOD FORGE ALTAR',
    costLabel: '-15% MAX HULL',
    boonDesc: '+22% Weapon Damage & Lifesteal',
    accentColor: '#ef4444',
  },
  {
    id: 'overclocked_barrel',
    name: 'BLACK-MARKET OVERCLOCK',
    costLabel: '35 SCRAP',
    boonDesc: '+20% Fire Rate & +12% Crit Chance',
    accentColor: '#f59e0b',
  },
  {
    id: 'ricochet_matrix',
    name: 'RICOCHET MATRIX',
    costLabel: '35 SCRAP',
    boonDesc: '+1 Piercing & Bullet Reflection Boost',
    accentColor: '#38bdf8',
  },
  {
    id: 'phase_capacitor',
    name: 'PHASE CAPACITOR',
    costLabel: '-12% MAX HULL',
    boonDesc: '-25% Dash & Special Cooldown + 30 Shield',
    accentColor: '#c084fc',
  },
];

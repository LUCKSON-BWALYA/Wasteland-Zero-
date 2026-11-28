import type { MutationDef, MutationId } from '../types';

export const MUTATIONS: Record<MutationId, MutationDef> = {
  regeneration: {
    id: 'regeneration',
    name: 'Cellular Regeneration',
    summary: 'Restore 2 HP every second during combat.',
    maxStacks: 3,
    accentColor: '#4ade80',
  },
  adrenaline: {
    id: 'adrenaline',
    name: 'Adrenaline Surge',
    summary: '+22% move speed and +18% fire rate below 50% HP.',
    maxStacks: 2,
    accentColor: '#f59e0b',
  },
  explosive_rounds: {
    id: 'explosive_rounds',
    name: 'Explosive Rounds',
    summary: 'Projectiles detonate on impact for 25% AoE blast damage.',
    maxStacks: 2,
    accentColor: '#ef4444',
    incompatibleWith: ['toxic_blood'],
  },
  toxic_blood: {
    id: 'toxic_blood',
    name: 'Toxic Blood',
    summary: 'Emit a caustic burst when hit and poison enemies around you.',
    maxStacks: 2,
    accentColor: '#76ff3a',
    incompatibleWith: ['explosive_rounds'],
  },
  rapid_reload: {
    id: 'rapid_reload',
    name: 'Rapid Reload',
    summary: 'Reload weapons 25% faster per stack.',
    maxStacks: 3,
    accentColor: '#38bdf8',
  },
  heavy_impact: {
    id: 'heavy_impact',
    name: 'Heavy Impact',
    summary: '+18% projectile damage and +25% knockback force.',
    maxStacks: 4,
    accentColor: '#fb923c',
  },
  extra_vitality: {
    id: 'extra_vitality',
    name: 'Extra Vitality',
    summary: '+30 maximum HP and immediately heal 30 HP.',
    maxStacks: 4,
    accentColor: '#f43f5e',
  },
  critical_strike: {
    id: 'critical_strike',
    name: 'Critical Calibration',
    summary: '+12% chance to deal 1.85x critical strike damage.',
    maxStacks: 3,
    accentColor: '#facc15',
  },
  energy_shield: {
    id: 'energy_shield',
    name: 'Reactive Shield',
    summary: 'Gain a 28-HP energy shield that recharges out of harm.',
    maxStacks: 3,
    accentColor: '#60a5fa',
  },
  ammo_scavenger: {
    id: 'ammo_scavenger',
    name: 'Ammo Scavenger',
    summary: '+45% ammo pickup yield and higher drop frequency.',
    maxStacks: 3,
    accentColor: '#a78bfa',
  },
};

export const MUTATION_LIST: MutationDef[] = Object.values(MUTATIONS);

export type DamageType =
  | 'physical'
  | 'explosive'
  | 'fire'
  | 'cryogenic'
  | 'electric'
  | 'acid'
  | 'radiation'
  | 'toxic'
  | 'bleeding'
  | 'energy';

export type StatusEffectId =
  | 'burning'
  | 'freezing'
  | 'electricity'
  | 'corrosion'
  | 'radiation'
  | 'bleeding'
  | 'shock'
  | 'toxicity'
  | 'marked'
  | 'fractured';

export type StackingPolicy =
  | 'refresh_duration'
  | 'add_intensity'
  | 'independent_stacks'
  | 'replace_weaker'
  | 'ignore_new';

export type ReactionId =
  | 'cryogenic_shatter'
  | 'corrosive_breach'
  | 'conductive_burst'
  | 'toxic_ignition'
  | 'radioactive_mutation'
  | 'hemorrhagic_execution'
  | 'electro_cryogenic_conduction'
  | 'shock_interruption';

export type EnvironmentTag =
  | 'wet'
  | 'coolant'
  | 'toxic_gas'
  | 'acid_pool'
  | 'rad_vent'
  | 'fire_field'
  | 'void_rift';

export type EntityKind = 'player' | 'enemy' | 'boss' | 'prop';

export interface ResistanceProfile {
  /** Multiplier reduction: 0.5 = 50% resistant, -0.35 = 35% vulnerable, 1.0 = immune */
  resistances?: Partial<Record<DamageType, number>>;
  /** Status effects this entity cannot receive */
  statusImmunities?: StatusEffectId[];
  /** Accumulation / intensity scaling per status (e.g. bosses build freeze/shock slower) */
  statusBuildupScale?: Partial<Record<StatusEffectId, number>>;
  /** Prevents shock/stagger interruption */
  interruptImmune?: boolean;
  /** Biological mutant trait for Radioactive Mutation interactions */
  isMutantBio?: boolean;
  /** Robotic / armored construct trait */
  isMechanical?: boolean;
}

export interface DamageModifier {
  id: string;
  /** Flat damage added before percentage multipliers */
  flat?: number;
  /** Additive percentage bonus (e.g. 0.25 = +25%) */
  additivePct?: number;
  /** Multiplicative scalar (e.g. 1.2 = 1.2x) */
  multiplier?: number;
  /** Ignores portion of armor/resistance (0..1) */
  armorPenetration?: number;
}

export interface StatusApplicationInput {
  statusId: StatusEffectId;
  /** Chance 0..1 to apply (defaults to 1.0) */
  chance?: number;
  duration?: number;
  intensity?: number;
  stacks?: number;
  tickDamage?: number;
  sourceId?: string;
}

export interface StatusInstance {
  statusId: StatusEffectId;
  policy: StackingPolicy;
  remainingDuration: number;
  maxDuration: number;
  intensity: number;
  stacks: number;
  tickDamage: number;
  tickTimer: number;
  tickInterval: number;
  sourceId: string;
  appliedAt: number;
}

export interface StatusEffectDefinition {
  id: StatusEffectId;
  name: string;
  policy: StackingPolicy;
  defaultDuration: number;
  tickInterval: number;
  maxStacks: number;
  maxIntensity: number;
  defaultIntensity: number;
  defaultTickDamage: number;
  damageType: DamageType;
  color: string;
  hexColor: number;
  /** Threshold at which accumulation status triggers peak state (freezing -> frozen, shock -> interrupt) */
  triggerThreshold?: number;
  /** Maximum armor shred fraction (corrosion) */
  maxArmorShred?: number;
  /** Maximum healing reduction fraction (radiation) */
  maxHealingReduction?: number;
  /** Incoming damage bonus while active (marked/fractured) */
  damageTakenBonus?: number;
  /** Extra crit chance against marked targets */
  critChanceBonus?: number;
}

export interface AttackEvent {
  eventId?: string;
  rootEventId?: string;
  reactionDepth?: number;
  triggeredReactions?: Set<ReactionId>;
  allowSecondaryReactions?: boolean;
  sourceId: string;
  sourceKind: EntityKind | 'hazard' | 'system';
  targetId: string;
  damageType: DamageType;
  baseDamage: number;
  isCrit?: boolean;
  critMultiplier?: number;
  modifiers?: DamageModifier[];
  statusApplications?: StatusApplicationInput[];
  environmentTags?: EnvironmentTag[];
  bypassShield?: boolean;
  isExecutionEligible?: boolean;
  knockbackX?: number;
  knockbackY?: number;
  /** Optional mutation flags carried by attacker */
  attackerTraits?: {
    cryoMasteryStacks?: number;
    volatileBloodStacks?: number;
    conductiveSkinStacks?: number;
    toxicMetabolismStacks?: number;
    nuclearResonanceStacks?: number;
    eliteBossMultiplier?: number;
    hasMutantBio?: boolean;
  };
}

export interface CombatEntityState {
  id: string;
  kind: EntityKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  /** Flat armor mitigation 0..0.75 */
  armor: number;
  isAlive: boolean;
  isWindingUp: boolean;
  isFrozen: boolean;
  frozenTimer: number;
  bossPhase: number;
  interruptCooldownRemaining: number;
  resistanceProfile: ResistanceProfile;
  environmentTags: Set<EnvironmentTag>;
  isEliteOrBoss: boolean;
  canMutate?: boolean;
}

export interface CombatFeedbackCue {
  kind: 'damage' | 'status' | 'reaction' | 'interrupt' | 'chain' | 'aoe' | 'death';
  targetId: string;
  x: number;
  y: number;
  color: string;
  hexColor: number;
  label?: string;
  amount?: number;
  isCrit?: boolean;
  damageType?: DamageType;
  statusId?: StatusEffectId;
  reactionId?: ReactionId;
  radius?: number;
  chainPoints?: Array<{ x: number; y: number }>;
  sfx?: 'hit' | 'crit' | 'explosion' | 'shock' | 'shatter' | 'ignite' | 'acid' | 'rad' | 'bleed';
}

export interface AttackResult {
  eventId: string;
  rootEventId: string;
  deduplicated: boolean;
  targetAliveBefore: boolean;
  targetDied: boolean;
  damageType: DamageType;
  rawDamage: number;
  finalDamage: number;
  shieldAbsorbed: number;
  hpDamage: number;
  wasBlockedOrImmune: boolean;
  wasCrit: boolean;
  appliedStatuses: StatusEffectId[];
  triggeredReactions: ReactionId[];
  interruptedWindup: boolean;
  feedback: CombatFeedbackCue[];
}

export interface ReactionContext {
  simTime: number;
  attack: AttackEvent;
  target: CombatEntityState;
  damageDealt: number;
  appliedStatuses: StatusEffectId[];
  environmentTags: Set<EnvironmentTag>;
  triggeredReactions: Set<ReactionId>;
  getEntityStatuses: (entityId: string) => ReadonlyArray<StatusInstance>;
  hasStatus: (entityId: string, statusId: StatusEffectId) => boolean;
  getStatusIntensity: (entityId: string, statusId: StatusEffectId) => number;
  getStatusStacks: (entityId: string, statusId: StatusEffectId) => number;
  findNearbyEntities: (x: number, y: number, radius: number, excludeId?: string) => CombatEntityState[];
}

export interface ReactionEffectPlan {
  reactionId: ReactionId;
  label: string;
  color: string;
  hexColor: number;
  consumeStatuses?: Array<{ targetId: string; statusId: StatusEffectId; stacksToConsume?: number }>;
  bonusAttacks?: AttackEvent[];
  statusApplications?: Array<{ targetId: string; input: StatusApplicationInput }>;
  interruptTarget?: { targetId: string; extraVulnerabilityDuration?: number };
  aoeFeedback?: { x: number; y: number; radius: number; sfx?: CombatFeedbackCue['sfx'] };
  chainFeedback?: { points: Array<{ x: number; y: number }>; sfx?: CombatFeedbackCue['sfx'] };
  healAttacker?: number;
}

export interface ReactionDefinition {
  id: ReactionId;
  name: string;
  priority: number;
  cooldownSeconds: number;
  /** Return null/undefined if conditions are not met; otherwise return effect plan */
  evaluate: (ctx: ReactionContext) => ReactionEffectPlan | null;
}

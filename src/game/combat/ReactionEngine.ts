import { COMBAT_CONFIG } from './combatConfig';
import type {
  ReactionContext,
  ReactionDefinition,
  ReactionEffectPlan,
  ReactionId,
} from './types';

export class ReactionEngine {
  private registry = new Map<ReactionId | string, ReactionDefinition>();
  private orderedDefinitions: ReactionDefinition[] = [];
  /** Cooldown tracking keyed by `${entityId}:${reactionId}` -> last trigger simTime */
  private cooldowns = new Map<string, number>();

  constructor(registerDefaults = true) {
    if (registerDefaults) {
      this.registerCoreReactions();
    }
  }

  registerReaction(def: ReactionDefinition): void {
    this.registry.set(def.id, def);
    this.orderedDefinitions = Array.from(this.registry.values()).sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.id.localeCompare(b.id);
    });
  }

  getRegisteredReactions(): ReadonlyArray<ReactionDefinition> {
    return this.orderedDefinitions;
  }

  clearCooldownsForEntity(entityId: string): void {
    const prefix = `${entityId}:`;
    for (const key of this.cooldowns.keys()) {
      if (key.startsWith(prefix)) {
        this.cooldowns.delete(key);
      }
    }
  }

  clearAllCooldowns(): void {
    this.cooldowns.clear();
  }

  private isOnCooldown(entityId: string, reactionId: ReactionId, simTime: number, cooldown: number): boolean {
    if (cooldown <= 0) return false;
    const key = `${entityId}:${reactionId}`;
    const last = this.cooldowns.get(key);
    if (last === undefined) return false;
    return simTime - last < cooldown;
  }

  private markTriggered(entityId: string, reactionId: ReactionId, simTime: number): void {
    this.cooldowns.set(`${entityId}:${reactionId}`, simTime);
  }

  evaluate(ctx: ReactionContext): ReactionEffectPlan[] {
    if (ctx.attack.allowSecondaryReactions === false) return [];
    const depth = ctx.attack.reactionDepth ?? 0;
    if (depth >= COMBAT_CONFIG.safety.maxReactionDepth) return [];

    const plans: ReactionEffectPlan[] = [];

    for (let i = 0; i < this.orderedDefinitions.length; i++) {
      const def = this.orderedDefinitions[i];
      if (ctx.triggeredReactions.has(def.id)) continue;

      const cd =
        def.id === 'shock_interruption' && ctx.target.kind === 'boss'
          ? COMBAT_CONFIG.reactions.shock_interruption.bossCooldown
          : def.cooldownSeconds;

      if (this.isOnCooldown(ctx.target.id, def.id, ctx.simTime, cd)) {
        continue;
      }

      const plan = def.evaluate(ctx);
      if (plan) {
        this.markTriggered(ctx.target.id, def.id, ctx.simTime);
        ctx.triggeredReactions.add(def.id);
        plans.push(plan);
      }
    }

    return plans;
  }

  private registerCoreReactions(): void {
    // 1. Cryogenic Shatter: Freezing / Frozen + Explosive (or heavy Cryo Mastery impact)
    this.registerReaction({
      id: 'cryogenic_shatter',
      name: 'Cryogenic Shatter',
      priority: 100,
      cooldownSeconds: COMBAT_CONFIG.reactions.cryogenic_shatter.cooldown,
      evaluate: (ctx) => {
        const cfg = COMBAT_CONFIG.reactions.cryogenic_shatter;
        const freezeIntensity = ctx.getStatusIntensity(ctx.target.id, 'freezing');
        const hasFreeze = ctx.target.isFrozen || freezeIntensity >= cfg.minFreezeIntensity;
        if (!hasFreeze) return null;

        const cryoMastery = ctx.attack.attackerTraits?.cryoMasteryStacks ?? 0;
        const qualifies =
          ctx.attack.damageType === 'explosive' ||
          (cryoMastery > 0 && ctx.attack.damageType === 'physical' && ctx.damageDealt >= 40);
        if (!qualifies) return null;

        const masteryMult = 1 + cryoMastery * 0.4;
        const frozenMult = ctx.target.isFrozen ? cfg.frozenMultiplier : 1;
        const shatterDmg = Math.round(
          (ctx.damageDealt * cfg.damageRatio + cfg.flatBonus) * frozenMult * masteryMult,
        );
        const nearby = ctx.findNearbyEntities(ctx.target.x, ctx.target.y, cfg.radius, ctx.target.id);
        const bonusAttacks = [
          {
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: ctx.target.id,
            damageType: 'explosive' as const,
            baseDamage: shatterDmg,
            bypassShield: false,
            allowSecondaryReactions: true,
          },
          ...nearby.slice(0, COMBAT_CONFIG.safety.maxChainTargets).map((other) => ({
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: other.id,
            damageType: 'cryogenic' as const,
            baseDamage: Math.round(shatterDmg * 0.6),
            allowSecondaryReactions: false,
          })),
        ];

        return {
          reactionId: 'cryogenic_shatter',
          label: 'SHATTER!',
          color: '#7dd3fc',
          hexColor: 0x38bdf8,
          consumeStatuses: [{ targetId: ctx.target.id, statusId: 'freezing' }],
          bonusAttacks,
          statusApplications: [
            {
              targetId: ctx.target.id,
              input: { statusId: 'fractured', duration: 3.5, sourceId: ctx.attack.sourceId },
            },
          ],
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: cfg.radius, sfx: 'shatter' },
        };
      },
    });

    // 2. Corrosive Breach: Corrosion + Physical -> Armor-piercing breach + Fractured
    this.registerReaction({
      id: 'corrosive_breach',
      name: 'Corrosive Breach',
      priority: 95,
      cooldownSeconds: COMBAT_CONFIG.reactions.corrosive_breach.cooldown,
      evaluate: (ctx) => {
        if (ctx.attack.damageType !== 'physical') return null;
        const stacks = ctx.getStatusStacks(ctx.target.id, 'corrosion');
        if (stacks <= 0) return null;
        const cfg = COMBAT_CONFIG.reactions.corrosive_breach;
        const bonusDamage = Math.max(
          8,
          Math.round(ctx.damageDealt * (cfg.baseBonus + stacks * cfg.perStackBonus)),
        );
        return {
          reactionId: 'corrosive_breach',
          label: 'BREACH!',
          color: '#bef264',
          hexColor: 0xa3e635,
          bonusAttacks: [
            {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: ctx.target.id,
              damageType: 'acid',
              baseDamage: bonusDamage,
              bypassShield: true,
              modifiers: [{ id: 'corrosive_pen', armorPenetration: cfg.armorPenetration }],
              allowSecondaryReactions: false,
            },
          ],
          statusApplications:
            stacks >= 2
              ? [
                  {
                    targetId: ctx.target.id,
                    input: { statusId: 'fractured', duration: 3.0, sourceId: ctx.attack.sourceId },
                  },
                ]
              : undefined,
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: 42, sfx: 'acid' },
        };
      },
    });

    // 3. Conductive Burst: Electric + Wet / Coolant environment
    this.registerReaction({
      id: 'conductive_burst',
      name: 'Conductive Burst',
      priority: 90,
      cooldownSeconds: COMBAT_CONFIG.reactions.conductive_burst.cooldown,
      evaluate: (ctx) => {
        if (ctx.attack.damageType !== 'electric') return null;
        const isWet =
          ctx.environmentTags.has('wet') ||
          ctx.environmentTags.has('coolant') ||
          ctx.target.environmentTags.has('wet') ||
          ctx.target.environmentTags.has('coolant');
        if (!isWet) return null;

        const cfg = COMBAT_CONFIG.reactions.conductive_burst;
        const conductiveSkin = ctx.attack.attackerTraits?.conductiveSkinStacks ?? 0;
        const radius = cfg.radius * (1 + conductiveSkin * 0.25);
        const maxTargets = Math.min(
          COMBAT_CONFIG.safety.maxChainTargets,
          cfg.maxTargets + conductiveSkin * 2,
        );
        const burstDmg = Math.round(ctx.damageDealt * cfg.damageRatio + cfg.flatBonus);
        const nearby = ctx.findNearbyEntities(ctx.target.x, ctx.target.y, radius, ctx.target.id);
        const targets = nearby.slice(0, maxTargets);
        const chainPoints = [{ x: ctx.target.x, y: ctx.target.y }];
        const bonusAttacks = [
          {
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: ctx.target.id,
            damageType: 'electric' as const,
            baseDamage: Math.round(burstDmg * 0.65),
            allowSecondaryReactions: false,
          },
          ...targets.map((other) => {
            chainPoints.push({ x: other.x, y: other.y });
            return {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: other.id,
              damageType: 'electric' as const,
              baseDamage: burstDmg,
              statusApplications: [
                { statusId: 'electricity' as const, duration: 2.0, sourceId: ctx.attack.sourceId },
                { statusId: 'shock' as const, intensity: 30, sourceId: ctx.attack.sourceId },
              ],
              allowSecondaryReactions: false,
            };
          }),
        ];

        return {
          reactionId: 'conductive_burst',
          label: 'CONDUCTIVE!',
          color: '#93c5fd',
          hexColor: 0x60a5fa,
          bonusAttacks,
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius, sfx: 'shock' },
          chainFeedback: chainPoints.length > 1 ? { points: chainPoints, sfx: 'shock' } : undefined,
        };
      },
    });

    // 4. Toxic Ignition: Toxicity / Toxic Gas / Acid Pool + Fire
    this.registerReaction({
      id: 'toxic_ignition',
      name: 'Toxic Ignition',
      priority: 85,
      cooldownSeconds: COMBAT_CONFIG.reactions.toxic_ignition.cooldown,
      evaluate: (ctx) => {
        if (ctx.attack.damageType !== 'fire') return null;
        const toxStacks = ctx.getStatusStacks(ctx.target.id, 'toxicity');
        const hasToxicEnv =
          ctx.environmentTags.has('toxic_gas') ||
          ctx.environmentTags.has('acid_pool') ||
          ctx.target.environmentTags.has('toxic_gas') ||
          ctx.target.environmentTags.has('acid_pool');
        if (toxStacks <= 0 && !hasToxicEnv) return null;

        const cfg = COMBAT_CONFIG.reactions.toxic_ignition;
        const toxMetab = ctx.attack.attackerTraits?.toxicMetabolismStacks ?? 0;
        const mult = 1 + toxMetab * 0.3;
        const blastDmg = Math.round(
          (cfg.baseBlastDamage + Math.max(1, toxStacks) * cfg.perStackDamage) * mult,
        );

        const nearby = ctx.findNearbyEntities(ctx.target.x, ctx.target.y, cfg.radius, ctx.target.id);
        const bonusAttacks = [
          {
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: ctx.target.id,
            damageType: 'explosive' as const,
            baseDamage: blastDmg,
            statusApplications: [
              { statusId: 'burning' as const, duration: 3.2, sourceId: ctx.attack.sourceId },
            ],
            allowSecondaryReactions: true,
          },
          ...nearby.slice(0, COMBAT_CONFIG.safety.maxChainTargets).map((other) => ({
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: other.id,
            damageType: 'fire' as const,
            baseDamage: Math.round(blastDmg * 0.72),
            statusApplications: [
              { statusId: 'burning' as const, duration: 2.6, sourceId: ctx.attack.sourceId },
            ],
            allowSecondaryReactions: false,
          })),
        ];

        return {
          reactionId: 'toxic_ignition',
          label: 'TOXIC IGNITE!',
          color: '#fb923c',
          hexColor: 0xf97316,
          consumeStatuses:
            toxStacks > 0 ? [{ targetId: ctx.target.id, statusId: 'toxicity' }] : undefined,
          bonusAttacks,
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: cfg.radius, sfx: 'ignite' },
          healAttacker: toxMetab > 0 ? 3 * toxMetab : 0,
        };
      },
    });

    // 5. Radioactive Mutation: Radiation + Mutant / Eligible Mutation -> Controlled unstable burst
    this.registerReaction({
      id: 'radioactive_mutation',
      name: 'Radioactive Mutation',
      priority: 80,
      cooldownSeconds: COMBAT_CONFIG.reactions.radioactive_mutation.cooldown,
      evaluate: (ctx) => {
        const nucRes = ctx.attack.attackerTraits?.nuclearResonanceStacks ?? 0;
        const radIntensity = ctx.getStatusIntensity(ctx.target.id, 'radiation');
        const isRadHit =
          ctx.attack.damageType === 'radiation' ||
          ctx.appliedStatuses.includes('radiation');
        if (!isRadHit && !(nucRes > 0 && radIntensity >= COMBAT_CONFIG.reactions.radioactive_mutation.minRadIntensity)) {
          return null;
        }

        const isEligibleTarget =
          Boolean(ctx.target.resistanceProfile.isMutantBio) ||
          Boolean(ctx.target.canMutate) ||
          Boolean(ctx.attack.attackerTraits?.hasMutantBio) ||
          nucRes > 0;
        if (!isEligibleTarget) return null;
        if (radIntensity < COMBAT_CONFIG.reactions.radioactive_mutation.minRadIntensity && nucRes === 0) {
          return null;
        }

        const cfg = COMBAT_CONFIG.reactions.radioactive_mutation;
        const blastDmg = Math.round(cfg.blastDamage * (1 + nucRes * 0.35));
        const nearby = ctx.findNearbyEntities(ctx.target.x, ctx.target.y, cfg.radius, ctx.target.id);

        return {
          reactionId: 'radioactive_mutation',
          label: 'MUTATION SURGE!',
          color: '#a3e635',
          hexColor: 0x84cc16,
          consumeStatuses: [{ targetId: ctx.target.id, statusId: 'radiation', stacksToConsume: 2 }],
          bonusAttacks: [
            {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: ctx.target.id,
              damageType: 'radiation',
              baseDamage: blastDmg,
              allowSecondaryReactions: false,
            },
            ...nearby.slice(0, 3).map((other) => ({
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: other.id,
              damageType: 'radiation' as const,
              baseDamage: Math.round(blastDmg * 0.65),
              statusApplications: [
                { statusId: 'radiation' as const, intensity: 20, sourceId: ctx.attack.sourceId },
              ],
              allowSecondaryReactions: false,
            })),
          ],
          statusApplications: [
            {
              targetId: ctx.target.id,
              input: { statusId: 'marked', intensity: 25, duration: 4.0, sourceId: ctx.attack.sourceId },
            },
          ],
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: cfg.radius, sfx: 'rad' },
        };
      },
    });

    // 6. Hemorrhagic Execution: Bleeding + Crit / Low-HP execution (bounded on elites & bosses)
    this.registerReaction({
      id: 'hemorrhagic_execution',
      name: 'Hemorrhagic Execution',
      priority: 75,
      cooldownSeconds: COMBAT_CONFIG.reactions.hemorrhagic_execution.cooldown,
      evaluate: (ctx) => {
        const bleedStacks = ctx.getStatusStacks(ctx.target.id, 'bleeding');
        if (bleedStacks <= 0) return null;

        const cfg = COMBAT_CONFIG.reactions.hemorrhagic_execution;
        const hpRatio = ctx.target.hp / Math.max(1, ctx.target.maxHp);
        const qualifies =
          (ctx.attack.isCrit && bleedStacks >= 1) ||
          (ctx.attack.isExecutionEligible && bleedStacks >= 1) ||
          (hpRatio <= cfg.lowHpRatioThreshold && bleedStacks >= cfg.minStacks);
        if (!qualifies) return null;

        let execDmg = cfg.flatBonus + bleedStacks * cfg.perStackDamage + Math.round(ctx.damageDealt * 0.35);
        if (ctx.target.kind === 'boss') {
          execDmg = Math.min(cfg.bossDamageCap, execDmg);
        } else if (ctx.target.isEliteOrBoss) {
          execDmg = Math.min(cfg.eliteDamageCap, execDmg);
        }

        return {
          reactionId: 'hemorrhagic_execution',
          label: 'HEMORRHAGE!',
          color: '#ef4444',
          hexColor: 0xef4444,
          consumeStatuses: [{ targetId: ctx.target.id, statusId: 'bleeding', stacksToConsume: 2 }],
          bonusAttacks: [
            {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: ctx.target.id,
              damageType: 'bleeding',
              baseDamage: execDmg,
              bypassShield: true,
              allowSecondaryReactions: false,
            },
          ],
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: 38, sfx: 'bleed' },
        };
      },
    });

    // 7. Electro-Cryogenic Conduction: Electric + Freezing (or Cryo + Electricity) without self-loop
    this.registerReaction({
      id: 'electro_cryogenic_conduction',
      name: 'Electro-Cryogenic Conduction',
      priority: 70,
      cooldownSeconds: COMBAT_CONFIG.reactions.electro_cryogenic_conduction.cooldown,
      evaluate: (ctx) => {
        const hasFreezing = ctx.target.isFrozen || ctx.hasStatus(ctx.target.id, 'freezing');
        const hasElec = ctx.hasStatus(ctx.target.id, 'electricity');
        const matches =
          (ctx.attack.damageType === 'electric' && hasFreezing) ||
          (ctx.attack.damageType === 'cryogenic' && hasElec);
        if (!matches) return null;

        const cfg = COMBAT_CONFIG.reactions.electro_cryogenic_conduction;
        const nearby = ctx.findNearbyEntities(ctx.target.x, ctx.target.y, cfg.radius, ctx.target.id);
        const targets = nearby.slice(0, cfg.maxTargets);
        const arcDmg = Math.round(ctx.damageDealt * cfg.damageRatio + cfg.flatBonus);
        const chainPoints = [{ x: ctx.target.x, y: ctx.target.y }];

        const bonusAttacks = [
          {
            sourceId: ctx.attack.sourceId,
            sourceKind: ctx.attack.sourceKind,
            targetId: ctx.target.id,
            damageType: 'electric' as const,
            baseDamage: arcDmg,
            statusApplications: [
              { statusId: 'shock' as const, intensity: cfg.shockAmount, sourceId: ctx.attack.sourceId },
            ],
            allowSecondaryReactions: false,
          },
          ...targets.map((other) => {
            chainPoints.push({ x: other.x, y: other.y });
            return {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: other.id,
              damageType: 'electric' as const,
              baseDamage: Math.round(arcDmg * 0.78),
              statusApplications: [
                { statusId: 'freezing' as const, intensity: 22, sourceId: ctx.attack.sourceId },
                { statusId: 'shock' as const, intensity: 28, sourceId: ctx.attack.sourceId },
              ],
              allowSecondaryReactions: false,
            };
          }),
        ];

        return {
          reactionId: 'electro_cryogenic_conduction',
          label: 'CRYO-ARC!',
          color: '#67e8f9',
          hexColor: 0x22d3ee,
          bonusAttacks,
          chainFeedback: { points: chainPoints, sfx: 'shock' },
        };
      },
    });

    // 8. Shock Interruption: Shock threshold / electric windup interrupt respecting boss phases
    this.registerReaction({
      id: 'shock_interruption',
      name: 'Shock Interruption',
      priority: 65,
      cooldownSeconds: COMBAT_CONFIG.reactions.shock_interruption.cooldown,
      evaluate: (ctx) => {
        if (!ctx.target.isWindingUp) return null;
        if (ctx.target.resistanceProfile.interruptImmune) return null;
        if (ctx.target.interruptCooldownRemaining > 0) return null;
        // Phase-2 shielded bosses resist stun/interruption until shield breaks
        if (ctx.target.kind === 'boss' && ctx.target.bossPhase >= 2 && ctx.target.shieldHp > 0) {
          return null;
        }

        const cfg = COMBAT_CONFIG.reactions.shock_interruption;
        const shockIntensity = ctx.getStatusIntensity(ctx.target.id, 'shock');
        const qualifies =
          shockIntensity >= cfg.interruptThreshold ||
          (ctx.attack.damageType === 'electric' && shockIntensity >= 35);
        if (!qualifies) return null;

        return {
          reactionId: 'shock_interruption',
          label: 'INTERRUPTED!',
          color: '#fef08a',
          hexColor: 0xfacc15,
          consumeStatuses: [{ targetId: ctx.target.id, statusId: 'shock' }],
          interruptTarget: {
            targetId: ctx.target.id,
            extraVulnerabilityDuration: cfg.markDuration,
          },
          bonusAttacks: [
            {
              sourceId: ctx.attack.sourceId,
              sourceKind: ctx.attack.sourceKind,
              targetId: ctx.target.id,
              damageType: 'electric',
              baseDamage: cfg.bonusDamage,
              allowSecondaryReactions: false,
            },
          ],
          statusApplications: [
            {
              targetId: ctx.target.id,
              input: {
                statusId: 'marked',
                intensity: 25,
                duration: cfg.markDuration,
                sourceId: ctx.attack.sourceId,
              },
            },
          ],
          aoeFeedback: { x: ctx.target.x, y: ctx.target.y, radius: 52, sfx: 'shock' },
        };
      },
    });
  }
}

import { COMBAT_CONFIG } from './combatConfig';
import { ReactionEngine } from './ReactionEngine';
import { StatusEffectManager } from './StatusEffectManager';
import type {
  AttackEvent,
  AttackResult,
  CombatEntityState,
  CombatFeedbackCue,
  DamageType,
  EnvironmentTag,
  ReactionId,
  StatusEffectId,
} from './types';

export interface CombatUpdateHooks {
  onDamageApplied?: (target: CombatEntityState, amount: number, damageType: DamageType, isCrit: boolean) => void;
  onEntityDied?: (target: CombatEntityState, killerId: string) => void;
  onInterrupt?: (target: CombatEntityState) => void;
  onHealAttacker?: (attackerId: string, amount: number) => void;
  onToxicDeathSpread?: (x: number, y: number, radius: number, stacks: number, sourceId: string) => void;
}

export class CombatEngine {
  public readonly statuses: StatusEffectManager;
  public readonly reactions: ReactionEngine;

  private entities = new Map<string, CombatEntityState>();
  private simTime = 0;
  private eventSeq = 1;
  private processedEventIds: string[] = [];
  private processedEventSet = new Set<string>();
  private rng: () => number;

  constructor(options?: {
    statuses?: StatusEffectManager;
    reactions?: ReactionEngine;
    rng?: () => number;
  }) {
    this.statuses = options?.statuses ?? new StatusEffectManager();
    this.reactions = options?.reactions ?? new ReactionEngine(true);
    this.rng = options?.rng ?? Math.random;
  }

  getSimTime(): number {
    return this.simTime;
  }

  registerEntity(entity: CombatEntityState): void {
    this.entities.set(entity.id, entity);
  }

  getEntity(entityId: string): CombatEntityState | undefined {
    return this.entities.get(entityId);
  }

  removeEntity(entityId: string): void {
    this.entities.delete(entityId);
    this.statuses.clearEntity(entityId);
    this.reactions.clearCooldownsForEntity(entityId);
  }

  clearAll(): void {
    this.entities.clear();
    this.statuses.clearAll();
    this.reactions.clearAllCooldowns();
    this.processedEventIds.length = 0;
    this.processedEventSet.clear();
    this.simTime = 0;
  }

  findNearbyEntities(
    x: number,
    y: number,
    radius: number,
    excludeId?: string,
    kindFilter?: CombatEntityState['kind'][],
  ): CombatEntityState[] {
    const out: CombatEntityState[] = [];
    for (const ent of this.entities.values()) {
      if (!ent.isAlive || ent.hp <= 0) continue;
      if (excludeId && ent.id === excludeId) continue;
      if (kindFilter && !kindFilter.includes(ent.kind)) continue;
      if (Math.hypot(ent.x - x, ent.y - y) <= radius + ent.radius) {
        out.push(ent);
      }
    }
    out.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    return out;
  }

  private nextEventId(): string {
    return `evt_${this.eventSeq++}`;
  }

  private recordEventId(eventId: string): boolean {
    if (this.processedEventSet.has(eventId)) return false;
    this.processedEventSet.add(eventId);
    this.processedEventIds.push(eventId);
    if (this.processedEventIds.length > COMBAT_CONFIG.safety.maxProcessedEventHistory) {
      const oldest = this.processedEventIds.shift();
      if (oldest) this.processedEventSet.delete(oldest);
    }
    return true;
  }

  /**
   * Executes the centralized 13-step combat pipeline for an attack event
   * and any bounded secondary reaction events it triggers.
   */
  applyAttack(inputAttack: AttackEvent, hooks?: CombatUpdateHooks): AttackResult {
    const rootEventId = inputAttack.rootEventId ?? inputAttack.eventId ?? this.nextEventId();
    const sharedTriggered = inputAttack.triggeredReactions ?? new Set<ReactionId>();
    const secondaryCounter = { count: 0 };

    return this.executeAttackStep(
      {
        ...inputAttack,
        eventId: inputAttack.eventId ?? rootEventId,
        rootEventId,
        reactionDepth: inputAttack.reactionDepth ?? 0,
        triggeredReactions: sharedTriggered,
      },
      secondaryCounter,
      hooks,
    );
  }

  private executeAttackStep(
    attack: AttackEvent,
    secondaryCounter: { count: number },
    hooks?: CombatUpdateHooks,
  ): AttackResult {
    // 1. Attack creation & ID resolution
    const eventId = attack.eventId ?? this.nextEventId();
    const rootEventId = attack.rootEventId ?? eventId;
    const reactionDepth = attack.reactionDepth ?? 0;
    const triggeredReactions = attack.triggeredReactions ?? new Set<ReactionId>();

    // 2. Target detection & alive validation
    const target = this.entities.get(attack.targetId);
    if (!target || !target.isAlive || target.hp <= 0) {
      return {
        eventId,
        rootEventId,
        deduplicated: false,
        targetAliveBefore: false,
        targetDied: false,
        damageType: attack.damageType,
        rawDamage: 0,
        finalDamage: 0,
        shieldAbsorbed: 0,
        hpDamage: 0,
        wasBlockedOrImmune: false,
        wasCrit: false,
        appliedStatuses: [],
        triggeredReactions: [],
        interruptedWindup: false,
        feedback: [],
      };
    }

    // 3. Collision / duplicate event prevention
    if (!this.recordEventId(eventId)) {
      return {
        eventId,
        rootEventId,
        deduplicated: true,
        targetAliveBefore: true,
        targetDied: false,
        damageType: attack.damageType,
        rawDamage: 0,
        finalDamage: 0,
        shieldAbsorbed: 0,
        hpDamage: 0,
        wasBlockedOrImmune: false,
        wasCrit: false,
        appliedStatuses: [],
        triggeredReactions: [],
        interruptedWindup: false,
        feedback: [],
      };
    }

    const feedback: CombatFeedbackCue[] = [];
    const appliedStatuses: StatusEffectId[] = [];
    const newlyTriggeredReactions: ReactionId[] = [];
    let interruptedWindup = false;

    // 4. Base damage calculation
    const rawBase = Math.max(0, attack.baseDamage);

    // 5. Modifiers application (flat, additive %, multiplicative %, marked/corrosion/fractured, crits)
    let flatBonus = 0;
    let additivePct = 0;
    let multProduct = 1;
    let armorPen = 0;

    if (attack.modifiers) {
      for (let i = 0; i < attack.modifiers.length; i++) {
        const mod = attack.modifiers[i];
        if (mod.flat) flatBonus += mod.flat;
        if (mod.additivePct) additivePct += mod.additivePct;
        if (mod.multiplier !== undefined) multProduct *= mod.multiplier;
        if (mod.armorPenetration) armorPen = Math.max(armorPen, mod.armorPenetration);
      }
    }

    // Marked & Corrosion & Fractured incoming damage bonuses
    additivePct += this.statuses.getIncomingDamageBonus(target.id, attack.damageType);

    // Elite/Boss damage scaling if present
    if (target.isEliteOrBoss && attack.attackerTraits?.eliteBossMultiplier) {
      multProduct *= attack.attackerTraits.eliteBossMultiplier;
    }

    // Crit handling (can be boosted by Marked targets)
    let isCrit = Boolean(attack.isCrit);
    const markedCritBonus = this.statuses.getIncomingCritBonus(target.id);
    if (!isCrit && markedCritBonus > 0 && rawBase > 0 && this.rng() < markedCritBonus) {
      isCrit = true;
    }
    const critMult = isCrit ? Math.max(1.25, attack.critMultiplier ?? 1.85) : 1;

    const modifiedDamage = Math.max(
      0,
      (rawBase + flatBonus) * Math.max(0.1, 1 + additivePct) * multProduct * critMult,
    );

    // 6. Resistance & immunity evaluation
    const resistVal = target.resistanceProfile.resistances?.[attack.damageType] ?? 0;
    const clampedResist = Math.max(-1, Math.min(1, resistVal));
    if (clampedResist >= 0.999) {
      feedback.push({
        kind: 'damage',
        targetId: target.id,
        x: target.x,
        y: target.y - target.radius,
        color: '#94a3b8',
        hexColor: 0x94a3b8,
        label: 'IMMUNE',
        amount: 0,
        damageType: attack.damageType,
      });
      return {
        eventId,
        rootEventId,
        deduplicated: false,
        targetAliveBefore: true,
        targetDied: false,
        damageType: attack.damageType,
        rawDamage: rawBase,
        finalDamage: 0,
        shieldAbsorbed: 0,
        hpDamage: 0,
        wasBlockedOrImmune: true,
        wasCrit: false,
        appliedStatuses: [],
        triggeredReactions: [],
        interruptedWindup: false,
        feedback,
      };
    }

    // Armor & Corrosion shred (Physical & Explosive affected by armor; shredded by Corrosion)
    const armorShred = this.statuses.getArmorShred(target.id);
    const effectiveArmor =
      attack.damageType === 'physical' || attack.damageType === 'explosive'
        ? Math.max(0, target.armor * (1 - armorShred) * (1 - armorPen))
        : 0;

    // If resistant (>0), armorPen reduces positive resistance too
    const effectiveResist =
      clampedResist > 0 ? clampedResist * (1 - armorPen * 0.7) : clampedResist;

    const finalDamage =
      modifiedDamage <= 0
        ? 0
        : Math.max(
            1,
            Math.round(modifiedDamage * (1 - effectiveResist) * (1 - effectiveArmor)),
          );

    // 7. Shield absorption & HP damage application
    let remaining = finalDamage;
    let shieldAbsorbed = 0;
    if (!attack.bypassShield && target.shieldHp > 0 && remaining > 0) {
      shieldAbsorbed = Math.min(target.shieldHp, remaining);
      target.shieldHp -= shieldAbsorbed;
      remaining -= shieldAbsorbed;
    }

    const hpDamage = Math.min(target.hp, remaining);
    target.hp = Math.max(0, target.hp - remaining);

    if (finalDamage > 0) {
      hooks?.onDamageApplied?.(target, finalDamage, attack.damageType, isCrit);
      const dmgMeta = COMBAT_CONFIG.damageTypes[attack.damageType];
      feedback.push({
        kind: 'damage',
        targetId: target.id,
        x: target.x,
        y: target.y - target.radius,
        color: isCrit ? '#facc15' : shieldAbsorbed > 0 && hpDamage <= 0 ? '#38bdf8' : dmgMeta.color,
        hexColor: isCrit ? 0xfacc15 : dmgMeta.hexColor,
        amount: finalDamage,
        isCrit,
        damageType: attack.damageType,
        sfx: isCrit ? 'crit' : 'hit',
      });
    }

    // 8. Status effect application (respecting immunities, buildup scale, stacking policies, per-cycle cap)
    if (target.hp > 0 && attack.statusApplications && attack.statusApplications.length > 0) {
      let appliedInCycle = 0;
      for (let i = 0; i < attack.statusApplications.length; i++) {
        if (appliedInCycle >= COMBAT_CONFIG.safety.maxStatusApplicationsPerCycle) break;
        const app = attack.statusApplications[i];
        const chance = app.chance ?? 1;
        if (chance < 1 && this.rng() >= chance) continue;

        // Apply Cryo Mastery / Toxic Metabolism / Nuclear Resonance potency boosts
        let intensity = app.intensity;
        let tickDamage = app.tickDamage;
        if (app.statusId === 'freezing' && attack.attackerTraits?.cryoMasteryStacks) {
          const mult = 1 + attack.attackerTraits.cryoMasteryStacks * 0.35;
          intensity = Math.round(
            (intensity ?? COMBAT_CONFIG.statusEffects.freezing.defaultIntensity) * mult,
          );
        }
        if (
          (app.statusId === 'toxicity' || app.statusId === 'corrosion') &&
          attack.attackerTraits?.toxicMetabolismStacks
        ) {
          const mult = 1 + attack.attackerTraits.toxicMetabolismStacks * 0.3;
          tickDamage = Math.round(
            (tickDamage ?? COMBAT_CONFIG.statusEffects[app.statusId].defaultTickDamage) * mult,
          );
        }

        const res = this.statuses.applyStatus(
          target,
          {
            ...app,
            intensity,
            tickDamage,
            sourceId: app.sourceId ?? attack.sourceId,
          },
          this.simTime,
        );

        if (res.applied) {
          appliedInCycle += 1;
          appliedStatuses.push(app.statusId);
          const sDef = this.statuses.getDefinition(app.statusId);
          feedback.push({
            kind: 'status',
            targetId: target.id,
            x: target.x,
            y: target.y,
            color: sDef.color,
            hexColor: sDef.hexColor,
            statusId: app.statusId,
            label: res.triggeredFreeze ? 'FROZEN!' : undefined,
          });
        }
      }
    }

    // Merge attack & target environment tags cleanly
    const envTags = new Set<EnvironmentTag>(target.environmentTags);
    if (attack.environmentTags) {
      for (let i = 0; i < attack.environmentTags.length; i++) {
        envTags.add(attack.environmentTags[i]);
      }
    }

    // 9. Reaction evaluation & 10. Secondary effect propagation (bounded by maxReactionDepth & maxSecondaryEvents)
    if (
      attack.allowSecondaryReactions !== false &&
      reactionDepth < COMBAT_CONFIG.safety.maxReactionDepth &&
      secondaryCounter.count < COMBAT_CONFIG.safety.maxSecondaryEventsPerRoot
    ) {
      const plans = this.reactions.evaluate({
        simTime: this.simTime,
        attack,
        target,
        damageDealt: finalDamage,
        appliedStatuses,
        environmentTags: envTags,
        triggeredReactions,
        getEntityStatuses: (id) => this.statuses.getActiveStatuses(id),
        hasStatus: (id, st) => this.statuses.hasStatus(id, st),
        getStatusIntensity: (id, st) => this.statuses.getStatusIntensity(id, st),
        getStatusStacks: (id, st) => this.statuses.getStatusStacks(id, st),
        findNearbyEntities: (x, y, radius, excludeId) =>
          this.findNearbyEntities(
            x,
            y,
            radius,
            excludeId,
            target.kind === 'player' ? ['player'] : ['enemy', 'boss'],
          ),
      });

      for (let pIdx = 0; pIdx < plans.length; pIdx++) {
        const plan = plans[pIdx];
        newlyTriggeredReactions.push(plan.reactionId);

        feedback.push({
          kind: 'reaction',
          targetId: target.id,
          x: target.x,
          y: target.y - target.radius - 10,
          color: plan.color,
          hexColor: plan.hexColor,
          reactionId: plan.reactionId,
          label: plan.label,
        });

        if (plan.aoeFeedback) {
          feedback.push({
            kind: 'aoe',
            targetId: target.id,
            x: plan.aoeFeedback.x,
            y: plan.aoeFeedback.y,
            color: plan.color,
            hexColor: plan.hexColor,
            radius: plan.aoeFeedback.radius,
            reactionId: plan.reactionId,
            sfx: plan.aoeFeedback.sfx,
          });
        }
        if (plan.chainFeedback) {
          feedback.push({
            kind: 'chain',
            targetId: target.id,
            x: target.x,
            y: target.y,
            color: plan.color,
            hexColor: plan.hexColor,
            chainPoints: plan.chainFeedback.points,
            reactionId: plan.reactionId,
            sfx: plan.chainFeedback.sfx,
          });
        }

        // Consume statuses requested by reaction
        if (plan.consumeStatuses) {
          for (const con of plan.consumeStatuses) {
            this.statuses.consumeStatus(con.targetId, con.statusId, con.stacksToConsume);
            if (con.statusId === 'freezing') {
              const conEnt = this.entities.get(con.targetId);
              if (conEnt) {
                conEnt.isFrozen = false;
                conEnt.frozenTimer = 0;
              }
            }
          }
        }

        // Apply post-reaction statuses
        if (plan.statusApplications) {
          for (const postApp of plan.statusApplications) {
            const postEnt = this.entities.get(postApp.targetId);
            if (postEnt && postEnt.isAlive && postEnt.hp > 0) {
              this.statuses.applyStatus(postEnt, postApp.input, this.simTime);
            }
          }
        }

        // 11. Interruption handling (Shock Interruption)
        if (plan.interruptTarget) {
          const intEnt = this.entities.get(plan.interruptTarget.targetId);
          if (intEnt && intEnt.isWindingUp && !intEnt.resistanceProfile.interruptImmune) {
            intEnt.isWindingUp = false;
            intEnt.interruptCooldownRemaining =
              intEnt.kind === 'boss'
                ? COMBAT_CONFIG.gameplay.bossInterruptCooldown
                : COMBAT_CONFIG.gameplay.enemyInterruptCooldown;
            interruptedWindup = true;
            hooks?.onInterrupt?.(intEnt);
            feedback.push({
              kind: 'interrupt',
              targetId: intEnt.id,
              x: intEnt.x,
              y: intEnt.y - intEnt.radius - 14,
              color: '#fef08a',
              hexColor: 0xfacc15,
              label: 'INTERRUPTED!',
              sfx: 'shock',
            });
          }
        }

        // Attacker healing (Toxic Metabolism synergy)
        if (plan.healAttacker && plan.healAttacker > 0) {
          hooks?.onHealAttacker?.(attack.sourceId, plan.healAttacker);
        }

        // Execute secondary bonus attacks through the centralized pipeline
        if (plan.bonusAttacks) {
          for (let bIdx = 0; bIdx < plan.bonusAttacks.length; bIdx++) {
            if (secondaryCounter.count >= COMBAT_CONFIG.safety.maxSecondaryEventsPerRoot) break;
            secondaryCounter.count += 1;
            const secAttack = plan.bonusAttacks[bIdx];
            const secResult = this.executeAttackStep(
              {
                ...secAttack,
                eventId: this.nextEventId(),
                rootEventId,
                reactionDepth: reactionDepth + 1,
                triggeredReactions,
                attackerTraits: attack.attackerTraits,
              },
              secondaryCounter,
              hooks,
            );
            for (let f = 0; f < secResult.feedback.length; f++) {
              feedback.push(secResult.feedback[f]);
            }
          }
        }
      }
    }

    // 12. Death handling (once-only transition alive -> dead)
    let targetDied = false;
    if (target.isAlive && target.hp <= 0) {
      target.isAlive = false;
      target.hp = 0;
      targetDied = true;

      const toxStacks = this.statuses.getStatusStacks(target.id, 'toxicity');
      if (toxStacks > 0 && target.kind === 'enemy') {
        hooks?.onToxicDeathSpread?.(
          target.x,
          target.y,
          COMBAT_CONFIG.gameplay.toxicityDeathSpreadRadius,
          toxStacks,
          attack.sourceId,
        );
      }

      this.statuses.clearEntity(target.id);
      this.reactions.clearCooldownsForEntity(target.id);
      hooks?.onEntityDied?.(target, attack.sourceId);

      feedback.push({
        kind: 'death',
        targetId: target.id,
        x: target.x,
        y: target.y,
        color: '#f8fafc',
        hexColor: 0xf8fafc,
      });
    }

    // 13. Return unified feedback & telemetry result
    return {
      eventId,
      rootEventId,
      deduplicated: false,
      targetAliveBefore: true,
      targetDied,
      damageType: attack.damageType,
      rawDamage: rawBase,
      finalDamage,
      shieldAbsorbed,
      hpDamage,
      wasBlockedOrImmune: false,
      wasCrit: isCrit,
      appliedStatuses,
      triggeredReactions: newlyTriggeredReactions,
      interruptedWindup,
      feedback,
    };
  }

  /**
   * Advances all active status timers, periodic DoTs, freeze thaw, and interrupt cooldowns.
   * All DoT damage routes back through the centralized pipeline with secondary reactions disabled
   * to guarantee zero infinite loops.
   */
  tick(dt: number, hooks?: CombatUpdateHooks): CombatFeedbackCue[] {
    if (dt <= 0) return [];
    this.simTime += dt;
    const allCues: CombatFeedbackCue[] = [];

    const tickHits = this.statuses.tick(dt, (id) => this.entities.get(id));
    for (let i = 0; i < tickHits.length; i++) {
      const hit = tickHits[i];
      const res = this.applyAttack(
        {
          sourceId: hit.sourceId,
          sourceKind: 'system',
          targetId: hit.targetId,
          damageType: hit.damageType,
          baseDamage: hit.damage,
          bypassShield: hit.bypassShield,
          allowSecondaryReactions: false,
        },
        hooks,
      );
      for (let f = 0; f < res.feedback.length; f++) {
        allCues.push(res.feedback[f]);
      }
    }

    return allCues;
  }

  /** Convenience helper for applying healing respecting Radiation healing reduction */
  calculateEffectiveHeal(entityId: string, rawHeal: number): number {
    if (rawHeal <= 0) return 0;
    const mult = this.statuses.getHealingMultiplier(entityId);
    return Math.max(1, Math.round(rawHeal * mult));
  }
}

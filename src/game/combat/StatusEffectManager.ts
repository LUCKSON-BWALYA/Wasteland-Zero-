import { COMBAT_CONFIG } from './combatConfig';
import type {
  CombatEntityState,
  DamageType,
  StatusApplicationInput,
  StatusEffectDefinition,
  StatusEffectId,
  StatusInstance,
} from './types';

export interface StatusTickHit {
  targetId: string;
  sourceId: string;
  statusId: StatusEffectId;
  damageType: DamageType;
  damage: number;
  bypassShield: boolean;
}

export class StatusEffectManager {
  private definitions: Record<StatusEffectId, StatusEffectDefinition>;
  private activeByEntity = new Map<string, StatusInstance[]>();

  constructor(
    customDefinitions?: Partial<Record<StatusEffectId, StatusEffectDefinition>>,
  ) {
    this.definitions = {
      ...COMBAT_CONFIG.statusEffects,
      ...(customDefinitions ?? {}),
    };
  }

  getDefinition(id: StatusEffectId): StatusEffectDefinition {
    return this.definitions[id];
  }

  getActiveStatuses(entityId: string): ReadonlyArray<StatusInstance> {
    return this.activeByEntity.get(entityId) ?? [];
  }

  hasStatus(entityId: string, statusId: StatusEffectId): boolean {
    const list = this.activeByEntity.get(entityId);
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      if (list[i].statusId === statusId && list[i].remainingDuration > 0) return true;
    }
    return false;
  }

  getStatusIntensity(entityId: string, statusId: StatusEffectId): number {
    const list = this.activeByEntity.get(entityId);
    if (!list) return 0;
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].statusId === statusId) {
        total += list[i].intensity;
      }
    }
    return total;
  }

  getStatusStacks(entityId: string, statusId: StatusEffectId): number {
    const list = this.activeByEntity.get(entityId);
    if (!list) return 0;
    let count = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].statusId === statusId) {
        count += list[i].stacks;
      }
    }
    return count;
  }

  applyStatus(
    entity: CombatEntityState,
    input: StatusApplicationInput,
    simTime: number,
  ): { applied: boolean; triggeredFreeze: boolean; reason?: string } {
    if (!entity.isAlive || entity.hp <= 0) {
      return { applied: false, triggeredFreeze: false, reason: 'dead' };
    }

    const immunities = entity.resistanceProfile.statusImmunities;
    if (immunities && immunities.includes(input.statusId)) {
      return { applied: false, triggeredFreeze: false, reason: 'immune' };
    }

    const def = this.definitions[input.statusId];
    if (!def) {
      return { applied: false, triggeredFreeze: false, reason: 'unknown' };
    }

    const buildupScale = entity.resistanceProfile.statusBuildupScale?.[input.statusId] ?? 1;
    if (buildupScale <= 0) {
      return { applied: false, triggeredFreeze: false, reason: 'scaled_zero' };
    }

    const duration = Math.max(0.1, input.duration ?? def.defaultDuration);
    const rawIntensity = (input.intensity ?? def.defaultIntensity) * buildupScale;
    const intensity = Math.max(1, Math.min(def.maxIntensity, rawIntensity));
    const stacksToAdd = Math.max(1, input.stacks ?? 1);
    const tickDamage = Math.max(0, input.tickDamage ?? def.defaultTickDamage);
    const sourceId = input.sourceId ?? 'system';

    let list = this.activeByEntity.get(entity.id);
    if (!list) {
      list = [];
      this.activeByEntity.set(entity.id, list);
    }

    let triggeredFreeze = false;

    switch (def.policy) {
      case 'refresh_duration': {
        const existing = list.find((s) => s.statusId === input.statusId);
        if (existing) {
          existing.remainingDuration = Math.max(existing.remainingDuration, duration);
          existing.maxDuration = Math.max(existing.maxDuration, duration);
          existing.intensity = Math.max(existing.intensity, intensity);
          existing.tickDamage = Math.max(existing.tickDamage, tickDamage);
          existing.sourceId = sourceId;
          existing.appliedAt = simTime;
        } else {
          list.push({
            statusId: input.statusId,
            policy: def.policy,
            remainingDuration: duration,
            maxDuration: duration,
            intensity,
            stacks: 1,
            tickDamage,
            tickTimer: def.tickInterval,
            tickInterval: def.tickInterval,
            sourceId,
            appliedAt: simTime,
          });
        }
        break;
      }

      case 'add_intensity': {
        const existing = list.find((s) => s.statusId === input.statusId);
        if (existing) {
          existing.intensity = Math.min(def.maxIntensity, existing.intensity + intensity);
          existing.stacks = Math.min(def.maxStacks, existing.stacks + stacksToAdd);
          existing.remainingDuration = Math.max(existing.remainingDuration, duration);
          existing.maxDuration = Math.max(existing.maxDuration, duration);
          existing.tickDamage = Math.max(existing.tickDamage, tickDamage);
          existing.sourceId = sourceId;
          existing.appliedAt = simTime;
        } else {
          list.push({
            statusId: input.statusId,
            policy: def.policy,
            remainingDuration: duration,
            maxDuration: duration,
            intensity,
            stacks: Math.min(def.maxStacks, stacksToAdd),
            tickDamage,
            tickTimer: def.tickInterval,
            tickInterval: def.tickInterval,
            sourceId,
            appliedAt: simTime,
          });
        }

        // Check accumulation threshold for Freezing -> Full Freeze
        if (input.statusId === 'freezing' && def.triggerThreshold) {
          const freezeInst = list.find((s) => s.statusId === 'freezing');
          if (freezeInst && freezeInst.intensity >= def.triggerThreshold && !entity.isFrozen) {
            entity.isFrozen = true;
            entity.frozenTimer =
              entity.kind === 'boss'
                ? COMBAT_CONFIG.gameplay.bossFreezeDuration
                : COMBAT_CONFIG.gameplay.freezeDuration;
            freezeInst.intensity = 35; // Partial consumption to avoid infinite stunlock
            triggeredFreeze = true;
          }
        }
        break;
      }

      case 'independent_stacks': {
        const sameList = list.filter((s) => s.statusId === input.statusId);
        if (sameList.length >= def.maxStacks) {
          // Replace the stack with shortest remaining duration
          let oldestIdx = -1;
          let minRem = Infinity;
          for (let i = 0; i < list.length; i++) {
            if (list[i].statusId === input.statusId && list[i].remainingDuration < minRem) {
              minRem = list[i].remainingDuration;
              oldestIdx = i;
            }
          }
          if (oldestIdx >= 0) {
            list.splice(oldestIdx, 1);
          }
        }
        list.push({
          statusId: input.statusId,
          policy: def.policy,
          remainingDuration: duration,
          maxDuration: duration,
          intensity,
          stacks: 1,
          tickDamage,
          tickTimer: def.tickInterval,
          tickInterval: def.tickInterval,
          sourceId,
          appliedAt: simTime,
        });
        break;
      }

      case 'replace_weaker': {
        const existing = list.find((s) => s.statusId === input.statusId);
        if (existing) {
          if (intensity > existing.intensity) {
            existing.intensity = intensity;
            existing.remainingDuration = duration;
            existing.maxDuration = duration;
            existing.tickDamage = tickDamage;
            existing.sourceId = sourceId;
            existing.appliedAt = simTime;
          } else if (intensity === existing.intensity) {
            existing.remainingDuration = Math.max(existing.remainingDuration, duration);
          } else {
            return { applied: false, triggeredFreeze: false, reason: 'weaker_ignored' };
          }
        } else {
          list.push({
            statusId: input.statusId,
            policy: def.policy,
            remainingDuration: duration,
            maxDuration: duration,
            intensity,
            stacks: 1,
            tickDamage,
            tickTimer: def.tickInterval,
            tickInterval: def.tickInterval,
            sourceId,
            appliedAt: simTime,
          });
        }
        break;
      }

      case 'ignore_new': {
        const existing = list.find((s) => s.statusId === input.statusId);
        if (existing) {
          return { applied: false, triggeredFreeze: false, reason: 'ignore_new_active' };
        }
        list.push({
          statusId: input.statusId,
          policy: def.policy,
          remainingDuration: duration,
          maxDuration: duration,
          intensity,
          stacks: 1,
          tickDamage,
          tickTimer: def.tickInterval,
          tickInterval: def.tickInterval,
          sourceId,
          appliedAt: simTime,
        });
        break;
      }
    }

    return { applied: true, triggeredFreeze };
  }

  consumeStatus(entityId: string, statusId: StatusEffectId, stacksToConsume?: number): number {
    const list = this.activeByEntity.get(entityId);
    if (!list || list.length === 0) return 0;

    let removed = 0;
    if (stacksToConsume === undefined) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].statusId === statusId) {
          removed += list[i].stacks;
          list.splice(i, 1);
        }
      }
    } else {
      let remaining = stacksToConsume;
      for (let i = list.length - 1; i >= 0 && remaining > 0; i--) {
        if (list[i].statusId === statusId) {
          if (list[i].stacks <= remaining) {
            remaining -= list[i].stacks;
            removed += list[i].stacks;
            list.splice(i, 1);
          } else {
            list[i].stacks -= remaining;
            removed += remaining;
            remaining = 0;
          }
        }
      }
    }

    if (list.length === 0) {
      this.activeByEntity.delete(entityId);
    }
    return removed;
  }

  clearEntity(entityId: string): void {
    this.activeByEntity.delete(entityId);
  }

  clearAll(): void {
    this.activeByEntity.clear();
  }

  tick(
    dt: number,
    getEntity: (entityId: string) => CombatEntityState | undefined,
  ): StatusTickHit[] {
    const ticks: StatusTickHit[] = [];

    for (const [entityId, list] of this.activeByEntity.entries()) {
      const entity = getEntity(entityId);
      if (!entity || !entity.isAlive || entity.hp <= 0) {
        this.activeByEntity.delete(entityId);
        continue;
      }

      if (entity.interruptCooldownRemaining > 0) {
        entity.interruptCooldownRemaining = Math.max(0, entity.interruptCooldownRemaining - dt);
      }

      if (entity.isFrozen) {
        entity.frozenTimer -= dt;
        if (entity.frozenTimer <= 0) {
          entity.isFrozen = false;
          entity.frozenTimer = 0;
        }
      }

      for (let i = list.length - 1; i >= 0; i--) {
        const inst = list[i];
        inst.remainingDuration -= dt;

        if (inst.tickDamage > 0 && inst.tickInterval < 90) {
          inst.tickTimer -= dt;
          while (inst.tickTimer <= 0 && inst.remainingDuration > -dt) {
            inst.tickTimer += inst.tickInterval;
            const def = this.definitions[inst.statusId];
            // Add intensity scale for radiation/corrosion DoTs without exploding numbers
            const intensityBoost =
              inst.policy === 'add_intensity' ? 1 + (inst.stacks - 1) * 0.25 : 1;
            const dmg = Math.max(1, Math.round(inst.tickDamage * intensityBoost));
            ticks.push({
              targetId: entityId,
              sourceId: inst.sourceId,
              statusId: inst.statusId,
              damageType: def.damageType,
              damage: dmg,
              bypassShield:
                inst.statusId === 'bleeding' ||
                inst.statusId === 'toxicity' ||
                inst.statusId === 'radiation',
            });
          }
        }

        if (inst.remainingDuration <= 0) {
          list.splice(i, 1);
        }
      }

      if (list.length === 0) {
        this.activeByEntity.delete(entityId);
      }
    }

    return ticks;
  }

  /** Speed multiplier in [0..1] reflecting Freezing chill / full Freeze */
  getMoveSpeedMultiplier(entity: CombatEntityState): number {
    if (entity.isFrozen) return 0;
    const freezeIntensity = this.getStatusIntensity(entity.id, 'freezing');
    if (freezeIntensity <= 0) return 1;
    const ratio = Math.min(1, freezeIntensity / 100);
    return Math.max(COMBAT_CONFIG.gameplay.freezeSlowFloor, 1 - ratio * 0.55);
  }

  /** Corrosion armor shred (bounded within [0, maxArmorShred]) */
  getArmorShred(entityId: string): number {
    const def = this.definitions.corrosion;
    const stacks = this.getStatusStacks(entityId, 'corrosion');
    if (stacks <= 0) return 0;
    const maxShred = def.maxArmorShred ?? 0.45;
    return Math.min(maxShred, stacks * 0.09);
  }

  /** Radiation healing multiplier (bounded within [1 - maxHealingReduction, 1]) */
  getHealingMultiplier(entityId: string): number {
    const def = this.definitions.radiation;
    const stacks = this.getStatusStacks(entityId, 'radiation');
    if (stacks <= 0) return 1;
    const maxRed = def.maxHealingReduction ?? 0.65;
    const reduction = Math.min(maxRed, stacks * 0.12);
    return Math.max(1 - maxRed, 1 - reduction);
  }

  /** Additive incoming damage multiplier from Marked, Corrosion, and Fractured */
  getIncomingDamageBonus(entityId: string, damageType: DamageType): number {
    let bonus = 0;
    const list = this.activeByEntity.get(entityId);
    if (!list) return 0;
    for (let i = 0; i < list.length; i++) {
      const inst = list[i];
      if (inst.statusId === 'marked') {
        // Marked intensity encodes percentage bonus (e.g. 20 -> +20%)
        bonus += Math.min(0.45, Math.max(0.15, inst.intensity / 100));
      } else if (inst.statusId === 'corrosion') {
        bonus += Math.min(0.3, inst.stacks * 0.06);
      } else if (inst.statusId === 'fractured' && damageType === 'physical') {
        bonus += 0.25;
      }
    }
    return bonus;
  }

  getIncomingCritBonus(entityId: string): number {
    if (!this.hasStatus(entityId, 'marked')) return 0;
    return this.definitions.marked.critChanceBonus ?? 0.15;
  }
}

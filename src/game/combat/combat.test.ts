import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatEngine } from './CombatEngine';
import { COMBAT_CONFIG } from './combatConfig';
import { ReactionEngine } from './ReactionEngine';
import { StatusEffectManager } from './StatusEffectManager';
import type { CombatEntityState, DamageType, EnvironmentTag, StatusEffectId } from './types';
import { WEAPON_LIST } from '../data/weapons';
import { BOSSES, ENEMIES } from '../data/enemies';
import { MUTATION_LIST, MUTATIONS } from '../data/mutations';
import { MUTATION_GRIDS } from '../rendering/MutationSprites';
import { computePlayerStats } from '../systems/rules';
import { createDefaultSaveData } from '../systems/SaveSystem';

function makeEntity(overrides: Partial<CombatEntityState> = {}): CombatEntityState {
  return {
    id: overrides.id ?? 'enemy_1',
    kind: overrides.kind ?? 'enemy',
    x: overrides.x ?? 0,
    y: overrides.y ?? 0,
    radius: overrides.radius ?? 14,
    hp: overrides.hp ?? 200,
    maxHp: overrides.maxHp ?? 200,
    shieldHp: overrides.shieldHp ?? 0,
    maxShieldHp: overrides.maxShieldHp ?? 0,
    armor: overrides.armor ?? 0,
    isAlive: overrides.isAlive ?? true,
    isWindingUp: overrides.isWindingUp ?? false,
    isFrozen: overrides.isFrozen ?? false,
    frozenTimer: overrides.frozenTimer ?? 0,
    bossPhase: overrides.bossPhase ?? 0,
    interruptCooldownRemaining: overrides.interruptCooldownRemaining ?? 0,
    resistanceProfile: overrides.resistanceProfile ?? {},
    environmentTags: overrides.environmentTags ?? new Set<EnvironmentTag>(),
    isEliteOrBoss: overrides.isEliteOrBoss ?? false,
    canMutate: overrides.canMutate ?? false,
  };
}

test('1. All 10 damage types route through centralized base damage calculation and shield absorption', () => {
  const allTypes: DamageType[] = [
    'physical',
    'explosive',
    'fire',
    'cryogenic',
    'electric',
    'acid',
    'radiation',
    'toxic',
    'bleeding',
    'energy',
  ];
  assert.equal(Object.keys(COMBAT_CONFIG.damageTypes).length, 10);

  const engine = new CombatEngine({ rng: () => 0.99 });
  for (let i = 0; i < allTypes.length; i++) {
    const dt = allTypes[i];
    const target = makeEntity({ id: `t_${dt}`, hp: 100, maxHp: 100, shieldHp: 20, maxShieldHp: 20 });
    engine.registerEntity(target);
    const res = engine.applyAttack({
      sourceId: 'player',
      sourceKind: 'player',
      targetId: target.id,
      damageType: dt,
      baseDamage: 35,
    });
    assert.equal(res.damageType, dt);
    assert.equal(res.finalDamage, 35);
    assert.equal(res.shieldAbsorbed, 20);
    assert.equal(res.hpDamage, 15);
    assert.equal(target.hp, 85);
    assert.equal(target.shieldHp, 0);
  }
});

test('2. Composable damage modifiers (flat, additivePct, multiplier, armorPenetration, crit)', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({
    id: 'armored',
    hp: 400,
    maxHp: 400,
    armor: 0.5,
    resistanceProfile: { resistances: { physical: 0.4 } },
  });
  engine.registerEntity(target);

  // (40 + 10) * (1 + 0.25) * 1.2 * 2.0 (crit) = 150 pre-mitigation
  // With 80% armorPen: effectiveArmor = 0.5 * 0.2 = 0.1; effectiveResist = 0.4 * (1 - 0.8*0.7) = 0.176
  // 150 * (1 - 0.176) * (1 - 0.1) = 150 * 0.824 * 0.9 = 111.24 -> 111
  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'armored',
    damageType: 'physical',
    baseDamage: 40,
    isCrit: true,
    critMultiplier: 2.0,
    modifiers: [
      { id: 'flat_mod', flat: 10 },
      { id: 'pct_mod', additivePct: 0.25 },
      { id: 'mult_mod', multiplier: 1.2 },
      { id: 'pen_mod', armorPenetration: 0.8 },
    ],
  });

  assert.equal(res.wasCrit, true);
  assert.equal(res.finalDamage, 111);
  assert.equal(target.hp, 289);
});

test('3. Resistances, negative vulnerabilities, and 1.0 immunity evaluation', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({
    id: 'res_test',
    hp: 300,
    maxHp: 300,
    resistanceProfile: {
      resistances: {
        fire: -0.5, // 50% vulnerable -> 1.5x
        electric: 0.5, // 50% resistant -> 0.5x
        toxic: 1.0, // immune -> 0 dmg, IMMUNE cue
      },
    },
  });
  engine.registerEntity(target);

  const vulnRes = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'res_test',
    damageType: 'fire',
    baseDamage: 40,
  });
  assert.equal(vulnRes.finalDamage, 60);

  const halfRes = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'res_test',
    damageType: 'electric',
    baseDamage: 40,
  });
  assert.equal(halfRes.finalDamage, 20);

  const immRes = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'res_test',
    damageType: 'toxic',
    baseDamage: 90,
    statusApplications: [{ statusId: 'toxicity', duration: 4 }],
  });
  assert.equal(immRes.wasBlockedOrImmune, true);
  assert.equal(immRes.finalDamage, 0);
  assert.equal(immRes.appliedStatuses.length, 0);
  assert.equal(immRes.feedback[0]?.label, 'IMMUNE');
});

test('4. All 5 stacking policies behave as specified', () => {
  const mgr = new StatusEffectManager();
  const ent = makeEntity({ id: 'stack_target', hp: 500, maxHp: 500 });

  // refresh_duration: burning
  mgr.applyStatus(ent, { statusId: 'burning', duration: 2.0 }, 0);
  mgr.tick(1.0, () => ent);
  mgr.applyStatus(ent, { statusId: 'burning', duration: 3.0 }, 1.0);
  assert.equal(mgr.getStatusStacks(ent.id, 'burning'), 1);
  assert.equal(mgr.getActiveStatuses(ent.id).find((s) => s.statusId === 'burning')?.remainingDuration, 3.0);

  // add_intensity: corrosion
  mgr.applyStatus(ent, { statusId: 'corrosion', intensity: 25, stacks: 1 }, 1.0);
  mgr.applyStatus(ent, { statusId: 'corrosion', intensity: 25, stacks: 1 }, 1.5);
  assert.equal(mgr.getStatusStacks(ent.id, 'corrosion'), 2);
  assert.equal(mgr.getStatusIntensity(ent.id, 'corrosion'), 50);

  // independent_stacks: bleeding (up to maxStacks=6)
  for (let i = 0; i < 8; i++) {
    mgr.applyStatus(ent, { statusId: 'bleeding', duration: 3.0 + i * 0.1 }, i * 0.1);
  }
  assert.equal(mgr.getStatusStacks(ent.id, 'bleeding'), COMBAT_CONFIG.statusEffects.bleeding.maxStacks);

  // replace_weaker: marked
  const m1 = mgr.applyStatus(ent, { statusId: 'marked', intensity: 20, duration: 4.0 }, 2.0);
  const mWeak = mgr.applyStatus(ent, { statusId: 'marked', intensity: 12, duration: 5.0 }, 2.1);
  const mStrong = mgr.applyStatus(ent, { statusId: 'marked', intensity: 35, duration: 4.0 }, 2.2);
  assert.equal(m1.applied, true);
  assert.equal(mWeak.applied, false);
  assert.equal(mStrong.applied, true);
  assert.equal(mgr.getStatusIntensity(ent.id, 'marked'), 35);

  // ignore_new: fractured
  const f1 = mgr.applyStatus(ent, { statusId: 'fractured', intensity: 25, duration: 3.5 }, 2.3);
  const f2 = mgr.applyStatus(ent, { statusId: 'fractured', intensity: 50, duration: 6.0 }, 2.4);
  assert.equal(f1.applied, true);
  assert.equal(f2.applied, false);
  assert.equal(mgr.getStatusIntensity(ent.id, 'fractured'), 25);
});

test('5. Status effects expire naturally over time via CombatEngine.tick()', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({ id: 'expire_ent', hp: 300, maxHp: 300 });
  engine.registerEntity(target);

  engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'expire_ent',
    damageType: 'fire',
    baseDamage: 10,
    statusApplications: [{ statusId: 'burning', duration: 1.2, tickDamage: 5 }],
  });

  assert.equal(engine.statuses.hasStatus('expire_ent', 'burning'), true);
  for (let i = 0; i < 14; i++) {
    engine.tick(0.1);
  }
  assert.equal(engine.statuses.hasStatus('expire_ent', 'burning'), false);
  assert.ok(target.hp < 290, 'DoT ticks should reduce HP before expiring');
});

test('6. All 10 status mechanics: freeze threshold, corrosion armor shred, radiation heal reduction, marked/fractured bonuses, and toxicity death spread', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({ id: 'status_mech', hp: 500, maxHp: 500, armor: 0.4 });
  const neighbor = makeEntity({ id: 'tox_neighbor', x: 30, y: 0, hp: 100, maxHp: 100 });
  engine.registerEntity(target);
  engine.registerEntity(neighbor);

  // Freezing accumulation reaches 100 -> full Freeze (speed = 0)
  engine.statuses.applyStatus(target, { statusId: 'freezing', intensity: 55 }, 0);
  assert.ok(engine.statuses.getMoveSpeedMultiplier(target) < 1 && engine.statuses.getMoveSpeedMultiplier(target) > 0);
  const freezeTrigger = engine.statuses.applyStatus(target, { statusId: 'freezing', intensity: 55 }, 0.2);
  assert.equal(freezeTrigger.triggeredFreeze, true);
  assert.equal(target.isFrozen, true);
  assert.equal(engine.statuses.getMoveSpeedMultiplier(target), 0);

  // Corrosion armor shred bounded
  for (let i = 0; i < 8; i++) {
    engine.statuses.applyStatus(target, { statusId: 'corrosion', intensity: 20 }, 0.3);
  }
  const shred = engine.statuses.getArmorShred(target.id);
  assert.ok(shred > 0 && shred <= (COMBAT_CONFIG.statusEffects.corrosion.maxArmorShred ?? 0.45));

  // Radiation healing reduction bounded
  for (let i = 0; i < 8; i++) {
    engine.statuses.applyStatus(target, { statusId: 'radiation', intensity: 20 }, 0.4);
  }
  const healMult = engine.statuses.getHealingMultiplier(target.id);
  assert.ok(healMult < 1 && healMult >= 1 - (COMBAT_CONFIG.statusEffects.radiation.maxHealingReduction ?? 0.65));
  assert.ok(engine.calculateEffectiveHeal(target.id, 100) < 50);

  // Marked & Fractured incoming damage bonuses
  engine.statuses.applyStatus(target, { statusId: 'marked', intensity: 25 }, 0.5);
  engine.statuses.applyStatus(target, { statusId: 'fractured', intensity: 25 }, 0.5);
  assert.ok(engine.statuses.getIncomingDamageBonus(target.id, 'physical') > 0.6);
  assert.ok(engine.statuses.getIncomingCritBonus(target.id) > 0);

  // Toxicity spreads on enemy death via CombatUpdateHooks.onToxicDeathSpread
  let spreadCalled = false;
  const dyingEnemy = makeEntity({ id: 'dying_tox', x: 0, y: 0, hp: 10, maxHp: 100 });
  engine.registerEntity(dyingEnemy);
  engine.statuses.applyStatus(dyingEnemy, { statusId: 'toxicity', duration: 4 }, 0.6);
  engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'dying_tox',
      damageType: 'physical',
      baseDamage: 50,
    },
    {
      onToxicDeathSpread: (x, y, radius, stacks, sourceId) => {
        spreadCalled = true;
        for (const near of engine.findNearbyEntities(x, y, radius, 'dying_tox')) {
          engine.statuses.applyStatus(near, { statusId: 'toxicity', stacks, sourceId }, engine.getSimTime());
        }
      },
    },
  );
  assert.equal(spreadCalled, true);
  assert.equal(engine.statuses.hasStatus('tox_neighbor', 'toxicity'), true);
});

test('7. Reaction 1: Cryogenic Shatter consumes Freezing, damages nearby targets, and applies Fractured', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const mainTarget = makeEntity({ id: 'shatter_main', x: 0, y: 0, hp: 300, maxHp: 300 });
  const sideTarget = makeEntity({ id: 'shatter_side', x: 45, y: 0, hp: 150, maxHp: 150 });
  engine.registerEntity(mainTarget);
  engine.registerEntity(sideTarget);

  engine.statuses.applyStatus(mainTarget, { statusId: 'freezing', intensity: 60 }, 0);
  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'shatter_main',
    damageType: 'explosive',
    baseDamage: 60,
  });

  assert.ok(res.triggeredReactions.includes('cryogenic_shatter'));
  assert.equal(engine.statuses.hasStatus('shatter_main', 'freezing'), false);
  assert.equal(engine.statuses.hasStatus('shatter_main', 'fractured'), true);
  assert.ok(mainTarget.hp < 200, 'Shatter should deal bonus explosive damage');
  assert.ok(sideTarget.hp < 150, 'Shatter AoE should hit nearby enemies');
});

test('8. Reaction 2: Corrosive Breach adds armor-piercing acid damage and Fractured on physical impact', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const armored = makeEntity({ id: 'mech_1', hp: 300, maxHp: 300, armor: 0.45 });
  engine.registerEntity(armored);
  engine.statuses.applyStatus(armored, { statusId: 'corrosion', stacks: 2, intensity: 40 }, 0);

  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'mech_1',
    damageType: 'physical',
    baseDamage: 50,
  });

  assert.ok(res.triggeredReactions.includes('corrosive_breach'));
  assert.equal(engine.statuses.hasStatus('mech_1', 'fractured'), true);
  assert.ok(armored.hp < 245);
});

test('9. Reaction 3: Conductive Burst chains electric damage in wet / coolant environments', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const wetEnv = new Set<EnvironmentTag>(['coolant', 'wet']);
  const e1 = makeEntity({ id: 'wet_1', x: 0, y: 0, hp: 200, maxHp: 200, environmentTags: wetEnv });
  const e2 = makeEntity({ id: 'wet_2', x: 60, y: 0, hp: 200, maxHp: 200 });
  const e3 = makeEntity({ id: 'wet_3', x: 100, y: 0, hp: 200, maxHp: 200 });
  engine.registerEntity(e1);
  engine.registerEntity(e2);
  engine.registerEntity(e3);

  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'wet_1',
    damageType: 'electric',
    baseDamage: 40,
  });

  assert.ok(res.triggeredReactions.includes('conductive_burst'));
  assert.ok(e2.hp < 200 && e3.hp < 200, 'Conductive Burst should chain to nearby foes');
  assert.ok(res.feedback.some((c) => c.kind === 'chain'));
});

test('10. Reaction 4: Toxic Ignition detonates toxicity/toxic_gas on fire hit and heals with Toxic Metabolism', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const poisoned = makeEntity({ id: 'tox_1', x: 0, y: 0, hp: 300, maxHp: 300 });
  const nearby = makeEntity({ id: 'tox_2', x: 50, y: 0, hp: 200, maxHp: 200 });
  engine.registerEntity(poisoned);
  engine.registerEntity(nearby);
  engine.statuses.applyStatus(poisoned, { statusId: 'toxicity', duration: 4 }, 0);
  engine.statuses.applyStatus(poisoned, { statusId: 'toxicity', duration: 4 }, 0);

  let healed = 0;
  const res = engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'tox_1',
      damageType: 'fire',
      baseDamage: 30,
      attackerTraits: { toxicMetabolismStacks: 2 },
    },
    {
      onHealAttacker: (_id, amt) => {
        healed += amt;
      },
    },
  );

  assert.ok(res.triggeredReactions.includes('toxic_ignition'));
  assert.equal(engine.statuses.hasStatus('tox_1', 'toxicity'), false);
  assert.equal(engine.statuses.hasStatus('tox_2', 'burning'), true);
  assert.equal(healed, 6);
  assert.ok(nearby.hp < 200);
});

test('11. Reaction 5: Radioactive Mutation triggers unstable blast with cooldown protection', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const mutant = makeEntity({
    id: 'mut_1',
    hp: 400,
    maxHp: 400,
    resistanceProfile: { isMutantBio: true },
  });
  engine.registerEntity(mutant);
  engine.statuses.applyStatus(mutant, { statusId: 'radiation', intensity: 55 }, 0);

  const r1 = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'mut_1',
    damageType: 'radiation',
    baseDamage: 25,
  });
  assert.ok(r1.triggeredReactions.includes('radioactive_mutation'));
  assert.equal(engine.statuses.hasStatus('mut_1', 'marked'), true);

  // Immediately hitting again should be blocked by the 2.0s reaction cooldown
  engine.statuses.applyStatus(mutant, { statusId: 'radiation', intensity: 60 }, 0.1);
  const r2 = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'mut_1',
    damageType: 'radiation',
    baseDamage: 25,
  });
  assert.equal(r2.triggeredReactions.includes('radioactive_mutation'), false);
});

test('12. Reaction 6: Hemorrhagic Execution triggers on bleeding + crit/low-HP and enforces boss cap', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const boss = makeEntity({
    id: 'boss_1',
    kind: 'boss',
    hp: 2000,
    maxHp: 2000,
    isEliteOrBoss: true,
  });
  engine.registerEntity(boss);
  for (let i = 0; i < 6; i++) {
    engine.statuses.applyStatus(boss, { statusId: 'bleeding', duration: 4 }, 0);
  }

  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'boss_1',
    damageType: 'physical',
    baseDamage: 500,
    isCrit: true,
    critMultiplier: 2.0,
  });

  assert.ok(res.triggeredReactions.includes('hemorrhagic_execution'));
  // Base crit = 1000. Cap on boss execution = 165. Total loss = 1165, not unbounded.
  assert.equal(boss.hp, 2000 - 1000 - COMBAT_CONFIG.reactions.hemorrhagic_execution.bossDamageCap);
});

test('13. Reaction 7: Electro-Cryogenic Conduction works bidirectionally without infinite self-loop', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const a = makeEntity({ id: 'ec_a', x: 0, y: 0, hp: 300, maxHp: 300 });
  const b = makeEntity({ id: 'ec_b', x: 60, y: 0, hp: 300, maxHp: 300 });
  engine.registerEntity(a);
  engine.registerEntity(b);

  // Path A: Freezing target hit by Electric
  engine.statuses.applyStatus(a, { statusId: 'freezing', intensity: 35 }, 0);
  const resA = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'ec_a',
    damageType: 'electric',
    baseDamage: 30,
  });
  assert.ok(resA.triggeredReactions.includes('electro_cryogenic_conduction'));
  assert.ok(b.hp < 300);

  // Path B: Electrified target hit by Cryogenic (after advancing simTime past 0.42s cooldown)
  engine.tick(0.5);
  engine.statuses.applyStatus(b, { statusId: 'electricity', duration: 2.0 }, engine.getSimTime());
  const resB = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'ec_b',
    damageType: 'cryogenic',
    baseDamage: 30,
  });
  assert.ok(resB.triggeredReactions.includes('electro_cryogenic_conduction'));
});

test('14. Reaction 8: Shock Interruption cancels windup, applies Marked, and respects interruptImmune & boss phases', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const caster = makeEntity({ id: 'caster_1', hp: 200, maxHp: 200, isWindingUp: true });
  const immuneCaster = makeEntity({
    id: 'immune_caster',
    hp: 200,
    maxHp: 200,
    isWindingUp: true,
    resistanceProfile: { interruptImmune: true },
  });
  engine.registerEntity(caster);
  engine.registerEntity(immuneCaster);

  let interruptedIds: string[] = [];
  engine.statuses.applyStatus(caster, { statusId: 'shock', intensity: 50 }, 0);
  const res1 = engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'caster_1',
      damageType: 'electric',
      baseDamage: 25,
    },
    { onInterrupt: (t) => interruptedIds.push(t.id) },
  );
  assert.equal(res1.interruptedWindup, true);
  assert.equal(caster.isWindingUp, false);
  assert.equal(engine.statuses.hasStatus('caster_1', 'marked'), true);
  assert.deepEqual(interruptedIds, ['caster_1']);

  engine.statuses.applyStatus(immuneCaster, { statusId: 'shock', intensity: 90 }, 0);
  const res2 = engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'immune_caster',
      damageType: 'electric',
      baseDamage: 25,
    },
    { onInterrupt: (t) => interruptedIds.push(t.id) },
  );
  assert.equal(res2.interruptedWindup, false);
  assert.equal(immuneCaster.isWindingUp, true);
});

test('15. Duplicate eventId prevention blocks double hit processing', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({ id: 'dup_target', hp: 100, maxHp: 100 });
  engine.registerEntity(target);

  const first = engine.applyAttack({
    eventId: 'proj_shot_42_hit',
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'dup_target',
    damageType: 'physical',
    baseDamage: 30,
  });
  const second = engine.applyAttack({
    eventId: 'proj_shot_42_hit',
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'dup_target',
    damageType: 'physical',
    baseDamage: 30,
  });

  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(target.hp, 70);
});

test('16. Recursion depth and secondary event caps protect custom chained reactions from infinite loops', () => {
  const reactions = new ReactionEngine(true);
  reactions.registerReaction({
    id: 'cryogenic_shatter',
    name: 'Test Loop Reaction',
    priority: 500,
    cooldownSeconds: 0,
    evaluate: (ctx) => ({
      reactionId: 'cryogenic_shatter',
      label: 'LOOP',
      color: '#fff',
      hexColor: 0xffffff,
      bonusAttacks: [
        {
          sourceId: ctx.attack.sourceId,
          sourceKind: 'system',
          targetId: ctx.target.id,
          damageType: 'fire',
          baseDamage: 5,
          allowSecondaryReactions: true,
        },
      ],
    }),
  });

  const engine = new CombatEngine({ reactions, rng: () => 0.99 });
  const target = makeEntity({ id: 'loop_target', hp: 1000, maxHp: 1000 });
  engine.registerEntity(target);

  const res = engine.applyAttack({
    sourceId: 'player',
    sourceKind: 'player',
    targetId: 'loop_target',
    damageType: 'physical',
    baseDamage: 10,
  });

  assert.ok(target.hp >= 900, 'triggeredReactions & maxReactionDepth should cap recursive chains cleanly');
  assert.equal(res.triggeredReactions.length, 1);
});

test('17. Bosses resist/scale freeze buildup and have shorter freeze duration than standard enemies', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const mob = makeEntity({ id: 'mob', kind: 'enemy', hp: 200, maxHp: 200 });
  const boss = makeEntity({
    id: 'boss',
    kind: 'boss',
    hp: 2000,
    maxHp: 2000,
    resistanceProfile: BOSSES.the_warden.resistanceProfile,
  });
  engine.registerEntity(mob);
  engine.registerEntity(boss);

  engine.statuses.applyStatus(mob, { statusId: 'freezing', intensity: 100 }, 0);
  engine.statuses.applyStatus(boss, { statusId: 'freezing', intensity: 100 }, 0);

  assert.equal(mob.isFrozen, true);
  assert.equal(mob.frozenTimer, COMBAT_CONFIG.gameplay.freezeDuration);
  // Boss has 0.45 buildup scale so 100 -> 45 intensity, not frozen on first hit
  assert.equal(boss.isFrozen, false);

  // Two more hits push boss over 100 threshold -> shorter bossFreezeDuration
  engine.statuses.applyStatus(boss, { statusId: 'freezing', intensity: 100 }, 0.1);
  engine.statuses.applyStatus(boss, { statusId: 'freezing', intensity: 100 }, 0.2);
  assert.equal(boss.isFrozen, true);
  assert.equal(boss.frozenTimer, COMBAT_CONFIG.gameplay.bossFreezeDuration);
  assert.ok(boss.frozenTimer < mob.frozenTimer);
});

test('18. Death cleanup clears statuses and prevents duplicate onEntityDied callbacks', () => {
  const engine = new CombatEngine({ rng: () => 0.99 });
  const target = makeEntity({ id: 'fragile', hp: 25, maxHp: 100 });
  engine.registerEntity(target);
  engine.statuses.applyStatus(target, { statusId: 'burning', duration: 4 }, 0);

  let deathCount = 0;
  const hooks = {
    onEntityDied: () => {
      deathCount += 1;
    },
  };

  const r1 = engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'fragile',
      damageType: 'explosive',
      baseDamage: 40,
    },
    hooks,
  );
  const r2 = engine.applyAttack(
    {
      sourceId: 'player',
      sourceKind: 'player',
      targetId: 'fragile',
      damageType: 'physical',
      baseDamage: 40,
    },
    hooks,
  );

  assert.equal(r1.targetDied, true);
  assert.equal(r2.targetAliveBefore, false);
  assert.equal(deathCount, 1);
  assert.equal(engine.statuses.getActiveStatuses('fragile').length, 0);
});

test('19. Data integration: weapons, enemies, bosses, 5 new mutations, sprites, and computePlayerStats align', () => {
  assert.equal(WEAPON_LIST.length, 17);
  for (const w of WEAPON_LIST) {
    assert.ok(w.damageType, `Weapon ${w.id} must define damageType`);
    assert.ok(w.damageType in COMBAT_CONFIG.damageTypes);
  }

  for (const enemy of Object.values(ENEMIES)) {
    assert.ok(enemy.primaryDamageType, `Enemy ${enemy.id} must define primaryDamageType`);
    assert.ok(enemy.resistanceProfile, `Enemy ${enemy.id} must define resistanceProfile`);
  }

  for (const boss of Object.values(BOSSES)) {
    assert.ok(boss.primaryDamageType, `Boss ${boss.id} must define primaryDamageType`);
    assert.ok(boss.resistanceProfile, `Boss ${boss.id} must define resistanceProfile`);
    assert.ok(typeof boss.armor === 'number', `Boss ${boss.id} must define armor`);
  }

  const newMutationIds = [
    'cryo_mastery',
    'volatile_blood',
    'conductive_skin',
    'toxic_metabolism',
    'nuclear_resonance',
  ] as const;

  for (const id of newMutationIds) {
    assert.ok(MUTATIONS[id], `Mutation ${id} should exist in MUTATIONS`);
    assert.ok(MUTATION_LIST.some((m) => m.id === id));
    assert.equal(MUTATION_GRIDS[id]?.length, 16);
  }

  const stats = computePlayerStats(
    'raven',
    {
      cryo_mastery: 2,
      volatile_blood: 1,
      conductive_skin: 2,
      toxic_metabolism: 1,
      nuclear_resonance: 2,
    },
    createDefaultSaveData().permanentUpgrades,
    1.0,
  );
  assert.equal(stats.cryoMasteryStacks, 2);
  assert.equal(stats.volatileBloodStacks, 1);
  assert.equal(stats.conductiveSkinStacks, 2);
  assert.equal(stats.toxicMetabolismStacks, 1);
  assert.equal(stats.nuclearResonanceStacks, 2);
});

test('20. Performance benchmark: 120 entities with active statuses & reactions step 60 ticks cleanly under budget', () => {
  const engine = new CombatEngine({ rng: () => 0.5 });
  const statusCycle: StatusEffectId[] = ['burning', 'freezing', 'corrosion', 'toxicity', 'radiation', 'bleeding'];

  for (let i = 0; i < 120; i++) {
    const ent = makeEntity({
      id: `perf_${i}`,
      x: (i % 12) * 35,
      y: Math.floor(i / 12) * 35,
      hp: 400,
      maxHp: 400,
      environmentTags: i % 4 === 0 ? new Set<EnvironmentTag>(['coolant', 'wet']) : new Set(),
      resistanceProfile: { isMutantBio: i % 2 === 0 },
    });
    engine.registerEntity(ent);
    engine.statuses.applyStatus(ent, { statusId: statusCycle[i % statusCycle.length], duration: 5 }, 0);
    engine.statuses.applyStatus(ent, { statusId: statusCycle[(i + 1) % statusCycle.length], duration: 5 }, 0);
  }

  const start = performance.now();
  for (let frame = 0; frame < 60; frame++) {
    engine.tick(1 / 60);
    if (frame % 6 === 0) {
      const idx = (frame * 3) % 120;
      engine.applyAttack({
        sourceId: 'player',
        sourceKind: 'player',
        targetId: `perf_${idx}`,
        damageType: idx % 3 === 0 ? 'explosive' : idx % 3 === 1 ? 'fire' : 'electric',
        baseDamage: 24,
      });
    }
  }
  const elapsedMs = performance.now() - start;
  assert.ok(elapsedMs < 150, `Expected 60 ticks + reactive strikes across 120 entities <150ms, got ${elapsedMs.toFixed(2)}ms`);
});

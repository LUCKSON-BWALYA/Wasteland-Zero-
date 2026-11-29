import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyWallSlideAndSeparation,
  computeEnemyAiStep,
  selectBestTarget,
} from './enemyAi.ts';

test('selectBestTarget chooses nearest weighted target', () => {
  const best = selectBestTarget(100, 100, [
    { id: 'p1', x: 350, y: 100 },
    { id: 'p2', x: 160, y: 140 },
    { id: 'turret1', x: 130, y: 100, weight: 2.5 },
  ]);
  assert.equal(best?.id, 'p2');
});

test('kiter retreats when pressed inside close threshold and strafes at ideal range', () => {
  const close = computeEnemyAiStep({
    uid: 1,
    policy: 'kiter',
    x: 100,
    y: 100,
    speed: 100,
    targetX: 190,
    targetY: 100,
    elapsedSeconds: 2,
    strafeDir: 1,
    slowTimer: 0,
    rallyTimer: 0,
    stealthedTarget: false,
    evadeTimer: 0,
    evadeDirX: 0,
    evadeDirY: 0,
  });
  assert.ok(close.desiredVx < -90, 'kiter should retreat away from close player');

  const mid = computeEnemyAiStep({
    uid: 1,
    policy: 'kiter',
    x: 100,
    y: 100,
    speed: 100,
    targetX: 310,
    targetY: 100,
    elapsedSeconds: 2,
    strafeDir: 1,
    slowTimer: 0,
    rallyTimer: 0,
    stealthedTarget: false,
    evadeTimer: 0,
    evadeDirX: 0,
    evadeDirY: 0,
  });
  assert.ok(Math.abs(mid.desiredVx) < 5, 'kiter holds radial band');
  assert.ok(mid.desiredVy > 50, 'kiter strafes laterally');
});

test('evadeTimer overrides movement with high-speed lateral burst', () => {
  const evade = computeEnemyAiStep({
    uid: 4,
    policy: 'flanker',
    x: 200,
    y: 200,
    speed: 140,
    targetX: 320,
    targetY: 200,
    elapsedSeconds: 3,
    strafeDir: 1,
    slowTimer: 0,
    rallyTimer: 1.5,
    stealthedTarget: false,
    evadeTimer: 0.18,
    evadeDirX: 0,
    evadeDirY: -1,
  });
  assert.equal(Math.round(evade.desiredVx), 0);
  assert.ok(evade.desiredVy < -250);
});

test('applyWallSlideAndSeparation separates overlapping packmates and deflects around walls', () => {
  const separated = applyWallSlideAndSeparation(
    1,
    100,
    100,
    14,
    120,
    0,
    1,
    [{ uid: 2, x: 110, y: 100, radius: 14 }],
    () => false,
  );
  assert.ok(separated.vx < 100, 'should push back from overlapping neighbor');

  const wallSlid = applyWallSlideAndSeparation(
    1,
    100,
    100,
    14,
    120,
    0,
    1,
    [],
    (px, py) => px > 120 && Math.abs(py - 100) < 20,
  );
  assert.ok(Math.abs(wallSlid.vy) > 90, 'should slide tangentially around forward wall');
});

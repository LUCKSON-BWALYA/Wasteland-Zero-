import type { EnemyMovementPolicy } from '../types';

export interface AiTargetPoint {
  id: string;
  x: number;
  y: number;
  /** Optional priority bias; lower weight makes target more attractive (default 1) */
  weight?: number;
}

export interface EnemySteeringInput {
  uid: number;
  policy: EnemyMovementPolicy;
  x: number;
  y: number;
  speed: number;
  targetX: number;
  targetY: number;
  elapsedSeconds: number;
  strafeDir: number;
  slowTimer: number;
  rallyTimer: number;
  stealthedTarget: boolean;
  evadeTimer: number;
  evadeDirX: number;
  evadeDirY: number;
}

export interface EnemySteeringResult {
  desiredVx: number;
  desiredVy: number;
  nx: number;
  ny: number;
  dist: number;
  facingLeft: boolean;
  speedMult: number;
}

export interface SeparationNeighbor {
  uid: number;
  x: number;
  y: number;
  radius: number;
}

/**
 * Selects the nearest valid target (supports solo player, co-op squadmates, and turrets).
 */
export function selectBestTarget(
  ex: number,
  ey: number,
  targets: readonly AiTargetPoint[],
): AiTargetPoint | null {
  let best: AiTargetPoint | null = null;
  let bestScore = Infinity;

  for (const t of targets) {
    const d = Math.hypot(t.x - ex, t.y - ey);
    const weighted = d * (t.weight ?? 1);
    if (weighted < bestScore) {
      bestScore = weighted;
      best = t;
    }
  }
  return best;
}

/**
 * Computes tactical desired velocity for each enemy movement policy:
 *  - swarmer (crawler): sinusoidal pack weaving + pounce burst inside 145px
 *  - kiter (spitter): maintains 185..275px range, evasive retreat if pressed < 150px
 *  - juggernaut (brute): steady armored advance (lunge handled by chargeBurst)
 *  - flanker (scavenger): wide flanking orbit + lateral sidestep evade burst
 *  - orbiter (drone): high-agility circling strafe at 170..235px
 *  - kamikaze (exploder): overdrive rush inside 190px
 *  - elite_tactician (elite): adaptive mid-range spacing + tactical backpedal
 */
export function computeEnemyAiStep(input: EnemySteeringInput): EnemySteeringResult {
  const {
    uid,
    policy,
    x,
    y,
    speed,
    targetX,
    targetY,
    elapsedSeconds,
    strafeDir,
    slowTimer,
    rallyTimer,
    stealthedTarget,
    evadeTimer,
    evadeDirX,
    evadeDirY,
  } = input;

  const dx = stealthedTarget ? Math.cos(uid + elapsedSeconds * 1.6) * 120 : targetX - x;
  const dy = stealthedTarget ? Math.sin(uid + elapsedSeconds * 1.6) * 120 : targetY - y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  const rallyMult = rallyTimer > 0 ? 1.24 : 1;
  const slowMult = slowTimer > 0 ? 0.55 : 1;
  const stealthMult = stealthedTarget ? 0.6 : 1;
  const speedMult = slowMult * stealthMult * rallyMult;

  if (evadeTimer > 0) {
    const burstSpeed = speed * 1.95 * speedMult;
    return {
      desiredVx: evadeDirX * burstSpeed,
      desiredVy: evadeDirY * burstSpeed,
      nx,
      ny,
      dist,
      facingLeft: nx < 0,
      speedMult,
    };
  }

  let moveVx = 0;
  let moveVy = 0;

  switch (policy) {
    case 'swarmer': {
      const pounce = dist < 145 ? 1.28 : 1;
      const weave = Math.sin(elapsedSeconds * 5.6 + uid * 0.9) * (dist < 110 ? 0.16 : 0.42);
      moveVx = (nx - ny * weave) * speed * pounce * speedMult;
      moveVy = (ny + nx * weave) * speed * pounce * speedMult;
      break;
    }
    case 'kiter': {
      if (dist > 275) {
        moveVx = (nx * 0.9 - ny * strafeDir * 0.25) * speed * speedMult;
        moveVy = (ny * 0.9 + nx * strafeDir * 0.25) * speed * speedMult;
      } else if (dist < 150) {
        // Evasive retreat backpedal
        moveVx = (-nx * 1.18 - ny * strafeDir * 0.35) * speed * speedMult;
        moveVy = (-ny * 1.18 + nx * strafeDir * 0.35) * speed * speedMult;
      } else {
        moveVx = -ny * strafeDir * speed * 0.72 * speedMult;
        moveVy = nx * strafeDir * speed * 0.72 * speedMult;
      }
      break;
    }
    case 'juggernaut': {
      moveVx = nx * speed * speedMult;
      moveVy = ny * speed * speedMult;
      break;
    }
    case 'flanker': {
      const approach = dist > 185 ? 0.76 : dist < 120 ? -0.45 : 0.12;
      const flank = strafeDir * 0.88;
      moveVx = (nx * approach - ny * flank) * speed * speedMult;
      moveVy = (ny * approach + nx * flank) * speed * speedMult;
      break;
    }
    case 'orbiter': {
      const radial = dist > 235 ? 0.65 : dist < 170 ? -0.68 : 0;
      moveVx = (nx * radial - ny * strafeDir * 1.02) * speed * speedMult;
      moveVy = (ny * radial + nx * strafeDir * 1.02) * speed * speedMult;
      break;
    }
    case 'kamikaze': {
      const overdrive = dist < 190 ? 1.32 : 1.0;
      moveVx = nx * speed * overdrive * speedMult;
      moveVy = ny * speed * overdrive * speedMult;
      break;
    }
    case 'elite_tactician': {
      const radial = dist > 255 ? 0.72 : dist < 165 ? -0.62 : 0.08;
      moveVx = (nx * radial - ny * strafeDir * 0.82) * speed * speedMult;
      moveVy = (ny * radial + nx * strafeDir * 0.82) * speed * speedMult;
      break;
    }
  }

  return {
    desiredVx: moveVx,
    desiredVy: moveVy,
    nx,
    ny,
    dist,
    facingLeft: nx < 0,
    speedMult,
  };
}

/**
 * Adds crowd separation + tangential wall-slide deflection so packs spread around
 * targets and smoothly navigate around arena pillars without snagging.
 */
export function applyWallSlideAndSeparation(
  uid: number,
  x: number,
  y: number,
  radius: number,
  vx: number,
  vy: number,
  strafeDir: number,
  neighbors: readonly SeparationNeighbor[],
  isBlocked: (px: number, py: number) => boolean,
): { vx: number; vy: number; reverseStrafe: boolean } {
  let outVx = vx;
  let outVy = vy;
  let reverseStrafe = false;

  // Soft boids separation from nearby active enemies
  const minSep = radius * 2.15;
  for (const n of neighbors) {
    if (n.uid === uid) continue;
    const dx = x - n.x;
    const dy = y - n.y;
    const dist = Math.hypot(dx, dy);
    const desired = Math.max(minSep, radius + n.radius + 4);
    if (dist > 0.001 && dist < desired) {
      const push = ((desired - dist) / desired) * 115;
      outVx += (dx / dist) * push;
      outVy += (dy / dist) * push;
    } else if (dist <= 0.001) {
      outVx += (uid % 2 === 0 ? 1 : -1) * 45;
    }
  }

  // Ahead obstacle feeler -> steer tangentially around walls/crates
  const speed = Math.hypot(outVx, outVy);
  if (speed > 8) {
    const dirX = outVx / speed;
    const dirY = outVy / speed;
    const probe = radius + 16;
    if (isBlocked(x + dirX * probe, y + dirY * probe)) {
      const leftX = -dirY;
      const leftY = dirX;
      const rightX = dirY;
      const rightY = -dirX;
      const leftBlocked = isBlocked(x + leftX * probe, y + leftY * probe);
      const rightBlocked = isBlocked(x + rightX * probe, y + rightY * probe);

      if (!leftBlocked && (rightBlocked || strafeDir > 0)) {
        outVx = (dirX * 0.25 + leftX * 0.95) * speed;
        outVy = (dirY * 0.25 + leftY * 0.95) * speed;
      } else if (!rightBlocked) {
        outVx = (dirX * 0.25 + rightX * 0.95) * speed;
        outVy = (dirY * 0.25 + rightY * 0.95) * speed;
      } else {
        outVx = -dirX * speed * 0.6;
        outVy = -dirY * speed * 0.6;
        reverseStrafe = true;
      }
    }
  }

  return { vx: outVx, vy: outVy, reverseStrafe };
}

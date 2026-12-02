import type { CharacterId, WeaponId } from '../types';

export type CharacterArchetype =
  | 'ranger'
  | 'reaper'
  | 'ghost'
  | 'recon'
  | 'heavy'
  | 'phantom'
  | 'engineer'
  | 'mutant'
  | 'resonator';

export type WeaponAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'shoot'
  | 'reload'
  | 'hurt'
  | 'dash'
  | 'special'
  | 'death';

export interface WeaponAttachSpec {
  /** Normalized sprite origin X (0..1) corresponding to the pistol grip */
  gripOriginX: number;
  /** Normalized sprite origin Y (0..1) corresponding to the hand grip height */
  gripOriginY: number;
  /** Distance in world pixels from grip pivot to exact barrel muzzle tip */
  barrelLengthPx: number;
  /** Vertical offset in world pixels from grip pivot to barrel centerline (negative = above grip) */
  barrelOffsetY: number;
  /** Recoil kickback distance in pixels when firing */
  recoilKickPx: number;
  /** Visual recoil muzzle climb in radians */
  recoilClimbRad: number;
  /** Muzzle flash color tint */
  muzzleColor: number;
  /** Muzzle flash scale */
  muzzleScale: number;
}

/**
 * Uniform 24x10 pixel grid @ scale 2 -> 48x20px weapon textures.
 * Every weapon's grip sits around grid X=6..9, Y=6..7 so originX/originY pivots cleanly in the hand.
 */
export const WEAPON_ATTACH_SPECS: Record<WeaponId, WeaponAttachSpec> = {
  pistol: {
    gripOriginX: 0.29,
    gripOriginY: 0.65,
    barrelLengthPx: 20,
    barrelOffsetY: -3,
    recoilKickPx: 3,
    recoilClimbRad: 0.12,
    muzzleColor: 0xfef08a,
    muzzleScale: 0.85,
  },
  revolver: {
    gripOriginX: 0.27,
    gripOriginY: 0.65,
    barrelLengthPx: 22,
    barrelOffsetY: -3,
    recoilKickPx: 4,
    recoilClimbRad: 0.16,
    muzzleColor: 0xfbbf24,
    muzzleScale: 1.0,
  },
  shotgun: {
    gripOriginX: 0.25,
    gripOriginY: 0.62,
    barrelLengthPx: 30,
    barrelOffsetY: -3,
    recoilKickPx: 6,
    recoilClimbRad: 0.18,
    muzzleColor: 0xfb923c,
    muzzleScale: 1.35,
  },
  assault_rifle: {
    gripOriginX: 0.29,
    gripOriginY: 0.58,
    barrelLengthPx: 30,
    barrelOffsetY: -2,
    recoilKickPx: 3.5,
    recoilClimbRad: 0.08,
    muzzleColor: 0xfde047,
    muzzleScale: 1.05,
  },
  smg: {
    gripOriginX: 0.31,
    gripOriginY: 0.6,
    barrelLengthPx: 24,
    barrelOffsetY: -2,
    recoilKickPx: 2.5,
    recoilClimbRad: 0.07,
    muzzleColor: 0xfef08a,
    muzzleScale: 0.85,
  },
  sniper_rifle: {
    gripOriginX: 0.25,
    gripOriginY: 0.62,
    barrelLengthPx: 35,
    barrelOffsetY: -2,
    recoilKickPx: 7,
    recoilClimbRad: 0.2,
    muzzleColor: 0x93c5fd,
    muzzleScale: 1.4,
  },
  rocket_launcher: {
    gripOriginX: 0.33,
    gripOriginY: 0.65,
    barrelLengthPx: 29,
    barrelOffsetY: -3,
    recoilKickPx: 7,
    recoilClimbRad: 0.15,
    muzzleColor: 0xf97316,
    muzzleScale: 1.6,
  },
  flamethrower: {
    gripOriginX: 0.29,
    gripOriginY: 0.58,
    barrelLengthPx: 29,
    barrelOffsetY: -2,
    recoilKickPx: 2,
    recoilClimbRad: 0.04,
    muzzleColor: 0xfb923c,
    muzzleScale: 1.25,
  },
  plasma_rifle: {
    gripOriginX: 0.29,
    gripOriginY: 0.6,
    barrelLengthPx: 30,
    barrelOffsetY: -2,
    recoilKickPx: 3.5,
    recoilClimbRad: 0.08,
    muzzleColor: 0x4ade80,
    muzzleScale: 1.1,
  },
  laser_shotgun: {
    gripOriginX: 0.27,
    gripOriginY: 0.6,
    barrelLengthPx: 29,
    barrelOffsetY: -2,
    recoilKickPx: 5,
    recoilClimbRad: 0.14,
    muzzleColor: 0xf43f5e,
    muzzleScale: 1.35,
  },
  cryo_blaster: {
    gripOriginX: 0.29,
    gripOriginY: 0.62,
    barrelLengthPx: 28,
    barrelOffsetY: -2,
    recoilKickPx: 3,
    recoilClimbRad: 0.07,
    muzzleColor: 0x38bdf8,
    muzzleScale: 1.15,
  },
  energy_cannon: {
    gripOriginX: 0.29,
    gripOriginY: 0.6,
    barrelLengthPx: 31,
    barrelOffsetY: -2,
    recoilKickPx: 5,
    recoilClimbRad: 0.12,
    muzzleColor: 0x76ff3a,
    muzzleScale: 1.35,
  },
  tesla_cannon: {
    gripOriginX: 0.29,
    gripOriginY: 0.6,
    barrelLengthPx: 31,
    barrelOffsetY: -2,
    recoilKickPx: 4,
    recoilClimbRad: 0.1,
    muzzleColor: 0x60a5fa,
    muzzleScale: 1.35,
  },
  railgun: {
    gripOriginX: 0.25,
    gripOriginY: 0.62,
    barrelLengthPx: 36,
    barrelOffsetY: -2,
    recoilKickPx: 7.5,
    recoilClimbRad: 0.18,
    muzzleColor: 0x22d3ee,
    muzzleScale: 1.55,
  },
  void_splitter: {
    gripOriginX: 0.29,
    gripOriginY: 0.62,
    barrelLengthPx: 30,
    barrelOffsetY: -2,
    recoilKickPx: 4.5,
    recoilClimbRad: 0.11,
    muzzleColor: 0xc084fc,
    muzzleScale: 1.35,
  },
  chrono_carbine: {
    gripOriginX: 0.3,
    gripOriginY: 0.62,
    barrelLengthPx: 31,
    barrelOffsetY: -2,
    recoilKickPx: 3.2,
    recoilClimbRad: 0.07,
    muzzleColor: 0x38bdf8,
    muzzleScale: 1.25,
  },
  singularity_lance: {
    gripOriginX: 0.24,
    gripOriginY: 0.62,
    barrelLengthPx: 38,
    barrelOffsetY: -2,
    recoilKickPx: 7.2,
    recoilClimbRad: 0.16,
    muzzleColor: 0xe879f9,
    muzzleScale: 1.65,
  },
};

export const SPECIAL_WEAPON_ATTACH_SPECS: Record<import('../types').SpecialWeaponId, WeaponAttachSpec> = {
  thunder_hammer: {
    gripOriginX: 0.22,
    gripOriginY: 0.56,
    barrelLengthPx: 34,
    barrelOffsetY: -1,
    recoilKickPx: 6,
    recoilClimbRad: 0.28,
    muzzleColor: 0x38bdf8,
    muzzleScale: 1.6,
  },
  leopard_fire_crossbow: {
    gripOriginX: 0.28,
    gripOriginY: 0.56,
    barrelLengthPx: 32,
    barrelOffsetY: -1,
    recoilKickPx: 4.5,
    recoilClimbRad: 0.12,
    muzzleColor: 0xf97316,
    muzzleScale: 1.4,
  },
  void_reaper: {
    gripOriginX: 0.24,
    gripOriginY: 0.58,
    barrelLengthPx: 34,
    barrelOffsetY: -2,
    recoilKickPx: 5.5,
    recoilClimbRad: 0.26,
    muzzleColor: 0xc084fc,
    muzzleScale: 1.55,
  },
  frostbite_cannon: {
    gripOriginX: 0.28,
    gripOriginY: 0.58,
    barrelLengthPx: 33,
    barrelOffsetY: -2,
    recoilKickPx: 5,
    recoilClimbRad: 0.12,
    muzzleColor: 0x22d3ee,
    muzzleScale: 1.5,
  },
  apocalypse: {
    gripOriginX: 0.26,
    gripOriginY: 0.58,
    barrelLengthPx: 36,
    barrelOffsetY: -2,
    recoilKickPx: 7.5,
    recoilClimbRad: 0.2,
    muzzleColor: 0xef4444,
    muzzleScale: 1.7,
  },
};

export function resolveArchetypeForVisual(
  characterId: CharacterId,
  variantId?: string | null,
): CharacterArchetype {
  const variantOverrides: Record<string, CharacterArchetype> = {
    raven_blood_reaper: 'reaper',
    raven_nuclear_ghost: 'ghost',
    vex_crimson_blitz: 'reaper',
    vex_rad_specter: 'ghost',
    toxin_blight_stalker: 'ghost',
    unit09_siege_frame: 'heavy',
    nyx_blood_veil: 'phantom',
    brute_core_breaker: 'heavy',
    patch_gold_rig: 'engineer',
    morph_reactor_spawn: 'mutant',
    zero_crimson_eye: 'reaper',
    echo_void_pulse: 'resonator',
  };
  if (variantId && variantOverrides[variantId]) {
    return variantOverrides[variantId];
  }
  const baseMap: Record<CharacterId, CharacterArchetype> = {
    raven: 'ranger',
    vex: 'recon',
    toxin: 'ghost',
    unit09: 'heavy',
    nyx: 'phantom',
    brute: 'heavy',
    patch: 'engineer',
    morph: 'mutant',
    zero: 'recon',
    echo: 'resonator',
  };
  return baseMap[characterId];
}

const ARCHETYPE_HAND_ANCHORS: Record<CharacterArchetype, { x: number; y: number }> = {
  ranger: { x: 7, y: 0 },
  reaper: { x: 6, y: 1 },
  ghost: { x: 8, y: 0 },
  recon: { x: 8, y: -1 },
  heavy: { x: 11, y: 0 },
  phantom: { x: 7, y: -1 },
  engineer: { x: 8, y: -1 },
  mutant: { x: 10, y: 0 },
  resonator: { x: 8, y: -1 },
};

export interface WeaponTransformInput {
  playerX: number;
  playerY: number;
  aimAngle: number;
  characterId: CharacterId;
  variantId?: string | null;
  weaponId: WeaponId;
  animState: WeaponAnimState;
  animFrameOffset?: number;
  shootProgress?: number; // 0..1 remaining shoot flash ratio
  reloadProgress?: number; // 0..1 reload progress
  scaleMult?: number;
  recoilScale?: number; // 1.0 default; stability/attachments reduce kick & climb
  barrelExtendPx?: number; // extra muzzle length from barrel attachments
  customOrigin?: { x: number; y: number };
  customSpec?: WeaponAttachSpec;
}

export interface WeaponTransformOutput {
  x: number;
  y: number;
  rotation: number;
  flipY: boolean;
  depth: number;
  originX: number;
  originY: number;
  muzzleX: number;
  muzzleY: number;
  scale: number;
}

export function computeWeaponTransform(input: WeaponTransformInput): WeaponTransformOutput {
  const archetype = resolveArchetypeForVisual(input.characterId, input.variantId);
  const hand = ARCHETYPE_HAND_ANCHORS[archetype];
  const spec = input.customSpec ?? WEAPON_ATTACH_SPECS[input.weaponId];
  const scale = input.scaleMult ?? 1;
  const recoilScale = input.recoilScale ?? 1;

  const cosA = Math.cos(input.aimAngle);
  const sinA = Math.sin(input.aimAngle);
  const facingLeft = cosA < 0;

  // Base hand offset mirrored horizontally when character sprite flips
  let anchorX = (facingLeft ? -hand.x : hand.x) * scale;
  let anchorY = hand.y * scale;

  // Frame-synced animation offsets so weapon moves natively with character torso/hands
  const f = input.animFrameOffset ?? 0;
  if (input.animState === 'idle') {
    anchorY += f % 2 === 1 ? 2 : 0;
  } else if (input.animState === 'walk' || input.animState === 'run') {
    const bobTable = [0, -2, 0, 2];
    anchorY += bobTable[Math.abs(f) % 4];
    anchorX += (facingLeft ? -1 : 1) * (input.animState === 'run' ? 2 : 1);
  } else if (input.animState === 'dash') {
    anchorX += facingLeft ? 2 : -2;
    anchorY -= 1;
  } else if (input.animState === 'hurt') {
    anchorX += facingLeft ? 3 : -3;
    anchorY += 1;
  }

  // Forward reach along aim direction slightly brings grip cleanly outside torso outline
  const forwardReach = 3 * scale;
  let wx = input.playerX + anchorX + cosA * forwardReach;
  let wy = input.playerY + anchorY + sinA * forwardReach;

  let rotation = input.aimAngle;

  // Recoil kick & muzzle climb when firing (scaled by weapon stability & attachments)
  const shootRatio = Math.max(0, Math.min(1, input.shootProgress ?? 0));
  if (shootRatio > 0) {
    const kick = spec.recoilKickPx * shootRatio * scale * recoilScale;
    wx -= cosA * kick;
    wy -= sinA * kick;
    rotation += (facingLeft ? 1 : -1) * spec.recoilClimbRad * shootRatio * recoilScale;
  }

  // Reload tilt & magazine-seat motion
  if (input.animState === 'reload') {
    const rp = Math.max(0, Math.min(1, input.reloadProgress ?? 0));
    const tiltDir = facingLeft ? -1 : 1;
    const magPulse = Math.sin(rp * Math.PI * 2) * 2.0;
    rotation += tiltDir * 0.56;
    wy += 3 + Math.abs(magPulse);
  }

  // Layer behind character when aiming sharply upward (-PI..-0.2 or near -PI/2)
  const depth = sinA < -0.22 ? 5 : 7;

  // Compute exact world muzzle tip from rotated sprite around grip pivot
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const barrelLen = (spec.barrelLengthPx + (input.barrelExtendPx ?? 0)) * scale;
  const barrelOffY = (facingLeft ? -spec.barrelOffsetY : spec.barrelOffsetY) * scale;

  const muzzleX = wx + barrelLen * cosR - barrelOffY * sinR;
  const muzzleY = wy + barrelLen * sinR + barrelOffY * cosR;

  return {
    x: wx,
    y: wy,
    rotation,
    flipY: facingLeft,
    depth,
    originX: input.customOrigin?.x ?? spec.gripOriginX,
    originY: input.customOrigin?.y ?? spec.gripOriginY,
    muzzleX,
    muzzleY,
    scale,
  };
}

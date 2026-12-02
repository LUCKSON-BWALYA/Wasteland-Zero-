import Phaser from 'phaser';
import type {
  EquippedAttachmentsMap,
  SpecialWeaponId,
  WeaponId,
} from '../types';
import { getWeaponConfigSignature } from '../data/weaponProgression';
import { drawGridToCtx, drawPixelGrid, type PaletteMap } from './PixelDraw';
import { WEAPON_ATTACH_SPECS } from './WeaponAttachment';

/**
 * Uniform 24x10 pixel-art weapon grids @ scale 2 -> 48x20px.
 * Grip is centered around col 6..8, row 6..7 so WeaponAttachment pivots around the character's hand.
 *
 * Palette tokens:
 *  o = #090b0c crisp 1px pixel outline
 *  m / l / d = gunmetal mid / bright highlight / dark receiver
 *  W / w = wood / polymer grip highlight & shadow
 *  a = brass / amber / magazine trim
 *  c / C = cyan / frost / railgun glow
 *  g / G = radioactive / plasma lime glow
 *  r / R = red / ruby laser / hazard canister
 *  p / P = void purple / plasma core
 *  b / B = electric blue / cobalt coils
 */
const WEAPON_PALETTE: PaletteMap = {
  o: '#090b0c',
  m: '#64748b',
  l: '#e2e8f0',
  d: '#334155',
  W: '#b45309',
  w: '#78350f',
  a: '#f59e0b',
  c: '#38bdf8',
  C: '#bae6fd',
  g: '#4ade80',
  G: '#bef264',
  r: '#ef4444',
  R: '#fca5a5',
  p: '#a855f7',
  P: '#e9d5ff',
  b: '#2563eb',
  B: '#93c5fd',
};

const WEAPON_GRIDS: Record<WeaponId, string[]> = {
  pistol: [
    '........................',
    '........................',
    '.....oooooooooooo.......',
    '....olllllllllllmo......',
    '....odddddmmmmddmo......',
    '....ooddWWddooooo.......',
    '.....oWWddo.............',
    '....oWWwo...............',
    '....oooo................',
    '........................',
  ],
  revolver: [
    '........................',
    '..............ooo.......',
    '.....ooooooooooooo......',
    '....ollllaallllllmo.....',
    '....odddaaadddddmo......',
    '....ooWWWWoooooo........',
    '.....oWWWoo.............',
    '....oWWwo...............',
    '....oooo................',
    '........................',
  ],
  shotgun: [
    '........................',
    '........................',
    '.....ooooooooooooooooo..',
    '...ooWWlllllllllmmmmmlo.',
    '..oWWWWddddWWWWWddddoo..',
    '.oWWWoooWWddoooooooo....',
    '.oooo..oWWwo............',
    '......oWWwo.............',
    '......oooo..............',
    '........................',
  ],
  assault_rifle: [
    '........................',
    '........oooooo..........',
    '..oooooooooooooooooooo..',
    '.oWWddddllllmmmmmmddmmo.',
    '.oWWddddmmmmddddooo.....',
    '..ooo.oWWooaao..........',
    '.....oWWo.oaao..........',
    '.....ooo...ooo..........',
    '........................',
    '........................',
  ],
  smg: [
    '........................',
    '.......ooooo............',
    '.....ooooooooooooooo....',
    '....odddllllmmmmddmo....',
    '...oodddmmmmddddooo.....',
    '.....oWWoo.oaao.........',
    '....oWWo...oaao.........',
    '....ooo.....oo..........',
    '........................',
    '........................',
  ],
  sniper_rifle: [
    '........ooooooo.........',
    '.......olccccclo........',
    '.oooooooooooooooooooooo.',
    'oWWddddllllmmmmmmmmddcco',
    'oWWddddmmmmddddoooooo...',
    '.ooo..oWWo..oo..........',
    '.....oWWo...............',
    '.....ooo................',
    '........................',
    '........................',
  ],
  rocket_launcher: [
    '........................',
    '..oooooooooooooooooo....',
    '.orrrmmmddddmmmmddrrro..',
    'oaaaammmllllmmmmddrrro..',
    '.orrrdddWWddmmmmooooo...',
    '..oooo.oWWo.............',
    '......oWWo..............',
    '......ooo...............',
    '........................',
    '........................',
  ],
  flamethrower: [
    '........................',
    '....ooooooooooooooo.....',
    '..ooaaaddddmmmmmrrooo...',
    '.oaaaWWllllmmmmrrrrrro..',
    '.oaaaooWWddddoooooooo...',
    '..ooo.oWWo..............',
    '.....oWWo...............',
    '.....ooo................',
    '........................',
    '........................',
  ],
  plasma_rifle: [
    '.......ooooooooo........',
    '......odggGGggddo.......',
    '..oooooooooooooooooooo..',
    '.odddggggGGggllllmmGGco.',
    '.oddddddmmmmddddoooo....',
    '..ooo..oWWo.oGGoo.......',
    '......oWWo..oooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  laser_shotgun: [
    '........................',
    '......ooooooooooo.......',
    '..ooooooooooooooooooo...',
    '.odddrrrRRrrllllmRRrro..',
    '.odddddddmmmmddddoooo...',
    '..ooo..oWWo..orro.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  cryo_blaster: [
    '......oooooooooo........',
    '.....ocCCcCCcCCco.......',
    '..ooooooooooooooooooo...',
    '.odddcccCCccllllccCCco..',
    '.oddddddmmmmddddoooo....',
    '..ooo..oWWo..occo.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  energy_cannon: [
    '........................',
    '...oooooooooooooooooo...',
    '..odddggggGGggllllggGo..',
    '.odddggggGGGGGGllggggGo.',
    '..oddddddmmmmddddddooo..',
    '...ooo..oWWo............',
    '.......oWWo.............',
    '.......ooo..............',
    '........................',
    '........................',
  ],
  tesla_cannon: [
    '........o..o..o.........',
    '......ooBoooBooBo.......',
    '..oooooooooooooooooooo..',
    '.odddbbbBBbbllllbbBBbo..',
    '.oddddddmmmmddddoooo....',
    '..ooo..oWWo..obbo.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  railgun: [
    '.......ooooooooooo......',
    '......odccCCccCCddo.....',
    '.oooooooooooooooooooooo.',
    'odddllllllllccccCCccCCco',
    'odddddddmmmmccccCCccCCco',
    '.ooo..oWWo..ooooooooooo.',
    '.....oWWo...............',
    '.....ooo................',
    '........................',
    '........................',
  ],
  void_splitter: [
    '......ooooo..ooooo......',
    '.....opPPPpoopPPPpo.....',
    '..ooooooooooooooooooo...',
    '.odddpppPPppllllppPPpo..',
    '.oddddddmmmmddddoooo....',
    '..ooo..oWWo..oppo.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  chrono_carbine: [
    '.......ooooooooo........',
    '......oCCCCCCCCco.......',
    '..ooooooooooooooooooo...',
    '.odddmmCCCCCllllCCccco..',
    '.odddddmmmmddddoooo.....',
    '..ooo..oWWo..occo.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
  singularity_lance: [
    '.....oooooooooooo.......',
    '....opPPPppPPPPPPpo.....',
    '.ooooooooooooooooooooo..',
    'odddpPPllPPPPllllpPPpco.',
    '.oddddddmmmmddddoooo....',
    '..ooo..oWWo..oppo.......',
    '......oWWo...ooo........',
    '......ooo...............',
    '........................',
    '........................',
  ],
};

interface WeaponAttachmentAnchors {
  opticX: number;
  opticY: number;
  muzzleX: number;
  muzzleY: number;
  magX: number;
  magY: number;
  gripX: number;
  gripY: number;
}

const WEAPON_ATTACHMENT_ANCHORS: Record<WeaponId, WeaponAttachmentAnchors> = {
  pistol: { opticX: 9, opticY: 2, muzzleX: 18, muzzleY: 3, magX: 5, magY: 7, gripX: 13, gripY: 5 },
  revolver: { opticX: 10, opticY: 1, muzzleX: 19, muzzleY: 3, magX: 10, magY: 4, gripX: 13, gripY: 5 },
  shotgun: { opticX: 10, opticY: 2, muzzleX: 23, muzzleY: 3, magX: 12, magY: 5, gripX: 14, gripY: 5 },
  assault_rifle: { opticX: 10, opticY: 1, muzzleX: 23, muzzleY: 3, magX: 12, magY: 6, gripX: 16, gripY: 5 },
  smg: { opticX: 9, opticY: 1, muzzleX: 20, muzzleY: 3, magX: 13, magY: 6, gripX: 16, gripY: 5 },
  sniper_rifle: { opticX: 10, opticY: 0, muzzleX: 24, muzzleY: 3, magX: 13, magY: 5, gripX: 17, gripY: 5 },
  rocket_launcher: { opticX: 11, opticY: 1, muzzleX: 23, muzzleY: 3, magX: 13, magY: 5, gripX: 16, gripY: 5 },
  flamethrower: { opticX: 11, opticY: 1, muzzleX: 23, muzzleY: 3, magX: 5, magY: 4, gripX: 15, gripY: 4 },
  plasma_rifle: { opticX: 10, opticY: 0, muzzleX: 23, muzzleY: 3, magX: 13, magY: 5, gripX: 16, gripY: 5 },
  laser_shotgun: { opticX: 10, opticY: 1, muzzleX: 22, muzzleY: 3, magX: 14, magY: 5, gripX: 16, gripY: 5 },
  cryo_blaster: { opticX: 10, opticY: 0, muzzleX: 22, muzzleY: 3, magX: 14, magY: 5, gripX: 16, gripY: 5 },
  energy_cannon: { opticX: 11, opticY: 1, muzzleX: 23, muzzleY: 3, magX: 13, magY: 5, gripX: 17, gripY: 5 },
  tesla_cannon: { opticX: 10, opticY: 0, muzzleX: 23, muzzleY: 3, magX: 14, magY: 5, gripX: 16, gripY: 5 },
  railgun: { opticX: 11, opticY: 0, muzzleX: 24, muzzleY: 3, magX: 14, magY: 5, gripX: 18, gripY: 5 },
  void_splitter: { opticX: 10, opticY: 0, muzzleX: 22, muzzleY: 3, magX: 14, magY: 5, gripX: 16, gripY: 5 },
  chrono_carbine: { opticX: 10, opticY: 0, muzzleX: 22, muzzleY: 3, magX: 13, magY: 5, gripX: 16, gripY: 5 },
  singularity_lance: { opticX: 11, opticY: 0, muzzleX: 24, muzzleY: 3, magX: 14, magY: 5, gripX: 17, gripY: 5 },
};

/**
 * 28x14 pixel-art sprites for the 5 unique Special Weapons (inspired by the Special Weapon lineup).
 */
export const SPECIAL_WEAPON_GRIDS: Record<SpecialWeaponId, string[]> = {
  thunder_hammer: [
    '................oooooooo....',
    '..............ooCCCCCCCo....',
    '.............ocCbbbbbCCco...',
    '............ocCbmllllmbCco..',
    '..oooooooooocCbmlCCCCllCco..',
    '.oWWWWWWWWwwdCbmlddddlmCco..',
    '..oooooooooocCbmlCCCCllCco..',
    '............ocCbmllllmbCco..',
    '.............ocCbbbbbCCco...',
    '..............ooCCCCCCCo....',
    '................oooooooo....',
    '............................',
    '............................',
    '............................',
  ],
  leopard_fire_crossbow: [
    '....................ooo.....',
    '.................ooomddo....',
    '.......ooooooo..oodmaamo....',
    '......oaaadddmooodaaao......',
    '..ooooooooooooooooaaaaaao...',
    '.oWWddddllllmmmmddddaaRRo...',
    '..oooo.oWWoooooddaaaao......',
    '......oWWo......oodmaamo....',
    '......ooo........ooomddo....',
    '....................ooo.....',
    '............................',
    '............................',
    '............................',
    '............................',
  ],
  void_reaper: [
    '...............oooooooooo...',
    '.............oopPPPPPPPppo..',
    '...........oopPppmmmmddpppo.',
    '..........opPppooo....ooopP.',
    '..ooooooooopPppoo.......opp.',
    '.oWWddddddpPppddmo.......op.',
    '..ooooooooooooddmo........o.',
    '............oWWo............',
    '...........oWWo.............',
    '...........ooo..............',
    '............................',
    '............................',
    '............................',
    '............................',
  ],
  frostbite_cannon: [
    '.......oooooooooooo.........',
    '......ocCCCCCCCCCCco........',
    '..oooooooooooooooooooooo....',
    '.ocCCddddlllccccCCCCccCCco..',
    '.ocCCdddmmllccccCCllccCCco..',
    '..ooo.oWWo.oCCco.ocoooooo...',
    '.....oWWo..ocCCo.oCco.......',
    '.....ooo...ocCCo..oo........',
    '............ooo.............',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ],
  apocalypse: [
    '............................',
    '..ooooooooooooooooooooooo...',
    '.orrrmmmddddmmmmdddaaaRRro..',
    'oaaaammmllllmmmmdddaaaRRro..',
    '.orrrddddmmmddddmmmaaaaooo..',
    '.orrrmmmllllmmmmdddaaaRRro..',
    '..oooo.oWWo..oooooaaRRro....',
    '......oWWo.......ooooooo....',
    '......ooo...................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ],
};

function drawCustomPixelRect(
  ctx: CanvasRenderingContext2D,
  col: number,
  row: number,
  wCols: number,
  hRows: number,
  color: string,
  scale: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(col * scale, row * scale, wCols * scale, hRows * scale);
}

/**
 * Draws visible pixel-art attachments and upgrade-level trim onto a padded 28x12 weapon canvas
 * where the base 24x10 gun sits at (offsetCol = 1, offsetRow = 1).
 */
export function drawWeaponAttachmentOverlaysToCtx(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  attachments: EquippedAttachmentsMap | undefined,
  upgradeLevel = 1,
  scale = 2,
  offsetCol = 1,
  offsetRow = 1,
): void {
  const a = WEAPON_ATTACHMENT_ANCHORS[weaponId];
  const ox = offsetCol;
  const oy = offsetRow;

  // Upgrade level trim pips along upper receiver (Level 2+)
  if (upgradeLevel >= 2) {
    const lvlColor =
      upgradeLevel >= 5
        ? '#f59e0b'
        : upgradeLevel >= 4
          ? '#a855f7'
          : upgradeLevel === 3
            ? '#38bdf8'
            : '#22c55e';
    const pipCount = Math.min(4, upgradeLevel - 1);
    for (let i = 0; i < pipCount; i++) {
      drawCustomPixelRect(ctx, ox + 6 + i * 2, oy + 3, 1, 1, lvlColor, scale);
    }
  }

  if (!attachments) return;

  // 1. OPTICS
  const optic = attachments.optic;
  if (optic === 'red_dot') {
    drawCustomPixelRect(ctx, ox + a.opticX, oy + a.opticY, 3, 1, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.opticX, oy + a.opticY - 1, 3, 1, '#334155', scale);
    drawCustomPixelRect(ctx, ox + a.opticX + 1, oy + a.opticY - 1, 1, 1, '#ef4444', scale);
  } else if (optic === 'holo_sight') {
    drawCustomPixelRect(ctx, ox + a.opticX - 1, oy + a.opticY, 4, 1, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.opticX - 1, oy + a.opticY - 1, 4, 1, '#475569', scale);
    drawCustomPixelRect(ctx, ox + a.opticX, oy + a.opticY - 1, 2, 1, '#22d3ee', scale);
  } else if (optic === 'tactical_scope') {
    drawCustomPixelRect(ctx, ox + a.opticX - 1, oy + a.opticY - 1, 5, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.opticX - 1, oy + a.opticY - 1, 5, 1, '#64748b', scale);
    drawCustomPixelRect(ctx, ox + a.opticX + 3, oy + a.opticY - 1, 1, 1, '#38bdf8', scale);
  } else if (optic === 'adv_sniper_scope') {
    drawCustomPixelRect(ctx, ox + a.opticX - 2, oy + a.opticY - 1, 7, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.opticX - 2, oy + a.opticY - 1, 7, 1, '#94a3b8', scale);
    drawCustomPixelRect(ctx, ox + a.opticX + 4, oy + a.opticY - 1, 1, 1, '#f59e0b', scale);
    drawCustomPixelRect(ctx, ox + a.opticX - 2, oy + a.opticY - 1, 1, 1, '#38bdf8', scale);
  }

  // 2. BARRELS (can extend into cols 24..26 on the 28-col canvas)
  const barrel = attachments.barrel;
  if (barrel === 'suppressor') {
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 4, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 3, 1, '#475569', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX + 1, oy + a.muzzleY + 1, 2, 1, '#1e293b', scale);
  } else if (barrel === 'extended_barrel') {
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 3, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 3, 1, '#cbd5e1', scale);
  } else if (barrel === 'precision_barrel') {
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 4, 1, '#e2e8f0', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX + 2, oy + a.muzzleY, 2, 1, '#38bdf8', scale);
  } else if (barrel === 'heavy_barrel') {
    drawCustomPixelRect(ctx, ox + a.muzzleX - 1, oy + a.muzzleY - 1, 4, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX - 1, oy + a.muzzleY, 4, 2, '#64748b', scale);
  } else if (barrel === 'compensator') {
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 2, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.muzzleX, oy + a.muzzleY, 2, 1, '#f59e0b', scale);
  }

  // 3. MAGAZINES
  const mag = attachments.magazine;
  if (mag === 'extended_mag') {
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY, 2, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY, 1, 2, '#94a3b8', scale);
  } else if (mag === 'quick_reload_mag') {
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY, 2, 2, '#334155', scale);
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY + 2, 2, 1, '#38bdf8', scale);
  } else if (mag === 'high_cap_mag') {
    drawCustomPixelRect(ctx, ox + a.magX - 1, oy + a.magY, 4, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY + 1, 2, 2, '#f59e0b', scale);
  } else if (mag === 'specialized_ammo_mag') {
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY, 2, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.magX, oy + a.magY + 1, 2, 1, '#a855f7', scale);
  }

  // 4. GRIPS
  const grip = attachments.grip;
  if (grip === 'tactical_grip') {
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY, 2, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY, 1, 2, '#94a3b8', scale);
  } else if (grip === 'vertical_grip') {
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY, 2, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY + 1, 1, 2, '#475569', scale);
  } else if (grip === 'stabilizing_grip') {
    drawCustomPixelRect(ctx, ox + a.gripX - 1, oy + a.gripY, 3, 2, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY + 1, 2, 1, '#22d3ee', scale);
  } else if (grip === 'heavy_combat_grip') {
    drawCustomPixelRect(ctx, ox + a.gripX - 1, oy + a.gripY, 3, 3, '#090b0c', scale);
    drawCustomPixelRect(ctx, ox + a.gripX, oy + a.gripY + 1, 2, 2, '#b45309', scale);
  }

  // 5. SPECIAL MODS (chamber/rail glow accents)
  const mod = attachments.special_mod;
  if (mod) {
    const modColors: Record<string, string> = {
      ap_rounds: '#e2e8f0',
      incendiary_rounds: '#f97316',
      cryo_rounds: '#38bdf8',
      electrical_ammo: '#60a5fa',
      crit_module: '#f43f5e',
      recoil_module: '#4ade80',
    };
    const col = modColors[mod] ?? '#f59e0b';
    drawCustomPixelRect(ctx, ox + 11, oy + 4, 2, 1, col, scale);
  }
}

export function getCustomWeaponGripOrigin(weaponId: WeaponId): { x: number; y: number } {
  const spec = WEAPON_ATTACH_SPECS[weaponId];
  return {
    x: (spec.gripOriginX * 24 + 1) / 28,
    y: (spec.gripOriginY * 10 + 1) / 12,
  };
}

/**
 * Generates and caches a customized Phaser canvas texture for a weapon with its level & attachments.
 * Uses a 28x12 canvas @ scale 2 (56x24px) so top optics and muzzle barrels never clip.
 */
export function ensureCustomWeaponTexture(
  scene: Phaser.Scene,
  weaponId: WeaponId,
  attachments?: EquippedAttachmentsMap,
  upgradeLevel = 1,
): string {
  const sig = getWeaponConfigSignature(weaponId, {
    level: upgradeLevel,
    attachments: attachments ?? {},
  });
  const key = `weapon_c_${sig}`;
  if (scene.textures.exists(key)) return key;

  const scale = 2;
  const canvasTex = scene.textures.createCanvas(key, 28 * scale, 12 * scale);
  if (!canvasTex) return `weapon_${weaponId}`;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, WEAPON_GRIDS[weaponId], WEAPON_PALETTE, 1 * scale, 1 * scale, scale);
  drawWeaponAttachmentOverlaysToCtx(ctx, weaponId, attachments, upgradeLevel, scale, 1, 1);
  canvasTex.refresh();
  return key;
}

export function generateWeaponTextures(scene: Phaser.Scene): void {
  for (const [id, grid] of Object.entries(WEAPON_GRIDS) as Array<[WeaponId, string[]]>) {
    drawPixelGrid(scene, `weapon_${id}`, grid, WEAPON_PALETTE, 2);
  }

  for (const [id, grid] of Object.entries(SPECIAL_WEAPON_GRIDS) as Array<[SpecialWeaponId, string[]]>) {
    drawPixelGrid(scene, `special_${id}`, grid, WEAPON_PALETTE, 2);
  }

  // Distinct projectile sprites for new weapon classes
  drawPixelGrid(
    scene,
    'proj_plasma',
    [
      '.oooooo.',
      'ogGGGGgo',
      'ogGwwGgo',
      '.oooooo.',
    ],
    { o: '#064e3b', g: '#22c55e', G: '#86efac', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_laser',
    [
      'ooooooooo',
      'orRwwwwRo',
      'ooooooooo',
    ],
    { o: '#881337', r: '#f43f5e', R: '#fda4af', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_cryo',
    [
      '..oo..',
      '.ocCo.',
      'ocwwco',
      '.ocCo.',
      '..oo..',
    ],
    { o: '#0c4a6e', c: '#38bdf8', C: '#bae6fd', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_tesla',
    [
      '.oooo.',
      'obwwbo',
      'obwwbo',
      '.oooo.',
    ],
    { o: '#1e3a8a', b: '#60a5fa', w: '#eff6ff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_rail',
    [
      'oooooooooooo',
      'ocwwwwwwwwco',
      'oooooooooooo',
    ],
    { o: '#083344', c: '#22d3ee', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_void',
    [
      '.oooooo.',
      'opPwwPpo',
      'opPwwPpo',
      '.oooooo.',
    ],
    { o: '#3b0764', p: '#a855f7', P: '#e9d5ff', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_fire_bolt',
    [
      'oooooooooo',
      'oaaRRRwwRo',
      'oooooooooo',
    ],
    { o: '#7c2d12', a: '#f59e0b', R: '#fb923c', w: '#fef08a' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_omega_rocket',
    [
      '.ooooooooo.',
      'orrmmaaaRwo',
      '.ooooooooo.',
    ],
    { o: '#090b0c', r: '#ef4444', m: '#64748b', a: '#f59e0b', R: '#fb923c', w: '#fef08a' },
    2,
  );
}

const weaponPortraitCache = new Map<string, string>();

/**
 * Pure canvas helper for React HUD & Armory cards — renders the exact crisp pixel-art weapon sprite.
 */
export function renderWeaponPortraitDataUrl(weaponId: WeaponId, scale = 3): string {
  const key = `${weaponId}:${scale}`;
  const cached = weaponPortraitCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const grid = WEAPON_GRIDS[weaponId];
  const rows = grid.length;
  const cols = grid[0]?.length ?? 24;

  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, grid, WEAPON_PALETTE, 0, 0, scale);

  const url = canvas.toDataURL('image/png');
  weaponPortraitCache.set(key, url);
  return url;
}

export function renderCustomizedWeaponPortraitDataUrl(
  weaponId: WeaponId,
  attachments?: EquippedAttachmentsMap,
  upgradeLevel = 1,
  scale = 4,
): string {
  const sig = getWeaponConfigSignature(weaponId, {
    level: upgradeLevel,
    attachments: attachments ?? {},
  });
  const key = `cust:${sig}:${scale}`;
  const cached = weaponPortraitCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 28 * scale;
  canvas.height = 12 * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, WEAPON_GRIDS[weaponId], WEAPON_PALETTE, 1 * scale, 1 * scale, scale);
  drawWeaponAttachmentOverlaysToCtx(ctx, weaponId, attachments, upgradeLevel, scale, 1, 1);

  const url = canvas.toDataURL('image/png');
  weaponPortraitCache.set(key, url);
  return url;
}

export function renderSpecialWeaponPortraitDataUrl(
  specialId: SpecialWeaponId,
  scale = 4,
): string {
  const key = `special:${specialId}:${scale}`;
  const cached = weaponPortraitCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const grid = SPECIAL_WEAPON_GRIDS[specialId];
  const rows = grid.length;
  const cols = grid[0]?.length ?? 28;

  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, grid, WEAPON_PALETTE, 0, 0, scale);

  const url = canvas.toDataURL('image/png');
  weaponPortraitCache.set(key, url);
  return url;
}

import Phaser from 'phaser';
import type { WeaponId } from '../types';
import { drawGridToCtx, drawPixelGrid, type PaletteMap } from './PixelDraw';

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
};

export function generateWeaponTextures(scene: Phaser.Scene): void {
  for (const [id, grid] of Object.entries(WEAPON_GRIDS) as Array<[WeaponId, string[]]>) {
    drawPixelGrid(scene, `weapon_${id}`, grid, WEAPON_PALETTE, 2);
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

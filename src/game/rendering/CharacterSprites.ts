import Phaser from 'phaser';
import { CHARACTER_LIST, CHARACTER_VARIANTS, getDefaultVariantId } from '../data/characters';
import type { CharacterId } from '../types';
import { createPixelSpriteSheet, drawGridToCtx, drawPixelGrid, type PaletteMap } from './PixelDraw';

/**
 * 20-frame 16-bit character sheet layout (22x26 grid @ scale 2 -> 44x52px):
 *  0..1  : idle (combat breathing)
 *  2..5  : walk (4-frame dynamic stride)
 *  6..9  : run  (4-frame forward sprint)
 *  10    : shoot (weapon kick + visor flare)
 *  11..12: reload (tactical mag swap)
 *  13    : hurt (stagger flash)
 *  14    : dash (afterimage surge)
 *  15..16: special (ability burst)
 *  17..19: death (collapse)
 *
 * Palette tokens:
 *  o = #090b0c outline
 *  H/h = headgear/hood main & highlight
 *  E/e = glowing visor / mask / optics (bright & mid)
 *  C/c = scarf / cape / backpack / dorsal tank (highlight & shadow)
 *  B/b = torso armor (mid & deep shadow)
 *  S/s = harness straps / belt / skin / gauntlets
 *  L/l = pants / knee guards / thighs
 *  K/k = boots / dark metal trim
 *  G/g = energy / canister / weapon core glow
 *  w = pure white flash
 */

type ArchetypeKey =
  | 'ranger'
  | 'reaper'
  | 'ghost'
  | 'recon'
  | 'heavy'
  | 'phantom'
  | 'engineer'
  | 'mutant'
  | 'resonator';

function shiftFrame(frame: string[], dx: number, dy: number): string[] {
  const h = frame.length;
  const w = frame[0].length;
  return Array.from({ length: h }, (_, y) => {
    const sy = y - dy;
    if (sy < 0 || sy >= h) return '.'.repeat(w);
    const src = frame[sy];
    let row = '';
    for (let x = 0; x < w; x++) {
      const sx = x - dx;
      row += sx >= 0 && sx < w ? src[sx] : '.';
    }
    return row;
  });
}

function overlayAura(frame: string[], ch: string, positions: Array<[number, number]>): string[] {
  const rows = frame.map((r) => r.split(''));
  for (const [x, y] of positions) {
    if (y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && rows[y][x] === '.') {
      rows[y][x] = ch;
    }
  }
  return rows.map((r) => r.join(''));
}

function recolorFrame(frame: string[], map: Record<string, string>): string[] {
  return frame.map((row) =>
    row
      .split('')
      .map((c) => map[c] ?? c)
      .join(''),
  );
}

// Hand-crafted 22x26 dynamic 3/4 action-pose archetypes facing right

// 1) RANGER (RAVEN – Standard style: peaked cap/hood, glowing cyan mask, orange backpack/scarf, slate armor, khaki straps/knees, dark boots)
const RANGER_IDLE_0 = [
  '......................', // 0
  '.......ooooooo........', // 1
  '......oHHHHHHho.......', // 2
  '.....oHHhHHHHHHoo.....', // 3
  '....oHHoEEEEEEEEEo....', // 4
  '....oHHoEeEEEEeEEo....', // 5
  '...ooCCooEEEEEEoo.....', // 6
  '..oCCCCooBBBBoo.......', // 7
  '..oCCcCoBBBBSSBo......', // 8
  '.oCCcCCoBBSSBBBBoo....', // 9
  '.oCcCCooBBbBBBBBBBo...', // 10
  '.oCCcooSSBBbBBSSSo....', // 11
  '..ooo..oBBbBBBoSSo....', // 12
  '..oKKo.oBBBBBBoo......', // 13
  '..oKKo.oSSooSSo.......', // 14
  '...oo.oLLo..oLLo......', // 15
  '......oLlo..oLlo......', // 16
  '.....oLLo....oLLo.....', // 17
  '.....oLlo....oLlo.....', // 18
  '....oKKo......oKKo....', // 19
  '...oKKko......oKKko...', // 20
  '...oooo........oooo...', // 21
  '......................', // 22
  '......................', // 23
  '......................', // 24
  '......................', // 25
];

const RANGER_WALK_1 = [
  '......................',
  '.......ooooooo........',
  '......oHHHHHHho.......',
  '.....oHHhHHHHHHoo.....',
  '....oHHoEEEEEEEEEo....',
  '....oHHoEeEEEEeEEo....',
  '...ooCCooEEEEEEoo.....',
  '..oCCCCooBBBBoo.......',
  '..oCCcCoBBBBSSBo......',
  '.oCCcCCoBBSSBBBBoo....',
  '.oCcCCooBBbBBBBBBBo...',
  '.oCCcooSSBBbBBSSSo....',
  '..ooo..oBBbBBBoSSo....',
  '..oKKo.oBBBBBBoo......',
  '..oKKo.oSSooSSo.......',
  '...oo..oLLooLLo.......',
  '.......oLloLLo........',
  '......oLLooLLo........',
  '......oLlo.oLlo.......',
  '.....oKKo..oKKo.......',
  '.....oKKko.oKKko......',
  '.....oooo...oooo......',
  '......................',
  '......................',
  '......................',
  '......................',
];

const RANGER_WALK_2 = [
  '......................',
  '......................',
  '.......ooooooo........',
  '......oHHHHHHho.......',
  '.....oHHhHHHHHHoo.....',
  '....oHHoEEEEEEEEEo....',
  '....oHHoEeEEEEeEEo....',
  '...ooCCooEEEEEEoo.....',
  '..oCCCCooBBBBoo.......',
  '..oCCcCoBBBBSSBo......',
  '.oCCcCCoBBSSBBBBoo....',
  '.oCcCCooBBbBBBBBBBo...',
  '.oCCcooSSBBbBBSSSo....',
  '..ooo..oBBbBBBoSSo....',
  '..oKKo.oBBBBBBoo......',
  '...oo..oSSooSSo.......',
  '.....ooLLo..oLLoo.....',
  '....oLLlo....oLlLo....',
  '...oKKo........oKKo...',
  '..oKKko........oKKko..',
  '..oooo..........oooo..',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

// 2) REAPER (RAVEN – Blood Reaper style: crested tactical helm, bright red target-reticle visor, crossed chest harness, crimson gauntlets)
const REAPER_IDLE_0 = [
  '........oooooo........',
  '......ooHHhhHHoo......',
  '.....oHHhhBBhhHHo.....',
  '....oHHoEEEEEEoHHo....',
  '....oHoEEoEEoEEoHo....',
  '....oHoEoEEEEoEoHo....',
  '....oHoEEoEEoEEoHo....',
  '.....ooEEEEEEEEoo.....',
  '......ooBBBBBBoo......',
  '...oooSSBBBBBBSSooo...',
  '..oSSSoBBSSSSBBoSSSo..',
  '..oSsooBSSooSSBoosSo..',
  '..oBBooSSBBBBSSooBBo..',
  '..oBbo.oBBSSBBoo.bBo..',
  '..oEEo.oSSSSSSo..EEo..',
  '...oo..oLLooLLo..oo...',
  '......oLLo..oLLo......',
  '......oLlo..oLlo......',
  '.....oLLo....oLLo.....',
  '.....oKKo....oKKo.....',
  '....oKKko....oKKko....',
  '....oooo......oooo....',
  '......................',
  '......................',
  '......................',
  '......................',
];

const REAPER_WALK_1 = [
  '........oooooo........',
  '......ooHHhhHHoo......',
  '.....oHHhhBBhhHHo.....',
  '....oHHoEEEEEEoHHo....',
  '....oHoEEoEEoEEoHo....',
  '....oHoEoEEEEoEoHo....',
  '....oHoEEoEEoEEoHo....',
  '.....ooEEEEEEEEoo.....',
  '......ooBBBBBBoo......',
  '...oooSSBBBBBBSSooo...',
  '..oSSSoBBSSSSBBoSSSo..',
  '..oSsooBSSooSSBoosSo..',
  '..oBBooSSBBBBSSooBBo..',
  '..oBbo.oBBSSBBoo.bBo..',
  '..oEEo.oSSSSSSo..EEo..',
  '...oo..oLLooLLo..oo...',
  '.......oLLooLLo.......',
  '......oLlo.oLlo.......',
  '......oKKo.oKKo.......',
  '.....oKKko.oKKko......',
  '.....oooo...oooo......',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

// 3) GHOST (RAVEN – Nuclear Ghost style: dorsal glowing green canister tank, gas mask, dark violet-slate trench coat)
const GHOST_IDLE_0 = [
  '...ooooo..............',
  '..oGGGGGo.............',
  '..oGgggGo.oooooo......',
  '..oGGGGGoHHHHHHho.....',
  '..oGgggGoHHHHHHhHo....',
  '..oKkkkKoHHoEEHHHo....',
  '..oBBBBKoHHoEEeEEo....',
  '.ooBBBBKoCCoEEEEEo....',
  '.oBBBBCCoCCooEEEEo....',
  '.oBBbBCoBBBBBBBBoo....',
  '.oBBbCCoBBGGGGGBo.....',
  '..ooBCoBBBBGggGBBGo...',
  '...oCCoBBbBBBBBBGGo...',
  '...oBBoBBbBBbBBBoo....',
  '...oBBoBBooooBBo......',
  '....oo.oLLo..oLLo.....',
  '......oLLo....oLLo....',
  '......oLlo....oLlo....',
  '.....oKKo......oKKo...',
  '....oKKko......oKKko..',
  '....oooo........oooo..',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const GHOST_WALK_1 = [
  '...ooooo..............',
  '..oGGGGGo.............',
  '..oGgggGo.oooooo......',
  '..oGGGGGoHHHHHHho.....',
  '..oGgggGoHHHHHHhHo....',
  '..oKkkkKoHHoEEHHHo....',
  '..oBBBBKoHHoEEeEEo....',
  '.ooBBBBKoCCoEEEEEo....',
  '.oBBBBCCoCCooEEEEo....',
  '.oBBbBCoBBBBBBBBoo....',
  '.oBBbCCoBBGGGGGBo.....',
  '..ooBCoBBBBGggGBBGo...',
  '...oCCoBBbBBBBBBGGo...',
  '...oBBoBBbBBbBBBoo....',
  '...oBBoBBooooBBo......',
  '....oo.oLLooLLo.......',
  '.......oLLooLLo.......',
  '......oLlo..oLlo......',
  '......oKKo..oKKo......',
  '.....oKKko..oKKko.....',
  '.....oooo....oooo.....',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

// 4) RECON (Vex / Zero: swept aero helmet, trailing twin energy scarf, dynamic lean)
const RECON_IDLE_0 = [
  '......................',
  '......ooooooooo.......',
  '.....oHHHHHHHHho......',
  '....oHHhHHhEEEEEo.....',
  '....oHHHHoEEeEEEEo....',
  '....oHHCCoEEEEEEEo....',
  '.ooooCCCCooBBBBoo.....',
  'oCCCCcCCooBBBBSSBo....',
  '.ooCcCCoBBBBSSBBBo....',
  '...ooo.oBBbBBGGGGoo...',
  '.......oBBbBBBBSSo....',
  '......oSSBBBBBBoo.....',
  '......oLLooLLoo.......',
  '.....oLLo..oLLo.......',
  '....oLlo....oLlo......',
  '....oLLo....oLLo......',
  '...oKKo......oKKo.....',
  '..oKKko......oKKko....',
  '..oooo........oooo....',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const RECON_WALK_1 = shiftFrame(RECON_IDLE_0, 0, -1);

// 5) HEAVY (Unit-09 / Brute: massive juggernaut pauldrons, horned/armored visor, glowing chest reactor)
const HEAVY_IDLE_0 = [
  '......................',
  '......oooooooooo......',
  '.....oHHHHHHHHHho.....',
  '....oHHhHHHHHHhHHo....',
  '....oHooEEEEEEooHo....',
  '....oHoEEEEEEEEoHo....',
  '..oooHHHHHHHHHHHHooo..',
  '.oSSSSBBBBBBBBBBSSSSo.',
  'oSSsSSBBBGGGGGBBSSsSSo',
  'oSSSSSBBBGgggGBBSSSSSo',
  'oBBBBBbbbbGGGGbbBBBBBo',
  '.oBBBBBBBBBBBBBBBBBBo.',
  '.oSSooBBBBBBBBBBooSSo.',
  '.oKKo.oBBBBBBBBooKKo..',
  '..oo..oLLLooLLLo.oo...',
  '.....oLLLo..oLLLo.....',
  '.....oLLlo..oLLlo.....',
  '....oKKKo....oKKKo....',
  '...oKKKko....oKKKko...',
  '...ooooo......ooooo...',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const HEAVY_WALK_1 = [
  '......................',
  '......oooooooooo......',
  '.....oHHHHHHHHHho.....',
  '....oHHhHHHHHHhHHo....',
  '....oHooEEEEEEooHo....',
  '....oHoEEEEEEEEoHo....',
  '..oooHHHHHHHHHHHHooo..',
  '.oSSSSBBBBBBBBBBSSSSo.',
  'oSSsSSBBBGGGGGBBSSsSSo',
  'oSSSSSBBBGgggGBBSSSSSo',
  'oBBBBBbbbbGGGGbbBBBBBo',
  '.oBBBBBBBBBBBBBBBBBBo.',
  '.oSSooBBBBBBBBBBooSSo.',
  '..oo..oBBBBBBBBoo.....',
  '......oLLLooLLLo......',
  '......oLLLoLLLo.......',
  '.....oLLlo.oLLlo......',
  '.....oKKKo.oKKKo......',
  '....oKKKko.oKKKko.....',
  '....ooooo...ooooo.....',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

// 6) PHANTOM (Nyx: stealth hood, glowing tri-lens optics, ragged assassin cloak)
const PHANTOM_IDLE_0 = [
  '.......ooooooo........',
  '......oHHHHHHho.......',
  '.....oHHhHHHHHHo......',
  '....oHHoEoEEoEEHo.....',
  '....oHooEEEEEEooHo....',
  '...ooCCooBBBBoo.......',
  '..oCCCCoBBBBBBoo......',
  '.oCCcCCoBBGGGBBBo.....',
  '.oCcCCooBBbBBBBBBoo...',
  '.oCCo..oSSBBBBSSSo....',
  '.oCo...oBBbBBBoSSo....',
  '..o....oLLLLLLoo......',
  '......oLLo..oLLo......',
  '.....oLLo....oLLo.....',
  '.....oLlo....oLlo.....',
  '....oKKo......oKKo....',
  '...oKKko......oKKko...',
  '...oooo........oooo...',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const PHANTOM_WALK_1 = shiftFrame(PHANTOM_IDLE_0, 0, -1);

// 7) ENGINEER (Patch: welding helmet with bright dual lamps, utility rig pack, tool belt)
const ENGINEER_IDLE_0 = [
  '......ooooooooo.......',
  '.....oHHHHHHHHho......',
  '....oHHhHHGooGHHo.....',
  '....oHHoEEEEEEEEo.....',
  '....oHHoEeEEEEeEo.....',
  '..oooCCooBBBBBBoo.....',
  '.oCCCCCoBBBBSSBBoo....',
  '.oCCcCCoBBSSBBBBSSo...',
  '.oCGGCCoBBbBBBBBBBo...',
  '.oCCCCooSSBBBBSSSo....',
  '..oooo.oBBBBBBBo......',
  '.......oSSooSSo.......',
  '......oLLo..oLLo......',
  '.....oLLo....oLLo.....',
  '.....oLlo....oLlo.....',
  '....oKKo......oKKo....',
  '...oKKko......oKKko...',
  '...oooo........oooo...',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const ENGINEER_WALK_1 = shiftFrame(ENGINEER_IDLE_0, 0, -1);

// 8) MUTANT (Morph: bio-crest horns, glowing dorsal spikes, asymmetrical heavy claw arm)
const MUTANT_IDLE_0 = [
  '.....oo......oo.......',
  '....oGGoo..ooGGo......',
  '....oHHHHHHHHHHo......',
  '...oHHoEEooEEoHHo.....',
  '...oHHoEEEEEEoHHo.....',
  '..ooCCooBBBBoo........',
  '.oGCCCCoBBBBBBoo......',
  '.oCCcCCoBBGGGGGBoo....',
  '.oGCCCooBBbBBBBBBGo...',
  '..ooo..oBBbBBBGGGGo...',
  '......oBBBBBBBoGGo....',
  '......oLLooLLo........',
  '.....oLLo..oLLo.......',
  '....oLlo....oLlo......',
  '....oKKo....oKKo......',
  '...oKKko....oKKko.....',
  '...oooo......oooo.....',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const MUTANT_WALK_1 = shiftFrame(MUTANT_IDLE_0, 0, -1);

// 9) RESONATOR (Echo: acoustic halo collar, harmonic visor, twin pulse gauntlets)
const RESONATOR_IDLE_0 = [
  '......ooooooooo.......',
  '.....oGGGGGGGGGo......',
  '....oGHHHHHHHHHGo.....',
  '....oHHoEEEEEEEHo.....',
  '....oHooEeEEEeEoHo....',
  '..oooCCooBBBBBBoo.....',
  '.oCCCCCoBBGGGGBBSo....',
  '.oCCcCCoBBGggGBBSSo...',
  '.oCCcooSSBBGGGBBBo....',
  '..ooo..oBBBBBBBoo.....',
  '......oSSooSSo........',
  '.....oLLo..oLLo.......',
  '....oLlo....oLlo......',
  '....oLLo....oLLo......',
  '...oKKo......oKKo.....',
  '..oKKko......oKKko....',
  '..oooo........oooo....',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
  '......................',
];

const RESONATOR_WALK_1 = shiftFrame(RESONATOR_IDLE_0, 0, -1);

function buildDeathFrames(idle: string[]): [string[], string[], string[]] {
  const f0 = shiftFrame(idle, -1, 2);
  const f1 = [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '....ooooooo...........',
    '...oHHHHHHho..ooooo...',
    '..oHHoEEEEEooBBBBBBoo.',
    '..oHHoCCCCCCoBBbBBBBo.',
    '...ooooooooooLLooLLoo.',
    '...oKKko....oKKo..oKKo',
    '...oooo.....ooo....ooo',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
  ];
  const f2 = [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '..oooooo....oooooooo..',
    '.oHHHHhho..oCCBBBBBBoo',
    '.oHooeeeeoooKKooLLKKko',
    '..ooooooooo.ooo..oooo.',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
  ];
  return [f0, f1, f2];
}

function build20FrameSheet(idle0: string[], walk1: string[], walk2?: string[]): string[][] {
  const idle1 = shiftFrame(idle0, 0, 1);
  const w0 = idle0;
  const w1 = walk1;
  const w2 = walk2 ?? shiftFrame(idle0, 1, 0);
  const w3 = shiftFrame(walk1, 0, 1);

  const run0 = shiftFrame(w2, 1, 0);
  const run1 = shiftFrame(w1, 1, 1);
  const run2 = shiftFrame(w2, 2, 0);
  const run3 = shiftFrame(w3, 1, 0);

  const shoot = recolorFrame(shiftFrame(idle0, -1, 0), { e: 'w', E: 'w' });
  const reload0 = shiftFrame(recolorFrame(idle0, { S: 'g' }), 0, 1);
  const reload1 = shiftFrame(recolorFrame(idle0, { S: 'k' }), 0, 0);
  const hurt = recolorFrame(shiftFrame(idle0, -2, 0), { E: 'w', H: 'w', B: 'w' });
  const dash = overlayAura(shiftFrame(run0, 1, 0), 'g', [
    [1, 8],
    [0, 9],
    [1, 10],
    [0, 11],
    [2, 14],
    [1, 16],
  ]);
  const spec0 = overlayAura(shiftFrame(idle0, 0, -1), 'G', [
    [2, 4],
    [19, 4],
    [1, 9],
    [20, 9],
    [3, 16],
    [18, 16],
  ]);
  const spec1 = overlayAura(recolorFrame(idle0, { e: 'w', g: 'w' }), 'w', [
    [1, 3],
    [20, 3],
    [0, 8],
    [21, 8],
    [2, 15],
    [19, 15],
  ]);

  const [d0, d1, d2] = buildDeathFrames(idle0);

  return [
    idle0,
    idle1,
    w0,
    w1,
    w2,
    w3,
    run0,
    run1,
    run2,
    run3,
    shoot,
    reload0,
    reload1,
    hurt,
    dash,
    spec0,
    spec1,
    d0,
    d1,
    d2,
  ];
}

const ARCHETYPES: Record<ArchetypeKey, { frames: string[][] }> = {
  ranger: { frames: build20FrameSheet(RANGER_IDLE_0, RANGER_WALK_1, RANGER_WALK_2) },
  reaper: { frames: build20FrameSheet(REAPER_IDLE_0, REAPER_WALK_1) },
  ghost: { frames: build20FrameSheet(GHOST_IDLE_0, GHOST_WALK_1) },
  recon: { frames: build20FrameSheet(RECON_IDLE_0, RECON_WALK_1) },
  heavy: { frames: build20FrameSheet(HEAVY_IDLE_0, HEAVY_WALK_1) },
  phantom: { frames: build20FrameSheet(PHANTOM_IDLE_0, PHANTOM_WALK_1) },
  engineer: { frames: build20FrameSheet(ENGINEER_IDLE_0, ENGINEER_WALK_1) },
  mutant: { frames: build20FrameSheet(MUTANT_IDLE_0, MUTANT_WALK_1) },
  resonator: { frames: build20FrameSheet(RESONATOR_IDLE_0, RESONATOR_WALK_1) },
};

interface VisualSpec {
  archetype: ArchetypeKey;
  palette: PaletteMap;
}

const BASE_VISUALS: Record<CharacterId, VisualSpec> = {
  raven: {
    archetype: 'ranger',
    palette: {
      o: '#090b0c',
      H: '#274357',
      h: '#55829e',
      E: '#22d3ee',
      e: '#a5f3fc',
      C: '#f97316',
      c: '#9a3412',
      B: '#1e3a4c',
      b: '#0f1e29',
      S: '#ca8a04',
      s: '#854d0e',
      L: '#475569',
      l: '#1e293b',
      K: '#1f2937',
      k: '#38bdf8',
      G: '#38bdf8',
      g: '#0284c7',
      w: '#ffffff',
    },
  },
  vex: {
    archetype: 'recon',
    palette: {
      o: '#090b0c',
      H: '#0284c7',
      h: '#38bdf8',
      E: '#fef08a',
      e: '#ffffff',
      C: '#e0f2fe',
      c: '#7dd3fc',
      B: '#1e293b',
      b: '#0f172a',
      S: '#38bdf8',
      s: '#0369a1',
      L: '#334155',
      l: '#1e293b',
      K: '#0f172a',
      k: '#38bdf8',
      G: '#7dd3fc',
      g: '#0ea5e9',
      w: '#ffffff',
    },
  },
  toxin: {
    archetype: 'ghost',
    palette: {
      o: '#090b0c',
      H: '#365314',
      h: '#65a30d',
      E: '#bef264',
      e: '#ecfccb',
      C: '#4d7c0f',
      c: '#1a2e05',
      B: '#3f6212',
      b: '#1a2e05',
      S: '#84cc16',
      s: '#365314',
      L: '#1f2937',
      l: '#111827',
      K: '#111827',
      k: '#84cc16',
      G: '#a3e635',
      g: '#4ade80',
      w: '#ffffff',
    },
  },
  unit09: {
    archetype: 'heavy',
    palette: {
      o: '#090b0c',
      H: '#64748b',
      h: '#cbd5e1',
      E: '#38bdf8',
      e: '#e0f2fe',
      C: '#475569',
      c: '#1e293b',
      B: '#475569',
      b: '#1e293b',
      S: '#94a3b8',
      s: '#334155',
      L: '#334155',
      l: '#1e293b',
      K: '#0f172a',
      k: '#38bdf8',
      G: '#38bdf8',
      g: '#7dd3fc',
      w: '#ffffff',
    },
  },
  nyx: {
    archetype: 'phantom',
    palette: {
      o: '#090b0c',
      H: '#3b0764',
      h: '#7e22ce',
      E: '#e879f9',
      e: '#fdf4ff',
      C: '#581c87',
      c: '#2e1065',
      B: '#1e1b4b',
      b: '#0f0d26',
      S: '#a855f7',
      s: '#6b21a8',
      L: '#312e81',
      l: '#1e1b4b',
      K: '#090b0c',
      k: '#c084fc',
      G: '#c084fc',
      g: '#7e22ce',
      w: '#ffffff',
    },
  },
  brute: {
    archetype: 'heavy',
    palette: {
      o: '#090b0c',
      H: '#78350f',
      h: '#d97706',
      E: '#fb923c',
      e: '#fef08a',
      C: '#9a3412',
      c: '#431407',
      B: '#57534e',
      b: '#292524',
      S: '#b45309',
      s: '#7c2d12',
      L: '#44403c',
      l: '#1c1917',
      K: '#1c1917',
      k: '#f97316',
      G: '#f97316',
      g: '#fbbf24',
      w: '#ffffff',
    },
  },
  patch: {
    archetype: 'engineer',
    palette: {
      o: '#090b0c',
      H: '#b45309',
      h: '#f59e0b',
      E: '#fef08a',
      e: '#ffffff',
      C: '#92400e',
      c: '#451a03',
      B: '#334155',
      b: '#1e293b',
      S: '#fbbf24',
      s: '#78350f',
      L: '#475569',
      l: '#1e293b',
      K: '#1f2937',
      k: '#fbbf24',
      G: '#38bdf8',
      g: '#fbbf24',
      w: '#ffffff',
    },
  },
  morph: {
    archetype: 'mutant',
    palette: {
      o: '#090b0c',
      H: '#166534',
      h: '#22c55e',
      E: '#facc15',
      e: '#fef08a',
      C: '#4d7c0f',
      c: '#14532d',
      B: '#14532d',
      b: '#052e16',
      S: '#a3e635',
      s: '#3f6212',
      L: '#15803d',
      l: '#052e16',
      K: '#052e16',
      k: '#a3e635',
      G: '#76ff3a',
      g: '#bef264',
      w: '#ffffff',
    },
  },
  zero: {
    archetype: 'recon',
    palette: {
      o: '#090b0c',
      H: '#1e3a8a',
      h: '#3b82f6',
      E: '#93c5fd',
      e: '#ffffff',
      C: '#60a5fa',
      c: '#1d4ed8',
      B: '#0f172a',
      b: '#020617',
      S: '#64748b',
      s: '#334155',
      L: '#1e293b',
      l: '#0f172a',
      K: '#020617',
      k: '#60a5fa',
      G: '#38bdf8',
      g: '#93c5fd',
      w: '#ffffff',
    },
  },
  echo: {
    archetype: 'resonator',
    palette: {
      o: '#090b0c',
      H: '#0f766e',
      h: '#2dd4bf',
      E: '#5eead4',
      e: '#f0fdfa',
      C: '#115e59',
      c: '#042f2e',
      B: '#1e293b',
      b: '#0f172a',
      S: '#14b8a6',
      s: '#0f766e',
      L: '#134e4a',
      l: '#042f2e',
      K: '#0f172a',
      k: '#5eead4',
      G: '#2dd4bf',
      g: '#99f6e4',
      w: '#ffffff',
    },
  },
};

// Reference-image-faithful variant visuals!
const VARIANT_VISUALS: Record<string, VisualSpec> = {
  raven_standard: BASE_VISUALS.raven,
  raven_blood_reaper: {
    archetype: 'reaper',
    palette: {
      o: '#090b0c',
      H: '#475569',
      h: '#94a3b8',
      E: '#ef4444',
      e: '#fca5a5',
      C: '#9a3412',
      c: '#450a0a',
      B: '#334155',
      b: '#1e293b',
      S: '#d97706',
      s: '#7c2d12',
      L: '#1e293b',
      l: '#0f172a',
      K: '#111827',
      k: '#ef4444',
      G: '#ef4444',
      g: '#dc2626',
      w: '#ffffff',
    },
  },
  raven_nuclear_ghost: {
    archetype: 'ghost',
    palette: {
      o: '#090b0c',
      H: '#4b445f',
      h: '#6e658a',
      E: '#a3e635',
      e: '#ecfccb',
      C: '#3a344a',
      c: '#242030',
      B: '#3a344a',
      b: '#1d1a26',
      S: '#84cc16',
      s: '#3f6212',
      L: '#2f2a3d',
      l: '#1c1824',
      K: '#181520',
      k: '#84cc16',
      G: '#84cc16',
      g: '#bef264',
      w: '#ffffff',
    },
  },
  vex_crimson_blitz: {
    archetype: 'reaper',
    palette: {
      ...BASE_VISUALS.vex.palette,
      H: '#7f1d1d',
      h: '#ef4444',
      E: '#fca5a5',
      C: '#991b1b',
      S: '#f87171',
      G: '#ef4444',
    },
  },
  vex_rad_specter: {
    archetype: 'ghost',
    palette: {
      ...BASE_VISUALS.vex.palette,
      H: '#365314',
      h: '#84cc16',
      E: '#bef264',
      G: '#84cc16',
      g: '#ecfccb',
    },
  },
  toxin_blight_stalker: {
    archetype: 'ghost',
    palette: {
      ...BASE_VISUALS.toxin.palette,
      H: '#4d7c0f',
      h: '#bef264',
      C: '#3f6212',
      B: '#1f2937',
      G: '#76ff3a',
      g: '#ffffff',
    },
  },
  unit09_siege_frame: {
    archetype: 'heavy',
    palette: {
      ...BASE_VISUALS.unit09.palette,
      H: '#92400e',
      h: '#fbbf24',
      E: '#fde047',
      S: '#d97706',
      G: '#f59e0b',
    },
  },
  nyx_blood_veil: {
    archetype: 'phantom',
    palette: {
      ...BASE_VISUALS.nyx.palette,
      H: '#450a0a',
      h: '#dc2626',
      E: '#f43f5e',
      C: '#7f1d1d',
      S: '#fb7185',
      G: '#f43f5e',
    },
  },
  brute_core_breaker: {
    archetype: 'heavy',
    palette: {
      ...BASE_VISUALS.brute.palette,
      H: '#365314',
      h: '#84cc16',
      E: '#bef264',
      S: '#65a30d',
      G: '#84cc16',
    },
  },
  patch_gold_rig: {
    archetype: 'engineer',
    palette: {
      ...BASE_VISUALS.patch.palette,
      H: '#ca8a04',
      h: '#fef08a',
      B: '#422006',
      S: '#facc15',
      G: '#fde047',
    },
  },
  morph_reactor_spawn: {
    archetype: 'mutant',
    palette: {
      ...BASE_VISUALS.morph.palette,
      H: '#3b0764',
      h: '#76ff3a',
      E: '#bef264',
      B: '#1e1b4b',
      G: '#76ff3a',
    },
  },
  zero_crimson_eye: {
    archetype: 'reaper',
    palette: {
      ...BASE_VISUALS.zero.palette,
      H: '#1e293b',
      h: '#64748b',
      E: '#ef4444',
      e: '#fecaca',
      S: '#b91c1c',
      G: '#ef4444',
    },
  },
  echo_void_pulse: {
    archetype: 'resonator',
    palette: {
      ...BASE_VISUALS.echo.palette,
      H: '#4c1d95',
      h: '#a855f7',
      E: '#d8b4fe',
      S: '#84cc16',
      G: '#a855f7',
    },
  },
};

export function getVisualSpec(charId: CharacterId, variantId?: string | null): VisualSpec {
  if (variantId && VARIANT_VISUALS[variantId]) {
    return VARIANT_VISUALS[variantId];
  }
  const defaultId = getDefaultVariantId(charId);
  return VARIANT_VISUALS[defaultId] ?? BASE_VISUALS[charId];
}

export function getVariantSheetKey(charId: CharacterId, variantId?: string | null): string {
  const effective = variantId && VARIANT_VISUALS[variantId] ? variantId : getDefaultVariantId(charId);
  return `sheet_variant_${effective}`;
}

export function generateCharacterTextures(scene: Phaser.Scene): void {
  // Base character sheets (fallback & MenuBackgroundScene)
  for (const ch of CHARACTER_LIST) {
    const spec = BASE_VISUALS[ch.id];
    const frames = ARCHETYPES[spec.archetype].frames;
    createPixelSpriteSheet(scene, `sheet_char_${ch.id}`, frames, spec.palette, 2);
    drawPixelGrid(scene, `player_${ch.id}`, frames[0], spec.palette, 2);
  }

  // All variant sprite sheets
  for (const v of CHARACTER_VARIANTS) {
    const spec = getVisualSpec(v.characterId, v.id);
    const frames = ARCHETYPES[spec.archetype].frames;
    createPixelSpriteSheet(scene, `sheet_variant_${v.id}`, frames, spec.palette, 2);
  }
}

const portraitCache = new Map<string, string>();

/**
 * Pure canvas helper for React UI cards — renders the exact crisp pixel-art frame
 * so Roster & Variant cards display real character sprites matching the arena.
 */
export function renderCharacterPortraitDataUrl(
  charId: CharacterId,
  variantId?: string | null,
  scale = 4,
): string {
  const effectiveVariant = variantId ?? getDefaultVariantId(charId);
  const cacheKey = `${charId}:${effectiveVariant}:${scale}`;
  const cached = portraitCache.get(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const spec = getVisualSpec(charId, effectiveVariant);
  const grid = ARCHETYPES[spec.archetype].frames[0];
  const rows = grid.length;
  const cols = grid[0]?.length ?? 22;

  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawGridToCtx(ctx, grid, spec.palette, 0, 0, scale);

  const url = canvas.toDataURL('image/png');
  portraitCache.set(cacheKey, url);
  return url;
}

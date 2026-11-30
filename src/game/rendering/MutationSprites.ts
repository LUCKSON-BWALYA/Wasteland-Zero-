import type { MutationId } from '../types';

/**
 * 16x16 pixel-art mutation emblems for crisp Mutation Selection Cards and HUD badges.
 * Kept Phaser-free so both UI rendering and pure Node validation tests run cleanly.
 */
export const MUTATION_PALETTE: Record<string, string> = {
  o: '#090b0c',
  w: '#f8fafc',
  s: '#94a3b8',
  d: '#334155',
  g: '#22c55e',
  G: '#86efac',
  l: '#76ff3a',
  r: '#ef4444',
  R: '#fca5a5',
  a: '#f59e0b',
  y: '#facc15',
  c: '#38bdf8',
  C: '#bae6fd',
  b: '#2563eb',
  B: '#93c5fd',
  p: '#a855f7',
  P: '#e9d5ff',
  k: '#f43f5e',
};

export const MUTATION_GRIDS: Record<MutationId, string[]> = {
  // Bio-Helix & Cellular Pulse
  regeneration: [
    '....oooooooo....',
    '...ogGGGGGGgo...',
    '..ogGwoooowGgo..',
    '..ogGo....oGgo..',
    '...oo.oooo.oo...',
    '....ogGGGGgo....',
    '...oGGGGGGGGoo..',
    '..ogGoowwooGgo..',
    '..ogGoowwooGgo..',
    '..ooGGGGGGGGo...',
    '....ogGGGGgo....',
    '...oo.oooo.oo...',
    '..ogGo....oGgo..',
    '..ogGwoooowGgo..',
    '...ogGGGGGGgo...',
    '....oooooooo....',
  ],
  // Adrenaline Syringe & Surge Bolt
  adrenaline: [
    '..........oooo..',
    '.........oaaaaao',
    '........oayyyaao',
    '.......ooorryao.',
    '......oaayrryo..',
    '.....oaywwrryo..',
    '....oarrrryao...',
    '...ooorrryao....',
    '..oayyyaaoo.....',
    '.oayyyyo........',
    '.ooayyo.........',
    '..oayoo..oooo...',
    '.oayyo..oayyoo..',
    '.oao...oaywyyo..',
    '..o.....ooayyo..',
    '..........oooo..',
  ],
  // Explosive Warhead & Blast Sparks
  explosive_rounds: [
    '......oooo......',
    '.....orRRro.....',
    '....orRwwRro....',
    '....orrrrrro....',
    '...ooaaaaaaoo...',
    '..oayyoooyyyo...',
    '..oayyssssyyo...',
    '.ooyyssssssyyoo.',
    '.oaayssssssyaao.',
    '..ooossssssooo..',
    '..oaaosssssoao..',
    '.oayyossssoyyo..',
    '.oaao.oooo.oao..',
    '..oo........oo..',
    '................',
    '................',
  ],
  // Bubbling Caustic Biohazard Flask
  toxic_blood: [
    '.....oooooo.....',
    '....osssssso....',
    '.....oossso.....',
    '.....ooGGoo.....',
    '....oolllloo....',
    '...oolwllwloo...',
    '..oolllllllloo..',
    '.oollGGGGGGlloo.',
    '.oolGGggggGGloo.',
    '.oolGggllggGloo.',
    '.oolGgloolgGloo.',
    '..oolGGGGGGloo..',
    '..ooollllllooo..',
    '...oooooooooo...',
    '................',
    '................',
  ],
  // Speed-Loader Cylinder & Motion Chevrons
  rapid_reload: [
    '................',
    '..oooo....oooo..',
    '.ocCCco..ocCCco.',
    '.ooCCco..ooCCco.',
    '..ooCcoooooCco..',
    '...oocCCCCCCoo..',
    '..ocCCooooCCCco.',
    '.ocCCoowwoooCCco',
    '.ocCCoowwoooCCco',
    '..ocCCooooCCCco.',
    '...oocCCCCCCoo..',
    '..ooCcoooooCco..',
    '.ooCCco..ooCCco.',
    '.ocCCco..ocCCco.',
    '..oooo....oooo..',
    '................',
  ],
  // Kinetic Heavy Hammer & Impact Waves
  heavy_impact: [
    '..oooooooooo....',
    '.ossswwwwssso...',
    '.ossddddddssso..',
    '.osssaaaaassso..',
    '..ooooaaooooo...',
    '......oao.......',
    '......oao.......',
    '......oao.......',
    '....oooaooo.....',
    '..ooaaaoaaaoo...',
    '.oayyyoaoyyyyo..',
    '.ooaaooaooaaoo..',
    '...oo..o..oo....',
    '................',
    '................',
    '................',
  ],
  // Crimson Vitality Core & Med-Cross
  extra_vitality: [
    '....oo....oo....',
    '..ookko..okkoo..',
    '.okRwwkookRRRko.',
    '.okRwwkkkkRRRko.',
    '.okkkkkkkkkkkko.',
    '.okkkkwwwwkkkko.',
    '.okkkkwRRwkkkko.',
    '.okkkwwwwwwkkko.',
    '..okkwwRRwwkko..',
    '..okkkwwwwkkko..',
    '...okkkkkkkko...',
    '....okkkkkko....',
    '.....okkkko.....',
    '......okko......',
    '.......oo.......',
    '................',
  ],
  // Golden Precision Crosshair & Crit Star
  critical_strike: [
    '......oooo......',
    '....ooyyyyo.....',
    '...oyyo..oyyo...',
    '..oyyo.oo.oyyo..',
    '.oyyo.owwo.oyyo.',
    '.oyo..owwo..oyo.',
    'oyyooowwwwoooyyo',
    'oyyowwwwwwwwoyyo',
    'oyyooowwwwoooyyo',
    '.oyo..owwo..oyo.',
    '.oyyo.owwo.oyyo.',
    '..oyyo.oo.oyyo..',
    '...oyyo..oyyo...',
    '....ooyyyyo.....',
    '......oooo......',
    '................',
  ],
  // Hexagonal Reactive Energy Shield
  energy_shield: [
    '....oooooooo....',
    '..oobBBBBBBboo..',
    '.obBCwwwwwwCBbo.',
    '.obBCCCCCCCCBbo.',
    '.obBCCCCCCCCBbo.',
    '.obBCccCCccCBbo.',
    '.obBCcwwwwcCBbo.',
    '.obBCcwwwwcCBbo.',
    '.obBCccCCccCBbo.',
    '..obBCCCCCCBbo..',
    '..oobBCCCCBboo..',
    '...oobBCCBboo...',
    '....oobBBboo....',
    '.....oobboo.....',
    '......oooo......',
    '................',
  ],
  // Scavenger Ammo Belt & Cartridge Pair
  ammo_scavenger: [
    '................',
    '...ooo....ooo...',
    '..oaaao..oaaao..',
    '..oaaao..oaaao..',
    '..opppo..opppo..',
    '..opPpo..opPpo..',
    '..opPpo..opPpo..',
    '.oopPpoooopPpoo.',
    'oddddddddddddddo',
    'odssPdddddsPPddo',
    'oddddddddddddddo',
    '.oopppo..opppoo.',
    '..oaaao..oaaao..',
    '..ooooo..ooooo..',
    '................',
    '................',
  ],
  // Cryo Shatter Crystal
  cryo_mastery: [
    '.......oo.......',
    '......ocCo......',
    '..oo..oCCo..oo..',
    '.ocCo.ocCo.ocCo.',
    '..oCCoowwoocCo..',
    '...oCCwwwwCCo...',
    '.oocCwwCCwwCCoo.',
    'ocCCwwCCCCwwCCCo',
    'ocCCwwCCCCwwCCCo',
    '.oocCwwCCwwCCoo.',
    '...oCCwwwwCCo...',
    '..oCCoowwoocCo..',
    '.ocCo.ocCo.ocCo.',
    '..oo..oCCo..oo..',
    '......ocCo......',
    '.......oo.......',
  ],
  // Volatile Blood Thermal Drop
  volatile_blood: [
    '.......oo.......',
    '......orro......',
    '.....orRRro.....',
    '....orrwwrro....',
    '...orrwaayrro...',
    '..oorryyyyrroo..',
    '.oorrywwwwyrroo.',
    '.orrrwwaawwrrro.',
    '.orrrwaaaawrrro.',
    '.oorryywwyyrroo.',
    '..oorryyyyrroo..',
    '...oorrrrrroo...',
    '....oooooooo....',
    '..oayyo..oyyao..',
    '..oao......oao..',
    '...o........o...',
  ],
  // Conductive Arc Coil
  conductive_skin: [
    '......oooo......',
    '....ooBBBBoo....',
    '...oBBwwwwBBo...',
    '..oBboooooobBo..',
    '..oBo.obb..oBo..',
    '..oo..obBo..oo..',
    '.....obwBbo.....',
    '....obwwwwbo....',
    '.....ooobwbo....',
    '..oo...obBo.oo..',
    '..oBo..obb.oBo..',
    '..oBboooooobBo..',
    '...oBBwwwwBBo...',
    '....ooBBBBoo....',
    '......oooo......',
    '................',
  ],
  // Toxic Bio-Reactor
  toxic_metabolism: [
    '....oooooooo....',
    '...ogGGGGGGgo...',
    '..ogGllwwllGgo..',
    '..ogGlgggglGgo..',
    '.ooggggggggggoo.',
    '.oglGGGGGGGGlgo.',
    '.ogGgwwoowwgGgo.',
    '.ogGgwllllwgGgo.',
    '.ogGgwllllwgGgo.',
    '.ogGgwwoowwgGgo.',
    '.oglGGGGGGGGlgo.',
    '..ooggggggggoo..',
    '..ogGllwwllGgo..',
    '...ogGGGGGGgo...',
    '....oooooooo....',
    '................',
  ],
  // Nuclear Resonance Trefoil
  nuclear_resonance: [
    '....oooooooo....',
    '...oyyyyyyyyo...',
    '..oyyoooooooyyo.',
    '..oyooaaaaoooyo.',
    '.oyyoaaaaaayyyo.',
    '.oyyoaawwaayyyo.',
    '.oyyoowwwwoyyyo.',
    '..ooooowwooooo..',
    '..oyyoowwooyyo..',
    '..oyyoaaaooyyo..',
    '.oyyooaaaaooyyo.',
    '.oyyyaaaaayyyyo.',
    '..oyyoooooooyyo.',
    '...oyyyyyyyyo...',
    '....oooooooo....',
    '................',
  ],
};

const mutationArtworkCache = new Map<string, string>();

export function renderMutationArtworkDataUrl(id: MutationId, scale = 4): string {
  const key = `${id}:${scale}`;
  const cached = mutationArtworkCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const grid = MUTATION_GRIDS[id];
  const rows = grid.length;
  const cols = grid[0]?.length ?? 16;

  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = MUTATION_PALETTE[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  const url = canvas.toDataURL('image/png');
  mutationArtworkCache.set(key, url);
  return url;
}

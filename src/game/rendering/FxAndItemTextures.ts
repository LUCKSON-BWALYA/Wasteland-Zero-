import Phaser from 'phaser';
import {
  createPixelSpriteSheet,
  createRadialGlowTexture,
  drawPixelGrid,
  type PaletteMap,
} from './PixelDraw';

export function generateWeaponAndFxTextures(scene: Phaser.Scene): void {
  generateWeaponTextures(scene);
  generatePickupSheets(scene);
  generateProjectilesAndTrails(scene);
  generateMuzzleAndExplosionSheets(scene);
  generateLightingHalos(scene);
}

function generateWeaponTextures(scene: Phaser.Scene): void {
  const pal: PaletteMap = {
    o: '#090b0c',
    m: '#64748b',
    l: '#e2e8f0',
    d: '#334155',
    w: '#92400e',
    W: '#b45309',
    a: '#f59e0b',
    g: '#76ff3a',
    c: '#38bdf8',
    r: '#ef4444',
  };

  drawPixelGrid(
    scene,
    'weapon_revolver',
    [
      '...........',
      '..oooooooo.',
      '.olllllmmo.',
      '.oowWddoo..',
      '...owWo....',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_shotgun',
    [
      '..............',
      '..oooooooooooo',
      '.oWWllllmmmmmo',
      'ooWWddddWoooo.',
      'oooo..........',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_assault_rifle',
    [
      '...............',
      '....ooooo......',
      '.oooooooooooooo',
      'odddllllmmmmmao',
      'oodd.oaoo......',
      '.....oo........',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_smg',
    [
      '............',
      '..oooooooooo',
      '.oddllllmmmo',
      '..odd.oaoo..',
      '......ooo...',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_sniper_rifle',
    [
      '......ooooo......',
      '.....oacco.......',
      '.oooooooooooooooo',
      'odddllllmmmmmmmco',
      'oodd.ooo.........',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_rocket_launcher',
    [
      '................',
      '.ooooooooooooooo',
      'orrrmmmddddmmmro',
      'oaammmmddddmmmro',
      '.ooooooooooooooo',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_flamethrower',
    [
      '...............',
      '.oooooooooooooo',
      'oaaaddddmmmmrro',
      '.oaaaooodddooo.',
      '...............',
    ],
    pal,
    2,
  );

  drawPixelGrid(
    scene,
    'weapon_energy_cannon',
    [
      '...............',
      '.oooooooooooooo',
      'odddggggllgggco',
      'odddggggllgggco',
      '.oooooooooooooo',
    ],
    pal,
    2,
  );
}

function generatePickupSheets(scene: Phaser.Scene): void {
  const medkitFrames = [
    [
      'oooooooooo',
      'owwwwwwwwo',
      'owwwrrwwwo',
      'owrrrrrrwo',
      'owwwrrwwwo',
      'owwwwwwwwo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'owwwwwwwwo',
      'owwwRRwwwo',
      'owRRRRRRwo',
      'owwwRRwwwo',
      'owwwwwwwwo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'oWWWWWWWWo',
      'oWWWrrWWWo',
      'oWRRRRRRWo',
      'oWWWrrWWWo',
      'oWWWWWWWWo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'owwwwwwwwo',
      'owwwrrwwwo',
      'owrrrrrrwo',
      'owwwrrwwwo',
      'owwwwwwwwo',
      'oooooooooo',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_pickup_medkit',
    medkitFrames,
    { o: '#090b0c', w: '#f8fafc', W: '#cbd5e1', r: '#ef4444', R: '#fca5a5' },
    2,
  );
  drawPixelGrid(scene, 'pickup_medkit', medkitFrames[0], { o: '#090b0c', w: '#f8fafc', r: '#ef4444' }, 2);

  const ammoFrames = [
    [
      'oooooooooo',
      'oggggggggo',
      'oggyyygggo',
      'oggyyygggo',
      'oggggggggo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'oggggggggo',
      'oggywygggo',
      'oggyyygggo',
      'oggggggggo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'oggggggggo',
      'oggywwgggo',
      'oggywygggo',
      'oggggggggo',
      'oooooooooo',
    ],
    [
      'oooooooooo',
      'oggggggggo',
      'oggyyygggo',
      'oggyyygggo',
      'oggggggggo',
      'oooooooooo',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_pickup_ammo',
    ammoFrames,
    { o: '#090b0c', g: '#4d7c0f', y: '#f59e0b', w: '#fef08a' },
    2,
  );
  drawPixelGrid(scene, 'pickup_ammo', ammoFrames[0], { o: '#090b0c', g: '#4d7c0f', y: '#f59e0b' }, 2);

  const xpFrames = [
    [
      '...oo...',
      '..oGGo..',
      '.oGllGo.',
      'oGllllGo',
      '.oGllGo.',
      '..oGGo..',
      '...oo...',
    ],
    [
      '...oo...',
      '..oGGo..',
      '.oGlwGo.',
      'oGlwwlGo',
      '.oGllGo.',
      '..oGGo..',
      '...oo...',
    ],
    [
      '...oo...',
      '..oGGo..',
      '.oGwwGo.',
      'oGwwwwGo',
      '.oGwwGo.',
      '..oGGo..',
      '...oo...',
    ],
    [
      '...oo...',
      '..oGGo..',
      '.oGllGo.',
      'oGlwwlGo',
      '.oGllGo.',
      '..oGGo..',
      '...oo...',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_pickup_xp',
    xpFrames,
    { o: '#090b0c', G: '#22c55e', l: '#86efac', w: '#ffffff' },
    2,
  );
  drawPixelGrid(scene, 'pickup_xp', xpFrames[0], { o: '#090b0c', G: '#22c55e', l: '#bbf7d0' }, 2);

  const scrapFrames = [
    [
      '..ooooo..',
      '.oAAAAAo.',
      'oAAwwwAAo',
      '.oAAAAAo.',
      '..ooooo..',
    ],
    [
      '..ooooo..',
      '.oAWWWAo.',
      'oAAwwwAAo',
      '.oAAAAAo.',
      '..ooooo..',
    ],
    [
      '..ooooo..',
      '.oAAAAAo.',
      'oAAWWwAAo',
      '.oAWWWAo.',
      '..ooooo..',
    ],
    [
      '..ooooo..',
      '.oAAAAAo.',
      'oAAwwwAAo',
      '.oAAAAAo.',
      '..ooooo..',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_pickup_scrap',
    scrapFrames,
    { o: '#090b0c', A: '#d97706', w: '#fde68a', W: '#ffffff' },
    2,
  );
  drawPixelGrid(scene, 'pickup_scrap', scrapFrames[0], { o: '#090b0c', A: '#d97706', w: '#fde68a' }, 2);
}

function generateProjectilesAndTrails(scene: Phaser.Scene): void {
  drawPixelGrid(
    scene,
    'proj_bullet',
    [
      'ooooooo',
      'oywwwwwo',
      'ooooooo',
    ],
    { o: '#090b0c', y: '#f59e0b', w: '#fef08a' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_shell',
    [
      'oooo',
      'orwo',
      'oooo',
    ],
    { o: '#090b0c', r: '#fb923c', w: '#fef08a' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_rocket',
    [
      'oooooooo.',
      'orwwwwrro',
      'orwwwwrro',
      'oooooooo.',
    ],
    { o: '#090b0c', r: '#ef4444', w: '#fef08a' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_flame',
    [
      '.oooo.',
      'ooyyoo',
      'oywwyo',
      'ooyyoo',
      '.oooo.',
    ],
    { o: '#ea580c', y: '#facc15', w: '#fef9c3' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_energy',
    [
      '.oooooo.',
      'ocwwwwco',
      'ocwwwwco',
      '.oooooo.',
    ],
    { o: '#0284c7', c: '#76ff3a', w: '#ffffff' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_enemy',
    [
      '.oooo.',
      'orwwro',
      'orwwro',
      '.oooo.',
    ],
    { o: '#7f1d1d', r: '#ef4444', w: '#fecaca' },
    2,
  );

  drawPixelGrid(
    scene,
    'proj_toxic',
    [
      '.oooo.',
      'ogwwgo',
      'ogwwgo',
      '.oooo.',
    ],
    { o: '#14532d', g: '#76ff3a', w: '#ecfccb' },
    2,
  );

  // Trail streak textures for projectiles
  drawPixelGrid(
    scene,
    'fx_trail_bullet',
    [
      'ywwwww',
      'ywwwww',
    ],
    { y: 'rgba(251,191,36,0.45)', w: 'rgba(254,240,138,0.8)' },
    2,
  );
  drawPixelGrid(
    scene,
    'fx_trail_plasma',
    [
      'cccccc',
      'cwwwwc',
      'cccccc',
    ],
    { c: 'rgba(118,255,58,0.45)', w: 'rgba(255,255,255,0.85)' },
    2,
  );
  drawPixelGrid(
    scene,
    'fx_trail_smoke',
    [
      '.ss.',
      'ssss',
      '.ss.',
    ],
    { s: 'rgba(203,213,225,0.55)' },
    2,
  );

  const pKey = 'particle_pixel';
  if (!scene.textures.exists(pKey)) {
    const tex = scene.textures.createCanvas(pKey, 6, 6);
    if (tex) {
      const ctx = tex.getContext();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 6, 6);
      tex.refresh();
    }
  }
}

function generateMuzzleAndExplosionSheets(scene: Phaser.Scene): void {
  const muzzleFrames = [
    [
      '..ww..',
      '.wyyw.',
      'wywwyw',
      '.wyyw.',
      '..ww..',
    ],
    [
      '..y.y..',
      '.wwwww.',
      'ywwwwwy',
      '.wwwww.',
      '..y.y..',
    ],
    [
      '.......',
      '..y.y..',
      '.y.w.y.',
      '..y.y..',
      '.......',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_muzzle_flash',
    muzzleFrames,
    { w: '#ffffff', y: '#facc15' },
    2,
  );
  drawPixelGrid(scene, 'muzzle_flash', muzzleFrames[0], { w: '#ffffff', y: '#facc15' }, 2);

  // 5-frame 16-bit pixel explosion sheet (16x16 @ scale 3 -> 48x48px)
  const explosionFrames = [
    [
      '................',
      '......oooo......',
      '....oowwwwoo....',
      '...owwwwwwwwo...',
      '..owwwyyyywwwo..',
      '..owwyyyyyywwo..',
      '..owwyyyyyywwo..',
      '..owwwyyyywwwo..',
      '...owwwwwwwwo...',
      '....oowwwwoo....',
      '......oooo......',
      '................',
    ],
    [
      '.....oooooo.....',
      '...ooyyyyyyoo...',
      '..oyyywwwwyyyo..',
      '.oyywwwwwwwwyyo.',
      'oyywwwyyyywwwyyo',
      'oyywwyyyyyywwyyo',
      'oyywwyyyyyywwyyo',
      'oyywwwyyyywwwyyo',
      '.oyywwwwwwwwyyo.',
      '..oyyywwwwyyyo..',
      '...ooyyyyyyoo...',
      '.....oooooo.....',
    ],
    [
      '...oooooooooo...',
      '.oorrrrrrrrrroo.',
      'orryyyyyyyyyyrro',
      'oryywwwwwwwwyyro',
      'orywwrrrrrrwwyro',
      'orywrrssssrrwyro',
      'orywrrssssrrwyro',
      'orywwrrrrrrwwyro',
      'oryywwwwwwwwyyro',
      'orryyyyyyyyyyrro',
      '.oorrrrrrrrrroo.',
      '...oooooooooo...',
    ],
    [
      '.oo..oooooo..oo.',
      'orrroorrrroorrro',
      'orrssssssssssrror',
      'orssyyyyyyyyssro',
      'orssyssssssyssro',
      'orssyssssssyssro',
      'orssyyyyyyyyssro',
      'orrssssssssssrro',
      '.oorrrrrrrrrroo.',
      '..oo..oooo..oo..',
      '................',
      '................',
    ],
    [
      '................',
      '.oo...oooo...oo.',
      'osso.osssso.osso',
      '.oo..ossrso..oo.',
      '.....osssso.....',
      '..oo..oooo..oo..',
      '.osso......osso.',
      '..oo........oo..',
      '................',
      '................',
      '................',
      '................',
    ],
  ];

  // Normalize line lengths to 16 columns cleanly
  const normalizedExplosion = explosionFrames.map((f) =>
    f.map((row) => row.slice(0, 16).padEnd(16, '.')),
  );

  createPixelSpriteSheet(
    scene,
    'sheet_explosion',
    normalizedExplosion,
    {
      o: '#090b0c',
      w: '#ffffff',
      y: '#facc15',
      r: '#ea580c',
      s: '#475569',
    },
    3,
  );
}

function generateLightingHalos(scene: Phaser.Scene): void {
  createRadialGlowTexture(
    scene,
    'fx_light_amber',
    96,
    'rgba(245, 158, 11, 0.34)',
    'rgba(245, 158, 11, 0.11)',
  );
  createRadialGlowTexture(
    scene,
    'fx_light_green',
    96,
    'rgba(118, 255, 58, 0.30)',
    'rgba(118, 255, 58, 0.09)',
  );
  createRadialGlowTexture(
    scene,
    'fx_light_cyan',
    96,
    'rgba(56, 189, 248, 0.32)',
    'rgba(56, 189, 248, 0.10)',
  );
  createRadialGlowTexture(
    scene,
    'fx_light_red',
    96,
    'rgba(239, 68, 68, 0.32)',
    'rgba(239, 68, 68, 0.10)',
  );
  createRadialGlowTexture(
    scene,
    'fx_light_white',
    72,
    'rgba(255, 255, 240, 0.40)',
    'rgba(255, 220, 130, 0.12)',
  );
}

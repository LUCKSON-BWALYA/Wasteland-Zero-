import Phaser from 'phaser';
import { REGION_ORDER, REGIONS } from '../data/regions';
import { createPixelSpriteSheet, drawPixelGrid } from './PixelDraw';

export function generateEnvironmentTextures(scene: Phaser.Scene): void {
  generateRegionTiles(scene);
  generatePropsAndDecor(scene);
  generateGroundDecalsAndPortal(scene);
}

function generateRegionTiles(scene: Phaser.Scene): void {
  const size = 44; // 22x22 at 2px pixel scale
  const px = 2;

  for (const id of REGION_ORDER) {
    const reg = REGIONS[id];

    // 6 distinct 16-bit floor tile variations per region
    for (let v = 0; v < 6; v++) {
      const key = `tile_floor_${id}_${v}`;
      if (scene.textures.exists(key)) continue;
      const tex = scene.textures.createCanvas(key, size, size);
      if (!tex) continue;
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;

      // Base tone
      ctx.fillStyle = v % 2 === 0 ? reg.floorPrimary : reg.floorSecondary;
      ctx.fillRect(0, 0, size, size);

      // Subtle bevel grid seams (16-bit tile lip)
      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, size - px, size, px);
      ctx.fillRect(size - px, 0, px, size);
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.fillRect(0, 0, size - px, px);
      ctx.fillRect(0, 0, px, size - px);

      // Region-specific pixel texture details
      if (id === 'dustlands') {
        // Sun-baked cracked earth, pebbles, rusted rebar, scorch stains
        ctx.fillStyle = '#18120e';
        if (v === 1 || v === 3) {
          // Cracks
          ctx.fillRect(8, 10, 8, px);
          ctx.fillRect(14, 12, px, 8);
          ctx.fillRect(16, 18, 6, px);
        }
        if (v === 2) {
          // Scattered pebbles & desert sand ripples
          ctx.fillStyle = '#4a3a2d';
          ctx.fillRect(6, 8, 4, px);
          ctx.fillRect(26, 16, 6, px);
          ctx.fillRect(14, 30, 4, 4);
          ctx.fillStyle = '#6b5342';
          ctx.fillRect(14, 30, 2, 2);
        } else if (v === 4) {
          // Buried rusted metal plate
          ctx.fillStyle = '#3c2e24';
          ctx.fillRect(8, 8, 26, 24);
          ctx.fillStyle = '#1f1712';
          ctx.fillRect(10, 10, 22, 20);
          ctx.fillStyle = '#7c4a2d';
          ctx.fillRect(12, 12, 18, 16);
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(14, 14, px, px);
          ctx.fillRect(26, 14, px, px);
          ctx.fillRect(14, 24, px, px);
          ctx.fillRect(26, 24, px, px);
        } else if (v === 5) {
          // Tire/tread track + ash pit
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(6, 4, 6, 36);
          ctx.fillRect(28, 4, 6, 36);
          ctx.fillStyle = reg.floorPrimary;
          for (let ty = 6; ty < 38; ty += 6) {
            ctx.fillRect(6, ty, 6, 2);
            ctx.fillRect(28, ty, 6, 2);
          }
        } else {
          // Variant 0/3 grit
          ctx.fillStyle = '#3b2e23';
          ctx.fillRect(10 + v * 4, 12, 4, 2);
          ctx.fillRect(26, 28 - v * 2, 4, 2);
        }
      } else if (id === 'toxic_marsh') {
        // Mossy slate, mud cracks, shallow slime sheen, bioluminescent spores
        if (v === 1 || v === 3) {
          ctx.fillStyle = '#0e1712';
          ctx.fillRect(8, 14, 12, px);
          ctx.fillRect(18, 16, px, 10);
          ctx.fillStyle = '#3a5943';
          ctx.fillRect(6, 28, 8, 4);
        }
        if (v === 2) {
          // Shallow slime puddle
          ctx.fillStyle = '#254a2b';
          ctx.fillRect(8, 10, 24, 20);
          ctx.fillStyle = '#3b7d3b';
          ctx.fillRect(12, 14, 16, 12);
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(16, 16, 4, 2);
          ctx.fillRect(22, 22, 2, 2);
        } else if (v === 4) {
          // Bioluminescent spore cluster
          ctx.fillStyle = '#14331d';
          ctx.fillRect(10, 10, 22, 22);
          ctx.fillStyle = '#76ff3a';
          ctx.fillRect(14, 14, 4, 4);
          ctx.fillRect(24, 20, 4, 4);
          ctx.fillRect(18, 26, 2, 2);
        } else if (v === 5) {
          // Sunken rusted drainage grate
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#2d3f33';
          for (let gx = 10; gx < 34; gx += 6) {
            ctx.fillRect(gx, 10, 4, 24);
          }
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(14, 18, 14, 4);
        } else {
          ctx.fillStyle = '#2a4232';
          ctx.fillRect(12, 10, 6, 4);
          ctx.fillRect(26, 26, 4, 4);
        }
      } else if (id === 'iron_ruins') {
        // Bolted steel deckplate, diamond grating, caution stripes, conduit channels
        if (v === 0 || v === 1) {
          // Riveted steel corners
          ctx.fillStyle = '#11161d';
          ctx.fillRect(4, 4, px, px);
          ctx.fillRect(size - 8, 4, px, px);
          ctx.fillRect(4, size - 8, px, px);
          ctx.fillRect(size - 8, size - 8, px, px);
          ctx.fillStyle = '#323c4a';
          ctx.fillRect(10, 20, 24, px);
        } else if (v === 2) {
          // Steel floor grating
          ctx.fillStyle = '#0f1318';
          ctx.fillRect(6, 6, 32, 32);
          ctx.fillStyle = '#334155';
          for (let gy = 8; gy < 36; gy += 6) {
            ctx.fillRect(8, gy, 28, 2);
          }
          for (let gx = 8; gx < 36; gx += 8) {
            ctx.fillRect(gx, 8, 2, 28);
          }
        } else if (v === 3) {
          // Hazard stripe deck edge
          ctx.fillStyle = '#b45309';
          for (let sx = 4; sx < 38; sx += 8) {
            ctx.fillRect(sx, 4, 4, 4);
          }
          ctx.fillStyle = '#2a3340';
          ctx.fillRect(10, 14, 24, 20);
        } else if (v === 4) {
          // Exposed cyan power conduit
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(16, 0, 12, size);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(18, 0, 8, size);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(21, 4, 2, size - 8);
        } else {
          // Oil-stained weld scar
          ctx.fillStyle = '#111317';
          ctx.fillRect(12, 12, 18, 16);
          ctx.fillStyle = '#475569';
          ctx.fillRect(14, 18, 12, 2);
        }
      } else {
        // reactor_core: containment hex/grid plates, glowing plasma fissures, chevron warnings
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#2c2233';
          ctx.fillRect(4, 4, size - 8, px);
          ctx.fillRect(4, 4, px, size - 8);
          ctx.fillStyle = '#120e16';
          ctx.fillRect(12, 12, 20, 20);
          ctx.fillStyle = '#3b2c44';
          ctx.fillRect(14, 14, 16, 16);
        } else if (v === 2) {
          // Glowing red plasma trench
          ctx.fillStyle = '#120c14';
          ctx.fillRect(0, 16, size, 12);
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(0, 18, size, 8);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(2, 21, size - 4, 2);
        } else if (v === 3) {
          // Caution chevron plate
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(6, 6, 32, 6);
          ctx.fillStyle = '#f59e0b';
          for (let sx = 8; sx < 36; sx += 8) {
            ctx.fillRect(sx, 6, 4, 6);
          }
          ctx.fillStyle = '#2c2233';
          ctx.fillRect(8, 18, 28, 18);
        } else if (v === 4) {
          // Cyan containment coil grid
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(12, 12, 4, 4);
          ctx.fillRect(28, 12, 4, 4);
          ctx.fillRect(12, 28, 4, 4);
          ctx.fillRect(28, 28, 4, 4);
        } else {
          // Blast-scarred obsidian
          ctx.fillStyle = '#0d0910';
          ctx.fillRect(10, 10, 22, 22);
          ctx.fillStyle = '#5e456e';
          ctx.fillRect(14, 16, 6, 2);
          ctx.fillRect(22, 24, 8, 2);
        }
      }

      tex.refresh();
    }

    // 3 Wall tile variants per region (top-down 3/4 depth block)
    for (let wv = 0; wv < 3; wv++) {
      const wallKey = `tile_wall_${id}_${wv}`;
      if (!scene.textures.exists(wallKey)) {
        const tex = scene.textures.createCanvas(wallKey, size, size);
        if (tex) {
          const ctx = tex.getContext();
          ctx.imageSmoothingEnabled = false;

          // Outer dark border
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(0, 0, size, size);
          // Top cap face
          ctx.fillStyle = reg.wallColor;
          ctx.fillRect(2, 2, size - 4, size - 12);
          // Top bevel highlight
          ctx.fillStyle = reg.wallHighlight;
          ctx.fillRect(2, 2, size - 4, 6);
          ctx.fillRect(2, 2, 4, size - 14);
          // 3D front vertical face
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.fillRect(2, size - 12, size - 4, 10);
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(2, size - 14, size - 4, 2);

          // Variant details: rivets, vents, cracks, or caution trim
          if (wv === 0) {
            ctx.fillStyle = '#090b0c';
            ctx.fillRect(size / 2 - 1, 8, 2, size - 22);
            ctx.fillStyle = reg.wallHighlight;
            ctx.fillRect(8, 12, 2, 2);
            ctx.fillRect(size - 10, 12, 2, 2);
          } else if (wv === 1) {
            // Armored vent / crack
            ctx.fillStyle = '#090b0c';
            ctx.fillRect(10, 12, 24, 12);
            ctx.fillStyle = reg.wallHighlight;
            ctx.fillRect(12, 14, 20, 2);
            ctx.fillRect(12, 18, 20, 2);
          } else {
            // Glowing indicator or hazard stripe on front face
            ctx.fillStyle = reg.hazardColor;
            ctx.fillRect(8, size - 9, 6, 4);
            ctx.fillRect(size - 14, size - 9, 6, 4);
            ctx.fillStyle = '#090b0c';
            ctx.fillRect(14, 10, 4, 10);
          }
          tex.refresh();
        }
      }

      // Legacy alias for variant 0
      if (wv === 0 && !scene.textures.exists(`tile_wall_${id}`)) {
        const alias = scene.textures.createCanvas(`tile_wall_${id}`, size, size);
        const src = scene.textures.get(wallKey).getSourceImage() as HTMLCanvasElement;
        if (alias && src) {
          alias.getContext().drawImage(src, 0, 0);
          alias.refresh();
        }
      }
    }

    // 4-frame animated hazard sprite sheet per region
    const hazFrames: string[][] = [
      [
        '..oooooooooo..',
        '.oDDDDDDDDDDo.',
        'oDDhhhhhhhhDDo',
        'oDhhBBBBBBhhDo',
        'oDhBBllllBBhDo',
        'oDhBBllllBBhDo',
        'oDhhBBBBBBhhDo',
        'oDDhhhhhhhhDDo',
        '.oDDDDDDDDDDo.',
        '..oooooooooo..',
      ],
      [
        '..oooooooooo..',
        '.oDDDDDDDDDDo.',
        'oDDhhhhhhhhDDo',
        'oDhBBBBBBBBhDo',
        'oDhBllBBllBhDo',
        'oDhBBllllBBhDo',
        'oDhBllllllBhDo',
        'oDDhhhhhhhhDDo',
        '.oDDDDDDDDDDo.',
        '..oooooooooo..',
      ],
      [
        '..oooooooooo..',
        '.oDDDDDDDDDDo.',
        'oDDhhhhhhhhDDo',
        'oDhBllllllBhDo',
        'oDhBlwwwwlBhDo',
        'oDhBlwwwwlBhDo',
        'oDhBllllllBhDo',
        'oDDhhhhhhhhDDo',
        '.oDDDDDDDDDDo.',
        '..oooooooooo..',
      ],
      [
        '..oooooooooo..',
        '.oDDDDDDDDDDo.',
        'oDDhhhhhhhhDDo',
        'oDhBBllllBBhDo',
        'oDhBllwwllBhDo',
        'oDhBBBBBBBBhDo',
        'oDhBBllllBBhDo',
        'oDDhhhhhhhhDDo',
        '.oDDDDDDDDDDo.',
        '..oooooooooo..',
      ],
    ];

    createPixelSpriteSheet(
      scene,
      `sheet_hazard_${id}`,
      hazFrames,
      {
        o: '#090b0c',
        D: reg.floorSecondary,
        h: reg.hazardColor,
        B: reg.ambientTint,
        l: id === 'toxic_marsh' ? '#bef264' : id === 'iron_ruins' ? '#bae6fd' : '#fde047',
        w: '#ffffff',
      },
      3,
    );

    // Keep single-frame fallback key
    drawPixelGrid(
      scene,
      `tile_hazard_${id}`,
      hazFrames[0],
      {
        o: '#090b0c',
        D: reg.floorSecondary,
        h: reg.hazardColor,
        B: reg.ambientTint,
        l: '#fde047',
        w: '#ffffff',
      },
      3,
    );
  }
}

function generatePropsAndDecor(scene: Phaser.Scene): void {
  // Reinforced crates (2 variants)
  drawPixelGrid(
    scene,
    'prop_crate',
    [
      'oooooooooooo',
      'oMMMMMMMMMMo',
      'oMddddddddMo',
      'oMdwwddwwdMo',
      'oMddddddddMo',
      'oMdwwddwwdMo',
      'oMddddddddMo',
      'oMMMMMMMMMMo',
      'oooooooooooo',
    ],
    { o: '#090b0c', M: '#d97706', w: '#92400e', d: '#5c2808' },
    3,
  );
  drawPixelGrid(
    scene,
    'prop_crate_1',
    [
      'oooooooooooo',
      'oSSSSSSSSSSo',
      'oSddddddddSo',
      'oSdggddggdSo',
      'oSddddddddSo',
      'oSdmmddmmdSo',
      'oSddddddddSo',
      'oSSSSSSSSSSo',
      'oooooooooooo',
    ],
    { o: '#090b0c', S: '#64748b', m: '#94a3b8', d: '#334155', g: '#76ff3a' },
    3,
  );

  // Explosive hazard barrels (2 variants)
  drawPixelGrid(
    scene,
    'prop_barrel',
    [
      '..oooooooo..',
      '.ohhhhhhhho.',
      '.orrrrrrrro.',
      '.oyyyyyyyyo.',
      '.orrrddrrro.',
      '.oyyyyyyyyo.',
      '.orrrddrrro.',
      '.oddddddddo.',
      '..oooooooo..',
    ],
    { o: '#090b0c', h: '#f87171', r: '#dc2626', y: '#facc15', d: '#7f1d1d' },
    3,
  );
  drawPixelGrid(
    scene,
    'prop_barrel_1',
    [
      '..oooooooo..',
      '.ohhhhhhhho.',
      '.oggggggggo.',
      '.oyyyyyyyyo.',
      '.ogggddgggo.',
      '.oyyyyyyyyo.',
      '.ogggddgggo.',
      '.oddddddddo.',
      '..oooooooo..',
    ],
    { o: '#090b0c', h: '#bef264', g: '#22c55e', y: '#facc15', d: '#14532d' },
    3,
  );

  // Non-blocking regional environmental props (3 per region)
  // Dustlands: desert skull, rusted signpost, sandbag barricade remnant
  drawPixelGrid(
    scene,
    'decor_dustlands_0',
    [
      '..oooooo..',
      '.oWWWWWWo.',
      'oWWooWWoo.',
      'oWWWWWWWWo',
      '.oWWooWWo.',
      '..oooooo..',
    ],
    { o: '#090b0c', W: '#d6d3d1' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_dustlands_1',
    [
      '..oooooo..',
      '.oYYYYYYo.',
      '.oYddddYo.',
      '..oooooo..',
      '....oo....',
      '....oo....',
    ],
    { o: '#090b0c', Y: '#d97706', d: '#78350f' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_dustlands_2',
    [
      '.oooo.oooo.',
      'oBBBBBBBBBo',
      'oBdddddddBo',
      '.ooooooooo.',
    ],
    { o: '#090b0c', B: '#a8a29e', d: '#57534e' },
    2,
  );

  // Toxic Marsh: mutant egg pod, glowing fungus, sunken bones
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_0',
    [
      '...oooo...',
      '..oGGGGoo.',
      '.oGllllGGo',
      '.oGGGGGGGo',
      '..oGdddGo.',
      '...ooooo..',
    ],
    { o: '#090b0c', G: '#16a34a', l: '#bef264', d: '#052e16' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_1',
    [
      '..oooooo..',
      '.oLLLLLLo.',
      'oLLllllLLo',
      '.oooooooo.',
      '...oGGo...',
      '...oooo...',
    ],
    { o: '#090b0c', L: '#65a30d', l: '#ecfccb', G: '#3f6212' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_2',
    [
      '.oo....oo.',
      'oWWooooWWo',
      '.ooWWWWoo.',
      '...oooo...',
    ],
    { o: '#090b0c', W: '#a3e635' },
    2,
  );

  // Iron Ruins: shattered terminal, steel girder, oil drum cap
  drawPixelGrid(
    scene,
    'decor_iron_ruins_0',
    [
      '.oooooooo.',
      'oSSSSSSSSo',
      'oSccSSccSo',
      'oSddddddSo',
      '.oooooooo.',
    ],
    { o: '#090b0c', S: '#475569', c: '#38bdf8', d: '#1e293b' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_iron_ruins_1',
    [
      'oooooooooooo',
      'oMMMMMMMMMMo',
      'oddddddddddo',
      'oooooooooooo',
    ],
    { o: '#090b0c', M: '#64748b', d: '#334155' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_iron_ruins_2',
    [
      '..oooooo..',
      '.oSSSSSSo.',
      'oSSyyyySSo',
      '.oSSSSSSo.',
      '..oooooo..',
    ],
    { o: '#090b0c', S: '#334155', y: '#f59e0b' },
    2,
  );

  // Reactor Core: fractured pylon, glowing crystal shard, scorched conduit
  drawPixelGrid(
    scene,
    'decor_reactor_core_0',
    [
      '...oooo...',
      '..oPPPPo..',
      '.oPPccPPo.',
      '.oPccccPo.',
      '..oPPPPo..',
      '...oooo...',
    ],
    { o: '#090b0c', P: '#581c87', c: '#38bdf8' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_reactor_core_1',
    [
      '...oo...',
      '..oRRo..',
      '.oRYYRo.',
      '.oRYYRo.',
      '..oRRo..',
      '...oo...',
    ],
    { o: '#090b0c', R: '#dc2626', Y: '#fef08a' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_reactor_core_2',
    [
      '.oooooooo.',
      'oPPrrrrPPo',
      'oPddddddPo',
      '.oooooooo.',
    ],
    { o: '#090b0c', P: '#3b2c44', r: '#ef4444', d: '#1e1b4b' },
    2,
  );
}

function generateGroundDecalsAndPortal(scene: Phaser.Scene): void {
  // Crisp stepped pixel oval shadow
  drawPixelGrid(
    scene,
    'fx_shadow',
    [
      '...oooooooo...',
      '.oooooooooooo.',
      'oooooooooooooo',
      'oooooooooooooo',
      '.oooooooooooo.',
      '...oooooooo...',
    ],
    { o: 'rgba(0,0,0,0.42)' },
    2,
  );

  // Blast scorch crater decal
  drawPixelGrid(
    scene,
    'decal_scorch',
    [
      '....oooooo....',
      '..oossssssoo..',
      '.osssddddssso.',
      'ossddddddddsso',
      'ossddddddddsso',
      '.osssddddssso.',
      '..oossssssoo..',
      '....oooooo....',
    ],
    { o: 'rgba(9,11,12,0.45)', s: 'rgba(24,20,18,0.6)', d: 'rgba(12,10,9,0.75)' },
    3,
  );

  // Organic/ichor splatter decal (tinted per enemy color at runtime)
  drawPixelGrid(
    scene,
    'decal_ichor',
    [
      '..oo....oo..',
      '.oWWo..oWWo.',
      '..oWWWWWWo..',
      'oWWWWWWWWWWo',
      '.oWWWWWWWWo.',
      '..oWWooWWo..',
      '.oo......oo.',
    ],
    { o: 'rgba(0,0,0,0.35)', W: '#ffffff' },
    2,
  );

  // Brass spent casing
  drawPixelGrid(
    scene,
    'fx_casing',
    [
      'oooo',
      'oYYo',
      'oooo',
    ],
    { o: '#090b0c', Y: '#fbbf24' },
    1,
  );

  // 4-frame animated Exit Portal vortex
  const portalFrames: string[][] = [
    [
      '....oooooooo....',
      '..ooccccccccoo..',
      '.occwwwwwwwwcco.',
      'occwwBBBBBBwwcco',
      'ocwBBccccccBBwco',
      'ocwBBcwwwwcBBwco',
      'ocwBBccccccBBwco',
      'occwwBBBBBBwwcco',
      '.occwwwwwwwwcco.',
      '..ooccccccccoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooBBBBBBBBoo..',
      '.oBBccccccccBBo.',
      'oBBccwwwwwwccBBo',
      'oBcwwBBBBBBwwcBo',
      'oBcwwBccccBwwcBo',
      'oBcwwBBBBBBwwcBo',
      'oBBccwwwwwwccBBo',
      '.oBBccccccccBBo.',
      '..ooBBBBBBBBoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooccccccccoo..',
      '.ocwwBBBBBBwwco.',
      'ocwBBccccccBBwco',
      'ocwBcwwwwwwcBwco',
      'ocwBcwBBBBwcBwco',
      'ocwBcwwwwwwcBwco',
      'ocwBBccccccBBwco',
      '.ocwwBBBBBBwwco.',
      '..ooccccccccoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooBBBBBBBBoo..',
      '.oBwwccccccwwBo.',
      'oBwBBwwwwwwBBwBo',
      'oBwBcBBBBBBcBwBo',
      'oBwBccwwwwccBwBo',
      'oBwBcBBBBBBcBwBo',
      'oBwBBwwwwwwBBwBo',
      '.oBwwccccccwwBo.',
      '..ooBBBBBBBBoo..',
      '....oooooooo....',
    ],
  ];

  createPixelSpriteSheet(
    scene,
    'sheet_portal_exit',
    portalFrames,
    { o: '#090b0c', c: '#38bdf8', w: '#e0f2fe', B: '#0284c7' },
    3,
  );

  drawPixelGrid(
    scene,
    'portal_exit',
    portalFrames[0],
    { o: '#090b0c', c: '#38bdf8', w: '#e0f2fe', B: '#0284c7' },
    3,
  );
}

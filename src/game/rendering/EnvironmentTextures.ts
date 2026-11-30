import Phaser from 'phaser';
import { ALL_ARENA_THEME_ORDER, ARENA_THEMES } from '../data/regions';
import { createPixelSpriteSheet, drawPixelGrid } from './PixelDraw';

export function generateEnvironmentTextures(scene: Phaser.Scene): void {
  generateRegionTiles(scene);
  generatePropsAndDecor(scene);
  generateGroundDecalsAndPortal(scene);
}

function generateRegionTiles(scene: Phaser.Scene): void {
  const size = 44; // 22x22 at 2px pixel scale
  const px = 2;

  for (const id of ALL_ARENA_THEME_ORDER) {
    const reg = ARENA_THEMES[id];

    // 6 seamless 16-bit floor tile variations per region (no outer grid box seams)
    for (let v = 0; v < 6; v++) {
      const key = `tile_floor_${id}_${v}`;
      if (scene.textures.exists(key)) continue;
      const tex = scene.textures.createCanvas(key, size, size);
      if (!tex) continue;
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;

      // Seamless base earth/deck tone across ALL variants (eliminates tile grid squares)
      ctx.fillStyle = reg.floorPrimary;
      ctx.fillRect(0, 0, size, size);

      // Soft organic secondary soil patch inside tile bounds (never touching tile borders)
      if (v === 1 || v === 3) {
        ctx.fillStyle = reg.floorSecondary;
        ctx.fillRect(8, 10, 26, 22);
        ctx.fillRect(12, 6, 18, 30);
        ctx.fillRect(6, 14, 32, 14);
      }

      // Organic 2px pixel dithering clusters so neighboring tiles blend naturally
      const speckleA =
        id === 'dustlands'
          ? '#32281f'
          : id === 'toxic_marsh' || id === 'toxic_nest'
            ? '#1d3023'
            : id === 'iron_ruins' || id === 'blacksite'
              ? '#242b34'
              : id === 'forgotten_bunker'
                ? '#2d3328'
                : id === 'sunken_reactor'
                  ? '#1a323b'
                  : id === 'void_chamber'
                    ? '#2b1b42'
                    : '#251d2c';
      const speckleB =
        id === 'dustlands'
          ? '#1c1612'
          : id === 'toxic_marsh' || id === 'toxic_nest'
            ? '#111b15'
            : id === 'iron_ruins' || id === 'blacksite'
              ? '#15191f'
              : id === 'forgotten_bunker'
                ? '#151913'
                : id === 'sunken_reactor'
                  ? '#0c161a'
                  : id === 'void_chamber'
                    ? '#0c0814'
                    : '#130e17';

      ctx.fillStyle = speckleA;
      const seed = (v + 1) * 17 + id.length * 13;
      for (let i = 0; i < 14; i++) {
        const rx = ((seed * (i + 3) * 7) % 19) * px + px;
        const ry = ((seed * (i + 5) * 11) % 19) * px + px;
        ctx.fillRect(rx, ry, i % 3 === 0 ? 4 : 2, 2);
      }
      ctx.fillStyle = speckleB;
      for (let i = 0; i < 10; i++) {
        const rx = ((seed * (i + 7) * 13) % 20) * px;
        const ry = ((seed * (i + 2) * 5) % 20) * px;
        ctx.fillRect(rx, ry, 2, 2);
      }

      // Region-specific natural ground features
      if (id === 'dustlands') {
        if (v === 0) {
          // Subtle wind-swept sand ripple
          ctx.fillStyle = '#382c22';
          ctx.fillRect(6, 12, 14, px);
          ctx.fillRect(22, 28, 12, px);
          ctx.fillStyle = '#4a392b';
          ctx.fillRect(10, 10, 6, px);
        } else if (v === 1) {
          // Cracked dry baked earth
          ctx.fillStyle = '#140f0b';
          ctx.fillRect(8, 12, 10, px);
          ctx.fillRect(16, 14, px, 8);
          ctx.fillRect(18, 20, 8, px);
          ctx.fillStyle = '#3c2f24';
          ctx.fillRect(8, 10, 8, px);
        } else if (v === 2) {
          // Pebbles & bleached gravel cluster
          ctx.fillStyle = '#5c4938';
          ctx.fillRect(10, 10, 4, 4);
          ctx.fillRect(28, 24, 6, 4);
          ctx.fillStyle = '#78604b';
          ctx.fillRect(10, 10, 2, 2);
          ctx.fillRect(28, 24, 2, 2);
          ctx.fillStyle = '#18120e';
          ctx.fillRect(10, 14, 4, 2);
          ctx.fillRect(28, 28, 6, 2);
        } else if (v === 3) {
          // Weathered irregular concrete rubble shard
          ctx.fillStyle = '#342b24';
          ctx.fillRect(10, 10, 20, 18);
          ctx.fillRect(14, 8, 14, 22);
          ctx.fillStyle = '#46392f';
          ctx.fillRect(12, 10, 14, 2);
          ctx.fillStyle = '#18130f';
          ctx.fillRect(16, 16, 8, 2);
          ctx.fillRect(22, 18, 2, 6);
        } else if (v === 4) {
          // Partially buried rusted scrap plate
          ctx.fillStyle = '#17120e';
          ctx.fillRect(10, 12, 22, 18);
          ctx.fillStyle = '#4c3020';
          ctx.fillRect(12, 14, 18, 14);
          ctx.fillStyle = '#6b4128';
          ctx.fillRect(14, 16, 14, 3);
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(14, 16, px, px);
          ctx.fillRect(26, 16, px, px);
        } else {
          // Scattered scrub & ash drift
          ctx.fillStyle = '#1b1510';
          ctx.fillRect(10, 12, 22, 18);
          ctx.fillStyle = '#3d3025';
          ctx.fillRect(14, 16, 12, 4);
          ctx.fillStyle = '#625236';
          ctx.fillRect(18, 22, 6, 4);
        }
      } else if (id === 'toxic_marsh') {
        if (v === 0) {
          // Damp moss tuft
          ctx.fillStyle = '#243c2b';
          ctx.fillRect(10, 14, 10, 4);
          ctx.fillRect(24, 28, 8, 4);
          ctx.fillStyle = '#385c42';
          ctx.fillRect(12, 14, 6, 2);
        } else if (v === 1) {
          // Mud fissure & moss edge
          ctx.fillStyle = '#0c140f';
          ctx.fillRect(8, 16, 14, px);
          ctx.fillRect(20, 18, px, 10);
          ctx.fillStyle = '#34573e';
          ctx.fillRect(6, 28, 10, 4);
        } else if (v === 2) {
          // Organic shallow slime puddle (rounded pixel silhouette)
          ctx.fillStyle = '#14331b';
          ctx.fillRect(10, 10, 24, 22);
          ctx.fillRect(8, 14, 28, 14);
          ctx.fillStyle = '#2f6e33';
          ctx.fillRect(12, 14, 18, 14);
          ctx.fillStyle = '#65a30d';
          ctx.fillRect(16, 16, 10, 6);
          ctx.fillStyle = '#bef264';
          ctx.fillRect(18, 18, 4, 2);
        } else if (v === 3) {
          // Overgrown stone slab
          ctx.fillStyle = '#25382c';
          ctx.fillRect(8, 8, 26, 24);
          ctx.fillStyle = '#3d6346';
          ctx.fillRect(10, 10, 12, 6);
          ctx.fillStyle = '#0e1712';
          ctx.fillRect(18, 18, 10, 2);
        } else if (v === 4) {
          // Bioluminescent spore cluster
          ctx.fillStyle = '#132b1a';
          ctx.fillRect(12, 12, 20, 18);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(14, 14, 4, 4);
          ctx.fillRect(24, 22, 4, 4);
          ctx.fillStyle = '#bef264';
          ctx.fillRect(16, 14, 2, 2);
          ctx.fillRect(24, 22, 2, 2);
        } else {
          // Sunken drainage grate
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#2d4034';
          for (let gx = 10; gx < 34; gx += 6) {
            ctx.fillRect(gx, 10, 4, 24);
          }
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(14, 18, 14, 4);
        }
      } else if (id === 'iron_ruins') {
        if (v === 0) {
          // Brushed steel plate with subtle internal weld seam
          ctx.fillStyle = '#252c36';
          ctx.fillRect(8, 20, 26, px);
          ctx.fillStyle = '#12161c';
          ctx.fillRect(6, 6, px, px);
          ctx.fillRect(34, 34, px, px);
        } else if (v === 1) {
          // Riveted deckplate panel
          ctx.fillStyle = '#12161c';
          ctx.fillRect(6, 6, px, px);
          ctx.fillRect(36, 6, px, px);
          ctx.fillRect(6, 36, px, px);
          ctx.fillRect(36, 36, px, px);
          ctx.fillStyle = '#2e3744';
          ctx.fillRect(10, 10, 24, 2);
          ctx.fillRect(10, 32, 24, 2);
        } else if (v === 2) {
          // Steel floor grating
          ctx.fillStyle = '#0f1318';
          ctx.fillRect(6, 6, 32, 32);
          ctx.fillStyle = '#334155';
          for (let gy = 8; gy < 36; gy += 6) ctx.fillRect(8, gy, 28, 2);
          for (let gx = 8; gx < 36; gx += 8) ctx.fillRect(gx, 8, 2, 28);
        } else if (v === 3) {
          // Hazard caution curb
          ctx.fillStyle = '#b45309';
          for (let sx = 6; sx < 38; sx += 8) ctx.fillRect(sx, 6, 4, 4);
          ctx.fillStyle = '#2c3543';
          ctx.fillRect(8, 16, 28, 20);
        } else if (v === 4) {
          // Recessed cyan power conduit
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(16, 0, 12, size);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(18, 0, 8, size);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(21, 2, 2, size - 4);
        } else {
          // Oil-stained weld scar
          ctx.fillStyle = '#101318';
          ctx.fillRect(12, 12, 20, 18);
          ctx.fillStyle = '#475569';
          ctx.fillRect(14, 18, 14, 2);
        }
      } else if (id === 'forgotten_bunker') {
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#2b3228';
          ctx.fillRect(6, 8, 32, 26);
          ctx.fillStyle = '#181c16';
          ctx.fillRect(10, 20, 24, 2);
        } else if (v === 2) {
          ctx.fillStyle = '#171a15';
          ctx.fillRect(6, 6, 32, 32);
          ctx.fillStyle = '#4d5946';
          for (let gy = 10; gy < 34; gy += 6) ctx.fillRect(8, gy, 28, 2);
        } else if (v === 3) {
          ctx.fillStyle = '#b45309';
          for (let sx = 6; sx < 38; sx += 8) ctx.fillRect(sx, 6, 4, 4);
          ctx.fillStyle = '#2d342a';
          ctx.fillRect(8, 16, 28, 20);
        } else if (v === 4) {
          ctx.fillStyle = '#141813';
          ctx.fillRect(10, 12, 24, 18);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(16, 18, 10, 2);
        } else {
          ctx.fillStyle = '#333b2f';
          ctx.fillRect(8, 8, 4, 4);
          ctx.fillRect(32, 32, 4, 4);
        }
      } else if (id === 'toxic_nest') {
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#1d3624';
          ctx.fillRect(8, 10, 26, 22);
          ctx.fillStyle = '#4d7c0f';
          ctx.fillRect(14, 16, 12, 8);
        } else if (v === 2) {
          ctx.fillStyle = '#14331b';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#84cc16';
          ctx.fillRect(14, 14, 14, 12);
          ctx.fillStyle = '#ecfccb';
          ctx.fillRect(18, 18, 6, 4);
        } else if (v === 3) {
          ctx.fillStyle = '#294831';
          ctx.fillRect(10, 12, 24, 18);
          ctx.fillStyle = '#112216';
          ctx.fillRect(14, 16, 16, 4);
        } else {
          ctx.fillStyle = '#365314';
          ctx.fillRect(12, 12, 6, 6);
          ctx.fillRect(26, 24, 6, 6);
          ctx.fillStyle = '#bef264';
          ctx.fillRect(14, 14, 2, 2);
          ctx.fillRect(28, 26, 2, 2);
        }
      } else if (id === 'blacksite') {
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#1e2b3b';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(10, 10, 24, 24);
          ctx.fillStyle = '#27384d';
          ctx.fillRect(12, 12, 20, 20);
        } else if (v === 2) {
          ctx.fillStyle = '#0c131d';
          ctx.fillRect(16, 0, 12, size);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(21, 2, 2, size - 4);
        } else if (v === 3) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(6, 6, 32, 32);
          ctx.fillStyle = '#334155';
          for (let gy = 8; gy < 36; gy += 6) ctx.fillRect(8, gy, 28, 2);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(10, 10, 24, 24);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(12, 12, 4, 2);
          ctx.fillRect(28, 28, 4, 2);
        }
      } else if (id === 'sunken_reactor') {
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#182e36';
          ctx.fillRect(8, 10, 28, 24);
          ctx.fillStyle = '#0e1d22';
          ctx.fillRect(12, 14, 20, 16);
        } else if (v === 2) {
          ctx.fillStyle = '#082f49';
          ctx.fillRect(6, 14, 32, 14);
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(10, 18, 24, 4);
          ctx.fillStyle = '#cffafe';
          ctx.fillRect(14, 19, 10, 2);
        } else if (v === 3) {
          ctx.fillStyle = '#1e3a44';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(12, 12, 4, 4);
          ctx.fillRect(28, 28, 4, 4);
        } else {
          ctx.fillStyle = '#122229';
          ctx.fillRect(10, 12, 24, 18);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(16, 20, 12, 2);
        }
      } else if (id === 'void_chamber') {
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#221536';
          ctx.fillRect(10, 10, 24, 24);
          ctx.fillStyle = '#0e0817';
          ctx.fillRect(14, 14, 16, 16);
          ctx.fillStyle = '#4c1d95';
          ctx.fillRect(18, 18, 8, 8);
        } else if (v === 2) {
          ctx.fillStyle = '#0c0614';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(14, 14, 4, 4);
          ctx.fillRect(26, 24, 4, 4);
          ctx.fillStyle = '#f5d0fe';
          ctx.fillRect(20, 18, 4, 4);
        } else if (v === 3) {
          ctx.fillStyle = '#2e1065';
          ctx.fillRect(6, 18, 32, 6);
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(10, 20, 24, 2);
        } else {
          ctx.fillStyle = '#1a1029';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#7e22ce';
          ctx.fillRect(12, 12, 4, 2);
          ctx.fillRect(28, 28, 4, 2);
        }
      } else {
        // reactor_core
        if (v === 0 || v === 1) {
          ctx.fillStyle = '#2a2033';
          ctx.fillRect(10, 10, 24, 24);
          ctx.fillStyle = '#120e17';
          ctx.fillRect(14, 14, 16, 16);
          ctx.fillStyle = '#3a2b46';
          ctx.fillRect(16, 16, 12, 12);
        } else if (v === 2) {
          ctx.fillStyle = '#120c14';
          ctx.fillRect(0, 16, size, 12);
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(0, 18, size, 8);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(2, 21, size - 4, 2);
        } else if (v === 3) {
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(6, 6, 32, 6);
          ctx.fillStyle = '#f59e0b';
          for (let sx = 8; sx < 36; sx += 8) ctx.fillRect(sx, 6, 4, 6);
          ctx.fillStyle = '#2c2233';
          ctx.fillRect(8, 18, 28, 18);
        } else if (v === 4) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(8, 8, 28, 28);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(12, 12, 4, 4);
          ctx.fillRect(28, 12, 4, 4);
          ctx.fillRect(12, 28, 4, 4);
          ctx.fillRect(28, 28, 4, 4);
        } else {
          ctx.fillStyle = '#0d0910';
          ctx.fillRect(10, 10, 22, 22);
          ctx.fillStyle = '#5e456e';
          ctx.fillRect(14, 16, 6, 2);
          ctx.fillRect(22, 24, 8, 2);
        }
      }

      tex.refresh();
    }

    // 3 detailed 16-bit 3/4 ruined wall/masonry blocks per region
    for (let wv = 0; wv < 3; wv++) {
      const wallKey = `tile_wall_${id}_${wv}`;
      if (!scene.textures.exists(wallKey)) {
        const tex = scene.textures.createCanvas(wallKey, size, size);
        if (tex) {
          const ctx = tex.getContext();
          ctx.imageSmoothingEnabled = false;

          // Deep 1px outline
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(0, 0, size, size);
          // Top cap face
          ctx.fillStyle = reg.wallColor;
          ctx.fillRect(2, 2, size - 4, size - 14);
          // Top highlight rim + stone brick highlights
          ctx.fillStyle = reg.wallHighlight;
          ctx.fillRect(2, 2, size - 4, 6);
          ctx.fillRect(2, 2, 4, size - 16);
          ctx.fillRect(8, 12, 12, 4);
          ctx.fillRect(24, 16, 12, 4);
          // Mortar & crack lines
          ctx.fillStyle = 'rgba(9,11,12,0.55)';
          ctx.fillRect(2, 14, size - 4, 2);
          ctx.fillRect(20, 4, 2, 12);
          ctx.fillRect(12, 16, 2, 14);
          ctx.fillRect(30, 16, 2, 14);

          // 3D front vertical face
          ctx.fillStyle = '#14171a';
          ctx.fillRect(2, size - 12, size - 4, 10);
          ctx.fillStyle = reg.wallColor;
          ctx.fillRect(4, size - 10, 16, 6);
          ctx.fillRect(24, size - 10, 16, 6);
          ctx.fillStyle = '#090b0c';
          ctx.fillRect(2, size - 14, size - 4, 2);

          if (wv === 1) {
            // Rebar / moss / armored grate detail
            ctx.fillStyle = '#090b0c';
            ctx.fillRect(10, 10, 24, 12);
            ctx.fillStyle = reg.wallHighlight;
            ctx.fillRect(12, 12, 20, 2);
            ctx.fillRect(12, 16, 20, 2);
          } else if (wv === 2) {
            // Hazard emitter / caution stripe on front wall face
            ctx.fillStyle = reg.hazardColor;
            ctx.fillRect(8, size - 9, 6, 4);
            ctx.fillRect(size - 14, size - 9, 6, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(10, size - 9, 2, 2);
            ctx.fillRect(size - 12, size - 9, 2, 2);
          }
          tex.refresh();
        }
      }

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
        l:
          id === 'toxic_marsh' || id === 'toxic_nest'
            ? '#bef264'
            : id === 'iron_ruins' || id === 'blacksite' || id === 'sunken_reactor'
              ? '#bae6fd'
              : id === 'void_chamber'
                ? '#f5d0fe'
                : '#fde047',
        w: '#ffffff',
      },
      3,
    );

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
  // Detailed 16-bit reinforced crates (2 variants)
  drawPixelGrid(
    scene,
    'prop_crate',
    [
      'oooooooooooooo',
      'oHHHHHHHHHHHho',
      'oHMMMMMMMMMMHo',
      'oHMddddddddMHo',
      'oHMdwwddwwdMHo',
      'oHMddddddddMHo',
      'oHMdwwddwwdMHo',
      'oHMMMMMMMMMMHo',
      'oDddddddddddDo',
      'oDddwwddwwddDo',
      'oooooooooooooo',
    ],
    { o: '#090b0c', H: '#f59e0b', h: '#fef08a', M: '#b45309', w: '#78350f', d: '#451a03', D: '#5c2808' },
    3,
  );
  drawPixelGrid(
    scene,
    'prop_crate_1',
    [
      'oooooooooooooo',
      'oSSSSSSSSSSSmo',
      'oSmmmmmmmmmmSo',
      'oSmddddddddmSo',
      'oSmdggddggdmSo',
      'oSmddddddddmSo',
      'oSmdmmddmmdmSo',
      'oSmmmmmmmmmmSo',
      'oDddddddddddDo',
      'oDddggddggddDo',
      'oooooooooooooo',
    ],
    { o: '#090b0c', S: '#94a3b8', m: '#64748b', d: '#334155', D: '#1e293b', g: '#76ff3a' },
    3,
  );

  // Detailed hazard barrels (2 variants)
  drawPixelGrid(
    scene,
    'prop_barrel',
    [
      '...oooooooo...',
      '..ohhhhhhhho..',
      '.ohrrrrrrrrho.',
      '.orrrrrrrrrro.',
      '.oyyyyyyyyyyo.',
      '.orrrddddrrro.',
      '.oyyyyyyyyyyo.',
      '.orrrddddrrro.',
      '.oddddddddddo.',
      '..oooooooooo..',
    ],
    { o: '#090b0c', h: '#fca5a5', r: '#dc2626', y: '#facc15', d: '#7f1d1d' },
    3,
  );
  drawPixelGrid(
    scene,
    'prop_barrel_1',
    [
      '...oooooooo...',
      '..ohhhhhhhho..',
      '.ohggggggggho.',
      '.oggggggggggo.',
      '.oyyyyyyyyyyo.',
      '.ogggddddgggo.',
      '.oyyyyyyyyyyo.',
      '.ogggddddgggo.',
      '.oddddddddddo.',
      '..oooooooooo..',
    ],
    { o: '#090b0c', h: '#bef264', g: '#22c55e', y: '#facc15', d: '#14532d' },
    3,
  );

  // Patch's deployable Auto-Turret base & rotating gun head!
  drawPixelGrid(
    scene,
    'prop_turret_base',
    [
      '....oooooo....',
      '..ooMMMMMMoo..',
      '.oMMddddddMMo.',
      'oMMddddddddMMo',
      'oMddddddddddMo',
      '.ooSSSSSSSSoo.',
      '...oooooooo...',
    ],
    { o: '#090b0c', M: '#64748b', d: '#334155', S: '#d97706' },
    2,
  );
  drawPixelGrid(
    scene,
    'prop_turret_head',
    [
      '..oooooo......',
      '.oYYYYYYooooo.',
      'oYYddddYMMMMMo',
      'oYYgYYgYMMMMMo',
      '.oYYYYYYooooo.',
      '..oooooo......',
    ],
    { o: '#090b0c', Y: '#f59e0b', d: '#92400e', g: '#38bdf8', M: '#cbd5e1' },
    2,
  );

  // Non-blocking regional environmental props (richer 12x10+ pixel clusters)
  // Dustlands: desert skull, rusted caution sign, sandbag cluster
  drawPixelGrid(
    scene,
    'decor_dustlands_0',
    [
      '...oooooo...',
      '.ooWWWWWWoo.',
      'oWWddWWddWWo',
      'oWWWWWWWWWWo',
      '.oWWooWWoo..',
      '..oWWWWWWo..',
      '...oooooo...',
    ],
    { o: '#090b0c', W: '#e7e5e4', d: '#a8a29e' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_dustlands_1',
    [
      '..oooooooo..',
      '.oYYYYYYYYo.',
      '.oYddYYddYo.',
      '.oYYYYYYYYo.',
      '..oooooooo..',
      '.....oo.....',
      '.....oo.....',
      '....oooo....',
    ],
    { o: '#090b0c', Y: '#d97706', d: '#78350f' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_dustlands_2',
    [
      '..oooo.oooo..',
      '.oBBBBBBBBBo.',
      'oBBddBBBBddBo',
      'oBBBBBBBBBBBo',
      '.ooooooooooo.',
    ],
    { o: '#090b0c', B: '#a8a29e', d: '#57534e' },
    2,
  );

  // Toxic Marsh: mutant egg pod, glowing fungus, sunken bones
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_0',
    [
      '....oooo....',
      '..ooGGGGoo..',
      '.oGGllllGGo.',
      '.oGGGGGGGGo.',
      '.oGGddddGGo.',
      '..oooooooo..',
    ],
    { o: '#090b0c', G: '#16a34a', l: '#bef264', d: '#052e16' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_1',
    [
      '..oooooooo..',
      '.oLLLLLLLLo.',
      'oLLllLLllLLo',
      '.oooooooooo.',
      '....oGGo....',
      '....oooo....',
    ],
    { o: '#090b0c', L: '#65a30d', l: '#ecfccb', G: '#3f6212' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_toxic_marsh_2',
    [
      '.oo......oo.',
      'oWWooooooWWo',
      '.ooWWWWWWoo.',
      '...oooooo...',
    ],
    { o: '#090b0c', W: '#a3e635' },
    2,
  );

  // Iron Ruins: shattered terminal, steel girder, oil drum cap
  drawPixelGrid(
    scene,
    'decor_iron_ruins_0',
    [
      '.oooooooooo.',
      'oSSSSSSSSSSo',
      'oSccSSccSSSo',
      'oSddddddddSo',
      '.oooooooooo.',
    ],
    { o: '#090b0c', S: '#475569', c: '#38bdf8', d: '#1e293b' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_iron_ruins_1',
    [
      'oooooooooooooo',
      'oMMMMMMMMMMMMo',
      'oddddddddddddo',
      'oooooooooooooo',
    ],
    { o: '#090b0c', M: '#64748b', d: '#334155' },
    2,
  );
  drawPixelGrid(
    scene,
    'decor_iron_ruins_2',
    [
      '..oooooooo..',
      '.oSSSSSSSSo.',
      'oSSyyyyyySSo',
      '.oSSSSSSSSo.',
      '..oooooooo..',
    ],
    { o: '#090b0c', S: '#334155', y: '#f59e0b' },
    2,
  );

  // Reactor Core: fractured pylon, glowing crystal shard, scorched conduit
  drawPixelGrid(
    scene,
    'decor_reactor_core_0',
    [
      '....oooo....',
      '..ooPPPPoo..',
      '.oPPccccPPo.',
      '.oPccccccPo.',
      '..ooPPPPoo..',
      '....oooo....',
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
      '.oooooooooo.',
      'oPPrrrrrrPPo',
      'oPddddddddPo',
      '.oooooooooo.',
    ],
    { o: '#090b0c', P: '#3b2c44', r: '#ef4444', d: '#1e1b4b' },
    2,
  );

  // Hidden Salvage Stash (armored brass-trimmed supply crate)
  drawPixelGrid(
    scene,
    'prop_hidden_stash',
    [
      'oooooooooooooo',
      'oGGGGGGGGGGGGo',
      'oGMddddddddMGo',
      'oGdGGccccGGdGo',
      'oGddccccccddGo',
      'oGMddddddddMGo',
      'oGGGGGGGGGGGGo',
      'oDddddddddddDo',
      'oDddGGddGGddDo',
      'oooooooooooooo',
    ],
    { o: '#090b0c', G: '#facc15', M: '#b45309', d: '#3f2c12', D: '#291c0b', c: '#38bdf8' },
    3,
  );

  // Cracked Secret Wall (44x44 masonry block with fracture fissures & golden seam)
  if (!scene.textures.exists('prop_secret_wall')) {
    const tex = scene.textures.createCanvas('prop_secret_wall', 44, 44);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#090b0c';
      ctx.fillRect(0, 0, 44, 44);
      ctx.fillStyle = '#4a3d34';
      ctx.fillRect(2, 2, 40, 30);
      ctx.fillStyle = '#6e5b4e';
      ctx.fillRect(2, 2, 40, 6);
      ctx.fillRect(8, 12, 12, 4);
      ctx.fillRect(24, 16, 12, 4);
      ctx.fillStyle = '#181412';
      ctx.fillRect(2, 32, 40, 10);
      ctx.fillStyle = '#3d322a';
      ctx.fillRect(4, 34, 16, 6);
      ctx.fillRect(24, 34, 16, 6);
      // Distinct diagonal structural crack + subtle amber glint inside fissure
      ctx.fillStyle = '#090b0c';
      ctx.fillRect(10, 6, 4, 6);
      ctx.fillRect(14, 12, 4, 6);
      ctx.fillRect(18, 18, 6, 6);
      ctx.fillRect(24, 24, 4, 8);
      ctx.fillRect(28, 32, 4, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(18, 20, 2, 2);
      ctx.fillRect(24, 26, 2, 2);
      tex.refresh();
    }
  }

  // Secret Room Vault Chest
  drawPixelGrid(
    scene,
    'prop_vault_chest',
    [
      '..oooooooooo..',
      '.oYYYYYYYYYYo.',
      'oYMMMMMMMMMMYo',
      'oYMMccccccMMYo',
      'oYMccccccccMYo',
      'oYddddddddddYo',
      'oDddYYYYYYddDo',
      '.oooooooooooo.',
    ],
    { o: '#090b0c', Y: '#fef08a', M: '#d97706', c: '#38bdf8', d: '#451a03', D: '#291002' },
    3,
  );

  // Secret Arena Decor Props (3 per hidden arena)
  const secretDecorThemes: Array<{
    id: string;
    A: string;
    B: string;
    C: string;
  }> = [
    { id: 'forgotten_bunker', A: '#64748b', B: '#f59e0b', C: '#3f4739' },
    { id: 'toxic_nest', A: '#22c55e', B: '#bef264', C: '#14532d' },
    { id: 'blacksite', A: '#475569', B: '#38bdf8', C: '#1e293b' },
    { id: 'sunken_reactor', A: '#23424c', B: '#22d3ee', C: '#0e7490' },
    { id: 'void_chamber', A: '#581c87', B: '#e879f9', C: '#2e1065' },
  ];
  for (const st of secretDecorThemes) {
    drawPixelGrid(
      scene,
      `decor_${st.id}_0`,
      [
        '..oooooooo..',
        '.oAAAAAAAAo.',
        'oAABBBBBBAAo',
        'oACCCCCCCCBo',
        '.oooooooooo.',
      ],
      { o: '#090b0c', A: st.A, B: st.B, C: st.C },
      2,
    );
    drawPixelGrid(
      scene,
      `decor_${st.id}_1`,
      [
        '...oooo...',
        '.ooBBBBoo.',
        'oBBAAAABBo',
        'oBCCCCCCBo',
        '.oooooooo.',
      ],
      { o: '#090b0c', A: st.A, B: st.B, C: st.C },
      2,
    );
    drawPixelGrid(
      scene,
      `decor_${st.id}_2`,
      [
        'oooooooooo',
        'oCCBBBBCCo',
        'oAAAAAAAAo',
        'oooooooooo',
      ],
      { o: '#090b0c', A: st.A, B: st.B, C: st.C },
      2,
    );
  }

  // Hidden Switch (inactive amber/red vs active lime)
  drawPixelGrid(
    scene,
    'prop_hidden_switch_off',
    [
      '...oooooooo...',
      '..oSSSSSSSSo..',
      '.oSSrrrrrrSSo.',
      '.oSrWWWWWWrrSo',
      '.oSSrrrrrrSSo.',
      '..oDDDDDDDDo..',
      '...oooooooo...',
    ],
    { o: '#090b0c', S: '#64748b', D: '#334155', r: '#ef4444', W: '#fca5a5' },
    3,
  );
  drawPixelGrid(
    scene,
    'prop_hidden_switch_on',
    [
      '...oooooooo...',
      '..oSSSSSSSSo..',
      '.oSSggggggSSo.',
      '.oSgWWWWWWggSo',
      '.oSSggggggSSo.',
      '..oDDDDDDDDo..',
      '...oooooooo...',
    ],
    { o: '#090b0c', S: '#64748b', D: '#334155', g: '#22c55e', W: '#bef264' },
    3,
  );

  // Keycard Security Door (44x44 armored bulkhead with cyan/amber card reader)
  if (!scene.textures.exists('prop_keycard_door')) {
    const tex = scene.textures.createCanvas('prop_keycard_door', 44, 44);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#090b0c';
      ctx.fillRect(0, 0, 44, 44);
      ctx.fillStyle = '#334155';
      ctx.fillRect(2, 2, 40, 40);
      ctx.fillStyle = '#475569';
      ctx.fillRect(4, 4, 36, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(6, 14, 32, 24);
      // Hazard stripes
      ctx.fillStyle = '#f59e0b';
      for (let x = 6; x < 38; x += 8) {
        ctx.fillRect(x, 34, 4, 4);
      }
      // Card reader panel
      ctx.fillStyle = '#090b0c';
      ctx.fillRect(16, 16, 12, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(18, 18, 8, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(20, 25, 4, 2);
      tex.refresh();
    }
  }

  // Environmental Clue Beacon (flickering terminal sign pointing toward secrets)
  drawPixelGrid(
    scene,
    'prop_clue_beacon',
    [
      '...oooooo...',
      '..oSSSSSSo..',
      '.oSccccccSo.',
      '.oScWWWWcSo.',
      '.oSccccccSo.',
      '..oDDDDDDo..',
      '....oDDo....',
      '....oooo....',
    ],
    { o: '#090b0c', S: '#475569', D: '#1e293b', c: '#0ea5e9', W: '#fef08a' },
    3,
  );

  // Secret Boss Altar / Rift Seal
  drawPixelGrid(
    scene,
    'prop_boss_altar',
    [
      '....oooooo....',
      '..ooPPPPPPoo..',
      '.oPPccccccPPo.',
      'oPPcWWWWWWcPPo',
      'oPPcWrrrrWcPPo',
      '.oPPccccccPPo.',
      '..ooPPPPPPoo..',
      '....oooooo....',
    ],
    { o: '#090b0c', P: '#581c87', c: '#c084fc', W: '#fef08a', r: '#ef4444' },
    3,
  );

  // Secret Teleporter (4-frame animated violet/cyan dimensional pad)
  const tpFrames: string[][] = [
    [
      '....oooooooo....',
      '..ooPPPPPPPPoo..',
      '.oPPccccccccPPo.',
      'oPPccWWWWWWccPPo',
      'oPcWWPPPPPPWWcPo',
      'oPcWWPccccPWWcPo',
      'oPcWWPPPPPPWWcPo',
      'oPPccWWWWWWccPPo',
      '.oPPccccccccPPo.',
      '..ooPPPPPPPPoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooPPPPPPPPoo..',
      '.oPPWWWWWWWWPPo.',
      'oPPWWccccccWWPPo',
      'oPWccPPPPPPccWPo',
      'oPWccPWWWWPccWPo',
      'oPWccPPPPPPccWPo',
      'oPPWWccccccWWPPo',
      '.oPPWWWWWWWWPPo.',
      '..ooPPPPPPPPoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooPPPPPPPPoo..',
      '.oPccWWWWWWccPPo',
      'oPPcWPPPPPPWcPPo',
      'oPcWPccccccPWcPo',
      'oPcWPcWWWWcPWcPo',
      'oPcWPccccccPWcPo',
      'oPPcWPPPPPPWcPPo',
      '.oPccWWWWWWccPPo',
      '..ooPPPPPPPPoo..',
      '....oooooooo....',
    ],
    [
      '....oooooooo....',
      '..ooPPPPPPPPoo..',
      '.oPWWccccccWWPPo',
      'oPPWcPPPPPPcWPPo',
      'oPWcPWWWWWWPcWPo',
      'oPWcPWccccWPcWPo',
      'oPWcPWWWWWWPcWPo',
      'oPPWcPPPPPPcWPPo',
      '.oPWWccccccWWPPo',
      '..ooPPPPPPPPoo..',
      '....oooooooo....',
    ],
  ];
  createPixelSpriteSheet(
    scene,
    'sheet_secret_teleporter',
    tpFrames,
    { o: '#090b0c', P: '#6b21a8', c: '#c084fc', W: '#f5d0fe' },
    3,
  );

  // Pickups: Keycard & Collectible Data Fragment
  drawPixelGrid(
    scene,
    'pickup_keycard',
    [
      '.oooooooooo.',
      'oYYYYYYYYYYo',
      'oYYccccccYYo',
      'oYYYYYYYYYYo',
      'oYYddddddYYo',
      '.oooooooooo.',
    ],
    { o: '#090b0c', Y: '#fbbf24', c: '#38bdf8', d: '#78350f' },
    2,
  );
  drawPixelGrid(
    scene,
    'pickup_data_fragment',
    [
      '...oooooo...',
      '..oCCCCCCo..',
      '.oCCWWWWCCo.',
      'oCCWccccWCCo',
      '.oCCWWWWCCo.',
      '..oCCCCCCo..',
      '...oooooo...',
    ],
    { o: '#090b0c', C: '#0284c7', c: '#7dd3fc', W: '#ffffff' },
    2,
  );

  // Rare NPC Sprites (Kael, Vance, Orlov)
  const npcs: Array<{ id: string; hood: string; coat: string; accent: string }> = [
    { id: 'kael', hood: '#0284c7', coat: '#1e293b', accent: '#7dd3fc' },
    { id: 'vance', hood: '#b45309', coat: '#3f3f46', accent: '#fbbf24' },
    { id: 'orlov', hood: '#6b21a8', coat: '#312e81', accent: '#e879f9' },
  ];
  for (const npc of npcs) {
    drawPixelGrid(
      scene,
      `npc_${npc.id}`,
      [
        '...oooooo...',
        '..oHHHHHHo..',
        '.oHddddddHo.',
        '.oHdWWddWHo.',
        '..oHHHHHHo..',
        '.ooCCCCCCoo.',
        'oCCAAAAAAACo',
        'oCCCCCCCCCCo',
        '..oCC..CCo..',
        '..oCC..CCo..',
        '..ooo..ooo..',
      ],
      { o: '#090b0c', H: npc.hood, C: npc.coat, A: npc.accent, d: '#1e293b', W: '#ffffff' },
      3,
    );
  }
}

function generateGroundDecalsAndPortal(scene: Phaser.Scene): void {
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

  drawPixelGrid(
    scene,
    'fx_casing',
    ['oooo', 'oYYo', 'oooo'],
    { o: '#090b0c', Y: '#fbbf24' },
    1,
  );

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

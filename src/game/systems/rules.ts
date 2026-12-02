import { CHARACTERS, getVariantById } from '../data/characters';
import { MUTATIONS, MUTATION_LIST } from '../data/mutations';
import { ARENA_THEMES, REGION_ORDER, REGIONS } from '../data/regions';
import { SECRET_ARENAS } from '../data/secrets';
import { RARITY_MULTIPLIERS, WEAPONS } from '../data/weapons';
import type {
  ArenaThemeId,
  BossDef,
  CharacterId,
  EnemyDef,
  EnemyId,
  GameMode,
  MutationDef,
  MutationId,
  PermanentUpgradesState,
  RegionId,
  SecretArenaId,
  WeaponId,
  WeaponRarity,
} from '../types';

export const TILE_SIZE = 44;
export const ARENA_COLS = 34;
export const ARENA_ROWS = 24;

export type TileKind = 'floor' | 'wall' | 'crate' | 'barrel' | 'hazard';

export interface ArenaPoint {
  tx: number;
  ty: number;
  x: number;
  y: number;
}

export interface ArenaDecorProp {
  kind: number;
  x: number;
  y: number;
}

export interface SecretRoomLayout {
  wallTile: ArenaPoint;
  chestPoint: ArenaPoint;
}

export interface ConcealedPassageLayout {
  wallTiles: ArenaPoint[];
  endPoint: ArenaPoint;
}

export interface KeycardDoorLayout {
  doorTile: ArenaPoint;
  rewardPoint: ArenaPoint;
}

export interface ArenaLayout {
  cols: number;
  rows: number;
  tileSize: number;
  regionId: ArenaThemeId;
  tiles: TileKind[][];
  floorVariants: number[][];
  wallVariants: number[][];
  decorProps: ArenaDecorProp[];
  playerSpawn: ArenaPoint;
  portalPoint: ArenaPoint;
  enemySpawns: ArenaPoint[];
  lootPoints: ArenaPoint[];
  hazardPoints: ArenaPoint[];
  hiddenStashes: ArenaPoint[];
  secretRoom?: SecretRoomLayout;
  concealedPassage?: ConcealedPassageLayout;
  keycardDoor?: KeycardDoorLayout;
  hiddenSwitch?: ArenaPoint;
  clueBeacon?: ArenaPoint;
  secretTeleporter?: ArenaPoint;
  npcPoint?: ArenaPoint;
  fragmentPoint?: ArenaPoint;
  bossAltarPoint?: ArenaPoint;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function toArenaPoint(tx: number, ty: number, tileSize: number): ArenaPoint {
  return {
    tx,
    ty,
    x: tx * tileSize + tileSize / 2,
    y: ty * tileSize + tileSize / 2,
  };
}

function carvePathToCenter(
  tiles: TileKind[][],
  startTx: number,
  startTy: number,
  centerTx: number,
  centerTy: number,
  protectedCells?: Set<string>,
): void {
  let cx = startTx;
  let cy = startTy;
  let guard = 0;
  while ((cx !== centerTx || cy !== centerTy) && guard < 120) {
    guard++;
    const key = `${cx},${cy}`;
    if (!protectedCells?.has(key)) {
      tiles[cy][cx] = 'floor';
    }
    if (Math.hypot(cx - centerTx, cy - centerTy) <= 2.5) break;
    if (Math.abs(cx - centerTx) >= Math.abs(cy - centerTy)) {
      cx += cx < centerTx ? 1 : -1;
    } else {
      cy += cy < centerTy ? 1 : -1;
    }
  }
}

export function generateArenaLayout(
  regionId: ArenaThemeId,
  seed: number = Date.now(),
  cols: number = ARENA_COLS,
  rows: number = ARENA_ROWS,
  tileSize: number = TILE_SIZE,
): ArenaLayout {
  const rng = createSeededRng(seed);
  // Ensure theme lookup stays valid for both standard regions and secret arenas
  const theme = ARENA_THEMES[regionId] ?? ARENA_THEMES.dustlands;
  const secretDef = (SECRET_ARENAS as Partial<Record<ArenaThemeId, (typeof SECRET_ARENAS)[SecretArenaId]>>)[
    regionId
  ];
  const isSecretArena = Boolean(secretDef);

  const tiles: TileKind[][] = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (__, x) => {
      if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) {
        return 'wall';
      }
      return 'floor';
    }),
  );

  const centerTx = Math.floor(cols / 2);
  const centerTy = Math.floor(rows / 2);

  // Place structural ruins / cover clusters away from center spawn
  if (regionId === 'forgotten_bunker') {
    // Symmetric military bunker defensive wings
    for (const dx of [-6, 6]) {
      for (const dy of [-3, 3]) {
        const bx = centerTx + dx;
        const by = centerTy + dy;
        if (bx > 2 && bx < cols - 3 && by > 2 && by < rows - 3) {
          tiles[by][bx] = 'wall';
          tiles[by][bx + (dx < 0 ? 1 : -1)] = 'wall';
        }
      }
    }
  } else if (regionId === 'blacksite') {
    // Containment lab bulkheads
    for (const bx of [8, cols - 9]) {
      for (let by = 5; by < rows - 5; by++) {
        if (by % 5 !== 0) tiles[by][bx] = 'wall';
      }
    }
  } else if (regionId === 'void_chamber') {
    // Symmetrical singularity pillars
    for (const [px, py] of [
      [centerTx - 7, centerTy - 4],
      [centerTx + 7, centerTy - 4],
      [centerTx - 7, centerTy + 4],
      [centerTx + 7, centerTy + 4],
    ]) {
      if (px > 2 && py > 2 && px < cols - 3 && py < rows - 3) {
        tiles[py][px] = 'wall';
        tiles[py][px + (px < centerTx ? 1 : -1)] = 'wall';
      }
    }
  } else {
    const clusterCount = 7 + Math.floor(rng() * 5);
    for (let i = 0; i < clusterCount; i++) {
      const cx = 3 + Math.floor(rng() * (cols - 6));
      const cy = 3 + Math.floor(rng() * (rows - 6));
      const w = 1 + Math.floor(rng() * 3);
      const h = 1 + Math.floor(rng() * 3);
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx <= 1 || ty <= 1 || tx >= cols - 2 || ty >= rows - 2) continue;
          const distCenter = Math.hypot(tx - centerTx, ty - centerTy);
          if (distCenter < 4.2) continue;
          tiles[ty][tx] = 'wall';
        }
      }
    }
  }

  // Ensure a guaranteed open clearing (>= 3 tiles radius) around playerSpawn
  for (let ty = centerTy - 3; ty <= centerTy + 3; ty++) {
    for (let tx = centerTx - 3; tx <= centerTx + 3; tx++) {
      if (tx > 0 && ty > 0 && tx < cols - 1 && ty < rows - 1) {
        tiles[ty][tx] = 'floor';
      }
    }
  }

  // Ensure connectivity from playerSpawn using BFS and carve passages if needed
  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const queue: Array<[number, number]> = [[centerTx, centerTy]];
  visited[centerTy][centerTx] = true;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (
        nx > 0 &&
        ny > 0 &&
        nx < cols - 1 &&
        ny < rows - 1 &&
        !visited[ny][nx] &&
        tiles[ny][nx] !== 'wall'
      ) {
        visited[ny][nx] = true;
        queue.push([nx, ny]);
      }
    }
  }

  // Carve any unreachable floor tiles back toward center
  for (let ty = 1; ty < rows - 1; ty++) {
    for (let tx = 1; tx < cols - 1; tx++) {
      if (tiles[ty][tx] === 'floor' && !visited[ty][tx]) {
        carvePathToCenter(tiles, tx, ty, centerTx, centerTy);
      }
    }
  }

  const protectedCells = new Set<string>();
  const markProtected = (tx: number, ty: number) => protectedCells.add(`${tx},${ty}`);

  // 1. Secret Room alcove (breakable wall + hidden treasure chest) along west or east perimeter
  let secretRoom: SecretRoomLayout | undefined;
  const useLeftSecret = rng() < 0.5;
  if (cols >= 18 && rows >= 12) {
    const sy = 4 + Math.floor(rng() * Math.max(1, rows - 8));
    const chestTx = useLeftSecret ? 1 : cols - 2;
    const wallTx = useLeftSecret ? 2 : cols - 3;
    const outerTx = useLeftSecret ? 3 : cols - 4;
    for (let dy = -1; dy <= 1; dy++) {
      tiles[sy + dy][chestTx] = 'wall';
      tiles[sy + dy][wallTx] = 'wall';
      markProtected(chestTx, sy + dy);
      markProtected(wallTx, sy + dy);
    }
    tiles[sy][chestTx] = 'floor';
    tiles[sy][wallTx] = 'wall';
    tiles[sy][outerTx] = 'floor';
    carvePathToCenter(tiles, outerTx, sy, centerTx, centerTy, protectedCells);
    secretRoom = {
      wallTile: toArenaPoint(wallTx, sy, tileSize),
      chestPoint: toArenaPoint(chestTx, sy, tileSize),
    };
  }

  // 2. Concealed 2-tile breakable masonry passage on opposite perimeter side leading to NPC / Data Fragment
  let concealedPassage: ConcealedPassageLayout | undefined;
  if (cols >= 22 && rows >= 14) {
    const useLeftPassage = !useLeftSecret;
    const py = 5 + Math.floor(rng() * Math.max(1, rows - 10));
    const endTx = useLeftPassage ? 1 : cols - 2;
    const w1Tx = useLeftPassage ? 2 : cols - 3;
    const w2Tx = useLeftPassage ? 3 : cols - 4;
    const outerTx = useLeftPassage ? 4 : cols - 5;
    for (let dy = -1; dy <= 1; dy++) {
      tiles[py + dy][endTx] = 'wall';
      tiles[py + dy][w1Tx] = 'wall';
      tiles[py + dy][w2Tx] = 'wall';
      markProtected(endTx, py + dy);
      markProtected(w1Tx, py + dy);
      markProtected(w2Tx, py + dy);
    }
    tiles[py][endTx] = 'floor';
    tiles[py][w1Tx] = 'wall';
    tiles[py][w2Tx] = 'wall';
    tiles[py][outerTx] = 'floor';
    carvePathToCenter(tiles, outerTx, py, centerTx, centerTy, protectedCells);
    concealedPassage = {
      wallTiles: [
        toArenaPoint(w2Tx, py, tileSize),
        toArenaPoint(w1Tx, py, tileSize),
      ],
      endPoint: toArenaPoint(endTx, py, tileSize),
    };
  }

  // 3. Keycard Door chamber along the southern perimeter (normal arenas)
  let keycardDoor: KeycardDoorLayout | undefined;
  if (!isSecretArena && cols >= 20 && rows >= 16) {
    const kTx = Math.max(6, Math.min(cols - 7, centerTx + (rng() < 0.5 ? -5 : 5)));
    const rewardTy = rows - 2;
    const doorTy = rows - 3;
    const outerTy = rows - 4;
    for (let dx = -1; dx <= 1; dx++) {
      tiles[rewardTy][kTx + dx] = 'wall';
      tiles[doorTy][kTx + dx] = 'wall';
      markProtected(kTx + dx, rewardTy);
      markProtected(kTx + dx, doorTy);
    }
    tiles[rewardTy][kTx] = 'floor';
    tiles[doorTy][kTx] = 'wall';
    tiles[outerTy][kTx] = 'floor';
    carvePathToCenter(tiles, kTx, outerTy, centerTx, centerTy, protectedCells);
    keycardDoor = {
      doorTile: toArenaPoint(kTx, doorTy, tileSize),
      rewardPoint: toArenaPoint(kTx, rewardTy, tileSize),
    };
  }

  const isReservedCell = (tx: number, ty: number) => protectedCells.has(`${tx},${ty}`);

  // Pick clear exit portal tile north of center
  const portalTx = centerTx;
  const portalTy = Math.max(2, centerTy - 5);
  tiles[portalTy][portalTx] = 'floor';
  carvePathToCenter(tiles, portalTx, portalTy, centerTx, centerTy, protectedCells);

  // Place destructible crates, explosive barrels, and environmental hazards on open floor
  const maxHazards = secretDef?.hazardCount ?? (theme.hazardType === 'acid_pool' ? 8 : 7);
  const hazardPoints: ArenaPoint[] = [];
  for (let ty = 2; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      if (tiles[ty][tx] !== 'floor' || isReservedCell(tx, ty)) continue;
      if (tx === portalTx && ty === portalTy) continue;
      const distCenter = Math.hypot(tx - centerTx, ty - centerTy);
      if (distCenter < 3.6) continue;
      const roll = rng();
      if (roll < (regionId === 'forgotten_bunker' ? 0.036 : 0.024)) {
        tiles[ty][tx] = 'crate';
      } else if (roll < 0.04) {
        tiles[ty][tx] = 'barrel';
      } else if (roll < (isSecretArena ? 0.085 : 0.058) && hazardPoints.length < maxHazards) {
        tiles[ty][tx] = 'hazard';
        hazardPoints.push(toArenaPoint(tx, ty, tileSize));
      }
    }
  }

  // Place discoverable secret props in guaranteed open floor spots
  const ensureOpenPoint = (tx: number, ty: number): ArenaPoint => {
    const cx = Math.max(2, Math.min(cols - 3, tx));
    const cy = Math.max(2, Math.min(rows - 3, ty));
    if (!isReservedCell(cx, cy)) {
      tiles[cy][cx] = 'floor';
      carvePathToCenter(tiles, cx, cy, centerTx, centerTy, protectedCells);
    }
    return toArenaPoint(cx, cy, tileSize);
  };

  let clueBeacon: ArenaPoint | undefined;
  let hiddenSwitch: ArenaPoint | undefined;
  let secretTeleporter: ArenaPoint | undefined;
  let npcPoint: ArenaPoint | undefined;
  let fragmentPoint: ArenaPoint | undefined;
  let bossAltarPoint: ArenaPoint | undefined;

  if (!isSecretArena) {
    // Environmental Clue Terminal within easy walking distance (NW or NE of spawn)
    const clueTx = centerTx + (rng() < 0.5 ? -4 : 4);
    const clueTy = Math.max(3, centerTy - 3);
    clueBeacon = ensureOpenPoint(clueTx, clueTy);

    // Hidden Switch tucked near a corner away from spawn
    const switchOnRight = rng() < 0.5;
    const swTx = switchOnRight ? cols - 4 : 3;
    const swTy = rng() < 0.5 ? 3 : rows - 5;
    hiddenSwitch = ensureOpenPoint(swTx, swTy);

    // Secret Teleporter pad placed in the opposite northern corner
    const tpTx = switchOnRight ? 4 : cols - 5;
    const tpTy = 3;
    secretTeleporter = ensureOpenPoint(tpTx, tpTy);

    // Rare NPC encounter point in concealed passage sanctuary (or side alcove)
    npcPoint = concealedPassage?.endPoint ?? ensureOpenPoint(cols - 4, centerTy);
    // Data fragment inside Keycard Vault (guaranteed reward for cracking keycard door)
    fragmentPoint = keycardDoor?.rewardPoint ?? secretRoom?.chestPoint;
  } else {
    // Inside a Hidden Arena: Secret Boss Entrance Altar at north chamber + Data Fragment in Secret Room / Concealed Passage
    bossAltarPoint = ensureOpenPoint(centerTx, Math.max(3, centerTy - 6));
    fragmentPoint = concealedPassage?.endPoint ?? secretRoom?.chestPoint;
    npcPoint = ensureOpenPoint(cols - 5, rows - 4);
  }

  // Collect candidate floor tiles for enemy spawns, loot, and hidden salvage stashes
  const enemySpawns: ArenaPoint[] = [];
  const lootPoints: ArenaPoint[] = [];
  const stashCandidates: ArenaPoint[] = [];
  for (let ty = 2; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      if (tiles[ty][tx] !== 'floor' || isReservedCell(tx, ty)) continue;
      if (tx === portalTx && ty === portalTy) continue;
      if (hiddenSwitch && tx === hiddenSwitch.tx && ty === hiddenSwitch.ty) continue;
      if (secretTeleporter && tx === secretTeleporter.tx && ty === secretTeleporter.ty) continue;
      if (clueBeacon && tx === clueBeacon.tx && ty === clueBeacon.ty) continue;
      const distCenter = Math.hypot(tx - centerTx, ty - centerTy);
      if (distCenter >= 6.5) {
        enemySpawns.push(toArenaPoint(tx, ty, tileSize));
      }
      if (distCenter >= 4.5 && distCenter <= 12 && rng() < 0.05) {
        lootPoints.push(toArenaPoint(tx, ty, tileSize));
      }
      const touchesWall =
        tiles[ty - 1]?.[tx] === 'wall' ||
        tiles[ty + 1]?.[tx] === 'wall' ||
        tiles[ty]?.[tx - 1] === 'wall' ||
        tiles[ty]?.[tx + 1] === 'wall';
      if (distCenter >= 5.5 && touchesWall) {
        stashCandidates.push(toArenaPoint(tx, ty, tileSize));
      }
    }
  }

  const hiddenStashes: ArenaPoint[] = [];
  const desiredStashes = Math.min(3, Math.max(2, Math.floor(rng() * 2) + 2));
  const pool = [...stashCandidates];
  while (hiddenStashes.length < desiredStashes && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const picked = pool.splice(idx, 1)[0];
    if (hiddenStashes.every((s) => Math.hypot(s.tx - picked.tx, s.ty - picked.ty) >= 5)) {
      hiddenStashes.push(picked);
    }
  }

  // Deterministic floor & wall visual variants (6 floor variants, 3 wall variants)
  const floorVariants: number[][] = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (__, x) => {
      const r = rng();
      if (r < 0.44) return 0;
      if (r < 0.75) return 1;
      if (r < 0.86) return 2;
      if (r < 0.93) return 3;
      if (r < 0.975) return 4;
      return (x + y) % 2 === 0 ? 5 : 2;
    }),
  );

  const wallVariants: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => {
      const r = rng();
      if (r < 0.55) return 0;
      if (r < 0.85) return 1;
      return 2;
    }),
  );

  // Ambient non-blocking decorative regional props placed away from center spawn & portal
  const decorProps: ArenaDecorProp[] = [];
  for (let ty = 2; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      if (tiles[ty][tx] !== 'floor' || isReservedCell(tx, ty)) continue;
      if (tx === portalTx && ty === portalTy) continue;
      if (hiddenStashes.some((s) => s.tx === tx && s.ty === ty)) continue;
      const distCenter = Math.hypot(tx - centerTx, ty - centerTy);
      if (distCenter < 3.6) continue;
      if (rng() < 0.032 && decorProps.length < 18) {
        const pt = toArenaPoint(tx, ty, tileSize);
        decorProps.push({
          kind: Math.floor(rng() * 3),
          x: pt.x + (rng() - 0.5) * 10,
          y: pt.y + (rng() - 0.5) * 10,
        });
      }
    }
  }

  return {
    cols,
    rows,
    tileSize,
    regionId,
    tiles,
    floorVariants,
    wallVariants,
    decorProps,
    playerSpawn: toArenaPoint(centerTx, centerTy, tileSize),
    portalPoint: toArenaPoint(portalTx, portalTy, tileSize),
    enemySpawns,
    lootPoints: lootPoints.slice(0, 6),
    hazardPoints,
    hiddenStashes,
    secretRoom,
    concealedPassage,
    keycardDoor,
    hiddenSwitch,
    clueBeacon,
    secretTeleporter,
    npcPoint,
    fragmentPoint,
    bossAltarPoint,
  };
}

export interface ComputedPlayerStats {
  maxHp: number;
  moveSpeed: number;
  damageMultiplier: number;
  reloadMultiplier: number;
  critChance: number;
  critMultiplier: number;
  fireRateMultiplier: number;
  knockbackMultiplier: number;
  ammoYieldMultiplier: number;
  scrapMultiplier: number;
  cooldownMultiplier: number;
  specialPowerMultiplier: number;
  projectileSpeedMultiplier: number;
  projectileRangeMultiplier: number;
  eliteBossDamageMultiplier: number;
  healOnKill: number;
  nuclearSpecialBlast: boolean;
  regenPerSecond: number;
  maxShield: number;
  explosiveBlastRatio: number;
  toxicBloodStacks: number;
  cryoMasteryStacks: number;
  volatileBloodStacks: number;
  conductiveSkinStacks: number;
  toxicMetabolismStacks: number;
  nuclearResonanceStacks: number;
  damageMitigation: number;
  magnetRadius: number;
  reserveBonusRatio: number;
}

export function computePlayerStats(
  characterId: CharacterId,
  mutations: Partial<Record<MutationId, number>>,
  upgrades: PermanentUpgradesState,
  currentHpRatio: number,
  variantId?: string | null,
  evolutionRank = 0,
): ComputedPlayerStats {
  const char = CHARACTERS[characterId];
  const variant = getVariantById(variantId);
  const perk = variant?.perkId ?? 'standard';
  const clampedRank = Math.max(0, Math.min(3, Math.floor(evolutionRank)));

  const vitalityStacks = mutations.extra_vitality ?? 0;
  const heavyStacks = mutations.heavy_impact ?? 0;
  const reloadStacks = mutations.rapid_reload ?? 0;
  const critStacks = mutations.critical_strike ?? 0;
  const adrenalineStacks = mutations.adrenaline ?? 0;
  const regenStacks = mutations.regeneration ?? 0;
  const shieldStacks = mutations.energy_shield ?? 0;
  const explosiveStacks = mutations.explosive_rounds ?? 0;
  const toxicStacks = mutations.toxic_blood ?? 0;
  const ammoStacks = mutations.ammo_scavenger ?? 0;
  const cryoMasteryStacks = mutations.cryo_mastery ?? 0;
  const volatileBloodStacks = mutations.volatile_blood ?? 0;
  const conductiveSkinStacks = mutations.conductive_skin ?? 0;
  const toxicMetabolismStacks = mutations.toxic_metabolism ?? 0;
  const nuclearResonanceStacks = mutations.nuclear_resonance ?? 0;

  const adrenalineActive = adrenalineStacks > 0 && currentHpRatio <= 0.5;
  const bloodReaperActive = perk === 'blood_reaper' && currentHpRatio <= 0.55;

  const hullRank = upgrades.hull_plating ?? 0;
  const weaponRank = upgrades.weapon_calibration ?? 0;
  const holsterRank = upgrades.rapid_holster ?? 0;
  const bootsRank = upgrades.field_boots ?? 0;
  const capacitorRank = upgrades.reactor_capacitor ?? 0;
  const armorRank = upgrades.nano_armor ?? 0;
  const magnetRank = upgrades.salvage_magnet ?? 0;
  const ammoRank = upgrades.reserve_ammo ?? 0;
  const opticsRank = upgrades.precision_optics ?? 0;

  const maxHp =
    char.maxHp +
    clampedRank * 8 +
    hullRank * 16 +
    vitalityStacks * 30 +
    (perk === 'juggernaut' ? 20 : 0);

  const moveSpeed =
    (char.moveSpeed + clampedRank * 3 + bootsRank * 10) *
    (adrenalineActive ? 1 + 0.22 * adrenalineStacks : 1) *
    (perk === 'void_walker' ? 1.08 : 1);

  const damageMultiplier =
    char.damageMultiplier *
    (1 + clampedRank * 0.04) *
    (1 + weaponRank * 0.07) *
    (1 + heavyStacks * 0.18) *
    (bloodReaperActive ? 1.22 : 1);

  const reloadMultiplier = Math.max(
    0.32,
    Math.pow(0.75, reloadStacks) * Math.max(0.55, 1 - holsterRank * 0.08),
  );
  const baseCrit = characterId === 'nyx' ? 0.16 : 0;
  const critChance = Math.min(0.85, baseCrit + critStacks * 0.12 + opticsRank * 0.04);
  const critMultiplier = (characterId === 'zero' ? 2.2 : 1.85) + opticsRank * 0.08;
  const fireRateMultiplier =
    (1 + holsterRank * 0.04) *
    (adrenalineActive ? 1 + 0.18 * adrenalineStacks : 1) *
    (perk === 'scavenger_gold' ? 1.1 : 1);

  const knockbackMultiplier =
    (1 + heavyStacks * 0.25) * (characterId === 'brute' ? 1.25 : 1);
  const ammoYieldMultiplier =
    (1 + ammoStacks * 0.45) * (characterId === 'patch' ? 1.25 : 1) * (1 + ammoRank * 0.1);
  const scrapMultiplier =
    (characterId === 'patch' ? 1.35 : 1) *
    (perk === 'juggernaut' ? 1.15 : perk === 'scavenger_gold' ? 1.2 : 1) *
    (1 + magnetRank * 0.06);

  const cooldownMultiplier =
    (characterId === 'echo' ? 0.8 : 1) * Math.max(0.58, 1 - capacitorRank * 0.07);
  const specialPowerMultiplier = 1 + capacitorRank * 0.1;
  const projectileSpeedMultiplier = characterId === 'zero' ? 1.2 : 1;
  const projectileRangeMultiplier = characterId === 'zero' ? 1.15 : 1;
  const eliteBossDamageMultiplier = characterId === 'morph' ? 1.25 : 1;
  const healOnKill = perk === 'blood_reaper' ? 4 : 0;
  const nuclearSpecialBlast = perk === 'nuclear_ghost' || perk === 'void_walker';

  const regenPerSecond = regenStacks * 2.0;
  const maxShield = shieldStacks * 28 + armorRank * 8;
  const baseMitigation = characterId === 'brute' ? 0.22 : characterId === 'unit09' ? 0.15 : 0;
  const damageMitigation = Math.min(0.68, baseMitigation + armorRank * 0.05);
  const explosiveBlastRatio = explosiveStacks > 0 ? 0.25 * explosiveStacks : 0;
  const magnetRadius = 72 + magnetRank * 24;
  const reserveBonusRatio = 1 + ammoRank * 0.18;

  return {
    maxHp,
    moveSpeed,
    damageMultiplier,
    reloadMultiplier,
    critChance,
    critMultiplier,
    fireRateMultiplier,
    knockbackMultiplier,
    ammoYieldMultiplier,
    scrapMultiplier,
    cooldownMultiplier,
    specialPowerMultiplier,
    projectileSpeedMultiplier,
    projectileRangeMultiplier,
    eliteBossDamageMultiplier,
    healOnKill,
    nuclearSpecialBlast,
    regenPerSecond,
    maxShield,
    explosiveBlastRatio,
    toxicBloodStacks: toxicStacks,
    cryoMasteryStacks,
    volatileBloodStacks,
    conductiveSkinStacks,
    toxicMetabolismStacks,
    nuclearResonanceStacks,
    damageMitigation,
    magnetRadius,
    reserveBonusRatio,
  };
}

export function calculateProjectileDamage(
  weaponId: WeaponId,
  rarity: WeaponRarity,
  damageMultiplier: number,
  critChance: number,
  critMultiplier: number,
  rngRoll: number = Math.random(),
  baseDamageOverride?: number,
): { damage: number; isCrit: boolean } {
  const base = (baseDamageOverride ?? WEAPONS[weaponId].damage) * RARITY_MULTIPLIERS[rarity].damage;
  const isCrit = critChance > 0 && rngRoll < critChance;
  const total = Math.round(base * damageMultiplier * (isCrit ? critMultiplier : 1));
  return { damage: Math.max(1, total), isCrit };
}

export function rollMutationChoices(
  currentMutations: Partial<Record<MutationId, number>>,
  count: number = 3,
  rng: () => number = Math.random,
): MutationDef[] {
  const eligible = MUTATION_LIST.filter((m) => {
    const stacks = currentMutations[m.id] ?? 0;
    if (stacks >= m.maxStacks) return false;
    if (m.incompatibleWith) {
      for (const other of m.incompatibleWith) {
        if ((currentMutations[other] ?? 0) > 0) return false;
      }
    }
    return true;
  });

  const pool = [...eligible];
  const chosen: MutationDef[] = [];
  while (chosen.length < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

export function rollWeaponRarity(
  wave: number,
  rng: () => number = Math.random,
): WeaponRarity {
  const r = rng();
  const bonus = Math.min(0.35, wave * 0.025);
  if (r < 0.02 + bonus * 0.18) return 'legendary';
  if (r < 0.08 + bonus * 0.35) return 'epic';
  if (r < 0.22 + bonus * 0.55) return 'rare';
  if (r < 0.48 + bonus * 0.55) return 'uncommon';
  return 'common';
}

export interface WaveConfig {
  wave: number;
  regionId: RegionId;
  enemyCount: number;
  spawnInterval: number;
  hpScale: number;
  speedScale: number;
  maxConcurrent: number;
  isBossWave: boolean;
  enemyPool: EnemyId[];
}

export function getRegionForWave(wave: number, mode: GameMode): RegionId {
  if (mode === 'campaign') {
    const regionIdx = Math.min(REGION_ORDER.length - 1, Math.floor((wave - 1) / 3));
    return REGION_ORDER[regionIdx];
  }
  // Survival & Endless rotate regions every 3 waves
  const idx = Math.floor((wave - 1) / 3) % REGION_ORDER.length;
  return REGION_ORDER[idx];
}

export function getWaveConfig(wave: number, mode: GameMode): WaveConfig {
  const regionId = getRegionForWave(wave, mode);
  const region = REGIONS[regionId];
  const isBossWave = wave % 3 === 0;

  const baseCount = mode === 'campaign' ? 7 + wave * 3 : 8 + wave * 3;
  const enemyCount = isBossWave ? Math.max(5, Math.floor(baseCount * 0.55)) : baseCount;
  const spawnInterval = Math.max(0.38, 1.45 - wave * 0.07);
  const hpScale = 1 + (wave - 1) * 0.14;
  const speedScale = Math.min(1.45, 1 + (wave - 1) * 0.025);
  const maxConcurrent = Math.min(26, 7 + Math.floor(wave * 1.4));

  return {
    wave,
    regionId,
    enemyCount,
    spawnInterval,
    hpScale,
    speedScale,
    maxConcurrent,
    isBossWave,
    enemyPool: region.enemyPool,
  };
}

export function getXpThreshold(level: number): number {
  return Math.round(55 + (level - 1) * 35 + Math.pow(level - 1, 1.35) * 14);
}

export interface MutationChargeResult {
  xp: number;
  level: number;
  xpToNext: number;
  gainedCharges: number;
}

export function advanceMutationCharge(
  currentXp: number,
  currentLevel: number,
  currentThreshold: number,
  amount: number,
): MutationChargeResult {
  let xp = Math.max(0, currentXp) + Math.max(0, amount);
  let level = Math.max(1, currentLevel);
  let xpToNext = Math.max(1, currentThreshold);
  let gainedCharges = 0;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    xpToNext = getXpThreshold(level);
    gainedCharges += 1;
  }

  return { xp, level, xpToNext, gainedCharges };
}

export interface EnemyScrapDropResult {
  amount: number;
  isRareBonus: boolean;
}

export function rollEnemyScrapDrop(
  def: Pick<EnemyDef, 'scrapMin' | 'scrapMax' | 'scrapDropChance'>,
  options?: { isMiniBoss?: boolean; rng?: () => number },
): EnemyScrapDropResult {
  const rng = options?.rng ?? Math.random;
  if (options?.isMiniBoss) {
    const base = 12 + Math.floor(rng() * 9); // 12–20 scrap for mini-boss
    const isRareBonus = rng() < 0.08;
    return {
      amount: base + (isRareBonus ? 4 + Math.floor(rng() * 3) : 0),
      isRareBonus,
    };
  }

  if (rng() >= def.scrapDropChance) {
    return { amount: 0, isRareBonus: false };
  }

  const min = Math.max(1, def.scrapMin);
  const max = Math.max(min, def.scrapMax);
  const base = min + Math.floor(rng() * (max - min + 1));
  const isRareBonus = rng() < 0.045;
  const bonus = isRareBonus ? 4 + Math.floor(rng() * 5) : 0;
  return { amount: base + bonus, isRareBonus };
}

export function rollBossScrapReward(
  def: Pick<BossDef, 'scrapMin' | 'scrapMax'>,
  rng: () => number = Math.random,
): number {
  const min = Math.max(1, def.scrapMin);
  const max = Math.max(min, def.scrapMax);
  return min + Math.floor(rng() * (max - min + 1));
}

export interface WaveScrapBonuses {
  noDamage?: boolean;
  efficientClear?: boolean;
  challengeCompleted?: boolean;
}

export interface WaveScrapBreakdown {
  base: number;
  noDamage: number;
  efficient: number;
  challenge: number;
  total: number;
}

export function calculateWaveScrapBreakdown(
  wave: number,
  scrapMultiplier = 1,
  bonuses: WaveScrapBonuses = {},
): WaveScrapBreakdown {
  const w = Math.max(1, wave);
  const base = Math.max(5, Math.round((6 + Math.min(14, w * 1.5)) * scrapMultiplier));
  const noDamage = bonuses.noDamage
    ? Math.round((8 + Math.min(12, w * 1.5)) * scrapMultiplier)
    : 0;
  const efficient = bonuses.efficientClear
    ? Math.round((6 + Math.min(8, w)) * scrapMultiplier)
    : 0;
  const challenge = bonuses.challengeCompleted
    ? Math.round((9 + Math.min(12, w * 1.5)) * scrapMultiplier)
    : 0;
  return {
    base,
    noDamage,
    efficient,
    challenge,
    total: base + noDamage + efficient + challenge,
  };
}

export function calculateWaveClearScrapBonus(
  wave: number,
  scrapMultiplier = 1,
  bonuses: WaveScrapBonuses = {},
): number {
  return calculateWaveScrapBreakdown(wave, scrapMultiplier, bonuses).total;
}

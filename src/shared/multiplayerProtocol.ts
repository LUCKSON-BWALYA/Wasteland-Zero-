import type {
  ArenaThemeId,
  BossId,
  CharacterId,
  EnemyId,
  GameMode,
  WeaponId,
  WeaponRarity,
} from '../game/types.ts';

export const MAX_ROOM_PLAYERS = 4;
export const ROOM_CODE_LENGTH = 4;

export const VALID_MODES: readonly GameMode[] = ['survival', 'campaign', 'endless'];
export const VALID_CHARACTERS: readonly CharacterId[] = [
  'raven',
  'vex',
  'toxin',
  'unit09',
  'nyx',
  'brute',
  'patch',
  'morph',
  'zero',
  'echo',
];
export const VALID_WEAPONS: readonly WeaponId[] = [
  'pistol',
  'revolver',
  'shotgun',
  'assault_rifle',
  'smg',
  'sniper_rifle',
  'rocket_launcher',
  'flamethrower',
  'plasma_rifle',
  'laser_shotgun',
  'tesla_cannon',
  'railgun',
  'cryo_blaster',
  'energy_cannon',
  'void_splitter',
  'chrono_carbine',
  'singularity_lance',
];

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'shoot'
  | 'reload'
  | 'hurt'
  | 'dash'
  | 'special'
  | 'death';

export type RoomStatus = 'lobby' | 'playing' | 'paused' | 'gameover' | 'victory';

export interface RoomPlayerState {
  id: string;
  name: string;
  characterId: CharacterId;
  variantId: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  animState: PlayerAnimState;
  weaponId: WeaponId;
  hp: number;
  maxHp: number;
  shield: number;
  down: boolean;
  kills: number;
  level: number;
  reviveProgress: number;
}

export interface RoomState {
  code: string;
  hostId: string;
  mode: GameMode;
  status: RoomStatus;
  seed: number;
  wave: number;
  regionId: ArenaThemeId;
  players: RoomPlayerState[];
  waitingMutationIds: string[];
}

export interface NetEnemyState {
  uid: number;
  defId: EnemyId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  facingLeft: boolean;
  isWindingUp: boolean;
  windupRatio: number;
  rallyTimer: number;
  slowTimer: number;
  slowKind: 'toxic' | 'cryo';
  attackAnim: boolean;
  hurtAnim: boolean;
}

export interface NetBossState {
  defId: BossId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  phase: number;
  pendingPattern: 'shockwave' | 'charge' | 'radial' | 'summon' | 'laser' | null;
  targetX: number;
  targetY: number;
  facingLeft: boolean;
}

export interface NetPickupState {
  id: number;
  kind: 'xp' | 'scrap' | 'medkit' | 'ammo' | 'weapon';
  x: number;
  y: number;
  value: number;
  weaponId?: WeaponId;
  rarity?: WeaponRarity;
}

export interface WorldSnapshotPayload {
  wave: number;
  regionId: ArenaThemeId;
  enemiesRemaining: number;
  portalActive: boolean;
  score: number;
  scrapEarned: number;
  kills: number;
  xp: number;
  xpToNext: number;
  level: number;
  elapsedSeconds: number;
  bannerText: string | null;
  enemies: NetEnemyState[];
  boss: NetBossState | null;
  pickups: NetPickupState[];
}

export interface ShotFiredPayload {
  playerId?: string;
  weaponId: WeaponId;
  x: number;
  y: number;
  aimAngle: number;
  damageMultiplier: number;
}

export interface SpecialUsedPayload {
  playerId?: string;
  characterId: CharacterId;
  x: number;
  y: number;
  aimAngle: number;
}

export interface EnemyHitClaimPayload {
  playerId?: string;
  enemyUid: number; // -1 for boss
  damage: number;
  isCrit: boolean;
  kbX: number;
  kbY: number;
  isToxic: boolean;
  isCryo: boolean;
}

export interface PropHitClaimPayload {
  x: number;
  y: number;
  damage: number;
}

export interface PickupCollectClaimPayload {
  playerId?: string;
  pickupId: number;
}

export interface PlayerRevivePayload {
  targetId: string;
  reviverId?: string;
}

export type ClientMessage =
  | {
      type: 'room:create';
      name: string;
      characterId: CharacterId;
      variantId: string;
      mode: GameMode;
    }
  | {
      type: 'room:join';
      code: string;
      name: string;
      characterId: CharacterId;
      variantId: string;
      reconnectToken?: string;
    }
  | { type: 'room:leave' }
  | {
      type: 'player:update_profile';
      name?: string;
      characterId?: CharacterId;
      variantId?: string;
      ready?: boolean;
      mode?: GameMode;
    }
  | { type: 'game:start' }
  | { type: 'game:restart' }
  | { type: 'game:pause'; paused: boolean }
  | {
      type: 'player:input';
      x: number;
      y: number;
      vx: number;
      vy: number;
      aimAngle: number;
      animState: PlayerAnimState;
      weaponId: WeaponId;
      hp: number;
      maxHp: number;
      shield: number;
      down: boolean;
      kills: number;
      level: number;
      reviveProgress: number;
    }
  | { type: 'shot:fired'; payload: ShotFiredPayload }
  | { type: 'special:used'; payload: SpecialUsedPayload }
  | { type: 'enemy:hit'; payload: EnemyHitClaimPayload }
  | { type: 'prop:hit'; payload: PropHitClaimPayload }
  | { type: 'pickup:collect'; payload: PickupCollectClaimPayload }
  | { type: 'player:revive'; payload: PlayerRevivePayload }
  | { type: 'player:mutation_lock'; pendingCount: number }
  | { type: 'player:mutation_done' }
  | { type: 'world:snapshot'; payload: WorldSnapshotPayload }
  | { type: 'run:ended'; victory: boolean; score: number; wave: number; kills: number; scrapEarned: number };

export type ServerMessage =
  | { type: 'session:welcome'; playerId: string; reconnectToken: string; room: RoomState }
  | { type: 'room:state'; room: RoomState }
  | { type: 'room:error'; message: string }
  | { type: 'game:started'; room: RoomState }
  | { type: 'game:restarted'; room: RoomState }
  | { type: 'game:paused'; paused: boolean }
  | { type: 'room:players_sync'; players: RoomPlayerState[] }
  | { type: 'shot:fired'; payload: ShotFiredPayload & { playerId: string } }
  | { type: 'special:used'; payload: SpecialUsedPayload & { playerId: string } }
  | { type: 'enemy:hit'; payload: EnemyHitClaimPayload & { playerId: string } }
  | { type: 'prop:hit'; payload: PropHitClaimPayload & { playerId: string } }
  | { type: 'pickup:collect'; payload: PickupCollectClaimPayload & { playerId: string } }
  | { type: 'player:revive'; payload: { targetId: string; reviverId: string } }
  | { type: 'wave:advance' }
  | { type: 'world:snapshot'; payload: WorldSnapshotPayload }
  | { type: 'run:ended'; victory: boolean; score: number; wave: number; kills: number; scrapEarned: number };

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Survivor';
  const cleaned = raw.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Survivor';
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidCharacterId(v: unknown): v is CharacterId {
  return typeof v === 'string' && (VALID_CHARACTERS as readonly string[]).includes(v);
}

export function isValidMode(v: unknown): v is GameMode {
  return typeof v === 'string' && (VALID_MODES as readonly string[]).includes(v);
}

export function isValidWeaponId(v: unknown): v is WeaponId {
  return typeof v === 'string' && (VALID_WEAPONS as readonly string[]).includes(v);
}

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function clampCoord(v: number, min = -200, max = 3000): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

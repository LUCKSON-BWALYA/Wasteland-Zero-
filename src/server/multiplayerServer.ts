import crypto from 'node:crypto';
import type { WebSocket, WebSocketServer } from 'ws';
import {
  clampCoord,
  isFiniteNumber,
  isValidCharacterId,
  isValidMode,
  isValidWeaponId,
  MAX_ROOM_PLAYERS,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  sanitizePlayerName,
  type ClientMessage,
  type PlayerAnimState,
  type RoomPlayerState,
  type RoomState,
  type ServerMessage,
} from '../shared/multiplayerProtocol.ts';

export interface SocketSender {
  sendJson(msg: ServerMessage): void;
  isOpen(): boolean;
}

interface InternalPlayer extends RoomPlayerState {
  reconnectToken: string;
  socket: SocketSender | null;
}

interface InternalRoom {
  code: string;
  hostId: string;
  mode: RoomState['mode'];
  status: RoomState['status'];
  seed: number;
  wave: number;
  regionId: RoomState['regionId'];
  players: Map<string, InternalPlayer>;
  waitingMutationIds: Set<string>;
  lastActiveAt: number;
}

interface SocketSession {
  roomCode: string | null;
  playerId: string | null;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_ANIMS = new Set<PlayerAnimState>([
  'idle',
  'walk',
  'run',
  'shoot',
  'reload',
  'hurt',
  'dash',
  'special',
  'death',
]);

export class MultiplayerRoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly sessions = new Map<SocketSender, SocketSession>();

  public getRoomSummary(rawCode: string): {
    exists: boolean;
    code: string;
    status?: RoomState['status'];
    playerCount?: number;
    maxPlayers?: number;
    mode?: RoomState['mode'];
  } {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return { exists: false, code };
    }
    return {
      exists: true,
      code: room.code,
      status: room.status,
      playerCount: room.players.size,
      maxPlayers: MAX_ROOM_PLAYERS,
      mode: room.mode,
    };
  }

  public registerSocket(socket: SocketSender): void {
    this.sessions.set(socket, { roomCode: null, playerId: null });
  }

  public handleDisconnect(socket: SocketSender): void {
    const session = this.sessions.get(socket);
    if (!session) return;
    this.sessions.delete(socket);
    if (!session.roomCode || !session.playerId) return;

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const player = room.players.get(session.playerId);
    if (!player) return;

    // If still in lobby, remove immediately so slot frees up; during run, mark disconnected so reconnect token can recover
    if (room.status === 'lobby') {
      room.players.delete(session.playerId);
    } else {
      player.connected = false;
      player.socket = null;
      room.waitingMutationIds.delete(player.id);
    }

    this.reconcileHostAndBroadcast(room);
  }

  public handleMessage(socket: SocketSender, raw: unknown): void {
    const session = this.sessions.get(socket);
    if (!session) return;
    if (!raw || typeof raw !== 'object') {
      socket.sendJson({ type: 'room:error', message: 'Invalid packet format.' });
      return;
    }

    const msg = raw as ClientMessage;
    switch (msg.type) {
      case 'room:create':
        this.onRoomCreate(socket, session, msg);
        return;
      case 'room:join':
        this.onRoomJoin(socket, session, msg);
        return;
      case 'room:leave':
        this.onRoomLeave(socket, session);
        return;
      case 'player:update_profile':
        this.onUpdateProfile(socket, session, msg);
        return;
      case 'game:start':
        this.onGameStart(socket, session, false);
        return;
      case 'game:restart':
        this.onGameStart(socket, session, true);
        return;
      case 'game:pause':
        this.onGamePause(socket, session, Boolean(msg.paused));
        return;
      case 'player:input':
        this.onPlayerInput(session, msg);
        return;
      case 'shot:fired':
        this.onShotFired(session, msg);
        return;
      case 'special:used':
        this.onSpecialUsed(session, msg);
        return;
      case 'enemy:hit':
        this.onEnemyHit(session, msg);
        return;
      case 'prop:hit':
        this.onPropHit(session, msg);
        return;
      case 'pickup:collect':
        this.onPickupCollect(session, msg);
        return;
      case 'player:revive':
        this.onPlayerRevive(session, msg);
        return;
      case 'player:mutation_lock':
        this.onMutationLock(session, msg.pendingCount);
        return;
      case 'player:mutation_done':
        this.onMutationDone(session);
        return;
      case 'world:snapshot':
        this.onWorldSnapshot(session, msg);
        return;
      case 'run:ended':
        this.onRunEnded(session, msg);
        return;
      default:
        socket.sendJson({ type: 'room:error', message: 'Unsupported message type.' });
    }
  }

  public pruneStaleRooms(maxIdleMs = 1000 * 60 * 30): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && now - room.lastActiveAt > maxIdleMs) {
        this.rooms.delete(code);
      } else if (room.players.size === 0 && now - room.lastActiveAt > 60_000) {
        this.rooms.delete(code);
      }
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 32; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(2).toString('hex').toUpperCase();
  }

  private serializeRoom(room: InternalRoom): RoomState {
    return {
      code: room.code,
      hostId: room.hostId,
      mode: room.mode,
      status: room.status,
      seed: room.seed,
      wave: room.wave,
      regionId: room.regionId,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        variantId: p.variantId,
        ready: p.ready,
        connected: p.connected,
        isHost: p.id === room.hostId,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        aimAngle: p.aimAngle,
        animState: p.animState,
        weaponId: p.weaponId,
        hp: p.hp,
        maxHp: p.maxHp,
        shield: p.shield,
        down: p.down,
        kills: p.kills,
        level: p.level,
        reviveProgress: p.reviveProgress,
      })),
      waitingMutationIds: Array.from(room.waitingMutationIds),
    };
  }

  private broadcast(room: InternalRoom, msg: ServerMessage, excludePlayerId?: string): void {
    for (const p of room.players.values()) {
      if (excludePlayerId && p.id === excludePlayerId) continue;
      if (p.connected && p.socket && p.socket.isOpen()) {
        p.socket.sendJson(msg);
      }
    }
  }

  private reconcileHostAndBroadcast(room: InternalRoom): void {
    room.lastActiveAt = Date.now();
    const connected = Array.from(room.players.values()).filter((p) => p.connected);
    if (connected.length === 0) {
      if (room.status === 'lobby' || room.players.size === 0) {
        this.rooms.delete(room.code);
      }
      return;
    }
    const currentHost = room.players.get(room.hostId);
    if (!currentHost || !currentHost.connected) {
      room.hostId = connected[0].id;
    }
    for (const p of room.players.values()) {
      p.isHost = p.id === room.hostId;
    }
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
  }

  private onRoomCreate(
    socket: SocketSender,
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'room:create' }>,
  ): void {
    this.detachFromCurrentRoom(session);

    const code = this.generateRoomCode();
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const reconnectToken = crypto.randomBytes(16).toString('hex');
    const characterId = isValidCharacterId(msg.characterId) ? msg.characterId : 'raven';
    const variantId =
      typeof msg.variantId === 'string' && msg.variantId.length > 0
        ? msg.variantId.slice(0, 48)
        : `${characterId}_standard`;
    const mode = isValidMode(msg.mode) ? msg.mode : 'survival';

    const hostPlayer: InternalPlayer = {
      id: playerId,
      name: sanitizePlayerName(msg.name),
      characterId,
      variantId,
      ready: true,
      connected: true,
      isHost: true,
      x: 748,
      y: 528,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      animState: 'idle',
      weaponId: 'revolver',
      hp: 110,
      maxHp: 110,
      shield: 0,
      down: false,
      kills: 0,
      level: 1,
      reviveProgress: 0,
      reconnectToken,
      socket,
    };

    const room: InternalRoom = {
      code,
      hostId: playerId,
      mode,
      status: 'lobby',
      seed: crypto.randomInt(100_000, 9_999_999),
      wave: 1,
      regionId: 'dustlands',
      players: new Map([[playerId, hostPlayer]]),
      waitingMutationIds: new Set(),
      lastActiveAt: Date.now(),
    };

    this.rooms.set(code, room);
    session.roomCode = code;
    session.playerId = playerId;

    socket.sendJson({
      type: 'session:welcome',
      playerId,
      reconnectToken,
      room: this.serializeRoom(room),
    });
  }

  private onRoomJoin(
    socket: SocketSender,
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'room:join' }>,
  ): void {
    const code = normalizeRoomCode(msg.code);
    const room = this.rooms.get(code);
    if (!room) {
      socket.sendJson({ type: 'room:error', message: `Squad room "${code || '?'}" not found.` });
      return;
    }

    // Check reconnect token first (idempotent rejoin without duplicating player)
    if (typeof msg.reconnectToken === 'string' && msg.reconnectToken.length > 0) {
      for (const existing of room.players.values()) {
        if (existing.reconnectToken === msg.reconnectToken) {
          this.detachFromCurrentRoom(session);
          existing.connected = true;
          existing.socket = socket;
          session.roomCode = room.code;
          session.playerId = existing.id;
          room.lastActiveAt = Date.now();
          const serialized = this.serializeRoom(room);
          socket.sendJson({
            type: 'session:welcome',
            playerId: existing.id,
            reconnectToken: existing.reconnectToken,
            room: serialized,
          });
          this.broadcast(room, { type: 'room:state', room: serialized }, existing.id);
          return;
        }
      }
    }

    if (room.players.size >= MAX_ROOM_PLAYERS) {
      socket.sendJson({ type: 'room:error', message: `Room ${code} is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS}).` });
      return;
    }
    if (room.status !== 'lobby') {
      socket.sendJson({ type: 'room:error', message: `Room ${code} is already deployed in combat.` });
      return;
    }

    this.detachFromCurrentRoom(session);

    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const reconnectToken = crypto.randomBytes(16).toString('hex');
    const characterId = isValidCharacterId(msg.characterId) ? msg.characterId : 'raven';
    const variantId =
      typeof msg.variantId === 'string' && msg.variantId.length > 0
        ? msg.variantId.slice(0, 48)
        : `${characterId}_standard`;

    let desiredName = sanitizePlayerName(msg.name);
    const existingNames = new Set(Array.from(room.players.values()).map((p) => p.name.toLowerCase()));
    if (existingNames.has(desiredName.toLowerCase())) {
      desiredName = `${desiredName.slice(0, 13)}#${room.players.size + 1}`;
    }

    const slotOffset = room.players.size;
    const player: InternalPlayer = {
      id: playerId,
      name: desiredName,
      characterId,
      variantId,
      ready: false,
      connected: true,
      isHost: false,
      x: 748 + (slotOffset % 2 === 0 ? -36 : 36),
      y: 528 + (slotOffset >= 2 ? 32 : -18),
      vx: 0,
      vy: 0,
      aimAngle: 0,
      animState: 'idle',
      weaponId: 'revolver',
      hp: 110,
      maxHp: 110,
      shield: 0,
      down: false,
      kills: 0,
      level: 1,
      reviveProgress: 0,
      reconnectToken,
      socket,
    };

    room.players.set(playerId, player);
    room.lastActiveAt = Date.now();
    session.roomCode = room.code;
    session.playerId = playerId;

    const serialized = this.serializeRoom(room);
    socket.sendJson({
      type: 'session:welcome',
      playerId,
      reconnectToken,
      room: serialized,
    });
    this.broadcast(room, { type: 'room:state', room: serialized }, playerId);
  }

  private detachFromCurrentRoom(session: SocketSession): void {
    if (!session.roomCode || !session.playerId) return;
    const room = this.rooms.get(session.roomCode);
    if (room) {
      room.players.delete(session.playerId);
      room.waitingMutationIds.delete(session.playerId);
      this.reconcileHostAndBroadcast(room);
    }
    session.roomCode = null;
    session.playerId = null;
  }

  private onRoomLeave(socket: SocketSender, session: SocketSession): void {
    this.detachFromCurrentRoom(session);
    socket.sendJson({ type: 'room:error', message: 'Left squad room.' });
  }

  private getSessionRoomAndPlayer(
    session: SocketSession,
  ): { room: InternalRoom; player: InternalPlayer } | null {
    if (!session.roomCode || !session.playerId) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    const player = room.players.get(session.playerId);
    if (!player) return null;
    return { room, player };
  }

  private onUpdateProfile(
    socket: SocketSender,
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'player:update_profile' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;

    if (msg.name !== undefined) {
      player.name = sanitizePlayerName(msg.name);
    }
    if (msg.characterId !== undefined && isValidCharacterId(msg.characterId)) {
      player.characterId = msg.characterId;
    }
    if (typeof msg.variantId === 'string' && msg.variantId.length > 0) {
      player.variantId = msg.variantId.slice(0, 48);
    }
    if (typeof msg.ready === 'boolean') {
      player.ready = player.isHost ? true : msg.ready;
    }
    if (msg.mode !== undefined && isValidMode(msg.mode)) {
      if (player.id !== room.hostId) {
        socket.sendJson({ type: 'room:error', message: 'Only the host can change deployment mode.' });
        return;
      }
      room.mode = msg.mode;
    }

    room.lastActiveAt = Date.now();
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
  }

  private onGameStart(socket: SocketSender, session: SocketSession, isRestart: boolean): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      socket.sendJson({ type: 'room:error', message: 'Only the squad host can launch deployment.' });
      return;
    }

    room.seed = crypto.randomInt(100_000, 9_999_999);
    room.status = 'playing';
    room.wave = 1;
    room.regionId = 'dustlands';
    room.waitingMutationIds.clear();
    room.lastActiveAt = Date.now();

    let idx = 0;
    for (const p of room.players.values()) {
      p.down = false;
      p.kills = 0;
      p.level = 1;
      p.reviveProgress = 0;
      p.x = 748 + (idx % 2 === 0 ? -36 : 36);
      p.y = 528 + (idx >= 2 ? 32 : -18);
      idx += 1;
    }

    const serialized = this.serializeRoom(room);
    this.broadcast(room, {
      type: isRestart ? 'game:restarted' : 'game:started',
      room: serialized,
    });
  }

  private onGamePause(socket: SocketSender, session: SocketSession, paused: boolean): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) {
      socket.sendJson({ type: 'room:error', message: 'Only the host can pause squad deployment.' });
      return;
    }
    if (room.status !== 'playing' && room.status !== 'paused') return;
    room.status = paused ? 'paused' : 'playing';
    room.lastActiveAt = Date.now();
    this.broadcast(room, { type: 'game:paused', paused });
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
  }

  private onPlayerInput(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'player:input' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;

    player.x = clampCoord(msg.x);
    player.y = clampCoord(msg.y);
    player.vx = clampCoord(msg.vx, -1800, 1800);
    player.vy = clampCoord(msg.vy, -1800, 1800);
    player.aimAngle = isFiniteNumber(msg.aimAngle) ? msg.aimAngle : player.aimAngle;
    player.animState = VALID_ANIMS.has(msg.animState) ? msg.animState : 'idle';
    if (isValidWeaponId(msg.weaponId)) {
      player.weaponId = msg.weaponId;
    }
    if (isFiniteNumber(msg.maxHp) && msg.maxHp > 0) {
      player.maxHp = Math.min(2000, Math.round(msg.maxHp));
    }
    if (isFiniteNumber(msg.hp)) {
      player.hp = Math.max(0, Math.min(player.maxHp, Math.round(msg.hp)));
    }
    if (isFiniteNumber(msg.shield)) {
      player.shield = Math.max(0, Math.min(500, Math.round(msg.shield)));
    }
    player.down = Boolean(msg.down);
    if (isFiniteNumber(msg.kills)) {
      player.kills = Math.max(0, Math.round(msg.kills));
    }
    if (isFiniteNumber(msg.level)) {
      player.level = Math.max(1, Math.round(msg.level));
    }
    if (isFiniteNumber(msg.reviveProgress)) {
      player.reviveProgress = Math.max(0, Math.min(1, msg.reviveProgress));
    }

    room.lastActiveAt = Date.now();
    const syncList = this.serializeRoom(room).players;
    this.broadcast(room, { type: 'room:players_sync', players: syncList });
  }

  private onShotFired(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'shot:fired' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload) return;
    const { room, player } = ctx;
    if (!isValidWeaponId(msg.payload.weaponId)) return;

    this.broadcast(
      room,
      {
        type: 'shot:fired',
        payload: {
          playerId: player.id,
          weaponId: msg.payload.weaponId,
          x: clampCoord(msg.payload.x),
          y: clampCoord(msg.payload.y),
          aimAngle: isFiniteNumber(msg.payload.aimAngle) ? msg.payload.aimAngle : 0,
          damageMultiplier: isFiniteNumber(msg.payload.damageMultiplier)
            ? Math.max(0.2, Math.min(8, msg.payload.damageMultiplier))
            : 1,
        },
      },
      player.id,
    );
  }

  private onSpecialUsed(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'special:used' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload) return;
    const { room, player } = ctx;
    if (!isValidCharacterId(msg.payload.characterId)) return;

    this.broadcast(
      room,
      {
        type: 'special:used',
        payload: {
          playerId: player.id,
          characterId: msg.payload.characterId,
          x: clampCoord(msg.payload.x),
          y: clampCoord(msg.payload.y),
          aimAngle: isFiniteNumber(msg.payload.aimAngle) ? msg.payload.aimAngle : 0,
        },
      },
      player.id,
    );
  }

  private onEnemyHit(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'enemy:hit' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload) return;
    const { room, player } = ctx;
    if (!isFiniteNumber(msg.payload.enemyUid) || !isFiniteNumber(msg.payload.damage)) return;

    const host = room.players.get(room.hostId);
    if (host && host.id !== player.id && host.connected && host.socket?.isOpen()) {
      host.socket.sendJson({
        type: 'enemy:hit',
        payload: {
          playerId: player.id,
          enemyUid: Math.round(msg.payload.enemyUid),
          damage: Math.max(1, Math.min(5000, Math.round(msg.payload.damage))),
          isCrit: Boolean(msg.payload.isCrit),
          kbX: clampCoord(msg.payload.kbX, -600, 600),
          kbY: clampCoord(msg.payload.kbY, -600, 600),
          isToxic: Boolean(msg.payload.isToxic),
          isCryo: Boolean(msg.payload.isCryo),
        },
      });
    }
  }

  private onPropHit(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'prop:hit' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload) return;
    const { room, player } = ctx;
    const host = room.players.get(room.hostId);
    if (host && host.id !== player.id && host.connected && host.socket?.isOpen()) {
      host.socket.sendJson({
        type: 'prop:hit',
        payload: {
          playerId: player.id,
          x: clampCoord(msg.payload.x),
          y: clampCoord(msg.payload.y),
          damage: isFiniteNumber(msg.payload.damage)
            ? Math.max(1, Math.min(1000, Math.round(msg.payload.damage)))
            : 15,
        },
      });
    }
  }

  private onPickupCollect(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'pickup:collect' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload || !isFiniteNumber(msg.payload.pickupId)) return;
    const { room, player } = ctx;
    const host = room.players.get(room.hostId);
    if (host && host.id !== player.id && host.connected && host.socket?.isOpen()) {
      host.socket.sendJson({
        type: 'pickup:collect',
        payload: {
          playerId: player.id,
          pickupId: Math.round(msg.payload.pickupId),
        },
      });
    }
  }

  private onPlayerRevive(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'player:revive' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload || typeof msg.payload.targetId !== 'string') return;
    const { room, player } = ctx;
    const target = room.players.get(msg.payload.targetId);
    if (!target) return;
    target.down = false;
    target.reviveProgress = 0;
    target.hp = Math.max(1, Math.round(target.maxHp * 0.45));
    this.broadcast(room, {
      type: 'player:revive',
      payload: { targetId: target.id, reviverId: player.id },
    });
  }

  private onMutationLock(session: SocketSession, pendingCount: number): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;
    if (pendingCount > 0) {
      room.waitingMutationIds.add(player.id);
    } else {
      room.waitingMutationIds.delete(player.id);
    }
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
  }

  private onMutationDone(session: SocketSession): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;
    room.waitingMutationIds.delete(player.id);
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
    if (room.waitingMutationIds.size === 0) {
      this.broadcast(room, { type: 'wave:advance' });
    }
  }

  private onWorldSnapshot(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'world:snapshot' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx || !msg.payload) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) return;

    room.wave = isFiniteNumber(msg.payload.wave) ? Math.max(1, Math.round(msg.payload.wave)) : room.wave;
    room.regionId = msg.payload.regionId;
    room.lastActiveAt = Date.now();
    this.broadcast(room, { type: 'world:snapshot', payload: msg.payload }, player.id);
  }

  private onRunEnded(
    session: SocketSession,
    msg: Extract<ClientMessage, { type: 'run:ended' }>,
  ): void {
    const ctx = this.getSessionRoomAndPlayer(session);
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.id !== room.hostId) return;

    room.status = msg.victory ? 'victory' : 'gameover';
    room.waitingMutationIds.clear();
    room.lastActiveAt = Date.now();
    this.broadcast(room, {
      type: 'run:ended',
      victory: Boolean(msg.victory),
      score: isFiniteNumber(msg.score) ? Math.max(0, Math.round(msg.score)) : 0,
      wave: isFiniteNumber(msg.wave) ? Math.max(1, Math.round(msg.wave)) : room.wave,
      kills: isFiniteNumber(msg.kills) ? Math.max(0, Math.round(msg.kills)) : 0,
      scrapEarned: isFiniteNumber(msg.scrapEarned) ? Math.max(0, Math.round(msg.scrapEarned)) : 0,
    });
    this.broadcast(room, { type: 'room:state', room: this.serializeRoom(room) });
  }
}

export function attachWebSocketServer(
  wss: WebSocketServer,
  manager = new MultiplayerRoomManager(),
): MultiplayerRoomManager {
  const pruneTimer = setInterval(() => manager.pruneStaleRooms(), 60_000);
  if (typeof pruneTimer.unref === 'function') pruneTimer.unref();

  wss.on('connection', (ws: WebSocket) => {
    const sender: SocketSender = {
      sendJson(msg: ServerMessage) {
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify(msg));
        }
      },
      isOpen() {
        return ws.readyState === ws.OPEN;
      },
    };

    manager.registerSocket(sender);

    ws.on('message', (data) => {
      try {
        const text = typeof data === 'string' ? data : data.toString('utf8');
        if (text.length > 64 * 1024) {
          sender.sendJson({ type: 'room:error', message: 'Message exceeds max payload limit.' });
          return;
        }
        const parsed = JSON.parse(text) as unknown;
        manager.handleMessage(sender, parsed);
      } catch {
        sender.sendJson({ type: 'room:error', message: 'Malformed JSON packet.' });
      }
    });

    ws.on('close', () => {
      manager.handleDisconnect(sender);
    });
    ws.on('error', () => {
      manager.handleDisconnect(sender);
    });
  });

  return manager;
}

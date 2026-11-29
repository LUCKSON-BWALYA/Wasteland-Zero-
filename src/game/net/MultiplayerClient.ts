import type {
  CharacterId,
  GameMode,
} from '../types';
import type {
  ClientMessage,
  RoomState,
  ServerMessage,
} from '../../shared/multiplayerProtocol';

export type ConnectionPhase = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface NetworkInfoResponse {
  port: number;
  protocol: string;
  lanIps: string[];
  lanUrls: string[];
}

export interface MultiplayerClientState {
  phase: ConnectionPhase;
  serverEndpoint: string;
  playerId: string | null;
  room: RoomState | null;
  error: string | null;
}

export function resolveWsUrl(customEndpoint?: string): string {
  const raw = (customEndpoint ?? '').trim();
  if (!raw) {
    if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  let normalized = raw;
  if (normalized.startsWith('https://')) {
    normalized = 'wss://' + normalized.slice('https://'.length);
  } else if (normalized.startsWith('http://')) {
    normalized = 'ws://' + normalized.slice('http://'.length);
  } else if (!normalized.startsWith('ws://') && !normalized.startsWith('wss://')) {
    normalized = `ws://${normalized}`;
  }
  normalized = normalized.replace(/\/+$/, '');
  if (!normalized.endsWith('/ws')) {
    normalized = `${normalized}/ws`;
  }
  return normalized;
}

export function resolveHttpBaseUrl(customEndpoint?: string): string {
  const raw = (customEndpoint ?? '').trim();
  if (!raw) {
    if (typeof window === 'undefined') return 'http://localhost:3000';
    return window.location.origin;
  }
  let normalized = raw;
  if (normalized.startsWith('wss://')) {
    normalized = 'https://' + normalized.slice('wss://'.length);
  } else if (normalized.startsWith('ws://')) {
    normalized = 'http://' + normalized.slice('ws://'.length);
  } else if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
    normalized = `http://${normalized}`;
  }
  return normalized.replace(/\/ws\/?$/, '').replace(/\/+$/, '');
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectToken: string | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private manualDisconnect = false;
  private pendingQueue: ClientMessage[] = [];

  private stateListeners = new Set<(state: MultiplayerClientState) => void>();
  private messageListeners = new Set<(msg: ServerMessage) => void>();

  private state: MultiplayerClientState = {
    phase: 'disconnected',
    serverEndpoint: '',
    playerId: null,
    room: null,
    error: null,
  };

  public getState(): MultiplayerClientState {
    return this.state;
  }

  public isHost(): boolean {
    return Boolean(this.state.room && this.state.playerId && this.state.room.hostId === this.state.playerId);
  }

  public isInActiveRoom(): boolean {
    return Boolean(this.state.room && this.state.playerId);
  }

  public subscribeState(fn: (s: MultiplayerClientState) => void): () => void {
    this.stateListeners.add(fn);
    fn(this.state);
    return () => this.stateListeners.delete(fn);
  }

  public subscribeMessages(fn: (msg: ServerMessage) => void): () => void {
    this.messageListeners.add(fn);
    return () => this.messageListeners.delete(fn);
  }

  private updateState(partial: Partial<MultiplayerClientState>): void {
    this.state = { ...this.state, ...partial };
    for (const fn of this.stateListeners) {
      fn(this.state);
    }
  }

  public async fetchNetworkInfo(customEndpoint?: string): Promise<NetworkInfoResponse | null> {
    try {
      const base = resolveHttpBaseUrl(customEndpoint ?? this.state.serverEndpoint);
      const res = await fetch(`${base}/api/network-info`, { cache: 'no-store' });
      if (!res.ok) return null;
      return (await res.json()) as NetworkInfoResponse;
    } catch {
      return null;
    }
  }

  public connect(customEndpoint?: string): Promise<void> {
    const endpoint = (customEndpoint ?? this.state.serverEndpoint).trim();
    const wsUrl = resolveWsUrl(endpoint);

    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.state.serverEndpoint === endpoint) {
      return Promise.resolve();
    }

    this.closeSocketOnly();
    this.manualDisconnect = false;
    this.updateState({ phase: 'connecting', serverEndpoint: endpoint, error: null });

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.reconnectAttempt = 0;
        this.updateState({ phase: 'connected', error: null });

        // Rejoin room seamlessly if we dropped mid-match
        if (this.state.room && this.reconnectToken) {
          const me = this.state.room.players.find((p) => p.id === this.state.playerId);
          this.sendRaw({
            type: 'room:join',
            code: this.state.room.code,
            name: me?.name ?? 'Survivor',
            characterId: me?.characterId ?? 'raven',
            variantId: me?.variantId ?? 'raven_standard',
            reconnectToken: this.reconnectToken,
          });
        }

        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const queued = this.pendingQueue.shift()!;
          ws.send(JSON.stringify(queued));
        }
        if (!settled) {
          settled = true;
          resolve();
        }
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          this.handleServerMessage(msg);
        } catch {
          // ignore malformed frames
        }
      });

      ws.addEventListener('close', () => {
        if (this.ws !== ws) return;
        this.ws = null;
        if (this.manualDisconnect) {
          this.updateState({ phase: 'disconnected' });
          return;
        }
        if (!settled) {
          settled = true;
          reject(new Error(`Unable to reach multiplayer server (${wsUrl}).`));
        }
        if (this.state.room && this.reconnectToken && this.reconnectAttempt < 5) {
          this.scheduleReconnect();
        } else {
          this.updateState({ phase: 'disconnected' });
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          settled = true;
          this.updateState({
            phase: 'disconnected',
            error: `Connection failed (${wsUrl}). Verify Wi-Fi host address.`,
          });
          reject(new Error(`WebSocket connection error (${wsUrl}).`));
        }
      });
    });
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectAttempt += 1;
    const delayMs = Math.min(4000, 450 * this.reconnectAttempt);
    this.updateState({ phase: 'reconnecting' });
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect(this.state.serverEndpoint).catch(() => {});
    }, delayMs);
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'session:welcome':
        this.reconnectToken = msg.reconnectToken;
        this.updateState({
          phase: 'connected',
          playerId: msg.playerId,
          room: msg.room,
          error: null,
        });
        break;
      case 'room:state':
      case 'game:started':
      case 'game:restarted':
        this.updateState({ room: msg.room, error: null });
        break;
      case 'room:players_sync':
        if (this.state.room) {
          this.updateState({
            room: {
              ...this.state.room,
              players: msg.players,
            },
          });
        }
        break;
      case 'room:error':
        this.updateState({ error: msg.message });
        break;
      default:
        break;
    }

    for (const fn of this.messageListeners) {
      fn(msg);
    }
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'player:input' && msg.type !== 'world:snapshot') {
      if (this.pendingQueue.length < 16) {
        this.pendingQueue.push(msg);
      }
    }
  }

  private sendRaw(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public async createRoom(opts: {
    endpoint?: string;
    name: string;
    characterId: CharacterId;
    variantId: string;
    mode: GameMode;
  }): Promise<void> {
    await this.connect(opts.endpoint);
    this.send({
      type: 'room:create',
      name: opts.name,
      characterId: opts.characterId,
      variantId: opts.variantId,
      mode: opts.mode,
    });
  }

  public async joinRoom(opts: {
    endpoint?: string;
    code: string;
    name: string;
    characterId: CharacterId;
    variantId: string;
  }): Promise<void> {
    await this.connect(opts.endpoint);
    this.send({
      type: 'room:join',
      code: opts.code,
      name: opts.name,
      characterId: opts.characterId,
      variantId: opts.variantId,
    });
  }

  public leaveRoom(): void {
    this.sendRaw({ type: 'room:leave' });
    this.reconnectToken = null;
    this.pendingQueue = [];
    this.updateState({ room: null, playerId: null, error: null });
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.reconnectToken = null;
    this.pendingQueue = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.closeSocketOnly();
    this.updateState({ phase: 'disconnected', room: null, playerId: null, error: null });
  }

  private closeSocketOnly(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

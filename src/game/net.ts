import {
  CombatSyncEvent,
  CoopWorldSync,
  HeroClassId,
  HeroSkinId,
  MultiplayerMode,
  RemotePlayerSync,
  RoomLobbyState,
  RoomPlayerInfo,
  RoomSummary,
} from './types';

export interface MultiplayerCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onRoomJoined?: (playerId: string, slot: 0 | 1, room: RoomLobbyState) => void;
  onRoomState?: (room: RoomLobbyState) => void;
  onCountdown?: (seconds: number) => void;
  onMatchStart?: (room: RoomLobbyState, seed: number) => void;
  onRemotePlayer?: (player: RemotePlayerSync) => void;
  onCombatEvent?: (fromId: string, event: CombatSyncEvent) => void;
  onHpSync?: (
    matchTime: number,
    players: Array<{ id: string; hp: number; maxHp: number; alive: boolean; score: number; kills: number }>
  ) => void;
  onPvpDamageTaken?: (damage: number, knockX: number, knockY: number, isCrit: boolean) => void;
  onCoopWorld?: (world: CoopWorldSync) => void;
  onCoopEnemyHit?: (
    enemyId: number,
    damage: number,
    knockAngle: number,
    knockForce: number,
    isCrit: boolean
  ) => void;
  onCoopRevived?: (hp: number) => void;
  onMatchOver?: (payload: {
    winnerId: string | null;
    winnerName: string;
    reason: string;
    matchTime: number;
    players: RoomPlayerInfo[];
  }) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private sseCid = '';
  private transport: 'none' | 'ws' | 'sse' = 'none';
  private connectingPromise: Promise<boolean> | null = null;
  private callbacks: MultiplayerCallbacks = {};
  public playerId = '';
  public slot: 0 | 1 = 0;
  public room: RoomLobbyState | null = null;
  public connected = false;

  setCallbacks(cbs: MultiplayerCallbacks) {
    this.callbacks = cbs;
  }

  private handleIncoming(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'sse_ready') {
      return;
    }
    if (type === 'room_joined') {
      this.playerId = String(msg.playerId || '');
      this.slot = msg.slot === 1 ? 1 : 0;
      this.room = msg.room as RoomLobbyState;
      this.callbacks.onRoomJoined?.(this.playerId, this.slot, this.room);
    } else if (type === 'room_state') {
      this.room = msg.room as RoomLobbyState;
      const me = this.room.players.find((p) => p.id === this.playerId);
      if (me) this.slot = me.slot;
      this.callbacks.onRoomState?.(this.room);
    } else if (type === 'countdown') {
      this.callbacks.onCountdown?.(Number(msg.countdown) || 0);
    } else if (type === 'match_start') {
      this.room = msg.room as RoomLobbyState;
      this.callbacks.onMatchStart?.(this.room, Number(msg.seed) || 1);
    } else if (type === 'remote_player') {
      this.callbacks.onRemotePlayer?.(msg.player as RemotePlayerSync);
    } else if (type === 'combat_event') {
      this.callbacks.onCombatEvent?.(String(msg.fromId || ''), msg.event as CombatSyncEvent);
    } else if (type === 'hp_sync') {
      this.callbacks.onHpSync?.(
        Number(msg.matchTime) || 0,
        msg.players as Array<{
          id: string;
          hp: number;
          maxHp: number;
          alive: boolean;
          score: number;
          kills: number;
        }>
      );
    } else if (type === 'pvp_damage_taken') {
      this.callbacks.onPvpDamageTaken?.(
        Number(msg.damage) || 0,
        Number(msg.knockX) || 0,
        Number(msg.knockY) || 0,
        Boolean(msg.isCrit)
      );
    } else if (type === 'coop_world') {
      this.callbacks.onCoopWorld?.(msg.world as CoopWorldSync);
    } else if (type === 'coop_enemy_hit') {
      this.callbacks.onCoopEnemyHit?.(
        Number(msg.enemyId),
        Number(msg.damage) || 0,
        Number(msg.knockAngle) || 0,
        Number(msg.knockForce) || 0,
        Boolean(msg.isCrit)
      );
    } else if (type === 'coop_revived') {
      this.callbacks.onCoopRevived?.(Number(msg.hp) || 50);
    } else if (type === 'match_over') {
      this.callbacks.onMatchOver?.({
        winnerId: (msg.winnerId as string | null) ?? null,
        winnerName: String(msg.winnerName || 'Draw'),
        reason: String(msg.reason || 'Match finished'),
        matchTime: Number(msg.matchTime) || 0,
        players: (msg.players as RoomPlayerInfo[]) ?? [],
      });
    } else if (type === 'room_error') {
      this.callbacks.onError?.(String(msg.message || 'Room error'));
    }
  }

  private tryWebSocket(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${proto}//${window.location.host}/ws`;
        const ws = new WebSocket(url);
        let settled = false;

        const timeout = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            try {
              ws.close();
            } catch {
              // ignore
            }
            resolve(false);
          }
        }, 1800);

        ws.onopen = () => {
          if (settled) {
            ws.close();
            return;
          }
          settled = true;
          window.clearTimeout(timeout);
          this.ws = ws;
          this.transport = 'ws';
          this.connected = true;
          this.callbacks.onConnectionChange?.(true);
          resolve(true);
        };

        ws.onclose = () => {
          if (this.ws === ws) {
            this.ws = null;
            this.transport = 'none';
            this.connected = false;
            this.callbacks.onConnectionChange?.(false);
          }
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(false);
          }
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            resolve(false);
          }
        };

        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
            this.handleIncoming(msg);
          } catch {
            // ignore malformed frame
          }
        };
      } catch {
        resolve(false);
      }
    });
  }

  private trySse(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const cid = `c_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
        const es = new EventSource(`/api/mp/events?cid=${encodeURIComponent(cid)}`);
        let settled = false;

        const timeout = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            es.close();
            resolve(false);
          }
        }, 3000);

        es.onmessage = (ev) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          } catch {
            return;
          }
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            this.sse = es;
            this.sseCid = cid;
            this.transport = 'sse';
            this.connected = true;
            this.callbacks.onConnectionChange?.(true);
            resolve(true);
          }
          this.handleIncoming(msg);
        };

        es.onerror = () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            es.close();
            resolve(false);
          } else if (this.sse === es && es.readyState === EventSource.CLOSED) {
            this.sse = null;
            this.transport = 'none';
            this.connected = false;
            this.callbacks.onConnectionChange?.(false);
          }
        };
      } catch {
        resolve(false);
      }
    });
  }

  async connect(): Promise<boolean> {
    if (this.connected && (this.ws?.readyState === WebSocket.OPEN || this.sse?.readyState === EventSource.OPEN)) {
      return true;
    }
    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.connectingPromise = (async () => {
      // Check if backend arena API exists on this host first
      try {
        const health = await fetch('/api/health');
        const ctype = health.headers.get('content-type') || '';
        const data = ctype.includes('application/json') ? ((await health.json()) as { ok?: boolean }) : null;
        if (!health.ok || !data?.ok) {
          this.connected = false;
          this.callbacks.onConnectionChange?.(false);
          return false;
        }
      } catch {
        this.connected = false;
        this.callbacks.onConnectionChange?.(false);
        return false;
      }

      const wsOk = await this.tryWebSocket();
      if (wsOk) return true;

      const sseOk = await this.trySse();
      return sseOk;
    })();

    try {
      return await this.connectingPromise;
    } finally {
      this.connectingPromise = null;
    }
  }

  private send(payload: Record<string, unknown>) {
    if (this.transport === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }
    if (this.transport === 'sse' && this.sseCid) {
      void fetch('/api/mp/msg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cid: this.sseCid, ...payload }),
      })
        .then(async (res) => {
          if (res.status === 404) {
            // Reconnect SSE if server restarted
            this.sse?.close();
            this.sse = null;
            this.connected = false;
            this.transport = 'none';
            await this.connect();
          }
        })
        .catch(() => {});
    }
  }

  async createRoom(opts: {
    name: string;
    heroClass: HeroClassId;
    heroSkin: HeroSkinId;
    mode: MultiplayerMode;
    mapTheme: number;
    isPublic: boolean;
  }) {
    const ok = await this.connect();
    if (!ok) {
      this.callbacks.onError?.(
        'Multiplayer server is not reachable on this host. Open the AI Studio / Node server URL to host 1v1 or Co-op rooms.'
      );
      return;
    }
    this.send({ type: 'create_room', ...opts });
  }

  async joinRoom(opts: { code: string; name: string; heroClass: HeroClassId; heroSkin: HeroSkinId }) {
    const ok = await this.connect();
    if (!ok) {
      this.callbacks.onError?.(
        'Multiplayer server is not reachable on this host. Open the AI Studio / Node server URL to join rooms.'
      );
      return;
    }
    this.send({ type: 'join_room', ...opts });
  }

  leaveRoom() {
    this.send({ type: 'leave_room' });
    this.room = null;
  }

  updateProfile(opts: { name: string; heroClass: HeroClassId; heroSkin: HeroSkinId }) {
    this.send({ type: 'update_profile', ...opts });
  }

  toggleReady() {
    this.send({ type: 'toggle_ready' });
  }

  startMatch() {
    this.send({ type: 'start_match' });
  }

  requestRematch() {
    this.send({ type: 'rematch' });
  }

  sendPlayerState(state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    aimAngle: number;
    animState: string;
    animTime: number;
    hp: number;
    kills: number;
  }) {
    this.send({ type: 'player_state', ...state });
  }

  sendCombatEvent(event: CombatSyncEvent) {
    this.send({ type: 'combat_event', event });
  }

  sendDashInvuln() {
    this.send({ type: 'dash_invuln' });
  }

  sendPvpHit(damage: number, knockX: number, knockY: number, isCrit: boolean) {
    this.send({ type: 'pvp_hit', damage, knockX, knockY, isCrit });
  }

  sendSelfHeal(amount: number) {
    this.send({ type: 'self_heal', amount });
  }

  sendCoopWorld(world: CoopWorldSync) {
    this.send({ type: 'coop_world', world });
  }

  sendCoopEnemyHit(enemyId: number, damage: number, knockAngle: number, knockForce: number, isCrit: boolean) {
    this.send({ type: 'coop_enemy_hit', enemyId, damage, knockAngle, knockForce, isCrit });
  }

  sendCoopRevive() {
    this.send({ type: 'coop_revive' });
  }

  sendCoopDown() {
    this.send({ type: 'coop_player_down' });
  }

  disconnect() {
    this.leaveRoom();
    this.ws?.close();
    this.ws = null;
    this.sse?.close();
    this.sse = null;
    this.transport = 'none';
    this.connected = false;
  }
}

export async function fetchOpenRooms(): Promise<RoomSummary[]> {
  try {
    const res = await fetch('/api/rooms');
    if (!res.ok) return [];
    const data = (await res.json()) as { rooms?: RoomSummary[] };
    return data.rooms ?? [];
  } catch {
    return [];
  }
}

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
  private callbacks: MultiplayerCallbacks = {};
  public playerId = '';
  public slot: 0 | 1 = 0;
  public room: RoomLobbyState | null = null;
  public connected = false;

  setCallbacks(cbs: MultiplayerCallbacks) {
    this.callbacks = cbs;
  }

  connect(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve) => {
        const timer = window.setTimeout(() => resolve(this.connected), 2500);
        const orig = this.callbacks.onConnectionChange;
        this.callbacks.onConnectionChange = (ok) => {
          window.clearTimeout(timer);
          orig?.(ok);
          this.callbacks.onConnectionChange = orig;
          resolve(ok);
        };
      });
    }

    return new Promise((resolve) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      }, 3000);

      ws.onopen = () => {
        this.connected = true;
        this.callbacks.onConnectionChange?.(true);
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(true);
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.callbacks.onConnectionChange?.(false);
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(false);
        }
      };

      ws.onerror = () => {
        this.connected = false;
        this.callbacks.onError?.('Multiplayer server unavailable on this host.');
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(false);
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(msg.type || '');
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
      };
    });
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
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
      this.callbacks.onError?.('Could not connect to multiplayer server.');
      return;
    }
    this.send({ type: 'create_room', ...opts });
  }

  async joinRoom(opts: { code: string; name: string; heroClass: HeroClassId; heroSkin: HeroSkinId }) {
    const ok = await this.connect();
    if (!ok) {
      this.callbacks.onError?.('Could not connect to multiplayer server.');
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

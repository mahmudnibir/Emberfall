import {
  auth,
  computeMpMatchHp,
  createMpRoomDoc,
  deleteMpRoomDoc,
  joinMpRoomDoc,
  leaveMpRoomAsGuest,
  listPublicMpRooms,
  mpDocToLobbyState,
  MpRoomDoc,
  subscribeMpRoom,
  updateMpRoomGuest,
  updateMpRoomHost,
} from '../firebase';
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

export type MultiplayerBackendKind = 'none' | 'server' | 'cloud_p2p';

export interface MultiplayerCallbacks {
  onConnectionChange?: (connected: boolean, backend?: MultiplayerBackendKind) => void;
  onRoomJoined?: (playerId: string, slot: number, room: RoomLobbyState) => void;
  onRoomState?: (room: RoomLobbyState | null) => void;
  onCountdown?: (seconds: number) => void;
  onMatchStart?: (room: RoomLobbyState, seed: number) => void;
  onRemotePlayer?: (player: RemotePlayerSync) => void;
  onCombatEvent?: (fromId: string, event: CombatSyncEvent) => void;
  onHpSync?: (
    matchTime: number,
    players: Array<{
      id: string;
      hp: number;
      maxHp: number;
      alive: boolean;
      downed?: boolean;
      bleedout?: number;
      eliminated?: boolean;
      score: number;
      kills: number;
    }>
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
  onCoopPlayerDown?: (playerId: string, bleedout: number) => void;
  onCoopEliminated?: (playerId: string) => void;
  onCoopRevived?: (hp: number) => void;
  onRoundOver?: (payload: {
    roundNumber: number;
    winnerTeam: 'blue' | 'red' | null;
    winnerName: string;
    reason: string;
    blueWins: number;
    redWins: number;
    roundsToWin: number;
    nextRoundIn: number;
  }) => void;
  onRoundStart?: (payload: {
    roundNumber: number;
    blueWins: number;
    redWins: number;
    roundsToWin: number;
    players: RoomPlayerInfo[];
  }) => void;
  onMatchOver?: (payload: {
    winnerId: string | null;
    winnerName: string;
    reason: string;
    matchTime: number;
    blueWins?: number;
    redWins?: number;
    roundsToWin?: number;
    players: RoomPlayerInfo[];
  }) => void;
  onError?: (message: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function formatRoomErr(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      const inner = parsed.error ?? msg;
      if (inner.toLowerCase().includes('permission') || inner.toLowerCase().includes('insufficient')) {
        return 'Room unavailable, already full, or Firestore rules need publishing in Firebase Console.';
      }
      return inner;
    } catch {
      return msg;
    }
  }
  return msg;
}

interface HostAuthPlayer extends RoomPlayerInfo {
  lastHitSentAt: number;
  lastHealAt: number;
  lastStormAt: number;
  invulnUntil: number;
}

let cachedServerBackendAvailable: boolean | null = null;

async function detectServerBackend(): Promise<boolean> {
  try {
    const health = await fetch('/api/health');
    const ctype = health.headers.get('content-type') || '';
    const data = ctype.includes('application/json') ? ((await health.json()) as { ok?: boolean }) : null;
    cachedServerBackendAvailable = Boolean(health.ok && data?.ok);
  } catch {
    cachedServerBackendAvailable = false;
  }
  return cachedServerBackendAvailable;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private sseCid = '';
  private transport: 'none' | 'ws' | 'sse' | 'firebase_p2p' = 'none';
  private connectingPromise: Promise<boolean> | null = null;
  private callbacks: MultiplayerCallbacks = {};
  public backend: MultiplayerBackendKind = 'none';
  public playerId = '';
  public slot = 0;
  public room: RoomLobbyState | null = null;
  public connected = false;

  // Cloud P2P (Firestore signaling + WebRTC DataChannel) state
  private unsubRoom: (() => void) | null = null;
  private p2pDoc: MpRoomDoc | null = null;
  private lastP2pStatus: MpRoomDoc['status'] | '' = '';
  private hadGuestInRoom = false;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private remoteDescSet = false;
  private appliedOfferSdp = '';
  private appliedAnswerSdp = '';
  private addedRemoteIce = new Set<string>();
  private queuedRemoteIce: string[] = [];
  private localIceList: string[] = [];
  private iceFlushTimer: number | null = null;
  private countdownTimers: number[] = [];
  private matchTickInterval: number | null = null;
  private matchTime = 0;
  private hostPlayers: HostAuthPlayer[] = [];
  private guestRemoteProfile: RoomPlayerInfo | null = null;
  private p2pRoundsToWin = 3;
  private p2pRoundNumber = 1;
  private p2pBlueWins = 0;
  private p2pRedWins = 0;
  private p2pRoundBreakTimer = 0;

  setCallbacks(cbs: MultiplayerCallbacks) {
    this.callbacks = cbs;
  }

  syncAuthState() {
    if (this.transport === 'firebase_p2p') {
      const ok = Boolean(auth.currentUser);
      this.connected = ok;
      this.backend = 'cloud_p2p';
      this.callbacks.onConnectionChange?.(ok, 'cloud_p2p');
    }
  }

  private handleIncoming(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'sse_ready') {
      return;
    }
    if (type === 'room_joined') {
      this.playerId = String(msg.playerId || '');
      this.slot = Math.max(0, Number(msg.slot) || 0);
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
          downed?: boolean;
          bleedout?: number;
          eliminated?: boolean;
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
    } else if (type === 'coop_player_down') {
      this.callbacks.onCoopPlayerDown?.(String(msg.playerId || ''), Number(msg.bleedout) || 3);
    } else if (type === 'coop_eliminated') {
      this.callbacks.onCoopEliminated?.(String(msg.playerId || ''));
    } else if (type === 'coop_revived') {
      this.callbacks.onCoopRevived?.(Number(msg.hp) || 50);
    } else if (type === 'round_over') {
      this.callbacks.onRoundOver?.({
        roundNumber: Number(msg.roundNumber) || 1,
        winnerTeam: msg.winnerTeam === 'blue' || msg.winnerTeam === 'red' ? msg.winnerTeam : null,
        winnerName: String(msg.winnerName || 'Draw'),
        reason: String(msg.reason || 'Round complete'),
        blueWins: Number(msg.blueWins) || 0,
        redWins: Number(msg.redWins) || 0,
        roundsToWin: Number(msg.roundsToWin) || 3,
        nextRoundIn: Number(msg.nextRoundIn) || 3,
      });
    } else if (type === 'round_start') {
      this.callbacks.onRoundStart?.({
        roundNumber: Number(msg.roundNumber) || 1,
        blueWins: Number(msg.blueWins) || 0,
        redWins: Number(msg.redWins) || 0,
        roundsToWin: Number(msg.roundsToWin) || 3,
        players: (msg.players as RoomPlayerInfo[]) ?? [],
      });
    } else if (type === 'match_over') {
      this.callbacks.onMatchOver?.({
        winnerId: (msg.winnerId as string | null) ?? null,
        winnerName: String(msg.winnerName || 'Draw'),
        reason: String(msg.reason || 'Match finished'),
        matchTime: Number(msg.matchTime) || 0,
        blueWins: typeof msg.blueWins === 'number' ? msg.blueWins : undefined,
        redWins: typeof msg.redWins === 'number' ? msg.redWins : undefined,
        roundsToWin: typeof msg.roundsToWin === 'number' ? msg.roundsToWin : undefined,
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
          this.backend = 'server';
          this.connected = true;
          this.callbacks.onConnectionChange?.(true, 'server');
          resolve(true);
        };

        ws.onclose = () => {
          if (this.ws === ws) {
            this.ws = null;
            this.transport = 'none';
            this.backend = 'none';
            this.connected = false;
            this.callbacks.onConnectionChange?.(false, 'none');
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
            this.backend = 'server';
            this.connected = true;
            this.callbacks.onConnectionChange?.(true, 'server');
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
            this.backend = 'none';
            this.connected = false;
            this.callbacks.onConnectionChange?.(false, 'none');
          }
        };
      } catch {
        resolve(false);
      }
    });
  }

  async connect(): Promise<boolean> {
    if (this.transport === 'ws' && this.ws?.readyState === WebSocket.OPEN) return true;
    if (this.transport === 'sse' && this.sse?.readyState === EventSource.OPEN) return true;
    if (this.transport === 'firebase_p2p') {
      const ok = Boolean(auth.currentUser);
      this.connected = ok;
      this.backend = 'cloud_p2p';
      this.callbacks.onConnectionChange?.(ok, 'cloud_p2p');
      return ok;
    }
    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.connectingPromise = (async () => {
      const hasServer = await detectServerBackend();
      if (hasServer) {
        const wsOk = await this.tryWebSocket();
        if (wsOk) return true;

        const sseOk = await this.trySse();
        if (sseOk) return true;
      }

      // Static hosting (Vercel / GitHub Pages): switch to Firebase + WebRTC Cloud P2P
      this.transport = 'firebase_p2p';
      this.backend = 'cloud_p2p';
      const ok = Boolean(auth.currentUser);
      this.connected = ok;
      this.callbacks.onConnectionChange?.(ok, 'cloud_p2p');
      return ok;
    })();

    try {
      return await this.connectingPromise;
    } finally {
      this.connectingPromise = null;
    }
  }

  // ---------- Cloud P2P WebRTC & Room Lifecycle ----------

  private clearCountdownTimers() {
    for (const id of this.countdownTimers) window.clearTimeout(id);
    this.countdownTimers = [];
  }

  private stopMatchLoop() {
    if (this.matchTickInterval !== null) {
      window.clearInterval(this.matchTickInterval);
      this.matchTickInterval = null;
    }
  }

  private closePeerConnection() {
    if (this.iceFlushTimer !== null) {
      window.clearTimeout(this.iceFlushTimer);
      this.iceFlushTimer = null;
    }
    try {
      this.dc?.close();
    } catch {
      // ignore
    }
    try {
      this.pc?.close();
    } catch {
      // ignore
    }
    this.dc = null;
    this.pc = null;
    this.remoteDescSet = false;
    this.appliedOfferSdp = '';
    this.appliedAnswerSdp = '';
    this.addedRemoteIce.clear();
    this.queuedRemoteIce = [];
    this.localIceList = [];
  }

  private cleanupP2pSession() {
    this.clearCountdownTimers();
    this.stopMatchLoop();
    this.closePeerConnection();
    if (this.unsubRoom) {
      this.unsubRoom();
      this.unsubRoom = null;
    }
    this.p2pDoc = null;
    this.lastP2pStatus = '';
    this.hadGuestInRoom = false;
    this.hostPlayers = [];
    this.guestRemoteProfile = null;
  }

  private encodeIceCandidate(cand: RTCIceCandidate): string {
    return `${cand.sdpMid ?? '0'}|${cand.sdpMLineIndex ?? 0}|${cand.candidate}`;
  }

  private decodeIceCandidate(raw: string): RTCIceCandidateInit | null {
    const first = raw.indexOf('|');
    const second = first >= 0 ? raw.indexOf('|', first + 1) : -1;
    if (first < 0 || second < 0) return null;
    const sdpMid = raw.slice(0, first) || '0';
    const sdpMLineIndex = Number(raw.slice(first + 1, second)) || 0;
    const candidate = raw.slice(second + 1);
    if (!candidate) return null;
    return { candidate, sdpMid, sdpMLineIndex };
  }

  private queueLocalIce(code: string, isHost: boolean, cand: RTCIceCandidate) {
    if (!cand.candidate || this.localIceList.length >= 24) return;
    const packed = this.encodeIceCandidate(cand);
    if (packed.length > 512 || this.localIceList.includes(packed)) return;
    this.localIceList.push(packed);

    if (this.iceFlushTimer !== null) {
      window.clearTimeout(this.iceFlushTimer);
    }
    this.iceFlushTimer = window.setTimeout(() => {
      this.iceFlushTimer = null;
      const batch = [...this.localIceList];
      if (isHost) {
        void updateMpRoomHost(code, { hostIce: batch }).catch(() => {});
      } else {
        void updateMpRoomGuest(code, { guestIce: batch }).catch(() => {});
      }
    }, 180);
  }

  private async addRemoteIceStrings(list: string[]) {
    for (const raw of list) {
      if (!raw || this.addedRemoteIce.has(raw)) continue;
      this.addedRemoteIce.add(raw);
      if (!this.pc || !this.remoteDescSet) {
        this.queuedRemoteIce.push(raw);
        continue;
      }
      const init = this.decodeIceCandidate(raw);
      if (init) {
        try {
          await this.pc.addIceCandidate(init);
        } catch {
          // ignore transient ICE candidate errors
        }
      }
    }
  }

  private async flushQueuedRemoteIce() {
    if (!this.pc || !this.remoteDescSet) return;
    const pending = [...this.queuedRemoteIce];
    this.queuedRemoteIce = [];
    for (const raw of pending) {
      const init = this.decodeIceCandidate(raw);
      if (init) {
        try {
          await this.pc.addIceCandidate(init);
        } catch {
          // ignore
        }
      }
    }
  }

  private attachDataChannel(dc: RTCDataChannel) {
    this.dc = dc;
    dc.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (this.slot === 0) {
        this.handleHostDataChannelMessage(msg);
      } else {
        this.handleGuestDataChannelMessage(msg);
      }
    };
  }

  private sendPeerFrame(payload: Record<string, unknown>) {
    if (this.dc && this.dc.readyState === 'open') {
      try {
        this.dc.send(JSON.stringify(payload));
      } catch {
        // ignore dropped frame
      }
    }
  }

  private async startWebRtcHost(code: string) {
    this.closePeerConnection();
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    this.localIceList = [];

    const dc = pc.createDataChannel('emberfall', { ordered: true });
    this.attachDataChannel(dc);

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.queueLocalIce(code, true, ev.candidate);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        pc.restartIce?.();
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const sdp = offer.sdp || '';
      await updateMpRoomHost(code, { offerSdp: sdp, hostIce: [] });
    } catch (err) {
      this.callbacks.onError?.(`WebRTC host handshake error: ${formatRoomErr(err)}`);
    }
  }

  private async handleWebRtcOffer(code: string, offerSdp: string) {
    if (!offerSdp || this.appliedOfferSdp === offerSdp) return;
    this.appliedOfferSdp = offerSdp;
    this.closePeerConnection();
    this.appliedOfferSdp = offerSdp;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    this.localIceList = [];

    pc.ondatachannel = (ev) => {
      this.attachDataChannel(ev.channel);
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.queueLocalIce(code, false, ev.candidate);
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        pc.restartIce?.();
      }
    };

    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
      this.remoteDescSet = true;
      await this.flushQueuedRemoteIce();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateMpRoomGuest(code, { answerSdp: answer.sdp || '', guestIce: [] });
    } catch (err) {
      this.callbacks.onError?.(`WebRTC join handshake error: ${formatRoomErr(err)}`);
    }
  }

  private initHostMatchState(room: RoomLobbyState) {
    this.matchTime = 0;
    this.p2pRoundNumber = 1;
    this.p2pBlueWins = 0;
    this.p2pRedWins = 0;
    this.p2pRoundBreakTimer = 0;
    this.hostPlayers = room.players.map((p) => {
      const maxHp = computeMpMatchHp(p.heroClass, room.mode);
      return {
        ...p,
        team: p.slot === 0 ? 'blue' : 'red',
        hp: maxHp,
        maxHp,
        alive: true,
        kills: 0,
        score: 0,
        lastHitSentAt: 0,
        lastHealAt: 0,
        lastStormAt: 0,
        invulnUntil: 0,
      };
    });

    this.stopMatchLoop();
    this.matchTickInterval = window.setInterval(() => {
      if (!this.p2pDoc || this.p2pDoc.status !== 'playing') return;
      if (this.p2pRoundBreakTimer > 0) {
        this.p2pRoundBreakTimer = Math.max(0, this.p2pRoundBreakTimer - 0.05);
        if (this.p2pRoundBreakTimer <= 0) {
          this.p2pRoundNumber += 1;
          for (const hp of this.hostPlayers) {
            const maxHp = computeMpMatchHp(hp.heroClass, this.p2pDoc.mode);
            hp.maxHp = maxHp;
            hp.hp = maxHp;
            hp.alive = true;
            hp.invulnUntil = Date.now() + 900;
          }
          const startMsg = {
            type: 'round_start',
            roundNumber: this.p2pRoundNumber,
            blueWins: this.p2pBlueWins,
            redWins: this.p2pRedWins,
            roundsToWin: this.p2pRoundsToWin,
            players: this.hostPlayers.map((hp) => ({ ...hp })),
          };
          this.sendPeerFrame(startMsg);
          this.handleIncoming(startMsg);
          this.broadcastHostHpSync();
        }
        return;
      }
      this.matchTime += 0.05;
      if (this.p2pDoc.mode === 'duel_1v1' && this.matchTime >= 150) {
        const [p1, p2] = this.hostPlayers;
        if (p1 && p2) {
          const r1 = p1.hp / Math.max(1, p1.maxHp);
          const r2 = p2.hp / Math.max(1, p2.maxHp);
          if (Math.abs(r1 - r2) < 0.001) {
            this.handleHostRoundWin(null, 'Draw', 'Time up — draw!');
          } else {
            const win = r1 > r2 ? p1 : p2;
            this.handleHostRoundWin(win.slot === 0 ? 'blue' : 'red', win.name, `${win.name} led on HP!`);
          }
        }
      }
    }, 50);
  }

  private handleHostRoundWin(winnerTeam: 'blue' | 'red' | null, winnerName: string, reason: string) {
    if (!this.p2pDoc || this.p2pRoundBreakTimer > 0) return;
    if (winnerTeam === 'blue') this.p2pBlueWins += 1;
    if (winnerTeam === 'red') this.p2pRedWins += 1;
    const target = this.p2pRoundsToWin;
    if (this.p2pBlueWins >= target || this.p2pRedWins >= target) {
      const winSide = this.p2pBlueWins >= target ? 'blue' : 'red';
      const winP = this.hostPlayers.find((p) => (p.slot === 0 ? 'blue' : 'red') === winSide);
      void this.finishHostMatch(
        winP?.id ?? null,
        winP?.name ?? winnerName,
        `${winP?.name ?? winnerName} won ${this.p2pBlueWins}-${this.p2pRedWins} (First to ${target})!`
      );
      return;
    }
    this.p2pRoundBreakTimer = 3.0;
    const overMsg = {
      type: 'round_over',
      roundNumber: this.p2pRoundNumber,
      winnerTeam,
      winnerName,
      reason,
      blueWins: this.p2pBlueWins,
      redWins: this.p2pRedWins,
      roundsToWin: target,
      nextRoundIn: 3.0,
    };
    this.sendPeerFrame(overMsg);
    this.handleIncoming(overMsg);
    this.broadcastHostHpSync();
  }

  private broadcastHostHpSync() {
    const players = this.hostPlayers.map((p) => ({
      id: p.id,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
      score: p.score,
      kills: p.kills,
    }));
    const msg = { type: 'hp_sync', matchTime: Math.round(this.matchTime), players };
    this.sendPeerFrame(msg);
    this.handleIncoming(msg);
  }

  private async finishHostMatch(winnerId: string | null, winnerName: string | null, reason: string) {
    if (!this.p2pDoc || this.p2pDoc.status === 'ended') return;
    this.stopMatchLoop();
    const cleanPlayers: RoomPlayerInfo[] = this.hostPlayers.map((p) => ({
      id: p.id,
      slot: p.slot,
      name: p.name,
      heroClass: p.heroClass,
      heroSkin: p.heroSkin,
      ready: false,
      hp: p.hp,
      maxHp: p.maxHp,
      kills: p.kills,
      score: p.score,
      alive: p.alive,
    }));

    const overPayload = {
      type: 'match_over',
      winnerId,
      winnerName: winnerName ?? 'Draw',
      reason,
      matchTime: Math.round(this.matchTime),
      blueWins: this.p2pBlueWins,
      redWins: this.p2pRedWins,
      roundsToWin: this.p2pRoundsToWin,
      players: cleanPlayers,
    };

    this.p2pDoc = {
      ...this.p2pDoc,
      status: 'ended',
      winnerId: winnerId ?? '',
      winnerName: winnerName ?? 'Draw',
      reason,
    };
    this.lastP2pStatus = 'ended';

    this.sendPeerFrame(overPayload);
    this.handleIncoming(overPayload);

    await updateMpRoomHost(this.p2pDoc.code, {
      status: 'ended',
      winnerId: (winnerId ?? '').slice(0, 128),
      winnerName: (winnerName ?? 'Draw').slice(0, 40),
      reason: reason.slice(0, 140),
      player0: { ...this.p2pDoc.player0, ready: false },
    }).catch(() => {});
  }

  private processHostGameplayMessage(senderId: string, msg: Record<string, unknown>) {
    if (!this.p2pDoc || this.p2pDoc.status !== 'playing') return;
    const type = String(msg.type || '');
    const sender = this.hostPlayers.find((p) => p.id === senderId);
    if (!sender) return;
    const isFromHost = sender.slot === 0;

    if (type === 'player_state') {
      const x = Math.max(40, Math.min(1480, Number(msg.x) || 280));
      const y = Math.max(60, Math.min(920, Number(msg.y) || 500));
      const vx = Number(msg.vx) || 0;
      const vy = Number(msg.vy) || 0;
      const facing: 1 | -1 = msg.facing === -1 ? -1 : 1;
      const aimAngle = Number(msg.aimAngle) || 0;
      const animState = typeof msg.animState === 'string' ? msg.animState : 'idle';
      const animTime = Number(msg.animTime) || 0;

      if (this.p2pDoc.mode === 'coop') {
        sender.hp = Math.max(0, Math.min(sender.maxHp, Number(msg.hp) ?? sender.hp));
        sender.alive = sender.hp > 0;
        sender.kills = Math.max(0, Math.floor(Number(msg.kills) || sender.kills));
      }

      const remoteFrame = {
        type: 'remote_player',
        player: {
          id: sender.id,
          slot: sender.slot,
          name: sender.name,
          heroClass: sender.heroClass,
          heroSkin: sender.heroSkin,
          x,
          y,
          vx,
          vy,
          facing,
          aimAngle,
          animState,
          animTime,
          hp: sender.hp,
          maxHp: sender.maxHp,
          alive: sender.alive,
        },
      };
      if (isFromHost) {
        this.sendPeerFrame(remoteFrame);
      } else {
        this.handleIncoming(remoteFrame);
      }
      return;
    }

    if (type === 'combat_event' && msg.event) {
      const evFrame = { type: 'combat_event', fromId: sender.id, event: msg.event };
      if (isFromHost) {
        this.sendPeerFrame(evFrame);
      } else {
        this.handleIncoming(evFrame);
      }
      return;
    }

    if (type === 'dash_invuln') {
      sender.invulnUntil = Date.now() + 260;
      return;
    }

    if (type === 'pvp_hit' && this.p2pDoc.mode === 'duel_1v1') {
      if (this.p2pRoundBreakTimer > 0) return;
      const now = Date.now();
      if (!sender.alive || now - sender.lastHitSentAt < 180) return;
      const target = this.hostPlayers.find((p) => p.id !== sender.id);
      if (!target || !target.alive || now < target.invulnUntil) return;

      const dmg = Math.max(1, Math.min(55, Math.round(Number(msg.damage) || 0)));
      sender.lastHitSentAt = now;
      target.hp = Math.max(0, target.hp - dmg);
      sender.score += dmg * 10;

      this.broadcastHostHpSync();

      const dmgMsg = {
        type: 'pvp_damage_taken',
        damage: dmg,
        knockX: Number(msg.knockX) || 0,
        knockY: Number(msg.knockY) || 0,
        isCrit: Boolean(msg.isCrit),
      };
      if (target.slot === 0) {
        this.handleIncoming(dmgMsg);
      } else {
        this.sendPeerFrame(dmgMsg);
      }

      if (target.hp <= 0) {
        target.alive = false;
        sender.kills += 1;
        sender.score += 500;
        this.handleHostRoundWin(sender.slot === 0 ? 'blue' : 'red', sender.name, `${sender.name} won the round!`);
      }
      return;
    }

    if (type === 'self_heal') {
      const now = Date.now();
      if (!sender.alive || now - sender.lastHealAt < 1500) return;
      sender.lastHealAt = now;
      const healAmt = Math.max(1, Math.min(95, Math.round(Number(msg.amount) || 0)));
      sender.hp = Math.min(sender.maxHp, sender.hp + healAmt);
      this.broadcastHostHpSync();
      return;
    }

    if (type === 'storm_dmg' && this.p2pDoc.mode === 'duel_1v1') {
      if (this.p2pRoundBreakTimer > 0) return;
      const now = Date.now();
      if (!sender.alive || now - sender.lastStormAt < 750) return;
      sender.lastStormAt = now;
      const dmg = Math.max(1, Math.min(18, Math.round(Number(msg.amount) || 10)));
      sender.hp = Math.max(0, sender.hp - dmg);
      this.broadcastHostHpSync();
      if (sender.hp <= 0) {
        sender.alive = false;
        const other = this.hostPlayers.find((p) => p.id !== sender.id);
        if (other) {
          other.kills += 1;
          other.score += 500;
          this.handleHostRoundWin(other.slot === 0 ? 'blue' : 'red', other.name, `${sender.name} fell to the storm!`);
        } else {
          this.handleHostRoundWin(null, 'Draw', 'Round draw!');
        }
      }
      return;
    }

    if (type === 'coop_world' && this.p2pDoc.mode === 'coop' && isFromHost) {
      this.sendPeerFrame({ type: 'coop_world', world: msg.world });
      return;
    }

    if (type === 'coop_enemy_hit' && this.p2pDoc.mode === 'coop' && !isFromHost) {
      this.handleIncoming({
        type: 'coop_enemy_hit',
        enemyId: Number(msg.enemyId),
        damage: Math.max(1, Math.min(500, Number(msg.damage) || 10)),
        knockAngle: Number(msg.knockAngle) || 0,
        knockForce: Number(msg.knockForce) || 0,
        isCrit: Boolean(msg.isCrit),
      });
      return;
    }

    if (type === 'coop_revive' && this.p2pDoc.mode === 'coop') {
      const teammate = this.hostPlayers.find((p) => p.id !== sender.id);
      if (teammate && !teammate.alive && sender.alive) {
        teammate.alive = true;
        teammate.hp = Math.round(teammate.maxHp * 0.45);
        const revMsg = { type: 'coop_revived', hp: teammate.hp };
        if (teammate.slot === 0) {
          this.handleIncoming(revMsg);
        } else {
          this.sendPeerFrame(revMsg);
        }
        this.broadcastHostHpSync();
      }
      return;
    }

    if (type === 'coop_player_down' && this.p2pDoc.mode === 'coop') {
      sender.alive = false;
      sender.hp = 0;
      const anyAlive = this.hostPlayers.some((p) => p.alive);
      if (!anyAlive) {
        const totalScore = this.hostPlayers.reduce((s, p) => s + p.score, 0);
        void this.finishHostMatch(null, 'Co-op Squad', `Both heroes fell in combat (${totalScore} pts)`);
      } else {
        this.broadcastHostHpSync();
      }
    }
  }

  private handleHostDataChannelMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'rematch_req') {
      this.requestRematch();
      return;
    }
    const guestId = this.p2pDoc?.player1?.id;
    if (!guestId) return;
    this.processHostGameplayMessage(guestId, msg);
  }

  private handleGuestDataChannelMessage(msg: Record<string, unknown>) {
    this.handleIncoming(msg);
  }

  private attachRoomSubscription(code: string) {
    if (this.unsubRoom) {
      this.unsubRoom();
      this.unsubRoom = null;
    }

    this.unsubRoom = subscribeMpRoom(
      code,
      (doc) => {
        if (!doc) {
          const wasPlaying = this.lastP2pStatus === 'playing';
          const lastRoom = this.room;
          this.cleanupP2pSession();
          this.room = null;
          if (wasPlaying && lastRoom) {
            const me = lastRoom.players.find((p) => p.id === this.playerId);
            this.handleIncoming({
              type: 'match_over',
              winnerId: this.playerId,
              winnerName: me?.name ?? 'You',
              reason: 'Host left the room',
              matchTime: 0,
              players: lastRoom.players,
            });
          } else {
            this.handleIncoming({ type: 'room_error', message: 'Host closed the room.' });
            this.callbacks.onRoomState?.(null as unknown as RoomLobbyState);
          }
          return;
        }

        const prevStatus = this.lastP2pStatus;
        this.p2pDoc = doc;
        this.lastP2pStatus = doc.status;
        if (doc.player1) {
          this.guestRemoteProfile = doc.player1;
        }
        const lobby = mpDocToLobbyState(doc);
        this.room = lobby;
        this.callbacks.onRoomState?.(lobby);

        // Role-specific signaling & departure handling
        if (this.slot === 0) {
          if (doc.player1 && doc.guestUid) {
            if (!this.hadGuestInRoom) {
              this.hadGuestInRoom = true;
              void this.startWebRtcHost(doc.code);
            }
            if (doc.answerSdp && this.appliedAnswerSdp !== doc.answerSdp && this.pc) {
              this.appliedAnswerSdp = doc.answerSdp;
              void this.pc
                .setRemoteDescription({ type: 'answer', sdp: doc.answerSdp })
                .then(() => {
                  this.remoteDescSet = true;
                  return this.flushQueuedRemoteIce();
                })
                .catch(() => {});
            }
            if (doc.guestIce?.length) {
              void this.addRemoteIceStrings(doc.guestIce);
            }
          } else if (this.hadGuestInRoom) {
            // Guest left
            this.hadGuestInRoom = false;
            this.closePeerConnection();
            this.clearCountdownTimers();
            if (doc.status === 'playing' || doc.status === 'countdown') {
              if (doc.mode === 'duel_1v1') {
                const winner = this.hostPlayers[0] ?? doc.player0;
                void this.finishHostMatch(
                  winner.id,
                  winner.name,
                  `${this.guestRemoteProfile?.name ?? 'Opponent'} left the duel`
                );
              } else {
                void updateMpRoomHost(doc.code, {
                  status: 'waiting',
                  countdown: 0,
                  offerSdp: '',
                  hostIce: [],
                }).catch(() => {});
              }
            } else {
              void updateMpRoomHost(doc.code, { offerSdp: '', hostIce: [] }).catch(() => {});
            }
          }
        } else {
          // Guest role
          if (doc.offerSdp && doc.offerSdp !== this.appliedOfferSdp) {
            void this.handleWebRtcOffer(doc.code, doc.offerSdp);
          }
          if (doc.hostIce?.length) {
            void this.addRemoteIceStrings(doc.hostIce);
          }
        }

        // Countdown & Match Start transitions
        if (doc.status === 'countdown' && prevStatus !== 'countdown') {
          this.clearCountdownTimers();
          this.callbacks.onCountdown?.(3);
          this.countdownTimers.push(window.setTimeout(() => this.callbacks.onCountdown?.(2), 950));
          this.countdownTimers.push(window.setTimeout(() => this.callbacks.onCountdown?.(1), 1900));
        }

        if (doc.status === 'playing' && prevStatus !== 'playing') {
          this.clearCountdownTimers();
          const hydratedPlayers = lobby.players.map((p) => {
            const maxHp = computeMpMatchHp(p.heroClass, lobby.mode);
            return { ...p, hp: maxHp, maxHp, alive: true, kills: 0, score: 0 };
          });
          const hydratedRoom: RoomLobbyState = { ...lobby, players: hydratedPlayers };
          this.room = hydratedRoom;
          if (this.slot === 0) {
            this.initHostMatchState(hydratedRoom);
          }
          this.callbacks.onMatchStart?.(hydratedRoom, doc.seed || 1);
        }

        if (doc.status === 'ended' && prevStatus !== 'ended' && this.slot === 1) {
          this.callbacks.onMatchOver?.({
            winnerId: doc.winnerId || null,
            winnerName: doc.winnerName || 'Draw',
            reason: doc.reason || 'Match finished',
            matchTime: 0,
            players: lobby.players,
          });
        }
      },
      (err) => {
        this.callbacks.onError?.(formatRoomErr(err));
      }
    );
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
            this.sse?.close();
            this.sse = null;
            this.connected = false;
            this.transport = 'none';
            await this.connect();
          }
        })
        .catch(() => {});
      return;
    }
    if (this.transport === 'firebase_p2p') {
      if (this.slot === 0) {
        this.processHostGameplayMessage(this.playerId, payload);
      } else {
        this.sendPeerFrame(payload);
      }
    }
  }

  async createRoom(opts: {
    name: string;
    heroClass: HeroClassId;
    heroSkin: HeroSkinId;
    mode: MultiplayerMode;
    mapTheme: number;
    isPublic: boolean;
    roundsToWin?: number;
  }) {
    const cleanRounds = opts.mode === 'coop' ? 1 : Math.max(1, Math.min(5, opts.roundsToWin ?? 3));
    this.p2pRoundsToWin = cleanRounds;
    const ok = await this.connect();
    if (this.transport === 'firebase_p2p') {
      if (!ok || !auth.currentUser) {
        this.callbacks.onError?.(
          'Sign in with Google (top-right profile button) to host online 1v1 or Co-op rooms.'
        );
        return;
      }
      this.cleanupP2pSession();
      this.playerId = `${auth.currentUser.uid.slice(0, 12)}_${Math.random().toString(36).slice(2, 8)}`;
      this.slot = 0;
      try {
        const { roundsToWin: _omit, ...docOpts } = opts;
        const doc = await createMpRoomDoc({
          playerId: this.playerId,
          ...docOpts,
        });
        this.p2pDoc = doc;
        this.lastP2pStatus = doc.status;
        this.room = { ...mpDocToLobbyState(doc), roundsToWin: cleanRounds };
        this.attachRoomSubscription(doc.code);
        this.callbacks.onRoomJoined?.(this.playerId, 0, this.room);
      } catch (err) {
        this.callbacks.onError?.(formatRoomErr(err));
      }
      return;
    }

    if (!ok) {
      this.callbacks.onError?.('Unable to connect to Multiplayer Arena.');
      return;
    }
    this.send({ type: 'create_room', ...opts });
  }

  async joinRoom(opts: { code: string; name: string; heroClass: HeroClassId; heroSkin: HeroSkinId }) {
    const ok = await this.connect();
    if (this.transport === 'firebase_p2p') {
      if (!ok || !auth.currentUser) {
        this.callbacks.onError?.(
          'Sign in with Google (top-right profile button) to join online 1v1 or Co-op rooms.'
        );
        return;
      }
      this.cleanupP2pSession();
      this.playerId = `${auth.currentUser.uid.slice(0, 12)}_${Math.random().toString(36).slice(2, 8)}`;
      this.slot = 1;
      try {
        const doc = await joinMpRoomDoc({
          playerId: this.playerId,
          ...opts,
        });
        this.p2pDoc = doc;
        this.lastP2pStatus = doc.status;
        this.room = mpDocToLobbyState(doc);
        this.attachRoomSubscription(doc.code);
        this.callbacks.onRoomJoined?.(this.playerId, 1, this.room);
      } catch (err) {
        this.callbacks.onError?.(formatRoomErr(err));
      }
      return;
    }

    if (!ok) {
      this.callbacks.onError?.('Unable to connect to Multiplayer Arena.');
      return;
    }
    this.send({ type: 'join_room', ...opts });
  }

  leaveRoom() {
    if (this.transport === 'firebase_p2p') {
      const code = this.p2pDoc?.code;
      const wasHost = this.slot === 0;
      this.cleanupP2pSession();
      this.room = null;
      if (code) {
        if (wasHost) {
          void deleteMpRoomDoc(code).catch(() => {});
        } else {
          void leaveMpRoomAsGuest(code).catch(() => {});
        }
      }
      return;
    }
    this.send({ type: 'leave_room' });
    this.room = null;
  }

  updateProfile(opts: { name: string; heroClass: HeroClassId; heroSkin: HeroSkinId }) {
    if (this.transport === 'firebase_p2p' && this.p2pDoc) {
      const maxHp = computeMpMatchHp(opts.heroClass, this.p2pDoc.mode);
      const cleanName = (opts.name || 'Citadel Hero').trim().replace(/\s+/g, ' ').slice(0, 30) || 'Citadel Hero';
      if (this.slot === 0) {
        const nextP0: RoomPlayerInfo = {
          ...this.p2pDoc.player0,
          name: cleanName,
          heroClass: opts.heroClass,
          heroSkin: opts.heroSkin,
          maxHp: this.p2pDoc.status === 'waiting' ? maxHp : this.p2pDoc.player0.maxHp,
          hp: this.p2pDoc.status === 'waiting' ? maxHp : this.p2pDoc.player0.hp,
        };
        void updateMpRoomHost(this.p2pDoc.code, { player0: nextP0 }).catch(() => {});
      } else if (this.p2pDoc.player1) {
        const nextP1: RoomPlayerInfo = {
          ...this.p2pDoc.player1,
          name: cleanName,
          heroClass: opts.heroClass,
          heroSkin: opts.heroSkin,
          maxHp: this.p2pDoc.status === 'waiting' ? maxHp : this.p2pDoc.player1.maxHp,
          hp: this.p2pDoc.status === 'waiting' ? maxHp : this.p2pDoc.player1.hp,
        };
        void updateMpRoomGuest(this.p2pDoc.code, { player1: nextP1 }).catch(() => {});
      }
      return;
    }
    this.send({ type: 'update_profile', ...opts });
  }

  toggleReady() {
    if (this.transport === 'firebase_p2p' && this.p2pDoc) {
      if (this.slot === 0) {
        const nextP0: RoomPlayerInfo = { ...this.p2pDoc.player0, ready: !this.p2pDoc.player0.ready };
        void updateMpRoomHost(this.p2pDoc.code, { player0: nextP0 }).catch(() => {});
      } else if (this.p2pDoc.player1) {
        const nextP1: RoomPlayerInfo = { ...this.p2pDoc.player1, ready: !this.p2pDoc.player1.ready };
        void updateMpRoomGuest(this.p2pDoc.code, { player1: nextP1 }).catch(() => {});
      }
      return;
    }
    this.send({ type: 'toggle_ready' });
  }

  startMatch() {
    if (this.transport === 'firebase_p2p' && this.p2pDoc) {
      if (this.slot !== 0) return;
      if (!this.p2pDoc.player1) {
        this.callbacks.onError?.('Waiting for a 2nd player to join the room.');
        return;
      }
      const code = this.p2pDoc.code;
      const nextSeed = Math.floor(1 + Math.random() * 999999);
      this.clearCountdownTimers();
      void updateMpRoomHost(code, {
        status: 'countdown',
        countdown: 3,
        seed: nextSeed,
        winnerId: '',
        winnerName: '',
        reason: '',
      })
        .then(() => {
          const tStart = window.setTimeout(() => {
            if (!this.p2pDoc || this.p2pDoc.code !== code || !this.p2pDoc.player1) return;
            void updateMpRoomHost(code, {
              status: 'playing',
              countdown: 0,
              seed: nextSeed,
            }).catch(() => {});
          }, 2800);
          this.countdownTimers.push(tStart);
        })
        .catch((err) => this.callbacks.onError?.(formatRoomErr(err)));
      return;
    }
    this.send({ type: 'start_match' });
  }

  requestRematch() {
    if (this.transport === 'firebase_p2p' && this.p2pDoc) {
      if (!this.p2pDoc.player1) {
        this.callbacks.onError?.('Opponent left the room.');
        return;
      }
      if (this.slot === 0) {
        this.startMatch();
      } else {
        this.sendPeerFrame({ type: 'rematch_req' });
      }
      return;
    }
    this.send({ type: 'rematch' });
  }

  swapTeam() {
    this.send({ type: 'swap_team' });
  }

  setRounds(roundsToWin: number) {
    const clean = roundsToWin <= 1 ? 1 : roundsToWin === 2 ? 2 : roundsToWin >= 5 ? 5 : 3;
    this.p2pRoundsToWin = clean;
    if (this.room) {
      this.room = { ...this.room, roundsToWin: clean };
      this.callbacks.onRoomState?.(this.room);
    }
    this.send({ type: 'set_rounds', roundsToWin: clean });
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
    shieldHp?: number;
    reviveProgress?: number;
  }) {
    this.send({ type: 'player_state', ...state });
  }

  sendCombatEvent(event: CombatSyncEvent) {
    this.send({ type: 'combat_event', event });
  }

  sendDashInvuln() {
    this.send({ type: 'dash_invuln' });
  }

  sendPvpHit(damage: number, knockX: number, knockY: number, isCrit: boolean, targetId?: string) {
    this.send({ type: 'pvp_hit', damage, knockX, knockY, isCrit, targetId });
  }

  sendSelfHeal(amount: number) {
    this.send({ type: 'self_heal', amount });
  }

  sendStormDamage(amount: number) {
    this.send({ type: 'storm_dmg', amount });
  }

  sendCoopWorld(world: CoopWorldSync) {
    this.send({ type: 'coop_world', world });
  }

  sendCoopEnemyHit(enemyId: number, damage: number, knockAngle: number, knockForce: number, isCrit: boolean) {
    this.send({ type: 'coop_enemy_hit', enemyId, damage, knockAngle, knockForce, isCrit });
  }

  sendCoopReviveHold(targetId: string | null, holding: boolean) {
    this.send({ type: 'coop_revive_hold', targetId, holding });
  }

  sendCoopRevive(targetId?: string) {
    this.send({ type: 'coop_revive', targetId });
  }

  sendCoopDown() {
    this.send({ type: 'coop_player_down' });
  }

  disconnect() {
    this.leaveRoom();
    this.cleanupP2pSession();
    this.ws?.close();
    this.ws = null;
    this.sse?.close();
    this.sse = null;
    this.transport = 'none';
    this.backend = 'none';
    this.connected = false;
  }
}

export async function fetchOpenRooms(): Promise<RoomSummary[]> {
  try {
    if (cachedServerBackendAvailable === null) {
      await detectServerBackend();
    }
    if (cachedServerBackendAvailable) {
      const res = await fetch('/api/rooms');
      const ctype = res.headers.get('content-type') || '';
      if (res.ok && ctype.includes('application/json')) {
        const data = (await res.json()) as { rooms?: RoomSummary[] };
        return data.rooms ?? [];
      }
    }
    return await listPublicMpRooms();
  } catch {
    return [];
  }
}

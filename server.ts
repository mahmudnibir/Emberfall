import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type {
  AnimState,
  HeroClassId,
  HeroSkinId,
  MultiplayerMode,
  RoomLobbyState,
  RoomPlayerInfo,
  RoomSummary,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const HERO_BASE_HP: Record<HeroClassId, number> = {
  vanguard: 135,
  arcanist: 96,
  ranger: 108,
  shadowblade: 104,
  paladin: 158,
  pyromancer: 98,
  starweaver: 112,
};

const VALID_HEROES = new Set<HeroClassId>([
  'vanguard',
  'arcanist',
  'ranger',
  'shadowblade',
  'paladin',
  'pyromancer',
  'starweaver',
]);

const VALID_SKINS = new Set<HeroSkinId>(['classic', 'ember', 'frost', 'royal', 'abyssal', 'champion']);

interface ClientConn {
  id: string;
  send: (payload: unknown) => void;
}

interface ServerPlayer extends RoomPlayerInfo {
  conn: ClientConn;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  animState: AnimState;
  animTime: number;
  lastHitSentAt: number;
  lastHealAt: number;
  lastStormAt: number;
  invulnUntil: number;
}

interface ServerRoom {
  code: string;
  mode: MultiplayerMode;
  mapTheme: number;
  isPublic: boolean;
  hostId: string;
  status: 'waiting' | 'countdown' | 'playing' | 'ended';
  countdown: number;
  matchTime: number;
  winnerId: string | null;
  winnerName: string | null;
  reason: string | null;
  players: ServerPlayer[];
  createdAt: number;
}

const rooms = new Map<string, ServerRoom>();
const clientToRoom = new Map<ClientConn, { roomCode: string; playerId: string }>();
const sseClients = new Map<string, ClientConn>();

function genId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function genRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `E${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Citadel Hero';
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return trimmed || 'Citadel Hero';
}

function cleanHero(raw: unknown): HeroClassId {
  return typeof raw === 'string' && VALID_HEROES.has(raw as HeroClassId) ? (raw as HeroClassId) : 'vanguard';
}

function cleanSkin(raw: unknown): HeroSkinId {
  return typeof raw === 'string' && VALID_SKINS.has(raw as HeroSkinId) ? (raw as HeroSkinId) : 'classic';
}

function computeMatchHp(hero: HeroClassId, mode: MultiplayerMode): number {
  const base = HERO_BASE_HP[hero] ?? 120;
  return mode === 'duel_1v1' ? Math.round(base * 2.6) : Math.round(base * 1.15);
}

function sendJson(conn: ClientConn, payload: unknown) {
  conn.send(payload);
}

function toLobbyState(room: ServerRoom): RoomLobbyState {
  return {
    code: room.code,
    mode: room.mode,
    mapTheme: room.mapTheme,
    isPublic: room.isPublic,
    hostId: room.hostId,
    status: room.status,
    countdown: Number(room.countdown.toFixed(1)),
    winnerId: room.winnerId,
    winnerName: room.winnerName,
    reason: room.reason,
    players: room.players.map((p) => ({
      id: p.id,
      slot: p.slot,
      name: p.name,
      heroClass: p.heroClass,
      heroSkin: p.heroSkin,
      ready: p.ready,
      hp: p.hp,
      maxHp: p.maxHp,
      kills: p.kills,
      score: p.score,
      alive: p.alive,
    })),
  };
}

function broadcastRoom(room: ServerRoom, payload: unknown, exceptConn?: ClientConn) {
  for (const p of room.players) {
    if (p.conn !== exceptConn) {
      sendJson(p.conn, payload);
    }
  }
}

function broadcastRoomState(room: ServerRoom) {
  broadcastRoom(room, { type: 'room_state', room: toLobbyState(room) });
}

function resetPlayersForMatch(room: ServerRoom) {
  room.status = 'countdown';
  room.countdown = 3.0;
  room.matchTime = 0;
  room.winnerId = null;
  room.winnerName = null;
  room.reason = null;

  for (const p of room.players) {
    const maxHp = computeMatchHp(p.heroClass, room.mode);
    p.maxHp = maxHp;
    p.hp = maxHp;
    p.alive = true;
    p.x = p.slot === 0 ? 280 : 1240;
    p.y = 500;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.slot === 0 ? 1 : -1;
    p.animState = 'idle';
    p.invulnUntil = 0;
  }
  broadcastRoomState(room);
}

function finishMatch(room: ServerRoom, winnerId: string | null, winnerName: string | null, reason: string) {
  if (room.status === 'ended') return;
  room.status = 'ended';
  room.winnerId = winnerId;
  room.winnerName = winnerName;
  room.reason = reason;
  for (const p of room.players) {
    p.ready = false;
  }
  broadcastRoomState(room);
  broadcastRoom(room, {
    type: 'match_over',
    winnerId,
    winnerName: winnerName ?? 'Draw',
    reason,
    matchTime: Math.round(room.matchTime),
    players: toLobbyState(room).players,
  });
}

function leaveCurrentRoom(conn: ClientConn) {
  const link = clientToRoom.get(conn);
  if (!link) return;
  clientToRoom.delete(conn);

  const room = rooms.get(link.roomCode);
  if (!room) return;

  const idx = room.players.findIndex((p) => p.id === link.playerId);
  if (idx === -1) return;
  const [removed] = room.players.splice(idx, 1);

  if (room.players.length === 0) {
    rooms.delete(room.code);
    return;
  }

  // Re-assign remaining player as host & slot 0 if needed when waiting
  const remaining = room.players[0];
  room.hostId = remaining.id;
  if (room.status === 'waiting') {
    remaining.slot = 0;
  } else if (room.status === 'playing' || room.status === 'countdown') {
    if (room.mode === 'duel_1v1') {
      remaining.kills += 1;
      finishMatch(room, remaining.id, remaining.name, `${removed.name} left the duel`);
    } else {
      room.status = 'waiting';
      remaining.slot = 0;
    }
  }
  broadcastRoomState(room);
}

function handleClientMessage(conn: ClientConn, msg: Record<string, unknown>) {
  const type = String(msg.type || '');

  if (type === 'create_room') {
    leaveCurrentRoom(conn);
    const mode: MultiplayerMode = msg.mode === 'coop' ? 'coop' : 'duel_1v1';
    const mapTheme = Math.max(1, Math.min(8, Math.floor(Number(msg.mapTheme) || 1)));
    const isPublic = msg.isPublic !== false;
    const heroClass = cleanHero(msg.heroClass);
    const heroSkin = cleanSkin(msg.heroSkin);
    const name = cleanName(msg.name);
    const code = genRoomCode();
    const playerId = genId();
    const maxHp = computeMatchHp(heroClass, mode);

    const player: ServerPlayer = {
      conn,
      id: playerId,
      slot: 0,
      name,
      heroClass,
      heroSkin,
      ready: true,
      hp: maxHp,
      maxHp,
      kills: 0,
      score: 0,
      alive: true,
      x: 280,
      y: 500,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      animState: 'idle',
      animTime: 0,
      lastHitSentAt: 0,
      lastHealAt: 0,
      lastStormAt: 0,
      invulnUntil: 0,
    };

    const room: ServerRoom = {
      code,
      mode,
      mapTheme,
      isPublic,
      hostId: playerId,
      status: 'waiting',
      countdown: 0,
      matchTime: 0,
      winnerId: null,
      winnerName: null,
      reason: null,
      players: [player],
      createdAt: Date.now(),
    };

    rooms.set(code, room);
    clientToRoom.set(conn, { roomCode: code, playerId });
    sendJson(conn, { type: 'room_joined', playerId, slot: 0, room: toLobbyState(room) });
    return;
  }

  if (type === 'join_room') {
    leaveCurrentRoom(conn);
    const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const room = rooms.get(code);
    if (!room) {
      sendJson(conn, { type: 'room_error', message: `Room "${code || '?'}" not found.` });
      return;
    }
    if (room.players.length >= 2) {
      sendJson(conn, { type: 'room_error', message: `Room ${code} is already full.` });
      return;
    }
    if (room.status === 'playing' || room.status === 'countdown') {
      sendJson(conn, { type: 'room_error', message: `Match already in progress in ${code}.` });
      return;
    }

    const heroClass = cleanHero(msg.heroClass);
    const heroSkin = cleanSkin(msg.heroSkin);
    const name = cleanName(msg.name);
    const playerId = genId();
    const maxHp = computeMatchHp(heroClass, room.mode);

    const player: ServerPlayer = {
      conn,
      id: playerId,
      slot: 1,
      name,
      heroClass,
      heroSkin,
      ready: true,
      hp: maxHp,
      maxHp,
      kills: 0,
      score: 0,
      alive: true,
      x: 1240,
      y: 500,
      vx: 0,
      vy: 0,
      facing: -1,
      aimAngle: Math.PI,
      animState: 'idle',
      animTime: 0,
      lastHitSentAt: 0,
      lastHealAt: 0,
      lastStormAt: 0,
      invulnUntil: 0,
    };

    room.players.push(player);
    clientToRoom.set(conn, { roomCode: code, playerId });
    sendJson(conn, { type: 'room_joined', playerId, slot: 1, room: toLobbyState(room) });
    broadcastRoomState(room);
    return;
  }

  if (type === 'leave_room') {
    leaveCurrentRoom(conn);
    return;
  }

  const link = clientToRoom.get(conn);
  if (!link) return;
  const room = rooms.get(link.roomCode);
  if (!room) return;
  const player = room.players.find((p) => p.id === link.playerId);
  if (!player) return;

  if (type === 'update_profile') {
    player.name = cleanName(msg.name ?? player.name);
    player.heroClass = cleanHero(msg.heroClass ?? player.heroClass);
    player.heroSkin = cleanSkin(msg.heroSkin ?? player.heroSkin);
    if (room.status === 'waiting') {
      const maxHp = computeMatchHp(player.heroClass, room.mode);
      player.maxHp = maxHp;
      player.hp = maxHp;
    }
    broadcastRoomState(room);
    return;
  }

  if (type === 'toggle_ready') {
    player.ready = !player.ready;
    broadcastRoomState(room);
    return;
  }

  if (type === 'start_match') {
    if (room.hostId !== player.id) return;
    if (room.players.length < 2) {
      sendJson(conn, { type: 'room_error', message: 'Waiting for a 2nd player to join the room.' });
      return;
    }
    resetPlayersForMatch(room);
    return;
  }

  if (type === 'rematch') {
    if (room.players.length < 2) {
      sendJson(conn, { type: 'room_error', message: 'Opponent left the room.' });
      return;
    }
    resetPlayersForMatch(room);
    return;
  }

  if (type === 'player_state' && room.status === 'playing') {
    player.x = Math.max(40, Math.min(1480, Number(msg.x) || player.x));
    player.y = Math.max(60, Math.min(920, Number(msg.y) || player.y));
    player.vx = Number(msg.vx) || 0;
    player.vy = Number(msg.vy) || 0;
    player.facing = msg.facing === -1 ? -1 : 1;
    player.aimAngle = Number(msg.aimAngle) || 0;
    player.animState = typeof msg.animState === 'string' ? (msg.animState as AnimState) : 'idle';
    player.animTime = Number(msg.animTime) || 0;

    if (room.mode === 'coop') {
      player.hp = Math.max(0, Math.min(player.maxHp, Number(msg.hp) ?? player.hp));
      player.alive = player.hp > 0;
      player.kills = Math.max(0, Math.floor(Number(msg.kills) || player.kills));
    }

    broadcastRoom(
      room,
      {
        type: 'remote_player',
        player: {
          id: player.id,
          slot: player.slot,
          name: player.name,
          heroClass: player.heroClass,
          heroSkin: player.heroSkin,
          x: player.x,
          y: player.y,
          vx: player.vx,
          vy: player.vy,
          facing: player.facing,
          aimAngle: player.aimAngle,
          animState: player.animState,
          animTime: player.animTime,
          hp: player.hp,
          maxHp: player.maxHp,
          alive: player.alive,
        },
      },
      conn
    );
    return;
  }

  if (type === 'combat_event' && room.status === 'playing' && msg.event) {
    broadcastRoom(room, { type: 'combat_event', fromId: player.id, event: msg.event }, conn);
    return;
  }

  if (type === 'dash_invuln' && room.status === 'playing') {
    player.invulnUntil = Date.now() + 260;
    return;
  }

  if (type === 'pvp_hit' && room.status === 'playing' && room.mode === 'duel_1v1') {
    const now = Date.now();
    if (!player.alive || now - player.lastHitSentAt < 110) return;
    const target = room.players.find((p) => p.id !== player.id);
    if (!target || !target.alive || now < target.invulnUntil) return;

    const rawDmg = Number(msg.damage) || 0;
    const dmg = Math.max(1, Math.min(90, Math.round(rawDmg)));
    player.lastHitSentAt = now;
    target.hp = Math.max(0, target.hp - dmg);
    player.score += dmg * 10;

    broadcastRoom(room, {
      type: 'hp_sync',
      matchTime: Math.round(room.matchTime),
      players: room.players.map((p) => ({
        id: p.id,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        score: p.score,
        kills: p.kills,
      })),
    });

    sendJson(target.conn, {
      type: 'pvp_damage_taken',
      damage: dmg,
      knockX: Number(msg.knockX) || 0,
      knockY: Number(msg.knockY) || 0,
      isCrit: Boolean(msg.isCrit),
    });

    if (target.hp <= 0) {
      target.alive = false;
      player.kills += 1;
      player.score += 500;
      finishMatch(room, player.id, player.name, `${player.name} vanquished ${target.name}!`);
    }
    return;
  }

  if (type === 'self_heal' && room.status === 'playing') {
    const now = Date.now();
    if (!player.alive || now - player.lastHealAt < 1500) return;
    player.lastHealAt = now;
    const healAmt = Math.max(1, Math.min(95, Math.round(Number(msg.amount) || 0)));
    player.hp = Math.min(player.maxHp, player.hp + healAmt);
    broadcastRoom(room, {
      type: 'hp_sync',
      matchTime: Math.round(room.matchTime),
      players: room.players.map((p) => ({
        id: p.id,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        score: p.score,
        kills: p.kills,
      })),
    });
    return;
  }

  if (type === 'storm_dmg' && room.status === 'playing' && room.mode === 'duel_1v1') {
    const now = Date.now();
    if (!player.alive || now - player.lastStormAt < 750) return;
    player.lastStormAt = now;
    const dmg = Math.max(1, Math.min(18, Math.round(Number(msg.amount) || 10)));
    player.hp = Math.max(0, player.hp - dmg);
    broadcastRoom(room, {
      type: 'hp_sync',
      matchTime: Math.round(room.matchTime),
      players: room.players.map((p) => ({
        id: p.id,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        score: p.score,
        kills: p.kills,
      })),
    });
    if (player.hp <= 0) {
      player.alive = false;
      const other = room.players.find((p) => p.id !== player.id);
      if (other) {
        other.kills += 1;
        other.score += 500;
        finishMatch(room, other.id, other.name, `${player.name} succumbed to the Sudden Death storm!`);
      } else {
        finishMatch(room, null, 'Draw', 'Eliminated by Sudden Death storm!');
      }
    }
    return;
  }

  if (type === 'coop_world' && room.status === 'playing' && room.mode === 'coop' && player.slot === 0) {
    broadcastRoom(room, { type: 'coop_world', world: msg.world }, conn);
    return;
  }

  if (type === 'coop_enemy_hit' && room.status === 'playing' && room.mode === 'coop' && player.slot === 1) {
    const host = room.players.find((p) => p.slot === 0);
    if (host) {
      sendJson(host.conn, {
        type: 'coop_enemy_hit',
        enemyId: Number(msg.enemyId),
        damage: Math.max(1, Math.min(500, Number(msg.damage) || 10)),
        knockAngle: Number(msg.knockAngle) || 0,
        knockForce: Number(msg.knockForce) || 0,
        isCrit: Boolean(msg.isCrit),
      });
    }
    return;
  }

  if (type === 'coop_revive' && room.status === 'playing' && room.mode === 'coop') {
    const teammate = room.players.find((p) => p.id !== player.id);
    if (teammate && !teammate.alive && player.alive) {
      teammate.alive = true;
      teammate.hp = Math.round(teammate.maxHp * 0.45);
      sendJson(teammate.conn, { type: 'coop_revived', hp: teammate.hp });
      broadcastRoomState(room);
    }
    return;
  }

  if (type === 'coop_player_down' && room.status === 'playing' && room.mode === 'coop') {
    player.alive = false;
    player.hp = 0;
    const anyAlive = room.players.some((p) => p.alive);
    if (!anyAlive) {
      const totalScore = room.players.reduce((s, p) => s + p.score, 0);
      finishMatch(room, null, 'Co-op Squad', `Both heroes fell in combat (${totalScore} pts)`);
    } else {
      broadcastRoomState(room);
    }
  }
}

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const openRooms: RoomSummary[] = [];
    for (const room of rooms.values()) {
      if (room.isPublic && room.status === 'waiting' && room.players.length < 2) {
        const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
        openRooms.push({
          code: room.code,
          mode: room.mode,
          hostName: host?.name ?? 'Host',
          mapTheme: room.mapTheme,
          playerCount: room.players.length,
          status: room.status,
        });
      }
    }
    res.json({ rooms: openRooms.slice(0, 20) });
  });

  // HTTP SSE + POST fallback transport (reliable inside iframe / strict proxies)
  app.get('/api/mp/events', (req, res) => {
    const cid = String(req.query.cid || '').trim() || genId();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const prev = sseClients.get(cid);
    if (prev) {
      leaveCurrentRoom(prev);
      sseClients.delete(cid);
    }

    const conn: ClientConn = {
      id: cid,
      send: (payload) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      },
    };
    sseClients.set(cid, conn);
    conn.send({ type: 'sse_ready', cid });

    const ping = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 15000);

    req.on('close', () => {
      clearInterval(ping);
      if (sseClients.get(cid) === conn) {
        sseClients.delete(cid);
      }
      leaveCurrentRoom(conn);
    });
  });

  app.post('/api/mp/msg', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const cid = typeof body?.cid === 'string' ? body.cid : '';
    const conn = sseClients.get(cid);
    if (!conn) {
      res.status(404).json({ error: 'Multiplayer stream not connected' });
      return;
    }
    if (body && typeof body === 'object') {
      handleClientMessage(conn, body);
    }
    res.json({ ok: true });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const conn: ClientConn = {
      id: genId(),
      send: (payload) => {
        if (ws.readyState === 1) {
          ws.send(JSON.stringify(payload));
        }
      },
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }
      handleClientMessage(conn, msg);
    });

    ws.on('close', () => {
      leaveCurrentRoom(conn);
    });
  });

  // Authoritative 20Hz Server Match Loop (countdowns & match time limits)
  setInterval(() => {
    const dt = 0.05;
    for (const room of rooms.values()) {
      if (room.status === 'countdown') {
        room.countdown = Math.max(0, room.countdown - dt);
        if (room.countdown <= 0) {
          room.status = 'playing';
          broadcastRoom(room, {
            type: 'match_start',
            room: toLobbyState(room),
            seed: Math.floor(Math.random() * 1000000),
          });
          broadcastRoomState(room);
        } else if (Math.abs(room.countdown - Math.round(room.countdown)) < 0.06) {
          broadcastRoom(room, { type: 'countdown', countdown: Math.ceil(room.countdown) });
        }
      } else if (room.status === 'playing') {
        room.matchTime += dt;
        if (room.mode === 'duel_1v1' && room.matchTime >= 180) {
          const [p1, p2] = room.players;
          if (p1 && p2) {
            const r1 = p1.hp / Math.max(1, p1.maxHp);
            const r2 = p2.hp / Math.max(1, p2.maxHp);
            if (Math.abs(r1 - r2) < 0.001) {
              finishMatch(room, null, 'Draw', 'Time expired in a stalemate!');
            } else {
              const win = r1 > r2 ? p1 : p2;
              finishMatch(room, win.id, win.name, `${win.name} won on remaining HP!`);
            }
          }
        }
      }
    }
  }, 50);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Emberfall server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Emberfall server:', err);
  process.exit(1);
});

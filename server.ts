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
  team: 'blue' | 'red';
  downed: boolean;
  bleedout: number;
  eliminated: boolean;
  revivingTargetId: string | null;
  reviveProgress: number;
  shieldHp: number;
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
  roundsToWin: number;
  roundNumber: number;
  blueWins: number;
  redWins: number;
  roundTimer: number;
  totalMatchTime: number;
  roundBreakTimer: number;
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

function cleanRoundsToWin(raw: unknown): number {
  const n = Math.floor(Number(raw) || 3);
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n >= 5) return 5;
  return 3;
}

function computeMatchHp(hero: HeroClassId, mode: MultiplayerMode): number {
  const base = HERO_BASE_HP[hero] ?? 120;
  if (mode === 'duel_1v1') return Math.round(base * 4.2);
  if (mode === 'team_2v2') return Math.round(base * 3.0);
  return Math.round(base * 1.2);
}

function getTeamForSlot(mode: MultiplayerMode, slot: number): 'blue' | 'red' {
  if (mode === 'coop') return 'blue';
  if (mode === 'duel_1v1') return slot === 0 ? 'blue' : 'red';
  return slot < 2 ? 'blue' : 'red';
}

function getSpawnForSlot(mode: MultiplayerMode, slot: number): { x: number; y: number; facing: 1 | -1 } {
  if (mode === 'coop') {
    return { x: slot === 0 ? 520 : 960, y: 500, facing: slot === 0 ? 1 : -1 };
  }
  if (mode === 'duel_1v1') {
    return { x: slot === 0 ? 280 : 1240, y: 500, facing: slot === 0 ? 1 : -1 };
  }
  if (slot === 0) return { x: 260, y: 340, facing: 1 };
  if (slot === 1) return { x: 260, y: 650, facing: 1 };
  if (slot === 2) return { x: 1260, y: 340, facing: -1 };
  return { x: 1260, y: 650, facing: -1 };
}

function sendJson(conn: ClientConn, payload: unknown) {
  conn.send(payload);
}

function toLobbyState(room: ServerRoom): RoomLobbyState {
  return {
    code: room.code,
    mode: room.mode,
    mapTheme: room.mapTheme,
    roundsToWin: room.roundsToWin,
    roundNumber: room.roundNumber,
    blueWins: room.blueWins,
    redWins: room.redWins,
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
      team: p.team,
      name: p.name,
      heroClass: p.heroClass,
      heroSkin: p.heroSkin,
      ready: p.ready,
      hp: p.hp,
      maxHp: p.maxHp,
      kills: p.kills,
      score: p.score,
      alive: p.alive,
      downed: p.downed,
      bleedout: Number(p.bleedout.toFixed(2)),
      eliminated: p.eliminated,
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

function broadcastHpSync(room: ServerRoom) {
  broadcastRoom(room, {
    type: 'hp_sync',
    matchTime: Math.round(room.matchTime),
    players: room.players.map((p) => ({
      id: p.id,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
      downed: p.downed,
      bleedout: Number(p.bleedout.toFixed(2)),
      eliminated: p.eliminated,
      score: p.score,
      kills: p.kills,
    })),
  });
}

function checkTeamOrSquadDefeat(room: ServerRoom) {
  if (room.status !== 'playing') return;
  if (room.mode === 'coop') {
    const anyUp = room.players.some((p) => p.alive && !p.downed && !p.eliminated);
    if (!anyUp) {
      const totalScore = room.players.reduce((s, p) => s + p.score, 0);
      finishMatch(room, null, 'Co-op Squad', `All heroes fell in combat (${totalScore} pts)`);
    }
    return;
  }
  if (room.mode === 'team_2v2') {
    if (room.roundBreakTimer > 0) return;
    const bluePlayers = room.players.filter((p) => p.team === 'blue');
    const redPlayers = room.players.filter((p) => p.team === 'red');
    const blueAlive = bluePlayers.some((p) => p.alive && !p.downed && !p.eliminated);
    const redAlive = redPlayers.some((p) => p.alive && !p.downed && !p.eliminated);
    if (bluePlayers.length > 0 && !blueAlive) {
      handleRoundWin(room, 'red', 'Team Red', 'Team Red won the round!');
    } else if (redPlayers.length > 0 && !redAlive) {
      handleRoundWin(room, 'blue', 'Team Blue', 'Team Blue won the round!');
    }
  }
}

function resetPlayersForRound(room: ServerRoom) {
  room.roundTimer = 0;
  room.matchTime = 0;
  room.roundBreakTimer = 0;
  for (const p of room.players) {
    const maxHp = computeMatchHp(p.heroClass, room.mode);
    const sp = getSpawnForSlot(room.mode, p.slot);
    p.team = getTeamForSlot(room.mode, p.slot);
    p.maxHp = maxHp;
    p.hp = maxHp;
    p.alive = true;
    p.downed = false;
    p.bleedout = 0;
    p.eliminated = false;
    p.revivingTargetId = null;
    p.reviveProgress = 0;
    p.shieldHp = 0;
    p.x = sp.x;
    p.y = sp.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = sp.facing;
    p.aimAngle = sp.facing === 1 ? 0 : Math.PI;
    p.animState = 'idle';
    p.invulnUntil = Date.now() + 900;
  }
}

function handleRoundWin(
  room: ServerRoom,
  winnerTeam: 'blue' | 'red' | null,
  winnerName: string,
  reason: string
) {
  if (room.status !== 'playing' || room.roundBreakTimer > 0) return;
  if (winnerTeam === 'blue') room.blueWins += 1;
  if (winnerTeam === 'red') room.redWins += 1;

  const targetWins = room.mode === 'coop' ? 1 : room.roundsToWin;
  if (room.blueWins >= targetWins || room.redWins >= targetWins) {
    const winningSide = room.blueWins >= targetWins ? 'blue' : 'red';
    const winPlayer =
      room.mode === 'duel_1v1'
        ? room.players.find((p) => p.team === winningSide)
        : room.players.find((p) => p.team === winningSide);
    const finalName =
      room.mode === 'duel_1v1'
        ? winPlayer?.name ?? winnerName
        : winningSide === 'blue'
        ? 'Team Blue'
        : 'Team Red';
    finishMatch(
      room,
      winPlayer?.id ?? null,
      finalName,
      `${finalName} won ${room.blueWins}-${room.redWins} (First to ${targetWins})!`
    );
    return;
  }

  room.roundBreakTimer = 3.0;
  broadcastRoom(room, {
    type: 'round_over',
    roundNumber: room.roundNumber,
    winnerTeam,
    winnerName,
    reason,
    blueWins: room.blueWins,
    redWins: room.redWins,
    roundsToWin: targetWins,
    nextRoundIn: 3.0,
  });
  broadcastHpSync(room);
  broadcastRoomState(room);
}

function resetPlayersForMatch(room: ServerRoom) {
  room.status = 'countdown';
  room.countdown = 3.0;
  room.roundNumber = 1;
  room.blueWins = 0;
  room.redWins = 0;
  room.totalMatchTime = 0;
  room.winnerId = null;
  room.winnerName = null;
  room.reason = null;

  for (const p of room.players) {
    p.kills = 0;
    p.score = 0;
  }
  resetPlayersForRound(room);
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
    matchTime: Math.round(room.totalMatchTime || room.matchTime),
    blueWins: room.blueWins,
    redWins: room.redWins,
    roundsToWin: room.roundsToWin,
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
    const mode: MultiplayerMode =
      msg.mode === 'coop' ? 'coop' : msg.mode === 'team_2v2' ? 'team_2v2' : 'duel_1v1';
    const mapTheme = Math.max(1, Math.min(18, Math.floor(Number(msg.mapTheme) || 1)));
    const isPublic = msg.isPublic !== false;
    const heroClass = cleanHero(msg.heroClass);
    const heroSkin = cleanSkin(msg.heroSkin);
    const name = cleanName(msg.name);
    const code = genRoomCode();
    const playerId = genId();
    const maxHp = computeMatchHp(heroClass, mode);
    const sp = getSpawnForSlot(mode, 0);

    const player: ServerPlayer = {
      conn,
      id: playerId,
      slot: 0,
      team: getTeamForSlot(mode, 0),
      downed: false,
      bleedout: 0,
      eliminated: false,
      revivingTargetId: null,
      reviveProgress: 0,
      shieldHp: 0,
      name,
      heroClass,
      heroSkin,
      ready: true,
      hp: maxHp,
      maxHp,
      kills: 0,
      score: 0,
      alive: true,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      facing: sp.facing,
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
      roundsToWin: mode === 'coop' ? 1 : cleanRoundsToWin(msg.roundsToWin),
      roundNumber: 1,
      blueWins: 0,
      redWins: 0,
      roundTimer: 0,
      totalMatchTime: 0,
      roundBreakTimer: 0,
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
    const maxPlayers = room.mode === 'team_2v2' ? 4 : 2;
    if (room.players.length >= maxPlayers) {
      sendJson(conn, { type: 'room_error', message: `Room ${code} is already full.` });
      return;
    }
    if (room.status === 'playing' || room.status === 'countdown') {
      sendJson(conn, { type: 'room_error', message: `Match already in progress in ${code}.` });
      return;
    }

    const usedSlots = new Set(room.players.map((p) => p.slot));
    const slotOrder = room.mode === 'team_2v2' ? [2, 1, 3, 0] : [1, 0];
    const assignedSlot = slotOrder.find((s) => !usedSlots.has(s)) ?? room.players.length;

    const heroClass = cleanHero(msg.heroClass);
    const heroSkin = cleanSkin(msg.heroSkin);
    const name = cleanName(msg.name);
    const playerId = genId();
    const maxHp = computeMatchHp(heroClass, room.mode);
    const sp = getSpawnForSlot(room.mode, assignedSlot);

    const player: ServerPlayer = {
      conn,
      id: playerId,
      slot: assignedSlot,
      team: getTeamForSlot(room.mode, assignedSlot),
      downed: false,
      bleedout: 0,
      eliminated: false,
      revivingTargetId: null,
      reviveProgress: 0,
      shieldHp: 0,
      name,
      heroClass,
      heroSkin,
      ready: true,
      hp: maxHp,
      maxHp,
      kills: 0,
      score: 0,
      alive: true,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      facing: sp.facing,
      aimAngle: sp.facing === 1 ? 0 : Math.PI,
      animState: 'idle',
      animTime: 0,
      lastHitSentAt: 0,
      lastHealAt: 0,
      lastStormAt: 0,
      invulnUntil: 0,
    };

    room.players.push(player);
    clientToRoom.set(conn, { roomCode: code, playerId });
    sendJson(conn, { type: 'room_joined', playerId, slot: assignedSlot, room: toLobbyState(room) });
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

  if (type === 'swap_team' && room.status === 'waiting' && room.mode === 'team_2v2') {
    const used = new Set(room.players.map((p) => p.slot));
    const desired = player.team === 'blue' ? [2, 3] : [0, 1];
    const freeSlot = desired.find((s) => !used.has(s));
    if (freeSlot !== undefined) {
      player.slot = freeSlot;
      player.team = getTeamForSlot(room.mode, freeSlot);
      broadcastRoomState(room);
    }
    return;
  }

  if (type === 'set_rounds' && room.status === 'waiting' && room.hostId === player.id && room.mode !== 'coop') {
    room.roundsToWin = cleanRoundsToWin(msg.roundsToWin);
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
      sendJson(conn, { type: 'room_error', message: 'Waiting for at least 2 players to join the room.' });
      return;
    }
    resetPlayersForMatch(room);
    return;
  }

  if (type === 'rematch') {
    if (room.players.length < 2) {
      sendJson(conn, { type: 'room_error', message: 'Other players left the room.' });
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
    player.shieldHp = Math.max(0, Number(msg.shieldHp) || 0);
    if (typeof msg.reviveProgress === 'number') {
      player.reviveProgress = Math.max(0, Math.min(1, msg.reviveProgress));
    }

    if (room.mode === 'coop') {
      player.hp = Math.max(0, Math.min(player.maxHp, Number(msg.hp) ?? player.hp));
      player.kills = Math.max(0, Math.floor(Number(msg.kills) || player.kills));
    }

    broadcastRoom(
      room,
      {
        type: 'remote_player',
        player: {
          id: player.id,
          slot: player.slot,
          team: player.team,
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
          downed: player.downed,
          bleedout: Number(player.bleedout.toFixed(2)),
          eliminated: player.eliminated,
          reviveProgress: player.reviveProgress,
          shieldHp: player.shieldHp,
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
    player.invulnUntil = Date.now() + 280;
    return;
  }

  if (type === 'pvp_hit' && room.status === 'playing' && (room.mode === 'duel_1v1' || room.mode === 'team_2v2')) {
    if (room.roundBreakTimer > 0) return;
    const now = Date.now();
    if (!player.alive || player.downed || now - player.lastHitSentAt < 180) return;
    const requestedTargetId = typeof msg.targetId === 'string' ? msg.targetId : '';
    const target =
      (requestedTargetId
        ? room.players.find((p) => p.id === requestedTargetId && p.team !== player.team)
        : undefined) ?? room.players.find((p) => p.id !== player.id && p.team !== player.team && p.alive && !p.downed);
    if (!target || !target.alive || target.downed || now < target.invulnUntil) return;

    const rawDmg = Number(msg.damage) || 0;
    const dmg = Math.max(1, Math.min(55, Math.round(rawDmg)));
    player.lastHitSentAt = now;
    if (target.shieldHp > 0) {
      const absorbed = Math.min(target.shieldHp, dmg);
      target.shieldHp = Math.max(0, target.shieldHp - absorbed);
      const spill = dmg - absorbed;
      if (spill > 0) {
        target.hp = Math.max(0, target.hp - spill);
      }
    } else {
      target.hp = Math.max(0, target.hp - dmg);
    }
    player.score += dmg * 10;

    broadcastHpSync(room);

    sendJson(target.conn, {
      type: 'pvp_damage_taken',
      damage: dmg,
      knockX: Number(msg.knockX) || 0,
      knockY: Number(msg.knockY) || 0,
      isCrit: Boolean(msg.isCrit),
    });

    if (target.hp <= 0) {
      player.kills += 1;
      player.score += 500;
      if (room.mode === 'duel_1v1') {
        target.alive = false;
        target.eliminated = true;
        handleRoundWin(room, player.team, player.name, `${player.name} won the round!`);
      } else {
        const teammateStillUp = room.players.some(
          (p) => p.id !== target.id && p.team === target.team && p.alive && !p.downed && !p.eliminated
        );
        if (teammateStillUp) {
          target.downed = true;
          target.bleedout = 3.0;
          target.hp = 0;
          broadcastRoom(room, { type: 'coop_player_down', playerId: target.id, bleedout: 3.0 });
          broadcastHpSync(room);
        } else {
          target.alive = false;
          target.downed = false;
          target.eliminated = true;
          broadcastHpSync(room);
          checkTeamOrSquadDefeat(room);
        }
      }
    }
    return;
  }

  if (type === 'self_heal' && room.status === 'playing') {
    const now = Date.now();
    if (!player.alive || player.downed || now - player.lastHealAt < 1400) return;
    player.lastHealAt = now;
    const healAmt = Math.max(1, Math.min(95, Math.round(Number(msg.amount) || 0)));
    player.hp = Math.min(player.maxHp, player.hp + healAmt);
    broadcastHpSync(room);
    return;
  }

  if (type === 'storm_dmg' && room.status === 'playing' && (room.mode === 'duel_1v1' || room.mode === 'team_2v2')) {
    if (room.roundBreakTimer > 0) return;
    const now = Date.now();
    if (!player.alive || player.downed || now - player.lastStormAt < 750) return;
    player.lastStormAt = now;
    const dmg = Math.max(1, Math.min(18, Math.round(Number(msg.amount) || 10)));
    player.hp = Math.max(0, player.hp - dmg);
    broadcastHpSync(room);
    if (player.hp <= 0) {
      if (room.mode === 'duel_1v1') {
        player.alive = false;
        player.eliminated = true;
        const other = room.players.find((p) => p.id !== player.id);
        if (other) {
          other.kills += 1;
          other.score += 500;
          handleRoundWin(room, other.team, other.name, `${player.name} fell to the storm!`);
        } else {
          handleRoundWin(room, null, 'Draw', 'Round draw!');
        }
      } else {
        player.alive = false;
        player.downed = false;
        player.eliminated = true;
        broadcastHpSync(room);
        checkTeamOrSquadDefeat(room);
      }
    }
    return;
  }

  if (type === 'coop_world' && room.status === 'playing' && room.mode === 'coop' && player.slot === 0) {
    broadcastRoom(room, { type: 'coop_world', world: msg.world }, conn);
    return;
  }

  if (type === 'coop_enemy_hit' && room.status === 'playing' && room.mode === 'coop' && player.slot !== 0) {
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

  if (type === 'coop_revive_hold' && room.status === 'playing' && (room.mode === 'coop' || room.mode === 'team_2v2')) {
    const targetId = typeof msg.targetId === 'string' && msg.holding ? msg.targetId : null;
    player.revivingTargetId = targetId;
    return;
  }

  if (type === 'coop_revive' && room.status === 'playing' && (room.mode === 'coop' || room.mode === 'team_2v2')) {
    const targetId = typeof msg.targetId === 'string' ? msg.targetId : '';
    const teammate =
      (targetId ? room.players.find((p) => p.id === targetId && p.team === player.team) : undefined) ??
      room.players.find((p) => p.id !== player.id && p.team === player.team && p.downed);
    if (teammate && teammate.downed && !teammate.eliminated && player.alive && !player.downed) {
      teammate.downed = false;
      teammate.bleedout = 0;
      teammate.alive = true;
      teammate.eliminated = false;
      teammate.hp = Math.round(teammate.maxHp * 0.55);
      teammate.invulnUntil = Date.now() + 2000;
      player.revivingTargetId = null;
      sendJson(teammate.conn, { type: 'coop_revived', hp: teammate.hp });
      broadcastHpSync(room);
      broadcastRoomState(room);
    }
    return;
  }

  if (type === 'coop_player_down' && room.status === 'playing' && (room.mode === 'coop' || room.mode === 'team_2v2')) {
    if (player.downed || player.eliminated) return;
    player.hp = 0;
    const teammateUp = room.players.some(
      (p) => p.id !== player.id && p.team === player.team && p.alive && !p.downed && !p.eliminated
    );
    if (teammateUp) {
      player.downed = true;
      player.bleedout = 3.0;
      player.alive = true;
      broadcastRoom(room, { type: 'coop_player_down', playerId: player.id, bleedout: 3.0 });
      broadcastHpSync(room);
    } else {
      player.alive = false;
      player.downed = false;
      player.eliminated = true;
      broadcastHpSync(room);
      checkTeamOrSquadDefeat(room);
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
      const cap = room.mode === 'team_2v2' ? 4 : 2;
      if (room.isPublic && room.status === 'waiting' && room.players.length < cap) {
        const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
        openRooms.push({
          code: room.code,
          mode: room.mode,
          hostName: host?.name ?? 'Host',
          mapTheme: room.mapTheme,
          roundsToWin: room.roundsToWin,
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
        room.totalMatchTime += dt;
        // Inter-round pause before resetting players for the next round
        if (room.roundBreakTimer > 0) {
          room.roundBreakTimer = Math.max(0, room.roundBreakTimer - dt);
          if (room.roundBreakTimer <= 0) {
            room.roundNumber += 1;
            resetPlayersForRound(room);
            broadcastRoom(room, {
              type: 'round_start',
              roundNumber: room.roundNumber,
              blueWins: room.blueWins,
              redWins: room.redWins,
              roundsToWin: room.roundsToWin,
              players: toLobbyState(room).players,
            });
            broadcastHpSync(room);
            broadcastRoomState(room);
          }
          continue;
        }
        room.matchTime += dt;
        room.roundTimer += dt;
        // Tick 3s knockdown bleedout unless a living teammate is holding Revive on them
        if (room.mode === 'coop' || room.mode === 'team_2v2') {
          let bleedChanged = false;
          for (const p of room.players) {
            if (p.downed && !p.eliminated) {
              const beingRevived = room.players.some(
                (t) => t.id !== p.id && t.team === p.team && t.alive && !t.downed && t.revivingTargetId === p.id
              );
              if (!beingRevived) {
                p.bleedout = Math.max(0, p.bleedout - dt);
                bleedChanged = true;
                if (p.bleedout <= 0) {
                  p.downed = false;
                  p.eliminated = true;
                  p.alive = false;
                  broadcastRoom(room, { type: 'coop_eliminated', playerId: p.id });
                  broadcastHpSync(room);
                  checkTeamOrSquadDefeat(room);
                }
              }
            }
          }
          if (bleedChanged && Math.round(room.matchTime * 20) % 4 === 0) {
            broadcastHpSync(room);
          }
        }
        if ((room.mode === 'duel_1v1' || room.mode === 'team_2v2') && room.roundTimer >= 150) {
          if (room.mode === 'duel_1v1') {
            const [p1, p2] = room.players;
            if (p1 && p2) {
              const r1 = p1.hp / Math.max(1, p1.maxHp);
              const r2 = p2.hp / Math.max(1, p2.maxHp);
              if (Math.abs(r1 - r2) < 0.001) {
                handleRoundWin(room, null, 'Draw', 'Time up — draw!');
              } else {
                const win = r1 > r2 ? p1 : p2;
                handleRoundWin(room, win.team, win.name, `${win.name} led on HP!`);
              }
            }
          } else {
            const blueHp = room.players.filter((p) => p.team === 'blue').reduce((s, p) => s + p.hp, 0);
            const redHp = room.players.filter((p) => p.team === 'red').reduce((s, p) => s + p.hp, 0);
            if (blueHp === redHp) {
              handleRoundWin(room, null, 'Draw', 'Time up — draw!');
            } else {
              const blueWon = blueHp > redHp;
              handleRoundWin(room, blueWon ? 'blue' : 'red', blueWon ? 'Team Blue' : 'Team Red', 'Led on HP!');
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

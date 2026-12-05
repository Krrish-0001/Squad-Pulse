import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  DEFAULT_AVATAR,
  type ArenaGuard,
  type AvatarConfig,
  type ChatMessage,
  type ClientInputPayload,
  type ColorSurgeState,
  type GameId,
  type GlyphChainState,
  type GlyphTile,
  type PlayMode,
  type RoomPlayer,
  type RoomSnapshot,
  type TeamSide,
  type TeamSize,
  type VaultHeistState,
} from './src/shared/types.ts';
import { isValidGlyphWord } from './src/shared/wordList.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TICK_RATE = 30;
const TICK_MS = Math.round(1000 / TICK_RATE);

const LETTER_BAG =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';
const LETTER_POINTS: Record<string, number> = {
  A: 10, B: 30, C: 30, D: 20, E: 10, F: 40, G: 20, H: 40, I: 10,
  J: 80, K: 50, L: 10, M: 30, N: 10, O: 10, P: 30, Q: 100, R: 10,
  S: 10, T: 10, U: 10, V: 40, W: 40, X: 80, Y: 40, Z: 100,
};

interface InternalRoom {
  code: string;
  hostId: string;
  gameId: GameId;
  teamSize: TeamSize;
  playMode: PlayMode;
  phase: 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'RESULTS';
  countdown: number;
  timeLeft: number;
  tick: number;
  players: Map<string, RoomPlayer>;
  inputs: Map<string, ClientInputPayload>;
  sockets: Map<string, WebSocket>;
  aiGuards: ArenaGuard[];
  chatHistory: ChatMessage[];
  vaultHeist?: VaultHeistState;
  colorSurge?: ColorSurgeState;
  glyphChain?: GlyphChainState;
  winnerTeam?: TeamSide | 'tie';
  mvpPlayerId?: string;
  lastBotWordAt: number;
  lastTickAt: number;
  emptyAt: number | null;
  disconnectTimers: Map<string, ReturnType<typeof setTimeout>>;
}

const rooms = new Map<string, InternalRoom>();
const socketMeta = new Map<WebSocket, { roomCode: string; playerId: string }>();

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? makeInviteCode() : code;
}

function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randomLetter(): string {
  return LETTER_BAG[Math.floor(Math.random() * LETTER_BAG.length)];
}

function createGlyphTile(id: number): GlyphTile {
  const letter = randomLetter();
  const roll = Math.random();
  const multiplier: 1 | 2 | 3 = roll > 0.91 ? 3 : roll > 0.78 ? 2 : 1;
  return {
    id,
    letter,
    points: LETTER_POINTS[letter] || 10,
    multiplier,
    ownerTeam: null,
    claimedBy: null,
  };
}

function createInitialVaultHeist(): VaultHeistState {
  const coreSpots = [
    { x: 480, y: 280, value: 3 },
    { x: 480, y: 120, value: 1 },
    { x: 480, y: 440, value: 1 },
    { x: 310, y: 185, value: 1 },
    { x: 650, y: 185, value: 1 },
    { x: 310, y: 375, value: 1 },
    { x: 650, y: 375, value: 1 },
  ];
  return {
    cores: coreSpots.map((s, idx) => ({
      id: `core_${idx}`,
      x: s.x,
      y: s.y,
      value: s.value,
      active: true,
    })),
    lasers: [
      { id: 'laser_1', x1: 360, y1: 70, x2: 360, y2: 215, active: false },
      { id: 'laser_2', x1: 600, y1: 345, x2: 600, y2: 490, active: false },
      { id: 'laser_3', x1: 420, y1: 280, x2: 540, y2: 280, active: false },
    ],
    teamScores: { emerald: 0, crimson: 0 },
    fxEvents: [],
  };
}

function createInitialColorSurge(): ColorSurgeState {
  const cols = 24;
  const rows = 14;
  return {
    cols,
    rows,
    tileSize: 40,
    tiles: new Array(cols * rows).fill(0),
    boosts: [
      { id: 'boost_1', x: 480, y: 140, type: 'speed', active: true },
      { id: 'boost_2', x: 480, y: 420, type: 'splash', active: true },
      { id: 'boost_3', x: 240, y: 280, type: 'speed', active: true },
      { id: 'boost_4', x: 720, y: 280, type: 'splash', active: true },
    ],
    teamScores: { emerald: 0, crimson: 0 },
    fxEvents: [],
  };
}

function createInitialGlyphChain(): GlyphChainState {
  const tiles: GlyphTile[] = [];
  for (let i = 0; i < 36; i++) {
    tiles.push(createGlyphTile(i));
  }
  // Ensure generous vowels on initial board
  const vowelSpots = [2, 7, 14, 19, 25, 32];
  const vowels = ['A', 'E', 'I', 'O', 'E', 'A'];
  vowelSpots.forEach((idx, i) => {
    tiles[idx].letter = vowels[i];
    tiles[idx].points = 10;
  });
  return {
    size: 6,
    tiles,
    teamScores: { emerald: 0, crimson: 0 },
    activeSelections: {},
    recentWords: [],
    boardRound: 1,
  };
}

function spawnPositionForPlayer(team: TeamSide, index: number): { x: number; y: number } {
  const yOffsets = [170, 240, 320, 390];
  const y = yOffsets[index % yOffsets.length];
  return team === 'emerald' ? { x: 115, y } : { x: ARENA_WIDTH - 115, y };
}

function createAiGuards(room: InternalRoom): ArenaGuard[] {
  if (room.playMode !== 'coop_arena' || room.gameId === 'glyph_chain') return [];
  const count = Math.min(4, Math.max(2, room.teamSize));
  const guards: ArenaGuard[] = [];
  for (let i = 0; i < count; i++) {
    const pos = spawnPositionForPlayer('crimson', i);
    guards.push({
      id: `guard_${i}`,
      name: `Arena Guard ${i + 1}`,
      team: 'crimson',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      carrying: 0,
      stunnedUntil: 0,
    });
  }
  return guards;
}

function serializeRoom(room: InternalRoom): RoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    gameId: room.gameId,
    teamSize: room.teamSize,
    playMode: room.playMode,
    phase: room.phase,
    countdown: Math.ceil(room.countdown),
    timeLeft: Math.max(0, Math.ceil(room.timeLeft)),
    tick: room.tick,
    serverTime: Date.now(),
    players: Array.from(room.players.values()),
    aiGuards: room.aiGuards,
    vaultHeist: room.vaultHeist,
    colorSurge: room.colorSurge,
    glyphChain: room.glyphChain,
    winnerTeam: room.winnerTeam,
    mvpPlayerId: room.mvpPlayerId,
  };
}

function sendJson(ws: WebSocket | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom, type: string, data: unknown): void {
  const raw = JSON.stringify({ type, data });
  for (const ws of room.sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function startMatch(room: InternalRoom): void {
  room.phase = 'COUNTDOWN';
  room.countdown = 3;
  room.tick = 0;
  room.winnerTeam = undefined;
  room.mvpPlayerId = undefined;
  room.lastBotWordAt = Date.now();
  room.timeLeft =
    room.gameId === 'vault_heist' ? 75 : room.gameId === 'color_surge' ? 65 : 90;

  let emeraldIdx = 0;
  let crimsonIdx = 0;
  for (const p of room.players.values()) {
    const idx = p.team === 'emerald' ? emeraldIdx++ : crimsonIdx++;
    const spawn = spawnPositionForPlayer(p.team, idx);
    p.x = spawn.x;
    p.y = spawn.y;
    p.vx = 0;
    p.vy = 0;
    p.score = 0;
    p.coresBanked = 0;
    p.carrying = 0;
    p.dashCd = 0;
    p.pulseCd = 0;
    p.stunnedUntil = 0;
    p.boostedUntil = 0;
    p.ready = false;
  }

  room.aiGuards = createAiGuards(room);
  room.vaultHeist = room.gameId === 'vault_heist' ? createInitialVaultHeist() : undefined;
  room.colorSurge = room.gameId === 'color_surge' ? createInitialColorSurge() : undefined;
  room.glyphChain = room.gameId === 'glyph_chain' ? createInitialGlyphChain() : undefined;

  broadcastRoom(room, 'room_state', serializeRoom(room));
}

function finishMatch(room: InternalRoom): void {
  room.phase = 'RESULTS';
  let emeraldScore = 0;
  let crimsonScore = 0;
  if (room.gameId === 'vault_heist' && room.vaultHeist) {
    emeraldScore = room.vaultHeist.teamScores.emerald;
    crimsonScore = room.vaultHeist.teamScores.crimson;
  } else if (room.gameId === 'color_surge' && room.colorSurge) {
    emeraldScore = room.colorSurge.teamScores.emerald;
    crimsonScore = room.colorSurge.teamScores.crimson;
  } else if (room.gameId === 'glyph_chain' && room.glyphChain) {
    emeraldScore = room.glyphChain.teamScores.emerald;
    crimsonScore = room.glyphChain.teamScores.crimson;
  }

  room.winnerTeam =
    emeraldScore > crimsonScore ? 'emerald' : crimsonScore > emeraldScore ? 'crimson' : 'tie';

  let topPlayer: RoomPlayer | null = null;
  for (const p of room.players.values()) {
    if (!topPlayer || p.score > topPlayer.score) {
      topPlayer = p;
    }
  }
  room.mvpPlayerId = topPlayer?.id;
  broadcastRoom(room, 'room_state', serializeRoom(room));
}

function stepVaultHeist(room: InternalRoom, dt: number, now: number): void {
  const vh = room.vaultHeist;
  if (!vh) return;
  vh.fxEvents = [];

  // Laser cycle: every 4s toggle lasers (active for 1.8s)
  const cycle = (room.tick * TICK_MS) % 4200;
  const laserOn = cycle > 2400;
  vh.lasers.forEach((l, i) => {
    l.active = i === 2 ? !laserOn : laserOn;
  });

  // Respawn inactive cores periodically
  if (room.tick % 45 === 0) {
    for (const c of vh.cores) {
      if (!c.active && Math.random() < 0.45) {
        c.active = true;
      }
    }
  }

  const allEntities: Array<{
    isGuard: boolean;
    id: string;
    team: TeamSide;
    x: number;
    y: number;
    vx: number;
    vy: number;
    carrying: number;
    stunnedUntil: number;
    boostedUntil: number;
    dashCd: number;
    pulseCd: number;
    ref: RoomPlayer | ArenaGuard;
  }> = [];

  for (const p of room.players.values()) {
    allEntities.push({
      isGuard: false,
      id: p.id,
      team: p.team,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      carrying: p.carrying,
      stunnedUntil: p.stunnedUntil,
      boostedUntil: p.boostedUntil,
      dashCd: p.dashCd,
      pulseCd: p.pulseCd,
      ref: p,
    });
  }

  for (const g of room.aiGuards) {
    allEntities.push({
      isGuard: true,
      id: g.id,
      team: g.team,
      x: g.x,
      y: g.y,
      vx: g.vx,
      vy: g.vy,
      carrying: g.carrying,
      stunnedUntil: g.stunnedUntil,
      boostedUntil: 0,
      dashCd: 0,
      pulseCd: 0,
      ref: g,
    });
  }

  // Move AI guards
  for (const g of room.aiGuards) {
    if (g.stunnedUntil > now) {
      g.vx = 0;
      g.vy = 0;
      continue;
    }
    let tx = ARENA_WIDTH - 90;
    let ty = ARENA_HEIGHT / 2;
    if (g.carrying < 2) {
      let bestDist = Infinity;
      for (const c of vh.cores) {
        if (!c.active) continue;
        const d = Math.hypot(c.x - g.x, c.y - g.y);
        if (d < bestDist) {
          bestDist = d;
          tx = c.x;
          ty = c.y;
        }
      }
    }
    const dx = tx - g.x;
    const dy = ty - g.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 155;
    g.vx = (dx / len) * speed;
    g.vy = (dy / len) * speed;
    g.x = clamp(g.x + g.vx * dt, 36, ARENA_WIDTH - 36);
    g.y = clamp(g.y + g.vy * dt, 36, ARENA_HEIGHT - 36);
  }

  // Move Human players + process Dash & Pulse
  for (const p of room.players.values()) {
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.pulseCd = Math.max(0, p.pulseCd - dt);
    const input = room.inputs.get(p.id);
    if (p.stunnedUntil > now) {
      p.vx = 0;
      p.vy = 0;
      continue;
    }
    let dx = input ? clamp(input.dx, -1, 1) : 0;
    let dy = input ? clamp(input.dy, -1, 1) : 0;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    if (input?.dash && p.dashCd <= 0 && mag > 0.05) {
      p.dashCd = 1.8;
      p.boostedUntil = now + 180;
    }
    if (input?.pulse && p.pulseCd <= 0) {
      p.pulseCd = 3.5;
      vh.fxEvents.push({
        id: makeId('fx'),
        type: 'stun',
        x: p.x,
        y: p.y,
        color: p.team === 'emerald' ? '#10B981' : '#F43F5E',
      });
      // Stun nearby enemies
      for (const other of room.players.values()) {
        if (other.team !== p.team && Math.hypot(other.x - p.x, other.y - p.y) < 120) {
          other.stunnedUntil = now + 1300;
          if (other.carrying > 0) {
            other.carrying = Math.max(0, other.carrying - 1);
          }
          p.score += 35;
        }
      }
      for (const g of room.aiGuards) {
        if (g.team !== p.team && Math.hypot(g.x - p.x, g.y - p.y) < 120) {
          g.stunnedUntil = now + 1600;
          g.carrying = 0;
          p.score += 35;
        }
      }
    }
    if (input) {
      input.dash = false;
      input.pulse = false;
    }

    const speed = p.boostedUntil > now ? 470 : 245;
    p.vx = dx * speed;
    p.vy = dy * speed;
    p.x = clamp(p.x + p.vx * dt, 34, ARENA_WIDTH - 34);
    p.y = clamp(p.y + p.vy * dt, 34, ARENA_HEIGHT - 34);
  }

  // Pick up cores, check lasers, bank cores
  const checkEntityInteractions = (ent: RoomPlayer | ArenaGuard, isGuard: boolean) => {
    if (ent.stunnedUntil > now) return;

    // Core pickup
    if (ent.carrying < 3) {
      for (const c of vh.cores) {
        if (c.active && Math.hypot(c.x - ent.x, c.y - ent.y) < 28) {
          c.active = false;
          ent.carrying = Math.min(3, ent.carrying + c.value);
          if (!isGuard) {
            (ent as RoomPlayer).score += 20 * c.value;
          }
          vh.fxEvents.push({
            id: makeId('fx'),
            type: 'pickup',
            x: c.x,
            y: c.y,
            color: '#F59E0B',
          });
          break;
        }
      }
    }

    // Laser collision
    for (const l of vh.lasers) {
      if (!l.active) continue;
      const minX = Math.min(l.x1, l.x2) - 14;
      const maxX = Math.max(l.x1, l.x2) + 14;
      const minY = Math.min(l.y1, l.y2) - 14;
      const maxY = Math.max(l.y1, l.y2) + 14;
      if (ent.x >= minX && ent.x <= maxX && ent.y >= minY && ent.y <= maxY) {
        ent.stunnedUntil = now + 900;
        if (ent.carrying > 0) ent.carrying -= 1;
        vh.fxEvents.push({
          id: makeId('fx'),
          type: 'hit',
          x: ent.x,
          y: ent.y,
          color: '#EF4444',
        });
        break;
      }
    }

    // Extraction zone banking
    const bankX = ent.team === 'emerald' ? 76 : ARENA_WIDTH - 76;
    const bankY = ARENA_HEIGHT / 2;
    if (ent.carrying > 0 && Math.hypot(ent.x - bankX, ent.y - bankY) < 62) {
      const gained = ent.carrying * 100;
      vh.teamScores[ent.team] += gained;
      if (!isGuard) {
        const p = ent as RoomPlayer;
        p.score += gained;
        p.coresBanked += ent.carrying;
      }
      vh.fxEvents.push({
        id: makeId('fx'),
        type: 'bank',
        x: bankX,
        y: bankY,
        color: ent.team === 'emerald' ? '#10B981' : '#F43F5E',
        label: `+${gained}`,
      });
      ent.carrying = 0;
    }
  };

  for (const p of room.players.values()) checkEntityInteractions(p, false);
  for (const g of room.aiGuards) checkEntityInteractions(g, true);
}

function paintTiles(
  cs: ColorSurgeState,
  cx: number,
  cy: number,
  team: TeamSide,
  radiusTiles: number
): number {
  const teamVal = team === 'emerald' ? 1 : 2;
  const col = Math.floor(cx / cs.tileSize);
  const row = Math.floor(cy / cs.tileSize);
  let newlyPainted = 0;
  for (let dr = -radiusTiles; dr <= radiusTiles; dr++) {
    for (let dc = -radiusTiles; dc <= radiusTiles; dc++) {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < cs.rows && c >= 0 && c < cs.cols) {
        const idx = r * cs.cols + c;
        if (cs.tiles[idx] !== teamVal) {
          cs.tiles[idx] = teamVal;
          newlyPainted++;
        }
      }
    }
  }
  return newlyPainted;
}

function stepColorSurge(room: InternalRoom, dt: number, now: number): void {
  const cs = room.colorSurge;
  if (!cs) return;
  cs.fxEvents = [];

  if (room.tick % 90 === 0) {
    for (const b of cs.boosts) {
      if (!b.active && Math.random() < 0.6) b.active = true;
    }
  }

  for (const g of room.aiGuards) {
    const angle = (room.tick * 0.08 + (g.id.charCodeAt(g.id.length - 1) || 1)) % (Math.PI * 2);
    const tx = ARENA_WIDTH / 2 + Math.cos(angle) * 280;
    const ty = ARENA_HEIGHT / 2 + Math.sin(angle * 1.4) * 185;
    const dx = tx - g.x;
    const dy = ty - g.y;
    const len = Math.hypot(dx, dy) || 1;
    g.vx = (dx / len) * 165;
    g.vy = (dy / len) * 165;
    g.x = clamp(g.x + g.vx * dt, 24, ARENA_WIDTH - 24);
    g.y = clamp(g.y + g.vy * dt, 24, ARENA_HEIGHT - 24);
    paintTiles(cs, g.x, g.y, g.team, 0);
  }

  for (const p of room.players.values()) {
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.pulseCd = Math.max(0, p.pulseCd - dt);
    const input = room.inputs.get(p.id);

    let dx = input ? clamp(input.dx, -1, 1) : 0;
    let dy = input ? clamp(input.dy, -1, 1) : 0;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    let paintRadius = 0;
    if (input?.dash && p.dashCd <= 0 && mag > 0.05) {
      p.dashCd = 1.6;
      p.boostedUntil = Math.max(p.boostedUntil, now + 260);
      paintRadius = 1;
    }
    if (input?.pulse && p.pulseCd <= 0) {
      p.pulseCd = 3.2;
      const painted = paintTiles(cs, p.x, p.y, p.team, 1);
      p.score += painted * 15;
      cs.fxEvents.push({
        id: makeId('fx'),
        type: 'splash',
        x: p.x,
        y: p.y,
        color: p.team === 'emerald' ? '#10B981' : '#F43F5E',
      });
    }
    if (input) {
      input.dash = false;
      input.pulse = false;
    }

    const speed = p.boostedUntil > now ? 410 : 255;
    p.vx = dx * speed;
    p.vy = dy * speed;
    p.x = clamp(p.x + p.vx * dt, 24, ARENA_WIDTH - 24);
    p.y = clamp(p.y + p.vy * dt, 24, ARENA_HEIGHT - 24);

    const painted = paintTiles(cs, p.x, p.y, p.team, paintRadius);
    if (painted > 0) {
      p.score += painted * 12;
    }

    for (const b of cs.boosts) {
      if (b.active && Math.hypot(b.x - p.x, b.y - p.y) < 30) {
        b.active = false;
        if (b.type === 'speed') {
          p.boostedUntil = now + 2600;
        } else {
          const splashCount = paintTiles(cs, p.x, p.y, p.team, 2);
          p.score += splashCount * 15;
          cs.fxEvents.push({
            id: makeId('fx'),
            type: 'splash',
            x: p.x,
            y: p.y,
            color: p.team === 'emerald' ? '#10B981' : '#F43F5E',
          });
        }
      }
    }
  }

  let emeraldCount = 0;
  let crimsonCount = 0;
  for (const t of cs.tiles) {
    if (t === 1) emeraldCount++;
    else if (t === 2) crimsonCount++;
  }
  cs.teamScores = { emerald: emeraldCount, crimson: crimsonCount };
}

function stepGlyphChain(room: InternalRoom, now: number): void {
  const gc = room.glyphChain;
  if (!gc) return;

  // In Co-op Arena mode, Arena Cipher Rival claims a word every ~9.5s to keep tension brisk
  if (room.playMode === 'coop_arena' && now - room.lastBotWordAt > 9500) {
    room.lastBotWordAt = now;
    const bonusPts = 45 + Math.floor(Math.random() * 45);
    gc.teamScores.crimson += bonusPts;
    const sampleWords = ['CIPHER', 'VAULT', 'PULSE', 'RUNE', 'SPARK', 'NEXUS'];
    const word = sampleWords[Math.floor(Math.random() * sampleWords.length)];
    gc.recentWords = [
      {
        id: makeId('w'),
        word,
        playerName: 'Arena Cipher',
        team: 'crimson',
        points: bonusPts,
      },
      ...gc.recentWords.slice(0, 7),
    ];
  }
}

function areTilesAdjacent(a: number, b: number, size: number): boolean {
  const ar = Math.floor(a / size);
  const ac = a % size;
  const br = Math.floor(b / size);
  const bc = b % size;
  return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1 && a !== b;
}

// Main 30Hz Simulation Ticker
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    // Cleanup abandoned empty rooms after 3 minutes
    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;
    if (connectedCount === 0) {
      if (!room.emptyAt) room.emptyAt = now;
      if (now - room.emptyAt > 180000) {
        rooms.delete(code);
      }
      continue;
    }
    room.emptyAt = null;

    const dt = Math.min((now - room.lastTickAt) / 1000, 0.05);
    room.lastTickAt = now;

    if (room.phase === 'COUNTDOWN') {
      room.countdown -= dt;
      if (room.countdown <= 0) {
        room.phase = 'PLAYING';
        room.countdown = 0;
        broadcastRoom(room, 'room_state', serializeRoom(room));
      } else if (room.tick % 10 === 0) {
        broadcastRoom(room, 'room_state', serializeRoom(room));
      }
      room.tick++;
      continue;
    }

    if (room.phase !== 'PLAYING') continue;

    room.tick++;
    room.timeLeft -= dt;

    if (room.gameId === 'vault_heist') {
      stepVaultHeist(room, dt, now);
    } else if (room.gameId === 'color_surge') {
      stepColorSurge(room, dt, now);
    } else if (room.gameId === 'glyph_chain') {
      stepGlyphChain(room, now);
    }

    if (room.timeLeft <= 0) {
      finishMatch(room);
    } else if (room.gameId !== 'glyph_chain' || room.tick % 10 === 0) {
      broadcastRoom(room, 'room_state', serializeRoom(room));
    }
  }
}, TICK_MS);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({
      code: room.code,
      gameId: room.gameId,
      teamSize: room.teamSize,
      playMode: room.playMode,
      phase: room.phase,
      playerCount: room.players.size,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: { type: string; data?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const data = msg.data || {};

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong', data: { t: data.t, s: Date.now() } });
        return;
      }

      if (msg.type === 'create_room') {
        const code = makeInviteCode();
        const playerId = String(data.playerId || makeId('p'));
        const uid = String(data.uid || playerId);
        const name = String(data.name || 'Player').slice(0, 24);
        const avatar = (data.avatar as AvatarConfig) || DEFAULT_AVATAR;
        const gameId = (['vault_heist', 'color_surge', 'glyph_chain'].includes(String(data.gameId))
          ? data.gameId
          : 'vault_heist') as GameId;
        const rawTeamSize = Number(data.teamSize);
        const teamSize = (rawTeamSize >= 1 && rawTeamSize <= 4 ? rawTeamSize : 2) as TeamSize;
        const playMode = (data.playMode === 'versus_teams' ? 'versus_teams' : 'coop_arena') as PlayMode;

        const player: RoomPlayer = {
          id: playerId,
          uid,
          name,
          team: 'emerald',
          ready: true,
          connected: true,
          avatar,
          score: 0,
          coresBanked: 0,
          x: 115,
          y: 280,
          vx: 0,
          vy: 0,
          dashCd: 0,
          pulseCd: 0,
          stunnedUntil: 0,
          carrying: 0,
          boostedUntil: 0,
          lastInputSeq: 0,
        };

        const room: InternalRoom = {
          code,
          hostId: playerId,
          gameId,
          teamSize,
          playMode,
          phase: 'LOBBY',
          countdown: 0,
          timeLeft: 75,
          tick: 0,
          players: new Map([[playerId, player]]),
          inputs: new Map(),
          sockets: new Map([[playerId, ws]]),
          aiGuards: [],
          chatHistory: [],
          lastBotWordAt: Date.now(),
          lastTickAt: Date.now(),
          emptyAt: null,
          disconnectTimers: new Map(),
        };

        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, playerId });
        sendJson(ws, { type: 'joined_room', data: { room: serializeRoom(room), chat: room.chatHistory, playerId } });
        return;
      }

      if (msg.type === 'join_room') {
        const code = String(data.code || '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room_error', data: { message: `No active lobby found for invite code "${code}".` } });
          return;
        }
        const playerId = String(data.playerId || makeId('p'));
        const uid = String(data.uid || playerId);
        const name = String(data.name || 'Player').slice(0, 24);
        const avatar = (data.avatar as AvatarConfig) || DEFAULT_AVATAR;

        // Clear any pending grace-period removal timer for this player
        const pendingTimer = room.disconnectTimers.get(playerId);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          room.disconnectTimers.delete(playerId);
        }

        // Reconnect existing player seamlessly
        const existing = room.players.get(playerId);
        if (existing) {
          existing.connected = true;
          existing.name = name;
          existing.avatar = avatar;
          room.sockets.set(playerId, ws);
          socketMeta.set(ws, { roomCode: code, playerId });
          if (!room.players.has(room.hostId)) {
            room.hostId = playerId;
          }
          sendJson(ws, { type: 'joined_room', data: { room: serializeRoom(room), chat: room.chatHistory, playerId } });
          broadcastRoom(room, 'room_state', serializeRoom(room));
          return;
        }

        const emeraldCount = Array.from(room.players.values()).filter((p) => p.team === 'emerald').length;
        const crimsonCount = Array.from(room.players.values()).filter((p) => p.team === 'crimson').length;

        const maxPlayers = room.playMode === 'coop_arena' ? room.teamSize : room.teamSize * 2;
        if (room.players.size >= maxPlayers) {
          sendJson(ws, { type: 'room_error', data: { message: `Squad "${code}" is full (${maxPlayers}/${maxPlayers} players).` } });
          return;
        }

        let assignedTeam: TeamSide = 'emerald';
        if (room.playMode === 'versus_teams') {
          if (emeraldCount >= room.teamSize) assignedTeam = 'crimson';
          else if (crimsonCount < emeraldCount) assignedTeam = 'crimson';
        }

        const teamIdx = assignedTeam === 'emerald' ? emeraldCount : crimsonCount;
        const spawn = spawnPositionForPlayer(assignedTeam, teamIdx);
        const player: RoomPlayer = {
          id: playerId,
          uid,
          name,
          team: assignedTeam,
          ready: false,
          connected: true,
          avatar,
          score: 0,
          coresBanked: 0,
          x: spawn.x,
          y: spawn.y,
          vx: 0,
          vy: 0,
          dashCd: 0,
          pulseCd: 0,
          stunnedUntil: 0,
          carrying: 0,
          boostedUntil: 0,
          lastInputSeq: 0,
        };

        room.players.set(playerId, player);
        room.sockets.set(playerId, ws);
        socketMeta.set(ws, { roomCode: code, playerId });

        if (!room.players.has(room.hostId)) {
          room.hostId = playerId;
        }

        sendJson(ws, { type: 'joined_room', data: { room: serializeRoom(room), chat: room.chatHistory, playerId } });
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (!player) return;

      if (msg.type === 'update_profile_sync') {
        if (typeof data.name === 'string' && data.name.trim()) {
          player.name = data.name.trim().slice(0, 24);
        }
        if (data.avatar) {
          player.avatar = data.avatar as AvatarConfig;
        }
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'update_room_settings' && room.hostId === player.id && room.phase === 'LOBBY') {
        const emeraldCount = Array.from(room.players.values()).filter((p) => p.team === 'emerald').length;
        const crimsonCount = Array.from(room.players.values()).filter((p) => p.team === 'crimson').length;
        const nextMode: PlayMode =
          data.playMode === 'coop_arena' || data.playMode === 'versus_teams'
            ? data.playMode
            : room.playMode;
        const rawTs = Number(data.teamSize);
        const nextTs: TeamSize =
          rawTs >= 1 && rawTs <= 4 ? (rawTs as TeamSize) : room.teamSize;

        if (nextMode === 'coop_arena' && room.players.size > nextTs) {
          sendJson(ws, {
            type: 'room_error',
            data: {
              message: `Co-op Squad requires Team Size ${room.players.size} or higher for ${room.players.size} joined players.`,
            },
          });
          return;
        }
        if (nextMode === 'versus_teams' && (emeraldCount > nextTs || crimsonCount > nextTs)) {
          sendJson(ws, {
            type: 'room_error',
            data: {
              message: `Cannot set Team Size below current squad occupancy (${Math.max(emeraldCount, crimsonCount)} players).`,
            },
          });
          return;
        }

        if (['vault_heist', 'color_surge', 'glyph_chain'].includes(String(data.gameId))) {
          room.gameId = data.gameId as GameId;
        }
        room.teamSize = nextTs;
        room.playMode = nextMode;
        if (room.playMode === 'coop_arena') {
          for (const p of room.players.values()) p.team = 'emerald';
        }
        sendJson(ws, { type: 'room_error', data: { message: '' } });
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'switch_team' && room.phase === 'LOBBY' && room.playMode === 'versus_teams') {
        const nextTeam: TeamSide = player.team === 'emerald' ? 'crimson' : 'emerald';
        const count = Array.from(room.players.values()).filter((p) => p.team === nextTeam).length;
        if (count < room.teamSize) {
          player.team = nextTeam;
          broadcastRoom(room, 'room_state', serializeRoom(room));
        }
        return;
      }

      if (msg.type === 'toggle_ready' && room.phase === 'LOBBY') {
        player.ready = !player.ready;
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'start_match' && room.hostId === player.id) {
        startMatch(room);
        return;
      }

      if (msg.type === 'return_lobby' && room.hostId === player.id) {
        room.phase = 'LOBBY';
        room.aiGuards = [];
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'player_input' && room.phase === 'PLAYING') {
        const seq = Number(data.seq) || 0;
        const prev = room.inputs.get(player.id);
        room.inputs.set(player.id, {
          seq,
          dx: Number(data.dx) || 0,
          dy: Number(data.dy) || 0,
          dash: Boolean(data.dash) || Boolean(prev?.dash),
          pulse: Boolean(data.pulse) || Boolean(prev?.pulse),
        });
        player.lastInputSeq = seq;
        return;
      }

      if (msg.type === 'glyph_select' && room.phase === 'PLAYING' && room.glyphChain) {
        const indices = Array.isArray(data.indices)
          ? data.indices.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 36)
          : [];
        room.glyphChain.activeSelections[player.id] = indices.slice(0, 7);
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'glyph_submit' && room.phase === 'PLAYING' && room.glyphChain) {
        const gc = room.glyphChain;
        const indices = Array.isArray(data.indices)
          ? data.indices.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 36)
          : [];
        const unique = new Set(indices);
        if (unique.size !== indices.length || indices.length < 3 || indices.length > 7) {
          sendJson(ws, { type: 'glyph_feedback', data: { ok: false, reason: 'Select 3–7 connected tiles.' } });
          return;
        }
        for (let i = 1; i < indices.length; i++) {
          if (!areTilesAdjacent(indices[i - 1], indices[i], gc.size)) {
            sendJson(ws, { type: 'glyph_feedback', data: { ok: false, reason: 'Tiles must connect edge or corner.' } });
            return;
          }
        }
        const word = indices.map((i) => gc.tiles[i].letter).join('');
        if (!isValidGlyphWord(word)) {
          sendJson(ws, { type: 'glyph_feedback', data: { ok: false, reason: `"${word}" is not in the arena lexicon.` } });
          return;
        }

        let base = 0;
        let mult = 1;
        for (const idx of indices) {
          base += gc.tiles[idx].points;
          if (gc.tiles[idx].multiplier > mult) mult = gc.tiles[idx].multiplier;
        }
        const lengthBonus = indices.length >= 5 ? 50 : indices.length === 4 ? 20 : 0;
        const totalPoints = base * mult + lengthBonus;

        player.score += totalPoints;
        gc.teamScores[player.team] += totalPoints;
        gc.activeSelections[player.id] = [];

        for (const idx of indices) {
          const fresh = createGlyphTile(idx);
          fresh.ownerTeam = player.team;
          fresh.claimedBy = player.id;
          gc.tiles[idx] = fresh;
        }

        gc.recentWords = [
          {
            id: makeId('w'),
            word,
            playerName: player.name,
            team: player.team,
            points: totalPoints,
          },
          ...gc.recentWords.slice(0, 7),
        ];

        sendJson(ws, { type: 'glyph_feedback', data: { ok: true, word, points: totalPoints } });
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'glyph_shuffle' && room.phase === 'PLAYING' && room.glyphChain) {
        const gc = room.glyphChain;
        gc.boardRound += 1;
        for (let i = 0; i < gc.tiles.length; i++) {
          const prevTeam = gc.tiles[i].ownerTeam;
          const fresh = createGlyphTile(i);
          fresh.ownerTeam = prevTeam;
          gc.tiles[i] = fresh;
        }
        gc.activeSelections = {};
        broadcastRoom(room, 'room_state', serializeRoom(room));
        return;
      }

      if (msg.type === 'chat_send') {
        const text = String(data.text || '').trim().slice(0, 180);
        if (!text) return;
        const channel = data.channel === 'team' ? 'team' : 'all';
        const chatMsg: ChatMessage = {
          id: makeId('msg'),
          senderId: player.id,
          senderName: player.name,
          senderTeam: player.team,
          senderAvatar: player.avatar,
          channel,
          text,
          isPing: Boolean(data.isPing),
          createdAt: Date.now(),
        };
        room.chatHistory = [...room.chatHistory.slice(-49), chatMsg];
        for (const [pid, targetWs] of room.sockets.entries()) {
          const recipient = room.players.get(pid);
          if (!recipient) continue;
          if (channel === 'all' || recipient.team === player.team) {
            sendJson(targetWs, { type: 'chat_message', data: chatMsg });
          }
        }
        return;
      }

      if (msg.type === 'leave_room') {
        const pending = room.disconnectTimers.get(player.id);
        if (pending) {
          clearTimeout(pending);
          room.disconnectTimers.delete(player.id);
        }
        room.players.delete(player.id);
        room.sockets.delete(player.id);
        socketMeta.delete(ws);
        if (room.hostId === player.id) {
          const nextHost =
            Array.from(room.players.values()).find((pl) => pl.connected)?.id ||
            room.players.keys().next().value;
          if (nextHost) room.hostId = nextHost;
        }
        broadcastRoom(room, 'room_state', serializeRoom(room));
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      socketMeta.delete(ws);
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const p = room.players.get(meta.playerId);
      if (p) {
        p.connected = false;
        room.sockets.delete(meta.playerId);
        if (room.phase === 'LOBBY') {
          const existingTimer = room.disconnectTimers.get(meta.playerId);
          if (existingTimer) clearTimeout(existingTimer);
          // 25s grace window so mobile/desktop users switching tabs to share invites keep their host & slot
          const timer = setTimeout(() => {
            room.disconnectTimers.delete(meta.playerId);
            const currentPlayer = room.players.get(meta.playerId);
            if (!currentPlayer || currentPlayer.connected || room.phase !== 'LOBBY') return;
            room.players.delete(meta.playerId);
            if (room.hostId === meta.playerId) {
              const nextHost =
                Array.from(room.players.values()).find((pl) => pl.connected)?.id ||
                room.players.keys().next().value;
              if (nextHost) room.hostId = nextHost;
            }
            broadcastRoom(room, 'room_state', serializeRoom(room));
          }, 25000);
          room.disconnectTimers.set(meta.playerId, timer);
        }
        broadcastRoom(room, 'room_state', serializeRoom(room));
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SquadPulse Arena server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

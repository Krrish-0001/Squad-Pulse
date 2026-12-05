export type GameId = 'vault_heist' | 'color_surge' | 'glyph_chain';
export type MostPlayedGame = GameId | 'none';
export type TeamSize = 1 | 2 | 3 | 4;
export type TeamSide = 'emerald' | 'crimson';
export type PlayMode = 'coop_arena' | 'versus_teams';
export type RoomPhase = 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'RESULTS';

export interface AvatarConfig {
  chassis: string;
  visor: string;
  crest: string;
  palette: string;
  aura: string;
}

export const DEFAULT_AVATAR: AvatarConfig = {
  chassis: 'striker',
  visor: 'chevron',
  crest: 'fin',
  palette: 'emerald_volt',
  aura: 'pulse_ring',
};

export interface TaskProgressCounters {
  matchesPlayed: number;
  wins: number;
  likesGiven: number;
  chatMessages: number;
  vaultCores: number;
  surgeScore: number;
  glyphScore: number;
  squadWins: number;
  challengesSent: number;
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  isPublicProfile: boolean;
  avatar: AvatarConfig;
  unlockedCosmetics: string[];
  xp: number;
  level: number;
  coins: number;
  matchesPlayed: number;
  wins: number;
  likesReceived: number;
  mostPlayedGame: MostPlayedGame;
  gameCounts: Record<GameId, number>;
  highScores: Record<GameId, number>;
  completedTaskIds: string[];
  taskProgress: TaskProgressCounters;
}

export interface FriendChallenge {
  id: string;
  code: string;
  creatorUid: string;
  creatorName: string;
  creatorAvatar: AvatarConfig;
  gameId: GameId;
  targetScore: number;
  taunt: string;
  status: 'open' | 'accepted' | 'completed';
  acceptedByUid: string;
  acceptedByName: string;
  winnerUid: string;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoomPlayer {
  id: string;
  uid: string;
  name: string;
  team: TeamSide;
  ready: boolean;
  connected: boolean;
  avatar: AvatarConfig;
  score: number;
  coresBanked: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dashCd: number;
  pulseCd: number;
  stunnedUntil: number;
  carrying: number;
  boostedUntil: number;
  lastInputSeq: number;
}

export interface ArenaGuard {
  id: string;
  name: string;
  team: TeamSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  carrying: number;
  stunnedUntil: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderTeam: TeamSide;
  senderAvatar: AvatarConfig;
  channel: 'team' | 'all';
  text: string;
  isPing?: boolean;
  createdAt: number;
}

export interface FxEvent {
  id: string;
  type: 'bank' | 'stun' | 'hit' | 'pickup' | 'splash' | 'word';
  x: number;
  y: number;
  color: string;
  label?: string;
}

export interface VaultCore {
  id: string;
  x: number;
  y: number;
  value: number;
  active: boolean;
}

export interface LaserHazard {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
}

export interface VaultHeistState {
  cores: VaultCore[];
  lasers: LaserHazard[];
  teamScores: Record<TeamSide, number>;
  fxEvents: FxEvent[];
}

export interface SurgeBoost {
  id: string;
  x: number;
  y: number;
  type: 'speed' | 'splash';
  active: boolean;
}

export interface ColorSurgeState {
  cols: number;
  rows: number;
  tileSize: number;
  tiles: number[]; // 0 = neutral, 1 = emerald, 2 = crimson
  boosts: SurgeBoost[];
  teamScores: Record<TeamSide, number>;
  fxEvents: FxEvent[];
}

export interface GlyphTile {
  id: number;
  letter: string;
  points: number;
  multiplier: 1 | 2 | 3;
  ownerTeam: TeamSide | null;
  claimedBy: string | null;
}

export interface GlyphChainState {
  size: number;
  tiles: GlyphTile[];
  teamScores: Record<TeamSide, number>;
  activeSelections: Record<string, number[]>;
  recentWords: {
    id: string;
    word: string;
    playerName: string;
    team: TeamSide;
    points: number;
  }[];
  boardRound: number;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  gameId: GameId;
  teamSize: TeamSize;
  playMode: PlayMode;
  phase: RoomPhase;
  countdown: number;
  timeLeft: number;
  tick: number;
  serverTime: number;
  players: RoomPlayer[];
  aiGuards: ArenaGuard[];
  vaultHeist?: VaultHeistState;
  colorSurge?: ColorSurgeState;
  glyphChain?: GlyphChainState;
  winnerTeam?: TeamSide | 'tie';
  mvpPlayerId?: string;
}

export interface ClientInputPayload {
  seq: number;
  dx: number;
  dy: number;
  dash: boolean;
  pulse: boolean;
}

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 560;

export type SupportTicketCategory = 'bug' | 'multiplayer' | 'controls' | 'account' | 'other';
export type SupportTicketGameId = 'general' | GameId;

export interface SupportTicket {
  id: string;
  uid: string;
  reporterName: string;
  category: SupportTicketCategory;
  gameId: SupportTicketGameId;
  subject: string;
  description: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GameReview {
  id: string;
  uid: string;
  reviewerName: string;
  gameId: GameId;
  rating: number;
  comment: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

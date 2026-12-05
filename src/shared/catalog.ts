import { GameId, MostPlayedGame, TaskProgressCounters, UserPublicProfile } from './types';

export const HERO_ART_URL = '/src/assets/images/squadpulse_hero_arena_1796482318591.jpg';

export interface GameMeta {
  id: GameId;
  title: string;
  tagline: string;
  description: string;
  controlsDesktop: string;
  controlsTouch: string;
  durationSec: number;
  imageUrl: string;
  accentHex: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'vault_heist',
    title: 'Vault Heist',
    tagline: 'Tactical Core Extraction',
    description:
      'Dash through pulsing laser gates, grab amber energy cores, stun rivals with Pulse waves, and bank loot at your extraction vault.',
    controlsDesktop: 'WASD / Arrows Move · Space Dash · E Pulse',
    controlsTouch: 'Virtual Thumbpad Move · Dash & Pulse Buttons',
    durationSec: 75,
    imageUrl: '/src/assets/images/game_vault_heist_1796482318246.jpg',
    accentHex: '#F59E0B',
  },
  {
    id: 'color_surge',
    title: 'Color Surge',
    tagline: 'Real-Time Turf Clash',
    description:
      'Glide across the grid arena to claim territory in your squad color, trigger Splash bursts, and ride speed pads before time expires.',
    controlsDesktop: 'WASD / Arrows Move · Space Dash · E Splash Burst',
    controlsTouch: 'Virtual Thumbpad Move · Dash & Burst Buttons',
    durationSec: 65,
    imageUrl: '/src/assets/images/game_color_surge_1796482318589.jpg',
    accentHex: '#10B981',
  },
  {
    id: 'glyph_chain',
    title: 'Glyph Chain',
    tagline: 'Cooperative Lexicon Duel',
    description:
      'Link adjacent letter runes in real time with your squad to forge high-multiplier words while teammates highlight live paths.',
    controlsDesktop: 'Click or Drag Connected Tiles · Enter Submit · Esc Clear',
    controlsTouch: 'Tap Connected Tiles · Tap Submit Word',
    durationSec: 90,
    imageUrl: '/src/assets/images/game_glyph_chain_1796482319415.jpg',
    accentHex: '#38BDF8',
  },
];

export type CosmeticSlot = 'chassis' | 'visor' | 'crest' | 'palette' | 'aura';

export interface CosmeticItem {
  id: string;
  slot: CosmeticSlot;
  name: string;
  costCoins: number;
  minLevel?: number;
  unlockHint: string;
  primaryHex?: string;
  secondaryHex?: string;
}

export const COSMETIC_ITEMS: CosmeticItem[] = [
  // Chassis
  { id: 'striker', slot: 'chassis', name: 'Striker Frame', costCoins: 0, unlockHint: 'Starter' },
  { id: 'tactician', slot: 'chassis', name: 'Tactician Hex', costCoins: 0, unlockHint: 'Starter' },
  { id: 'nomad', slot: 'chassis', name: 'Nomad Aero', costCoins: 150, unlockHint: '150 Coins' },
  { id: 'vanguard', slot: 'chassis', name: 'Vanguard Armor', costCoins: 320, unlockHint: '320 Coins or Tier 4 Task' },
  { id: 'phantom', slot: 'chassis', name: 'Phantom Wing', costCoins: 450, minLevel: 4, unlockHint: 'Lv 4 · 450 Coins' },

  // Visor
  { id: 'chevron', slot: 'visor', name: 'Chevron Optics', costCoins: 0, unlockHint: 'Starter' },
  { id: 'cyclops', slot: 'visor', name: 'Mono Lens', costCoins: 0, unlockHint: 'Starter' },
  { id: 'twin_arc', slot: 'visor', name: 'Twin Arc', costCoins: 100, unlockHint: '100 Coins or Tier 1 Task' },
  { id: 'prism', slot: 'visor', name: 'Prism Visor', costCoins: 240, unlockHint: '240 Coins or Tier 3 Task' },
  { id: 'apex_x', slot: 'visor', name: 'Apex Cross', costCoins: 380, minLevel: 5, unlockHint: 'Lv 5 · 380 Coins' },

  // Crest
  { id: 'none', slot: 'crest', name: 'Clean Helm', costCoins: 0, unlockHint: 'Starter' },
  { id: 'fin', slot: 'crest', name: 'Aero Fin', costCoins: 0, unlockHint: 'Starter' },
  { id: 'halo', slot: 'crest', name: 'Solar Halo', costCoins: 200, unlockHint: '200 Coins' },
  { id: 'kitsune', slot: 'crest', name: 'Kitsune Ears', costCoins: 320, unlockHint: '320 Coins or Tier 3 Task' },
  { id: 'crown', slot: 'crest', name: 'Sovereign Crown', costCoins: 600, minLevel: 6, unlockHint: 'Lv 6 · 600 Coins' },

  // Palettes
  { id: 'emerald_volt', slot: 'palette', name: 'Emerald Volt', costCoins: 0, unlockHint: 'Starter', primaryHex: '#10B981', secondaryHex: '#064E3B' },
  { id: 'cobalt_tide', slot: 'palette', name: 'Cobalt Tide', costCoins: 0, unlockHint: 'Starter', primaryHex: '#38BDF8', secondaryHex: '#0C4A6E' },
  { id: 'crimson_flare', slot: 'palette', name: 'Crimson Flare', costCoins: 0, unlockHint: 'Starter', primaryHex: '#F43F5E', secondaryHex: '#881337' },
  { id: 'amber_solar', slot: 'palette', name: 'Amber Solar', costCoins: 0, unlockHint: 'Starter', primaryHex: '#F59E0B', secondaryHex: '#78350F' },
  { id: 'obsidian_gold', slot: 'palette', name: 'Obsidian Gold', costCoins: 300, unlockHint: '300 Coins', primaryHex: '#EAB308', secondaryHex: '#1E293B' },
  { id: 'aurora_mint', slot: 'palette', name: 'Aurora Mint', costCoins: 500, unlockHint: '500 Coins or Tier 5 Task', primaryHex: '#2DD4BF', secondaryHex: '#312E81' },

  // Aura
  { id: 'none_aura', slot: 'aura', name: 'No Aura', costCoins: 0, unlockHint: 'Starter' },
  { id: 'pulse_ring', slot: 'aura', name: 'Pulse Ring', costCoins: 0, unlockHint: 'Starter' },
  { id: 'orbit_sparks', slot: 'aura', name: 'Orbit Sparks', costCoins: 220, unlockHint: '220 Coins or Tier 2 Task' },
  { id: 'hex_shield', slot: 'aura', name: 'Hex Barrier', costCoins: 360, minLevel: 4, unlockHint: 'Lv 4 · 360 Coins' },
  { id: 'supernova', slot: 'aura', name: 'Supernova', costCoins: 550, minLevel: 7, unlockHint: 'Lv 7 · 550 Coins' },
];

export const STARTER_COSMETICS = COSMETIC_ITEMS.filter((c) => c.costCoins === 0).map((c) => c.id);

export interface ProgressiveTask {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5;
  tierLabel: string;
  title: string;
  description: string;
  metric: keyof TaskProgressCounters;
  target: number;
  rewardXp: number;
  rewardCoins: number;
  rewardCosmeticId?: string;
}

export const PROGRESSIVE_TASKS: ProgressiveTask[] = [
  {
    id: 't1_first_match',
    tier: 1,
    tierLabel: 'Tier 1 · Easy',
    title: 'Warm-Up Lap',
    description: 'Complete 1 match in any arena game.',
    metric: 'matchesPlayed',
    target: 1,
    rewardXp: 120,
    rewardCoins: 100,
  },
  {
    id: 't1_team_chat',
    tier: 1,
    tierLabel: 'Tier 1 · Easy',
    title: 'Comms Check',
    description: 'Send 1 message or tactical ping in Squad Chat.',
    metric: 'chatMessages',
    target: 1,
    rewardXp: 100,
    rewardCoins: 80,
  },
  {
    id: 't1_give_like',
    tier: 1,
    tierLabel: 'Tier 1 · Easy',
    title: 'Good Sportsmanship',
    description: 'Send a Like to a teammate or rival.',
    metric: 'likesGiven',
    target: 1,
    rewardXp: 110,
    rewardCoins: 100,
    rewardCosmeticId: 'twin_arc',
  },
  {
    id: 't2_win_first',
    tier: 2,
    tierLabel: 'Tier 2 · Rising',
    title: 'Taste of Victory',
    description: 'Win 1 match in Co-op Arena or Versus Teams.',
    metric: 'wins',
    target: 1,
    rewardXp: 220,
    rewardCoins: 150,
  },
  {
    id: 't2_vault_cores',
    tier: 2,
    tierLabel: 'Tier 2 · Rising',
    title: 'Core Collector',
    description: 'Bank 5 energy cores in Vault Heist.',
    metric: 'vaultCores',
    target: 5,
    rewardXp: 250,
    rewardCoins: 180,
    rewardCosmeticId: 'orbit_sparks',
  },
  {
    id: 't2_challenge_friend',
    tier: 2,
    tierLabel: 'Tier 2 · Rising',
    title: 'Throw the Gauntlet',
    description: 'Send or accept 1 Custom Friend Challenge.',
    metric: 'challengesSent',
    target: 1,
    rewardXp: 240,
    rewardCoins: 180,
  },
  {
    id: 't3_color_surge',
    tier: 3,
    tierLabel: 'Tier 3 · Challenging',
    title: 'Turf Architect',
    description: 'Reach a single-match score of 600+ in Color Surge.',
    metric: 'surgeScore',
    target: 600,
    rewardXp: 400,
    rewardCoins: 260,
    rewardCosmeticId: 'kitsune',
  },
  {
    id: 't3_glyph_master',
    tier: 3,
    tierLabel: 'Tier 3 · Challenging',
    title: 'Lexicon Linker',
    description: 'Score 450+ points in a single Glyph Chain match.',
    metric: 'glyphScore',
    target: 450,
    rewardXp: 420,
    rewardCoins: 280,
    rewardCosmeticId: 'prism',
  },
  {
    id: 't4_squad_wins',
    tier: 4,
    tierLabel: 'Tier 4 · Hard',
    title: 'Squad Synergy',
    description: 'Win 3 matches with a team of 2 to 4 players.',
    metric: 'squadWins',
    target: 3,
    rewardXp: 650,
    rewardCoins: 400,
    rewardCosmeticId: 'vanguard',
  },
  {
    id: 't5_arena_legend',
    tier: 5,
    tierLabel: 'Tier 5 · Master',
    title: 'Grand Champion',
    description: 'Win 10 total matches across SquadPulse Arena.',
    metric: 'wins',
    target: 10,
    rewardXp: 1200,
    rewardCoins: 750,
    rewardCosmeticId: 'aurora_mint',
  },
];

export function isTaskTierUnlocked(tier: number, completedTaskIds: string[]): boolean {
  if (tier === 1) return true;
  const prevTierTasks = PROGRESSIVE_TASKS.filter((t) => t.tier === tier - 1);
  const completedPrev = prevTierTasks.filter((t) => completedTaskIds.includes(t.id)).length;
  return completedPrev >= Math.min(2, prevTierTasks.length);
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);
}

export function xpBoundsForLevel(level: number): { currentFloor: number; nextCeil: number } {
  const currentFloor = Math.pow(level - 1, 2) * 100;
  const nextCeil = Math.pow(level, 2) * 100;
  return { currentFloor, nextCeil };
}

export function computeMostPlayedGame(counts: Record<GameId, number>): MostPlayedGame {
  let best: MostPlayedGame = 'none';
  let bestCount = 0;
  (['vault_heist', 'color_surge', 'glyph_chain'] as GameId[]).forEach((id) => {
    if ((counts[id] || 0) > bestCount) {
      bestCount = counts[id];
      best = id;
    }
  });
  return best;
}

const HUMOR_BY_GAME: Record<MostPlayedGame, Array<{ title: string; body: string }>> = {
  vault_heist: [
    {
      title: 'Vault Heist Security Alert',
      body: 'Those amber cores are filing a missing-person report. Grab your squad and rob the vault properly!',
    },
    {
      title: 'Laser Gate Gossip',
      body: 'The Arena Guards told everyone you forgot how to press Space to Dash. Prove them wrong.',
    },
    {
      title: 'Most Played: Vault Heist',
      body: 'Your extraction zone is suspiciously clean today. Time to dump three glowing cores in it.',
    },
  ],
  color_surge: [
    {
      title: 'Color Surge Floor Report',
      body: '0% of the arena floor is currently painted in your shade. Honestly, a little embarrassing.',
    },
    {
      title: 'Turf Crisis in Progress',
      body: 'Rivals are roller-skating over your favorite corner in Color Surge. Reclaim the paint!',
    },
    {
      title: 'Most Played: Color Surge',
      body: 'Scientists confirm a 3x3 Splash Burst is medically proven to boost squad morale by 400%.',
    },
  ],
  glyph_chain: [
    {
      title: 'Glyph Chain Dictionary Memo',
      body: 'Reminder: "LATER" is worth 50 points, which is ironic because your squad wants to play NOW.',
    },
    {
      title: 'Rune Tiles Are Restless',
      body: 'A 3x multiplier tile just appeared in Glyph Chain and it specifically asked for your vocabulary.',
    },
    {
      title: 'Most Played: Glyph Chain',
      body: 'Your brain has been idle for 12 minutes. Feed it three-to-seven-letter combos immediately.',
    },
  ],
  none: [
    {
      title: 'Arena Doors Wide Open',
      body: 'Your custom avatar is stretched, warmed up, and mildly offended you have not queued a match yet.',
    },
    {
      title: 'SquadPulse Weekly Dispatch',
      body: 'Pick a 1–4 player team, drop an invite code, and show the leaderboard who owns the floor.',
    },
  ],
};

export function pickHumoredUpdate(profile: UserPublicProfile | null): { title: string; body: string } {
  const fav: MostPlayedGame = profile?.mostPlayedGame || 'none';
  const pool = HUMOR_BY_GAME[fav] || HUMOR_BY_GAME.none;
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface ControlBinding {
  input: string;
  action: string;
  detail: string;
}

export interface GameGuide {
  id: GameId;
  objective: string;
  desktopControls: ControlBinding[];
  touchControls: ControlBinding[];
  scoringRules: Array<{ event: string; points: string }>;
  proTips: string[];
}

export const GAME_GUIDES: Record<GameId, GameGuide> = {
  vault_heist: {
    id: 'vault_heist',
    objective:
      'Collect glowing amber energy cores (up to 3 at a time), dodge pulsing red laser gates, stun rivals or guards with Pulse, and return to your Extraction Vault to bank points.',
    desktopControls: [
      { input: 'W A S D / Arrows', action: 'Move Fighter', detail: '8-directional movement across the arena floor' },
      { input: 'Space', action: 'Speed Dash', detail: 'Short burst of speed (1.8s cooldown) to cross lasers' },
      { input: 'E', action: 'Pulse Shockwave', detail: 'Stuns nearby rivals/guards and drops 1 carried core (3.5s cooldown)' },
    ],
    touchControls: [
      { input: 'Left Thumbpad', action: 'Move Fighter', detail: 'Drag in any direction inside the circle' },
      { input: 'Dash Button', action: 'Speed Dash', detail: 'Tap while moving to sprint past hazards' },
      { input: 'Pulse Button', action: 'Pulse Shockwave', detail: 'Tap to stun nearby guards or opponents' },
    ],
    scoringRules: [
      { event: 'Pick up Standard Core', points: '+20 pts' },
      { event: 'Pick up Center 3x Mega Core', points: '+60 pts' },
      { event: 'Bank Cores at Your Vault', points: '+100 pts per core' },
      { event: 'Stun Rival / Guard with Pulse', points: '+35 pts' },
    ],
    proTips: [
      'Dashed laser lines show an amber warning before turning solid red—time your Dash right as they deactivate.',
      'You can carry up to 3 cores at once, or bank 1–2 early if guards are closing in.',
      'Hit E (Pulse) near an enemy carrying loot to knock a core loose and stun them for 1.3s.',
    ],
  },
  color_surge: {
    id: 'color_surge',
    objective:
      'Paint as much of the 24x14 arena floor in your squad color as possible before the 65-second timer hits zero.',
    desktopControls: [
      { input: 'W A S D / Arrows', action: 'Skate & Paint', detail: 'Every tile you glide over flips to your squad color' },
      { input: 'Space', action: 'Turbo Dash Trail', detail: 'Speed surge + paints a wider 3x3 path briefly (1.6s cooldown)' },
      { input: 'E', action: 'Splash Burst', detail: 'Instantly paints a 3x3 grid around your position (3.2s cooldown)' },
    ],
    touchControls: [
      { input: 'Left Thumbpad', action: 'Skate & Paint', detail: 'Drag smoothly to steer and claim floor tiles' },
      { input: 'Dash Button', action: 'Turbo Dash Trail', detail: 'Tap while moving for a wider paint streak' },
      { input: 'Burst Button', action: 'Splash Burst', detail: 'Tap to paint a 3x3 square instantly' },
    ],
    scoringRules: [
      { event: 'Paint a Neutral or Rival Tile', points: '+12 pts' },
      { event: 'Splash Burst / Splash Orb Tile', points: '+15 pts per tile' },
      { event: 'Team Winner Determination', points: 'Total owned tiles at 0s' },
    ],
    proTips: [
      'Grab cyan Speed Orbs for 2.6 seconds of turbo skating and amber Splash Orbs for a huge 5x5 paint explosion.',
      'Overlap rival trails right behind them to erase their progress and steal territory.',
      'Use Splash Burst (E) inside contested center zones rather than empty corners.',
    ],
  },
  glyph_chain: {
    id: 'glyph_chain',
    objective:
      'Connect 3 to 7 adjacent letter runes (horizontally, vertically, or diagonally) to submit real English words before your opponents outscore you.',
    desktopControls: [
      { input: 'Click or Drag', action: 'Link Letter Tiles', detail: 'Select 3–7 adjacent tiles; click last tile to step back' },
      { input: 'Enter', action: 'Submit Word', detail: 'Validate and score your active letter chain' },
      { input: 'Esc', action: 'Clear Selection', detail: 'Reset your current letter chain immediately' },
    ],
    touchControls: [
      { input: 'Tap or Slide', action: 'Link Letter Tiles', detail: 'Tap or drag across neighboring runes on the 6x6 board' },
      { input: 'Submit Word', action: 'Score Chain', detail: 'Tap the green Submit button once 3+ letters are linked' },
      { input: 'Clear / Shuffle', action: 'Reset or Refresh', detail: 'Clear active chain or shuffle board runes if stuck' },
    ],
    scoringRules: [
      { event: 'Letter Base Value', points: '10–100 pts per tile' },
      { event: '2x / 3x Bonus Rune in Chain', points: 'Multiplies word base' },
      { event: '4-Letter Word Bonus', points: '+20 bonus pts' },
      { event: '5+ Letter Word Bonus', points: '+50 bonus pts' },
    ],
    proTips: [
      'Blue-ringed tiles show letters your teammates are currently eyeing—coordinate via Squad Chat!',
      'Include at least one 2x or 3x multiplier tile in a 4–5 letter word for massive score swings.',
      'Used tiles automatically refresh with new runes and stamp your team color on the board.',
    ],
  },
};

export interface HelpBasicTopic {
  id: string;
  step: string;
  title: string;
  summary: string;
  details: string[];
}

export const HELP_BASICS: HelpBasicTopic[] = [
  {
    id: 'squads',
    step: '01',
    title: 'Forming a Squad & Invite Codes',
    summary: 'Play solo or team up with 1 to 4 players per side across desktop and mobile.',
    details: [
      'Pick any of the three games in the Arena Lobby and choose 1–4 players per team.',
      'Choose Co-op Squad (your team vs AI Arena Guards) or Team vs Team (Emerald vs Crimson).',
      'Share your 6-character code or click Share Invite Link so friends join your exact room.',
    ],
  },
  {
    id: 'comms',
    step: '02',
    title: 'Real-Time Squad Chat & Pings',
    summary: 'Coordinate strategies in the lobby and mid-match without blocking gameplay.',
    details: [
      'Toggle between Team Chat (private to your squad) and All Chat.',
      'Use 1-tap tactical pings like "Banking Now!" or "Need Backup!" during intense rounds.',
      'In-match chat opens as a compact corner drawer so your view of the arena stays clear.',
    ],
  },
  {
    id: 'progression',
    step: '03',
    title: 'XP, Coins & Avatar Studio',
    summary: 'Every completed match rewards XP and Coins to unlock custom fighter gear.',
    details: [
      'Customize Chassis, Visor, Crest, Color Palette, and Aura in Avatar Studio.',
      'Unlock premium parts by spending match Coins or completing tiered Progressive Tasks.',
      'Sign in with Google to sync your stats, leaderboard rank, and unlocked cosmetics to the cloud.',
    ],
  },
  {
    id: 'challenges',
    step: '04',
    title: 'Friend Challenges & Kudos Likes',
    summary: 'Send target-score dares with custom taunts and award post-match Likes.',
    details: [
      'Create a Challenge in the Challenges tab with a score target and playful taunt.',
      'Once accepted, hitting the target score in that game automatically completes the dare.',
      'Send Likes to teammates or rivals on the Results screen or Community Leaderboard.',
    ],
  },
];

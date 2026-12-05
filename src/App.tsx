import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Copy,
  Crown,
  Heart,
  LogIn,
  LogOut,
  MessageSquare,
  Play,
  RefreshCw,
  Shield,
  Star,
  Users,
  X,
} from 'lucide-react';
import { AvatarStudioView } from './components/AvatarStudioModal';
import { AvatarSvg } from './components/AvatarSvg';
import { ChallengesAndNotificationsView } from './components/ChallengesAndNotificationsView';
import { GameDemoModal } from './components/GameDemoModal';
import { ArcadeCanvasGame } from './components/games/ArcadeCanvasGame';
import { GlyphChainGame } from './components/games/GlyphChainGame';
import { HelpCentreView } from './components/HelpCentreView';
import { PostGameReviewModal } from './components/PostGameReviewModal';
import { SquadChatPanel } from './components/SquadChatPanel';
import { TasksAndLeaderboardView } from './components/TasksAndLeaderboardView';
import { useMultiplayer } from './hooks/useMultiplayer';
import { playSound } from './lib/audio';
import {
  acceptChallengeDoc,
  auth,
  completeChallengeDoc,
  createChallengeDoc,
  createDefaultProfile,
  createSupportTicketDoc,
  deleteSupportTicketDoc,
  fetchChallenges,
  fetchLeaderboard,
  fetchMyGameReviews,
  fetchMyGivenLikes,
  fetchMySupportTickets,
  giveLikeAtomic,
  loadOrCreateProfile,
  saveNotificationPreference,
  savePublicProfile,
  signInWithGoogle,
  signOutUser,
  submitGameReviewDoc,
  testConnection,
} from './lib/firebase';
import {
  computeMostPlayedGame,
  GAMES,
  HERO_ART_URL,
  isTaskTierUnlocked,
  levelFromXp,
  pickHumoredUpdate,
  ProgressiveTask,
} from './shared/catalog';
import {
  FriendChallenge,
  GameId,
  GameReview,
  PlayMode,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketGameId,
  TeamSize,
  UserPublicProfile,
} from './shared/types';

type HubTab = 'play' | 'avatar' | 'tasks' | 'challenges' | 'help';

function readStoredRatedGames(uidKey: string): GameId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`squadpulse_rated_games_${uidKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is GameId =>
      ['vault_heist', 'color_surge', 'glyph_chain'].includes(String(id))
    );
  } catch {
    return [];
  }
}

function writeStoredRatedGames(uidKey: string, games: GameId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`squadpulse_rated_games_${uidKey}`, JSON.stringify(games));
  } catch {
    // Ignore storage quota errors
  }
}

interface HumorToast {
  id: string;
  title: string;
  body: string;
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserPublicProfile>(() =>
    createDefaultProfile('guest_local', 'Guest Striker')
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [leaderboard, setLeaderboard] = useState<UserPublicProfile[]>([]);
  const [givenLikes, setGivenLikes] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<FriendChallenge[]>([]);

  const [enteredHub, setEnteredHub] = useState(false);
  const [hubTab, setHubTab] = useState<HubTab>('play');
  const [selectedGame, setSelectedGame] = useState<GameId>('vault_heist');
  const [selectedTeamSize, setSelectedTeamSize] = useState<TeamSize>(2);
  const [selectedPlayMode, setSelectedPlayMode] = useState<PlayMode>('coop_arena');
  const [joinCodeInput, setJoinCodeInput] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return (p.get('join') || '').toUpperCase().slice(0, 8);
    }
    return '';
  });

  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [humorToast, setHumorToast] = useState<HumorToast | null>(null);
  const [lastMatchReward, setLastMatchReward] = useState<{
    xp: number;
    coins: number;
    won: boolean;
  } | null>(null);
  const [showNotifBanner, setShowNotifBanner] = useState(true);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [gameReviews, setGameReviews] = useState<GameReview[]>([]);
  const [ratedGames, setRatedGames] = useState<GameId[]>(() => readStoredRatedGames('guest'));
  const [reviewModalGame, setReviewModalGame] = useState<GameId | null>(null);
  const [demoModalGame, setDemoModalGame] = useState<GameId | null>(null);

  const mp = useMultiplayer();
  const processedMatchKeyRef = useRef<string | null>(null);
  const promptedReviewMatchKeyRef = useRef<string | null>(null);
  const prevChatLenRef = useRef(0);

  // Test Firestore connection on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener & cloud profile sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const { profile: loaded, notificationsEnabled: notif } = await loadOrCreateProfile(user);
          setProfile(loaded);
          setNotificationsEnabled(notif);
          const [board, likes, chals, tickets, reviews] = await Promise.all([
            fetchLeaderboard(),
            fetchMyGivenLikes(user.uid),
            fetchChallenges(user.uid),
            fetchMySupportTickets(user.uid),
            fetchMyGameReviews(user.uid),
          ]);
          setLeaderboard(board);
          setGivenLikes(likes);
          setChallenges(chals);
          setSupportTickets(tickets);
          setGameReviews(reviews);
          const mergedRated = Array.from(
            new Set<GameId>([
              ...readStoredRatedGames(user.uid),
              ...reviews.map((r) => r.gameId),
            ])
          );
          setRatedGames(mergedRated);
          writeStoredRatedGames(user.uid, mergedRated);
        } catch (err) {
          console.error('Failed loading cloud profile:', err);
        }
      } else {
        setProfile(createDefaultProfile('guest_local', 'Guest Striker'));
        setLeaderboard([]);
        setGivenLikes([]);
        setChallenges([]);
        setSupportTickets([]);
        setGameReviews([]);
        setRatedGames(readStoredRatedGames('guest'));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Auto-enter hub if URL had ?join=CODE
  useEffect(() => {
    if (joinCodeInput.length >= 6) {
      setEnteredHub(true);
    }
  }, [joinCodeInput]);

  // Title Screen Enter/Space hotkey
  useEffect(() => {
    if (enteredHub || mp.room) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        playSound('click');
        setEnteredHub(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enteredHub, mp.room]);

  // Track unread chat messages when drawer is closed
  useEffect(() => {
    if (mp.chat.length > prevChatLenRef.current) {
      if (!chatDrawerOpen && mp.room?.phase === 'PLAYING') {
        setUnreadChat((c) => c + (mp.chat.length - prevChatLenRef.current));
      }
    }
    prevChatLenRef.current = mp.chat.length;
  }, [mp.chat.length, chatDrawerOpen, mp.room?.phase]);

  const fireHumorNotification = useCallback(
    (title: string, body: string) => {
      const toast: HumorToast = { id: `${Date.now()}`, title, body };
      setHumorToast(toast);
      window.setTimeout(() => {
        setHumorToast((curr) => (curr?.id === toast.id ? null : curr));
      }, 6500);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        notificationsEnabled
      ) {
        try {
          new Notification(title, { body });
        } catch {
          // Ignore browser restrictions inside sandboxes
        }
      }
    },
    [notificationsEnabled]
  );

  const persistProfile = useCallback(
    async (next: UserPublicProfile) => {
      setProfile(next);
      mp.syncProfileToRoom(next.displayName, next.avatar);
      if (firebaseUser) {
        await savePublicProfile(next);
      }
    },
    [firebaseUser, mp]
  );

  // Ask for notification permission first
  const handleEnableNotifications = useCallback(async () => {
    let granted = false;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        granted = perm === 'granted';
      } catch {
        granted = false;
      }
    }
    setNotificationsEnabled(granted || true);
    setShowNotifBanner(false);
    if (firebaseUser) {
      await saveNotificationPreference(
        firebaseUser.uid,
        firebaseUser.email || '',
        granted || true
      );
    }
    const sample = pickHumoredUpdate(profile);
    playSound('notify');
    fireHumorNotification(
      granted ? 'Notifications Activated!' : 'In-App Alerts Active!',
      sample.body
    );
  }, [firebaseUser, fireHumorNotification, profile]);

  // Process Match Results -> Award XP, Coins, Stats, Challenge Check, Humored Update
  useEffect(() => {
    const room = mp.room;
    if (!room || room.phase !== 'RESULTS') return;
    const matchKey = `${room.code}_${room.tick}_${room.gameId}`;
    if (processedMatchKeyRef.current === matchKey) return;
    processedMatchKeyRef.current = matchKey;

    const me = room.players.find((p) => p.id === mp.playerId);
    if (!me) return;

    const won = room.winnerTeam === me.team;
    const earnedXp = Math.max(40, Math.round(me.score * 0.25) + (won ? 120 : 45));
    const earnedCoins = Math.max(20, Math.round(me.score * 0.1) + (won ? 60 : 25));
    setLastMatchReward({ xp: earnedXp, coins: earnedCoins, won });
    playSound('victory');

    setProfile((prev) => {
      const nextXp = prev.xp + earnedXp;
      const nextCounts = {
        ...prev.gameCounts,
        [room.gameId]: (prev.gameCounts[room.gameId] || 0) + 1,
      };
      const nextHigh = {
        ...prev.highScores,
        [room.gameId]: Math.max(prev.highScores[room.gameId] || 0, me.score),
      };
      const squadSize = room.players.filter((p) => p.team === me.team).length;
      const nextProfile: UserPublicProfile = {
        ...prev,
        xp: nextXp,
        level: levelFromXp(nextXp),
        coins: prev.coins + earnedCoins,
        matchesPlayed: prev.matchesPlayed + 1,
        wins: prev.wins + (won ? 1 : 0),
        gameCounts: nextCounts,
        highScores: nextHigh,
        mostPlayedGame: computeMostPlayedGame(nextCounts),
        taskProgress: {
          ...prev.taskProgress,
          matchesPlayed: prev.taskProgress.matchesPlayed + 1,
          wins: prev.taskProgress.wins + (won ? 1 : 0),
          vaultCores: prev.taskProgress.vaultCores + (me.coresBanked || 0),
          surgeScore:
            room.gameId === 'color_surge'
              ? Math.max(prev.taskProgress.surgeScore, me.score)
              : prev.taskProgress.surgeScore,
          glyphScore:
            room.gameId === 'glyph_chain'
              ? Math.max(prev.taskProgress.glyphScore, me.score)
              : prev.taskProgress.glyphScore,
          squadWins: prev.taskProgress.squadWins + (won && squadSize >= 2 ? 1 : 0),
        },
      };

      if (firebaseUser) {
        savePublicProfile(nextProfile)
          .then(() => fetchLeaderboard())
          .then((board) => setLeaderboard(board))
          .catch((err) => console.error(err));
      }
      return nextProfile;
    });

    // Check accepted challenges for completion
    if (firebaseUser) {
      challenges
        .filter(
          (ch) =>
            ch.status === 'accepted' &&
            ch.gameId === room.gameId &&
            (ch.creatorUid === firebaseUser.uid || ch.acceptedByUid === firebaseUser.uid)
        )
        .forEach((ch) => {
          if (me.score >= ch.targetScore) {
            completeChallengeDoc(ch.id, firebaseUser.uid)
              .then(() => fetchChallenges(firebaseUser.uid).then(setChallenges))
              .catch(() => {});
            fireHumorNotification(
              'Challenge Conquered!',
              `You crushed the ${ch.targetScore} pt target in ${GAMES.find((g) => g.id === ch.gameId)?.title}!`
            );
          }
        });
    }

    // Humorous post-match update based on most played game
    const dispatch = pickHumoredUpdate(profile);
    window.setTimeout(() => {
      fireHumorNotification(dispatch.title, dispatch.body);
    }, 1800);
  }, [mp.room, mp.playerId, firebaseUser, challenges, fireHumorNotification, profile]);

  // Show one-time skippable review popup after each game (never again once rated for that game)
  useEffect(() => {
    const room = mp.room;
    if (!room || room.phase !== 'RESULTS') {
      setReviewModalGame(null);
      return;
    }
    const matchKey = `${room.code}_${room.tick}_${room.gameId}`;
    if (ratedGames.includes(room.gameId) || promptedReviewMatchKeyRef.current === matchKey) {
      return;
    }
    promptedReviewMatchKeyRef.current = matchKey;
    const timer = window.setTimeout(() => {
      setReviewModalGame(room.gameId);
    }, 850);
    return () => window.clearTimeout(timer);
  }, [mp.room, ratedGames]);

  const handleSubmitGameReview = async (gameId: GameId, rating: number, comment: string) => {
    const storageKey = firebaseUser ? firebaseUser.uid : 'guest';
    const nextRated = Array.from(new Set<GameId>([...ratedGames, gameId]));
    setRatedGames(nextRated);
    writeStoredRatedGames(storageKey, nextRated);

    if (firebaseUser) {
      const saved = await submitGameReviewDoc(profile, gameId, rating, comment);
      setGameReviews((prev) => [saved, ...prev.filter((r) => r.gameId !== gameId)]);
    } else {
      setGameReviews((prev) => [
        {
          id: `guest_${gameId}`,
          uid: 'guest_local',
          reviewerName: profile.displayName,
          gameId,
          rating,
          comment: comment.trim().slice(0, 400),
        },
        ...prev.filter((r) => r.gameId !== gameId),
      ]);
    }
    setReviewModalGame(null);
    const title = GAMES.find((g) => g.id === gameId)?.title || gameId;
    fireHumorNotification('Thanks for Rating!', `Your ${rating}/5 rating for ${title} was saved.`);
  };

  const handleCreateSupportTicket = async (input: {
    category: SupportTicketCategory;
    gameId: SupportTicketGameId;
    subject: string;
    description: string;
  }): Promise<SupportTicket | null> => {
    if (!firebaseUser) return null;
    const created = await createSupportTicketDoc(profile, input);
    setSupportTickets((prev) => [created, ...prev]);
    return created;
  };

  const handleDeleteSupportTicket = async (ticketId: string) => {
    if (!firebaseUser) return;
    await deleteSupportTicketDoc(ticketId);
    setSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      playSound('like');
    } catch (err) {
      console.error('Sign-in failed:', err);
    }
  };

  const handleSendChat = async (channel: 'team' | 'all', text: string, isPing = false) => {
    mp.sendChat(channel, text, isPing);
    const nextProfile: UserPublicProfile = {
      ...profile,
      taskProgress: {
        ...profile.taskProgress,
        chatMessages: profile.taskProgress.chatMessages + 1,
      },
    };
    await persistProfile(nextProfile);
  };

  const handleClaimTask = async (task: ProgressiveTask) => {
    if (profile.completedTaskIds.includes(task.id)) return;
    if (!isTaskTierUnlocked(task.tier, profile.completedTaskIds)) return;
    if ((profile.taskProgress[task.metric] || 0) < task.target) return;

    const nextXp = profile.xp + task.rewardXp;
    const nextCosmetics =
      task.rewardCosmeticId && !profile.unlockedCosmetics.includes(task.rewardCosmeticId)
        ? [...profile.unlockedCosmetics, task.rewardCosmeticId]
        : profile.unlockedCosmetics;
    const nextProfile: UserPublicProfile = {
      ...profile,
      xp: nextXp,
      level: levelFromXp(nextXp),
      coins: profile.coins + task.rewardCoins,
      unlockedCosmetics: nextCosmetics,
      completedTaskIds: [...profile.completedTaskIds, task.id],
    };
    await persistProfile(nextProfile);
    if (firebaseUser) {
      fetchLeaderboard().then(setLeaderboard).catch(() => {});
    }
  };

  const handleGiveLike = async (targetUid: string) => {
    if (!firebaseUser || givenLikes.includes(targetUid) || targetUid === firebaseUser.uid) return;
    await giveLikeAtomic(firebaseUser.uid, targetUid);
    setGivenLikes((prev) => [...prev, targetUid]);
    setLeaderboard((prev) =>
      prev.map((row) =>
        row.uid === targetUid ? { ...row, likesReceived: row.likesReceived + 1 } : row
      )
    );
    const nextProfile: UserPublicProfile = {
      ...profile,
      taskProgress: {
        ...profile.taskProgress,
        likesGiven: profile.taskProgress.likesGiven + 1,
      },
    };
    await persistProfile(nextProfile);
  };

  const handleCreateChallenge = async (
    gameId: GameId,
    targetScore: number,
    taunt: string,
    isPublic: boolean
  ): Promise<FriendChallenge | null> => {
    if (!firebaseUser) return null;
    const created = await createChallengeDoc(profile, gameId, targetScore, taunt, isPublic);
    setChallenges((prev) => [created, ...prev]);
    const nextProfile: UserPublicProfile = {
      ...profile,
      taskProgress: {
        ...profile.taskProgress,
        challengesSent: profile.taskProgress.challengesSent + 1,
      },
    };
    await persistProfile(nextProfile);
    return created;
  };

  const handleAcceptChallenge = async (ch: FriendChallenge) => {
    if (!firebaseUser) return;
    await acceptChallengeDoc(ch.id, profile);
    setChallenges((prev) =>
      prev.map((c) =>
        c.id === ch.id
          ? {
              ...c,
              status: 'accepted',
              acceptedByUid: profile.uid,
              acceptedByName: profile.displayName,
            }
          : c
      )
    );
    const nextProfile: UserPublicProfile = {
      ...profile,
      taskProgress: {
        ...profile.taskProgress,
        challengesSent: profile.taskProgress.challengesSent + 1,
      },
    };
    await persistProfile(nextProfile);
  };

  const handleCreateRoom = () => {
    playSound('click');
    mp.createRoom({
      uid: profile.uid,
      name: profile.displayName,
      avatar: profile.avatar,
      gameId: selectedGame,
      teamSize: selectedTeamSize,
      playMode: selectedPlayMode,
    });
  };

  const handleJoinRoom = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!joinCodeInput.trim()) return;
    playSound('click');
    mp.joinRoom({
      code: joinCodeInput,
      uid: profile.uid,
      name: profile.displayName,
      avatar: profile.avatar,
    });
  };

  const copyInviteLink = (code: string) => {
    const url = `${window.location.origin}/?join=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 1800);
  };

  // Floating Humorous Toast Banner
  const toastEl = humorToast && (
    <div className="fixed top-4 right-4 z-50 max-w-sm bg-[#131C31] border border-amber-500/60 rounded-xl p-4 shadow-2xl flex items-start gap-3">
      <Bell className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold text-sm text-white">{humorToast.title}</p>
        <p className="text-xs text-slate-300 mt-1 leading-relaxed">{humorToast.body}</p>
      </div>
      <button
        type="button"
        onClick={() => setHumorToast(null)}
        className="text-slate-400 hover:text-white"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );

  // 1. TITLE SCREEN (Full-Viewport Game Shell)
  if (!enteredHub && !mp.room) {
    return (
      <div className="relative min-h-screen bg-[#0B1120] text-slate-100 flex flex-col justify-between overflow-hidden">
        {toastEl}
        {/* Key-Art Backdrop with Measured Scrim */}
        <img
          src={HERO_ART_URL}
          alt="SquadPulse Arena Heroes"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120] via-[#0B1120]/85 to-[#0B1120]/30" />

        <div className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-20 py-12">
          <div className="max-w-xl space-y-6">
            {/* Bespoke Inline SVG Title Lockup */}
            <div className="flex items-center gap-3">
              <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                <polygon
                  points="21,2 38,11.5 38,30.5 21,40 4,30.5 4,11.5"
                  fill="#064E3B"
                  stroke="#10B981"
                  strokeWidth="2.5"
                />
                <path
                  d="M13 21 L19 15 L23 23 L29 17"
                  stroke="#F59E0B"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="font-display text-sm font-bold tracking-wide text-emerald-400">
                SquadPulse Arena
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08] text-balance">
              Form your squad. Conquer three cross-platform arenas.
            </h1>

            <p className="text-base text-slate-300 leading-relaxed max-w-lg">
              Invite friends with a 6-character code, build teams of 1 to 4 players, customize your
              fighter, climb cloud leaderboards, and drop dares in real time.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setEnteredHub(true);
                }}
                className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-display font-bold text-base hover:bg-emerald-400 transition-colors"
              >
                <span>Enter Arena Hub</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {authReady && !firebaseUser && (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#131C31]/90 border border-slate-700 text-white font-semibold text-sm hover:border-slate-500 transition-colors"
                >
                  <LogIn className="w-4 h-4 text-amber-400" />
                  <span>Google Sign-In</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Single Flat Control-Hint Line */}
        <div className="relative z-10 px-6 sm:px-12 lg:px-20 py-4 border-t border-white/10 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4">
          <span>Enter / Space to Start · Touch & Keyboard Ready · 1–4 Player Teams</span>
          <span>Vault Heist · Color Surge · Glyph Chain</span>
        </div>
      </div>
    );
  }

  // 2. ACTIVE MULTIPLAYER ROOM (LOBBY / PLAYING / RESULTS)
  if (mp.room) {
    const room = mp.room;
    const me = room.players.find((p) => p.id === mp.playerId);
    const isHost = room.hostId === mp.playerId;
    const emeraldPlayers = room.players.filter((p) => p.team === 'emerald');
    const crimsonPlayers = room.players.filter((p) => p.team === 'crimson');
    const currentGameMeta = GAMES.find((g) => g.id === room.gameId) || GAMES[0];

    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
        {toastEl}

        {/* Minimal Room Header */}
        <header className="flex items-center justify-between gap-4 px-5 py-3 border-b border-slate-800 bg-[#0F172A]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display font-bold text-base text-white whitespace-nowrap">
              {currentGameMeta.title}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono-num text-sm font-bold text-amber-400 whitespace-nowrap">
              Code: {room.code}
            </span>
            {mp.latencyMs !== null && (
              <span className="hidden md:inline font-mono-num text-xs text-slate-400 whitespace-nowrap">
                · {mp.latencyMs}ms sync
              </span>
            )}
            <button
              type="button"
              onClick={() => copyInviteLink(room.code)}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#131C31] border border-slate-700 text-xs text-slate-300 hover:text-white whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedInvite ? 'Copied Link' : 'Copy Invite'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setDemoModalGame(room.gameId);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131C31] border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Controls & Demo</span>
              <span className="sm:hidden">Guide</span>
            </button>
            {room.phase === 'PLAYING' && (
              <button
                type="button"
                onClick={() => {
                  setChatDrawerOpen((v) => !v);
                  setUnreadChat(0);
                }}
                className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131C31] border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                <span>Chat</span>
                {unreadChat > 0 && (
                  <span className="font-mono-num text-amber-400">({unreadChat})</span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playSound('click');
                mp.leaveRoom();
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white whitespace-nowrap"
            >
              Leave Room
            </button>
          </div>
        </header>

        {demoModalGame && (
          <GameDemoModal initialGame={demoModalGame} onClose={() => setDemoModalGame(null)} />
        )}
        {reviewModalGame && (
          <PostGameReviewModal
            gameId={reviewModalGame}
            onSubmit={(rating, comment) => handleSubmitGameReview(reviewModalGame, rating, comment)}
            onSkip={() => setReviewModalGame(null)}
          />
        )}

        {/* Room Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto relative">
          {room.phase === 'LOBBY' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Squad Roster & Match Settings */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-[#131C31] border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">Squad Invitation Code</p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="font-mono-num text-3xl font-extrabold tracking-widest text-amber-400">
                          {room.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyInviteLink(room.code)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1120] border border-slate-700 text-xs font-semibold text-slate-200 hover:border-slate-500"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copiedInvite ? 'Invite Copied!' : 'Share Invite Link'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-slate-400">Team Size Limit</p>
                      <p className="font-mono-num text-base font-bold text-white">
                        {room.teamSize} {room.teamSize === 1 ? 'Player' : 'Players'} / Team
                      </p>
                    </div>
                  </div>

                  {/* Host Controls */}
                  {isHost && (
                    <div className="pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Game Choice</label>
                        <select
                          value={room.gameId}
                          onChange={(e) =>
                            mp.updateRoomSettings({ gameId: e.target.value as GameId })
                          }
                          className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-semibold text-white"
                        >
                          {GAMES.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Players / Team</label>
                        <div className="flex items-center gap-1 p-1 bg-[#0B1120] rounded-lg">
                          {([1, 2, 3, 4] as TeamSize[]).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => mp.updateRoomSettings({ teamSize: n })}
                              className={`flex-1 py-1 rounded text-xs font-mono-num font-bold transition-colors ${
                                room.teamSize === n
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Match Format</label>
                        <select
                          value={room.playMode}
                          onChange={(e) =>
                            mp.updateRoomSettings({ playMode: e.target.value as PlayMode })
                          }
                          className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-semibold text-white"
                        >
                          <option value="coop_arena">Co-op Squad vs Arena</option>
                          <option value="versus_teams">Team Emerald vs Crimson</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {mp.roomError && (
                    <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/50 rounded-lg px-3 py-2">
                      {mp.roomError}
                    </p>
                  )}
                </div>

                {/* Teams Roster */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Emerald Team */}
                  <div className="bg-[#131C31] border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-emerald-400">
                        Emerald Squad ({emeraldPlayers.length}/{room.teamSize})
                      </h3>
                      {room.playMode === 'versus_teams' && me?.team !== 'emerald' && (
                        <button
                          type="button"
                          onClick={mp.switchTeam}
                          className="text-xs text-slate-300 underline hover:text-white"
                        >
                          Join Emerald
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {emeraldPlayers.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B1120] border border-slate-800"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarSvg avatar={p.avatar} size={34} />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate flex items-center gap-1">
                                {p.name}
                                {room.hostId === p.id && (
                                  <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                )}
                              </p>
                              <p
                                className={`text-[11px] ${
                                  p.connected ? 'text-slate-400' : 'text-amber-400'
                                }`}
                              >
                                {p.connected ? (p.ready ? 'Ready' : 'Waiting') : 'Reconnecting…'}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Crimson Team / Arena Opponents */}
                  <div className="bg-[#131C31] border border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-rose-400">
                        {room.playMode === 'coop_arena'
                          ? 'Arena Defenders (AI)'
                          : `Crimson Squad (${crimsonPlayers.length}/${room.teamSize})`}
                      </h3>
                      {room.playMode === 'versus_teams' && me?.team !== 'crimson' && (
                        <button
                          type="button"
                          onClick={mp.switchTeam}
                          className="text-xs text-slate-300 underline hover:text-white"
                        >
                          Join Crimson
                        </button>
                      )}
                    </div>
                    {room.playMode === 'coop_arena' ? (
                      <p className="text-xs text-slate-400 leading-relaxed py-3">
                        Your 1–4 player squad teams up together against adaptive Arena Guards and
                        security hazards.
                      </p>
                    ) : crimsonPlayers.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        Waiting for friends on Team Crimson…
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {crimsonPlayers.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between p-2.5 rounded-lg bg-[#0B1120] border border-slate-800"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AvatarSvg avatar={p.avatar} size={34} />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-white truncate">
                                  {p.name}
                                </p>
                                <p
                                  className={`text-[11px] ${
                                    p.connected ? 'text-slate-400' : 'text-amber-400'
                                  }`}
                                >
                                  {p.connected ? (p.ready ? 'Ready' : 'Waiting') : 'Reconnecting…'}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131C31] border border-slate-800 rounded-xl p-4">
                  <button
                    type="button"
                    onClick={mp.toggleReady}
                    className={`px-4 py-2.5 rounded-lg text-xs font-bold border transition-colors ${
                      me?.ready
                        ? 'bg-emerald-950/50 border-emerald-500 text-emerald-300'
                        : 'bg-[#0B1120] border-slate-700 text-slate-200'
                    }`}
                  >
                    {me?.ready ? 'Ready Confirmed' : 'Mark Ready'}
                  </button>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click');
                        mp.startMatch();
                      }}
                      className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-display font-bold text-sm hover:bg-emerald-400 transition-colors"
                    >
                      <Play className="w-4 h-4 fill-slate-950" />
                      <span>Start Match</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Waiting for squad host to start the match…
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Built-in Real-Time Squad Chat */}
              <div className="lg:col-span-5">
                <SquadChatPanel
                  messages={mp.chat}
                  myTeam={me?.team || 'emerald'}
                  onSend={handleSendChat}
                />
              </div>
            </div>
          )}

          {/* Active Gameplay */}
          {(room.phase === 'COUNTDOWN' || room.phase === 'PLAYING') && (
            <div>
              {room.gameId === 'glyph_chain' ? (
                <GlyphChainGame
                  room={room}
                  playerId={mp.playerId}
                  feedback={mp.glyphFeedback}
                  clearFeedback={() => mp.setGlyphFeedback(null)}
                  selectTiles={mp.selectGlyphTiles}
                  submitWord={mp.submitGlyphWord}
                  shuffleBoard={mp.shuffleGlyphBoard}
                />
              ) : (
                <ArcadeCanvasGame
                  room={room}
                  playerId={mp.playerId}
                  snapshotRef={mp.snapshotRef}
                  sendInput={mp.sendInput}
                />
              )}

              {/* Collapsible Non-Blocking In-Game Chat Drawer */}
              {chatDrawerOpen && (
                <div className="fixed bottom-4 right-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] shadow-2xl">
                  <div className="flex justify-end mb-1">
                    <button
                      type="button"
                      onClick={() => setChatDrawerOpen(false)}
                      className="px-2.5 py-1 rounded-md bg-[#131C31] border border-slate-700 text-xs text-slate-300 hover:text-white"
                    >
                      Close Chat
                    </button>
                  </div>
                  <SquadChatPanel
                    messages={mp.chat}
                    myTeam={me?.team || 'emerald'}
                    onSend={handleSendChat}
                    compact
                  />
                </div>
              )}
            </div>
          )}

          {/* Victory / Results Overlay Modal */}
          {room.phase === 'RESULTS' && (
            <div className="max-w-2xl mx-auto bg-[#131C31] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="text-center space-y-2">
                <p className="text-xs font-semibold text-amber-400">Match Complete</p>
                <h2 className="font-display text-3xl font-extrabold text-white">
                  {room.winnerTeam === 'tie'
                    ? 'Draw Match!'
                    : room.winnerTeam === 'emerald'
                    ? 'Emerald Squad Victory!'
                    : 'Crimson Victory!'}
                </h2>
                {lastMatchReward && (
                  <p className="text-sm font-mono-num text-emerald-400">
                    +{lastMatchReward.xp} XP · +{lastMatchReward.coins} Coins Earned
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                {[...room.players]
                  .sort((a, b) => b.score - a.score)
                  .map((p) => {
                    const isMe = p.id === mp.playerId;
                    const isMvp = p.id === room.mvpPlayerId;
                    const canLike =
                      Boolean(firebaseUser) &&
                      p.uid !== firebaseUser?.uid &&
                      !p.uid.startsWith('guest_') &&
                      !givenLikes.includes(p.uid);
                    const alreadyLiked = givenLikes.includes(p.uid);

                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B1120] border border-slate-800"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarSvg avatar={p.avatar} size={40} />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-white truncate">
                              {p.name} {isMe ? '(You)' : ''} {isMvp ? '· MVP' : ''}
                            </p>
                            <p className="text-xs text-slate-400">
                              Team {p.team === 'emerald' ? 'Emerald' : 'Crimson'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono-num text-lg font-bold text-amber-400">
                            {p.score}
                          </span>
                          {!isMe && !p.uid.startsWith('guest_') && (
                            <button
                              type="button"
                              disabled={!canLike}
                              onClick={() => handleGiveLike(p.uid)}
                              className={`p-2 rounded-lg border ${
                                alreadyLiked
                                  ? 'bg-rose-950/40 border-rose-700 text-rose-400'
                                  : 'bg-[#131C31] border-slate-700 text-slate-300 hover:text-rose-400'
                              }`}
                              title="Send Like"
                            >
                              <Heart
                                className={`w-4 h-4 ${alreadyLiked ? 'fill-rose-400' : ''}`}
                              />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {isHost ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('click');
                        mp.startMatch();
                      }}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>Play Again</span>
                    </button>
                    <button
                      type="button"
                      onClick={mp.returnLobby}
                      className="px-5 py-2.5 rounded-lg border border-slate-700 text-sm font-semibold text-slate-200 hover:text-white"
                    >
                      Return to Lobby
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-slate-400">
                    Waiting for host to start the next round or return to lobby…
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-center">
                {ratedGames.includes(room.gameId) ? (
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span>Thanks for rating {currentGameMeta.title}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setReviewModalGame(room.gameId);
                    }}
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1.5"
                  >
                    <Star className="w-3.5 h-3.5" />
                    <span>Rate {currentGameMeta.title}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // 3. MAIN ARENA HUB (3-Zone Top Bar Contract + Tabs)
  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {toastEl}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-800 bg-[#0F172A]">
        <button
          type="button"
          onClick={() => setHubTab('play')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          SquadPulse
        </button>

        <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
          {(
            [
              { id: 'play', label: 'Arena Lobby' },
              { id: 'avatar', label: 'Avatar Studio' },
              { id: 'tasks', label: 'Tasks & Ranks' },
              { id: 'challenges', label: 'Challenges' },
              { id: 'help', label: 'Help Centre' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playSound('click');
                setHubTab(tab.id);
              }}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                hubTab === tab.id
                  ? 'border-emerald-500 text-white font-semibold'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          {firebaseUser ? (
            <button
              type="button"
              onClick={signOutUser}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#131C31] border border-slate-700 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap shrink-0"
            >
              <AvatarSvg avatar={profile.avatar} size={22} />
              <span className="hidden sm:inline max-w-[110px] truncate">{profile.displayName}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 space-y-8">
        {/* Explicit Permission-First Notification Prompt */}
        {showNotifBanner && !notificationsEnabled && (
          <div className="bg-[#131C31] border border-slate-800 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-amber-400 shrink-0" />
              <p className="text-sm text-slate-200">
                Want witty reminders about your most played game and friend challenge alerts?
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 whitespace-nowrap"
              >
                Allow Notifications
              </button>
              <button
                type="button"
                onClick={() => setShowNotifBanner(false)}
                className="px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white whitespace-nowrap"
              >
                Maybe Later
              </button>
            </div>
          </div>
        )}

        {hubTab === 'play' && (
          <div className="space-y-8">
            {/* Game Selection Grid (3 Cross-Platform Games) */}
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  Choose Your Arena Game
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  All three games support 1–4 player teams across desktop keyboard and mobile touch.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {GAMES.map((game) => {
                  const isSelected = selectedGame === game.id;
                  return (
                    <div
                      key={game.id}
                      className={`text-left rounded-xl overflow-hidden border transition-all flex flex-col bg-[#131C31] ${
                        isSelected
                          ? 'border-emerald-500 ring-1 ring-emerald-500/60'
                          : 'border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click');
                          setSelectedGame(game.id);
                        }}
                        className="text-left flex-1 flex flex-col"
                      >
                        <div className="aspect-[4/3] w-full bg-[#0F172A] overflow-hidden relative">
                          <img
                            src={game.imageUrl}
                            alt={game.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between space-y-3 w-full">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="font-display text-lg font-bold text-white">
                                {game.title}
                              </h2>
                              {isSelected && (
                                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {game.tagline} · {game.durationSec}s
                            </p>
                            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                              {game.description}
                            </p>
                          </div>
                        </div>
                      </button>

                      <div className="px-4 py-3 border-t border-slate-800/80 flex items-center justify-between gap-2 bg-[#0F172A]/40">
                        <span className="text-[11px] text-slate-400 truncate">
                          {game.controlsDesktop}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playSound('click');
                            setDemoModalGame(game.id);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1120] border border-slate-700 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500 whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Demo & Guide</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Create vs Join Squad Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Create Squad Lobby */}
              <div className="lg:col-span-7 bg-[#131C31] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                      <Users className="w-5 h-5 text-emerald-400" />
                      <span>Create Squad Lobby</span>
                    </h2>
                    <span className="font-mono-num text-xs text-slate-400">
                      {mp.connected
                        ? mp.latencyMs !== null
                          ? `Real-Time Sync · ${mp.latencyMs}ms`
                          : 'Real-Time Sync Ready'
                        : 'Connecting…'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Players Per Team (1–4)
                      </label>
                      <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#0B1120] rounded-lg">
                        {([1, 2, 3, 4] as TeamSize[]).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSelectedTeamSize(n)}
                            className={`py-2 rounded-md text-sm font-mono-num font-bold transition-colors ${
                              selectedTeamSize === n
                                ? 'bg-emerald-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Match Format
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B1120] rounded-lg">
                        <button
                          type="button"
                          onClick={() => setSelectedPlayMode('coop_arena')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                            selectedPlayMode === 'coop_arena'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Co-op Squad
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPlayMode('versus_teams')}
                          className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                            selectedPlayMode === 'versus_teams'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Team vs Team
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!mp.connected}
                  onClick={handleCreateRoom}
                  className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-display font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-50"
                >
                  Create {GAMES.find((g) => g.id === selectedGame)?.title} Lobby ({selectedTeamSize}
                  {selectedPlayMode === 'versus_teams' ? `v${selectedTeamSize}` : '-Player Squad'})
                </button>
              </div>

              {/* Join via Invitation Code */}
              <form
                onSubmit={handleJoinRoom}
                className="lg:col-span-5 bg-[#131C31] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                    <Shield className="w-5 h-5 text-amber-400" />
                    <span>Join with Invite Code</span>
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Paste your friend’s 6-character squad code to join their team across desktop or
                    mobile.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Invitation Code
                    </label>
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      maxLength={8}
                      placeholder="e.g. SP8K4M"
                      className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-4 py-3 font-mono-num text-lg font-bold tracking-widest text-amber-400 placeholder-slate-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {mp.roomError && (
                    <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/50 rounded-lg px-3 py-2">
                      {mp.roomError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!mp.connected || joinCodeInput.trim().length < 4}
                  className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-sm hover:bg-amber-300 transition-colors disabled:opacity-50"
                >
                  Join Squad Lobby
                </button>
              </form>
            </section>
          </div>
        )}

        {hubTab === 'avatar' && (
          <AvatarStudioView profile={profile} onUpdateProfile={persistProfile} />
        )}

        {hubTab === 'tasks' && (
          <TasksAndLeaderboardView
            profile={profile}
            leaderboard={leaderboard}
            givenLikes={givenLikes}
            isSignedIn={Boolean(firebaseUser)}
            onClaimTask={handleClaimTask}
            onGiveLike={handleGiveLike}
            onRefreshLeaderboard={async () => {
              if (!firebaseUser) return;
              const board = await fetchLeaderboard();
              setLeaderboard(board);
            }}
            onRequestSignIn={handleSignIn}
          />
        )}

        {hubTab === 'challenges' && (
          <ChallengesAndNotificationsView
            profile={profile}
            challenges={challenges}
            isSignedIn={Boolean(firebaseUser)}
            notificationsEnabled={notificationsEnabled}
            onEnableNotifications={handleEnableNotifications}
            onFireHumorPing={fireHumorNotification}
            onCreateChallenge={handleCreateChallenge}
            onAcceptChallenge={handleAcceptChallenge}
            onLaunchChallengeMatch={(gId) => {
              setSelectedGame(gId);
              setHubTab('play');
            }}
            onRequestSignIn={handleSignIn}
          />
        )}

        {hubTab === 'help' && (
          <HelpCentreView
            isSignedIn={Boolean(firebaseUser)}
            tickets={supportTickets}
            reviews={gameReviews}
            initialGame={selectedGame}
            onSubmitTicket={handleCreateSupportTicket}
            onDeleteTicket={handleDeleteSupportTicket}
            onRequestSignIn={handleSignIn}
          />
        )}
      </main>

      {demoModalGame && (
        <GameDemoModal initialGame={demoModalGame} onClose={() => setDemoModalGame(null)} />
      )}
    </div>
  );
}

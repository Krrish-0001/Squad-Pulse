import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Heart, Lock, Trophy } from 'lucide-react';
import { playSound } from '../lib/audio';
import {
  COSMETIC_ITEMS,
  GAMES,
  isTaskTierUnlocked,
  PROGRESSIVE_TASKS,
  ProgressiveTask,
  xpBoundsForLevel,
} from '../shared/catalog';
import { UserPublicProfile } from '../shared/types';
import { AvatarSvg } from './AvatarSvg';

interface TasksAndLeaderboardProps {
  profile: UserPublicProfile;
  leaderboard: UserPublicProfile[];
  givenLikes: string[];
  isSignedIn: boolean;
  onClaimTask: (task: ProgressiveTask) => Promise<void>;
  onGiveLike: (targetUid: string) => Promise<void>;
  onRefreshLeaderboard: () => Promise<void>;
  onRequestSignIn: () => void;
}

export const TasksAndLeaderboardView: React.FC<TasksAndLeaderboardProps> = ({
  profile,
  leaderboard,
  givenLikes,
  isSignedIn,
  onClaimTask,
  onGiveLike,
  onRefreshLeaderboard,
  onRequestSignIn,
}) => {
  const [sortBy, setSortBy] = useState<'xp' | 'wins' | 'likes'>('xp');
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [busyLike, setBusyLike] = useState<string | null>(null);

  const bounds = xpBoundsForLevel(profile.level);
  const xpPct = Math.min(
    100,
    Math.max(0, Math.round(((profile.xp - bounds.currentFloor) / (bounds.nextCeil - bounds.currentFloor)) * 100))
  );

  const winRate =
    profile.matchesPlayed > 0 ? Math.round((profile.wins / profile.matchesPlayed) * 100) : 0;

  const favGameTitle =
    GAMES.find((g) => g.id === profile.mostPlayedGame)?.title || 'Not Ranked Yet';

  const sortedBoard = useMemo(() => {
    const list = leaderboard.length > 0 ? [...leaderboard] : [profile];
    return list.sort((a, b) => {
      if (sortBy === 'wins') return b.wins - a.wins || b.xp - a.xp;
      if (sortBy === 'likes') return b.likesReceived - a.likesReceived || b.xp - a.xp;
      return b.xp - a.xp;
    });
  }, [leaderboard, profile, sortBy]);

  const handleClaim = async (task: ProgressiveTask) => {
    setBusyTask(task.id);
    await onClaimTask(task);
    playSound('victory');
    setBusyTask(null);
  };

  const handleLike = async (uid: string) => {
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    setBusyLike(uid);
    await onGiveLike(uid);
    playSound('like');
    setBusyLike(null);
  };

  return (
    <div className="space-y-8">
      {/* Player Statistics Summary Strip */}
      <div className="bg-[#131C31] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <AvatarSvg avatar={profile.avatar} size={64} />
            <div>
              <h2 className="font-display text-xl font-bold text-white">{profile.displayName}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Level {profile.level} · Most Played: {favGameTitle}
              </p>
              <div className="mt-2.5 w-56 sm:w-72">
                <div className="flex justify-between text-[11px] font-mono-num text-slate-400 mb-1">
                  <span>{profile.xp} XP</span>
                  <span>Next Lv: {bounds.nextCeil} XP</span>
                </div>
                <div className="h-2 rounded-full bg-[#0B1120] overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-transform duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 md:pt-0 border-t md:border-t-0 border-slate-800">
            <div>
              <p className="text-xs text-slate-400">Matches</p>
              <p className="font-mono-num text-xl font-bold text-white">{profile.matchesPlayed}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Wins / Rate</p>
              <p className="font-mono-num text-xl font-bold text-emerald-400">
                {profile.wins} · {winRate}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Likes Received</p>
              <p className="font-mono-num text-xl font-bold text-rose-400">{profile.likesReceived}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Tasks Done</p>
              <p className="font-mono-num text-xl font-bold text-amber-400">
                {profile.completedTaskIds.length}/{PROGRESSIVE_TASKS.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Progressive Tasks + Community Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Progressive Task Ladder */}
        <div className="lg:col-span-6 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span>Progressive Arena Tasks</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Start easy, claim rewards, and unlock tougher mastery tiers.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {PROGRESSIVE_TASKS.map((task) => {
              const unlocked = isTaskTierUnlocked(task.tier, profile.completedTaskIds);
              const claimed = profile.completedTaskIds.includes(task.id);
              const currentVal = profile.taskProgress[task.metric] || 0;
              const pct = Math.min(100, Math.round((currentVal / task.target) * 100));
              const canClaim = unlocked && !claimed && currentVal >= task.target;
              const cosmeticName = task.rewardCosmeticId
                ? COSMETIC_ITEMS.find((c) => c.id === task.rewardCosmeticId)?.name
                : null;

              return (
                <div
                  key={task.id}
                  className={`p-4 rounded-xl border ${
                    claimed
                      ? 'bg-[#0B1120]/60 border-slate-800/70 opacity-75'
                      : unlocked
                      ? 'bg-[#0B1120] border-slate-800'
                      : 'bg-[#0B1120]/40 border-slate-800/40 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">{task.tierLabel}</p>
                      <h4 className="font-display font-bold text-sm text-white mt-0.5">
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-300 mt-1">{task.description}</p>
                    </div>

                    {claimed ? (
                      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400 whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4" /> Claimed
                      </span>
                    ) : !unlocked ? (
                      <span
                        title={`Complete Tier ${task.tier - 1} tasks to unlock`}
                        className="flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap"
                      >
                        <Lock className="w-3.5 h-3.5" /> Tier {task.tier - 1} Req.
                      </span>
                    ) : canClaim ? (
                      <button
                        type="button"
                        disabled={busyTask === task.id}
                        onClick={() => handleClaim(task)}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 transition-colors whitespace-nowrap"
                      >
                        Claim Reward
                      </button>
                    ) : (
                      <span className="font-mono-num text-xs text-slate-400 whitespace-nowrap">
                        {Math.min(currentVal, task.target)}/{task.target}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-4">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${claimed || canClaim ? 'bg-emerald-500' : 'bg-amber-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono-num text-slate-400 whitespace-nowrap">
                      +{task.rewardXp} XP · +{task.rewardCoins} Coins
                      {cosmeticName ? ` · ${cosmeticName}` : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Community Cloud Leaderboard */}
        <div className="lg:col-span-6 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-emerald-400" />
                <span>Community Leaderboard</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isSignedIn
                  ? 'Top arena competitors synced from Cloud Firestore.'
                  : 'Sign in with Google to publish your rank and like community players.'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0B1120] rounded-lg">
              {(['xp', 'wins', 'likes'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors ${
                    sortBy === mode
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {!isSignedIn && (
            <div className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-300">
                Sign in to save your stats to the global leaderboard and send likes.
              </p>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold whitespace-nowrap"
              >
                Google Sign-In
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            {sortedBoard.map((entry, idx) => {
              const isMe = entry.uid === profile.uid;
              const alreadyLiked = givenLikes.includes(entry.uid);
              const fav = GAMES.find((g) => g.id === entry.mostPlayedGame)?.title || 'Arena';
              const entryWinRate =
                entry.matchesPlayed > 0
                  ? Math.round((entry.wins / entry.matchesPlayed) * 100)
                  : 0;
              const entryTasksDone = entry.completedTaskIds?.length || 0;

              return (
                <div
                  key={entry.uid}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                    isMe
                      ? 'bg-emerald-950/25 border-emerald-600/60'
                      : 'bg-[#0B1120] border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-sm font-bold text-slate-400 w-6 text-center">
                      #{idx + 1}
                    </span>
                    <AvatarSvg avatar={entry.avatar} size={38} className="shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-white truncate">
                        {entry.displayName} {isMe ? '(You)' : ''}
                      </p>
                      <p className="text-xs text-slate-400 truncate font-mono-num">
                        Lv {entry.level} · {entry.wins}/{entry.matchesPlayed}W ({entryWinRate}%) · {entryTasksDone}/{PROGRESSIVE_TASKS.length} tasks · {fav}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-bold text-amber-400">
                        {entry.xp} XP
                      </p>
                      <p className="font-mono-num text-[11px] text-slate-400">
                        {entry.likesReceived} likes
                      </p>
                    </div>

                    {!isMe && (
                      <button
                        type="button"
                        disabled={alreadyLiked || busyLike === entry.uid}
                        onClick={() => handleLike(entry.uid)}
                        title={alreadyLiked ? 'Already liked' : 'Send Kudos Like'}
                        className={`p-2 rounded-lg border transition-colors ${
                          alreadyLiked
                            ? 'bg-rose-950/40 border-rose-700/60 text-rose-400'
                            : 'bg-[#131C31] border-slate-700 text-slate-300 hover:text-rose-400 hover:border-rose-500/60'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${alreadyLiked ? 'fill-rose-400' : ''}`} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {isSignedIn && (
            <button
              type="button"
              onClick={onRefreshLeaderboard}
              className="w-full py-2 rounded-lg border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/40 transition-colors"
            >
              Refresh Cloud Rankings
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

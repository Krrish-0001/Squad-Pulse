import React, { useState } from 'react';
import { Bell, BellRing, Copy, Flame, Send, Swords } from 'lucide-react';
import { playSound } from '../lib/audio';
import { GAMES, pickHumoredUpdate } from '../shared/catalog';
import { FriendChallenge, GameId, UserPublicProfile } from '../shared/types';
import { AvatarSvg } from './AvatarSvg';

interface ChallengesAndNotificationsProps {
  profile: UserPublicProfile;
  challenges: FriendChallenge[];
  isSignedIn: boolean;
  notificationsEnabled: boolean;
  onEnableNotifications: () => Promise<void>;
  onFireHumorPing: (title: string, body: string) => void;
  onCreateChallenge: (
    gameId: GameId,
    targetScore: number,
    taunt: string,
    isPublic: boolean
  ) => Promise<FriendChallenge | null>;
  onAcceptChallenge: (challenge: FriendChallenge) => Promise<void>;
  onLaunchChallengeMatch: (gameId: GameId) => void;
  onRequestSignIn: () => void;
}

export const ChallengesAndNotificationsView: React.FC<ChallengesAndNotificationsProps> = ({
  profile,
  challenges,
  isSignedIn,
  notificationsEnabled,
  onEnableNotifications,
  onFireHumorPing,
  onCreateChallenge,
  onAcceptChallenge,
  onLaunchChallengeMatch,
  onRequestSignIn,
}) => {
  const [gameId, setGameId] = useState<GameId>(
    profile.mostPlayedGame !== 'none' ? profile.mostPlayedGame : 'vault_heist'
  );
  const [targetScore, setTargetScore] = useState<number>(400);
  const [taunt, setTaunt] = useState('Beat this score without blaming lag!');
  const [isPublic, setIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const favTitle =
    GAMES.find((g) => g.id === profile.mostPlayedGame)?.title || 'Arena Showcase';

  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    setCreating(true);
    const created = await onCreateChallenge(gameId, targetScore, taunt, isPublic);
    setCreating(false);
    if (created) {
      playSound('notify');
      onFireHumorPing(
        'Challenge Dropped!',
        `Code ${created.code} is live for ${GAMES.find((g) => g.id === gameId)?.title}. Hope your friends stretched first.`
      );
    }
  };

  const handleTestHumor = () => {
    const msg = pickHumoredUpdate(profile);
    playSound('notify');
    onFireHumorPing(msg.title, msg.body);
  };

  const copyCode = (code: string, id: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Humorous Notification Center & Challenge Composer */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <BellRing className="w-5 h-5 text-amber-400" />
                <span>Humored Arena Alerts</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Get playful updates tuned to your most played game ({favTitle}) and incoming friend dares.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onEnableNotifications}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors ${
                notificationsEnabled
                  ? 'bg-emerald-950/60 border border-emerald-600 text-emerald-300'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>
                {notificationsEnabled
                  ? 'Browser Notifications Active'
                  : 'Ask Permission & Enable Alerts'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTestHumor}
              className="px-4 py-2.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Preview Game Dispatch
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmitChallenge}
          className="bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Swords className="w-5 h-5 text-emerald-400" />
              <span>Send Custom Friend Challenge</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Set a target score and a witty taunt to pull friends back into the arena.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Game</label>
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value as GameId)}
                className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {GAMES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Target Score to Beat
              </label>
              <input
                type="number"
                min={50}
                max={10000}
                step={50}
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono-num text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Humorous Taunt
              </label>
              <input
                type="text"
                maxLength={120}
                value={taunt}
                onChange={(e) => setTaunt(e.target.value)}
                className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded border-slate-600 accent-emerald-500"
              />
              <span>Post to Community Challenge Board as well as shareable code</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{isSignedIn ? 'Create & Send Challenge' : 'Sign In to Send Challenge'}</span>
          </button>
        </form>
      </div>

      {/* Right: Active Challenges Feed */}
      <div className="lg:col-span-7 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-400" />
              <span>Active Friend Challenges</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Accept an open dare or play the featured game to beat the target score.
            </p>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-slate-400">
              Sign in with Google to view, accept, and issue cloud-synced friend challenges.
            </p>
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
            >
              Google Sign-In
            </button>
          </div>
        ) : challenges.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No challenges posted yet. Create the first dare on the left!
          </div>
        ) : (
          <div className="space-y-3">
            {challenges.map((ch) => {
              const gameName = GAMES.find((g) => g.id === ch.gameId)?.title || ch.gameId;
              const isMine = ch.creatorUid === profile.uid;
              const isParticipant = isMine || ch.acceptedByUid === profile.uid;

              return (
                <div
                  key={ch.id}
                  className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <AvatarSvg avatar={ch.creatorAvatar} size={40} />
                      <div>
                        <p className="font-display font-bold text-sm text-white">
                          {ch.creatorName} · {gameName}
                        </p>
                        <p className="text-xs text-slate-400 font-mono-num">
                          Target: {ch.targetScore} pts · Code: {ch.code} · Status: {ch.status}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => copyCode(ch.code, ch.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedId === ch.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <p className="text-sm text-amber-300 italic">“{ch.taunt}”</p>

                  <div className="flex items-center justify-between pt-1">
                    {ch.status === 'open' && !isMine && (
                      <button
                        type="button"
                        onClick={() => onAcceptChallenge(ch)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors"
                      >
                        Accept Challenge
                      </button>
                    )}
                    {ch.status === 'accepted' && isParticipant && (
                      <button
                        type="button"
                        onClick={() => onLaunchChallengeMatch(ch.gameId)}
                        className="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 transition-colors"
                      >
                        Play {gameName} Now
                      </button>
                    )}
                    {ch.status === 'completed' && (
                      <span className="text-xs font-semibold text-emerald-400">
                        Winner:{' '}
                        {ch.winnerUid === ch.creatorUid ? ch.creatorName : ch.acceptedByName || 'Challenger'}
                      </span>
                    )}
                    {ch.status === 'open' && isMine && (
                      <span className="text-xs text-slate-400">Waiting for a friend to accept…</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

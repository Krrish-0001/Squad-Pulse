import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Gamepad2,
  LifeBuoy,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { playSound } from '../lib/audio';
import { GAMES, HELP_BASICS } from '../shared/catalog';
import {
  GameId,
  GameReview,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketGameId,
} from '../shared/types';
import { InteractiveGameDemo } from './InteractiveGameDemo';

interface HelpCentreViewProps {
  isSignedIn: boolean;
  tickets: SupportTicket[];
  reviews: GameReview[];
  initialGame?: GameId;
  onSubmitTicket: (input: {
    category: SupportTicketCategory;
    gameId: SupportTicketGameId;
    subject: string;
    description: string;
  }) => Promise<SupportTicket | null>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onRequestSignIn: () => void;
}

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  bug: 'Gameplay Bug',
  multiplayer: 'Multiplayer / Invite Code',
  controls: 'Controls / Touch Input',
  account: 'Account & Rewards',
  other: 'Other Feedback',
};

export const HelpCentreView: React.FC<HelpCentreViewProps> = ({
  isSignedIn,
  tickets,
  reviews,
  initialGame = 'vault_heist',
  onSubmitTicket,
  onDeleteTicket,
  onRequestSignIn,
}) => {
  const [section, setSection] = useState<'demos' | 'basics' | 'report'>('demos');
  const [demoGame, setDemoGame] = useState<GameId>(initialGame);

  const [category, setCategory] = useState<SupportTicketCategory>('bug');
  const [gameId, setGameId] = useState<SupportTicketGameId>('general');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }

    const cleanSub = subject.trim();
    const cleanDesc = description.trim();
    if (cleanSub.length < 3) {
      setFormMsg({ ok: false, text: 'Please enter a subject of at least 3 characters.' });
      return;
    }
    if (cleanDesc.length < 10) {
      setFormMsg({ ok: false, text: 'Please describe the issue in at least 10 characters.' });
      return;
    }

    setSubmitting(true);
    try {
      const created = await onSubmitTicket({
        category,
        gameId,
        subject: cleanSub,
        description: cleanDesc,
      });
      if (created) {
        playSound('notify');
        setSubject('');
        setDescription('');
        setFormMsg({
          ok: true,
          text: 'Problem report submitted! Our team can review your ticket below.',
        });
      }
    } catch {
      setFormMsg({ ok: false, text: 'Could not submit report right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Section Switcher */}
      <div className="bg-[#131C31] border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white flex items-center gap-2.5">
            <LifeBuoy className="w-6 h-6 text-emerald-400" />
            <span>Help Centre & Interactive Guides</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Practice each game in a live demo, check desktop and touch controls, learn the basics, or report an issue.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setSection('demos');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'demos'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Demos & Controls</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setSection('basics');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'basics'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Arena Basics</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSound('click');
              setSection('report');
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'report'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Report Problem</span>
          </button>
        </div>
      </div>

      {/* Section 1: Interactive Demos & Controls Guide */}
      {section === 'demos' && (
        <div className="bg-[#131C31] border border-slate-800 rounded-xl p-5 sm:p-6">
          <InteractiveGameDemo selectedGame={demoGame} onSelectGame={setDemoGame} />
        </div>
      )}

      {/* Section 2: Arena Basics Walkthrough */}
      {section === 'basics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {HELP_BASICS.map((topic) => (
              <div
                key={topic.id}
                className="bg-[#131C31] border border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-xs font-bold text-amber-400">
                    {topic.step}. Basics
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{topic.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{topic.summary}</p>
                <ul className="space-y-2 pt-2 border-t border-slate-800">
                  {topic.details.map((line, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {reviews.length > 0 && (
            <div className="bg-[#131C31] border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-white">Your Game Ratings</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {reviews.map((rev) => {
                  const title = GAMES.find((g) => g.id === rev.gameId)?.title || rev.gameId;
                  return (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-lg bg-[#0B1120] border border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white">{title}</span>
                        <span className="flex items-center gap-1 font-mono-num text-xs font-bold text-amber-400">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          {rev.rating}/5
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-slate-400 leading-relaxed">“{rev.comment}”</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section 3: Share Problems / Support Ticket Form */}
      {section === 'report' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleReportSubmit}
            className="lg:col-span-6 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-white">Share a Problem</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Facing lag, a controls glitch, or an invite issue? Tell us what happened so we can fix it.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Problem Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                  className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                >
                  {(Object.keys(CATEGORY_LABELS) as SupportTicketCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Affected Area / Game
                </label>
                <select
                  value={gameId}
                  onChange={(e) => setGameId(e.target.value as SupportTicketGameId)}
                  className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="general">General / Arena Hub</option>
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Short Summary (3–80 chars)
              </label>
              <input
                type="text"
                maxLength={80}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Touch thumbpad sticks when dragging fast"
                className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Describe What Happened (10–600 chars)
              </label>
              <textarea
                rows={4}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share your device, browser, and steps so we can reproduce the issue..."
                className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
              <p className="text-[11px] text-slate-500 text-right font-mono-num mt-1">
                {description.length}/600
              </p>
            </div>

            {formMsg && (
              <p
                className={`text-xs font-semibold rounded-lg px-3 py-2 border ${
                  formMsg.ok
                    ? 'text-emerald-300 bg-emerald-950/40 border-emerald-700/50'
                    : 'text-rose-300 bg-rose-950/40 border-rose-800/50'
                }`}
              >
                {formMsg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-display font-bold text-sm hover:bg-emerald-400 transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>
                {isSignedIn
                  ? submitting
                    ? 'Submitting…'
                    : 'Submit Problem Report'
                  : 'Sign In to Submit Report'}
              </span>
            </button>
          </form>

          {/* User's Submitted Problem Reports */}
          <div className="lg:col-span-6 bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Your Reported Issues</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Track problems you have shared with the SquadPulse team.
              </p>
            </div>

            {!isSignedIn ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-400">
                  Sign in with Google to save and view your submitted problem reports.
                </p>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"
                >
                  Google Sign-In
                </button>
              </div>
            ) : tickets.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No issues reported yet. Everything running smoothly!
              </div>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {tickets.map((t) => {
                  const gameName =
                    t.gameId === 'general'
                      ? 'General / Hub'
                      : GAMES.find((g) => g.id === t.gameId)?.title || t.gameId;
                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-sm text-white truncate">
                            {t.subject}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {CATEGORY_LABELS[t.category]} · {gameName} ·{' '}
                            <span className="text-emerald-400 font-semibold capitalize">
                              {t.status}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteTicket(t.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                          title="Withdraw report"
                          aria-label="Withdraw report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{t.description}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

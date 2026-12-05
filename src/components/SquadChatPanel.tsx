import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Users } from 'lucide-react';
import { ChatMessage, TeamSide } from '../shared/types';
import { AvatarSvg } from './AvatarSvg';

interface SquadChatPanelProps {
  messages: ChatMessage[];
  myTeam: TeamSide;
  onSend: (channel: 'team' | 'all', text: string, isPing?: boolean) => void;
  compact?: boolean;
}

const QUICK_PINGS = ['On my way!', 'Need backup!', 'Nice play!', 'Focus objective!'];

export const SquadChatPanel: React.FC<SquadChatPanelProps> = ({
  messages,
  myTeam,
  onSend,
  compact = false,
}) => {
  const [channel, setChannel] = useState<'team' | 'all'>('team');
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSend(channel, clean, false);
    setDraft('');
  };

  return (
    <div
      className={`flex flex-col bg-[#131C31] border border-slate-800 rounded-xl overflow-hidden ${
        compact ? 'h-[360px]' : 'h-[430px]'
      }`}
    >
      {/* Header + Channel Switch */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <span>Squad Comms</span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B1120] rounded-lg">
          <button
            type="button"
            onClick={() => setChannel('team')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              channel === 'team'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Team ({myTeam === 'emerald' ? 'Emerald' : 'Crimson'})
          </button>
          <button
            type="button"
            onClick={() => setChannel('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              channel === 'all'
                ? 'bg-slate-200 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Room
          </button>
        </div>
      </div>

      {/* Messages */}
      <div ref={listRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 px-4">
            <Users className="w-6 h-6 mb-2 opacity-60" />
            <p className="text-xs">
              Real-time squad chat ready. Coordinate routes or send quick tactical pings below.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex items-start gap-2.5">
              <AvatarSvg avatar={m.senderAvatar} size={28} className="shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-200 truncate">{m.senderName}</span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span
                    className={
                      m.channel === 'team' ? 'text-emerald-400 font-medium' : 'text-slate-400'
                    }
                  >
                    {m.channel === 'team' ? 'Team' : 'Room'}
                  </span>
                </div>
                <p
                  className={`text-sm break-words leading-snug mt-0.5 ${
                    m.isPing ? 'text-amber-300 font-medium' : 'text-slate-300'
                  }`}
                >
                  {m.text}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quick Pings */}
      <div className="px-3 py-2 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto">
        {QUICK_PINGS.map((ping) => (
          <button
            key={ping}
            type="button"
            onClick={() => onSend(channel, ping, true)}
            className="px-2.5 py-1 rounded-md bg-[#0B1120] border border-slate-800 text-xs text-slate-300 hover:text-white hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
          >
            {ping}
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={180}
          placeholder={`Message ${channel === 'team' ? 'teammates' : 'everyone'}...`}
          className="flex-1 bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          className="p-2.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shrink-0"
          aria-label="Send chat message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};

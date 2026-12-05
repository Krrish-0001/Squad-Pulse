import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { playSound } from '../lib/audio';
import { GameId } from '../shared/types';
import { InteractiveGameDemo } from './InteractiveGameDemo';

interface GameDemoModalProps {
  initialGame: GameId;
  onClose: () => void;
}

export const GameDemoModal: React.FC<GameDemoModalProps> = ({ initialGame, onClose }) => {
  const [gameId, setGameId] = useState<GameId>(initialGame);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Game Demo and Controls Guide"
    >
      <div className="w-full max-w-5xl bg-[#131C31] border border-slate-700 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                How to Play · Interactive Demo & Controls
              </h2>
              <p className="text-xs text-slate-400">
                Try the live practice arena below before jumping into a multiplayer match.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <InteractiveGameDemo selectedGame={gameId} onSelectGame={setGameId} />
      </div>
    </div>
  );
};

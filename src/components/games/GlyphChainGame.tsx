import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { isSoundMuted, playSound, setSoundMuted } from '../../lib/audio';
import { RoomSnapshot } from '../../shared/types';

interface GlyphChainGameProps {
  room: RoomSnapshot;
  playerId: string;
  feedback: { ok: boolean; text: string } | null;
  clearFeedback: () => void;
  selectTiles: (indices: number[]) => void;
  submitWord: (indices: number[]) => void;
  shuffleBoard: () => void;
}

function isAdjacent(a: number, b: number, size: number): boolean {
  const ar = Math.floor(a / size);
  const ac = a % size;
  const br = Math.floor(b / size);
  const bc = b % size;
  return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1 && a !== b;
}

export const GlyphChainGame: React.FC<GlyphChainGameProps> = ({
  room,
  playerId,
  feedback,
  clearFeedback,
  selectTiles,
  submitWord,
  shuffleBoard,
}) => {
  const gc = room.glyphChain;
  const [selected, setSelected] = useState<number[]>([]);
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());

  useEffect(() => {
    const stopDrag = () => setDragging(false);
    window.addEventListener('pointerup', stopDrag);
    return () => window.removeEventListener('pointerup', stopDrag);
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(clearFeedback, 2000);
    return () => window.clearTimeout(t);
  }, [feedback, clearFeedback]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.key === 'Enter' && selected.length >= 3) {
        submitWord(selected);
        setSelected([]);
      } else if (e.key === 'Escape') {
        setSelected([]);
        selectTiles([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, selectTiles, submitWord]);

  if (!gc) return null;

  const tryAddTile = (idx: number) => {
    if (room.phase !== 'PLAYING') return;
    const pos = selected.indexOf(idx);
    if (pos !== -1) {
      // Clicking the last tile again deselects it cleanly
      if (pos === selected.length - 1) {
        const next = selected.slice(0, -1);
        setSelected(next);
        selectTiles(next);
        playSound('click');
      }
      return;
    }
    if (selected.length >= 7) return;
    if (selected.length === 0 || isAdjacent(selected[selected.length - 1], idx, gc.size)) {
      const next = [...selected, idx];
      setSelected(next);
      selectTiles(next);
      playSound('click');
    }
  };

  const currentWord = selected.map((i) => gc.tiles[i]?.letter || '').join('');
  const estPoints = (() => {
    if (selected.length < 3) return 0;
    let base = 0;
    let mult = 1;
    selected.forEach((i) => {
      const t = gc.tiles[i];
      if (t) {
        base += t.points;
        if (t.multiplier > mult) mult = t.multiplier;
      }
    });
    const bonus = selected.length >= 5 ? 50 : selected.length === 4 ? 20 : 0;
    return base * mult + bonus;
  })();

  const handleSubmit = () => {
    if (selected.length < 3) return;
    submitWord(selected);
    setSelected([]);
  };

  const handleClear = () => {
    setSelected([]);
    selectTiles([]);
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      {/* Top Perimeter Score & Timer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4 bg-[#131C31] border border-slate-800 rounded-lg px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-emerald-400">Emerald</span>
            <span className="font-mono-num text-lg font-bold text-white">
              {gc.teamScores.emerald}
            </span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-lg font-bold text-white">
              {gc.teamScores.crimson}
            </span>
            <span className="text-xs font-semibold text-rose-400">Crimson</span>
          </div>
        </div>

        <div className="bg-[#131C31] border border-slate-800 rounded-lg px-4 py-2">
          <span className="font-mono-num text-xl font-bold text-amber-400">{room.timeLeft}s</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={shuffleBoard}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#131C31] border border-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Shuffle Grid</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setSoundMuted(next);
              setMuted(next);
            }}
            className="p-2 rounded-lg bg-[#131C31] border border-slate-800 text-slate-300 hover:text-white"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 6x6 Tactile Rune Tile Grid */}
        <div className="lg:col-span-7 bg-[#131C31] border border-slate-800 rounded-xl p-4 sm:p-5 relative">
          {room.phase === 'COUNTDOWN' && (
            <div className="absolute inset-0 z-10 bg-slate-950/70 rounded-xl flex flex-col items-center justify-center">
              <p className="text-sm text-slate-300">Match Starting</p>
              <p className="font-display text-6xl font-extrabold text-amber-400 font-mono-num">
                {room.countdown}
              </p>
            </div>
          )}

          <div
            className="grid grid-cols-6 gap-2 sm:gap-2.5 select-none touch-none"
            onPointerLeave={() => setDragging(false)}
          >
            {gc.tiles.map((tile, idx) => {
              const order = selected.indexOf(idx);
              const isSelected = order !== -1;

              // Check if another teammate has this tile highlighted
              const teammateHighlighted = Object.entries(gc.activeSelections || {}).some(
                ([pid, arr]) => pid !== playerId && arr.includes(idx)
              );

              const ownerBg =
                tile.ownerTeam === 'emerald'
                  ? 'bg-emerald-950/70 border-emerald-700/60'
                  : tile.ownerTeam === 'crimson'
                  ? 'bg-rose-950/70 border-rose-700/60'
                  : 'bg-[#1A2540] border-slate-700';

              return (
                <button
                  key={tile.id}
                  type="button"
                  onPointerDown={() => {
                    setDragging(true);
                    tryAddTile(idx);
                  }}
                  onPointerEnter={() => {
                    if (dragging) tryAddTile(idx);
                  }}
                  className={`relative min-h-[48px] sm:min-h-[58px] rounded-lg border flex flex-col items-center justify-center transition-transform duration-150 ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 border-amber-200 scale-[0.96] shadow-md'
                      : `${ownerBg} text-slate-100 hover:border-slate-500`
                  } ${teammateHighlighted && !isSelected ? 'ring-2 ring-sky-400/70' : ''}`}
                >
                  <span className="font-display text-xl sm:text-2xl font-bold leading-none">
                    {tile.letter}
                  </span>
                  <span
                    className={`font-mono-num text-[10px] mt-0.5 ${
                      isSelected ? 'text-slate-900 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {tile.points}
                  </span>
                  {tile.multiplier > 1 && (
                    <span
                      className={`absolute top-1 right-1 text-[10px] font-bold font-mono-num ${
                        isSelected ? 'text-slate-950' : 'text-amber-400'
                      }`}
                    >
                      {tile.multiplier}x
                    </span>
                  )}
                  {isSelected && (
                    <span className="absolute top-1 left-1.5 text-[10px] font-mono-num font-bold text-slate-900">
                      {order + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Word Action Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
            <div className="min-w-[140px]">
              <p className="text-xs text-slate-400">Active Chain</p>
              <p className="font-display text-xl font-bold text-white tracking-wider min-h-[28px]">
                {currentWord || 'Tap 3–7 tiles'}
                {estPoints > 0 && (
                  <span className="ml-2 text-sm font-mono-num text-emerald-400">+{estPoints}</span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={selected.length === 0}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={selected.length < 3}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 text-sm font-bold hover:bg-emerald-400 disabled:opacity-40 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Submit Word</span>
              </button>
            </div>
          </div>

          {feedback && (
            <p
              className={`mt-2 text-xs font-semibold ${
                feedback.ok ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>

        {/* Squad Word Feed */}
        <div className="lg:col-span-5 bg-[#131C31] border border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-white">Arena Word Feed</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect adjacent letters horizontally, vertically, or diagonally.
            </p>
          </div>

          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {gc.recentWords.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No words forged yet. Link 3+ runes to score!
              </p>
            ) : (
              gc.recentWords.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#0F172A] border border-slate-800/80"
                >
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-white tracking-wide">
                      {item.word}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.playerName} ·{' '}
                      <span
                        className={
                          item.team === 'emerald' ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        {item.team === 'emerald' ? 'Emerald' : 'Crimson'}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-amber-400">
                    +{item.points}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

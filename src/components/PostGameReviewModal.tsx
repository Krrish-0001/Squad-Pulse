import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { playSound } from '../lib/audio';
import { GAMES } from '../shared/catalog';
import { GameId } from '../shared/types';

interface PostGameReviewModalProps {
  gameId: GameId;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  onSkip: () => void;
}

const RATING_LABELS = ['', 'Needs Work', 'Okay', 'Fun', 'Great', 'Awesome!'];

export const PostGameReviewModal: React.FC<PostGameReviewModalProps> = ({
  gameId,
  onSubmit,
  onSkip,
}) => {
  const [rating, setRating] = useState<number>(0);
  const [hovered, setHovered] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const game = GAMES.find((g) => g.id === gameId) || GAMES[0];
  const activeStars = hovered || rating;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) return;
    setSubmitting(true);
    try {
      await onSubmit(rating, comment);
      playSound('like');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="w-full max-w-md bg-[#131C31] border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-5 relative">
        <button
          type="button"
          onClick={() => {
            playSound('click');
            onSkip();
          }}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Skip review"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1.5 pr-6">
          <p className="text-xs font-semibold text-amber-400">Quick Match Feedback</p>
          <h2 id="review-modal-title" className="font-display text-xl font-bold text-white">
            How was {game.title}?
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Rate this game once to help us improve it. Once submitted, we will not ask again for {game.title}.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeStars;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => {
                      playSound('click');
                      setRating(star);
                    }}
                    className="p-1.5 rounded-lg hover:scale-110 transition-transform"
                    aria-label={`Rate ${star} out of 5 stars`}
                  >
                    <Star
                      className={`w-8 h-8 transition-colors ${
                        filled ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-semibold text-slate-300 min-h-[16px]">
              {activeStars > 0 ? RATING_LABELS[activeStars] : 'Tap a star to rate'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Optional Review Comment
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you enjoy or what felt tricky?"
              className="w-full bg-[#0B1120] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onSkip();
              }}
              className="px-4 py-2.5 rounded-lg border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={rating < 1 || submitting}
              className="px-5 py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-display font-bold text-xs hover:bg-emerald-400 disabled:opacity-40 transition-colors"
            >
              {submitting ? 'Saving…' : 'Submit Rating'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  BookHeart,
  Check,
  Heart,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import { createId } from '../../lib/utils';
import { getLocalDateKey } from '../../utils/dailyRollover';
import { downscaleImageFileToDataUrl } from '../../utils/xpSystem';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

const POLAROID_TINTS = [
  'linear-gradient(135deg, rgba(34,197,94,0.22), rgba(16,185,129,0.08))',
  'linear-gradient(135deg, rgba(56,189,248,0.22), rgba(99,102,241,0.08))',
  'linear-gradient(135deg, rgba(245,158,11,0.22), rgba(236,72,153,0.08))',
  'linear-gradient(135deg, rgba(168,85,247,0.22), rgba(129,140,248,0.08))',
];

export const JournalView: React.FC = () => {
  const { state, dispatch, showToast, triggerXpPopup } = useLifeOS();
  const jm = state.journalMoments ?? { entries: {}, moments: [] };

  const [selectedDate, setSelectedDate] = useState(getLocalDateKey());
  const [promptAnswer, setPromptAnswer] = useState('');
  const [gratitude, setGratitude] = useState<[string, string, string]>(['', '', '']);
  const [gratitudeChecked, setGratitudeChecked] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);

  const [momentOpen, setMomentOpen] = useState(false);
  const [mCaption, setMCaption] = useState('');
  const [mPhoto, setMPhoto] = useState<string | undefined>(undefined);
  const [showFavOnly, setShowFavOnly] = useState(false);

  useEffect(() => {
    const existing = jm.entries[selectedDate];
    if (existing) {
      setPromptAnswer(existing.promptAnswer);
      setGratitude([...existing.gratitude] as [string, string, string]);
      setGratitudeChecked([...existing.gratitudeChecked] as [boolean, boolean, boolean]);
    } else {
      setPromptAnswer('');
      setGratitude(['', '', '']);
      setGratitudeChecked([false, false, false]);
    }
  }, [selectedDate, jm.entries]);

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch({
      type: 'SAVE_DAILY_JOURNAL',
      entry: {
        date: selectedDate,
        promptAnswer: promptAnswer.trim(),
        gratitude,
        gratitudeChecked,
      },
    });
    soundEffects.playTaskComplete();
    triggerXpPopup('+10 XP');
    showToast(`Journal saved for ${selectedDate}`, 'success');
  };

  const handleMomentPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await downscaleImageFileToDataUrl(file, 640);
      setMPhoto(url);
    } catch {
      showToast('Could not read photo file', 'error');
    }
  };

  const handleAddMoment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mCaption.trim() && !mPhoto) return;
    dispatch({
      type: 'ADD_MOMENT',
      moment: {
        id: createId('mom'),
        date: selectedDate,
        caption: mCaption.trim() || 'Captured moment',
        photoDataUrl: mPhoto,
        tint: POLAROID_TINTS[jm.moments.length % POLAROID_TINTS.length],
        favorite: false,
      },
    });
    soundEffects.playHabitStreak();
    triggerXpPopup('+10 XP');
    showToast('Added to Moments Wall', 'success');
    setMCaption('');
    setMPhoto(undefined);
    setMomentOpen(false);
  };

  const visibleMoments = showFavOnly ? jm.moments.filter((m) => m.favorite) : jm.moments;

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="editorial-serif text-3xl sm:text-4xl text-white flex items-center gap-2.5">
            <BookHeart className="w-6 h-6 text-[#22C55E]" />
            <span>Journal &amp; Moments</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Quiet daily reflection, gratitude checklist, and Polaroid-style memory wall
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Select journal date"
            className="bg-[#0E1110] border border-white/[0.12] rounded-xl px-3 py-2 text-xs font-mono text-white"
          />
          <button
            type="button"
            onClick={() => setMomentOpen(true)}
            className="obsidian-btn-primary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Moment</span>
          </button>
        </div>
      </div>

      {/* Daily Guided Entry + Gratitude */}
      <form onSubmit={handleSaveEntry} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="bento-card p-5 lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E]">
              Guided Prompt · {selectedDate}
            </span>
            <h2 className="text-lg font-semibold text-white">
              What would you like to make time for tomorrow?
            </h2>
            <textarea
              rows={6}
              value={promptAnswer}
              onChange={(e) => setPromptAnswer(e.target.value)}
              placeholder="Write freely — a quiet coffee walk, calling family, finishing the chapter..."
              className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-xl p-3.5 text-base sm:text-sm text-white placeholder-zinc-500 resize-none focus:outline-none focus:border-[#22C55E]/50"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="obsidian-btn-primary min-h-[42px] px-5 text-xs cursor-pointer"
            >
              Save Reflection
            </button>
          </div>
        </div>

        <div className="bento-card p-5 lg:col-span-5 space-y-3.5">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              3 Things I&apos;m Grateful For
            </h2>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Tap the check to anchor the feeling for today
            </p>
          </div>

          <div className="space-y-2.5">
            {([0, 1, 2] as const).map((idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-[#0A0C0B] border border-white/[0.08]"
              >
                <button
                  type="button"
                  onClick={() => {
                    const next = [...gratitudeChecked] as [boolean, boolean, boolean];
                    next[idx] = !next[idx];
                    setGratitudeChecked(next);
                  }}
                  aria-label={`Toggle gratitude item ${idx + 1}`}
                  className={cn(
                    'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors',
                    gratitudeChecked[idx]
                      ? 'bg-[#22C55E] border-[#22C55E] text-[#05120A]'
                      : 'border-white/20 text-transparent hover:border-[#22C55E]/60'
                  )}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <input
                  type="text"
                  value={gratitude[idx]}
                  onChange={(e) => {
                    const next = [...gratitude] as [string, string, string];
                    next[idx] = e.target.value;
                    setGratitude(next);
                  }}
                  placeholder={`Gratitude #${idx + 1}...`}
                  className="flex-1 bg-transparent text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>
      </form>

      {/* Moments Photo Wall */}
      <div className="bento-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Moments Wall
            </h2>
            <p className="text-[11px] text-zinc-500">Polaroid memories saved locally to your personal account</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFavOnly((v) => !v)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-mono border inline-flex items-center gap-1.5 cursor-pointer',
                showFavOnly
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-[#0A0C0B] border-white/[0.1] text-zinc-400 hover:text-white'
              )}
            >
              <Heart className={cn('w-3.5 h-3.5', showFavOnly && 'fill-rose-400 text-rose-400')} />
              <span>Favorites</span>
            </button>
          </div>
        </div>

        {visibleMoments.length === 0 ? (
          <div className="py-10 text-center space-y-2.5">
            <ImagePlus className="w-8 h-8 text-zinc-600 mx-auto" />
            <p className="text-xs text-zinc-500">
              {showFavOnly ? 'No favorite moments yet.' : 'Capture your first Polaroid moment above.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
            {visibleMoments.map((m, idx) => (
              <div
                key={m.id}
                className="p-3 pb-4 rounded-md bg-white/[0.94] text-zinc-900 shadow-[0_14px_28px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:rotate-0 hover:scale-[1.03]"
                style={{ transform: `rotate(${idx % 2 === 0 ? -1.4 : 1.4}deg)` }}
              >
                <div
                  className="w-full aspect-square rounded-sm overflow-hidden mb-3 flex items-center justify-center relative"
                  style={{ background: m.tint }}
                >
                  {m.photoDataUrl ? (
                    <img src={m.photoDataUrl} alt={m.caption} className="w-full h-full object-cover" />
                  ) : (
                    <BookHeart className="w-9 h-9 text-zinc-700/50" />
                  )}
                </div>
                <p className="text-xs font-medium text-zinc-900 leading-snug line-clamp-2 min-h-[2rem]">
                  {m.caption}
                </p>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-zinc-200">
                  <span className="text-[10px] font-mono text-zinc-500">{m.date}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'TOGGLE_MOMENT_FAV', id: m.id })}
                      aria-label="Toggle favorite"
                      className="p-1 text-zinc-500 hover:text-rose-500 cursor-pointer"
                    >
                      <Heart
                        className={cn('w-3.5 h-3.5', m.favorite && 'fill-rose-500 text-rose-500')}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_MOMENT', id: m.id })}
                      aria-label="Delete moment"
                      className="p-1 text-zinc-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Moment Modal */}
      <Modal
        open={momentOpen}
        onClose={() => setMomentOpen(false)}
        title="Add a Moment"
        subtitle="Creates a Polaroid card on your personal memory wall."
      >
        <form onSubmit={handleAddMoment} className="space-y-3.5">
          <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border border-dashed border-white/20 bg-[#0A0C0B] text-xs text-zinc-400 hover:text-white cursor-pointer">
            {mPhoto ? (
              <img src={mPhoto} alt="Preview" className="max-h-40 rounded-lg object-cover" />
            ) : (
              <>
                <ImagePlus className="w-6 h-6 text-[#22C55E]" />
                <span>Upload photo (optional, resized locally)</span>
              </>
            )}
            <input type="file" accept="image/*" onChange={handleMomentPhoto} className="sr-only" />
          </label>
          <input
            type="text"
            value={mCaption}
            onChange={(e) => setMCaption(e.target.value)}
            placeholder="Write a caption for this moment..."
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
          />
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Pin to Wall
          </button>
        </form>
      </Modal>
    </section>
  );
};

import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Plus, Quote, Trash2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import { createId } from '../../lib/utils';
import { getLocalDateKey } from '../../utils/dailyRollover';
import { soundEffects } from '../../utils/soundEffects';
import type { BookItem } from '../../types/lifeos';
import { cn } from '../../lib/utils';

const SPINE_COLORS = [
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#EC4899',
  '#38BDF8',
  '#A855F7',
  '#EF4444',
  '#14B8A6',
];

const YEAR_READING_GOAL = 12;

export const BookshelfView: React.FC = () => {
  const { state, dispatch, showToast, triggerXpPopup } = useLifeOS();
  const books = state.bookshelf ?? [];

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newTotalPages, setNewTotalPages] = useState(280);
  const [newColor, setNewColor] = useState(SPINE_COLORS[0]);
  const [newQuote, setNewQuote] = useState('');

  const [draftQuote, setDraftQuote] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) ?? null,
    [books, selectedBookId]
  );

  const finishedCount = useMemo(
    () => books.filter((b) => b.status === 'finished' || b.currentPage >= b.totalPages).length,
    [books]
  );

  const totalPagesRead = useMemo(
    () => books.reduce((sum, b) => sum + Math.max(0, b.currentPage), 0),
    [books]
  );

  const openBook = (book: BookItem) => {
    soundEffects.playSoftClick();
    setSelectedBookId(book.id);
    setDraftQuote(book.quote);
    setDraftNotes(book.notes);
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const book: BookItem = {
      id: createId('book'),
      title: newTitle.trim(),
      author: newAuthor.trim() || 'Unknown Author',
      totalPages: Math.max(10, Number(newTotalPages) || 200),
      currentPage: 0,
      color: newColor,
      status: 'reading',
      quote: newQuote.trim(),
      notes: '',
    };
    dispatch({ type: 'ADD_BOOK', book });
    soundEffects.playTaskComplete();
    triggerXpPopup('+10 XP');
    showToast(`Added "${book.title}" to your shelf`, 'success');
    setNewTitle('');
    setNewAuthor('');
    setNewTotalPages(280);
    setNewQuote('');
    setAddOpen(false);
  };

  const adjustPage = (book: BookItem, delta: number, ev?: React.MouseEvent) => {
    const nextPage = Math.max(0, Math.min(book.totalPages, book.currentPage + delta));
    if (nextPage === book.currentPage) return;
    const finishedNow = nextPage >= book.totalPages && book.status !== 'finished';
    dispatch({
      type: 'UPDATE_BOOK',
      id: book.id,
      patch: {
        currentPage: nextPage,
        status:
          nextPage >= book.totalPages
            ? 'finished'
            : nextPage > 0
              ? 'reading'
              : book.status === 'finished'
                ? 'reading'
                : book.status,
        finishedAt: finishedNow ? getLocalDateKey() : book.finishedAt,
      },
    });
    if (delta > 0) {
      soundEffects.playTaskComplete();
      const x = ev?.clientX;
      const y = ev?.clientY;
      if (finishedNow) {
        soundEffects.playSuccessChord();
        triggerXpPopup('+50 XP Book Finished!', x, y);
        showToast(`Finished "${book.title}"! +50 Reading XP`, 'success');
      } else {
        triggerXpPopup(`+${delta} XP`, x, y);
      }
    } else {
      soundEffects.playSoftClick();
    }
  };

  const saveBookJournal = (book: BookItem) => {
    dispatch({
      type: 'UPDATE_BOOK',
      id: book.id,
      patch: { quote: draftQuote.trim(), notes: draftNotes },
    });
    soundEffects.playSoftClick();
    showToast('Book notes saved', 'success');
  };

  const goalPct = Math.min(100, Math.round((finishedCount / YEAR_READING_GOAL) * 100));

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="editorial-serif text-3xl sm:text-4xl text-white flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-[#22C55E]" />
            <span>Bookshelf</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Tap any vertical spine to open your two-page journal and log pages for Reading XP
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="obsidian-btn-primary min-h-[42px] px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Book</span>
        </button>
      </div>

      {/* Reading Goal Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bento-card p-5 sm:col-span-2 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Yearly Reading Goal
            </span>
            <span className="text-xs font-mono font-bold text-[#22C55E] tabular-nums">
              {finishedCount} / {YEAR_READING_GOAL} Books Finished
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#22C55E] transition-[width] duration-300 shadow-[0_0_16px_var(--theme-glow)]"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>{books.filter((b) => b.status === 'reading').length} currently reading</span>
            <span>{goalPct}% of annual target</span>
          </div>
        </div>

        <div className="bento-card p-5 flex flex-col justify-center">
          <span className="text-xs text-zinc-400">Total Pages Logged</span>
          <div className="text-3xl font-bold font-mono text-white tabular-nums mt-1">
            {totalPagesRead.toLocaleString()}
          </div>
          <span className="text-[11px] font-mono text-[#22C55E] mt-1">
            +{totalPagesRead + finishedCount * 50} Reading XP
          </span>
        </div>
      </div>

      {/* Visual 3D-Styled Spine Shelf */}
      <div className="bento-card p-5 sm:p-7">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Your Shelf ({books.length})
          </span>
          <span className="text-[11px] font-mono text-zinc-500">Click spine to open</span>
        </div>

        {books.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-zinc-600 mx-auto" />
            <p className="text-sm text-zinc-400">Your bookshelf is empty.</p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="app-btn-secondary px-4 py-2 text-xs"
            >
              Add your first book
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="flex items-end gap-3 sm:gap-4 min-w-max px-2 pt-6">
              {books.map((book) => {
                const pct =
                  book.totalPages > 0
                    ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100))
                    : 0;
                const isDone = book.status === 'finished' || pct >= 100;
                const heightPx = Math.max(196, Math.min(256, 180 + Math.round(book.totalPages / 6)));
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => openBook(book)}
                    className="group relative flex flex-col justify-between items-center rounded-t-md rounded-b-[2px] border border-white/20 transition-transform duration-200 hover:-translate-y-3 hover:shadow-[0_20px_32px_-12px_rgba(0,0,0,0.65)] focus:outline-none focus:ring-2 focus:ring-[#22C55E] cursor-pointer overflow-hidden"
                    style={{
                      width: isDone ? 58 : 54,
                      height: heightPx,
                      background: `linear-gradient(90deg, rgba(0,0,0,0.34) 0%, ${book.color} 16%, ${book.color} 78%, rgba(255,255,255,0.22) 92%, rgba(0,0,0,0.35) 100%)`,
                      boxShadow: `inset 0 2px 0 rgba(255,255,255,0.28), 6px 10px 18px rgba(0,0,0,0.35)`,
                    }}
                    title={`${book.title} — ${book.author} (${pct}%)`}
                  >
                    {/* Top band */}
                    <div className="w-full h-2.5 bg-white/20 border-b border-black/15" />

                    {/* Spine Title */}
                    <div className="flex-1 flex items-center justify-center px-1 py-2 overflow-hidden">
                      <span className="spine-text text-[11px] font-bold tracking-wide text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] line-clamp-1 max-h-[160px] overflow-hidden">
                        {book.title}
                      </span>
                    </div>

                    {/* Progress fill badge at base */}
                    <div className="w-full px-1 pb-2 flex flex-col items-center gap-1">
                      {isDone ? (
                        <span className="w-5 h-5 rounded-full bg-black/50 border border-white/30 flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" />
                        </span>
                      ) : (
                        <span className="px-1 py-0.5 rounded bg-black/45 text-[9px] font-mono text-white">
                          {pct}%
                        </span>
                      )}
                      <div className="w-full h-1.5 rounded-full bg-black/35 overflow-hidden">
                        <div
                          className="h-full bg-white/85 transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            {/* Shelf plank */}
            <div className="h-4 rounded-md bg-gradient-to-b from-white/[0.14] to-white/[0.04] border-t border-white/20 shadow-[0_12px_26px_rgba(0,0,0,0.45)]" />
          </div>
        )}
      </div>

      {/* Quick Grid List */}
      {books.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {books.map((book) => {
            const pct =
              book.totalPages > 0
                ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100))
                : 0;
            return (
              <div
                key={book.id}
                onClick={() => openBook(book)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openBook(book);
                }}
                className="bento-card p-4 flex flex-col gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-8 rounded-sm shrink-0"
                      style={{ backgroundColor: book.color }}
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{book.title}</h3>
                      <p className="text-xs text-zinc-400 truncate">{book.author}</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[10px] font-mono uppercase shrink-0 border',
                      book.status === 'finished'
                        ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                        : book.status === 'reading'
                          ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                          : 'bg-white/[0.06] border-white/[0.1] text-zinc-400'
                    )}
                  >
                    {book.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono text-zinc-400">
                    <span>
                      p. {book.currentPage} / {book.totalPages}
                    </span>
                    <span className="text-white">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${pct}%`, backgroundColor: book.color }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Book Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Book to Shelf"
        subtitle="Track reading progress, quotes, and notes."
      >
        <form onSubmit={handleAddBook} className="space-y-3.5">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Book Title</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Meditations"
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Author</label>
              <input
                type="text"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Marcus Aurelius"
                className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Total Pages</label>
              <input
                type="number"
                min={10}
                max={3000}
                value={newTotalPages}
                onChange={(e) => setNewTotalPages(Number(e.target.value))}
                className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm font-mono text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Spine Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {SPINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  aria-label={`Select color ${c}`}
                  className={cn(
                    'w-7 h-7 rounded-lg transition-transform cursor-pointer',
                    newColor === c ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Opening Quote (optional)</label>
            <input
              type="text"
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              placeholder="A line worth remembering..."
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            />
          </div>
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Add to Bookshelf
          </button>
        </form>
      </Modal>

      {/* Two-Page Open-Book Modal */}
      <Modal
        open={Boolean(selectedBook)}
        onClose={() => setSelectedBookId(null)}
        title={selectedBook?.title ?? 'Open Book'}
        subtitle={selectedBook ? `by ${selectedBook.author}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {selectedBook && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-0 md:divide-x divide-white/[0.1] rounded-2xl border border-white/[0.1] bg-[#0A0C0B] overflow-hidden">
            {/* Left Page */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-block w-8 h-1.5 rounded-full"
                  style={{ backgroundColor: selectedBook.color }}
                />
                <select
                  value={selectedBook.status}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_BOOK',
                      id: selectedBook.id,
                      patch: { status: e.target.value as BookItem['status'] },
                    })
                  }
                  className="bg-[#0E1110] border border-white/[0.12] rounded-lg px-2 py-1 text-[11px] font-mono text-white"
                >
                  <option value="queued">Queued</option>
                  <option value="reading">Reading</option>
                  <option value="finished">Finished</option>
                </select>
              </div>

              <div>
                <h2 className="text-xl font-bold text-white leading-snug">{selectedBook.title}</h2>
                <p className="text-xs text-zinc-400 mt-0.5">{selectedBook.author}</p>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  <Quote className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span>Favorite Quote</span>
                </label>
                <textarea
                  rows={4}
                  value={draftQuote}
                  onChange={(e) => setDraftQuote(e.target.value)}
                  placeholder="Copy your favorite quote from this book..."
                  className="w-full bg-[#0E1110] border border-white/[0.08] rounded-xl p-3 text-base sm:text-xs italic text-zinc-200 placeholder-zinc-500 resize-none focus:outline-none focus:border-[#22C55E]/50"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'DELETE_BOOK', id: selectedBook.id });
                  setSelectedBookId(null);
                  showToast('Book removed from shelf', 'info');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove book</span>
              </button>
            </div>

            {/* Right Page */}
            <div className="p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    Reading Progress
                  </span>
                  <span className="text-lg font-bold font-mono text-[#22C55E] tabular-nums">
                    {selectedBook.totalPages > 0
                      ? Math.min(100, Math.round((selectedBook.currentPage / selectedBook.totalPages) * 100))
                      : 0}
                    %
                  </span>
                </div>

                <div className="text-xs font-mono text-zinc-300 tabular-nums">
                  Page <strong className="text-white">{selectedBook.currentPage}</strong> of{' '}
                  {selectedBook.totalPages}
                </div>

                <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${
                        selectedBook.totalPages > 0
                          ? Math.min(100, (selectedBook.currentPage / selectedBook.totalPages) * 100)
                          : 0
                      }%`,
                      backgroundColor: selectedBook.color,
                    }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(e) => adjustPage(selectedBook, -1, e)}
                    className="app-btn-secondary min-h-[42px] text-xs font-mono cursor-pointer"
                  >
                    -1 page
                  </button>
                  <button
                    type="button"
                    onClick={(e) => adjustPage(selectedBook, 1, e)}
                    className="app-btn-secondary min-h-[42px] text-xs font-mono text-[#22C55E] border-[#22C55E]/35 cursor-pointer"
                  >
                    +1 page
                  </button>
                  <button
                    type="button"
                    onClick={(e) => adjustPage(selectedBook, 10, e)}
                    className="obsidian-btn-primary min-h-[42px] text-xs font-mono cursor-pointer"
                  >
                    +10 pages
                  </button>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    Journal &amp; Takeaways
                  </label>
                  <textarea
                    rows={5}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Key ideas, lessons, or actions to apply..."
                    className="w-full bg-[#0E1110] border border-white/[0.08] rounded-xl p-3 text-base sm:text-xs text-white placeholder-zinc-500 resize-none focus:outline-none focus:border-[#22C55E]/50"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => saveBookJournal(selectedBook)}
                className="obsidian-btn-primary w-full min-h-[42px] text-xs cursor-pointer"
              >
                Save Notes &amp; Quote
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
};

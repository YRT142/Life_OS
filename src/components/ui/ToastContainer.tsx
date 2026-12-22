import React from 'react';
import { X } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { cn } from '../../lib/utils';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useLifeOS();

  if (toasts.length === 0) return null;

  const styles = {
    info: 'border-blue-500/40 text-blue-200 bg-[#11151E]/95',
    success: 'border-emerald-500/40 text-emerald-200 bg-[#11151E]/95',
    warn: 'border-amber-500/40 text-amber-200 bg-[#11151E]/95',
    error: 'border-rose-500/40 text-rose-200 bg-[#11151E]/95',
  };

  const dots = {
    info: 'bg-blue-400',
    success: 'bg-emerald-400',
    warn: 'bg-amber-400',
    error: 'bg-rose-400',
  };

  return (
    <div
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 items-center pointer-events-none px-4 w-full max-w-md"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'toast-enter pointer-events-auto px-4 py-2.5 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-md flex items-center gap-2.5',
            styles[t.type]
          )}
        >
          <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dots[t.type])} />
          <span className="flex-1">{t.message}</span>
          {t.actionLabel && t.onAction && (
            <button
              type="button"
              onClick={() => {
                t.onAction?.();
                dismissToast(t.id);
              }}
              className="px-2 py-0.5 rounded-md bg-white/[0.12] hover:bg-white/[0.22] text-white font-semibold transition-colors shrink-0"
            >
              {t.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="opacity-60 hover:opacity-100 transition-opacity"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      ))}
    </div>
  );
};

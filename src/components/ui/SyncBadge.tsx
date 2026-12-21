import React from 'react';
import { Cloud, CloudOff, Loader2, RefreshCw, UserCheck } from 'lucide-react';
import { useSync } from '../../store/SyncContext';
import { cn } from '../../lib/utils';

export const SyncBadge: React.FC = () => {
  const { user, syncStatus, syncNow, setAuthModalOpen } = useSync();

  const config = {
    synced: {
      icon: Cloud,
      label: 'Synced',
      short: 'Synced',
      cls: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20',
      spin: false,
    },
    saving: {
      icon: Loader2,
      label: 'Saving...',
      short: 'Saving',
      cls: 'bg-blue-500/10 border-blue-500/25 text-blue-300',
      spin: true,
    },
    offline: {
      icon: CloudOff,
      label: 'Offline — Saved Locally',
      short: 'Offline',
      cls: 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20',
      spin: false,
    },
    error: {
      icon: RefreshCw,
      label: 'Retry Sync',
      short: 'Retry',
      cls: 'bg-rose-500/10 border-rose-500/25 text-rose-300 hover:bg-rose-500/20',
      spin: false,
    },
    guest: {
      icon: UserCheck,
      label: 'Guest Mode — Sign in to Sync',
      short: 'Guest',
      cls: 'bg-white/[0.04] border-white/[0.1] text-slate-300 hover:bg-white/[0.08] hover:text-white',
      spin: false,
    },
  }[syncStatus];

  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={() => {
        if (user) {
          void syncNow();
        } else {
          setAuthModalOpen(true);
        }
      }}
      title={user ? `${config.label} — Click to Sync Now` : config.label}
      aria-label={user ? `${config.label}. Click to sync now.` : config.label}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium transition-all whitespace-nowrap',
        config.cls
      )}
    >
      <Icon className={cn('w-3.5 h-3.5 shrink-0', config.spin && 'animate-spin')} />
      <span className="hidden xl:inline">{config.label}</span>
      <span className="hidden sm:inline xl:hidden">{config.short}</span>
    </button>
  );
};

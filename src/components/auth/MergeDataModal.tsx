import React from 'react';
import { Cloud, GitMerge, HardDrive } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useSync } from '../../store/SyncContext';

export const MergeDataModal: React.FC = () => {
  const { pendingMerge, resolveMerge } = useSync();

  if (!pendingMerge) return null;

  const localCount =
    pendingMerge.localState.tasks.length +
    pendingMerge.localState.today.habits.length +
    pendingMerge.localState.week.blocks.length;
  const cloudCount =
    pendingMerge.cloudState.tasks.length +
    pendingMerge.cloudState.today.habits.length +
    pendingMerge.cloudState.week.blocks.length;

  return (
    <Modal
      open={Boolean(pendingMerge)}
      onClose={() => void resolveMerge('merge')}
      title="Merge Guest Data into Your Account?"
      subtitle="We found progress saved locally on this device before you signed in."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="p-3 rounded-[4px] bg-canvas border border-[var(--color-rule)]">
            <HardDrive className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-white">Local Guest</div>
            <div className="text-[11px] font-mono text-muted mt-0.5">{localCount} items</div>
          </div>
          <div className="p-3 rounded-[4px] bg-canvas border border-[var(--color-rule)]">
            <Cloud className="w-4 h-4 text-blue-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-white">Personal Account</div>
            <div className="text-[11px] font-mono text-muted mt-0.5">{cloudCount} items</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void resolveMerge('merge')}
          className="midnight-btn-primary w-full py-2.5 px-4 text-xs sm:text-sm flex items-center justify-center gap-2"
        >
          <GitMerge className="w-4 h-4" />
          <span>Merge Both (Recommended — Zero Data Loss)</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void resolveMerge('use_cloud')}
            className="midnight-btn-secondary py-2 text-xs text-slate-200"
          >
            Keep Account Data Only
          </button>
          <button
            type="button"
            onClick={() => void resolveMerge('use_local')}
            className="midnight-btn-secondary py-2 text-xs text-slate-200"
          >
            Replace with Local
          </button>
        </div>
      </div>
    </Modal>
  );
};

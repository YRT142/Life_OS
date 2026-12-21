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
          <div className="p-3 rounded-xl bg-[#090C12] border border-white/[0.08]">
            <HardDrive className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-white">Local Guest</div>
            <div className="text-[11px] font-mono text-muted mt-0.5">{localCount} items</div>
          </div>
          <div className="p-3 rounded-xl bg-[#090C12] border border-white/[0.08]">
            <Cloud className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
            <div className="text-xs font-semibold text-white">Cloud Account</div>
            <div className="text-[11px] font-mono text-muted mt-0.5">{cloudCount} items</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void resolveMerge('merge')}
          className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <GitMerge className="w-4 h-4" />
          <span>Merge Both (Recommended — Zero Data Loss)</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void resolveMerge('use_cloud')}
            className="py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-slate-200 transition-colors"
          >
            Keep Cloud Only
          </button>
          <button
            type="button"
            onClick={() => void resolveMerge('use_local')}
            className="py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-slate-200 transition-colors"
          >
            Replace with Local
          </button>
        </div>
      </div>
    </Modal>
  );
};

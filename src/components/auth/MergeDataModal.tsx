import React from 'react';
import { Cloud, HardDrive } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useSync } from '../../store/SyncContext';

export const MergeDataModal: React.FC = () => {
  const { pendingMerge, resolveMerge } = useSync();

  if (!pendingMerge) return null;

  return (
    <Modal
      open={Boolean(pendingMerge)}
      onClose={() => undefined}
      title="Review overlapping changes"
      subtitle="Both versions are backed up. Independent entries will be kept from both devices. Choose which version wins on the fields below."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3">
        <ul className="max-h-48 overflow-y-auto break-words text-sm">
          {pendingMerge.paths.map(path => <li key={path}>{path}</li>)}
        </ul>
        <div className="grid gap-3">
          <button type="button" onClick={() => void resolveMerge('use_cloud')} className="midnight-btn-secondary min-h-[44px]">
            <Cloud className="inline w-4 h-4" /> Prefer cloud edits
          </button>
          <button type="button" onClick={() => void resolveMerge('use_local')} className="midnight-btn-primary min-h-[44px]">
            <HardDrive className="inline w-4 h-4" /> Prefer this device
          </button>
        </div>
      </div>
    </Modal>
  );
};

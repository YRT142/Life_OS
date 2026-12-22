import { useEffect } from 'react';
import type { WorkspaceView } from '../types/lifeos';

interface ShortcutHandlers {
  onSwitchView: (view: WorkspaceView) => void;
  onToggleCommandPalette: () => void;
  onToggleCopilot: () => void;
  disabled?: boolean;
}

export function useKeyboardShortcuts({
  onSwitchView,
  onToggleCommandPalette,
  onToggleCopilot,
  disabled = false,
}: ShortcutHandlers): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K always toggles Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onToggleCommandPalette();
        return;
      }

      // Ctrl+J / Cmd+J always toggles AI Co-Pilot
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        onToggleCopilot();
        return;
      }

      if (disabled) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (isEditable) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const keyMap: Record<string, WorkspaceView> = {
        '1': 'today',
        '2': 'tasks',
        '3': 'week',
        '4': 'year2027',
        '5': 'maps',
        '6': 'me',
      };

      const next = keyMap[e.key];
      if (next) {
        e.preventDefault();
        onSwitchView(next);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSwitchView, onToggleCommandPalette, onToggleCopilot, disabled]);
}

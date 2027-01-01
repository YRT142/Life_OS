import type { PropsWithChildren } from 'react';
import { useLifeOS } from '../../store/LifeOSContext';
import { ThemeScope } from '../../features/surface/ThemeScope';
import { SceneFrame } from '../../features/surface/SceneFrame';

export function WorkspaceFrame({ children }: PropsWithChildren) {
  const { state } = useLifeOS();
  return <ThemeScope theme={state.profile.theme ?? 'obsidian'} skyMode={state.today.skyMode ?? 'auto'}>
    <div className="workspace-frame">
      <SceneFrame>{children}</SceneFrame>
    </div>
  </ThemeScope>;
}

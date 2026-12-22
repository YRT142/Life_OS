import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { LifeOSProvider, useLifeOS } from './store/LifeOSContext';
import { SyncProvider, useSync } from './store/SyncContext';
import { Header } from './components/layout/Header';
import { MobileNav } from './components/layout/MobileNav';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { WorkspaceSkeleton } from './components/layout/Skeleton';
import { ToastContainer } from './components/ui/ToastContainer';
import { CommandPalette } from './components/ui/CommandPalette';
import { FocusTimer } from './components/ui/FocusTimer';
import { AICopilot } from './components/AICopilot';
import { OnboardingModal } from './components/auth/OnboardingModal';
import { MergeDataModal } from './components/auth/MergeDataModal';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

// Code-split heavy workspaces for ultra-fast initial load
const TodayView = React.lazy(() =>
  import('./components/workspaces/TodayView').then((m) => ({ default: m.TodayView }))
);
const TasksView = React.lazy(() =>
  import('./components/workspaces/TasksView').then((m) => ({ default: m.TasksView }))
);
const WeekView = React.lazy(() =>
  import('./components/workspaces/WeekView').then((m) => ({ default: m.WeekView }))
);
const Year2027View = React.lazy(() =>
  import('./components/workspaces/Year2027View').then((m) => ({ default: m.Year2027View }))
);
const MapsView = React.lazy(() =>
  import('./components/workspaces/MapsView').then((m) => ({ default: m.MapsView }))
);
const MeView = React.lazy(() =>
  import('./components/workspaces/MeView').then((m) => ({ default: m.MeView }))
);

const AppShell: React.FC = () => {
  const { state, dispatch, setCommandOpen, commandOpen, copilotOpen, setCopilotOpen } = useLifeOS();
  const { user, authModalOpen, setAuthModalOpen } = useSync();

  const [timerLabel, setTimerLabel] = useState('25:00');
  const [timerRunning, setTimerRunning] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Show frictionless onboarding once for first-time visitors who aren't signed in
  useEffect(() => {
    if (!state.meta.onboarded && !user) {
      setOnboardingOpen(true);
    }
  }, [state.meta.onboarded, user]);

  const handleTimerUpdate = useCallback((label: string, running: boolean) => {
    setTimerLabel(label);
    setTimerRunning(running);
  }, []);

  useKeyboardShortcuts({
    onSwitchView: useCallback((view) => dispatch({ type: 'SET_VIEW', view }), [dispatch]),
    onToggleCommandPalette: useCallback(() => setCommandOpen((o) => !o), [setCommandOpen]),
    onToggleCopilot: useCallback(() => setCopilotOpen((o) => !o), [setCopilotOpen]),
    disabled: commandOpen || copilotOpen || onboardingOpen || authModalOpen,
  });

  const activeView = state.activeView;

  const workspaceContent = (() => {
    switch (activeView) {
      case 'today':
        return (
          <ErrorBoundary workspaceName="Today Dashboard">
            <TodayView />
          </ErrorBoundary>
        );
      case 'tasks':
        return (
          <ErrorBoundary workspaceName="Task Builder">
            <TasksView />
          </ErrorBoundary>
        );
      case 'week':
        return (
          <ErrorBoundary workspaceName="Weekly Planner">
            <WeekView />
          </ErrorBoundary>
        );
      case 'year2027':
        return (
          <ErrorBoundary workspaceName="2027 Life Wheel">
            <Year2027View />
          </ErrorBoundary>
        );
      case 'maps':
        return (
          <ErrorBoundary workspaceName="Mind Maps">
            <MapsView />
          </ErrorBoundary>
        );
      case 'me':
        return (
          <ErrorBoundary workspaceName="Me & Analytics">
            <MeView />
          </ErrorBoundary>
        );
      default:
        return (
          <ErrorBoundary workspaceName="Today Dashboard">
            <TodayView />
          </ErrorBoundary>
        );
    }
  })();

  const closeOnboarding = useCallback(() => setOnboardingOpen(false), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), [setAuthModalOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-[#090C12] text-[#F5F5F5]">
      <Header timerLabel={timerLabel} timerRunning={timerRunning} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8">
        <Suspense fallback={<WorkspaceSkeleton />}>{workspaceContent}</Suspense>
      </main>

      <MobileNav />
      <FocusTimer onTimerUpdate={handleTimerUpdate} />
      <CommandPalette />
      <AICopilot />
      <ToastContainer />

      <OnboardingModal
        open={onboardingOpen}
        onClose={closeOnboarding}
      />
      <OnboardingModal
        open={authModalOpen}
        onClose={closeAuthModal}
        isAuthOnly
      />
      <MergeDataModal />
    </div>
  );
};

export const App: React.FC = () => (
  <LifeOSProvider>
    <SyncProvider>
      <AppShell />
    </SyncProvider>
  </LifeOSProvider>
);

export default App;

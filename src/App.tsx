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
import { PasswordRecoveryModal } from './components/auth/PasswordRecoveryModal';
import { MergeDataModal } from './components/auth/MergeDataModal';
import { SalesLanding } from './components/SalesLanding';
import { PaywallGate } from './components/PaywallGate';
import { isLegalPath, LegalPages, navigateTo } from './pages/LegalPages';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Download, Loader2, X } from 'lucide-react';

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
  const {
    user,
    authReady,
    licenseStatus,
    authModalOpen,
    setAuthModalOpen,
    passwordRecoveryOpen,
  } = useSync();
  const { canInstall, bannerDismissed, promptInstall, dismissBanner } = usePWAInstall();

  const [timerLabel, setTimerLabel] = useState('25:00');
  const [timerRunning, setTimerRunning] = useState(false);
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/'
  );

  useEffect(() => {
    const onPop = () => {
      setPathname(window.location.pathname.replace(/\/+$/, '') || '/');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const handleTimerUpdate = useCallback((label: string, running: boolean) => {
    setTimerLabel(label);
    setTimerRunning(running);
  }, []);

  const isPublicLegal = isLegalPath(pathname);
  const isAuthorized = Boolean(user && licenseStatus === 'active' && !isPublicLegal);

  useKeyboardShortcuts({
    onSwitchView: useCallback((view) => dispatch({ type: 'SET_VIEW', view }), [dispatch]),
    onToggleCommandPalette: useCallback(() => setCommandOpen((o) => !o), [setCommandOpen]),
    onToggleCopilot: useCallback(() => setCopilotOpen((o) => !o), [setCopilotOpen]),
    disabled: !isAuthorized || commandOpen || copilotOpen || authModalOpen || passwordRecoveryOpen,
  });

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), [setAuthModalOpen]);

  // 0. Public Razorpay KYC & Legal Routes (ALWAYS accessible without login)
  if (isLegalPath(pathname)) {
    return (
      <>
        <LegalPages
          path={pathname}
          onBuyClick={() => {
            navigateTo('/');
            window.setTimeout(() => {
              document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
        />
        <PasswordRecoveryModal />
        <ToastContainer />
      </>
    );
  }

  // 1. Wait for Supabase auth & license verification
  if (!authReady || (user && licenseStatus === 'loading')) {
    return (
      <div className="min-h-[100dvh] bg-canvas text-[var(--color-ink)] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[var(--color-accent)] animate-spin" />
        <div className="text-xs font-mono text-muted">Verifying Life OS access...</div>
      </div>
    );
  }

  // 2. Logged-out visitors: ONLY show Sales Landing + Sign In Modal (Zero Guest Mode)
  if (!user) {
    return (
      <>
        <SalesLanding />
        <OnboardingModal open={authModalOpen} onClose={closeAuthModal} />
        <PasswordRecoveryModal />
        <ToastContainer />
      </>
    );
  }

  // 3. Logged-in but unlicensed user: strictly locked on PaywallGate
  if (licenseStatus !== 'active') {
    return (
      <>
        <PaywallGate />
        <PasswordRecoveryModal />
        <ToastContainer />
      </>
    );
  }

  // 4. Verified Paid Customer: Full Life OS 2.0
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

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-[var(--color-ink)] overflow-x-clip">
      <Header timerLabel={timerLabel} timerRunning={timerRunning} />

      {canInstall && !bannerDismissed && (
        <div className="bg-card border-b border-[var(--color-rule)] px-3 sm:px-6 py-2">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-200 truncate">
              Install <strong>Life OS</strong> for full-screen offline access
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Install</span>
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Dismiss install banner"
                className="p-1 text-muted hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8">
        <Suspense fallback={<WorkspaceSkeleton />}>{workspaceContent}</Suspense>
      </main>

      <MobileNav />
      <FocusTimer onTimerUpdate={handleTimerUpdate} />
      <CommandPalette />
      <AICopilot />
      <PasswordRecoveryModal />
      <ToastContainer />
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

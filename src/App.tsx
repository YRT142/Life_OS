import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LifeOSProvider, useLifeOS } from './store/LifeOSContext';
import { SyncProvider, useSync } from './store/SyncContext';
import { BillingRegionProvider } from './context/BillingRegionContext';
import { Header } from './components/layout/Header';
import { SidebarRail } from './components/layout/SidebarRail';
import { MobileNav } from './components/layout/MobileNav';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { WorkspaceSkeleton } from './components/layout/Skeleton';
import { ToastContainer } from './components/ui/ToastContainer';
import { CommandPalette } from './components/ui/CommandPalette';
import { FocusTimer } from './components/ui/FocusTimer';
import { QuickCapturePill } from './components/ui/QuickCapturePill';
import { ReactiveDotBackground } from './components/ReactiveDotBackground';
import { AICopilot } from './components/AICopilot';
import { GrowthTreeModal } from './components/GrowthTreeModal';
import { GlobalQuickTaskModal } from './components/ui/GlobalQuickTaskModal';
import { FloatingXpLayer } from './components/FloatingXpLayer';
import { OnboardingModal } from './components/auth/OnboardingModal';
import { PasswordRecoveryModal } from './components/auth/PasswordRecoveryModal';
import { MergeDataModal } from './components/auth/MergeDataModal';
import { SalesLanding } from './components/SalesLanding';
import { PaywallGate } from './components/PaywallGate';
import { DodoSuccessOverlay } from './components/DodoSuccessOverlay';
import { useBillingRegion } from './context/BillingRegionContext';
import { trackDodoPurchaseOnce } from './lib/metaPixel';
import { isLegalPath, LegalPages, navigateTo } from './pages/LegalPages';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useDailyRollover } from './hooks/useDailyRollover';
import { Download, Loader2, X } from 'lucide-react';

// Code-split heavy workspaces for ultra-fast initial load
const TodayView = React.lazy(() =>
  import('./components/workspaces/TodayView').then((m) => ({ default: m.TodayView }))
);
const FocusView = React.lazy(() =>
  import('./components/workspaces/FocusView').then((m) => ({ default: m.FocusView }))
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
const AnalyticsView = React.lazy(() =>
  import('./components/workspaces/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const BookshelfView = React.lazy(() =>
  import('./components/workspaces/BookshelfView').then((m) => ({ default: m.BookshelfView }))
);
const BudgetView = React.lazy(() =>
  import('./components/workspaces/BudgetView').then((m) => ({ default: m.BudgetView }))
);
const HealthView = React.lazy(() =>
  import('./components/workspaces/HealthView').then((m) => ({ default: m.HealthView }))
);
const JournalView = React.lazy(() =>
  import('./components/workspaces/JournalView').then((m) => ({ default: m.JournalView }))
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
  const { usdPrice } = useBillingRegion();

  const prefersReducedMotion = useReducedMotion();

  const [timerLabel, setTimerLabel] = useState('25:00');
  const [timerRunning, setTimerRunning] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/'
  );
  const [dodoReturn, setDodoReturn] = useState<{
    active: boolean;
    email: string | null;
    status: string | null;
    paymentId: string | null;
  }>(() => {
    if (typeof window === 'undefined') {
      return { active: false, email: null, status: null, paymentId: null };
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') !== 'dodo_success') {
      return { active: false, email: null, status: null, paymentId: null };
    }
    const status = params.get('status')?.trim().toLowerCase() || null;
    const paramEmail = params.get('email')?.trim().toLowerCase() || null;
    const paymentId = params.get('payment_id')?.trim() || null;
    let storedEmail: string | null = null;
    try {
      storedEmail = sessionStorage.getItem('lifeos_dodo_last_email');
    } catch {
      storedEmail = null;
    }
    return { active: true, email: paramEmail || storedEmail, status, paymentId };
  });
  const [authPrefillEmail, setAuthPrefillEmail] = useState<string | undefined>(() =>
    dodoReturn.email ?? undefined
  );

  // Clean ?payment=dodo_success, &status=..., &email=..., &payment_id=... after capturing into state
  useEffect(() => {
    if (!dodoReturn.active || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.has('payment') ||
      params.has('email') ||
      params.has('status') ||
      params.has('payment_id')
    ) {
      params.delete('payment');
      params.delete('email');
      params.delete('status');
      params.delete('payment_id');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
    }
  }, [dodoReturn.active]);

  // Dismiss Dodo activation overlay once license becomes active (and track Purchase if confirmed via active license)
  useEffect(() => {
    if (licenseStatus === 'active' && dodoReturn.active) {
      const st = dodoReturn.status;
      if (st !== 'failed' && st !== 'cancelled' && st !== 'expired') {
        trackDodoPurchaseOnce(usdPrice, dodoReturn.paymentId || dodoReturn.email);
      }
      setDodoReturn({ active: false, email: null, status: null, paymentId: null });
    }
  }, [licenseStatus, dodoReturn.active, dodoReturn.status, dodoReturn.paymentId, dodoReturn.email, usdPrice]);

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

  useDailyRollover(isAuthorized);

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
      <div className="min-h-[100dvh] app-shell-surface flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#22C55E] animate-spin" />
        <div className="text-xs font-mono text-zinc-400">Verifying Life OS access...</div>
      </div>
    );
  }

  // 1.5 Post-Dodo return confirmation & auto-poll / sign-in handoff
  if (dodoReturn.active && licenseStatus !== 'active') {
    return (
      <>
        <DodoSuccessOverlay
          checkoutEmail={dodoReturn.email}
          paymentStatus={dodoReturn.status}
          paymentId={dodoReturn.paymentId}
          onDismiss={() => setDodoReturn({ active: false, email: null, status: null, paymentId: null })}
          onReturnToPricing={() => {
            setDodoReturn({ active: false, email: null, status: null, paymentId: null });
            window.setTimeout(() => {
              document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
            }, 90);
          }}
          onOpenSignIn={(emailHint) => {
            if (emailHint) setAuthPrefillEmail(emailHint);
            setAuthModalOpen(true);
          }}
        />
        <OnboardingModal
          open={authModalOpen}
          prefillEmail={authPrefillEmail}
          onClose={closeAuthModal}
        />
        <PasswordRecoveryModal />
        <ToastContainer />
      </>
    );
  }

  // 2. Logged-out visitors: ONLY show Sales Landing + Sign In Modal (Zero Guest Mode)
  if (!user) {
    return (
      <>
        <SalesLanding />
        <OnboardingModal
          open={authModalOpen}
          prefillEmail={authPrefillEmail}
          onClose={closeAuthModal}
        />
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
      case 'focus':
        return (
          <ErrorBoundary workspaceName="Focus Room">
            <FocusView />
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
      case 'analytics':
        return (
          <ErrorBoundary workspaceName="Analytics & Weekly Review">
            <AnalyticsView />
          </ErrorBoundary>
        );
      case 'bookshelf':
        return (
          <ErrorBoundary workspaceName="Bookshelf">
            <BookshelfView />
          </ErrorBoundary>
        );
      case 'budget':
        return (
          <ErrorBoundary workspaceName="Budget & Savings Jars">
            <BudgetView />
          </ErrorBoundary>
        );
      case 'health':
        return (
          <ErrorBoundary workspaceName="Health OS">
            <HealthView />
          </ErrorBoundary>
        );
      case 'journal':
        return (
          <ErrorBoundary workspaceName="Journal & Moments">
            <JournalView />
          </ErrorBoundary>
        );
      case 'me':
        return (
          <ErrorBoundary workspaceName="Me & Analytics">
            <MeView />
          </ErrorBoundary>
        );
    }
  })();

  return (
    <div className="min-h-[100dvh] flex app-shell-surface overflow-x-clip relative">
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 h-[420px] pointer-events-none z-0 app-ambient-top"
      />
      <ReactiveDotBackground variant="app" />

      <SidebarRail
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <Header timerLabel={timerLabel} timerRunning={timerRunning} />

        {canInstall && !bannerDismissed && (
          <div className="bg-[#0E1110] border-b border-white/[0.08] px-3 sm:px-6 py-2">
            <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-200 truncate">
                Install <strong>Life OS</strong> for full-screen offline access
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="app-btn-primary px-3 py-1 text-[11px] flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>Install</span>
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  aria-label="Dismiss install banner"
                  className="p-1 text-zinc-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeView}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Suspense fallback={<WorkspaceSkeleton />}>{workspaceContent}</Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <MobileNav />
      <FocusTimer onTimerUpdate={handleTimerUpdate} />
      <QuickCapturePill />
      <CommandPalette />
      <AICopilot />
      <GrowthTreeModal />
      <GlobalQuickTaskModal />
      <FloatingXpLayer />
      <PasswordRecoveryModal />
      <ToastContainer />
      <MergeDataModal />
    </div>
  );
};

export const App: React.FC = () => (
  <BillingRegionProvider>
    <LifeOSProvider>
      <SyncProvider>
        <AppShell />
      </SyncProvider>
    </LifeOSProvider>
  </BillingRegionProvider>
);

export default App;

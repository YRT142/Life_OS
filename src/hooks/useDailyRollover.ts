import { useCallback, useEffect, useRef } from 'react';
import { useLifeOS } from '../store/LifeOSContext';
import { getLocalDateKey } from '../utils/dailyRollover';

/**
 * Watches local calendar date transitions on initial load, Supabase hydration,
 * tab visibility return, window focus, and 60s clock ticks.
 * Automatically triggers deterministic daily rollover without requiring page reload.
 */
export function useDailyRollover(enabled = true): void {
  const { state, dispatch, showToast } = useLifeOS();
  const lastActiveRef = useRef(state.lastActiveDate || state.today.dateKey);

  useEffect(() => {
    lastActiveRef.current = state.lastActiveDate || state.today.dateKey;
  }, [state.lastActiveDate, state.today.dateKey]);

  const checkAndRollover = useCallback(() => {
    if (!enabled) return;
    const todayKey = getLocalDateKey();
    const recorded = lastActiveRef.current;
    if (!recorded || recorded < todayKey) {
      dispatch({ type: 'RUN_ROLLOVER', todayKey });
      showToast('New day started — daily system refreshed', 'success');
    }
  }, [enabled, dispatch, showToast]);

  // Run on mount & whenever hydrated state switches to an older lastActiveDate
  useEffect(() => {
    checkAndRollover();
  }, [checkAndRollover, state.lastActiveDate]);

  // Run when user returns to browser tab / Android PWA or clicks window
  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAndRollover();
      }
    };
    const onFocus = () => checkAndRollover();
    const intervalId = window.setInterval(checkAndRollover, 60_000);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(intervalId);
    };
  }, [enabled, checkAndRollover]);
}

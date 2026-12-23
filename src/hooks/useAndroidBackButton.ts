import { useEffect, useRef } from 'react';

/**
 * Pushes a lightweight history entry when an overlay/modal/drawer opens so
 * Android's hardware/gesture Back button closes the overlay instead of exiting the app.
 */
export function useAndroidBackButton(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedIdRef = useRef<string | null>(null);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    pushedIdRef.current = id;
    closedByPopstateRef.current = false;

    window.history.pushState({ ...(window.history.state ?? {}), lifeosModalId: id }, '');

    const onPopState = () => {
      if (pushedIdRef.current === id) {
        closedByPopstateRef.current = true;
        pushedIdRef.current = null;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (
        !closedByPopstateRef.current &&
        pushedIdRef.current === id &&
        window.history.state?.lifeosModalId === id
      ) {
        pushedIdRef.current = null;
        window.history.back();
      }
    };
  }, [open]);
}

import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const FORM_INPUT_SELECTOR =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])';

function isVisible(el: HTMLElement): boolean {
  return el.offsetParent !== null;
}

export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  onClose?: () => void
): void {
  const onCloseRef = useRef<(() => void) | undefined>(onClose);
  onCloseRef.current = onClose;

  const containerRefHolder = useRef(containerRef);
  containerRefHolder.current = containerRef;

  useEffect(() => {
    if (!active) return;

    const prevFocused = document.activeElement as HTMLElement | null;
    const container = containerRefHolder.current.current;

    const focusFirst = () => {
      const root = containerRefHolder.current.current;
      if (!root) return;

      // Never steal focus if focus is already inside the modal container
      const currentActive = document.activeElement;
      if (currentActive && currentActive !== document.body && root.contains(currentActive)) {
        return;
      }

      // 1. Prefer the first visible form input inside the modal
      const formInputs = Array.from(root.querySelectorAll<HTMLElement>(FORM_INPUT_SELECTOR)).filter(
        isVisible
      );
      if (formInputs.length > 0) {
        formInputs[0].focus();
        return;
      }

      // 2. Otherwise prefer the first visible focusable element that isn't the close button
      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        isVisible
      );
      const nonClose = items.find((el) => !el.hasAttribute('data-modal-close'));
      if (nonClose) {
        nonClose.focus();
      } else if (items.length > 0) {
        items[0].focus();
      }
    };

    const timer = window.setTimeout(focusFirst, 10);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onCloseRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      // Never intercept or call .focus() on normal typing keys
      if (e.key !== 'Tab') {
        return;
      }

      const root = containerRefHolder.current.current ?? container;
      if (!root) return;

      const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        isVisible
      );
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      if (prevFocused && prevFocused.isConnected && typeof prevFocused.focus === 'function') {
        prevFocused.focus();
      }
    };
  }, [active]);
}

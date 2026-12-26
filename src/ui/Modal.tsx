/**
 * Shared blocking-dialog shell: portal to `document.body`, initial focus,
 * Tab trap, focus restoration on unmount, and an optional close button.
 * Panel chrome is the kit's `SpriteModal` nine-slice frame.
 *
 * Escape handling deliberately lives in AppShell's global key handler (one
 * window listener must work for portaled dialogs too); this component never
 * handles Escape itself.
 */

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpriteModal } from './kit/SpriteModal';

export interface ModalProps {
  titleId: string;
  labelledBy?: string | undefined;
  onClose?: (() => void) | undefined;
  dismissible?: boolean | undefined;
  closeLabel?: string | undefined;
  children: ReactNode;
  footer?: ReactNode | undefined;
  wide?: boolean | undefined;
  testId?: string | undefined;
  overlayClassName?: string | undefined;
  panelClassName?: string | undefined;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableElements(panel: HTMLElement): HTMLElement[] {
  const found = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
  return found.filter((el) => {
    if (el.hasAttribute('disabled')) return false;
    if (el instanceof HTMLInputElement && el.type === 'hidden') return false;
    return true;
  });
}

export function Modal({
  titleId,
  labelledBy,
  onClose,
  dismissible = false,
  closeLabel,
  children,
  footer,
  wide = false,
  testId,
  overlayClassName,
  panelClassName,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const panel = panelRef.current;
    if (panel !== null) {
      const preferred =
        panel.querySelector<HTMLElement>('[data-autofocus]') ??
        focusableElements(panel)[0] ??
        panel;
      preferred.focus({ preventScroll: true });
    }
    return () => {
      const previous = previousFocusRef.current;
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, []);

  const handleTabTrap = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Tab') return;
    const panel = panelRef.current;
    if (panel === null) return;
    const focusable = focusableElements(panel);
    if (focusable.length === 0) {
      event.preventDefault();
      panel.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first === undefined || last === undefined) return;
    const active = document.activeElement;
    if (!panel.contains(active)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  };

  const overlayClasses = [
    'modal-overlay',
    'fixed inset-0 flex items-end justify-center p-3 sm:items-center',
    overlayClassName ?? 'bg-[#241d1a]/60',
  ]
    .filter(Boolean)
    .join(' ');
  const panelClasses = [
    'relative w-full overflow-y-auto',
    wide ? 'max-w-lg' : 'max-w-md',
    'max-h-[92dvh]',
    panelClassName ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const hasClose = dismissible && onClose !== undefined;

  return createPortal(
    <div className={overlayClasses} onKeyDown={handleTabTrap}>
      <SpriteModal
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy ?? titleId}
        tabIndex={-1}
        data-testid={testId}
        className={panelClasses}
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        contentClassName="p-0"
      >
        {hasClose ? (
          <button
            type="button"
            aria-label={closeLabel ?? 'Close dialog'}
            className="absolute right-3 top-3 z-20 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-2"
            onClick={onClose}
          >
            <SpriteIcon name="btn_close" scale={2} />
          </button>
        ) : null}
        <div className={hasClose ? 'p-4 pt-16 sm:p-5 sm:pt-16' : 'p-4 sm:p-5'}>
          {children}
          {footer !== undefined ? (
            <div className="mt-4 flex flex-wrap gap-2">{footer}</div>
          ) : null}
        </div>
      </SpriteModal>
    </div>,
    document.body,
  );
}

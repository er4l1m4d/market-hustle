/**
 * Toast stack: fixed near the bottom, above modals and the storage banner.
 * The store caps the list at four and owns the auto-dismiss timers.
 */

import type { Toast } from '../game/types';
import { useGameSelector, useGameStore } from '../store/useGame';

function ToneIcon({ tone }: { tone: Toast['tone'] }) {
  if (tone === 'success') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
        <path d="M3 8.5 L6.5 12 L13 4" fill="none" stroke="#157f78" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === 'warn') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
        <path d="M8 2 L15 14 H1 Z" fill="#f4b740" stroke="#241d1a" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="7.25" y="6" width="1.5" height="4" fill="#241d1a" />
        <rect x="7.25" y="11" width="1.5" height="1.5" fill="#241d1a" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
      <rect x="2" y="2" width="12" height="12" rx="2" fill="#157f78" stroke="#241d1a" strokeWidth="1.5" />
      <rect x="7.25" y="4.5" width="1.5" height="5" fill="#fff6e6" />
      <rect x="7.25" y="11" width="1.5" height="1.5" fill="#fff6e6" />
    </svg>
  );
}

export function ToastViewport() {
  const store = useGameStore();
  const toasts = useGameSelector((snapshot) => snapshot.runtime.toasts);
  const visible = toasts.slice(-4);

  return (
    <div
      data-testid="toast-viewport"
      aria-live="polite"
      aria-atomic="false"
      className="toast-viewport pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-3"
    >
      {visible.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="panel pointer-events-auto flex w-full max-w-md items-center gap-2 px-3 py-2"
        >
          <ToneIcon tone={toast.tone} />
          <span className="flex-1 text-sm font-semibold">{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            className="btn btn-small shrink-0 !min-h-[44px] px-2"
            onClick={() => {
              store.dismissToast(toast.id);
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * Toast stack: fixed near the bottom, above modals and the storage banner.
 * The store caps the list at four and owns the auto-dismiss timers.
 */

import { useGameSelector, useGameStore } from '../store/useGame';
import { SpriteButton } from './kit/SpriteButton';
import { SpriteIcon } from './kit/SpriteIcon';
import { SpriteToast } from './kit/SpriteToast';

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
        <div key={toast.id} role="status" className="pointer-events-auto w-full max-w-md">
          <SpriteToast tone={toast.tone} className="w-full max-w-md">
            <span className="flex-1 text-sm font-semibold">{toast.message}</span>
            <SpriteButton
              size="sm"
              aria-label="Dismiss notification"
              className="shrink-0 px-2"
              onClick={() => {
                store.dismissToast(toast.id);
              }}
            >
              <SpriteIcon name="btn_close" scale={2} />
            </SpriteButton>
          </SpriteToast>
        </div>
      ))}
    </div>
  );
}

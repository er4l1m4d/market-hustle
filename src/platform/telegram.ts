/**
 * Optional Telegram Mini App shell.
 *
 * Reads `window.Telegram.WebApp` defensively, calls ready/expand and the
 * theme colors where available, publishes safe-area insets as CSS vars, and
 * mirrors the store's back decision onto the Telegram BackButton. Every
 * platform call is wrapped so a missing or throwing platform can never break
 * the web game. index.html loads the Telegram WebApp SDK only when the page is
 * opened from Telegram (the URL carries tgWebApp* parameters); the app palette
 * is never overridden (themeParams/theme are only read).
 */

import type { GameStore } from '../store/gameStore';

export interface TelegramBackButtonLike {
  show(): void;
  hide(): void;
  onClick(cb: () => void): void;
  offClick?(cb: () => void): void;
}

export interface TelegramInset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface TelegramWebAppLike {
  ready?(): void;
  expand?(): void;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  themeParams?: Record<string, string>;
  theme?: Record<string, string>;
  safeAreaInset?: TelegramInset;
  contentSafeAreaInset?: TelegramInset;
  viewportStableHeight?: number;
  onEvent?(event: string, cb: () => void): void;
  offEvent?(event: string, cb: () => void): void;
  BackButton?: TelegramBackButtonLike;
}

type TelegramStore = Pick<
  GameStore,
  'getSnapshot' | 'subscribe' | 'handleEscape' | 'setTab' | 'closeMoreView' | 'getBackDecision'
>;

export function getTelegramWebApp(): TelegramWebAppLike | null {
  try {
    if (typeof window === 'undefined') return null;
    const webApp = (window as unknown as { Telegram?: { WebApp?: TelegramWebAppLike } }).Telegram
      ?.WebApp;
    return webApp ?? null;
  } catch {
    return null;
  }
}

function safeCall(fn: (() => void) | undefined): void {
  if (typeof fn !== 'function') return;
  try {
    fn();
  } catch {
    // A throwing platform must never break the game.
  }
}

export function initTelegramShell(store: TelegramStore): () => void {
  const webApp = getTelegramWebApp();
  if (webApp === null) return () => undefined;

  safeCall(() => {
    webApp.ready?.();
  });
  safeCall(() => {
    webApp.expand?.();
  });
  safeCall(() => {
    webApp.setHeaderColor?.('#1a1533');
  });
  safeCall(() => {
    webApp.setBackgroundColor?.('#1a1533');
  });

  // Safe-area, content-safe-area and viewport vars feed the layout in
  // index.css. Theme params are never applied to the app palette.
  const publishLayoutVars = (): void => {
    try {
      const root = document.documentElement;
      const inset = webApp.safeAreaInset;
      if (inset !== undefined) {
        root.style.setProperty('--tg-safe-top', `${String(inset.top)}px`);
        root.style.setProperty('--tg-safe-bottom', `${String(inset.bottom)}px`);
        root.style.setProperty('--tg-safe-left', `${String(inset.left)}px`);
        root.style.setProperty('--tg-safe-right', `${String(inset.right)}px`);
        root.style.setProperty('--tg-safe-area-inset-top', `${String(inset.top)}px`);
        root.style.setProperty('--tg-safe-area-inset-bottom', `${String(inset.bottom)}px`);
      }
      const content = webApp.contentSafeAreaInset;
      if (content !== undefined) {
        root.style.setProperty('--tg-content-safe-area-inset-top', `${String(content.top)}px`);
        root.style.setProperty('--tg-content-safe-area-inset-bottom', `${String(content.bottom)}px`);
      }
      const height = webApp.viewportStableHeight;
      if (typeof height === 'number' && Number.isFinite(height) && height > 0) {
        root.style.setProperty('--tg-viewport-stable-height', `${String(height)}px`);
      }
    } catch {
      // CSS var publishing is best-effort only.
    }
  };

  publishLayoutVars();

  const layoutEvents = ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged'];
  const boundLayoutEvents: string[] = [];
  try {
    if (typeof webApp.onEvent === 'function') {
      for (const name of layoutEvents) {
        webApp.onEvent(name, publishLayoutVars);
        boundLayoutEvents.push(name);
      }
    }
  } catch {
    // Layout subscriptions are best-effort; whatever bound is cleaned up below.
  }

  // Even reading the BackButton property can throw on a hostile platform.
  let backButton: TelegramBackButtonLike | undefined;
  try {
    backButton = webApp.BackButton;
  } catch {
    backButton = undefined;
  }

  const syncBackButton = (): void => {
    if (backButton === undefined) return;
    let visible = false;
    try {
      visible = store.getBackDecision().visible;
    } catch {
      visible = false;
    }
    safeCall(() => {
      if (visible) backButton.show();
      else backButton.hide();
    });
  };

  const onBackClick = (): void => {
    let action: ReturnType<TelegramStore['getBackDecision']>['action'] = null;
    let visible = false;
    try {
      const decision = store.getBackDecision();
      visible = decision.visible;
      action = decision.action;
    } catch {
      return;
    }
    if (!visible || action === null) return;
    try {
      if (action === 'return-more-hub') store.closeMoreView();
      else if (action === 'return-upgrades') store.setTab('home');
      else store.handleEscape();
    } catch {
      // Store actions are guarded internally; never rethrow to the platform.
    }
  };

  if (backButton !== undefined) {
    safeCall(() => {
      backButton.onClick(onBackClick);
    });
  }

  // Initial sync, then keep it in step with every snapshot.
  syncBackButton();
  const unsubscribe = store.subscribe(syncBackButton);

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    try {
      unsubscribe();
    } catch {
      // Unsubscribe must be safe even if the store is gone.
    }
    if (boundLayoutEvents.length > 0) {
      safeCall(() => {
        for (const name of boundLayoutEvents) webApp.offEvent?.(name, publishLayoutVars);
      });
    }
    if (backButton !== undefined) {
      safeCall(() => {
        backButton.offClick?.(onBackClick);
      });
      safeCall(() => {
        backButton.hide();
      });
    }
  };
}

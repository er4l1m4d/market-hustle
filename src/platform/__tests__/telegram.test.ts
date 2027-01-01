/**
 * Telegram shell: defensive WebApp access, init calls, safe-area CSS vars and
 * BackButton visibility/click mapping. The SDK itself is loaded by index.html
 * only when the page is opened from Telegram.
 */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimulatedAdProvider } from '../../ads/SimulatedAdProvider';
import { createTestStore, makeSave, type TestStoreHandle } from '../../test/fixtures';
import {
  getTelegramWebApp,
  initTelegramShell,
  type TelegramBackButtonLike,
  type TelegramWebAppLike,
} from '../telegram';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const RELOCATION_TARGET = 20_000_000_000;

interface MockBackButton {
  show: ReturnType<typeof vi.fn>;
  hide: ReturnType<typeof vi.fn>;
  onClick: ReturnType<typeof vi.fn>;
  offClick: ReturnType<typeof vi.fn>;
  click: () => void;
}

function makeWebAppMock(overrides: Partial<TelegramWebAppLike> = {}): {
  webApp: TelegramWebAppLike;
  back: MockBackButton;
  ready: ReturnType<typeof vi.fn>;
  expand: ReturnType<typeof vi.fn>;
  setHeaderColor: ReturnType<typeof vi.fn>;
  setBackgroundColor: ReturnType<typeof vi.fn>;
} {
  let handler: (() => void) | null = null;
  const back: MockBackButton = {
    show: vi.fn(),
    hide: vi.fn(),
    onClick: vi.fn((cb: () => void) => {
      handler = cb;
    }),
    offClick: vi.fn(() => {
      handler = null;
    }),
    click: () => {
      handler?.();
    },
  };
  const ready = vi.fn();
  const expand = vi.fn();
  const setHeaderColor = vi.fn();
  const setBackgroundColor = vi.fn();
  const webApp: TelegramWebAppLike = {
    ready,
    expand,
    setHeaderColor,
    setBackgroundColor,
    themeParams: { bg_color: '#111111' },
    safeAreaInset: { top: 10, bottom: 20, left: 1, right: 2 },
    BackButton: back as unknown as TelegramBackButtonLike,
    ...overrides,
  };
  return { webApp, back, ready, expand, setHeaderColor, setBackgroundColor };
}

function installTelegram(webApp: TelegramWebAppLike): void {
  Object.defineProperty(window, 'Telegram', {
    configurable: true,
    value: { WebApp: webApp },
  });
}

function removeTelegram(): void {
  Object.defineProperty(window, 'Telegram', { configurable: true, value: undefined });
}

beforeEach(() => {
  removeTelegram();
  for (const name of [
    '--tg-safe-top', '--tg-safe-bottom', '--tg-safe-left', '--tg-safe-right',
    '--tg-safe-area-inset-top', '--tg-safe-area-inset-bottom',
    '--tg-content-safe-area-inset-top', '--tg-content-safe-area-inset-bottom',
    '--tg-viewport-stable-height',
  ]) {
    document.documentElement.style.removeProperty(name);
  }
});

afterEach(() => {
  removeTelegram();
  vi.restoreAllMocks();
});

describe('getTelegramWebApp', () => {
  it('returns null when Telegram is absent', () => {
    expect(getTelegramWebApp()).toBeNull();
  });

  it('returns the WebApp when present', () => {
    const { webApp } = makeWebAppMock();
    installTelegram(webApp);
    expect(getTelegramWebApp()).toBe(webApp);
  });

  it('returns null defensively when access throws', () => {
    Object.defineProperty(window, 'Telegram', {
      configurable: true,
      get: () => {
        throw new Error('blocked');
      },
    });
    expect(getTelegramWebApp()).toBeNull();
    removeTelegram();
  });
});

describe('initTelegramShell', () => {
  it('returns a noop cleanup when there is no WebApp', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);
    expect(() => {
      cleanup();
      cleanup();
    }).not.toThrow();
    handle.store.dispose();
  });

  it('calls ready/expand/colors and sets safe-area CSS vars on init', () => {
    const { webApp, ready, expand, setHeaderColor, setBackgroundColor } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);

    expect(ready).toHaveBeenCalledTimes(1);
    expect(expand).toHaveBeenCalledTimes(1);
    expect(setHeaderColor).toHaveBeenCalledWith('#1a1533');
    expect(setBackgroundColor).toHaveBeenCalledWith('#1a1533');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-top')).toBe('10px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-bottom')).toBe('20px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-left')).toBe('1px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-right')).toBe('2px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-top')).toBe('10px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-bottom')).toBe('20px');
    cleanup();
    handle.store.dispose();
  });

  it('publishes the safe-area, content-safe-area and stable-height vars the layout reads', () => {
    const { webApp } = makeWebAppMock({
      contentSafeAreaInset: { top: 4, bottom: 6, left: 0, right: 0 },
      viewportStableHeight: 640,
    });
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-top')).toBe('10px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-bottom')).toBe('20px');
    expect(document.documentElement.style.getPropertyValue('--tg-content-safe-area-inset-top')).toBe('4px');
    expect(document.documentElement.style.getPropertyValue('--tg-content-safe-area-inset-bottom')).toBe('6px');
    expect(document.documentElement.style.getPropertyValue('--tg-viewport-stable-height')).toBe('640px');
    cleanup();
    handle.store.dispose();
  });

  it('binds viewport and safe-area events, updates layout vars, and unsubscribes on cleanup', () => {
    const handlers = new Map<string, () => void>();
    const onEvent = vi.fn((name: string, cb: () => void) => {
      handlers.set(name, cb);
    });
    const offEvent = vi.fn();
    const { webApp } = makeWebAppMock({ onEvent, offEvent, viewportStableHeight: 500 });
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);
    expect([...handlers.keys()]).toEqual(['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged']);
    expect(document.documentElement.style.getPropertyValue('--tg-viewport-stable-height')).toBe('500px');
    (webApp as { viewportStableHeight?: number }).viewportStableHeight = 720;
    (webApp as { safeAreaInset?: { top: number; bottom: number; left: number; right: number } }).safeAreaInset = { top: 30, bottom: 40, left: 0, right: 0 };
    act(() => {
      handlers.get('safeAreaChanged')?.();
    });
    expect(document.documentElement.style.getPropertyValue('--tg-viewport-stable-height')).toBe('720px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-top')).toBe('30px');
    expect(document.documentElement.style.getPropertyValue('--tg-safe-area-inset-bottom')).toBe('40px');
    cleanup();
    for (const name of ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged']) {
      expect(offEvent).toHaveBeenCalledWith(name, expect.any(Function));
    }
    handle.store.dispose();
  });

  it('syncs BackButton visibility from the initial snapshot and every change, and unsubscribes on cleanup', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);

    expect(back.hide).toHaveBeenCalled();
    expect(back.show).not.toHaveBeenCalled();

    act(() => {
      handle.store.setTab('daily');
    });
    expect(back.show).toHaveBeenCalled();

    act(() => {
      handle.store.setTab('home');
    });
    expect(back.hide).toHaveBeenCalledTimes(2);

    back.show.mockClear();
    back.hide.mockClear();
    cleanup();
    expect(back.offClick).toHaveBeenCalledTimes(1);
    expect(back.hide).toHaveBeenCalledTimes(1);

    act(() => {
      handle.store.setTab('daily');
    });
    expect(back.show).not.toHaveBeenCalled();
    handle.store.dispose();
  });

  it('BackButton click on a non-Upgrades tab returns to Upgrades', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);
    act(() => {
      handle.store.setTab('daily');
    });
    act(() => {
      back.click();
    });
    expect(handle.store.getSnapshot().runtime.tab).toBe('home');
    cleanup();
    handle.store.dispose();
  });

  it('BackButton click on a More sub-view closes only the sub-view and mirrors visibility', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const closeMoreView = vi.fn();
    const handleEscape = vi.fn();
    const setTab = vi.fn();
    let decision: { visible: boolean; action: 'return-more-hub' | 'return-upgrades' | null } = {
      visible: true,
      action: 'return-more-hub',
    };
    let notify: () => void = () => undefined;
    const fakeStore = {
      getSnapshot: () => ({ save: makeSave(NOW), runtime: {} }),
      subscribe: (listener: () => void) => {
        notify = listener;
        return () => undefined;
      },
      handleEscape,
      setTab,
      closeMoreView,
      getBackDecision: () => decision,
    };
    const cleanup = initTelegramShell(
      fakeStore as unknown as Parameters<typeof initTelegramShell>[0],
    );

    expect(back.show).toHaveBeenCalledTimes(1);
    expect(back.hide).not.toHaveBeenCalled();

    act(() => {
      back.click();
    });
    expect(closeMoreView).toHaveBeenCalledTimes(1);
    expect(handleEscape).not.toHaveBeenCalled();
    expect(setTab).not.toHaveBeenCalled();

    decision = { visible: false, action: null };
    act(() => {
      notify();
    });
    expect(back.hide).toHaveBeenCalledTimes(1);

    act(() => {
      back.click();
    });
    expect(closeMoreView).toHaveBeenCalledTimes(1);
    expect(handleEscape).not.toHaveBeenCalled();
    expect(setTab).not.toHaveBeenCalled();

    decision = { visible: true, action: 'return-upgrades' };
    act(() => {
      notify();
    });
    expect(back.show).toHaveBeenCalledTimes(2);
    act(() => {
      back.click();
    });
    expect(setTab).toHaveBeenCalledTimes(1);
    expect(setTab).toHaveBeenCalledWith('home');
    expect(closeMoreView).toHaveBeenCalledTimes(1);
    expect(handleEscape).not.toHaveBeenCalled();

    cleanup();
  });

  it('BackButton stays hidden and click is a no-op for non-dismissible onboarding', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({
      save: makeSave(NOW, { onboarding: { completed: false } }),
    });
    expect(handle.store.getSnapshot().runtime.modal?.kind).toBe('onboarding');
    const cleanup = initTelegramShell(handle.store);
    expect(back.show).not.toHaveBeenCalled();
    expect(back.hide).toHaveBeenCalled();
    act(() => {
      back.click();
    });
    expect(handle.store.getSnapshot().runtime.modal?.kind).toBe('onboarding');
    cleanup();
    handle.store.dispose();
  });

  it('BackButton click dismisses the relocation modal', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    const cleanup = initTelegramShell(handle.store);
    act(() => {
      handle.store.openRelocation();
    });
    expect(back.show).toHaveBeenCalled();
    act(() => {
      back.click();
    });
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    cleanup();
    handle.store.dispose();
  });

  it('BackButton click pauses a playing Sprint', () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    const cleanup = initTelegramShell(handle.store);
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    expect(back.show).toHaveBeenCalled();
    act(() => {
      back.click();
    });
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('paused');
    cleanup();
    handle.store.dispose();
  });

  it('BackButton click cancels a simulated ad', async () => {
    const { webApp, back } = makeWebAppMock();
    installTelegram(webApp);
    const provider = new SimulatedAdProvider();
    const handle: TestStoreHandle = createTestStore({ save: makeSave(NOW), adProvider: provider });
    const cleanup = initTelegramShell(handle.store);
    act(() => {
      handle.store.watchAd();
    });
    expect(handle.store.getSnapshot().runtime.adSession).not.toBeNull();
    act(() => {
      back.click();
    });
    expect(provider.getOverlaySnapshot().visible).toBe(false);
    await vi.waitFor(() => {
      expect(handle.store.getSnapshot().runtime.adSession).toBeNull();
    });
    cleanup();
    handle.store.dispose();
  });

  it('never throws when the BackButton property getter throws', () => {
    const { webApp, ready } = makeWebAppMock();
    Object.defineProperty(webApp, 'BackButton', {
      configurable: true,
      get: () => {
        throw new Error('BackButton getter boom');
      },
    });
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    let cleanup: (() => void) | null = null;
    expect(() => {
      cleanup = initTelegramShell(handle.store);
      handle.store.setTab('daily');
    }).not.toThrow();
    expect(ready).toHaveBeenCalledTimes(1);
    expect(() => {
      cleanup?.();
    }).not.toThrow();
    handle.store.dispose();
  });

  it('never throws when platform methods throw', () => {
    const throwing = vi.fn(() => {
      throw new Error('platform boom');
    });
    const { webApp, back } = makeWebAppMock({
      ready: throwing,
      expand: throwing,
      setHeaderColor: throwing,
      setBackgroundColor: throwing,
    });
    back.show.mockImplementation(() => {
      throw new Error('show boom');
    });
    back.onClick.mockImplementation(() => {
      throw new Error('onClick boom');
    });
    installTelegram(webApp);
    const handle = createTestStore({ save: makeSave(NOW) });
    let cleanup: (() => void) | null = null;
    expect(() => {
      cleanup = initTelegramShell(handle.store);
      handle.store.setTab('daily');
    }).not.toThrow();
    expect(() => {
      cleanup?.();
    }).not.toThrow();
    handle.store.dispose();
  });
});

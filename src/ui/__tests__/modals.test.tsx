/**
 * Blocking modals (Relocation / New Game / Offline) and the simulated ad
 * overlay: focus trap + restoration via the shared Modal, countdown timing
 * with fake timers, and action wiring.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdOverlaySnapshot,
  AdPresentingProvider,
} from '../../ads/RewardAdProvider';
import type { Atlas, AtlasSprite, CustomersMeta } from '../../art/atlas';
import { loadAtlas, loadCustomersMeta } from '../../art/atlas';
import { CITY_DEFS } from '../../game/config';
import { formatDuration, formatFull } from '../../game/format';
import type { OfflineHaul } from '../../game/types';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { AdOverlay } from '../modals/AdOverlay';
import { NewGameModal } from '../modals/NewGameModal';
import { OfflineModal } from '../modals/OfflineModal';
import { RelocationModal } from '../modals/RelocationModal';
import { AppShell } from '../AppShell';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const loadCustomersMetaMock = vi.mocked(loadCustomersMeta);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const RELOCATION_TARGET = 20_000_000_000;

function sprite(name: string, w = 8, h = 8): AtlasSprite {
  return { name, x: 0, y: 0, w, h, frames: 1, fps: 0 };
}

const ATLAS: Atlas = (() => {
  const sprites: Record<string, AtlasSprite> = {};
  for (const name of ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground', 'tap_burst', 'banner_welcome', 'coin']) {
    sprites[name] = sprite(name, 180, 208);
  }
  for (const city of CITY_DEFS) {
    for (const id of city.businessIds) {
      sprites[`${id}_idle`] = sprite(`${id}_idle`, 64, 48);
      sprites[`${id}_flash`] = sprite(`${id}_flash`, 64, 48);
      sprites[`${id}_locked`] = sprite(`${id}_locked`, 64, 48);
      sprites[`${id}_icon`] = sprite(`${id}_icon`, 16, 16);
    }
  }
  return {
    image: { width: 256, height: 256 } as unknown as CanvasImageSource,
    sprites,
    json: { image: 'atlas.png', size: [256, 256], sprites: Object.values(sprites) },
  };
})();

const META: CustomersMeta = {
  fps: 10,
  phases_in_frames: { walk_in: 10, order: 10, receive: 10, pay: 10, walk_out: 10 },
  crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
  stagger_frames: 5,
  floor_y: 180,
  slots_x: { person: [20, 60, 100], van: [30, 70, 110] },
  businesses: Object.fromEntries(
    CITY_DEFS.flatMap((city) =>
      city.businessIds.map((id) => [id, { type: 'person' as const, looks: ['a'], item: 'drink' }]),
    ),
  ),
};

beforeEach(() => {
  loadAtlasMock.mockImplementation(() => Promise.resolve(ATLAS));
  loadCustomersMetaMock.mockResolvedValue(META);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    drawImage: () => undefined,
    fillRect: () => undefined,
    clearRect: () => undefined,
    setTransform: () => undefined,
    save: () => undefined,
    restore: () => undefined,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {
        return undefined;
      }
      unobserve(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('RelocationModal', () => {
  it('renders preview numbers and Cancel closes via the store', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    act(() => {
      handle.store.openRelocation();
    });
    renderWithStore(<RelocationModal />, handle.store);
    expect(screen.getByRole('heading', { name: 'Relocate to Amberfield?' })).toBeTruthy();
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.paddingBottom).toContain('safe-area-inset-bottom');
    const dialogText = dialog.textContent;
    expect(dialogText).toContain('Base ramp');
    expect(dialogText).toContain('+25%');
    expect(dialogText).toContain('Current stay bonus');
    expect(dialogText).toContain('+0%');
    expect(dialogText).toContain('Next threshold');
    expect(dialogText).toContain('Total bonus');
    expect(screen.getByText('Resets: coins, business levels, city progress')).toBeTruthy();
    expect(
      screen.getByText('Kept: Preview RP, staff, achievements, daily/streak, Sprint records, settings'),
    ).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    handle.store.dispose();
  });

  it('Relocate confirms and moves to the next city', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    act(() => {
      handle.store.openRelocation();
    });
    renderWithStore(<RelocationModal />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Relocate' }));
    const save = handle.store.getSnapshot().save;
    expect(save.economy.relocationCount).toBe(1);
    expect(save.economy.permanentBonusPct).toBe(25);
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    handle.store.dispose();
  });
});

describe('NewGameModal', () => {
  it('Cancel closes and New Game resets progress but keeps settings', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        settings: { sfx: false },
        economy: { coins: 500, levels: [9, 0, 0, 0, 0, 0] },
      }),
    });
    act(() => {
      handle.store.openNewGame();
    });
    renderWithStore(<NewGameModal />, handle.store);
    expect(screen.getByRole('heading', { name: 'Start a new game?' })).toBeTruthy();
    expect(screen.getByText(/settings are kept/)).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();

    act(() => {
      handle.store.openNewGame();
    });
    const confirm = screen.getByRole('button', { name: 'New Game' });
    expect(confirm.className).toContain('btn-brick');
    await user.click(confirm);
    const save = handle.store.getSnapshot().save;
    expect(save.economy.coins).toBe(0);
    expect(save.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
    expect(save.settings.sfx).toBe(false);
    expect(handle.store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: false });
    handle.store.dispose();
  });
});

describe('OfflineModal', () => {
  const haul: OfflineHaul = {
    kind: 'simulated',
    computedAt: NOW,
    rawElapsedMs: 8 * 60 * 60 * 1000,
    countedMs: 8 * 60 * 60 * 1000,
    boostedMs: 0,
    normalMs: 8 * 60 * 60 * 1000,
    totalCoins: 12345.6,
    capped: true,
    capMs: 8 * 60 * 60 * 1000,
    afterBoostMs: 0,
    afterCooldownMs: 0,
  };

  it('renders blocking rows, the simulation badge and no close button', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<OfflineModal haul={haul} />, handle.store);
    expect(screen.getByRole('heading', { name: 'Offline Earnings' })).toBeTruthy();
    expect(screen.getByText('Preview simulation')).toBeTruthy();
    expect(screen.getByText(/Time away/)).toBeTruthy();
    expect(screen.getAllByText(formatDuration(haul.rawElapsedMs)).length).toBeGreaterThan(0);
    expect(screen.getByText(/Cap reached/)).toBeTruthy();
    expect(screen.getByText(/Yes/)).toBeTruthy();
    expect(screen.getByText(formatFull(haul.totalCoins))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collect' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close dialog' })).toBeNull();
    handle.store.dispose();
  });

  it('Collect settles the simulated haul through the store and AppShell', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 0, levels: [10, 0, 0, 0, 0, 0] } }),
    });
    act(() => {
      handle.store.simulateEightHours();
    });
    expect(handle.store.getSnapshot().runtime.modal?.kind).toBe('offline');
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Collect' }));
    expect(handle.store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    handle.store.dispose();
  });
});

describe('Modal focus management via AppShell relocation', () => {
  it('moves focus into the dialog, traps Tab, and restores trigger focus on close', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: 'Relocate to Amberfield' });
    trigger.focus();
    await user.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Tab cycles within the dialog: start at the auto-focused Cancel button,
    // tab through Relocate and the close control, then wrap back.
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancel);
    for (let i = 0; i < 6; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(trigger);
    handle.store.dispose();
  });
});

function makeFakeProvider(initial: AdOverlaySnapshot) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const emit = (): void => {
    for (const listener of [...listeners]) listener();
  };
  const cancel = vi.fn(() => {
    snapshot = { visible: false, ticketId: null, durationMs: 0, endsAt: 0 };
    emit();
  });
  const provider: AdPresentingProvider = {
    playAd: vi.fn((): Promise<never> => new Promise(() => undefined)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getOverlaySnapshot: () => snapshot,
    cancel,
  };
  return {
    provider,
    cancel,
    setSnapshot(next: AdOverlaySnapshot): void {
      snapshot = next;
      emit();
    },
  };
}

describe('AdOverlay', () => {
  it('renders nothing when the provider is null or hidden', () => {
    const { container, rerender } = render(<AdOverlay provider={null} />);
    expect(container.textContent).toBe('');
    const fake = makeFakeProvider({ visible: false, ticketId: null, durationMs: 0, endsAt: 0 });
    rerender(<AdOverlay provider={fake.provider} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the countdown 5 -> 0 with Finishing… and never a claim button', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const fake = makeFakeProvider({
      visible: true,
      ticketId: 't1',
      durationMs: 5000,
      endsAt: NOW + 5000,
    });
    render(<AdOverlay provider={fake.provider} />);
    expect(screen.getByRole('heading', { name: 'Simulated preview ad' })).toBeTruthy();
    expect(screen.getByText(/Preview only — no real ad network/)).toBeTruthy();
    expect(screen.getByRole('timer', { name: '5 seconds remaining' })).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /claim|complete/i })).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('timer', { name: '4 seconds remaining' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Finishing…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /claim|complete/i })).toBeNull();
  });

  it('close button is labelled Cancel simulated ad and calls provider.cancel', async () => {
    const fake = makeFakeProvider({
      visible: true,
      ticketId: 't1',
      durationMs: 5000,
      endsAt: Date.now() + 5000,
    });
    const user = userEvent.setup();
    render(<AdOverlay provider={fake.provider} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Cancel simulated ad' }));
    expect(fake.cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('traps focus and restores it to the trigger on unmount', async () => {
    const fake = makeFakeProvider({
      visible: false,
      ticketId: null,
      durationMs: 0,
      endsAt: 0,
    });
    function Harness() {
      const [shown, setShown] = useState(false);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setShown(true);
              fake.setSnapshot({
                visible: true,
                ticketId: 't9',
                durationMs: 5000,
                endsAt: Date.now() + 5000,
              });
            }}
          >
            Watch ad now
          </button>
          {shown ? <AdOverlay provider={fake.provider} /> : null}
        </>
      );
    }
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'Watch ad now' });
    trigger.focus();
    await user.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Cancel simulated ad' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

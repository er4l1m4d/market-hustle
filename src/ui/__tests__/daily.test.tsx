/**
 * DailyTab: streak ladder/claim, three goal cards, frozen-calendar disabling
 * and next-day/backwards behaviour. The system clock is frozen with
 * vi.setSystemTime to match the store fixture clock.
 */
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatFull } from '../../game/format';
import { rpBalance } from '../../game/rp';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { DailyTab } from '../tabs/DailyTab';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const NEXT_DAY = new Date(2026, 0, 16, 12, 0, 0).getTime();
const FROZEN_MESSAGE = 'Day progress is frozen until the device date catches up.';

function setupUser() {
  return userEvent.setup();
}

beforeEach(() => {
  // shouldAdvanceTime lets user-event's internal delays run on the real
  // clock while Date.now() stays pinned to the fixture instant.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('DailyTab', () => {
  it('renders the streak ladder, three goals in stored order and the midnight footer', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<DailyTab />, handle.store);

    const streak = screen.getByRole('region', { name: 'Daily Streak' });
    expect(within(streak).getByRole('heading', { name: 'Daily Streak' })).toBeTruthy();
    expect(streak.textContent).toContain('+5 Preview RP');
    expect(streak.textContent).toContain('+320 Preview RP');
    expect(within(streak).getByRole('button', { name: 'Claim streak reward 5 Preview RP' })).toBeEnabled();

    const cards = [...document.querySelectorAll('[data-template]')];
    expect(cards.map((card) => card.getAttribute('data-template'))).toEqual([
      'taps',
      'earn_coins',
      'watch_ads',
    ]);

    const tapsCard = screen.getByRole('article', { name: /Tap the market/ });
    expect(within(tapsCard).getByText('Easy')).toBeTruthy();
    expect(within(tapsCard).getByText('Actions')).toBeTruthy();
    expect(within(tapsCard).getByText('+5 Preview RP')).toBeTruthy();
    expect(within(tapsCard).getByText('0/10')).toBeTruthy();

    const earnCard = screen.getByRole('article', { name: /Earn coins/ });
    expect(within(earnCard).getByText('Medium')).toBeTruthy();
    expect(within(earnCard).getByText('+8 Preview RP')).toBeTruthy();

    expect(screen.getByText('Resets at local midnight.')).toBeTruthy();
    expect(screen.queryByText(FROZEN_MESSAGE)).toBeNull();
    handle.store.dispose();
  });

  it('claims the streak reward once and updates the RP balance', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<DailyTab />, handle.store);
    const user = setupUser();

    await user.click(screen.getByRole('button', { name: 'Claim streak reward 5 Preview RP' }));
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(5);

    const streak = screen.getByRole('region', { name: 'Daily Streak' });
    expect(within(streak).getByText('Claimed today')).toBeTruthy();
    expect(within(streak).queryByRole('button', { name: /Claim streak reward/ })).toBeNull();
    handle.store.dispose();
  });

  it('offers the day-2 reward of 10 RP after a consecutive-day claim', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        streak: { lastClaimDate: '2026-01-14', cycleDay: 1 },
      }),
    });
    renderWithStore(<DailyTab />, handle.store);
    const user = setupUser();

    const button = screen.getByRole('button', { name: 'Claim streak reward 10 Preview RP' });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(10);
    handle.store.dispose();
  });

  it('disables the streak claim with a message when the clock is backwards', () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        streak: { lastClaimDate: '2026-01-16', cycleDay: 1 },
      }),
    });
    renderWithStore(<DailyTab />, handle.store);

    expect(
      screen.getByRole('button', { name: 'Claim streak reward 5 Preview RP' }),
    ).toBeDisabled();
    expect(
      screen.getByText('Streak claim is blocked until the device date catches up.'),
    ).toBeTruthy();
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(0);
    handle.store.dispose();
  });

  it('shows the frozen message, disables both claims, then re-enables at the stored date', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        daily: { dayKey: '2026-01-16', counters: { taps: 10 } },
        ads: { dayKey: '2026-01-16' },
      }),
    });
    renderWithStore(<DailyTab />, handle.store);
    const user = setupUser();

    const streakButton = screen.getByRole('button', {
      name: 'Claim streak reward 5 Preview RP',
    });
    expect(streakButton).toBeDisabled();
    expect(screen.getAllByText(FROZEN_MESSAGE).length).toBeGreaterThan(0);

    const tapsCard = screen.getByRole('article', { name: /Tap the market/ });
    const goalButton = within(tapsCard).getByRole('button', {
      name: 'Claim Tap the market goal',
    });
    expect(goalButton).toBeDisabled();

    // Attempting the (disabled / pure-guarded) claims changes no RP.
    await user.click(streakButton);
    fireEvent.click(goalButton);
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(0);

    vi.setSystemTime(NEXT_DAY);
    handle.clock.set(NEXT_DAY);
    act(() => {
      handle.store.tick(NEXT_DAY);
    });

    expect(screen.queryByText(FROZEN_MESSAGE)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Claim streak reward 5 Preview RP' }),
    ).toBeEnabled();
    expect(
      within(screen.getByRole('article', { name: /Tap the market/ })).getByRole('button', {
        name: 'Claim Tap the market goal',
      }),
    ).toBeEnabled();
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(0);
    handle.store.dispose();
  });

  it('claims a completed goal once, then shows Claimed with no second claim', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { daily: { counters: { taps: 10 } } }),
    });
    renderWithStore(<DailyTab />, handle.store);
    const user = setupUser();

    const tapsCard = screen.getByRole('article', { name: /Tap the market/ });
    const bar = within(tapsCard).getByRole('progressbar', { name: /Tap the market/ });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '10');
    expect(bar).toHaveAttribute('aria-valuenow', '10');
    expect(bar.getAttribute('aria-label')).toContain(formatFull(10));

    await user.click(
      within(tapsCard).getByRole('button', { name: 'Claim Tap the market goal' }),
    );
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(5);
    expect(within(tapsCard).getByText('Claimed')).toBeTruthy();
    expect(
      within(tapsCard).queryByRole('button', { name: 'Claim Tap the market goal' }),
    ).toBeNull();
    handle.store.dispose();
  });

  it('clamps the progressbar value and uses exact formatFull aria text', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { daily: { counters: { coinsEarned: 1234 } } }),
    });
    renderWithStore(<DailyTab />, handle.store);

    const earnCard = screen.getByRole('article', { name: /Earn coins/ });
    const bar = within(earnCard).getByRole('progressbar', { name: /Earn coins/ });
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar.getAttribute('aria-label')).toContain(formatFull(1234));
    expect(bar.getAttribute('aria-label')).toContain(formatFull(100));
    expect(within(earnCard).getByText('1.23K/100')).toBeTruthy();
    handle.store.dispose();
  });
});

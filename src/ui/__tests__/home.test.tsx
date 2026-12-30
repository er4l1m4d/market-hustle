/** City screen: tapping for coins, the quick-buy card, the Story button and moving city. */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Shell } from '../Shell';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function setup(overrides: Parameters<typeof makeSave>[1] = {}) {
  const { store } = createTestStore({ save: makeSave(NOW, overrides), now: NOW });
  renderWithStore(<Shell />, store);
  return store;
}

describe('City screen', () => {
  it('taps to earn coins', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
    const snap = store.getSnapshot();
    expect(snap.save.economy.coins).toBeGreaterThan(0);
    expect(snap.save.economy.counters.taps).toBe(1);
  });

  it('keeps tap feedback still when reduced motion is enabled', async () => {
    const user = userEvent.setup();
    setup({ settings: { reduceMotion: true } });
    await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
    expect(document.querySelector('.float-up')).toBeNull();
  });


  it('stops looping business sprites when reduced motion is enabled', () => {
    setup({ settings: { reduceMotion: true }, economy: { coins: 500 } });
    const buy = screen.getByRole('button', { name: /^Buy Street Stand for/ });
    const sprite = buy.querySelector('.atlas-brightport');
    expect(sprite?.getAttribute('style') ?? '').not.toContain('animation:');
  });


  it('keeps tap feedback animated when reduced motion is disabled', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
    expect(document.querySelector('.float-up')).toBeInTheDocument();
  });


  it('honours the operating-system reduced-motion preference', async () => {
    vi.stubGlobal('matchMedia', (() => ({ matches: true })) as unknown as typeof window.matchMedia);
    try {
      const user = userEvent.setup();
      setup({ settings: { reduceMotion: false } });
      await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
      expect(document.querySelector('.float-up')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps upgrade-shelf sprite animation enabled by default', () => {
    setup({ economy: { coins: 500 } });
    const buy = screen.getByRole('button', { name: /^Buy Street Stand for/ });
    const sprite = buy.querySelector('.atlas-brightport');
    expect(sprite?.getAttribute('style') ?? '').toContain('animation:');
  });

  it('shows the coin count with its accessible label', () => {
    setup({ economy: { coins: 250 } });
    expect(screen.getByRole('img', { name: /coins/ })).toBeInTheDocument();
    expect(screen.getByText(/TAP TO SELL/)).toBeInTheDocument();
  });

  it('offers the best upgrade and buys it', async () => {
    const user = userEvent.setup();
    const store = setup({ economy: { coins: 500 } });
    const buy = screen.getByRole('button', { name: /^Buy Street Stand for/ });
    await user.click(buy);
    expect(store.getSnapshot().save.economy.levels[0]).toBe(1);
  });

  it('carries the Shop buy multiplier onto the shelf', async () => {
    const user = userEvent.setup();
    const store = setup({ economy: { coins: 100_000 } });
    await user.click(screen.getByRole('button', { name: '×10' }));
    await user.click(screen.getByRole('button', { name: /^Buy Street Stand ×10 for/ }));
    expect(store.getSnapshot().save.economy.levels[0]).toBe(10);
    const nav = screen.getByRole('navigation', { name: 'Game sections' });
    await user.click(within(nav).getByRole('button', { name: /Shop/ }));
    expect(screen.getByRole('button', { name: '×10' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens the story from the Story button', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: /Story/ }));
    expect(store.getSnapshot().runtime.moreView).toBe('story');
  });

  it('shows the move card and offers the move when the target is reached', async () => {
    const user = userEvent.setup();
    const store = setup({ economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 } });
    const move = screen.getByRole('button', { name: 'Move!' });
    await user.click(move);
    expect(store.getSnapshot().runtime.modal?.kind).toBe('relocation');
    expect(screen.getByRole('button', { name: 'Move now' })).toBeInTheDocument();
  });
});

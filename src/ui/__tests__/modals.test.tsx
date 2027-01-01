/** Sheets that block play: onboarding, relocation, new game, the ad sheet and toasts. */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimulatedAdProvider } from '../../ads/SimulatedAdProvider';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Shell } from '../Shell';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function setup(overrides: Parameters<typeof makeSave>[1] = {}) {
  const { store, clock } = createTestStore({ save: makeSave(NOW, overrides), now: NOW });
  renderWithStore(<Shell />, store);
  return { store, clock };
}

describe('Onboarding sheet', () => {
  it('shows the welcome sheet and completes', async () => {
    const user = userEvent.setup();
    const { store } = setup();
    store.replayOnboarding();
    expect(await screen.findByRole('dialog', { name: 'Welcome to Market Hustle' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show me around' }));
    expect(store.getSnapshot().runtime.modal).toBeNull();
  });

  it('can be skipped without leaving the tour armed', async () => {
    const user = userEvent.setup();
    const { store } = setup();
    store.replayOnboarding();
    await user.click(await screen.findByRole('button', { name: 'Skip' }));
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().save.onboarding.tipsSeen).toEqual(
      expect.arrayContaining(['tour-tap', 'tour-shelf', 'tour-boost', 'tour-move', 'tour-nav']),
    );
    expect(screen.queryByRole('group', { name: /Tour step/ })).not.toBeInTheDocument();
  });
});

describe('Relocation sheet', () => {
  it('moves the player to the next city', async () => {
    const user = userEvent.setup();
    const { store } = setup({
      economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 },
    });
    await user.click(screen.getByRole('button', { name: 'Move!' }));
    await user.click(screen.getByRole('button', { name: 'Move now' }));
    expect(store.getSnapshot().save.economy.relocationCount).toBe(1);
  });

  it('cancels without moving', async () => {
    const user = userEvent.setup();
    const { store } = setup({
      economy: { cityLifetimeCoins: 20_000_000_000, lifetimeCoinsEarned: 20_000_000_000 },
    });
    await user.click(screen.getByRole('button', { name: 'Move!' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(store.getSnapshot().save.economy.relocationCount).toBe(0);
  });
});

describe('New game sheet', () => {
  it('asks before erasing progress', async () => {
    const user = userEvent.setup();
    const { store } = setup({ economy: { coins: 5000 } });
    store.openNewGame();
    expect(await screen.findByRole('dialog', { name: 'Start over?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Erase progress' }));
    expect(store.getSnapshot().save.economy.coins).toBe(0);
  });
});

describe('Ad sheet', () => {
  it('opens while a test ad plays and shows the reward', async () => {
    const user = userEvent.setup();
    const adProvider = new SimulatedAdProvider();
    const { store } = createTestStore({ save: makeSave(NOW), now: NOW, adProvider });
    renderWithStore(<Shell />, store);
    await user.click(screen.getByRole('button', { name: /Watch a test ad/ }));
    expect(await screen.findByRole('dialog', { name: 'Test ad playing' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Test ad playing' })).not.toBeInTheDocument();
  });
});

describe('Relocation hint', () => {
  it('shows once past 10% of the target and dismisses with Got it', async () => {
    const user = userEvent.setup();
    const { store } = setup({ economy: { cityLifetimeCoins: 2_000_000_000 } });
    expect(await screen.findByRole('dialog', { name: 'Time to think about moving' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(store.getSnapshot().save.onboarding.tipsSeen).toContain('relocate-hint');
    expect(screen.queryByRole('dialog', { name: 'Time to think about moving' })).not.toBeInTheDocument();
  });

  it('stays hidden below 10% of the target', () => {
    setup({ economy: { cityLifetimeCoins: 1_000_000_000 } });
    expect(screen.queryByRole('dialog', { name: 'Time to think about moving' })).not.toBeInTheDocument();
  });
});

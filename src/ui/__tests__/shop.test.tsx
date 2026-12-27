/** Shop: the multiplier control, affordable buys and locked businesses. */
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Shell } from '../Shell';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function setup(overrides: Parameters<typeof makeSave>[1] = {}) {
  const { store } = createTestStore({ save: makeSave(NOW, overrides), now: NOW });
  renderWithStore(<Shell />, store);
  act(() => {
    store.setTab('upgrades');
  });
  return store;
}

describe('Shop', () => {
  it('lists every business in the city and locks the locked ones', async () => {
    setup({ economy: { coins: 1000 } });
    expect(await screen.findByRole('listitem', { name: 'Street Stand' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'Corner Shop' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Buy Corner Shop/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Get Street Stand to Lv/)).toBeInTheDocument();
  });

  it('buys a single level with the default multiplier', async () => {
    const user = userEvent.setup();
    const store = setup({ economy: { coins: 1000 } });
    await user.click(screen.getByRole('button', { name: /^Buy Street Stand for/ }));
    expect(store.getSnapshot().save.economy.levels[0]).toBe(1);
  });

  it('buys ten levels with the x10 multiplier', async () => {
    const user = userEvent.setup();
    const store = setup({ economy: { coins: 100_000 } });
    await user.click(screen.getByRole('button', { name: '×10' }));
    await user.click(screen.getByRole('button', { name: /^Buy Street Stand for/ }));
    expect(store.getSnapshot().save.economy.levels[0]).toBe(10);
  });

  it('disables the buy button when the coins are short', () => {
    setup({ economy: { coins: 0 } });
    expect(screen.getByRole('button', { name: /^Buy Street Stand for/ })).toBeDisabled();
  });

  it('marks the chosen multiplier as pressed', async () => {
    const user = userEvent.setup();
    setup({ economy: { coins: 100_000 } });
    await user.click(screen.getByRole('button', { name: 'MAX' }));
    expect(screen.getByRole('button', { name: 'MAX' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'false');
  });
});

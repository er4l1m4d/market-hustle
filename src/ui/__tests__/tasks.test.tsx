/** Tasks: the daily streak row, the goals list and the season tab. */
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
    store.setTab('daily');
  });
  return store;
}

describe('Tasks', () => {
  it('shows the compact seven-day streak row', () => {
    setup();
    for (let day = 1; day <= 7; day += 1) {
      expect(screen.getByText(`D${String(day)}`)).toBeInTheDocument();
    }
  });

  it('claims the daily streak reward', async () => {
    const user = userEvent.setup();
    const store = setup();
    const before = store.getSnapshot().save.rp.entries.length;
    await user.click(screen.getByRole('button', { name: /Claim/ }));
    expect(store.getSnapshot().save.rp.entries.length).toBe(before + 1);
  });

  it('lists today’s goals with their progress', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Today’s goals' })).toBeInTheDocument();
    expect(screen.getByText('Earn coins')).toBeInTheDocument();
    expect(screen.getByText('Watch reward ads')).toBeInTheDocument();
  });

  it('switches to the season tab', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Season' }));
    expect(await screen.findByRole('heading', { name: /Season \d+/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reward chests' })).toBeInTheDocument();
  });
});

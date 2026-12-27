/** Crew: staff cards grouped by set, set bonuses and the awards tab. */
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
    store.setTab('crew');
  });
  return store;
}

describe('Crew', () => {
  it('shows the staff cards grouped by set', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Street Crew' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Metro Ops' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cashier' })).toBeInTheDocument();
    expect(screen.getByText('25 lifetime main-game taps')).toBeInTheDocument();
  });

  it('marks hired staff as working and their bonus as claimable', async () => {
    const user = userEvent.setup();
    const store = setup({ staff: { unlockedIds: ['cashier', 'baker', 'packer'] } });
    expect(screen.getAllByText('Working').length).toBe(3);
    const bonus = screen.getAllByRole('button', { name: /Set bonus/ })[0];
    expect(bonus).toBeEnabled();
    await user.click(bonus as HTMLElement);
    expect(store.getSnapshot().save.staff.claimedSetIds).toContain('street-crew');
  });

  it('keeps the set bonus disabled until the whole set is hired', () => {
    setup();
    const bonus = screen.getAllByRole('button', { name: /Set bonus/ })[0];
    expect(bonus).toBeDisabled();
  });

  it('switches to the awards tab', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Awards' }));
    expect(screen.getByRole('heading', { name: 'Sprint' })).toBeInTheDocument();
    expect(screen.getByText('First Win')).toBeInTheDocument();
  });
});

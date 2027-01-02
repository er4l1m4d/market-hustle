/** Core-loop tour: appears after onboarding, advances and can be skipped. */
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Shell } from '../Shell';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function setup(tipsSeen: string[]) {
  const { store } = createTestStore({
    save: makeSave(NOW, { onboarding: { completed: true, tipsSeen } }),
    now: NOW,
  });
  renderWithStore(<Shell />, store);
  return store;
}

describe('Core-loop tour', () => {
  it('stays hidden for saves that never started a tour', () => {
    setup([]);
    expect(screen.queryByRole('group', { name: /Tour step/ })).not.toBeInTheDocument();
  });

  it('requires enough coins for the first business before leaving step 1', async () => {
    const user = userEvent.setup();
    const store = setup(['tour-start']);
    expect(await screen.findByRole('group', { name: 'Tour step 1 of 5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep tapping' })).toBeDisabled();
    act(() => {
      for (let i = 0; i < 12; i += 1) store.tapMain(NOW);
    });
    expect(await screen.findByRole('group', { name: 'Tour step 2 of 5' })).toBeInTheDocument();
    expect(store.getSnapshot().save.onboarding.tipsSeen).toContain('tour-tap');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('group', { name: 'Tour step 3 of 5' })).toBeInTheDocument();
    expect(store.getSnapshot().save.onboarding.tipsSeen).toContain('tour-shelf');
  });

  it('shows a first-visit tour on other pages', async () => {
    const user = userEvent.setup();
    const store = setup([]);
    act(() => {
      store.setTab('upgrades');
    });
    const tour = await screen.findByRole('group', { name: 'Tour step 1 of 1' });
    expect(tour).toHaveTextContent('Upgrades');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('group', { name: /Tour step/ })).not.toBeInTheDocument();
    expect(store.getSnapshot().save.onboarding.tipsSeen).toContain('tour-shop');
  });

  it('starts the tour from How to play by returning to Home', async () => {
    const user = userEvent.setup();
    const { store } = createTestStore({
      save: makeSave(NOW, { onboarding: { completed: true, tipsSeen: [] } }),
      now: NOW,
    });
    renderWithStore(<Shell />, store);
    act(() => {
      store.setTab('more');
    });
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    await user.click(screen.getByRole('button', { name: 'Show me around' }));
    expect(store.getSnapshot().runtime.tab).toBe('home');
    expect(await screen.findByRole('group', { name: 'Tour step 1 of 5' })).toBeInTheDocument();
  });

  it('Skip tour marks every step seen and hides the coach mark', async () => {
    const user = userEvent.setup();
    const store = setup(['tour-start']);
    await screen.findByRole('group', { name: 'Tour step 1 of 5' });
    await user.click(screen.getByRole('button', { name: 'Skip tour' }));
    expect(screen.queryByRole('group', { name: /Tour step/ })).not.toBeInTheDocument();
    expect(store.getSnapshot().save.onboarding.tipsSeen).toEqual(
      expect.arrayContaining(['tour-tap', 'tour-shelf', 'tour-boost', 'tour-move', 'tour-nav']),
    );
  });
});

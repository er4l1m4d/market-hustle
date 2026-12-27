/** Hustle Sprint: the lobby, starting a run, tapping, pausing and quitting. */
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
    store.setTab('sprint');
  });
  return store;
}

describe('Hustle Sprint', () => {
  it('shows the lobby with the start button and the stats', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Stage 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'START SPRINT' })).toBeInTheDocument();
    expect(screen.getByText('Best score')).toBeInTheDocument();
  });

  it('starts a run and opens the round intro', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: 'START SPRINT' }));
    expect(store.getSnapshot().runtime.sprint).not.toBeNull();
    expect(screen.getByRole('dialog', { name: 'Round 1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'GO!' })).toBeInTheDocument();
  });

  it('plays a round, taps for coins and pauses', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: 'START SPRINT' }));
    await user.click(screen.getByRole('button', { name: 'GO!' }));
    expect(store.getSnapshot().runtime.sprint?.phase).toBe('playing');

    const before = store.getSnapshot().runtime.sprint?.round.earned ?? 0;
    await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
    expect(store.getSnapshot().runtime.sprint?.round.earned ?? 0).toBeGreaterThan(before);

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(store.getSnapshot().runtime.sprint?.phase).toBe('paused');
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeInTheDocument();
  });

  it('quits back to the city from the pause sheet', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: 'START SPRINT' }));
    await user.click(screen.getByRole('button', { name: 'GO!' }));
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Quit to city' }));
    expect(store.getSnapshot().runtime.sprint).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('home');
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeInTheDocument();
  });
});

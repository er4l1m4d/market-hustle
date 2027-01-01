/** Menu: the hub tiles, story, rankings, seasons, tools and settings. */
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
    store.setTab('more');
  });
  return store;
}

describe('Menu', () => {
  it('shows the five tiles and the records card', () => {
    setup();
    for (const label of ['Story', 'Ranks', 'Seasons', 'Tools', 'Settings']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    expect(screen.getByText('Lifetime coins')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'How to play' })).toBeInTheDocument();
  });

  it('replays onboarding from How to play', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: 'How to play' }));
    expect(store.getSnapshot().runtime.modal?.kind).toBe('onboarding');
    expect(screen.getByRole('dialog', { name: 'Welcome to Market Hustle' })).toBeInTheDocument();
  });

  it('opens the story chapters and a chapter page', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: /^Story/ }));
    expect(store.getSnapshot().runtime.moreView).toBe('story');
    const chapters = screen.getAllByRole('button', { name: /Chapter 1/ });
    await user.click(chapters[0] as HTMLElement);
    expect(store.getSnapshot().runtime.moreView).toBe('chapter');
  });

  it('loads the leaderboards', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Ranks' }));
    expect(await screen.findByText(/Your rank/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sprint best' })).toBeInTheDocument();
  });

  it('opens the seasons screen with reward chests', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    expect(await screen.findByRole('heading', { name: /Season \d+/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Season rewards' })).toBeInTheDocument();
  });

  it('toggles a setting', async () => {
    const user = userEvent.setup();
    const store = setup();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const sfx = screen.getByRole('switch', { name: 'Sound effects' });
    expect(sfx).toHaveAttribute('aria-checked', 'true');
    await user.click(sfx);
    expect(store.getSnapshot().save.settings.sfx).toBe(false);
  });

  it('opens the demo tools from the Tools tile', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Tools' }));
    expect(screen.getByText('Demo tools')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simulate 8h away' })).toBeInTheDocument();
  });
});

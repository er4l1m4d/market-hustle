/** Shell: top bar, the five-item bottom bar with the Sprint button, and the Menu entry. */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Shell } from '../Shell';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function setup(overrides: Parameters<typeof makeSave>[1] = {}) {
  const { store } = createTestStore({ save: makeSave(NOW, overrides), now: NOW });
  const result = renderWithStore(<Shell />, store);
  return { store, ...result };
}

describe('Shell', () => {
  it('lands on the City screen with the top bar and the five bottom buttons', () => {
    setup();
    expect(screen.getByRole('img', { name: 'Brightport' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Game sections' });
    const labels = within(nav)
      .getAllByRole('button')
      .map((b) => b.textContent?.replace(/\d+$/, '').trim());
    expect(labels).toEqual(['City', 'Shop', 'Sprint', 'Tasks', 'Crew']);
  });

  it('switches screens from the bottom bar', async () => {
    const user = userEvent.setup();
    const { store } = setup();
    const nav = screen.getByRole('navigation', { name: 'Game sections' });

    await user.click(within(nav).getByRole('button', { name: /Shop/ }));
    expect(store.getSnapshot().runtime.tab).toBe('upgrades');
    expect(screen.getByRole('img', { name: 'Shop' })).toBeInTheDocument();

    await user.click(within(nav).getByRole('button', { name: /Tasks/ }));
    expect(store.getSnapshot().runtime.tab).toBe('daily');

    await user.click(within(nav).getByRole('button', { name: /Crew/ }));
    expect(store.getSnapshot().runtime.tab).toBe('crew');

    await user.click(within(nav).getByRole('button', { name: /Sprint/ }));
    expect(store.getSnapshot().runtime.tab).toBe('sprint');
    expect(screen.getByRole('button', { name: /START SPRINT/ })).toBeInTheDocument();

    await user.click(within(nav).getByRole('button', { name: /City/ }));
    expect(store.getSnapshot().runtime.tab).toBe('home');
  });

  it('marks the active button with aria-current', async () => {
    const user = userEvent.setup();
    setup();
    const nav = screen.getByRole('navigation', { name: 'Game sections' });
    expect(within(nav).getByRole('button', { name: /City/ })).toHaveAttribute('aria-current', 'page');
    await user.click(within(nav).getByRole('button', { name: /Shop/ }));
    expect(within(nav).getByRole('button', { name: /Shop/ })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('button', { name: /City/ })).not.toHaveAttribute('aria-current');
  });

  it('opens the Menu from the hamburger button', async () => {
    const user = userEvent.setup();
    const { store } = setup();
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(store.getSnapshot().runtime.tab).toBe('more');
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('img', { name: 'Menu' })).toBeInTheDocument();
  });

  it('opens the leaderboards from the trophy button', async () => {
    const user = userEvent.setup();
    const { store } = setup();
    await user.click(screen.getByRole('button', { name: 'Leaderboards' }));
    expect(store.getSnapshot().runtime.tab).toBe('more');
    expect(store.getSnapshot().runtime.moreView).toBe('rankings');
  });

  it('shows the city name and the RP balance in the top bar', () => {
    setup();
    expect(screen.getByRole('img', { name: 'Brightport' })).toBeInTheDocument();
    expect(screen.getByText(/RP/)).toBeInTheDocument();
  });

  it('leaves the City screen when the Menu is open and returns with the City button', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const nav = screen.getByRole('navigation', { name: 'Game sections' });
    await user.click(within(nav).getByRole('button', { name: /City/ }));
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeInTheDocument();
  });
});

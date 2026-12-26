/**
 * MoreTab + SettingsPanel: hub records formatting, settings switches with
 * persistence, How to Play replay, Preview Tools (speed / simulate / new
 * game) and the disclaimer/version card.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import { SettingsPanel } from '../modals/SettingsPanel';
import { MoreTab } from '../tabs/MoreTab';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function recordsSave() {
  return makeSave(NOW, {
    economy: {
      lifetimeCoinsEarned: 1_234_567,
      relocationCount: 1,
      counters: { taps: 12_345, levelsBought: 678, adsWatched: 9, offlineHauls: 4 },
    },
    sprint: {
      wins: 2,
      stage: 3,
      bestScore: 98_765,
      winningDays: ['2026-01-10', '2026-01-11'],
    },
  });
}

function exactAria(label: string): HTMLElement {
  const el = document.querySelector(`[aria-label="${label}"]`);
  expect(el).not.toBeNull();
  return el as HTMLElement;
}

function renderMore(handle: TestStoreHandle) {
  handle.store.setTab('more');
  return renderWithStore(<MoreTab />, handle.store);
}

async function openPreviewTools(handle: TestStoreHandle) {
  renderMore(handle);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Preview Tools' }));
  return user;
}

describe('MoreTab records', () => {
  it('shows fixture records compactly with exact formatFull aria labels', () => {
    const handle = createTestStore({ save: recordsSave() });
    renderMore(handle);

    expect(screen.getByRole('heading', { name: 'Records' })).toBeTruthy();
    expect(exactAria('Lifetime coins: 1,234,567')).toHaveTextContent('1.23M');
    expect(exactAria('Lifetime taps: 12,345')).toHaveTextContent('12.3K');
    expect(exactAria('Levels bought: 678')).toHaveTextContent('678');
    expect(exactAria('Ads watched: 9')).toHaveTextContent('9');
    expect(exactAria('Offline hauls: 4')).toHaveTextContent('4');
    expect(exactAria('Sprint wins: 2')).toHaveTextContent('2');
    expect(exactAria('Sprint stage: 3')).toHaveTextContent('3');
    expect(exactAria('Sprint best score: 98,765')).toHaveTextContent('98.8K');
    expect(exactAria('Sprint winning days: 2')).toHaveTextContent('2');
    expect(exactAria('Relocations: 1')).toHaveTextContent('1');
    expect(screen.getByText('Amberfield')).toBeTruthy();
    expect(screen.getByText('Current city')).toBeTruthy();
    handle.store.dispose();
  });
});

describe('MoreTab actions', () => {
  it('replays onboarding from How to Play', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'How to Play' }));
    expect(handle.store.getSnapshot().runtime.modal).toEqual({
      kind: 'onboarding',
      replay: true,
    });
    handle.store.dispose();
  });

  it('sets sim speed in runtime only, leaving the save untouched', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const user = await openPreviewTools(handle);

    const beforeSave = handle.store.getSnapshot().save;
    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '×10' }));
    expect(handle.store.getSnapshot().runtime.simSpeed).toBe(10);
    expect(screen.getByRole('button', { name: '×10' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(handle.store.getSnapshot().save).toBe(beforeSave);

    await user.click(screen.getByRole('button', { name: '×100' }));
    expect(handle.store.getSnapshot().runtime.simSpeed).toBe(100);
    expect(handle.store.getSnapshot().save).toBe(beforeSave);
    handle.store.dispose();
  });

  it('opens the offline modal from Simulate 8h away', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const user = await openPreviewTools(handle);

    await user.click(screen.getByRole('button', { name: 'Simulate 8h away' }));
    const { runtime } = handle.store.getSnapshot();
    expect(runtime.pendingOffline?.kind).toBe('simulated');
    expect(runtime.modal?.kind).toBe('offline');
    handle.store.dispose();
  });

  it('opens the new-game confirmation without resetting progress', async () => {
    const handle = createTestStore({ save: recordsSave() });
    const user = await openPreviewTools(handle);

    const beforeSave = handle.store.getSnapshot().save;
    await user.click(screen.getByRole('button', { name: 'New Game…' }));
    expect(handle.store.getSnapshot().runtime.modal).toEqual({ kind: 'new-game' });
    expect(handle.store.getSnapshot().save.economy.lifetimeCoinsEarned).toBe(
      beforeSave.economy.lifetimeCoinsEarned,
    );
    expect(handle.store.getSnapshot().save.economy.relocationCount).toBe(1);
    expect(handle.store.getSnapshot().save.settings).toEqual(beforeSave.settings);
    handle.store.dispose();
  });

  it('labels Preview Tools as preview-only with the exact note and explanations', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await openPreviewTools(handle);

    const section = screen.getByRole('region', { name: /Preview Tools/ });
    expect(within(section).getByText('Preview only')).toBeTruthy();
    expect(
      within(section).getByText(
        'Preview tools do not represent real rewards or real ad behavior.',
      ),
    ).toBeTruthy();
    expect(section.textContent).toContain('main world only');
    expect(section.textContent).toContain('offline collect modal');
    expect(section.textContent).toContain('keeps settings');
    handle.store.dispose();
  });

  it('shows the exact disclaimer, Preview RP wording and version with no links', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);

    expect(
      screen.getByText(
        'Preview RP only — preview points with no cash value, no withdrawals, and no redemption. Reward ads are simulated previews; no real ad network is used.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText(/Preview RP/).length).toBeGreaterThan(0);
    expect(screen.getByText('v0.1.0')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    handle.store.dispose();
  });
});

describe('SettingsPanel', () => {
  it('flips each switch, updates the store and persists the write', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<SettingsPanel />, handle.store);
    const user = userEvent.setup();

    const sfx = screen.getByRole('switch', { name: 'Sound effects' });
    expect(sfx).toHaveAttribute('aria-checked', 'true');
    await user.click(sfx);
    expect(sfx).toHaveAttribute('aria-checked', 'false');
    expect(handle.store.getSnapshot().save.settings.sfx).toBe(false);
    expect(handle.memory?.writes.at(-1)?.settings.sfx).toBe(false);

    const music = screen.getByRole('switch', { name: 'Music' });
    expect(music).toHaveAttribute('aria-checked', 'true');
    await user.click(music);
    expect(music).toHaveAttribute('aria-checked', 'false');
    expect(handle.store.getSnapshot().save.settings.music).toBe(false);
    expect(handle.memory?.writes.at(-1)?.settings.music).toBe(false);

    const motion = screen.getByRole('switch', { name: 'Reduce motion' });
    expect(motion).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Calms stage animation and screen effects.')).toBeTruthy();
    await user.click(motion);
    expect(motion).toHaveAttribute('aria-checked', 'true');
    expect(handle.store.getSnapshot().save.settings.reduceMotion).toBe(true);
    expect(handle.memory?.writes.at(-1)?.settings.reduceMotion).toBe(true);
    handle.store.dispose();
  });

  it('embeds in More under the Settings sub-screen with the same switches', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Sound effects' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Music' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Reduce motion' })).toBeTruthy();
    handle.store.dispose();
  });
});

/**
 * Onboarding three-step flow: first-run (non-dismissible, Skip) and replay
 * (Close, read-only).
 */
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAtlas } from '../../art/atlas';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { Onboarding } from '../Onboarding';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

beforeEach(() => {
  // Keep PixelText on its real-text fallback path.
  loadAtlasMock.mockReturnValue(new Promise(() => undefined));
});

describe('Onboarding', () => {
  it('walks three steps with Back/Next and finishes on the final Next', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { onboarding: { completed: false } }),
    });
    renderWithStore(<Onboarding replay={false} />, handle.store);
    const user = userEvent.setup();

    expect(screen.getByText('Tap the market to earn coins.')).toBeTruthy();
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Buy upgrades and reach Lv 25 to unlock the next business.')).toBeTruthy();
    expect(screen.getByText('Step 2 of 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Relocate for permanent bonuses and try Hustle Sprint.')).toBeTruthy();
    expect(screen.getByText('Step 3 of 3')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    expect(handle.store.getSnapshot().save.onboarding.completed).toBe(true);
    handle.store.dispose();
  });

  it('first-run has Skip, no close control, and Skip completes onboarding', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { onboarding: { completed: false } }),
    });
    renderWithStore(<Onboarding replay={false} />, handle.store);
    expect(screen.queryByRole('button', { name: 'Close dialog' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(handle.store.getSnapshot().save.onboarding.completed).toBe(true);
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    handle.store.dispose();
  });

  it('replay has Close, focuses the heading, and does not change completion', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.replayOnboarding();
    });
    renderWithStore(<Onboarding replay />, handle.store);
    const heading = screen.getByRole('heading', { name: 'How to Play' });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    expect(handle.store.getSnapshot().save.onboarding.completed).toBe(true);
    handle.store.dispose();
  });
});

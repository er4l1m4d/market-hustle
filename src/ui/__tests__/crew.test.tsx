/**
 * CrewTab: Staff/Achievements segments, staff progress and set claims,
 * achievement groups/claims, and segment badge counts from the selector.
 */
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { ACHIEVEMENT_DEFS, STAFF_DEFS } from '../../game/config';
import { formatFull } from '../../game/format';
import { rpBalance } from '../../game/rp';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { clearAtlasHookCache } from '../kit/atlas';
import { CrewTab } from '../tabs/CrewTab';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function sprite(name: string): AtlasSprite {
  return { name, x: 0, y: 0, w: 16, h: 16, frames: 1, fps: 0 };
}

const COMMON_ATLAS: Atlas = (() => {
  const names = [
    'panel_9slice',
    'bar_frame',
    'bar_fill_green',
    'button_normal',
    'button_pressed',
    'button_disabled',
    'button_glow',
    'icon_crew',
    'tab_bg_on',
    'tab_bg_off',
    'tab_staff',
    'tab_staff_off',
    'tab_goals',
    'tab_goals_off',
    'staff_frame_common',
    'staff_frame_rare',
    'staff_frame_epic',
    ...STAFF_DEFS.flatMap((def) => [`staff_${def.id}`, `perk_${def.perk}`]),
  ];
  const sprites: Record<string, AtlasSprite> = Object.fromEntries(
    names.map((name) => [name, sprite(name)]),
  );
  return {
    image: { width: 64, height: 64 } as unknown as CanvasImageSource,
    sprites,
    json: { image: 'common.png', size: [64, 64], sprites: Object.values(sprites) },
  };
})();

async function flushAtlas(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  clearAtlasHookCache();
  loadAtlasMock.mockResolvedValue(COMMON_ATLAS);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    drawImage: () => undefined,
    fillRect: () => undefined,
    clearRect: () => undefined,
    setTransform: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
    save: () => undefined,
    restore: () => undefined,
  } as unknown as CanvasRenderingContext2D);
});

function staffCard(id: string): HTMLElement {
  const card = document.querySelector(`[data-staff="${id}"]`);
  expect(card).not.toBeNull();
  return card as HTMLElement;
}

function achievementCard(id: string): HTMLElement {
  const card = document.querySelector(`[data-achievement="${id}"]`);
  expect(card).not.toBeNull();
  return card as HTMLElement;
}

describe('CrewTab staff segment', () => {
  it('renders all six staff grouped by set with locked progress and perk text', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { counters: { taps: 5 } } }),
    });
    renderWithStore(<CrewTab />, handle.store);

    const ids = [...document.querySelectorAll('[data-staff]')].map((el) =>
      el.getAttribute('data-staff'),
    );
    expect(ids).toEqual(STAFF_DEFS.map((def) => def.id));

    expect(screen.getByRole('heading', { name: 'Street Crew' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Metro Ops' })).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: /Street Crew/ })).getByText('0/3'),
    ).toBeTruthy();

    const cashier = staffCard('cashier');
    expect(within(cashier).getByRole('heading', { name: 'Cashier' })).toBeTruthy();
    expect(cashier.textContent).toContain('Common');
    expect(cashier.textContent).toContain('Street Crew');
    expect(cashier.textContent).toContain('+5% coin income');
    expect(cashier.textContent).toContain('25 lifetime main-game taps');
    expect(cashier.textContent).toContain('5/25');
    expect(cashier.textContent).not.toContain('Unlocked');
    const bar = within(cashier).getByRole('progressbar', { name: /Cashier/ });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '25');
    expect(bar).toHaveAttribute('aria-valuenow', '5');
    expect(bar.getAttribute('aria-label')).toContain(formatFull(5));
    handle.store.dispose();
  });

  it('shows Unlocked and active perk text for an unlocked staff member', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { staff: { unlockedIds: ['cashier'] } }),
    });
    renderWithStore(<CrewTab />, handle.store);

    const cashier = staffCard('cashier');
    expect(within(cashier).getByText('Unlocked')).toBeTruthy();
    expect(cashier.textContent).toContain('Perk active');
    expect(cashier.textContent).toContain('+5% coin income');
    handle.store.dispose();
  });

  it('keeps the set bonus button disabled until all three staff are unlocked', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { staff: { unlockedIds: ['cashier', 'baker'] } }),
    });
    renderWithStore(<CrewTab />, handle.store);

    const street = screen.getByRole('region', { name: /Street Crew/ });
    expect(street.textContent).toContain('2/3');
    expect(street.textContent).toContain('+25 Preview RP set bonus');
    expect(
      within(street).getByRole('button', { name: 'Claim Street Crew set bonus' }),
    ).toBeDisabled();
    handle.store.dispose();
  });

  it('claims a completed staff set once for +25 RP and then shows it claimed', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
      }),
    });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();

    const street = screen.getByRole('region', { name: /Street Crew/ });
    await user.click(
      within(street).getByRole('button', { name: 'Claim Street Crew set bonus' }),
    );
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(25);
    expect(handle.store.getSnapshot().save.staff.claimedSetIds).toContain('street-crew');
    expect(within(street).getByText('Set bonus claimed')).toBeTruthy();
    expect(
      within(street).queryByRole('button', { name: 'Claim Street Crew set bonus' }),
    ).toBeNull();
    handle.store.dispose();
  });

  it('renders a composited staff card sprite per row and sprite-backed section tabs', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CrewTab />, handle.store);
    await flushAtlas();

    for (const def of STAFF_DEFS) {
      const card = staffCard(def.id);
      const canvas = card.querySelector('canvas[data-sprites]');
      expect(canvas).not.toBeNull();
      expect(canvas?.getAttribute('data-sprites')).toBe(
        `staff_frame_${def.rarity} staff_${def.id} perk_${def.perk}`,
      );
    }
    const heading = screen.getByRole('heading', { name: 'Crew' });
    expect(heading.querySelector('canvas[data-sprite="icon_crew"]')).not.toBeNull();
    expect(screen.getByRole('tablist', { name: 'Crew sections' })).toBeTruthy();
    const staffTab = screen.getByRole('tab', { name: /Staff/ });
    const achievementsTab = screen.getByRole('tab', { name: /Achievements/ });
    expect(staffTab).toHaveAttribute('id', 'crew-tab-staff');
    expect(achievementsTab).toHaveAttribute('id', 'crew-tab-achievements');
    expect(staffTab.querySelector('canvas[data-sprite="tab_staff"]')).not.toBeNull();
    expect(achievementsTab.querySelector('canvas[data-sprite="tab_goals_off"]')).not.toBeNull();
    const bar = within(staffCard('cashier')).getByRole('progressbar', { name: /Cashier/ });
    expect(bar).toHaveAttribute('data-kind', 'progress');
    handle.store.dispose();
  });
});

describe('CrewTab achievements segment', () => {
  it('renders all ten achievements in Sprint then Main game groups', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();

    await user.click(screen.getByRole('tab', { name: /Achievements/ }));
    expect(screen.getByRole('tab', { name: /Achievements/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    const ids = [...document.querySelectorAll('[data-achievement]')].map((el) =>
      el.getAttribute('data-achievement'),
    );
    expect(ids).toEqual(ACHIEVEMENT_DEFS.map((def) => def.id));
    expect(screen.getByRole('heading', { name: 'Sprint' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Main game' })).toBeTruthy();

    const badge = achievementCard('hustle-badge');
    expect(within(badge).getByRole('heading', { name: 'Hustle Badge' })).toBeTruthy();
    expect(badge.textContent).toContain('Win a Hustle Sprint on 5 unique local days');
    expect(badge.textContent).toContain('+50 Preview RP');
    expect(badge.textContent).toContain('After claiming: +5% tap power');
    const bar = within(badge).getByRole('progressbar', { name: /Hustle Badge/ });
    expect(bar).toHaveAttribute('aria-valuemax', '5');
    expect(bar).toHaveAttribute('aria-valuenow', '0');
    handle.store.dispose();
  });

  it('claims a ready achievement once and updates the segment badge', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { sprint: { wins: 1 } }),
    });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();

    const achievementsTab = screen.getByRole('tab', { name: /Achievements/ });
    expect(achievementsTab.textContent).toContain('1');

    await user.click(achievementsTab);
    const firstWin = achievementCard('sprint-first-win');
    expect(firstWin.textContent).toContain('+20 Preview RP');
    await user.click(
      within(firstWin).getByRole('button', { name: 'Claim First Win achievement' }),
    );
    expect(rpBalance(handle.store.getSnapshot().save)).toBe(20);
    expect(within(firstWin).getByText('Claimed')).toBeTruthy();
    expect(
      within(firstWin).queryByRole('button', { name: 'Claim First Win achievement' }),
    ).toBeNull();
    expect(screen.getByRole('tab', { name: /Achievements/ }).textContent).not.toContain('1');
    handle.store.dispose();
  });

  it('shows Claimed with no claim button for an already-claimed achievement', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        sprint: { wins: 1 },
        achievements: { claimedIds: ['sprint-first-win'] },
      }),
    });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Achievements/ }));

    const firstWin = achievementCard('sprint-first-win');
    expect(within(firstWin).getByText('Claimed')).toBeTruthy();
    expect(
      within(firstWin).queryByRole('button', { name: 'Claim First Win achievement' }),
    ).toBeNull();
    handle.store.dispose();
  });
});

describe('CrewTab segment badges', () => {
  it('shows sets count on Staff and achievements count on Achievements, and switches segments', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
        sprint: { wins: 1 },
      }),
    });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();

    expect(screen.getByRole('tab', { name: /Staff/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Staff/ }).textContent).toContain('1');
    expect(screen.getByRole('tab', { name: /Achievements/ }).textContent).toContain('1');

    await user.click(screen.getByRole('tab', { name: /Achievements/ }));
    expect(screen.getByRole('tab', { name: /Staff/ })).toHaveAttribute('aria-selected', 'false');
    await user.click(screen.getByRole('tab', { name: /Staff/ }));
    expect(screen.getByRole('tab', { name: /Staff/ })).toHaveAttribute('aria-selected', 'true');
    expect(staffCard('inventor').textContent).toContain('Inventor');
    handle.store.dispose();
  });

  it('moves focus and selection with arrow, Home and End keys in the Crew tablist', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CrewTab />, handle.store);
    const user = userEvent.setup();
    const staffTab = screen.getByRole('tab', { name: /Staff/ });
    staffTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(handle.store.getSnapshot().runtime.crewSegment).toBe('achievements');
    expect(screen.getByRole('tab', { name: /Achievements/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Achievements/ }));
    await user.keyboard('{Home}');
    expect(handle.store.getSnapshot().runtime.crewSegment).toBe('staff');
    expect(document.activeElement).toBe(staffTab);
    await user.keyboard('{End}');
    expect(handle.store.getSnapshot().runtime.crewSegment).toBe('achievements');
    await user.keyboard('{ArrowLeft}');
    expect(handle.store.getSnapshot().runtime.crewSegment).toBe('staff');
    handle.store.dispose();
  });
});

/**
 * UpgradesTab: shared buy mode, locked/affordable/max states, buying and the
 * one-time unlock hint.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { CITY_DEFS } from '../../game/config';
import { nextLevelCost } from '../../game/economy';
import { formatFull } from '../../game/format';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { buildingSpriteName, businessIconName, tierBadgeName } from '../businessArt';
import { clearAtlasHookCache } from '../kit/atlas';
import { UpgradesTab } from '../tabs/UpgradesTab';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function sprite(name: string): AtlasSprite {
  return { name, x: 0, y: 0, w: 16, h: 16, frames: 1, fps: 0 };
}

const CITY_ATLAS: Atlas = (() => {
  const names = CITY_DEFS.flatMap((city) =>
    city.businessIds.flatMap((id) => [
      `${id}_icon`,
      `${id}_idle`,
      `${id}_flash`,
      `${id}_locked`,
    ]),
  );
  const kitNames = [
    'panel_9slice',
    'button_normal',
    'button_pressed',
    'button_disabled',
    'button_glow',
    'coin',
    'badge_stall',
    'badge_shop',
    'badge_cafe',
    'badge_workshop',
    'badge_warehouse',
    'badge_hq',
    'bar_frame',
    'bar_fill_green',
    'levelup',
  ];
  const sprites: Record<string, AtlasSprite> = Object.fromEntries(
    [...names, ...kitNames].map((name) => [name, sprite(name)]),
  );
  return {
    image: { width: 128, height: 128 } as unknown as CanvasImageSource,
    sprites,
    json: { image: 'city.png', size: [128, 128], sprites: Object.values(sprites) },
  };
})();

beforeEach(() => {
  clearAtlasHookCache();
  loadAtlasMock.mockImplementation(() => Promise.resolve(CITY_ATLAS));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    drawImage: () => undefined,
    fillRect: () => undefined,
    clearRect: () => undefined,
    setTransform: () => undefined,
    save: () => undefined,
    restore: () => undefined,
  } as unknown as CanvasRenderingContext2D);
});

describe('UpgradesTab', () => {
  it('applies the shared buy mode to every card', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 1_000_000, levels: [30, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    const user = userEvent.setup();

    const group = screen.getByRole('group', { name: 'Buy amount' });
    expect(group).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '×10' }));
    expect(screen.getByRole('button', { name: '×10' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Buy Street Stand ×10/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Buy Corner Shop ×10/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Max' }));
    expect(screen.getByRole('button', { name: /Buy Street Stand Max/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '×100' }));
    expect(screen.getByRole('button', { name: /Buy Street Stand ×100/ })).toBeTruthy();
    handle.store.dispose();
  });

  it('disables locked tiers with the Lv 25 condition of the previous business', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 1_000_000, levels: [10, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    const locked = screen.getByRole('button', { name: /Buy Corner Shop/ });
    expect(locked).toBeDisabled();
    expect(screen.getByText('Street Stand Lv 10/25')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: /Corner Shop unlock progress/ })).toHaveAttribute(
      'aria-valuenow',
      '10',
    );
    expect(screen.getByRole('progressbar', { name: /Corner Shop unlock progress/ })).toHaveAttribute(
      'aria-valuemax',
      '25',
    );
    // Lv 0 tiers must not claim a next-level income they do not have.
    const cornerCard = screen.getByRole('article', { name: 'Corner Shop' });
    expect(cornerCard.textContent).toContain('No income yet');
    expect(cornerCard.textContent).not.toContain('at next level');
    handle.store.dispose();
  });

  it('enables affordable x1 and disables unaffordable x10', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 100, levels: [0, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    expect(screen.getByRole('button', { name: /Buy Street Stand ×1/ })).toBeEnabled();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '×10' }));
    expect(screen.getByRole('button', { name: /Buy Street Stand ×10/ })).toBeDisabled();
    handle.store.dispose();
  });

  it('shows the Max level count and disables Max at zero affordable levels', async () => {
    const broke = createTestStore({
      save: makeSave(NOW, { economy: { coins: 0, levels: [0, 0, 0, 0, 0, 0] } }),
    });
    const first = renderWithStore(<UpgradesTab />, broke.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Max' }));
    const maxButton = screen.getByRole('button', { name: /Buy Street Stand Max/ });
    expect(maxButton).toBeDisabled();
    expect(maxButton.textContent).toContain('+0 Lv');
    first.unmount();
    broke.store.dispose();

    const rich = createTestStore({
      save: makeSave(NOW, { economy: { coins: 100, levels: [0, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, rich.store);
    await user.click(screen.getByRole('button', { name: 'Max' }));
    const richMax = screen.getByRole('button', { name: /Buy Street Stand Max/ });
    expect(richMax).toBeEnabled();
    expect(richMax.textContent).toMatch(/\+\d+ Lv/);
    rich.store.dispose();
  });

  it('buying updates coins and level in the store', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 100, levels: [0, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Buy Street Stand ×1/ }));
    const save = handle.store.getSnapshot().save;
    expect(save.economy.levels[0]).toBe(1);
    expect(save.economy.coins).toBeCloseTo(90);
    expect(screen.getByText('Lv 1')).toBeTruthy();
    handle.store.dispose();
  });

  it('shows exact full cost in the buy button accessible name', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 10_000, levels: [5, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    const expected = formatFull(nextLevelCost(handle.store.getSnapshot().save, 0));
    const button = screen.getByRole('button', { name: new RegExp(`for ${expected.replace(',', '\\,')} coins`) });
    expect(button).toBeTruthy();
    expect(screen.getByText('Next ×2 at Lv 25 — 20 levels')).toBeTruthy();
    handle.store.dispose();
  });

  it('shows the unlock hint after the first purchase and persists dismissal', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 100, levels: [0, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    expect(screen.queryByText('Reach Lv 25 to unlock the next business')).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Buy Street Stand ×1/ }));
    expect(screen.getByText('Reach Lv 25 to unlock the next business')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Dismiss unlock hint/ }));
    expect(handle.store.getSnapshot().save.onboarding.tipsSeen).toContain('unlock-hint');
    expect(screen.queryByText('Reach Lv 25 to unlock the next business')).toBeNull();
    handle.store.dispose();
  });

  it('renders all six businesses in tier order with income and milestone text', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 100, levels: [3, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    for (const name of CITY_DEFS[0].businessNames) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.getByText('Street Stand')).toBeTruthy();
    expect(screen.getByText('Lv 3')).toBeTruthy();
    expect(screen.getByText(/1\.5\/s/)).toBeTruthy();
    handle.store.dispose();
  });

  it('renders building, icon and tier badge sprites for each tier', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { levels: [3, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<UpgradesTab />, handle.store);
    const stand = screen.getByRole('article', { name: 'Street Stand' });
    const shop = screen.getByRole('article', { name: 'Corner Shop' });
    await waitFor(() => {
      expect(stand.querySelector('canvas[data-sprite="street_stand_idle"]')).toHaveAttribute(
        'data-atlas',
        'brightport',
      );
      expect(stand.querySelector('canvas[data-sprite="street_stand_icon"]')).not.toBeNull();
      expect(stand.querySelector('canvas[data-sprite="badge_stall"]')).not.toBeNull();
      expect(shop.querySelector('canvas[data-sprite="corner_shop_locked"]')).not.toBeNull();
      expect(shop.querySelector('canvas[data-sprite="corner_shop_icon"]')).not.toBeNull();
      expect(shop.querySelector('canvas[data-sprite="badge_shop"]')).not.toBeNull();
    });
    const buy = screen.getByRole('button', { name: /Buy Street Stand ×1/ });
    expect(buy.querySelector('canvas[data-sprite="coin"]')).not.toBeNull();
    handle.store.dispose();
  });

  it('draws every building, icon and badge sprite in every city', async () => {
    for (let relocationCount = 0; relocationCount < CITY_DEFS.length; relocationCount += 1) {
      const city = CITY_DEFS[relocationCount];
      if (city === undefined) throw new Error(`Missing city at ${String(relocationCount)}`);
      const handle = createTestStore({
        save: makeSave(NOW, { economy: { relocationCount } }),
      });
      const view = renderWithStore(<UpgradesTab />, handle.store);
      await waitFor(() => {
        city.businessNames.forEach((name, tier) => {
          const businessId = city.businessIds[tier];
          if (businessId === undefined) throw new Error(`Missing business id for ${name}`);
          const article = screen.getByRole('article', { name });
          const state = tier === 0 ? 'idle' : 'locked';
          expect(
            article.querySelector(`canvas[data-sprite="${buildingSpriteName(businessId, state)}"]`),
          ).toHaveAttribute('data-atlas', city.atlasKey);
          expect(
            article.querySelector(`canvas[data-sprite="${businessIconName(businessId)}"]`),
          ).not.toBeNull();
          expect(
            article.querySelector(`canvas[data-sprite="${tierBadgeName(tier)}"]`),
          ).not.toBeNull();
        });
      });
      view.unmount();
      handle.store.dispose();
    }
  });
});

/**
 * Rankings screen: season and Sprint boards, podium, standings, ties,
 * loading/error/retry, provider refresh on save changes, consistency with the
 * Seasons rank line, focus management and hub navigation.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { formatFull } from '../../game/format';
import { rankForSeason } from '../../game/ranking';
import {
  createSeasonState,
  elapsedSeasonFraction,
  seasonNumber,
} from '../../game/season';
import { createLocalRankingProvider } from '../../platform/localProviders';
import type {
  RankingBoards,
  RankingProvider,
} from '../../platform/providers';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import { clearAtlasHookCache } from '../kit/atlas';
import { GameDataProvider } from '../providers';
import { MoreTab } from '../tabs/MoreTab';
import { RankingsScreen } from '../tabs/RankingsScreen';
import { SeasonScreen } from '../tabs/SeasonScreen';
import { ToastViewport } from '../ToastViewport';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const fixedNow = (): number => NOW;
const localRanking = createLocalRankingProvider();

function makeAtlas(): Atlas {
  const sprites: Record<string, AtlasSprite> = {};
  let slot = 0;
  const add = (name: string, w: number, h: number, frames = 1): void => {
    sprites[name] = { name, x: slot * 160, y: 0, w, h, frames, fps: 0 };
    slot += 1;
  };
  add('panel_9slice', 24, 24);
  add('toast_9slice', 24, 24);
  add('toast_ok', 16, 16);
  add('toast_warn', 16, 16);
  add('bar_frame', 16, 8);
  add('bar_fill_green', 8, 8);
  add('bar_fill_blue', 8, 8);
  add('bar_fill_ember', 8, 8);
  add('button_normal', 48, 16);
  add('button_pressed', 48, 16);
  add('button_disabled', 48, 16);
  add('button_glow', 48, 16);
  add('season_banner', 128, 32);
  add('chest_closed', 24, 24);
  add('chest_open', 24, 24);
  add('icon_wallet', 24, 24);
  add('trophy', 24, 24, 2);
  add('podium', 64, 28);
  add('rank_1', 16, 16);
  add('rank_2', 16, 16);
  add('rank_3', 16, 16);
  add('toggle_on', 24, 16);
  add('toggle_off', 24, 16);
  add('btn_close', 16, 16);
  add('story_empty_pocket', 32, 32);
  add('cap_meter', 80, 16, 9);
  add('cap_full_pulse', 80, 16, 2);
  add('timer_ring', 16, 16);
  add('wait_pips', 14, 4);
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    add(`font_${char}`, 5, 7);
  }
  add('font_dot', 5, 7);
  add('font_comma', 5, 7);
  add('font_plus', 5, 7);
  add('font_colon', 5, 7);
  return {
    image: { width: slot * 160, height: 128 } as unknown as CanvasImageSource,
    sprites,
    json: {
      image: 'test-atlas.png',
      size: [slot * 160, 128],
      sprites: Object.values(sprites),
    },
  };
}

const ATLAS = makeAtlas();

class RecordingContext {
  imageSmoothingEnabled = true;
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  globalAlpha = 1;

  save(): void {
    return undefined;
  }

  restore(): void {
    return undefined;
  }

  translate(): void {
    return undefined;
  }

  scale(): void {
    return undefined;
  }

  setTransform(): void {
    return undefined;
  }

  clearRect(): void {
    return undefined;
  }

  fillRect(): void {
    return undefined;
  }

  drawImage(): void {
    return undefined;
  }
}

let contexts = new WeakMap<HTMLCanvasElement, RecordingContext>();
const handles: TestStoreHandle[] = [];

function track(handle: TestStoreHandle): TestStoreHandle {
  handles.push(handle);
  return handle;
}

function renderRankings(handle: TestStoreHandle, provider?: RankingProvider): void {
  handle.store.setTab('more');
  const dataProps = provider === undefined ? {} : { ranking: provider };
  renderWithStore(
    <GameDataProvider now={fixedNow} {...dataProps}>
      <MoreTab />
      <ToastViewport />
    </GameDataProvider>,
    handle.store,
  );
}

function requireElement<T>(value: T | undefined | null, label: string): T {
  if (value === undefined || value === null) throw new Error(`Missing ${label}`);
  return value;
}

function createDeferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  clearAtlasHookCache();
  contexts = new WeakMap();
  loadAtlasMock.mockImplementation(() => Promise.resolve(ATLAS));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ): RenderingContext | null {
    if (contextId !== '2d') return null;
    let context = contexts.get(this);
    if (!context) {
      context = new RecordingContext();
      contexts.set(this, context);
    }
    return context as unknown as RenderingContext;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class implements ResizeObserver {
      private readonly callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe(): void {
        this.callback(
          [{ contentRect: { width: 320, height: 120 } } as unknown as ResizeObserverEntry],
          this,
        );
      }
      unobserve(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
});

afterEach(() => {
  for (const handle of handles.splice(0)) handle.store.dispose();
  vi.unstubAllGlobals();
});

describe('Rankings screen', () => {
  it('shows loading, then both boards with standings, player rows and podiums for a fresh save', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    renderRankings(handle);

    fireEvent.click(screen.getByRole('button', { name: 'Rankings' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('rankings');
    expect(screen.getByRole('status')).toHaveTextContent('Loading rankings…');
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();

    const heading = await screen.findByRole('heading', { name: 'Rankings' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });

    const seasonHeading = await screen.findByRole('heading', { name: 'This Season' });
    expect(seasonHeading).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Sprint Best' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();

    const expected = await localRanking.getRankings(handle.store.getSnapshot().save, NOW);
    expect(expected.season.entries).toHaveLength(10);
    expect(expected.sprint.entries).toHaveLength(9);

    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    expect(within(seasonSection).getByText('Season 1 · 10 hustlers')).toBeTruthy();
    expect(within(seasonSection).getByText('Your rank: #10')).toBeTruthy();

    const sprintSection = screen.getByRole('region', { name: 'Sprint Best' });
    expect(within(sprintSection).getByText('All-time best Sprint scores')).toBeTruthy();
    expect(within(sprintSection).getByText('Your rank: #9')).toBeTruthy();

    const seasonList = within(seasonSection).getByRole('list', {
      name: 'This Season standings',
    });
    const seasonItems = within(seasonList).getAllByRole('listitem');
    expect(seasonItems).toHaveLength(10);
    expect(seasonItems.map((item) => item.getAttribute('data-testid'))).toEqual(
      expected.season.entries.map((entry) => `rank-row-${entry.id}`),
    );

    const seasonPlayerRow = within(seasonList).getByTestId('rank-row-player');
    expect(seasonItems[seasonItems.length - 1]).toBe(seasonPlayerRow);
    expect(seasonPlayerRow).toHaveAttribute('aria-current', 'true');
    expect(seasonPlayerRow).toHaveClass('rank-row', 'rank-row-player');
    expect(within(seasonPlayerRow).getAllByText('You').length).toBeGreaterThan(0);
    expect(requireElement(seasonPlayerRow.querySelector('.rank-you'), 'season You tag')).toHaveTextContent(
      'You',
    );
    expect(seasonPlayerRow.querySelector('canvas[data-sprite="rank_1"]')).toBeNull();
    const lastSeasonEntry = requireElement(expected.season.entries.at(-1), 'last season entry');
    expect(within(seasonPlayerRow).getByText(formatFull(lastSeasonEntry.score))).toBeTruthy();

    const sprintList = within(sprintSection).getByRole('list', {
      name: 'Sprint Best standings',
    });
    const sprintItems = within(sprintList).getAllByRole('listitem');
    expect(sprintItems).toHaveLength(9);
    expect(sprintItems.map((item) => item.getAttribute('data-testid'))).toEqual(
      expected.sprint.entries.map((entry) => `rank-row-${entry.id}`),
    );
    const sprintPlayerRow = within(sprintList).getByTestId('rank-row-player');
    expect(sprintItems[sprintItems.length - 1]).toBe(sprintPlayerRow);
    expect(sprintPlayerRow).toHaveAttribute('aria-current', 'true');
    expect(sprintPlayerRow).toHaveClass('rank-row', 'rank-row-player');
    expect(within(sprintPlayerRow).getAllByText('You').length).toBeGreaterThan(0);
    expect(requireElement(sprintPlayerRow.querySelector('.rank-you'), 'sprint You tag')).toHaveTextContent(
      'You',
    );

    const seasonPodium = screen.getByRole('group', { name: 'This Season top three' });
    const sprintPodium = screen.getByRole('group', { name: 'Sprint Best top three' });
    expect(within(seasonPodium).getAllByRole('listitem')).toHaveLength(3);
    expect(within(sprintPodium).getAllByRole('listitem')).toHaveLength(3);
    expect(seasonPodium.querySelector('[data-player="true"]')).toBeNull();
    expect(sprintPodium.querySelector('[data-player="true"]')).toBeNull();

    for (const [group, entries] of [
      [seasonPodium, expected.season.entries],
      [sprintPodium, expected.sprint.entries],
    ] as const) {
      for (const sprite of ['podium', 'rank_1', 'rank_2', 'rank_3', 'trophy']) {
        await waitFor(() => {
          expect(group.querySelectorAll(`canvas[data-sprite="${sprite}"]`)).toHaveLength(1);
        });
      }
      const podiumItems = within(group).getAllByRole('listitem');
      podiumItems.forEach((item, index) => {
        const entry = requireElement(entries[index], `podium entry ${String(index)}`);
        expect(within(item).getByText(entry.name)).toBeTruthy();
        expect(within(item).getByText(formatFull(entry.score))).toBeTruthy();
        expect(item.querySelector(`canvas[data-sprite="rank_${String(index + 1)}"]`)).not.toBeNull();
        if (index === 0) {
          expect(item.querySelector('canvas[data-sprite="trophy"]')).not.toBeNull();
        } else {
          expect(item.querySelector('canvas[data-sprite="trophy"]')).toBeNull();
        }
      });
    }
  });

  it('puts the player first in both standings and inside both podiums when dominant', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: { ...createSeasonState(0), points: 100000 },
          sprint: { bestScore: 50000 },
        }),
        now: NOW,
      }),
    );
    renderRankings(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    await screen.findByRole('heading', { name: 'This Season' });

    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    const sprintSection = screen.getByRole('region', { name: 'Sprint Best' });
    expect(within(seasonSection).getByText('Your rank: #1')).toBeTruthy();
    expect(within(sprintSection).getByText('Your rank: #1')).toBeTruthy();

    const seasonList = within(seasonSection).getByRole('list', {
      name: 'This Season standings',
    });
    const sprintList = within(sprintSection).getByRole('list', {
      name: 'Sprint Best standings',
    });

    const seasonItems = within(seasonList).getAllByRole('listitem');
    const sprintItems = within(sprintList).getAllByRole('listitem');
    expect(seasonItems).toHaveLength(10);
    expect(sprintItems).toHaveLength(9);
    const seasonFirst = requireElement(seasonItems[0], 'first season row');
    const sprintFirst = requireElement(sprintItems[0], 'first sprint row');
    expect(seasonFirst).toBe(within(seasonList).getByTestId('rank-row-player'));
    expect(sprintFirst).toBe(within(sprintList).getByTestId('rank-row-player'));
    expect(seasonFirst).toHaveAttribute('aria-current', 'true');
    expect(sprintFirst).toHaveAttribute('aria-current', 'true');

    for (const items of [seasonItems, sprintItems]) {
      const topThree = items.slice(0, 3);
      const rest = items.slice(3);
      topThree.forEach((item, index) => {
        expect(
          item.querySelector(`canvas[data-sprite="rank_${String(index + 1)}"]`),
        ).not.toBeNull();
      });
      for (const item of rest) {
        expect(item.querySelector('canvas[data-sprite^="rank_"]')).toBeNull();
      }
    }

    const seasonPodium = screen.getByRole('group', { name: 'This Season top three' });
    const sprintPodium = screen.getByRole('group', { name: 'Sprint Best top three' });
    const seasonPodiumFirst = requireElement(
      within(seasonPodium).getAllByRole('listitem')[0],
      'season podium first',
    );
    const sprintPodiumFirst = requireElement(
      within(sprintPodium).getAllByRole('listitem')[0],
      'sprint podium first',
    );
    for (const item of [seasonPodiumFirst, sprintPodiumFirst]) {
      expect(item).toHaveAttribute('data-player', 'true');
      expect(item).toHaveClass('rank-player');
      expect(within(item).getAllByText('You').length).toBeGreaterThan(0);
      expect(item.querySelector('canvas[data-sprite="rank_1"]')).not.toBeNull();
      expect(item.querySelector('canvas[data-sprite="trophy"]')).not.toBeNull();
    }
    expect(within(seasonPodiumFirst).getByText(formatFull(100000))).toBeTruthy();
    expect(within(sprintPodiumFirst).getByText(formatFull(50000))).toBeTruthy();
    expect(seasonPodium.querySelectorAll('[data-player="true"]')).toHaveLength(1);
    expect(sprintPodium.querySelectorAll('[data-player="true"]')).toHaveLength(1);
  });

  it('keeps tied rivals ahead of the player and marks only the player row current', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, { sprint: { bestScore: 6500 } }),
        now: NOW,
      }),
    );
    renderRankings(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    await screen.findByRole('heading', { name: 'This Season' });

    const sprintSection = screen.getByRole('region', { name: 'Sprint Best' });
    expect(within(sprintSection).getByText('Your rank: #3')).toBeTruthy();
    const sprintList = within(sprintSection).getByRole('list', {
      name: 'Sprint Best standings',
    });
    const items = within(sprintList).getAllByRole('listitem');
    expect(items).toHaveLength(9);
    const playerRow = within(sprintList).getByTestId('rank-row-player');
    const playerIndex = items.indexOf(playerRow);
    expect(playerIndex).toBe(2);
    const before = requireElement(items[playerIndex - 1], 'row before player');
    expect(before).toHaveTextContent('Quick Quill');
    expect(within(before).getByText(formatFull(6500))).toBeTruthy();
    expect(playerRow).toHaveAttribute('aria-current', 'true');
    expect(sprintList.querySelectorAll('[aria-current="true"]')).toHaveLength(1);

    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    const seasonList = within(seasonSection).getByRole('list', {
      name: 'This Season standings',
    });
    expect(seasonList.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    expect(within(seasonList).getByTestId('rank-row-player')).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  it('reruns the provider when season points change and keeps focus on later refreshes', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: {
            ...createSeasonState(0),
            points: 50,
            counters: { dailyGoals: 5 },
          },
        }),
        now: NOW,
      }),
    );
    renderRankings(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    const rankingsHeading = await screen.findByRole('heading', { name: 'Rankings' });
    await screen.findByRole('heading', { name: 'This Season' });
    await waitFor(() => {
      expect(document.activeElement).toBe(rankingsHeading);
    });

    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    expect(within(seasonSection).getByText('Your rank: #10')).toBeTruthy();
    const initialList = within(seasonSection).getByRole('list', {
      name: 'This Season standings',
    });
    const initialItems = within(initialList).getAllByRole('listitem');
    expect(initialItems[initialItems.length - 1]).toBe(
      within(initialList).getByTestId('rank-row-player'),
    );

    const backButton = screen.getByRole('button', { name: 'Back' });
    backButton.focus();
    expect(document.activeElement).toBe(backButton);

    act(() => {
      handle.store.claimSeasonGoal('daily_goals', NOW);
    });
    expect(handle.store.getSnapshot().save.season.points).toBe(75);

    await waitFor(() => {
      expect(
        within(screen.getByRole('region', { name: 'This Season' })).getByText(
          'Your rank: #9',
        ),
      ).toBeTruthy();
    });
    const refreshedSection = screen.getByRole('region', { name: 'This Season' });
    const refreshedList = within(refreshedSection).getByRole('list', {
      name: 'This Season standings',
    });
    const refreshedItems = within(refreshedList).getAllByRole('listitem');
    expect(refreshedItems[8]).toBe(within(refreshedList).getByTestId('rank-row-player'));
    expect(refreshedItems).toHaveLength(10);
    expect(document.activeElement).toBe(backButton);
  });

  it('shows an error alert with Retry and recovers into the boards', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    let fail = true;
    const fakeRanking: RankingProvider = {
      getRankings(save, nowMs) {
        if (fail) return Promise.reject(new Error('offline'));
        return localRanking.getRankings(save, nowMs);
      },
    };
    renderWithStore(
      <GameDataProvider ranking={fakeRanking} now={fixedNow}>
        <RankingsScreen />
      </GameDataProvider>,
      handle.store,
    );
    const user = userEvent.setup();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('offline');
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'This Season' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Sprint Best' })).toBeNull();

    fail = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    await screen.findByRole('heading', { name: 'This Season' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Sprint Best' })).toBeTruthy();
    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    expect(within(seasonSection).getByText('Your rank: #10')).toBeTruthy();

    const rankingsHeading = screen.getByRole('heading', { name: 'Rankings' });
    await waitFor(() => {
      expect(document.activeElement).toBe(rankingsHeading);
    });
  });

  it('stays loading until a manually resolved provider responds, including after Back', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    const deferred = createDeferred<RankingBoards>();
    const fakeRanking: RankingProvider = {
      getRankings: () => deferred.promise,
    };
    renderRankings(handle, fakeRanking);
    const user = userEvent.setup();

    fireEvent.click(screen.getByRole('button', { name: 'Rankings' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading rankings…');
    expect(screen.queryByRole('heading', { name: 'This Season' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading rankings…');

    const boards = await localRanking.getRankings(handle.store.getSnapshot().save, NOW);
    await act(async () => {
      deferred.resolve(boards);
      await Promise.resolve();
    });

    await screen.findByRole('heading', { name: 'This Season' });
    expect(screen.queryByRole('status')).toBeNull();
    const rankingsHeading = screen.getByRole('heading', { name: 'Rankings' });
    await waitFor(() => {
      expect(document.activeElement).toBe(rankingsHeading);
    });
    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    expect(within(seasonSection).getByText('Your rank: #10')).toBeTruthy();
  });

  it('matches the Seasons rank line for the same save', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: { ...createSeasonState(0), points: 400 },
        }),
        now: NOW,
      }),
    );
    const expectedRank = rankForSeason(400, 0, elapsedSeasonFraction(NOW, 0));

    const seasonView = renderWithStore(
      <GameDataProvider now={fixedNow}>
        <SeasonScreen />
      </GameDataProvider>,
      handle.store,
    );
    await screen.findByRole('heading', { name: 'Season 1' });
    expect(
      screen.getByText(`Rank #${String(expectedRank)} this season`),
    ).toBeTruthy();
    seasonView.unmount();

    renderWithStore(
      <GameDataProvider now={fixedNow}>
        <RankingsScreen />
      </GameDataProvider>,
      handle.store,
    );
    await screen.findByRole('heading', { name: 'This Season' });
    const seasonSection = screen.getByRole('region', { name: 'This Season' });
    expect(
      within(seasonSection).getByText(`Your rank: #${String(expectedRank)}`),
    ).toBeTruthy();
    expect(
      within(seasonSection).getByText(`Season ${String(seasonNumber(0))} · 10 hustlers`),
    ).toBeTruthy();
  });

  it('returns to the hub on Back and Escape and focuses the heading on open', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    renderRankings(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    const heading = await screen.findByRole('heading', { name: 'Rankings' });
    await screen.findByRole('heading', { name: 'This Season' });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rankings' }));

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    const reopenedHeading = await screen.findByRole('heading', { name: 'Rankings' });
    await screen.findByRole('heading', { name: 'This Season' });
    await waitFor(() => {
      expect(document.activeElement).toBe(reopenedHeading);
    });
    act(() => {
      handle.store.handleEscape(NOW);
    });
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rankings' }));
  });
});

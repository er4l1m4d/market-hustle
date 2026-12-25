/**
 * Season and ranking data layer: local offline adapters, the React data hooks
 * (loading/ready/error/reload), fallback messages, and the provider-less
 * default path.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rankForSeason, seasonBoard, sprintBoard } from '../../game/ranking';
import {
  elapsedSeasonFraction,
  SEASON_DURATION_MS,
  seasonEndMs,
  seasonGoalProgress,
  seasonStartMs,
  seasonTierProgress,
} from '../../game/season';
import type { SaveV1 } from '../../game/types';
import { createLocalSeasonProvider } from '../../platform/localProviders';
import type {
  RankingBoards,
  RankingProvider,
  SeasonOverview,
  SeasonProvider,
} from '../../platform/providers';
import type { GameStore } from '../../store/gameStore';
import { GameStoreContext } from '../../store/useGame';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { GameDataProvider, useRankingBoards, useSeasonOverview } from '../providers';

const IDX = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = seasonStartMs(IDX) + 5 * DAY_MS;

const stores: GameStore[] = [];

afterEach(() => {
  for (const store of stores) store.dispose();
  stores.length = 0;
  vi.restoreAllMocks();
});

function seasonSave(): SaveV1 {
  return makeSave(NOW, {
    season: {
      seasonIndex: IDX,
      points: 130,
      claimedGoalIds: ['achievements'],
      claimedTierIds: ['tier_20', 'tier_50'],
      counters: { dailyGoals: 5, sprintRounds: 2, achievements: 2, relocations: 0 },
      history: [
        { seasonIndex: 0, points: 120, rank: 2, rewardRp: 60 },
        { seasonIndex: 1, points: 300, rank: 1, rewardRp: 100 },
      ],
    },
    sprint: { bestScore: 5000 },
  });
}

function mount(ui: ReactElement, save: SaveV1 = seasonSave()): ReturnType<typeof createTestStore> {
  const handle = createTestStore({ save, now: NOW });
  stores.push(handle.store);
  renderWithStore(ui, handle.store);
  return handle;
}

function readData(testId: string): unknown {
  const text = screen.getByTestId(testId).textContent;
  if (text === 'null') throw new Error(`${testId} has no data`);
  return JSON.parse(text) as unknown;
}

function createDeferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function SeasonProbe(): ReactElement {
  const overview = useSeasonOverview();
  return (
    <section aria-label="Season probe">
      <span data-testid="season-status">{overview.status}</span>
      <span data-testid="season-error">{overview.error ?? ''}</span>
      <span data-testid="season-data">
        {overview.data === null ? 'null' : JSON.stringify(overview.data)}
      </span>
      <button type="button" onClick={overview.reload}>
        Reload season
      </button>
    </section>
  );
}

function RankingProbe(): ReactElement {
  const rankings = useRankingBoards();
  return (
    <section aria-label="Ranking probe">
      <span data-testid="ranking-status">{rankings.status}</span>
      <span data-testid="ranking-error">{rankings.error ?? ''}</span>
      <span data-testid="ranking-data">
        {rankings.data === null ? 'null' : JSON.stringify(rankings.data)}
      </span>
      <button type="button" onClick={rankings.reload}>
        Reload rankings
      </button>
    </section>
  );
}

describe('local season adapter via hook', () => {
  it('builds the overview from the stored season index and pure season modules', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const handle = mount(<SeasonProbe />);
    const storedSave = handle.store.getSnapshot().save;

    expect(screen.getByTestId('season-status')).toHaveTextContent('loading');
    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
    });

    const overview = readData('season-data') as SeasonOverview;
    const idx = storedSave.season.seasonIndex;
    const elapsed = elapsedSeasonFraction(NOW, idx);

    expect(idx).toBe(IDX);
    expect(overview.seasonIndex).toBe(idx);
    expect(overview.seasonNumber).toBe(idx + 1);
    expect(overview.points).toBe(storedSave.season.points);
    expect(overview.nowMs).toBe(NOW);
    expect(overview.startsAtMs).toBe(seasonStartMs(idx));
    expect(overview.endsAtMs).toBe(seasonEndMs(idx));
    expect(overview.endsAtMs - overview.startsAtMs).toBe(SEASON_DURATION_MS);
    expect(overview.countdownMs).toBe(seasonEndMs(idx) - NOW);
    expect(overview.goals).toHaveLength(3);
    expect(overview.goals.map((goal) => goal.def.id)).toEqual([
      'achievements',
      'relocations',
      'daily_goals',
    ]);
    expect(overview.goals).toEqual(seasonGoalProgress(storedSave));
    expect(overview.goals[0]).toMatchObject({ progress: 2, claimed: true, claimable: false });
    expect(overview.goals[1]).toMatchObject({ progress: 0, claimed: false, claimable: false });
    expect(overview.goals[2]).toMatchObject({ progress: 5, claimed: false, claimable: true });
    expect(overview.tiers).toHaveLength(6);
    expect(overview.tiers).toEqual(seasonTierProgress(storedSave));
    expect(overview.tiers[2]).toMatchObject({ claimed: false, reached: true, claimable: true });
    expect(overview.tiers[3]).toMatchObject({ claimed: false, reached: false, claimable: false });
    expect(overview.history).toEqual(storedSave.season.history);
    expect(overview.elapsedFraction).toBe(elapsed);
    expect(overview.rank).toBe(rankForSeason(storedSave.season.points, idx, elapsed));
    expect(overview.board).toEqual(seasonBoard(storedSave.season.points, idx, elapsed));
    expect(overview.board.entries).toHaveLength(10);
    expect(screen.getByTestId('season-error').textContent).toBe('');
  });
});

describe('local ranking adapter via hook', () => {
  it('builds the season and sprint boards from the stored save', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const handle = mount(<RankingProbe />);
    const storedSave = handle.store.getSnapshot().save;

    await waitFor(() => {
      expect(screen.getByTestId('ranking-status')).toHaveTextContent('ready');
    });

    const rankings = readData('ranking-data') as RankingBoards;
    const idx = storedSave.season.seasonIndex;
    const elapsed = elapsedSeasonFraction(NOW, idx);

    expect(rankings.seasonIndex).toBe(idx);
    expect(rankings.seasonNumber).toBe(idx + 1);
    expect(rankings.elapsedFraction).toBe(elapsed);
    expect(rankings.season.entries).toHaveLength(10);
    expect(rankings.sprint.entries).toHaveLength(9);

    const seasonPlayer = rankings.season.entries.find((entry) => entry.isPlayer);
    const sprintPlayer = rankings.sprint.entries.find((entry) => entry.isPlayer);
    expect(seasonPlayer).toMatchObject({
      id: 'player',
      name: 'You',
      score: storedSave.season.points,
    });
    expect(sprintPlayer).toMatchObject({
      id: 'player',
      name: 'You',
      score: storedSave.sprint.bestScore,
    });
    expect(seasonPlayer?.rank).toBe(rankings.season.playerRank);
    expect(sprintPlayer?.rank).toBe(rankings.sprint.playerRank);

    expect(rankings.season).toEqual(seasonBoard(storedSave.season.points, idx, elapsed));
    expect(rankings.sprint).toEqual(sprintBoard(storedSave.sprint.bestScore));
    expect(screen.getByTestId('ranking-error').textContent).toBe('');
  });
});

describe('stored season index authority', () => {
  it('ignores the wall clock season in both local adapters', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const storedIdx = IDX + 3;
    const save = makeSave(NOW, {
      season: { seasonIndex: storedIdx, points: 130 },
      sprint: { bestScore: 5000 },
    });
    const handle = mount(
      <>
        <SeasonProbe />
        <RankingProbe />
      </>,
      save,
    );
    const storedSave = handle.store.getSnapshot().save;

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
      expect(screen.getByTestId('ranking-status')).toHaveTextContent('ready');
    });

    const overview = readData('season-data') as SeasonOverview;
    const rankings = readData('ranking-data') as RankingBoards;
    const elapsed = elapsedSeasonFraction(NOW, storedIdx);

    expect(storedSave.season.seasonIndex).toBe(storedIdx);
    expect(overview.seasonIndex).toBe(storedIdx);
    expect(overview.seasonNumber).toBe(storedIdx + 1);
    expect(overview.startsAtMs).toBe(seasonStartMs(storedIdx));
    expect(overview.endsAtMs).toBe(seasonEndMs(storedIdx));
    expect(overview.elapsedFraction).toBe(elapsed);
    expect(overview.countdownMs).toBe(SEASON_DURATION_MS);
    expect(overview.rank).toBe(rankForSeason(storedSave.season.points, storedIdx, elapsed));
    expect(overview.board).toEqual(
      seasonBoard(storedSave.season.points, storedIdx, elapsed),
    );
    expect(rankings.seasonIndex).toBe(storedIdx);
    expect(rankings.seasonNumber).toBe(storedIdx + 1);
    expect(rankings.elapsedFraction).toBe(elapsed);
    expect(rankings.season).toEqual(seasonBoard(storedSave.season.points, storedIdx, elapsed));
    expect(rankings.sprint).toEqual(sprintBoard(storedSave.sprint.bestScore));
  });
});

describe('provider-less defaults', () => {
  it('works without GameDataProvider using local defaults and Date.now', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    const handle = mount(
      <>
        <SeasonProbe />
        <RankingProbe />
      </>,
    );
    const storedSave = handle.store.getSnapshot().save;

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
      expect(screen.getByTestId('ranking-status')).toHaveTextContent('ready');
    });

    const overview = readData('season-data') as SeasonOverview;
    const rankings = readData('ranking-data') as RankingBoards;
    const idx = storedSave.season.seasonIndex;

    expect(overview.seasonIndex).toBe(idx);
    expect(overview.countdownMs).toBe(seasonEndMs(idx) - NOW);
    expect(rankings.season.entries).toHaveLength(10);
    expect(rankings.sprint.entries).toHaveLength(9);
    expect(screen.getByTestId('season-error').textContent).toBe('');
    expect(screen.getByTestId('ranking-error').textContent).toBe('');
  });
});

describe('async data hooks', () => {
  it('shows loading then ready when a deferred season provider resolves', async () => {
    const deferred = createDeferred<SeasonOverview>();
    const received: Array<{ save: SaveV1; nowMs: number }> = [];
    const provider: SeasonProvider = {
      getSeasonOverview(save, nowMs) {
        received.push({ save, nowMs });
        return deferred.promise;
      },
    };
    const PROVIDER_NOW = NOW + 60_000;
    const handle = mount(
      <GameDataProvider season={provider} now={() => PROVIDER_NOW}>
        <SeasonProbe />
      </GameDataProvider>,
    );
    const storedSave = handle.store.getSnapshot().save;
    const expected = await createLocalSeasonProvider().getSeasonOverview(storedSave, PROVIDER_NOW);

    expect(screen.getByTestId('season-status')).toHaveTextContent('loading');
    expect(screen.getByTestId('season-data').textContent).toBe('null');
    expect(screen.getByTestId('season-error').textContent).toBe('');
    expect(received).toHaveLength(1);
    expect(received[0]?.save).toBe(storedSave);
    expect(received[0]?.nowMs).toBe(PROVIDER_NOW);

    await act(async () => {
      deferred.resolve(expected);
      await deferred.promise;
    });

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
    });
    expect(readData('season-data')).toEqual(expected);
    expect(screen.getByTestId('season-error').textContent).toBe('');
  });

  it('shows an Error rejection, keeps the screen mounted, and recovers on reload', async () => {
    const local = createLocalSeasonProvider();
    let failing = true;
    let calls = 0;
    const provider: SeasonProvider = {
      getSeasonOverview(save, nowMs) {
        calls += 1;
        if (failing) return Promise.reject(new Error('offline'));
        return local.getSeasonOverview(save, nowMs);
      },
    };
    const handle = mount(
      <GameDataProvider season={provider} now={() => NOW}>
        <SeasonProbe />
      </GameDataProvider>,
    );
    const storedSave = handle.store.getSnapshot().save;

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('error');
    });
    expect(screen.getByTestId('season-error').textContent).toBe('offline');
    expect(screen.getByTestId('season-data').textContent).toBe('null');
    expect(screen.getByRole('button', { name: 'Reload season' })).toBeTruthy();
    expect(calls).toBe(1);

    failing = false;
    const expected = await local.getSeasonOverview(storedSave, NOW);
    fireEvent.click(screen.getByRole('button', { name: 'Reload season' }));

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
    });
    expect(readData('season-data')).toEqual(expected);
    expect(screen.getByTestId('season-error').textContent).toBe('');
    expect(calls).toBe(2);
  });

  it('uses fallback messages for non-Error rejections', async () => {
    const nonError = 'not an error' as unknown as Error;
    const seasonProvider: SeasonProvider = {
      getSeasonOverview: () => Promise.reject(nonError),
    };
    const rankingProvider: RankingProvider = {
      getRankings: () => Promise.reject(nonError),
    };
    mount(
      <GameDataProvider season={seasonProvider} ranking={rankingProvider} now={() => NOW}>
        <SeasonProbe />
        <RankingProbe />
      </GameDataProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('error');
      expect(screen.getByTestId('ranking-status')).toHaveTextContent('error');
    });
    expect(screen.getByTestId('season-error').textContent).toBe('Season data unavailable');
    expect(screen.getByTestId('ranking-error').textContent).toBe('Ranking data unavailable');
    expect(screen.getByTestId('season-data').textContent).toBe('null');
    expect(screen.getByTestId('ranking-data').textContent).toBe('null');
  });

  it('refetches when the provider clock function changes', async () => {
    const calls: number[] = [];
    const local = createLocalSeasonProvider();
    const provider: SeasonProvider = {
      getSeasonOverview(save, nowMs) {
        calls.push(nowMs);
        return local.getSeasonOverview(save, nowMs);
      },
    };
    const handle = createTestStore({ save: seasonSave(), now: NOW });
    stores.push(handle.store);

    function Tree({ now }: { now: () => number }): ReactElement {
      return (
        <GameDataProvider season={provider} now={now}>
          <SeasonProbe />
        </GameDataProvider>
      );
    }

    const view = render(
      <GameStoreContext.Provider value={handle.store}>
        <Tree now={() => NOW} />
      </GameStoreContext.Provider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
    });
    expect(calls).toEqual([NOW]);

    const laterNow = NOW + 60_000;
    view.rerender(
      <GameStoreContext.Provider value={handle.store}>
        <Tree now={() => laterNow} />
      </GameStoreContext.Provider>,
    );
    await waitFor(() => {
      expect(calls).toEqual([NOW, laterNow]);
      expect((readData('season-data') as SeasonOverview).nowMs).toBe(laterNow);
    });
    expect(screen.getByTestId('season-status')).toHaveTextContent('ready');
    const updated = readData('season-data') as SeasonOverview;
    expect(updated.countdownMs).toBe(seasonEndMs(IDX) - laterNow);
  });
});

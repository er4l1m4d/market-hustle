/**
 * React data layer for season overviews and ranking boards.
 *
 * `GameDataProvider` injects optional async providers and a clock through
 * context; the hooks fall back to the local offline providers and `Date.now`
 * when no provider is mounted. Provider rejections become error state and
 * never throw during render.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { SaveV1 } from '../game/types';
import { createLocalRankingProvider, createLocalSeasonProvider } from '../platform/localProviders';
import type {
  RankingBoards,
  RankingProvider,
  SeasonOverview,
  SeasonProvider,
} from '../platform/providers';
import { useGameSelector } from '../store/useGame';

export interface AsyncData<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  error: string | null;
  reload: () => void;
}

export interface GameDataProviderProps {
  children: ReactNode;
  season?: SeasonProvider;
  ranking?: RankingProvider;
  now?: () => number;
}

interface GameDataContextValue {
  season: SeasonProvider;
  ranking: RankingProvider;
  now: () => number;
}

const defaultSeasonProvider = createLocalSeasonProvider();
const defaultRankingProvider = createLocalRankingProvider();

const GameDataContext = createContext<GameDataContextValue | null>(null);

function loadSeason(
  provider: SeasonProvider,
  save: SaveV1,
  nowMs: number,
): Promise<SeasonOverview> {
  return provider.getSeasonOverview(save, nowMs);
}

function loadRankings(
  provider: RankingProvider,
  save: SaveV1,
  nowMs: number,
): Promise<RankingBoards> {
  return provider.getRankings(save, nowMs);
}

interface FetchState<T> {
  status: 'loading' | 'ready' | 'error';
  data: T | null;
  error: string | null;
  attempt: number;
}

function useAsyncData<T, P>(
  save: SaveV1,
  provider: P,
  now: () => number,
  fallback: string,
  load: (provider: P, save: SaveV1, nowMs: number) => Promise<T>,
): AsyncData<T> {
  const [state, setState] = useState<FetchState<T>>({
    status: 'loading',
    data: null,
    error: null,
    attempt: 0,
  });

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, attempt: previous.attempt + 1 }));
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Keep existing data visible while refreshed inputs load; only show the
    // loading state when there is nothing to display yet. The brief's state
    // machine requires this transition before the async provider call.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((previous) => {
      if (previous.data !== null) return previous;
      if (previous.status === 'loading' && previous.error === null) return previous;
      return { ...previous, status: 'loading', data: null, error: null };
    });

    const fail = (reason: unknown): void => {
      if (cancelled) return;
      const message = reason instanceof Error && reason.message ? reason.message : fallback;
      setState((previous) => ({
        ...previous,
        status: 'error',
        data: null,
        error: message,
      }));
    };

    try {
      const request = load(provider, save, now());
      // A provider that throws synchronously or returns a non-thenable
      // (a contract violation) still lands in the error state.
      if (typeof (request as { then?: unknown } | null | undefined)?.then !== 'function') {
        throw new TypeError('provider did not return a promise');
      }
      request.then(
        (data) => {
          if (cancelled) return;
          setState((previous) => ({
            ...previous,
            status: 'ready',
            data,
            error: null,
          }));
        },
        (reason: unknown) => {
          fail(reason);
        },
      );
    } catch (reason) {
      fail(reason);
    }

    return () => {
      cancelled = true;
    };
  }, [save, provider, now, state.attempt, fallback, load]);

  return {
    status: state.status,
    data: state.data,
    error: state.error,
    reload,
  };
}

export function GameDataProvider(props: GameDataProviderProps): ReactElement {
  const { children, season, ranking, now } = props;
  const value = useMemo<GameDataContextValue>(
    () => ({
      season: season ?? defaultSeasonProvider,
      ranking: ranking ?? defaultRankingProvider,
      now: now ?? Date.now,
    }),
    [season, ranking, now],
  );
  return <GameDataContext.Provider value={value}>{children}</GameDataContext.Provider>;
}

// The brief keeps the provider and its data hooks in this single module.
// eslint-disable-next-line react-refresh/only-export-components
export function useSeasonOverview(): AsyncData<SeasonOverview> {
  const save = useGameSelector((snapshot) => snapshot.save);
  const context = useContext(GameDataContext);
  const provider = context?.season ?? defaultSeasonProvider;
  const now = context?.now ?? Date.now;
  return useAsyncData(save, provider, now, 'Season data unavailable', loadSeason);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRankingBoards(): AsyncData<RankingBoards> {
  const save = useGameSelector((snapshot) => snapshot.save);
  const context = useContext(GameDataContext);
  const provider = context?.ranking ?? defaultRankingProvider;
  const now = context?.now ?? Date.now;
  return useAsyncData(save, provider, now, 'Ranking data unavailable', loadRankings);
}

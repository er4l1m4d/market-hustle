/**
 * Offline local adapters for the season and ranking providers.
 *
 * Both read the save's stored season index rather than the wall clock's
 * season, resolve immediately, contain no network calls and never mutate
 * the save.
 */

import { rankForSeason, seasonBoard, sprintBoard } from '../game/ranking';
import {
  elapsedSeasonFraction,
  seasonCountdownMs,
  seasonEndMs,
  seasonGoalProgress,
  seasonNumber,
  seasonStartMs,
  seasonTierProgress,
} from '../game/season';
import type { SaveV1 } from '../game/types';
import type {
  RankingBoards,
  RankingProvider,
  SeasonOverview,
  SeasonProvider,
} from './providers';

export function createLocalSeasonProvider(): SeasonProvider {
  return {
    getSeasonOverview(save: SaveV1, nowMs: number): Promise<SeasonOverview> {
      const season = save.season;
      const seasonIndex = season.seasonIndex;
      const elapsedFraction = elapsedSeasonFraction(nowMs, seasonIndex);
      const overview: SeasonOverview = {
        seasonIndex,
        seasonNumber: seasonNumber(seasonIndex),
        points: season.points,
        nowMs,
        startsAtMs: seasonStartMs(seasonIndex),
        endsAtMs: seasonEndMs(seasonIndex),
        countdownMs: seasonCountdownMs(seasonIndex, nowMs),
        goals: seasonGoalProgress(save),
        tiers: seasonTierProgress(save),
        history: season.history.map((entry) => ({ ...entry })),
        rank: rankForSeason(season.points, seasonIndex, elapsedFraction),
        elapsedFraction,
        board: seasonBoard(season.points, seasonIndex, elapsedFraction),
      };
      return Promise.resolve(overview);
    },
  };
}

export function createLocalRankingProvider(): RankingProvider {
  return {
    getRankings(save: SaveV1, nowMs: number): Promise<RankingBoards> {
      const seasonIndex = save.season.seasonIndex;
      const elapsedFraction = elapsedSeasonFraction(nowMs, seasonIndex);
      const boards: RankingBoards = {
        seasonIndex,
        seasonNumber: seasonNumber(seasonIndex),
        elapsedFraction,
        season: seasonBoard(save.season.points, seasonIndex, elapsedFraction),
        sprint: sprintBoard(save.sprint.bestScore),
      };
      return Promise.resolve(boards);
    },
  };
}

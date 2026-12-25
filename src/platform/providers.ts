/**
 * Data-provider contracts for the season and ranking screens.
 *
 * Providers are async so a remote backend could be swapped in later; the
 * shipped implementations are local, offline adapters over the pure season
 * and ranking modules and the store's save data.
 */

import type { RankedBoard } from '../game/ranking';
import type {
  SaveV1,
  SeasonGoalDef,
  SeasonHistoryEntry,
  SeasonTierDef,
} from '../game/types';

export interface SeasonGoalView {
  def: SeasonGoalDef;
  progress: number;
  claimed: boolean;
  claimable: boolean;
}

export interface SeasonTierView {
  def: SeasonTierDef;
  claimed: boolean;
  reached: boolean;
  claimable: boolean;
}

export interface SeasonOverview {
  seasonIndex: number;
  seasonNumber: number;
  points: number;
  nowMs: number;
  startsAtMs: number;
  endsAtMs: number;
  countdownMs: number;
  goals: SeasonGoalView[];
  tiers: SeasonTierView[];
  history: SeasonHistoryEntry[];
  rank: number;
  elapsedFraction: number;
  board: RankedBoard;
}

export interface RankingBoards {
  seasonIndex: number;
  seasonNumber: number;
  elapsedFraction: number;
  season: RankedBoard;
  sprint: RankedBoard;
}

export interface SeasonProvider {
  getSeasonOverview(save: SaveV1, nowMs: number): Promise<SeasonOverview>;
}

export interface RankingProvider {
  getRankings(save: SaveV1, nowMs: number): Promise<RankingBoards>;
}

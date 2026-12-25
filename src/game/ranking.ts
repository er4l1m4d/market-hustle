/**
 * Deterministic season and sprint ranking boards.
 *
 * Pure module: no React, DOM, storage, clock or Math.random. Rival rosters
 * come from a seeded RNG and fixed tables so every client renders the same
 * leaderboard for a given season or sprint run.
 */

import { hashString, mulberry32 } from './rng';

export interface RankingEntry {
  id: string;
  name: string;
  score: number;
  isPlayer: boolean;
  rank: number;
}

export interface RankedBoard {
  entries: RankingEntry[];
  playerRank: number;
}

export const SEASON_RIVAL_NAMES: readonly string[] = [
  'Mara Pennywhistle',
  'Tobias Crumb',
  'Juniper Vale',
  'Otto Brasswick',
  'Lena Sugarfoot',
  'Silas Quill',
  'Nora Tuppence',
  'Gideon Moss',
  'Pia Sunbeam',
];

export const SPRINT_RIVAL_NAMES: readonly string[] = [
  'Blitz Betty',
  'Quick Quill',
  'Dash Okafor',
  'Rapid Rosa',
  'Turbo Tamsin',
  'Swift Soren',
  'Nifty Nia',
  'Bolt Bram',
];

export const SPRINT_RIVAL_SCORES: readonly number[] = [
  12000, 6500, 3200, 1800, 900, 420, 180, 60,
];

export const PLAYER_ENTRY_ID = 'player';
export const PLAYER_NAME = 'You';

export interface SeasonRival {
  id: string;
  name: string;
  target: number;
}

interface ScoredRival {
  id: string;
  name: string;
  score: number;
}

const SEASON_RIVAL_BASE_TARGET = 80;
const SEASON_RIVAL_TARGET_SPREAD = 420;

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function normalizePlayerScore(points: number): number {
  return Number.isFinite(points) && points > 0 ? Math.floor(points) : 0;
}

function compareIds(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/** Rival roster and full-season point targets for the given season index. */
export function seasonRivals(seasonIndex: number): SeasonRival[] {
  const rng = mulberry32(hashString(`season:${String(Math.max(0, Math.floor(seasonIndex)))}`));
  const rivals: SeasonRival[] = [];
  for (const [index, name] of SEASON_RIVAL_NAMES.entries()) {
    const target = SEASON_RIVAL_BASE_TARGET + Math.floor(rng() * SEASON_RIVAL_TARGET_SPREAD);
    rivals.push({
      id: `season_rival_${String(index + 1)}`,
      name,
      target,
    });
  }
  return rivals;
}

/**
 * Sort rivals and the player into a ranked board.
 *
 * Higher scores rank first; on a tie rivals come before the player and rival
 * ids are ordered by code unit (not locale).
 */
function buildBoard(rivals: readonly ScoredRival[], playerPoints: number): RankedBoard {
  const unranked: Array<Omit<RankingEntry, 'rank'>> = rivals.map((rival) => ({
    id: rival.id,
    name: rival.name,
    score: rival.score,
    isPlayer: false,
  }));
  unranked.push({
    id: PLAYER_ENTRY_ID,
    name: PLAYER_NAME,
    score: normalizePlayerScore(playerPoints),
    isPlayer: true,
  });
  unranked.sort((left, right) => {
    if (left.score !== right.score) return right.score - left.score;
    if (left.isPlayer !== right.isPlayer) return left.isPlayer ? 1 : -1;
    return compareIds(left.id, right.id);
  });
  const entries: RankingEntry[] = unranked.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }));
  const player = entries.find((entry) => entry.isPlayer);
  if (player === undefined) throw new Error('ranking board is missing the player entry');
  return { entries, playerRank: player.rank };
}

/** Season leaderboard with rival scores pro-rated by elapsed season fraction. */
export function seasonBoard(
  playerPoints: number,
  seasonIndex: number,
  elapsedFraction: number,
): RankedBoard {
  const elapsed = clamp01(elapsedFraction);
  const rivals: ScoredRival[] = seasonRivals(seasonIndex).map((rival) => ({
    id: rival.id,
    name: rival.name,
    score: Math.floor(rival.target * elapsed),
  }));
  return buildBoard(rivals, playerPoints);
}

/** Player's 1-based rank on the season leaderboard. */
export function rankForSeason(
  playerPoints: number,
  seasonIndex: number,
  elapsedFraction: number,
): number {
  return seasonBoard(playerPoints, seasonIndex, elapsedFraction).playerRank;
}

/** Sprint leaderboard against the fixed sprint rivals. */
export function sprintBoard(playerBestScore: number): RankedBoard {
  const rivals: ScoredRival[] = SPRINT_RIVAL_SCORES.map((score, index) => {
    const name = SPRINT_RIVAL_NAMES[index];
    if (name === undefined) throw new Error('sprint rival name table is shorter than its scores');
    return { id: `sprint_rival_${String(index + 1)}`, name, score };
  });
  return buildBoard(rivals, playerBestScore);
}

/** Bonus RP granted for a final season rank. */
export function rankRewardRp(rank: number): number {
  if (rank === 1) return 100;
  if (rank === 2) return 60;
  if (rank === 3) return 40;
  if (Number.isInteger(rank) && rank >= 4 && rank <= 10) return 20;
  return 0;
}

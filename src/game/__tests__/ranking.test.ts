import { describe, expect, it } from 'vitest';
import {
  PLAYER_ENTRY_ID,
  PLAYER_NAME,
  SEASON_RIVAL_NAMES,
  SPRINT_RIVAL_NAMES,
  SPRINT_RIVAL_SCORES,
  rankForSeason,
  rankRewardRp,
  seasonBoard,
  seasonRivals,
  sprintBoard,
} from '../ranking';

describe('rival tables', () => {
  it('exposes the fixed season and sprint rival names and scores', () => {
    expect(SEASON_RIVAL_NAMES).toEqual([
      'Mara Pennywhistle',
      'Tobias Crumb',
      'Juniper Vale',
      'Otto Brasswick',
      'Lena Sugarfoot',
      'Silas Quill',
      'Nora Tuppence',
      'Gideon Moss',
      'Pia Sunbeam',
    ]);
    expect(SPRINT_RIVAL_NAMES).toEqual([
      'Blitz Betty',
      'Quick Quill',
      'Dash Okafor',
      'Rapid Rosa',
      'Turbo Tamsin',
      'Swift Soren',
      'Nifty Nia',
      'Bolt Bram',
    ]);
    expect(SPRINT_RIVAL_SCORES).toEqual([12000, 6500, 3200, 1800, 900, 420, 180, 60]);
    expect(PLAYER_ENTRY_ID).toBe('player');
    expect(PLAYER_NAME).toBe('You');
  });
});

describe('seasonRivals', () => {
  it('is deterministic for the same season and differs across seasons', () => {
    expect(seasonRivals(7)).toEqual(seasonRivals(7));
    expect(seasonRivals(7)).not.toEqual(seasonRivals(8));
  });

  it('returns nine rivals with sequential ids, names and integer targets in [80, 499]', () => {
    const rivals = seasonRivals(7);
    expect(rivals).toHaveLength(9);
    expect(rivals.map((rival) => rival.id)).toEqual(
      Array.from({ length: 9 }, (_, index) => `season_rival_${String(index + 1)}`),
    );
    expect(rivals.map((rival) => rival.name)).toEqual(SEASON_RIVAL_NAMES);
    for (const rival of rivals) {
      expect(Number.isInteger(rival.target)).toBe(true);
      expect(rival.target).toBeGreaterThanOrEqual(80);
      expect(rival.target).toBeLessThanOrEqual(499);
    }
  });
});

describe('seasonBoard', () => {
  it('puts every tied rival ahead of a scoreless player at elapsed 0', () => {
    const board = seasonBoard(0, 7, 0);
    expect(board.entries).toHaveLength(10);
    for (const entry of board.entries) {
      expect(entry.score).toBe(0);
    }
    expect(board.playerRank).toBe(10);
    expect(board.entries.map((entry) => entry.id)).toEqual([
      'season_rival_1',
      'season_rival_2',
      'season_rival_3',
      'season_rival_4',
      'season_rival_5',
      'season_rival_6',
      'season_rival_7',
      'season_rival_8',
      'season_rival_9',
      'player',
    ]);
    expect(board.entries.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(board.entries[9]).toEqual({
      id: 'player',
      name: 'You',
      score: 0,
      isPlayer: true,
      rank: 10,
    });
    expect(board.entries.filter((entry) => entry.isPlayer)).toHaveLength(1);
  });

  it('keeps rival scores monotonic in elapsed fraction', () => {
    const early = seasonBoard(0, 7, 0.25);
    const mid = seasonBoard(0, 7, 0.5);
    for (const rival of seasonRivals(7)) {
      const earlyEntry = early.entries.find((entry) => entry.id === rival.id);
      const midEntry = mid.entries.find((entry) => entry.id === rival.id);
      if (earlyEntry === undefined || midEntry === undefined) {
        throw new Error(`rival ${rival.id} missing from a board`);
      }
      expect(midEntry.score).toBeGreaterThanOrEqual(earlyEntry.score);
    }
  });

  it('scales every rival target by the clamped elapsed fraction', () => {
    const board = seasonBoard(0, 7, 0.75);
    for (const rival of seasonRivals(7)) {
      const entry = board.entries.find((candidate) => candidate.id === rival.id);
      expect(entry?.score).toBe(Math.floor(rival.target * 0.75));
    }
    expect(seasonBoard(0, 7, 2)).toEqual(seasonBoard(0, 7, 1));
    expect(seasonBoard(0, 7, -1)).toEqual(seasonBoard(0, 7, 0));
    expect(seasonBoard(0, 7, Number.NaN)).toEqual(seasonBoard(0, 7, 0));
  });

  it('ranks a dominant player first', () => {
    expect(seasonBoard(100000, 7, 1).playerRank).toBe(1);
    expect(rankForSeason(100000, 7, 1)).toBe(1);
    expect(seasonBoard(100000, 7, 1).entries[0]).toMatchObject({
      id: 'player',
      name: 'You',
      score: 100000,
      isPlayer: true,
      rank: 1,
    });
  });

  it('counts invalid or negative player points as zero', () => {
    for (const invalid of [-50, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const board = seasonBoard(invalid, 7, 1);
      const player = board.entries.find((entry) => entry.isPlayer);
      expect(player?.score).toBe(0);
      expect(board.playerRank).toBe(10);
    }
  });

  it('places the player immediately after rivals tied on the same score', () => {
    const base = seasonBoard(0, 7, 1);
    const rivalScores = base.entries.filter((entry) => !entry.isPlayer).map((entry) => entry.score);
    for (const score of rivalScores) {
      const board = seasonBoard(score, 7, 1);
      const playerIndex = board.entries.findIndex((entry) => entry.isPlayer);
      expect(playerIndex).toBeGreaterThanOrEqual(0);
      const player = board.entries[playerIndex];
      expect(player?.rank).toBe(board.playerRank);

      const before = board.entries.slice(0, playerIndex);
      const after = board.entries.slice(playerIndex + 1);
      const rivalsAtScore = before.filter((entry) => entry.score === score);
      const expectedAtScore = rivalScores.filter((rivalScore) => rivalScore === score).length;
      expect(rivalsAtScore).toHaveLength(expectedAtScore);
      expect(after.every((entry) => entry.score < score)).toBe(true);
      expect(board.playerRank).toBe(1 + rivalScores.filter((s) => s >= score).length);
    }
  });
});

describe('sprintBoard', () => {
  it('sorts fixed rival scores with the player after the tied rival at 6500', () => {
    const board = sprintBoard(6500);
    expect(board.entries).toHaveLength(9);
    expect(board.entries.filter((entry) => !entry.isPlayer).map((entry) => entry.score)).toEqual(
      SPRINT_RIVAL_SCORES,
    );
    const playerIndex = board.entries.findIndex((entry) => entry.isPlayer);
    expect(playerIndex).toBe(2);
    expect(board.entries[1]?.id).toBe('sprint_rival_2');
    expect(board.entries[2]).toMatchObject({
      id: 'player',
      name: 'You',
      score: 6500,
      isPlayer: true,
      rank: 3,
    });
    expect(board.playerRank).toBe(3);
    expect(board.entries.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('uses the fixed sprint rival ids and names', () => {
    const board = sprintBoard(0);
    const rivals = board.entries.filter((entry) => !entry.isPlayer);
    expect(rivals.map((entry) => entry.id)).toEqual(
      Array.from({ length: 8 }, (_, index) => `sprint_rival_${String(index + 1)}`),
    );
    expect(rivals.map((entry) => entry.name)).toEqual(SPRINT_RIVAL_NAMES);
  });

  it('ranks a scoreless player last and a huge score first', () => {
    expect(sprintBoard(0).playerRank).toBe(9);
    expect(sprintBoard(999999).playerRank).toBe(1);
  });

  it('contains exactly one player entry named You', () => {
    for (const score of [0, 6500, 999999]) {
      const board = sprintBoard(score);
      const players = board.entries.filter((entry) => entry.isPlayer);
      expect(players).toHaveLength(1);
      expect(players[0]).toMatchObject({ id: 'player', name: 'You', isPlayer: true });
      expect(players[0]?.name).toBe('You');
    }
  });
});

describe('rankRewardRp', () => {
  it('maps podium ranks to bonus RP and everything else to zero', () => {
    expect(rankRewardRp(1)).toBe(100);
    expect(rankRewardRp(2)).toBe(60);
    expect(rankRewardRp(3)).toBe(40);
    expect(rankRewardRp(4)).toBe(20);
    expect(rankRewardRp(5)).toBe(20);
    expect(rankRewardRp(10)).toBe(20);
    expect(rankRewardRp(11)).toBe(0);
    expect(rankRewardRp(0)).toBe(0);
    expect(rankRewardRp(-1)).toBe(0);
    expect(rankRewardRp(Number.NaN)).toBe(0);
  });
});

/**
 * Sprint tab intro card (main game, no active run): persistent Sprint
 * records, Hustle Badge progress and the Start Sprint entry point. The run
 * itself lives in SprintMode; Sprint coins never touch main progress.
 */

import { SPRINT_STAGE_STEP } from '../../game/config';
import { formatCompact, formatFull } from '../../game/format';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';

export function SprintTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const sprintActive = useGameSelector((snapshot) => snapshot.runtime.sprint !== null);
  const { sprint } = save;

  if (sprintActive) return null;

  const badgeClaimed = save.achievements.claimedIds.includes('hustle-badge');
  const quotaMultiplier = 1 + SPRINT_STAGE_STEP * (sprint.stage - 1);

  return (
    <section aria-label="Sprint" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Hustle Sprint</h2>

      <SpritePanel role="region" aria-label="Hustle Sprint intro" className="min-w-0">
        <p className="m-0 text-sm sm:text-base">
          Three 60-second rounds. Each round gives a fresh bankroll and a coin-earned quota. Spend
          coins on temporary upgrades, earn your quota before time runs out, and clear all three
          rounds to win.
        </p>

        <dl className="m-0 mt-4 flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm font-semibold">Stage</dt>
            <dd className="m-0">
              <span className="num text-sm font-bold" aria-label={`Stage: ${String(sprint.stage)}`}>
                {sprint.stage}
              </span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="flex items-center gap-2 text-sm font-semibold">
              <SpriteIcon name="trophy" scale={2} />
              Best score
            </dt>
            <dd className="m-0">
              <span
                className="num text-sm font-bold"
                aria-label={`Best score: ${formatFull(sprint.bestScore)}`}
              >
                {formatCompact(sprint.bestScore)}
              </span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm font-semibold">Wins</dt>
            <dd className="m-0">
              <span className="num text-sm font-bold" aria-label={`Wins: ${String(sprint.wins)}`}>
                {sprint.wins}
              </span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm font-semibold">Winning days</dt>
            <dd className="m-0">
              <span
                className="num text-sm font-bold"
                aria-label={`Winning days: ${String(sprint.winningDays.length)}/5`}
              >
                {sprint.winningDays.length}/5
              </span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm font-semibold">Hustle Badge</dt>
            <dd className="m-0 text-sm font-bold">
              {badgeClaimed ? 'Claimed' : 'Not claimed yet'}
            </dd>
          </div>
        </dl>

        <p className="m-0 mt-3 text-sm font-semibold">
          Win a Hustle Sprint on 5 unique days to earn the Hustle Badge.{' '}
          {badgeClaimed ? 'Claimed — bonus active. ' : ''}After claiming: +5% tap power
        </p>
        <p className="m-0 mt-2 text-sm font-semibold">
          Quota multiplier ×{quotaMultiplier.toFixed(2)} at Stage {sprint.stage} (+6% per stage).
        </p>
        <p className="m-0 mt-2 text-sm font-semibold">
          Sprint play uses a temporary wallet and does not affect main-game progress — main coins,
          businesses and relocations are untouched; only Sprint records change.
        </p>

        <SpriteButton
          glow
          className="mt-4 w-full sm:w-auto"
          onClick={() => {
            store.startSprint();
          }}
        >
          Start Sprint
        </SpriteButton>
      </SpritePanel>
    </section>
  );
}

/**
 * Hustle Sprint run screen: stage arena, PixelText timer, quota/score,
 * six temporary-store cards and the Sprint tap button, plus the blocking
 * phase modals (round intro/clear, pause, won, lost). All Sprint state comes
 * from the store run; the main wallet is never used for score or quota.
 */

import { useState } from 'react';
import { claimableAchievementIds } from '../game/achievements';
import { ACHIEVEMENT_DEFS, CITY_DEFS, CONSTANTS } from '../game/config';
import { canAfford } from '../game/economy';
import { formatCompact, formatFull } from '../game/format';
import { resolveCity } from '../game/relocation';
import {
  createSprintRound,
  runScore,
  sprintBulkCost,
  sprintIncomePerSec,
  sprintIncomePerTier,
  sprintMaxAffordableLevels,
  sprintNextCost,
} from '../game/sprint';
import type { AchievementId, BuyMode } from '../game/types';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Modal } from './Modal';
import { PixelText } from './PixelText';
import { SpriteBar } from './kit/SpriteBar';
import { SpriteButton } from './kit/SpriteButton';
import { SpritePanel } from './kit/SpritePanel';

const BUY_MODES: readonly BuyMode[] = [1, 10, 100, 'max'];
const SPRINT_ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'sprint-first-win',
  'sprint-stage-3',
  'sprint-stage-5',
  'hustle-badge',
];

/** Next round index after `index`, or null past the final round (no cast). */
function nextRoundIndexOf(index: 0 | 1 | 2): 1 | 2 | null {
  switch (index) {
    case 0:
      return 1;
    case 1:
      return 2;
    case 2:
      return null;
  }
}

function formatClock(timeRemainingMs: number): { text: string; seconds: number } {
  const seconds = Math.max(0, Math.ceil(timeRemainingMs / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(rest).padStart(2, '0');
  return { text: `${mm}:${ss}`, seconds };
}

export function SprintMode() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const run = useGameSelector((snapshot) => snapshot.runtime.sprint);
  const modal = useGameSelector((snapshot) => snapshot.runtime.modal);
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  // Whether Mechanic was still locked during this run. While the phase is
  // anything but `won`, latch the current lock state (adjusting state during
  // render, per the React docs pattern for deriving state from changing
  // inputs); at `won` the latch holds the last pre-win value. Null when
  // SprintMode first appears already in `won`, so the render falls back to
  // the first-win count check below.
  const [mechanicLockedBeforeWin, setMechanicLockedBeforeWin] = useState<boolean | null>(null);
  const runPhase = run?.phase ?? null;
  const mechanicUnlockedNow = save.staff.unlockedIds.includes('mechanic');
  const mechanicLockedNow = !mechanicUnlockedNow;
  if (
    runPhase !== null &&
    runPhase !== 'won' &&
    mechanicLockedBeforeWin !== mechanicLockedNow
  ) {
    setMechanicLockedBeforeWin(mechanicLockedNow);
  }

  if (run === null) return null;

  const city = resolveCity(save.economy.relocationCount);
  const cityDef = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];
  const playing = run.phase === 'playing';
  const gain = 1 + 0.05 * sprintIncomePerSec(run);
  const score = runScore(run);
  const clock = formatClock(run.timeRemainingMs);
  const earned = run.round.earned;
  const quota = run.round.quota;

  const nextIndex = nextRoundIndexOf(run.roundIndex);
  const nextRound =
    run.phase === 'round_clear' && nextIndex !== null
      ? createSprintRound(nextIndex, run.stage)
      : null;

  const mechanicNewlyUnlocked =
    mechanicUnlockedNow &&
    (mechanicLockedBeforeWin === true ||
      (mechanicLockedBeforeWin === null && save.sprint.wins === 1));

  const claimableSprintAchievements =
    run.phase === 'won'
      ? claimableAchievementIds(save).filter((id) => SPRINT_ACHIEVEMENT_IDS.includes(id))
      : [];

  return (
    <section aria-label="Hustle Sprint" className="relative z-10 mx-auto w-full max-w-6xl min-w-0 p-3 sm:p-4">
      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <SpriteButton
            glow
            fullWidth
            aria-label={`Tap to earn ${formatFull(gain)} coins`}
            disabled={!playing}
            onClick={() => {
              store.tapSprint();
            }}
          >
            <span>Tap</span>
            <span className="num">+{formatCompact(gain)}</span>
          </SpriteButton>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <SpritePanel role="region" aria-label="Sprint status" className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="num m-0 text-sm font-bold">
                Stage {run.stage} · Round {run.roundIndex + 1} of 3
              </p>
              <p className="m-0 text-sm font-bold">
                Score{' '}
                <span className="num" aria-label={`Score: ${formatFull(score)}`}>
                  {formatCompact(score)}
                </span>
              </p>
              <p className="m-0 text-sm font-semibold">
                Temporary coins{' '}
                <span className="num" aria-label={`Temporary coins: ${formatFull(run.round.coins)}`}>
                  {formatCompact(run.round.coins)}
                </span>
              </p>
              <PixelText
                text={clock.text}
                size={3}
                color="gold"
                label={`Time remaining ${String(clock.seconds)} seconds`}
              />
              <SpriteBar
                kind="timer"
                value={run.timeRemainingMs}
                max={CONSTANTS.SPRINT_ROUND_MS}
                label="Sprint timer"
              />
              <SpriteButton
                size="sm"
                className="ml-auto"
                disabled={!playing}
                onClick={() => {
                  store.sprintPause();
                }}
              >
                Pause
              </SpriteButton>
            </div>

            <SpriteBar
              className="mt-3"
              kind="pips"
              label="Round quota progress"
              value={earned}
              max={quota}
            />
            <p className="num m-0 mt-1 text-sm font-semibold">
              {`${formatCompact(earned)} / ${formatCompact(quota)}`}
              <span className="ml-2 font-sans">earned toward quota</span>
            </p>
          </SpritePanel>

          <div role="group" aria-label="Buy amount" className="flex flex-wrap gap-2">
            {BUY_MODES.map((mode) => (
              <SpriteButton
                key={String(mode)}
                size="sm"
                glow={buyMode === mode}
                aria-pressed={buyMode === mode}
                disabled={!playing}
                onClick={() => {
                  setBuyMode(mode);
                }}
              >
                {mode === 'max' ? 'Max' : `×${String(mode)}`}
              </SpriteButton>
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
            {cityDef.businessNames.map((name, tier) => {
              const level = run.round.levels[tier] ?? 0;
              const income = sprintIncomePerTier(run, tier);
              const nextCost = sprintNextCost(run, tier);
              const maxLevels = sprintMaxAffordableLevels(run, tier);
              const isMax = buyMode === 'max';
              const levelsToBuy = isMax ? maxLevels : buyMode;
              const cost = sprintBulkCost(run, tier, levelsToBuy);
              const affordableNow = levelsToBuy >= 1 && canAfford(run.round.coins, cost);
              const needed = affordableNow
                ? 0
                : Math.max(
                    0,
                    (levelsToBuy >= 1 ? cost : nextCost) - run.round.coins,
                  );
              const buyDisabled = !playing || !affordableNow;
              const buyLabel = isMax
                ? `Buy ${name} Max (+${String(maxLevels)} levels) for ${formatFull(cost)} coins`
                : `Buy ${name} ×${String(buyMode)} for ${formatFull(cost)} coins`;

              return (
                <SpritePanel
                  key={name}
                  role="article"
                  aria-label={name}
                  padded={false}
                  className={`min-w-0 p-3 ${affordableNow ? 'ring-4 ring-gold' : ''}`}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <h3 className="m-0 text-base font-extrabold">{name}</h3>
                    <span className="num text-sm font-bold">{`Lv ${String(level)}`}</span>
                  </div>
                  <p className="num m-0 mt-1 text-sm">{`${formatCompact(income)}/s income`}</p>
                  <p className="num m-0 mt-1 text-sm">
                    Next: {formatCompact(nextCost)} coins
                  </p>
                  {affordableNow ? (
                    <p className="m-0 mt-1 text-sm font-semibold">Affordable</p>
                  ) : (
                    <p className="m-0 mt-1 text-sm font-semibold">
                      {`Need ${formatFull(needed)} more`}
                    </p>
                  )}
                  <SpriteButton
                    glow={!buyDisabled}
                    className="mt-3 w-full"
                    aria-label={buyLabel}
                    disabled={buyDisabled}
                    onClick={() => {
                      store.buySprint(tier, buyMode);
                    }}
                  >
                    <span>{isMax ? 'Buy Max' : `Buy ×${String(buyMode)}`}</span>
                    {isMax ? (
                      <span className="num">+{maxLevels} Lv</span>
                    ) : (
                      <span className="num">{formatCompact(cost)} coins</span>
                    )}
                  </SpriteButton>
                </SpritePanel>
              );
            })}
          </div>
        </div>
      </div>

      {run.phase === 'round_intro' ? (
        <Modal
          titleId="sprint-round-intro-heading"
          dismissible={false}
          footer={
            <SpriteButton
              glow
              data-autofocus
              onClick={() => {
                store.beginSprintRound();
              }}
            >
              {`Start Round ${String(run.roundIndex + 1)}`}
            </SpriteButton>
          }
        >
          <h2 id="sprint-round-intro-heading" className="m-0 text-xl font-extrabold">
            {`Round ${String(run.roundIndex + 1)}`}
          </h2>
          <p className="num m-0 mt-2 text-sm font-semibold">
            {`Bankroll: ${formatFull(run.round.bankroll)} coins`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Quota: ${formatFull(run.round.quota)} earned coins`}
          </p>
          <p className="m-0 mt-1 text-sm font-semibold">60 seconds</p>
        </Modal>
      ) : null}

      {run.phase === 'round_clear' && nextRound !== null ? (
        <Modal
          titleId="sprint-round-clear-heading"
          dismissible={false}
          footer={
            <SpriteButton
              glow
              data-autofocus
              onClick={() => {
                store.startNextSprintRound();
              }}
            >
              {`Start Round ${String(run.roundIndex + 2)}`}
            </SpriteButton>
          }
        >
          <h2 id="sprint-round-clear-heading" className="m-0 text-xl font-extrabold">
            {`Round ${String(run.roundIndex + 1)} Clear!`}
          </h2>
          <p className="num m-0 mt-2 text-sm font-semibold">
            {`Round earned: ${formatFull(run.round.earned)} coins`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Total score: ${formatFull(score)}`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Next round bankroll: ${formatFull(nextRound.bankroll)} coins`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Next round quota: ${formatFull(nextRound.quota)} earned coins`}
          </p>
        </Modal>
      ) : null}

      {run.phase === 'paused' && modal?.kind === 'pause' ? (
        <Modal
          titleId="sprint-paused-heading"
          dismissible={false}
          footer={
            <>
              <SpriteButton
                glow
                data-autofocus
                onClick={() => {
                  store.sprintResume();
                }}
              >
                Resume
              </SpriteButton>
              <SpriteButton
                onClick={() => {
                  store.sprintRestart();
                }}
              >
                Restart Run
              </SpriteButton>
              <SpriteButton
                variant="danger"
                onClick={() => {
                  store.sprintQuit();
                }}
              >
                Quit to City
              </SpriteButton>
            </>
          }
        >
          <h2 id="sprint-paused-heading" className="m-0 text-xl font-extrabold">
            Paused
          </h2>
          <p className="m-0 mt-2 text-sm">The Sprint clock is stopped.</p>
        </Modal>
      ) : null}

      {run.phase === 'won' ? (
        <Modal
          titleId="sprint-won-heading"
          dismissible={false}
          footer={
            <>
              <SpriteButton
                glow
                data-autofocus
                onClick={() => {
                  store.viewSprintAchievements();
                }}
              >
                View Achievements
              </SpriteButton>
              <SpriteButton
                onClick={() => {
                  store.exitSprint();
                }}
              >
                Back to City
              </SpriteButton>
            </>
          }
        >
          <h2 id="sprint-won-heading" className="m-0 text-xl font-extrabold">
            Sprint Won!
          </h2>
          <p className="num m-0 mt-2 text-sm font-semibold">{`Score: ${formatFull(score)}`}</p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Best score: ${formatFull(save.sprint.bestScore)}`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">{`New Stage: ${String(save.sprint.stage)}`}</p>
          {mechanicNewlyUnlocked ? (
            <p className="m-0 mt-2 text-sm font-bold">Mechanic unlocked</p>
          ) : null}
          {claimableSprintAchievements.length > 0 ? (
            <div className="mt-3">
              <h3 className="m-0 text-base font-extrabold">Ready to claim</h3>
              <ul className="m-0 mt-2 flex flex-col gap-1 p-0">
                {claimableSprintAchievements.map((id) => {
                  const def = ACHIEVEMENT_DEFS.find((candidate) => candidate.id === id);
                  if (def === undefined) return null;
                  return (
                    <li key={id} className="text-sm font-semibold">
                      {def.name} · +{def.rp} Preview RP
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </Modal>
      ) : null}

      {run.phase === 'lost' ? (
        <Modal
          titleId="sprint-lost-heading"
          dismissible={false}
          footer={
            <>
              <SpriteButton
                glow
                data-autofocus
                onClick={() => {
                  store.sprintRetry();
                }}
              >
                Retry
              </SpriteButton>
              <SpriteButton
                onClick={() => {
                  store.exitSprint();
                }}
              >
                Back to City
              </SpriteButton>
            </>
          }
        >
          <h2 id="sprint-lost-heading" className="m-0 text-xl font-extrabold">
            Sprint Lost
          </h2>
          <p className="m-0 mt-2 text-sm font-semibold">
            {`Failed round: Round ${String(run.roundIndex + 1)}`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Earned: ${formatFull(run.round.earned)} / ${formatFull(run.round.quota)} quota`}
          </p>
          <p className="num m-0 mt-1 text-sm font-semibold">{`Score: ${formatFull(score)}`}</p>
          <p className="num m-0 mt-1 text-sm font-semibold">
            {`Best score: ${formatFull(save.sprint.bestScore)}`}
          </p>
        </Modal>
      ) : null}
    </section>
  );
}

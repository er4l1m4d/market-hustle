/**
 * Daily: streak ladder with its once-a-day claim plus today's three goals.
 *
 * All progress/reward values come from the pure daily helpers. While the
 * calendar is frozen (device date behind a stored day key) both the streak
 * claim and every goal claim are disabled and the frozen notice is shown.
 */

import { DAILY_TEMPLATE_DEFS, STREAK_REWARDS } from '../../game/config';
import { goalStatus, isCalendarFrozen, streakStatus } from '../../game/daily';
import { formatCompact, formatFull } from '../../game/format';
import type { Difficulty } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteBar } from '../kit/SpriteBar';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';

const FROZEN_MESSAGE = 'Day progress is frozen until the device date catches up.';
const BLOCKED_MESSAGE = 'Streak claim is blocked until the device date catches up.';

function flameSpriteForCycleDay(cycleDay: number): string {
  if (cycleDay >= 7) return 'flame_3';
  if (cycleDay >= 3) return 'flame_2';
  return 'flame_1';
}

function DifficultyIcon({ difficulty }: { difficulty: Difficulty }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 14 14',
    'aria-hidden': true,
    focusable: false,
  } as const;
  switch (difficulty) {
    case 'Easy':
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5" fill="currentColor" />
        </svg>
      );
    case 'Medium':
      return (
        <svg {...common}>
          <path d="M7 1 L13 7 L7 13 L1 7 Z" fill="currentColor" strokeLinejoin="round" />
        </svg>
      );
    case 'Hard':
      return (
        <svg {...common}>
          <path d="M7 1 L13 12 H1 Z" fill="currentColor" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function DailyTab() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  // The brief requires reading the device clock on every render so frozen /
  // streak state tracks the local date as soon as the store ticks.
  // eslint-disable-next-line react-hooks/purity
  const frozen = isCalendarFrozen(save, Date.now());
  // eslint-disable-next-line react-hooks/purity
  const streak = streakStatus(save, Date.now());
  const flameSprite = flameSpriteForCycleDay(streak.cycleDay);

  return (
    <section aria-label="Daily" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Daily</h2>

      <SpritePanel role="region" aria-label="Daily Streak" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SpriteIcon name={flameSprite} scale={2} />
            <h3 className="m-0 flex items-center gap-2 text-lg font-extrabold">
              Daily Streak
              <SpriteIcon name="cust_heart" scale={1} />
            </h3>
          </div>
          <span className="num flex items-center gap-1 text-sm font-bold">
            Day {streak.cycleDay} reward: +{streak.reward} Preview RP
            <SpriteIcon name="streak_freeze" scale={1} />
          </span>
        </div>

        <ol className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Streak rewards">
          {STREAK_REWARDS.map((reward, index) => {
            const day = index + 1;
            const current = day === streak.cycleDay;
            return (
              <li
                key={day}
                aria-current={current ? 'true' : undefined}
                className={`chip ${current ? '!bg-gold font-extrabold' : ''}`}
              >
                <span>Day {day}</span>
                <span className="num">+{reward} Preview RP</span>
              </li>
            );
          })}
        </ol>

        <div className="mt-3">
          {streak.claimedToday ? (
            <p className="m-0">
              <span className="chip">Claimed today</span>
            </p>
          ) : (
            <>
              <SpriteButton
                glow
                aria-label={`Claim streak reward ${String(streak.reward)} Preview RP`}
                disabled={streak.blockedBackwards || frozen}
                onClick={() => {
                  store.claimStreak();
                }}
              >
                Claim <span className="num">+{streak.reward} Preview RP</span>
              </SpriteButton>
              {frozen ? <p className="mt-2 text-sm font-semibold">{FROZEN_MESSAGE}</p> : null}
              {streak.blockedBackwards && !frozen ? (
                <p className="mt-2 text-sm font-semibold">{BLOCKED_MESSAGE}</p>
              ) : null}
            </>
          )}
          {streak.claimedToday && frozen ? (
            <p className="mt-2 text-sm font-semibold">{FROZEN_MESSAGE}</p>
          ) : null}
        </div>
      </SpritePanel>

      <section aria-label="Daily goals" className="flex min-w-0 flex-col gap-3">
        <h3 className="m-0 text-lg font-extrabold">Today’s goals</h3>

        {save.daily.goals.map((goal) => {
          const def = DAILY_TEMPLATE_DEFS.find((candidate) => candidate.id === goal.templateId);
          const label = def?.label ?? goal.templateId;
          const category = def?.category ?? '';
          const status = goalStatus(save, goal.templateId);
          const current = status.current;
          const target = status.target;
          const nowValue = Math.min(current, target);
          const done = status.claimed || status.claimable;

          return (
            <SpritePanel
              key={goal.templateId}
              role="article"
              data-template={goal.templateId}
              aria-label={label}
              className="min-w-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <SpriteIcon name={done ? 'goal_done' : 'goal_empty'} scale={2} />
                <h4 className="m-0 text-base font-extrabold">{label}</h4>
                {category !== '' ? <span className="chip">{category}</span> : null}
                <span className="chip">
                  <DifficultyIcon difficulty={goal.difficulty} />
                  {goal.difficulty}
                </span>
                <span className="num ml-auto text-sm font-bold">+{goal.rp} Preview RP</span>
              </div>

              <SpriteBar
                className="mt-3"
                kind="progress"
                tone="green"
                label={`${label}: ${formatFull(current)} of ${formatFull(target)} progress`}
                value={nowValue}
                max={target}
              />
              <p className="num m-0 mt-1 text-sm font-semibold">
                {`${formatCompact(current)}/${formatCompact(target)}`}
              </p>

              <div className="mt-3">
                {status.claimed ? (
                  <span className="chip">Claimed</span>
                ) : status.claimable ? (
                  <SpriteButton
                    glow
                    aria-label={`Claim ${label} goal`}
                    disabled={frozen}
                    onClick={() => {
                      store.claimGoal(goal.templateId);
                    }}
                  >
                    Claim <span className="num">+{goal.rp} Preview RP</span>
                  </SpriteButton>
                ) : (
                  <span className="chip">In progress</span>
                )}
              </div>
            </SpritePanel>
          );
        })}

        <p className="m-0 text-sm font-semibold">Resets at local midnight.</p>
        {frozen ? <p className="m-0 text-sm font-semibold">{FROZEN_MESSAGE}</p> : null}
      </section>
    </section>
  );
}

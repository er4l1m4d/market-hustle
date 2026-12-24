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

const FROZEN_MESSAGE = 'Day progress is frozen until the device date catches up.';
const BLOCKED_MESSAGE = 'Streak claim is blocked until the device date catches up.';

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

  return (
    <section aria-label="Daily" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <h2 className="m-0 text-xl font-extrabold">Daily</h2>

      <section aria-label="Daily Streak" className="panel min-w-0 p-3 sm:p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 text-lg font-extrabold">Daily Streak</h3>
          <span className="num text-sm font-bold">
            Day {streak.cycleDay} reward: +{streak.reward} Preview RP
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
              <button
                type="button"
                className="btn btn-gold"
                aria-label={`Claim streak reward ${String(streak.reward)} Preview RP`}
                disabled={streak.blockedBackwards || frozen}
                onClick={() => {
                  store.claimStreak();
                }}
              >
                Claim <span className="num">+{streak.reward} Preview RP</span>
              </button>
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
      </section>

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
          const pct = target > 0 ? Math.min(100, (nowValue / target) * 100) : 0;

          return (
            <article
              key={goal.templateId}
              data-template={goal.templateId}
              aria-label={label}
              className="panel min-w-0 p-3 sm:p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="m-0 text-base font-extrabold">{label}</h4>
                {category !== '' ? <span className="chip">{category}</span> : null}
                <span className="chip">
                  <DifficultyIcon difficulty={goal.difficulty} />
                  {goal.difficulty}
                </span>
                <span className="num ml-auto text-sm font-bold">+{goal.rp} Preview RP</span>
              </div>

              <div
                role="progressbar"
                aria-label={`${label}: ${formatFull(current)} of ${formatFull(target)} progress`}
                aria-valuemin={0}
                aria-valuemax={target}
                aria-valuenow={nowValue}
                className="mt-3 h-4 overflow-hidden rounded-[10px] border-2 border-ink bg-cream"
              >
                <div className="h-full bg-teal" style={{ width: `${String(pct)}%` }} />
              </div>
              <p className="num m-0 mt-1 text-sm font-semibold">
                {`${formatCompact(current)}/${formatCompact(target)}`}
              </p>

              <div className="mt-3">
                {status.claimed ? (
                  <span className="chip">Claimed</span>
                ) : status.claimable ? (
                  <button
                    type="button"
                    className="btn btn-gold"
                    aria-label={`Claim ${label} goal`}
                    disabled={frozen}
                    onClick={() => {
                      store.claimGoal(goal.templateId);
                    }}
                  >
                    Claim <span className="num">+{goal.rp} Preview RP</span>
                  </button>
                ) : (
                  <span className="chip">In progress</span>
                )}
              </div>
            </article>
          );
        })}

        <p className="m-0 text-sm font-semibold">Resets at local midnight.</p>
        {frozen ? <p className="m-0 text-sm font-semibold">{FROZEN_MESSAGE}</p> : null}
      </section>
    </section>
  );
}

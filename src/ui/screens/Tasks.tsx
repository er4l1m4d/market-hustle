/** Daily streak and goals, plus the 28-day season track. */
import { useState } from 'react';
import { DAILY_TEMPLATE_DEFS, STREAK_REWARDS } from '../../game/config';
import { goalStatus, isCalendarFrozen, streakStatus } from '../../game/daily';
import { formatCompact } from '../../game/format';
import { seasonNumber } from '../../game/season';
import { claimableCountsEqual, selectClaimableCounts } from '../../store/selectors';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { Bar, Button, Gems, ScreenTitle, Segmented } from '../kit';
import { useSeasonOverview } from '../providers';

export function Tasks() {
  const [view, setView] = useState<'daily' | 'season'>('daily');
  const counts = useGameSelector(selectClaimableCounts, claimableCountsEqual);
  return (
    <>
      <div className="px-3.5 pb-2">
        <ScreenTitle title="Tasks" sub="Finish goals, collect RP" />
        <Segmented
          label="Task list"
          value={view}
          onChange={setView}
          options={[
            { id: 'daily', label: 'Daily', badge: counts.goals },
            { id: 'season', label: 'Season' },
          ]}
        />
      </div>
      <div tabIndex={0} className="scroll">{view === 'daily' ? <Daily /> : <Season />}</div>
    </>
  );
}

function Daily() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  // Read the device clock on every render so frozen / streak state tracks the local date.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const frozen = isCalendarFrozen(save, now);
  const streak = streakStatus(save, now);

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-3" data-tour="tasks">
        <div className="mb-2 flex items-center gap-2">
          <Sprite name={streak.cycleDay >= 7 ? 'flame_3' : streak.cycleDay >= 3 ? 'flame_2' : 'flame_1'} scale={1.5} />
          <h3 className="title text-lg">Daily streak</h3>
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {STREAK_REWARDS.map((reward, i) => {
            const day = i + 1;
            const done = day < streak.cycleDay || (day === streak.cycleDay && streak.claimedToday);
            const today = day === streak.cycleDay;
            return (
              <li
                key={day}
                aria-current={today ? 'step' : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-[11px] ${
                  today ? 'bg-gold text-gold-ink shadow-[0_0_0_2px_var(--color-ink),inset_0_-4px_0_var(--color-gold-deep)]' : done ? 'bg-[#2f6b30] text-cream' : 'bg-paper text-ink'
                }`}
              >
                <span>D{day}</span>
                <Sprite name={done ? 'goal_done' : 'rp'} scale={1} />
                <span className="title text-xs">{reward}</span>
              </li>
            );
          })}
        </ol>
        <Button
          tone="gold"
          className="mt-3 w-full"
          disabled={streak.claimedToday || streak.blockedBackwards || frozen}
          onClick={() => {
            haptic('success');
            store.claimStreak();
          }}
        >
          {streak.claimedToday ? 'Come back tomorrow' : <>Claim <Gems amount={`+${String(streak.reward)}`} /></>}
        </Button>
      </section>

      <h3 className="section-title">Today’s goals</h3>
      {save.daily.goals.map((goal) => {
        const label = DAILY_TEMPLATE_DEFS.find((d) => d.id === goal.templateId)?.label ?? goal.templateId;
        const status = goalStatus(save, goal.templateId);
        return (
          <article key={goal.templateId} className={`card flex items-center gap-2.5 px-2.5 py-2 ${status.claimable ? 'card-ready' : ''}`}>
            <Sprite name={status.claimed ? 'goal_done' : 'goal_empty'} scale={2} />
            <div className="min-w-0 flex-1">
              <h4 className="text-sm leading-tight">{label}</h4>
              <Bar className="my-1" label={label} value={status.current} max={status.target} tone="green" />
              <p className="text-[11px] text-lilac">
                {formatCompact(Math.min(status.current, status.target))} / {formatCompact(status.target)} · {goal.difficulty}
              </p>
            </div>
            {status.claimable ? (
              <Button
                tone="gold"
                disabled={frozen}
                onClick={() => {
                  haptic('success');
                  store.claimGoal(goal.templateId);
                }}
              >
                <Gems amount={`+${String(goal.rp)}`} />
              </Button>
            ) : (
              <span className="title w-16 text-center text-sm text-lilac">
                {status.claimed ? 'Done' : <Gems amount={`+${String(goal.rp)}`} />}
              </span>
            )}
          </article>
        );
      })}
      <p className="text-center text-xs text-lilac">
        {frozen ? 'Paused until your device date catches up.' : 'New goals at midnight.'}
      </p>
    </div>
  );
}

function Season() {
  const store = useGameStore();
  const { status, data, error, reload } = useSeasonOverview();
  if (status === 'error') {
    return (
      <div className="text-center">
        <p className="mb-3">{error}</p>
        <Button onClick={reload}>Retry</Button>
      </div>
    );
  }
  if (!data) return <p className="text-center text-lilac">Loading season…</p>;
  const cap = data.tiers[data.tiers.length - 1]?.def.threshold ?? 400;

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-3 text-center">
        <Sprite name="trophy" scale={2.5} />
        <h3 className="title text-2xl">Season {data.seasonNumber}</h3>
        <p className="text-xs text-lilac">
          Ends in {Math.floor(data.countdownMs / 86_400_000)}d {Math.floor(data.countdownMs / 3_600_000) % 24}h · Rank #{data.rank}
        </p>
        <Bar className="mt-2 !h-3" label="Season points" value={data.points} max={cap} />
        <p className="title mt-1 text-sm">
          {data.points} / {cap} points
        </p>
      </section>

      <h3 className="section-title">Reward chests</h3>
      <ol className="grid grid-cols-3 gap-2.5">
        {data.tiers.map((tier) => (
          <li key={tier.def.id} className={`card flex flex-col items-center gap-1 p-2 ${tier.claimable ? 'card-ready' : ''}`}>
            <Sprite name={tier.claimed ? 'chest_open' : 'chest_closed'} scale={2} className={tier.claimable ? 'pulse-soft' : tier.reached ? '' : 'opacity-60'} />
            <span className="title text-sm">{tier.def.threshold} pts</span>
            {tier.claimable ? (
              <Button
                tone="gold"
                className="w-full !min-h-9 !px-1 !text-sm"
                aria-label={`Open the ${String(tier.def.threshold)} point chest`}
                onClick={() => {
                  haptic('success');
                  store.claimSeasonTier(tier.def.id);
                }}
              >
                Open
              </Button>
            ) : (
              <span className="flex min-h-9 items-center text-xs text-lilac">
                {tier.claimed ? 'Opened' : <Gems amount={`+${String(tier.def.rp)}`} />}
              </span>
            )}
          </li>
        ))}
      </ol>

      <h3 className="section-title">Season goals</h3>
      {data.goals.map((goal) => (
        <article key={goal.def.id} className={`card flex items-center gap-3 p-3 ${goal.claimable ? 'card-ready' : ''}`}>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm">{goal.def.title}</h4>
            <Bar className="my-1.5" label={goal.def.title} value={goal.progress} max={goal.def.target} tone="green" />
            <p className="text-[11px] text-lilac">
              {Math.min(goal.progress, goal.def.target)} / {goal.def.target} · +{goal.def.bonusPoints} pts · +{goal.def.rp} RP
            </p>
          </div>
          <Button
            tone="gold"
            className="w-20 shrink-0 !text-sm"
            disabled={!goal.claimable}
            onClick={() => {
              haptic('success');
              store.claimSeasonGoal(goal.def.id);
            }}
          >
            {goal.claimed ? 'Done' : 'Claim'}
          </Button>
        </article>
      ))}

      {data.history.length > 0 ? (
        <section className="card p-3 text-xs">
          <h3 className="title mb-1 text-base">Past seasons</h3>
          {[...data.history].reverse().map((e) => (
            <p key={e.seasonIndex} className="py-0.5 text-lilac">
              Season {seasonNumber(e.seasonIndex)}: {e.points} pts · rank #{e.rank} · +{e.rewardRp} RP
            </p>
          ))}
        </section>
      ) : null}
    </div>
  );
}

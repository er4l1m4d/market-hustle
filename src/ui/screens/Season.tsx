/** Seasons: the season card, its goals, reward chests and past seasons. */
import { formatDuration, formatFull } from '../../game/format';
import { seasonNumber } from '../../game/season';
import { useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { Bar, Button, ScreenTitle } from '../kit';
import { useSeasonOverview } from '../providers';

const SEASON_CAP = 400;

function tierState(tier: { claimed: boolean; reached: boolean; claimable: boolean }): string {
  if (tier.claimed) return 'Claimed';
  if (tier.reached && tier.claimable) return 'Ready';
  if (tier.reached) return 'Claim earlier rewards first';
  return 'Locked';
}

export function Season() {
  const store = useGameStore();
  const { status, data, error, reload } = useSeasonOverview();
  const overview = status === 'ready' ? data : null;

  return (
    <>
      <div className="flex items-center gap-3 px-3.5 pb-2">
        <Button tone="dark" aria-label="Back" className="!px-3.5 !text-2xl" onClick={() => { store.closeMoreView(); }}>
          ‹
        </Button>
        <ScreenTitle
          title={overview ? `Season ${String(overview.seasonNumber)}` : 'Seasons'}
          sub="Season goals and reward chests"
        />
      </div>
      <div tabIndex={0} className="scroll flex flex-col gap-3">
        {status === 'loading' ? <p className="text-center text-sm">Loading season…</p> : null}
        {status === 'error' ? (
          <div role="alert" className="flex flex-col items-stretch gap-3">
            <p className="text-center text-sm">{error ?? 'Season data unavailable'}</p>
            <Button tone="blue" onClick={reload}>
              Retry
            </Button>
          </div>
        ) : null}
        {overview ? (
          <>
            <section className="card shrink-0 px-4 py-3">
              <div className="flex items-center gap-3">
                <Sprite name="season_banner" scale={1.5} />
                <span className="min-w-0 flex-1">
                  <span className="title block text-lg">{formatFull(overview.points)} pts</span>
                  <span className="block text-xs text-lilac">
                    Rank #{overview.rank} · ends in {formatDuration(overview.countdownMs)}
                  </span>
                </span>
              </div>
              <Bar
                className="mt-2"
                label="Season points to cap"
                value={overview.points}
                max={SEASON_CAP}
                tone="gold"
              />
              <p className="mt-1 text-xs text-lilac">Cap: {SEASON_CAP} points</p>
            </section>

            <h3 className="title shrink-0 px-1 text-lg">Season goals</h3>
            {overview.goals.map((goal) => {
              const progress = Math.min(goal.progress, goal.def.target);
              return (
                <section key={goal.def.id} className="card flex flex-col gap-2 px-3 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-black">{goal.def.title}</span>
                      <span className="block text-xs text-lilac">
                        +{goal.def.bonusPoints} season points · +{goal.def.rp} RP
                      </span>
                    </span>
                    <span className="title shrink-0 text-sm">
                      {progress} / {goal.def.target}
                    </span>
                  </div>
                  <Bar
                    label={`${goal.def.title} progress`}
                    value={progress}
                    max={goal.def.target}
                    tone="green"
                  />
                  <Button
                    tone={goal.claimable ? 'gold' : 'dark'}
                    className="self-start"
                    aria-label={`Claim goal: ${goal.def.title}`}
                    disabled={!goal.claimable}
                    onClick={() => {
                      store.claimSeasonGoal(goal.def.id);
                    }}
                  >
                    {goal.claimed ? 'Claimed' : 'Claim'}
                  </Button>
                </section>
              );
            })}

            <h3 className="title shrink-0 px-1 text-lg">Season rewards</h3>
            {overview.tiers.map((tier) => (
              <section key={tier.def.id} className="card flex items-center gap-3 px-3 py-3">
                <Sprite name={tier.claimed ? 'chest_open' : 'chest_closed'} scale={2} />
                <span className="min-w-0 flex-1">
                  <span className="title block text-base">{tier.def.threshold} points</span>
                  <span className="block text-xs text-lilac">
                    +{tier.def.rp} RP · {tierState(tier)}
                  </span>
                </span>
                <Button
                  tone={tier.claimable ? 'gold' : 'dark'}
                  aria-label={`Claim season reward: ${String(tier.def.threshold)} points`}
                  disabled={!tier.claimable}
                  onClick={() => {
                    store.claimSeasonTier(tier.def.id);
                  }}
                >
                  {tier.claimed ? 'Claimed' : 'Claim'}
                </Button>
              </section>
            ))}

            <h3 className="title shrink-0 px-1 text-lg">Past seasons</h3>
            <section className="card shrink-0 px-4 py-3">
              {overview.history.length === 0 ? (
                <p className="text-sm text-lilac">No finished seasons yet.</p>
              ) : (
                <ol className="flex list-none flex-col gap-2 p-0">
                  {[...overview.history].reverse().map((entry) => (
                    <li key={entry.seasonIndex} className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-lilac">Season {seasonNumber(entry.seasonIndex)}</span>
                      <span className="title">
                        {formatFull(entry.points)} pts · #{entry.rank} · +{entry.rewardRp} RP
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        ) : null}
      </div>
    </>
  );
}

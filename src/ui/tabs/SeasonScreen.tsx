/**
 * Seasons: current season header, goals, reward chests and past seasons.
 *
 * The overview arrives asynchronously through `useSeasonOverview`; claims go
 * through the store, which applies them synchronously and notifies, so the
 * hook refreshes the view from the new save. The heading is focused when it
 * first appears after loading; MoreTab owns hub focus restoration.
 */

import {
  useCallback,
  useEffect,
  useRef,
  type ReactElement,
  type RefObject,
} from 'react';
import { formatDuration, formatFull } from '../../game/format';
import { seasonNumber } from '../../game/season';
import { useGameStore } from '../../store/useGame';
import { PixelText } from '../PixelText';
import { SpriteBar } from '../kit/SpriteBar';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';
import { useSeasonOverview } from '../providers';
import { BackButton } from './StoryScreen';

export interface SeasonScreenProps {
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

const SEASON_CAP = 400;

function tierStateText(tier: {
  claimed: boolean;
  reached: boolean;
  claimable: boolean;
}): string {
  if (tier.claimed) return 'Claimed';
  if (tier.reached && tier.claimable) return 'Ready';
  if (tier.reached) return 'Claim earlier rewards first';
  return 'Locked';
}

export function SeasonScreen({ headingRef }: SeasonScreenProps = {}): ReactElement {
  const store = useGameStore();
  const { status, data, error, reload } = useSeasonOverview();
  const localHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const mergedHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      localHeadingRef.current = node;
      if (headingRef) headingRef.current = node;
    },
    [headingRef],
  );

  const overview = status === 'ready' ? data : null;
  const headingReady = overview !== null;

  useEffect(() => {
    if (headingReady) localHeadingRef.current?.focus();
  }, [headingReady]);

  return (
    <section aria-label="Seasons" className="flex min-w-0 flex-col gap-3">
      <BackButton />
      {status === 'loading' ? (
        <p role="status" className="m-0 text-sm">
          Loading season…
        </p>
      ) : status === 'error' ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="m-0 text-sm">{error ?? 'Season data unavailable'}</p>
          <SpriteButton onClick={reload}>Retry</SpriteButton>
        </div>
      ) : overview !== null ? (
        <>
          <h2 tabIndex={-1} ref={mergedHeadingRef} className="m-0 text-xl font-extrabold">
            Season {overview.seasonNumber}
          </h2>

          <SpritePanel padded={false} className="p-3 sm:p-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <SpriteIcon name="season_banner" scale={2} />
                <PixelText
                  text={`SEASON ${String(overview.seasonNumber)}`}
                  size={2}
                  color="cream"
                  label={`Season ${String(overview.seasonNumber)}`}
                />
              </div>
              <p className="num m-0 text-sm font-semibold">
                Season ends in {formatDuration(overview.countdownMs)}
              </p>
              <p className="num m-0 text-base font-bold">
                <strong>{formatFull(overview.points)}</strong> season points
              </p>
              <SpriteBar
                kind="cap"
                value={overview.points}
                max={SEASON_CAP}
                label="Season points to cap"
              />
              <p className="m-0 text-xs font-semibold">Cap: {SEASON_CAP} points</p>
              <p className="num m-0 text-sm font-semibold">
                Rank #{overview.rank} this season
              </p>
            </div>
          </SpritePanel>

          <SpritePanel padded={false} className="p-3 sm:p-4">
            <h3 className="m-0 text-lg font-extrabold">Season goals</h3>
            <div className="mt-3 flex flex-col gap-3">
              {overview.goals.map((goal) => {
                const progress = Math.min(goal.progress, goal.def.target);
                return (
                  <SpritePanel key={goal.def.id}>
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="m-0 font-extrabold">{goal.def.title}</p>
                          <p className="m-0 text-sm">
                            +{goal.def.bonusPoints} season points · +{goal.def.rp} Preview RP
                          </p>
                        </div>
                        <p className="num m-0 shrink-0 text-sm font-bold">
                          {progress} / {goal.def.target}
                        </p>
                      </div>
                      <SpriteBar
                        kind="progress"
                        tone="green"
                        value={progress}
                        max={goal.def.target}
                        label={`${goal.def.title} progress`}
                      />
                      <SpriteButton
                        size="sm"
                        className="self-start"
                        aria-label={`Claim goal: ${goal.def.title}`}
                        disabled={!goal.claimable}
                        glow={goal.claimable}
                        onClick={() => {
                          store.claimSeasonGoal(goal.def.id);
                        }}
                      >
                        {goal.claimed ? 'Claimed' : 'Claim'}
                      </SpriteButton>
                    </div>
                  </SpritePanel>
                );
              })}
            </div>
          </SpritePanel>

          <SpritePanel padded={false} className="p-3 sm:p-4">
            <h3 className="m-0 text-lg font-extrabold">Season rewards</h3>
            <div className="mt-3 flex flex-col gap-3">
              {overview.tiers.map((tier) => (
                <SpritePanel key={tier.def.id}>
                  <div className="flex flex-wrap items-center gap-3">
                    <SpriteIcon
                      name={tier.claimed ? 'chest_open' : 'chest_closed'}
                      scale={2}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="num m-0 font-extrabold">{`${String(tier.def.threshold)} points`}</p>
                      <p className="m-0 text-sm">+{tier.def.rp} Preview RP</p>
                      <p className="m-0 text-xs font-bold">{tierStateText(tier)}</p>
                    </div>
                    <SpriteButton
                      size="sm"
                      aria-label={`Claim season reward: ${String(tier.def.threshold)} points`}
                      disabled={!tier.claimable}
                      glow={tier.claimable}
                      onClick={() => {
                        store.claimSeasonTier(tier.def.id);
                      }}
                    >
                      {tier.claimed ? 'Claimed' : 'Claim'}
                    </SpriteButton>
                  </div>
                </SpritePanel>
              ))}
            </div>
          </SpritePanel>

          <SpritePanel padded={false} className="p-3 sm:p-4">
            <h3 className="m-0 flex items-center gap-2 text-lg font-extrabold">
              <SpriteIcon name="icon_wallet" scale={1} />
              Past seasons
            </h3>
            {overview.history.length === 0 ? (
              <p className="m-0 mt-2 text-sm">No finished seasons yet.</p>
            ) : (
              <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
                {[...overview.history].reverse().map((entry) => (
                  <li key={entry.seasonIndex} className="text-sm font-semibold">
                    Season <span className="num">{seasonNumber(entry.seasonIndex)}</span> —{' '}
                    <span className="num">{formatFull(entry.points)}</span> pts — rank #
                    <span className="num">{entry.rank}</span> — +
                    <span className="num">{entry.rewardRp}</span> Preview RP
                  </li>
                ))}
              </ol>
            )}
          </SpritePanel>
        </>
      ) : null}
    </section>
  );
}

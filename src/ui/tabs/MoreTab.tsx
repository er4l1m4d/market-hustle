/**
 * More: hub of sub-screens (Story, Seasons, Rankings, Preview Tools, Settings,
 * New Game) plus lifetime records, onboarding replay and the Preview RP
 * disclaimer. This tab is main-game only: AppShell never renders it during
 * Sprint and the store guards every action here.
 *
 * MoreTab owns focus for the hub cards and the heading-focused sub-screens;
 * StoryScreen owns focus for the story list and chapter views.
 */

import { useEffect, useRef, type ReactElement } from 'react';
import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import { storyStatus } from '../../game/story';
import type { MoreView, SimSpeed } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { PixelText } from '../PixelText';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';
import { SettingsPanel } from '../modals/SettingsPanel';
import { RankingsScreen } from './RankingsScreen';
import { SeasonScreen } from './SeasonScreen';
import { BackButton, StoryScreen } from './StoryScreen';

const ENV_VERSION: unknown = import.meta.env.VITE_APP_VERSION;
const APP_VERSION =
  typeof ENV_VERSION === 'string' && ENV_VERSION.length > 0 ? ENV_VERSION : 'v0.1.0';

const SIM_SPEEDS: readonly SimSpeed[] = [1, 10, 100];

type HubCardView = Exclude<MoreView, 'hub' | 'chapter'>;

interface HubCardDef {
  label: string;
  icon: string;
  hint: string;
  view?: HubCardView;
  badge?: boolean;
}

function RecordRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="m-0">
        <span className="num text-sm font-bold" aria-label={`${label}: ${formatFull(value)}`}>
          {formatCompact(value)}
        </span>
      </dd>
    </div>
  );
}

export function MoreTab(): ReactElement {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const simSpeed = useGameSelector((snapshot) => snapshot.runtime.simSpeed);
  const moreView = useGameSelector((snapshot) => snapshot.runtime.moreView);
  const city = resolveCity(save.economy.relocationCount);
  const { counters } = save.economy;
  const hasNewChapter = storyStatus(save).some((entry) => entry.isNew);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const cardRefs = useRef<Partial<Record<MoreView, HTMLButtonElement | null>>>({});
  const lastCardViewRef = useRef<MoreView | null>(null);
  const previousViewRef = useRef<MoreView | null>(null);

  useEffect(() => {
    if (moreView === 'hub') {
      const lastCardView = lastCardViewRef.current;
      if (lastCardView !== null && previousViewRef.current !== null) {
        cardRefs.current[lastCardView]?.focus();
      }
    } else if (
      moreView === 'preview-tools' ||
      moreView === 'settings' ||
      moreView === 'season' ||
      moreView === 'rankings'
    ) {
      headingRef.current?.focus();
      lastCardViewRef.current = moreView;
    } else {
      // Remaining views are the Story list/chapter; StoryScreen handles focus.
      // Remembering 'story' returns focus to its hub card.
      lastCardViewRef.current = 'story';
    }
    previousViewRef.current = moreView;
  }, [moreView]);

  const hubCards: readonly HubCardDef[] = [
    {
      label: 'Story',
      icon: 'story_empty_pocket',
      hint: 'Read your market story.',
      view: 'story',
      ...(hasNewChapter ? { badge: true } : {}),
    },
    {
      label: 'Seasons',
      icon: 'chest_closed',
      hint: 'Season goals and reward chests.',
      view: 'season',
    },
    {
      label: 'Rankings',
      icon: 'trophy',
      hint: 'Season and Sprint leaderboards.',
      view: 'rankings',
    },
    {
      label: 'Preview Tools',
      icon: 'icon_wallet',
      hint: 'Preview-only simulation tools.',
      view: 'preview-tools',
    },
    {
      label: 'Settings',
      icon: 'toggle_on',
      hint: 'Sound, music and motion.',
      view: 'settings',
    },
    {
      label: 'New Game',
      icon: 'btn_close',
      hint: 'Reset progress, keep settings.',
    },
  ];

  let content: ReactElement;
  if (moreView === 'hub') {
    content = (
      <div data-testid="more-hub" className="flex min-w-0 flex-col gap-3">
        <h2 className="m-0 text-xl font-extrabold">More</h2>

        <SpritePanel padded={false} className="p-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {hubCards.map((card) => {
              const cardView = card.view;
              return (
                <button
                  key={card.label}
                  type="button"
                  aria-label={card.label}
                  ref={
                    cardView !== undefined
                      ? (element) => {
                          cardRefs.current[cardView] = element;
                        }
                      : undefined
                  }
                  className="sprite-hub-card relative isolate flex min-h-[44px] w-full flex-col items-center justify-center gap-1.5 px-2 py-3 text-center"
                  onClick={() => {
                    if (cardView !== undefined) store.openMoreView(cardView);
                    else store.openNewGame();
                  }}
                >
                  <SpriteIcon name={card.icon} scale={2} />
                  <PixelText
                    text={card.label.toUpperCase()}
                    size={1}
                    color="cream"
                    label={card.label}
                  />
                  <span className="text-xs font-semibold leading-snug">{card.hint}</span>
                  {card.badge === true ? (
                    <span
                      data-testid="story-new-badge"
                      className="absolute right-2 top-2 inline-flex items-center rounded-full border-2 border-ink bg-gold px-2 py-0.5 text-[11px] font-extrabold text-ink"
                    >
                      NEW
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </SpritePanel>

        <SpritePanel role="region" aria-label="Records" padded={false} className="p-3 sm:p-4">
          <h3 className="m-0 text-lg font-extrabold">Records</h3>
          <dl className="m-0 mt-3 flex flex-col gap-2">
            <RecordRow label="Lifetime coins" value={save.economy.lifetimeCoinsEarned} />
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-sm font-semibold">Current city</dt>
              <dd className="m-0">
                <span
                  className="text-sm font-bold"
                  aria-label={`Current city: ${city.name}`}
                >
                  {city.name}
                </span>
              </dd>
            </div>
            <RecordRow label="Relocations" value={save.economy.relocationCount} />
            <RecordRow label="Lifetime taps" value={counters.taps} />
            <RecordRow label="Levels bought" value={counters.levelsBought} />
            <RecordRow label="Ads watched" value={counters.adsWatched} />
            <RecordRow label="Offline hauls" value={counters.offlineHauls} />
            <RecordRow label="Sprint wins" value={save.sprint.wins} />
            <RecordRow label="Sprint stage" value={save.sprint.stage} />
            <RecordRow label="Sprint best score" value={save.sprint.bestScore} />
            <RecordRow label="Sprint winning days" value={save.sprint.winningDays.length} />
          </dl>
        </SpritePanel>

        <SpritePanel role="region" aria-label="How to Play" padded={false} className="p-3 sm:p-4">
          <h3 className="m-0 text-lg font-extrabold">How to Play</h3>
          <p className="mt-2 text-sm">Replay the short tour of tapping, buying and relocating.</p>
          <SpriteButton
            size="sm"
            className="mt-3"
            onClick={() => {
              store.replayOnboarding();
            }}
          >
            How to Play
          </SpriteButton>
        </SpritePanel>

        <SpritePanel
          role="region"
          aria-label="Preview disclaimer"
          padded={false}
          className="p-3 sm:p-4"
        >
          <h3 className="m-0 text-lg font-extrabold">About this preview</h3>
          <p className="mt-2 text-sm">
            Preview RP only — preview points with no cash value, no withdrawals, and no
            redemption. Reward ads are simulated previews; no real ad network is used.
          </p>
          <p className="num m-0 mt-3 text-sm font-semibold">
            Version <span>{APP_VERSION}</span>
          </p>
        </SpritePanel>
      </div>
    );
  } else if (moreView === 'story' || moreView === 'chapter') {
    content = <StoryScreen />;
  } else if (moreView === 'season') {
    content = <SeasonScreen headingRef={headingRef} />;
  } else if (moreView === 'rankings') {
    content = <RankingsScreen headingRef={headingRef} />;
  } else if (moreView === 'preview-tools') {
    content = (
      <section aria-label="Preview Tools" className="flex min-w-0 flex-col gap-3">
        <BackButton />
        <h2 tabIndex={-1} ref={headingRef} className="m-0 text-xl font-extrabold">
          Preview Tools
        </h2>
        <SpritePanel padded={false} className="p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Preview only</span>
          </div>
          <p className="mt-2 text-sm font-semibold">
            Preview tools do not represent real rewards or real ad behavior.
          </p>

          <div className="mt-4">
            <div role="group" aria-label="Sim speed" className="flex flex-wrap gap-2">
              {SIM_SPEEDS.map((speed) => (
                <SpriteButton
                  key={speed}
                  size="sm"
                  glow={simSpeed === speed}
                  aria-pressed={simSpeed === speed}
                  onClick={() => {
                    store.setSimSpeed(speed);
                  }}
                >
                  ×{speed}
                </SpriteButton>
              ))}
            </div>
            <p className="mt-2 text-sm">
              Sim speed affects the main world only — not Sprint, timers, ads, or caps.
            </p>
          </div>

          <div className="mt-4">
            <SpriteButton
              onClick={() => {
                store.simulateEightHours();
              }}
            >
              Simulate 8h away
            </SpriteButton>
            <p className="mt-2 text-sm">
              Opens the offline collect modal with an 8-hour simulated haul.
            </p>
          </div>

          <div className="mt-4">
            <SpriteButton
              variant="danger"
              onClick={() => {
                store.openNewGame();
              }}
            >
              New Game…
            </SpriteButton>
            <p className="mt-2 text-sm">
              Resets progress but keeps settings. Older saves are replaced only after confirming.
            </p>
          </div>
        </SpritePanel>
      </section>
    );
  } else {
    content = (
      <section aria-label="Settings" className="flex min-w-0 flex-col gap-3">
        <BackButton />
        <h2 tabIndex={-1} ref={headingRef} className="m-0 text-xl font-extrabold">
          Settings
        </h2>
        <SpritePanel padded={false} className="p-3 sm:p-4">
          <SettingsPanel />
        </SpritePanel>
      </section>
    );
  }

  return (
    <section aria-label="More" className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      {content}
    </section>
  );
}

/** Menu hub: story, leaderboards, records and settings. */
import { formatCompact, formatFull } from '../../game/format';
import type { RankedBoard } from '../../game/ranking';
import { resolveCity } from '../../game/relocation';
import { storyStatus } from '../../game/story';
import type { MoreView, SimSpeed } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { Button, ScreenTitle, Segmented, Stat } from '../kit';
import { useRankingBoards } from '../providers';
import { Season } from './Season';
import { useState, type ReactNode } from 'react';

function Page({ title, sub, onBack, children }: { title: string; sub?: string | undefined; onBack?: (() => void) | undefined; children: ReactNode }) {
  return (
    <>
      <div className="flex items-center gap-2 px-3 pb-1">
        {onBack ? (
          <Button tone="dark" aria-label="Back" className="!px-3.5 !text-2xl" onClick={onBack}>
            ‹
          </Button>
        ) : null}
        <ScreenTitle title={title} sub={sub} />
      </div>
      <div tabIndex={0} className="scroll flex flex-col gap-4">{children}</div>
    </>
  );
}

export function More() {
  const view = useGameSelector((s) => s.runtime.moreView);
  if (view === 'story' || view === 'chapter') return <Story />;
  if (view === 'rankings') return <Rankings />;
  if (view === 'season') return <Season />;
  if (view === 'settings' || view === 'preview-tools') return <Settings />;
  return <Hub />;
}

function Hub() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const newStory = storyStatus(save).some((e) => e.isNew);
  const items: { view: Exclude<MoreView, 'hub' | 'chapter'>; label: string; icon: string; badge?: boolean }[] = [
    { view: 'story', label: 'Story', icon: 'story_skyline', badge: newStory },
    { view: 'rankings', label: 'Ranks', icon: 'trophy' },
    { view: 'season', label: 'Seasons', icon: 'chest_closed' },
    { view: 'preview-tools', label: 'Tools', icon: 'item_gear' },
    { view: 'settings', label: 'Settings', icon: 'toggle_on' },
  ];
  const e = save.economy;

  return (
    <Page title="Menu">
      <div className="flex shrink-0 flex-col gap-3">
        {items.map((item) => (
          <button key={item.view} type="button" data-tour={item.view === 'story' ? 'more' : undefined} onClick={() => { store.openMoreView(item.view); }} className="card press relative flex min-h-16 items-center gap-3 px-2 py-2 text-left">
            <span className="tile h-12 w-12">
              <Sprite name={item.icon} scale={item.icon === 'toggle_on' ? 1.5 : item.icon === 'item_gear' ? 3 : 1.25} />
            </span>
            <span className="title flex-1 text-xl">{item.label}</span>
            {item.badge ? <span className="badge right-9">!</span> : null}
            <span aria-hidden="true" className="title pr-2 text-2xl">›</span>
          </button>
        ))}
      </div>
      <section className="card shrink-0 px-4 py-2">
        <Stat label="City" value={resolveCity(e.relocationCount).name} />
        <Stat label="Lifetime coins" value={formatCompact(e.lifetimeCoinsEarned)} />
        <Stat label="Moves" value={e.relocationCount} />
        <Stat label="Taps" value={formatCompact(e.counters.taps)} />
        <Stat label="Upgrades bought" value={formatCompact(e.counters.levelsBought)} />
        <Stat label="Sprint wins" value={save.sprint.wins} />
      </section>
      <Button tone="blue" className="shrink-0" onClick={() => { store.replayOnboarding(); }}>
        How to play
      </Button>
      <p className="text-center text-xs text-lilac">
        Demo build: RP has no cash value and ads are simulated. Progress is saved on this device.
      </p>
    </Page>
  );
}

function Story() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const view = useGameSelector((s) => s.runtime.moreView);
  const chapterId = useGameSelector((s) => s.runtime.storyChapterId);
  const chapters = storyStatus(save);
  const open = view === 'chapter' ? chapters.find((c) => c.def.id === chapterId) : undefined;

  if (open) {
    return (
      <Page title={open.def.title} sub={`Chapter ${String(open.def.number)}`} onBack={() => { store.openMoreView('story'); }}>
        <div className="tile mx-[3px] shrink-0 py-6 shadow-[0_0_0_3px_var(--color-ink)]">
          <Sprite name={open.def.scene} scale={5} />
        </div>
        <p className="card p-4 text-base leading-relaxed">{open.def.paragraph}</p>
      </Page>
    );
  }
  return (
    <Page title="Story" sub="From one stall to the skyline" onBack={() => { store.closeMoreView(); }}>
      {chapters.map(({ def, unlocked, isNew }) => (
        <button key={def.id} type="button" disabled={!unlocked} onClick={() => { store.openStoryChapter(def.id); }} className="card relative flex shrink-0 items-center gap-3 p-3 text-left">
          <Sprite name={def.scene} scale={2} className={unlocked ? '' : 'opacity-30 grayscale'} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-lilac">Chapter {def.number}</span>
            <span className="title block text-lg">{def.title}</span>
            {!unlocked ? <span className="block text-xs text-lilac">🔒 {def.unlockHint}</span> : null}
          </span>
          {isNew ? <span className="title bg-gold px-2 text-xs text-gold-ink">NEW</span> : null}
        </button>
      ))}
    </Page>
  );
}

function Board({ board }: { board: RankedBoard }) {
  const podium = [board.entries[1], board.entries[0], board.entries[2]];
  return (
    <>
      <div className="grid shrink-0 grid-cols-3 items-end gap-2 text-center">
        {podium.map((entry, i) =>
          entry ? (
            <div key={entry.id} className={`card flex flex-col items-center gap-1 px-1 ${i === 1 ? 'card-ready py-4' : 'py-2'}`}>
              <Sprite name={`rank_${String(entry.rank)}`} scale={i === 1 ? 3 : 2} />
              <span className="w-full truncate text-xs">{entry.isPlayer ? 'You' : entry.name}</span>
              <span className="plate">{formatCompact(entry.score)}</span>
            </div>
          ) : (
            <div key={i} />
          ),
        )}
      </div>
      <ol className="flex shrink-0 flex-col gap-1.5">
        {board.entries.slice(3).map((entry) => (
          <li key={entry.id} className={`flex items-center gap-3 mx-[3px] px-3 py-2 text-sm ${entry.isPlayer ? 'bg-gold text-gold-ink' : 'bg-panel'}`}>
            <span className="title w-6 text-right">{entry.rank}</span>
            <span className="min-w-0 flex-1 truncate">{entry.isPlayer ? 'You' : entry.name}</span>
            <span className="title">{formatFull(entry.score)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Rankings() {
  const store = useGameStore();
  const { data, error, reload } = useRankingBoards();
  const [tab, setTab] = useState<'season' | 'sprint'>('season');
  return (
    <Page title="Ranks" sub={data ? `Your rank: #${String(data[tab].playerRank)}` : undefined} onBack={() => { store.closeMoreView(); }}>
      <Segmented
        label="Leaderboard"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'season', label: 'This season' },
          { id: 'sprint', label: 'Sprint best' },
        ]}
      />
      {data ? <Board board={data[tab]} /> : error ? <Button onClick={reload}>Retry</Button> : <p className="text-center">Loading…</p>}
      <p className="text-center text-xs text-lilac">Rivals are computer players in this demo.</p>
    </Page>
  );
}

const TOGGLES = [
  { key: 'sfx', label: 'Sound effects' },
  { key: 'music', label: 'Music' },
  { key: 'reduceMotion', label: 'Reduce motion' },
] as const;

function Settings() {
  const store = useGameStore();
  const settings = useGameSelector((s) => s.save.settings);
  const speed = useGameSelector((s) => s.runtime.simSpeed);
  return (
    <Page title="Settings" onBack={() => { store.closeMoreView(); }}>
      <section className="card shrink-0 px-4">
        {TOGGLES.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="switch"
            aria-checked={settings[key]}
            onClick={() => { store.updateSettings({ [key]: !settings[key] }); }}
            className="flex min-h-14 w-full items-center justify-between border-b-2 border-dashed border-current/15 last:border-0"
          >
            <span>{label}</span>
            <Sprite name={settings[key] ? 'toggle_on' : 'toggle_off'} scale={2} />
          </button>
        ))}
      </section>
      <details className="card shrink-0 p-4">
        <summary className="title cursor-pointer">Demo tools</summary>
        <p className="my-2 text-xs text-lilac">For testing. Game speed:</p>
        <Segmented<SimSpeed>
          label="Game speed"
          value={speed}
          onChange={(v) => { store.setSimSpeed(v); }}
          options={[
            { id: 1, label: '×1' },
            { id: 10, label: '×10' },
            { id: 100, label: '×100' },
          ]}
        />
        <Button tone="blue" className="mt-3 w-full" onClick={() => { store.simulateEightHours(); }}>
          Simulate 8h away
        </Button>
      </details>
      <Button tone="red" className="shrink-0" onClick={() => { store.openNewGame(); }}>
        Reset progress
      </Button>
    </Page>
  );
}

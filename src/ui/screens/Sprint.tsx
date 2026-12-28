/** Hustle Sprint: the lobby and the one-screen 60 second arcade round. */
import { useState } from 'react';
import { claimableAchievementIds } from '../../game/achievements';
import { CITY_DEFS, CONSTANTS, SPRINT_STAGE_STEP } from '../../game/config';
import { canAfford } from '../../game/economy';
import { formatCompact, formatFull } from '../../game/format';
import { resolveCity } from '../../game/relocation';
import {
  createSprintRound,
  runScore,
  sprintBulkCost,
  sprintIncomePerSec,
  sprintMaxAffordableLevels,
} from '../../game/sprint';
import type { BuyMode } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { Sprite } from '../art';
import { haptic } from '../haptics';
import { Bar, Button, Coins, ScreenTitle, Segmented, Sheet, Stat } from '../kit';
import { TapStage } from '../TapStage';
import { BUY_MODES } from '../buyModes';

export function SprintLobby() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const { sprint } = save;
  return (
    <>
      <div className="px-3">
        <ScreenTitle title="Hustle Sprint" sub="A quick arcade challenge" />
      </div>
      <div tabIndex={0} className="scroll flex flex-col gap-4">
        <section className="card-night flex shrink-0 flex-col items-center gap-2 !bg-[#6d2c1c] px-4 py-5 text-center">
          <div className="flex items-end gap-2">
            <Sprite name="flame_1" scale={2} />
            <Sprite name="flame_3" scale={4} className="pulse-soft" />
            <Sprite name="flame_2" scale={2} />
          </div>
          <h3 className="title bg-night px-5 py-1 text-3xl text-gold">Stage {sprint.stage}</h3>
          <p className="text-sm">Quota ×{(1 + SPRINT_STAGE_STEP * (sprint.stage - 1)).toFixed(2)}</p>
        </section>

        <ol className="grid shrink-0 grid-cols-3 gap-2 text-center text-xs">
          {['3 rounds of 60 seconds', 'Tap & upgrade fast', 'Beat every quota'].map((text, i) => (
            <li key={text} className="card flex flex-col items-center gap-1 px-2 py-3">
              <span className="title flex h-7 w-7 items-center justify-center bg-gold text-[#3a2300]">{i + 1}</span>
              {text}
            </li>
          ))}
        </ol>

        <Button tone="ember" className="shrink-0 !min-h-16 !text-2xl" onClick={() => { store.startSprint(); }}>
          START SPRINT
        </Button>

        <section className="card shrink-0 px-4 py-2">
          <Stat label="Best score" value={formatCompact(sprint.bestScore)} />
          <Stat label="Wins" value={sprint.wins} />
          <Stat label="Rounds played" value={sprint.roundsPlayed} />
          <Stat
            label="Hustle Badge"
            value={
              save.achievements.claimedIds.includes('hustle-badge')
                ? '+5% tap ✓'
                : `${String(Math.min(5, sprint.winningDays.length))}/5 winning days`
            }
          />
        </section>
        <p className="text-center text-xs text-lilac">Sprint coins are temporary. Your empire is safe.</p>
      </div>
    </>
  );
}

export function SprintGame() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const run = useGameSelector((s) => s.runtime.sprint);
  const modal = useGameSelector((s) => s.runtime.modal);
  const [mode, setMode] = useState<BuyMode>(1);
  if (!run) return null;

  const city = resolveCity(save.economy.relocationCount);
  const def = CITY_DEFS[city.cityIndex] ?? CITY_DEFS[0];
  const playing = run.phase === 'playing';
  const gain = 1 + 0.05 * sprintIncomePerSec(run);
  const score = runScore(run);
  const seconds = Math.max(0, Math.ceil(run.timeRemainingMs / 1000));
  const round = run.roundIndex + 1;
  const next = run.roundIndex < 2 ? createSprintRound((run.roundIndex + 1) as 1 | 2, run.stage) : null;
  const awards = run.phase === 'won' ? claimableAchievementIds(save).length : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 px-3 pb-[calc(12px+var(--safe-bottom))] pt-[calc(10px+var(--safe-top))]">
      <header className="flex items-center justify-between gap-2">
        <div className="title text-sm leading-tight">
          Stage {run.stage}
          <br />
          <span className="text-lilac">Round {round}/3</span>
        </div>
        <div role="timer" className={`title bg-[#0e0a22] px-4 py-1 text-5xl tabular-nums shadow-[0_0_0_3px_#f57a35] ${seconds <= 10 ? 'text-[#ff6b52]' : 'text-gold'}`}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </div>
        <Button tone="dark" disabled={!playing} onClick={() => { store.sprintPause(); }} aria-label="Pause">
          ❚❚
        </Button>
      </header>
      <Bar label="Time left" value={run.timeRemainingMs} max={CONSTANTS.SPRINT_ROUND_MS} tone="ember" />

      <div className="card mx-[3px] px-3 py-2">
        <div className="mb-1 flex justify-between text-xs">
          <span>Quota</span>
          <span>
            {formatCompact(Math.floor(run.round.earned))} / {formatCompact(run.round.quota)}
          </span>
        </div>
        <Bar className="!h-3.5" label="Quota progress" value={run.round.earned} max={run.round.quota} tone="green" />
      </div>

      <TapStage
        cityIndex={city.cityIndex}
        levels={run.round.levels}
        gain={gain}
        disabled={!playing}
        onTap={() => { store.tapSprint(); }}
        className="mx-[3px] min-h-[110px] flex-1 shadow-[0_0_0_3px_#f57a35]"
      >
        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
          <Coins className="title bg-[#241a3a] px-4 py-1 text-2xl tabular-nums shadow-[0_0_0_2px_#ffc83d]">
            {formatCompact(Math.floor(run.round.coins))}
          </Coins>
        </div>
      </TapStage>

      <Segmented label="Buy amount" options={BUY_MODES} value={mode} onChange={setMode} />
      <ul className="grid grid-cols-3 gap-2.5">
        {def.businessNames.map((name, tier) => {
          const level = run.round.levels[tier] ?? 0;
          const count = mode === 'max' ? sprintMaxAffordableLevels(run, tier) : mode;
          const cost = sprintBulkCost(run, tier, Math.max(1, count));
          const can = playing && count >= 1 && canAfford(run.round.coins, cost);
          return (
            <li key={name}>
              <button
                type="button"
                disabled={!can}
                aria-label={`Buy ${name} for ${formatFull(cost)} coins`}
                onClick={() => {
                  haptic('buy');
                  store.buySprint(tier, mode);
                }}
                className={`card press relative !m-0 flex w-full flex-col items-center py-1 pb-2 ${can ? 'card-ready' : 'opacity-60'}`}
              >
                <Sprite name={`${String(def.businessIds[tier])}_icon`} atlas={city.atlasKey} scale={1} />
                <span className="title absolute left-2 top-1 text-xs">{level}</span>
                <Coins className="title text-sm">{formatCompact(cost)}</Coins>
              </button>
            </li>
          );
        })}
      </ul>

      {run.phase === 'round_intro' ? (
        <Sheet
          title={`Round ${String(round)}`}
          icon={<Sprite name="flame_3" scale={3} />}
          footer={
            <>
              <Button tone="green" autoFocus onClick={() => { store.beginSprintRound(); }}>
                GO!
              </Button>
              <Button tone="dark" onClick={() => { store.sprintQuit(); }}>
                Back to city
              </Button>
            </>
          }
        >
          <Stat label="Starting coins" value={formatFull(run.round.bankroll)} />
          <Stat label="Earn this much" value={formatFull(run.round.quota)} />
          <Stat label="Time" value="60 seconds" />
        </Sheet>
      ) : null}

      {run.phase === 'round_clear' && next ? (
        <Sheet
          title={`Round ${String(round)} clear!`}
          icon={<Sprite name="chest_open" scale={3} />}
          footer={
            <Button tone="green" autoFocus onClick={() => { store.startNextSprintRound(); }}>
              Start round {round + 1}
            </Button>
          }
        >
          <Stat label="Score" value={formatFull(Math.floor(score))} />
          <Stat label="Next starting coins" value={formatFull(next.bankroll)} />
          <Stat label="Next quota" value={formatFull(next.quota)} />
        </Sheet>
      ) : null}

      {run.phase === 'paused' && modal?.kind === 'pause' ? (
        <Sheet
          title="Paused"
          footer={
            <>
              <Button tone="green" autoFocus onClick={() => { store.sprintResume(); }}>
                Resume
              </Button>
              <Button tone="blue" onClick={() => { store.sprintRestart(); }}>
                Restart run
              </Button>
              <Button tone="red" onClick={() => { store.sprintQuit(); }}>
                Quit to city
              </Button>
            </>
          }
        />
      ) : null}

      {run.phase === 'won' ? (
        <Sheet
          title="Sprint won! 🎉"
          icon={<Sprite name="trophy" scale={4} />}
          footer={
            <>
              {awards > 0 ? (
                <Button tone="gold" onClick={() => { store.viewSprintAchievements(); }}>
                  Claim awards
                </Button>
              ) : null}
              <Button tone="green" autoFocus onClick={() => { store.exitSprint(); }}>
                Back to city
              </Button>
            </>
          }
        >
          <Stat label="Score" value={formatFull(Math.floor(score))} />
          <Stat label="Best" value={formatFull(Math.floor(save.sprint.bestScore))} />
          <Stat label="Next stage" value={save.sprint.stage} />
        </Sheet>
      ) : null}

      {run.phase === 'lost' ? (
        <Sheet
          title="Time's up!"
          icon={<Sprite name="icon_sleep" scale={3} />}
          footer={
            <>
              <Button tone="ember" autoFocus onClick={() => { store.sprintRetry(); }}>
                Try again
              </Button>
              <Button tone="dark" onClick={() => { store.exitSprint(); }}>
                Back to city
              </Button>
            </>
          }
        >
          <Stat label="Round reached" value={`${String(round)}/3`} />
          <Stat label="Earned" value={`${formatCompact(run.round.earned)} / ${formatCompact(run.round.quota)}`} />
          <Stat label="Score" value={formatFull(Math.floor(score))} />
        </Sheet>
      ) : null}
    </div>
  );
}

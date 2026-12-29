/** Toasts and every blocking sheet outside Sprint. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { AdPresentingProvider } from '../ads/RewardAdProvider';
import { CONSTANTS } from '../game/config';
import { formatCompact, formatDuration, formatFull } from '../game/format';
import { relocationPreview } from '../game/relocation';
import { useGameSelector, useGameStore } from '../store/useGame';
import { Sprite } from './art';
import { AvatarEditor } from './AvatarEditor';
import { haptic } from './haptics';
import { Bar, Button, Sheet, Stat } from './kit';

export function Toasts() {
  const store = useGameStore();
  const toasts = useGameSelector((s) => s.runtime.toasts);
  return (
    <div aria-live="polite" className="pointer-events-none absolute inset-x-3 top-[calc(7px+var(--safe-top))] z-[60] flex flex-col items-center gap-2">
      {toasts.slice(-1).map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => { store.dismissToast(t.id); }}
          className="drop-in pointer-events-auto flex min-h-11 max-w-full items-center gap-2 bg-cream px-3 py-1.5 text-left text-[13px] leading-tight text-ink shadow-[0_0_0_3px_#241a3a,0_0_0_5px_#ffc83d,0_9px_0_#0006]"
        >
          <Sprite name={t.tone === 'warn' ? 'toast_warn' : 'toast_ok'} scale={1.5} />
          {t.message.replace(/Preview RP/g, 'RP')}
        </button>
      ))}
    </div>
  );
}

const STEPS = [
  { icon: 'coin', scale: 5, title: 'Tap to sell', text: 'Tap your city to make sales and earn your first coins.' },
  { icon: 'badge_shop', scale: 4, title: 'Grow your street', text: 'Upgrades earn coins for you, even while you’re away. Your first business doubles income every 10 levels, the rest every 25.' },
  { icon: 'truck', scale: 3, title: 'Move up', text: 'Earn enough and move to a bigger city for a permanent bonus.' },
  { icon: 'badge_shop', scale: 4, title: 'Create your shopkeeper', text: 'This is your character in Brightport. Pick a look that feels like you. You can change it any time from Crew.' },
];

function Onboarding({ replay }: { replay: boolean }) {
  const store = useGameStore();
  const [step, setStep] = useState(0);
  const s = STEPS[step] ?? STEPS[0] ?? { icon: 'coin', scale: 5, title: '', text: '' };
  const last = step === STEPS.length - 1;
  return (
    <Sheet
      title={s.title}
      icon={
        <div className="tile h-28 w-28 shadow-[0_0_0_4px_#241a3a,0_0_0_8px_#ffc83d]">
          <Sprite name={s.icon} scale={s.scale} />
        </div>
      }
      footer={
        <>
          <Button
            tone={last ? 'green' : 'gold'}
            className="!min-h-14 !text-xl"
            onClick={() => {
              if (last) store.completeOnboarding(replay);
              else setStep(step + 1);
            }}
          >
            {last ? 'Start hustling!' : 'Next'}
          </Button>
          {!last ? (
            <button type="button" className="py-1 text-sm text-lilac" onClick={() => { setStep(STEPS.length - 1); }}>
              Skip tutorial
            </button>
          ) : null}
        </>
      }
    >
      <p>{s.text}</p>
      {step === STEPS.length - 1 ? <AvatarEditor defaultExpanded /> : null}
      <div className="mt-3 flex justify-center gap-2">
        {STEPS.map((x, i) => (
          <span key={x.title} className={`h-2 ${i === step ? 'w-6 bg-[#c24a12]' : 'w-2 bg-[#241a3a]/25'}`} />
        ))}
      </div>
    </Sheet>
  );
}

function Relocation() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const p = relocationPreview(save);
  return (
    <Sheet
      title={`Move to ${p.destination.name}?`}
      icon={<Sprite name="truck" scale={3} />}
      onClose={() => { store.cancelModal(); }}
      footer={
        <Button
          tone="gold"
          onClick={() => {
            haptic('success');
            store.confirmRelocation();
          }}
        >
          Move now
        </Button>
      }
    >
      <p className="mb-2">Coins and upgrades reset. Your bonus stays forever.</p>
      <Stat label="City bonus" value={`+${String(p.baseRampPct)}%`} />
      <Stat label="Stay bonus" value={`+${String(p.stayBonusPct)}%`} />
      {p.nextThresholdCoins !== null ? (
        <Stat label={`Wait for +${String(p.nextThresholdPct)}% stay`} value={`${formatCompact(p.nextThresholdCoins)} coins`} />
      ) : null}
    </Sheet>
  );
}

function AdSheet({ provider }: { provider: AdPresentingProvider }) {
  const snap = useSyncExternalStore(
    (l) => provider.subscribe(l),
    () => provider.getOverlaySnapshot(),
  );
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!snap.visible) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 100);
    return () => { clearInterval(id); };
  }, [snap]);
  if (!snap.visible) return null;
  const left = Math.min(snap.durationMs, Math.max(0, snap.endsAt - now));
  return (
    <Sheet title="Test ad playing" icon={<Sprite name="icon_watch_ad" scale={4} />} onClose={() => { provider.cancel(); }}>
      <p className="mb-3">
        Reward: ×2 income and +{CONSTANTS.AD_BOOST_RP} RP. No real ad is shown in this demo.
      </p>
      <Bar className="!h-4" label="Ad progress" value={snap.durationMs - left} max={snap.durationMs} />
      <p className="title mt-2 text-2xl">{Math.ceil(left / 1000)}s</p>
    </Sheet>
  );
}

/** One-time nudge that shows what the first relocation is worth. */
function RelocateHint() {
  const store = useGameStore();
  const save = useGameSelector((s) => s.save);
  const modal = useGameSelector((s) => s.runtime.modal);
  const sprint = useGameSelector((s) => s.runtime.sprint);
  const preview = relocationPreview(save);
  if (sprint !== null || modal !== null) return null;
  if (save.onboarding.tipsSeen.includes('relocate-hint')) return null;
  if (preview.canRelocate) return null;
  if (save.economy.cityLifetimeCoins < preview.targetCoins * 0.1) return null;
  return (
    <Sheet
      title="Time to think about moving"
      icon={<Sprite name="truck" scale={3} />}
      footer={
        <Button
          tone="gold"
          className="!min-h-14 !text-xl"
          autoFocus
          onClick={() => { store.markTipSeen('relocate-hint'); }}
        >
          Got it
        </Button>
      }
    >
      <p className="mb-2">You have earned 10% of what {preview.destination.name} needs. Moving resets coins and upgrades but keeps a permanent bonus.</p>
      <Stat label="Next city" value={preview.destination.name} />
      <Stat label="Permanent bonus" value={`+${String(preview.totalBonusPct)}%`} />
    </Sheet>
  );
}

export function Overlays() {
  const store = useGameStore();
  const modal = useGameSelector((s) => s.runtime.modal);
  const provider = store.getAdPresenter();
  return (
    <>
      {modal?.kind === 'onboarding' ? <Onboarding replay={modal.replay} /> : null}
      {modal?.kind === 'relocation' ? <Relocation /> : null}
      {modal?.kind === 'new-game' ? (
        <Sheet
          title="Start over?"
          onClose={() => { store.cancelModal(); }}
          footer={
            <>
              <Button tone="red" onClick={() => { store.confirmNewGame(); }}>
                Erase progress
              </Button>
              <Button tone="dark" onClick={() => { store.cancelModal(); }}>
                Keep playing
              </Button>
            </>
          }
        >
          Coins, cities, crew and RP will be erased. Settings stay.
        </Sheet>
      ) : null}
      {modal?.kind === 'offline' ? (
        <Sheet
          title="Welcome back!"
          icon={<Sprite name="icon_sleep" scale={4} />}
          footer={
            <Button
              tone="gold"
              className="!min-h-14 !text-xl"
              autoFocus
              onClick={() => {
                haptic('success');
                store.collectOffline();
              }}
            >
              Collect
            </Button>
          }
        >
          <p>While you were away your shops earned</p>
          <p className="title my-2 flex items-center justify-center gap-2 text-4xl text-[#8a5200]" aria-label={`${formatFull(modal.haul.totalCoins)} coins`}>
            <Sprite name="coin" />
            {formatCompact(modal.haul.totalCoins)}
          </p>
          <p className="text-xs">
            {formatDuration(modal.haul.countedMs)} counted{modal.haul.capped ? ' (offline limit reached)' : ''}
          </p>
        </Sheet>
      ) : null}
      <RelocateHint />
      {provider ? <AdSheet provider={provider} /> : null}
      <Toasts />
    </>
  );
}

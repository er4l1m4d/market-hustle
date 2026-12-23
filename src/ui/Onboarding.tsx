/**
 * Three-step onboarding. First run is non-dismissible (Skip only); replay is
 * read-only with a Close action. Both finish via `completeOnboarding`.
 */

import { useId, useState } from 'react';
import { useGameStore } from '../store/useGame';
import { Modal } from './Modal';
import { PixelText } from './PixelText';

export interface OnboardingProps {
  replay: boolean;
}

const STEPS: readonly string[] = [
  'Tap the market to earn coins.',
  'Buy upgrades and reach Lv 25 to unlock the next business.',
  'Relocate for permanent bonuses and try Hustle Sprint.',
];

export function Onboarding({ replay }: OnboardingProps) {
  const store = useGameStore();
  const [step, setStep] = useState(0);
  const headingId = useId();

  const finish = (): void => {
    store.completeOnboarding(replay);
  };
  const isLast = step === STEPS.length - 1;

  return (
    <Modal
      titleId={headingId}
      dismissible={replay}
      {...(replay
        ? {
            onClose: () => {
              store.completeOnboarding(true);
            },
          }
        : {})}
      closeLabel="Close dialog"
    >
      <h2 id={headingId} tabIndex={-1} data-autofocus className="m-0 text-xl">
        <PixelText text="HOW TO PLAY" size={2} label="How to Play" />
      </h2>
      <p className="mt-3 text-base font-semibold">{STEPS[step]}</p>
      <p className="num mt-1 text-sm">
        Step {step + 1} of {STEPS.length}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn"
          disabled={step === 0}
          onClick={() => {
            setStep((value) => Math.max(0, value - 1));
          }}
        >
          Back
        </button>
        <button
          type="button"
          className="btn btn-gold"
          onClick={() => {
            if (isLast) {
              finish();
            } else {
              setStep((value) => Math.min(STEPS.length - 1, value + 1));
            }
          }}
        >
          Next
        </button>
        {replay ? (
          <button type="button" className="btn" onClick={finish}>
            Close
          </button>
        ) : (
          <button type="button" className="btn" onClick={finish}>
            Skip
          </button>
        )}
      </div>
    </Modal>
  );
}

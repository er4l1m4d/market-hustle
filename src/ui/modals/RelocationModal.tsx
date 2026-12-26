/**
 * Relocation confirmation: preview numbers from the pure relocation rules.
 */

import { useId } from 'react';
import { formatCompact } from '../../game/format';
import { relocationPreview } from '../../game/relocation';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { Modal } from '../Modal';

export function RelocationModal() {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const headingId = useId();
  const preview = relocationPreview(save);

  const cancel = (): void => {
    store.cancelModal();
  };

  return (
    <Modal
      titleId={headingId}
      dismissible
      onClose={cancel}
      closeLabel="Close dialog"
      footer={
        <>
          <SpriteButton data-autofocus onClick={cancel}>
            Cancel
          </SpriteButton>
          <SpriteButton
            glow
            onClick={() => {
              store.confirmRelocation();
            }}
          >
            Relocate
          </SpriteButton>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <SpriteIcon name="truck" scale={2} />
        <h2 id={headingId} className="m-0 text-xl font-extrabold">
          Relocate to {preview.destination.name}?
        </h2>
      </div>
      <dl className="mt-3 flex flex-col gap-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Destination</dt>
          <dd className="m-0 font-bold">{preview.destination.name}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Base ramp</dt>
          <dd className="num m-0 font-bold">+{preview.baseRampPct}%</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Current stay bonus</dt>
          <dd className="num m-0 font-bold">+{preview.stayBonusPct}%</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Next threshold</dt>
          <dd className="m-0 text-right font-bold">
            {preview.nextThresholdCoins !== null && preview.nextThresholdPct !== null ? (
              <>
                +{preview.nextThresholdPct}% at{' '}
                <span className="num">{formatCompact(preview.nextThresholdCoins)} coins</span>
              </>
            ) : (
              'Max stay bonus reached'
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Total bonus</dt>
          <dd className="num m-0 font-bold">+{preview.totalBonusPct}%</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm font-semibold">
        Resets: coins, business levels, city progress
      </p>
      <p className="mt-1 text-sm">
        Kept: Preview RP, staff, achievements, daily/streak, Sprint records, settings
      </p>
    </Modal>
  );
}

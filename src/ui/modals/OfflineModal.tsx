/**
 * Blocking offline-earnings modal: one Collect action, no dismiss path.
 */

import { useId } from 'react';
import { formatDuration, formatFull } from '../../game/format';
import type { OfflineHaul } from '../../game/types';
import { useGameStore } from '../../store/useGame';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { Modal } from '../Modal';

export interface OfflineModalProps {
  haul: OfflineHaul;
}

export function OfflineModal({ haul }: OfflineModalProps) {
  const store = useGameStore();
  const headingId = useId();

  return (
    <Modal
      titleId={headingId}
      footer={
        <SpriteButton
          glow
          fullWidth
          data-autofocus
          onClick={() => {
            store.collectOffline();
          }}
        >
          Collect
        </SpriteButton>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <SpriteIcon name="icon_sleep" scale={2} />
        <h2 id={headingId} className="m-0 text-xl font-extrabold">
          Offline Earnings
        </h2>
        {haul.kind === 'simulated' ? <span className="chip">Preview simulation</span> : null}
      </div>
      <dl className="mt-3 flex flex-col gap-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Time away</dt>
          <dd className="num m-0 font-bold">{formatDuration(haul.rawElapsedMs)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Effective time counted</dt>
          <dd className="num m-0 font-bold">{formatDuration(haul.countedMs)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Cap reached</dt>
          <dd className="m-0 font-bold">{haul.capped ? 'Yes' : 'No'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Boosted time</dt>
          <dd className="num m-0 font-bold">{formatDuration(haul.boostedMs)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Normal time</dt>
          <dd className="num m-0 font-bold">{formatDuration(haul.normalMs)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Total coins</dt>
          <dd className="num m-0 font-bold" aria-label={`${formatFull(haul.totalCoins)} coins`}>
            {formatFull(haul.totalCoins)}
          </dd>
        </div>
      </dl>
    </Modal>
  );
}

/**
 * New-game confirmation: resets progress, keeps only settings.
 */

import { useId } from 'react';
import { useGameStore } from '../../store/useGame';
import { Modal } from '../Modal';

export function NewGameModal() {
  const store = useGameStore();
  const headingId = useId();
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
          <button type="button" className="btn" data-autofocus onClick={cancel}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-brick"
            onClick={() => {
              store.confirmNewGame();
            }}
          >
            New Game
          </button>
        </>
      }
    >
      <h2 id={headingId} className="m-0 text-xl font-extrabold">
        Start a new game?
      </h2>
      <p className="mt-3 text-sm">
        This resets coins, businesses, cities, Preview RP, Sprint/daily records, staff,
        achievements, onboarding and the save seed. Your SFX, Music and Reduce Motion
        settings are kept.
      </p>
    </Modal>
  );
}

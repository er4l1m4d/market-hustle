/**
 * New-game confirmation: resets progress, keeps only settings.
 */

import { useId } from 'react';
import { useGameStore } from '../../store/useGame';
import { SpriteButton } from '../kit/SpriteButton';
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
          <SpriteButton data-autofocus onClick={cancel}>
            Cancel
          </SpriteButton>
          <SpriteButton
            variant="danger"
            onClick={() => {
              store.confirmNewGame();
            }}
          >
            New Game
          </SpriteButton>
        </>
      }
    >
      <h2 id={headingId} className="m-0 text-xl font-extrabold">
        Start a new game?
      </h2>
      <p className="mt-3 text-sm">
        This resets coins, businesses, cities, Preview RP, Sprint/daily records, staff,
        achievements, onboarding and the save seed. Your Sound effects, Music and Reduce motion
        settings are kept.
      </p>
    </Modal>
  );
}

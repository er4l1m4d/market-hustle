/**
 * Seasons screen stub (Task 14): heading + Back so More hub routing and focus
 * work. Task 15 replaces this with the full seasons UI.
 */

import type { ReactElement, RefObject } from 'react';
import { BackButton } from './StoryScreen';

export interface SeasonScreenProps {
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

export function SeasonScreen({ headingRef }: SeasonScreenProps = {}): ReactElement {
  return (
    <section aria-label="Seasons" className="flex min-w-0 flex-col gap-3">
      <BackButton />
      <h2 tabIndex={-1} ref={headingRef} className="m-0 text-xl font-extrabold">
        Seasons
      </h2>
    </section>
  );
}

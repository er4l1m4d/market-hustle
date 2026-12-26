/**
 * Rankings screen stub (Task 14): heading + Back so More hub routing and
 * focus management work. Task 16 replaces this with the full rankings UI.
 */

import type { ReactElement, RefObject } from 'react';
import { BackButton } from './StoryScreen';

export interface RankingsScreenProps {
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

export function RankingsScreen({ headingRef }: RankingsScreenProps = {}): ReactElement {
  return (
    <section aria-label="Rankings" className="flex min-w-0 flex-col gap-3">
      <BackButton />
      <h2 tabIndex={-1} ref={headingRef} className="m-0 text-xl font-extrabold">
        Rankings
      </h2>
    </section>
  );
}

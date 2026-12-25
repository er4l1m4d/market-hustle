import { describe, expect, it } from 'vitest';
import type { SaveV1, StoryChapterId } from '../types';
import { STORY_CHAPTER_DEFS, STORY_CHAPTER_IDS, markChapterRead, storyStatus } from '../story';
import { makeSave } from '../../test/fixtures';

/** Fixed local noon; chapter unlocks never read the clock. */
const NOW = new Date(2027, 0, 5, 12, 0, 0).getTime();

/** A fresh save with zero progress in every dimension. */
const fresh = makeSave(NOW);

describe('storyStatus', () => {
  it('lists six chapters in order; Empty Pocket is the only fresh unlock', () => {
    const status = storyStatus(fresh);
    expect(status.map((chapter) => chapter.def.id)).toEqual([
      'empty_pocket',
      'first_stall',
      'first_hire',
      'moving_day',
      'first_branch',
      'skyline',
    ]);
    expect(status.map((chapter) => chapter.def.scene)).toEqual(
      STORY_CHAPTER_IDS.map((id) => `story_${id}`),
    );
    expect(status[0]).toMatchObject({ unlocked: true, read: false, isNew: true });
    expect(status.slice(1).every((chapter) => !chapter.unlocked && !chapter.read && !chapter.isNew)).toBe(
      true,
    );
  });

  it('pins the exact title, number, unlock hint and paragraph copy of all six chapters', () => {
    expect(
      STORY_CHAPTER_DEFS.map(({ number, title, unlockHint, paragraph }) => ({
        number,
        title,
        unlockHint,
        paragraph,
      })),
    ).toEqual([
      {
        number: 1,
        title: 'Empty Pocket',
        unlockHint: '',
        paragraph:
          'You have a few coins, one stall, and a city full of people who need something. Tap the market, make your first sale, and see what a little hustle can build.',
      },
      {
        number: 2,
        title: 'First Stall',
        unlockHint: 'Buy your first business level.',
        paragraph:
          'One level on the board means the market knows your name. Keep serving customers, stack up coins, and get ready for the next upgrade.',
      },
      {
        number: 3,
        title: 'First Hire',
        unlockHint: 'Unlock your first crew member.',
        paragraph:
          'Your first hire walks in with a perk and a plan. A good crew makes every sale go further, so check in with them from the Crew tab.',
      },
      {
        number: 4,
        title: 'Moving Day',
        unlockHint: 'Relocate to your next city.',
        paragraph:
          'The next city is open for business. A new market means new prices and fresh faces, while the progress you already earned comes along for the ride.',
      },
      {
        number: 5,
        title: 'First Branch',
        unlockHint: 'Own the fourth business (tier 3) in any city.',
        paragraph:
          'A fourth business in one city is more than a side project. You are running a real branch now, and the skyline is starting to notice.',
      },
      {
        number: 6,
        title: 'Skyline',
        unlockHint: 'Own an HQ Tower (tier 5) in any city.',
        paragraph:
          'An HQ Tower in your name changes the view. You built a market from an empty pocket into a skyline. Keep hustling at your own pace.',
      },
    ]);
  });

  it.each<[StoryChapterId, SaveV1, boolean]>([
    ['empty_pocket', fresh, true],
    ['first_stall', makeSave(NOW, { economy: { ...fresh.economy, bestLevelByTier: [1, 0, 0, 0, 0, 0] } }), true],
    // Crew and relocations alone never unlock First Stall.
    [
      'first_stall',
      makeSave(NOW, {
        economy: { ...fresh.economy, relocationCount: 3 },
        staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
      }),
      false,
    ],
    ['first_hire', makeSave(NOW, { staff: { unlockedIds: ['cashier'], claimedSetIds: [] } }), true],
    // A full board and relocations never unlock First Hire without crew.
    [
      'first_hire',
      makeSave(NOW, {
        economy: { ...fresh.economy, bestLevelByTier: [9, 9, 9, 9, 9, 9], relocationCount: 3 },
      }),
      false,
    ],
    ['moving_day', makeSave(NOW, { economy: { ...fresh.economy, relocationCount: 1 } }), true],
    // Levels and crew never unlock Moving Day without a relocation.
    [
      'moving_day',
      makeSave(NOW, {
        economy: { ...fresh.economy, bestLevelByTier: [9, 9, 9, 1, 0, 1] },
        staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
      }),
      false,
    ],
    ['first_branch', makeSave(NOW, { economy: { ...fresh.economy, bestLevelByTier: [9, 9, 9, 1, 0, 0] } }), true],
    ['first_branch', makeSave(NOW, { economy: { ...fresh.economy, bestLevelByTier: [9, 9, 9, 0, 0, 0] } }), false],
    // bestLevelByTier is a lifetime best, so an HQ from an earlier city stays
    // unlocked after relocating on.
    [
      'skyline',
      makeSave(NOW, {
        economy: { ...fresh.economy, relocationCount: 2, bestLevelByTier: [0, 0, 0, 0, 0, 1] },
      }),
      true,
    ],
    [
      'skyline',
      makeSave(NOW, {
        economy: { ...fresh.economy, relocationCount: 2, bestLevelByTier: [9, 9, 9, 9, 9, 0] },
      }),
      false,
    ],
  ])('unlocks %s only from its own progress', (id, save, unlocked) => {
    const status = storyStatus(save).find((chapter) => chapter.def.id === id);
    if (status === undefined) throw new Error(`chapter ${id} is missing from the story`);
    expect(status.unlocked).toBe(unlocked);
  });
});

describe('markChapterRead', () => {
  it('refuses locked chapters, marks read once and emits chapterRead once', () => {
    const locked = markChapterRead(fresh, 'first_hire');
    expect(locked).toMatchObject({ ok: false, reason: 'locked', events: [] });
    expect(locked.state).toEqual(fresh);

    const first = markChapterRead(
      makeSave(NOW, { staff: { unlockedIds: ['cashier'], claimedSetIds: [] } }),
      'first_hire',
    );
    expect(first.ok).toBe(true);
    expect(first.state.story.readIds).toEqual(['first_hire']);
    expect(first.events).toEqual([{ type: 'chapterRead', chapterId: 'first_hire' }]);
    expect(storyStatus(first.state).find((chapter) => chapter.def.id === 'first_hire')).toMatchObject({
      unlocked: true,
      read: true,
      isNew: false,
    });

    const again = markChapterRead(first.state, 'first_hire');
    expect(again.ok).toBe(true);
    expect(again.events).toEqual([]);
    expect(again.state.story.readIds).toEqual(['first_hire']);
  });
});

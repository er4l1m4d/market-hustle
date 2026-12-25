import { describe, expect, it } from 'vitest';
import type { SaveV1, StoryChapterId } from '../types';
import { STORY_CHAPTER_IDS, markChapterRead, storyStatus } from '../story';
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

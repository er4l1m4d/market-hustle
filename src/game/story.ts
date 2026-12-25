/**
 * Story chapters: definitions, unlock predicates and read-state transitions.
 *
 * Pure module: no React, DOM, storage, audio, clock or RNG. Unlock predicates
 * read lifetime-best progress, so a chapter once unlocked stays unlocked.
 */

import type { GameEvent, SaveV1, StoryChapterId } from './types';

export interface StoryChapterDef {
  id: StoryChapterId;
  number: number;
  title: string;
  /** Art scene key; always `story_${id}`. */
  scene: string;
  paragraph: string;
  unlockHint: string;
}

export const STORY_CHAPTER_IDS: readonly StoryChapterId[] = [
  'empty_pocket',
  'first_stall',
  'first_hire',
  'moving_day',
  'first_branch',
  'skyline',
];

export const STORY_CHAPTER_DEFS: readonly StoryChapterDef[] = [
  {
    id: 'empty_pocket',
    number: 1,
    title: 'Empty Pocket',
    scene: 'story_empty_pocket',
    paragraph:
      'You have a few coins, one stall, and a city full of people who need something. Tap the market, make your first sale, and see what a little hustle can build.',
    unlockHint: '',
  },
  {
    id: 'first_stall',
    number: 2,
    title: 'First Stall',
    scene: 'story_first_stall',
    paragraph:
      'One level on the board means the market knows your name. Keep serving customers, stack up coins, and get ready for the next upgrade.',
    unlockHint: 'Buy your first business level.',
  },
  {
    id: 'first_hire',
    number: 3,
    title: 'First Hire',
    scene: 'story_first_hire',
    paragraph:
      'Your first hire walks in with a perk and a plan. A good crew makes every sale go further, so check in with them from the Crew tab.',
    unlockHint: 'Unlock your first crew member.',
  },
  {
    id: 'moving_day',
    number: 4,
    title: 'Moving Day',
    scene: 'story_moving_day',
    paragraph:
      'The next city is open for business. A new market means new prices and fresh faces, while the progress you already earned comes along for the ride.',
    unlockHint: 'Relocate to your next city.',
  },
  {
    id: 'first_branch',
    number: 5,
    title: 'First Branch',
    scene: 'story_first_branch',
    paragraph:
      'A fourth business in one city is more than a side project. You are running a real branch now, and the skyline is starting to notice.',
    unlockHint: 'Own the fourth business (tier 3) in any city.',
  },
  {
    id: 'skyline',
    number: 6,
    title: 'Skyline',
    scene: 'story_skyline',
    paragraph:
      'An HQ Tower in your name changes the view. You built a market from an empty pocket into a skyline. Keep hustling at your own pace.',
    unlockHint: 'Own an HQ Tower (tier 5) in any city.',
  },
];

export function chapterUnlocked(save: SaveV1, id: StoryChapterId): boolean {
  switch (id) {
    case 'empty_pocket':
      return true;
    case 'first_stall':
      return save.economy.bestLevelByTier.some((level) => level >= 1);
    case 'first_hire':
      return save.staff.unlockedIds.length > 0;
    case 'moving_day':
      return save.economy.relocationCount > 0;
    case 'first_branch':
      return (save.economy.bestLevelByTier[3] ?? 0) >= 1;
    case 'skyline':
      return (save.economy.bestLevelByTier[5] ?? 0) >= 1;
  }
}

export interface StoryChapterStatus {
  def: StoryChapterDef;
  unlocked: boolean;
  read: boolean;
  /** Unlocked but not read yet: the "new" badge in the story list. */
  isNew: boolean;
}

export function storyStatus(save: SaveV1): StoryChapterStatus[] {
  return STORY_CHAPTER_DEFS.map((def) => {
    const unlocked = chapterUnlocked(save, def.id);
    const read = save.story.readIds.includes(def.id);
    return { def, unlocked, read, isNew: unlocked && !read };
  });
}

export interface StoryTransitionResult {
  state: SaveV1;
  ok: boolean;
  reason?: 'locked';
  events: GameEvent[];
}

/** Mark a chapter read; locked or already-read chapters leave the save as is. */
export function markChapterRead(save: SaveV1, id: StoryChapterId): StoryTransitionResult {
  if (!chapterUnlocked(save, id)) {
    return { state: save, ok: false, reason: 'locked', events: [] };
  }
  if (save.story.readIds.includes(id)) {
    return { state: save, ok: true, events: [] };
  }
  return {
    state: {
      ...save,
      story: { readIds: [...save.story.readIds, id] },
    },
    ok: true,
    events: [{ type: 'chapterRead', chapterId: id }],
  };
}

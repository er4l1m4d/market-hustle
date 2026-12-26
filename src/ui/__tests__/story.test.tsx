/**
 * More hub navigation, sub-screen focus management and Story chapters.
 *
 * The common atlas and 2D canvas context are mocked with a per-canvas
 * recording context so StoryCard draw calls can be attributed and mapped back
 * to atlas sprite names.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { STORY_CHAPTER_DEFS } from '../../game/story';
import type { GameEvent } from '../../game/types';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import { clearAtlasHookCache } from '../kit/atlas';
import { MoreTab } from '../tabs/MoreTab';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function makeAtlas(): Atlas {
  const sprites: Record<string, AtlasSprite> = {};
  let slot = 0;
  const add = (name: string, w: number, h: number): void => {
    // 160px-wide slots keep every source rect unique even for the 128px plate.
    sprites[name] = { name, x: slot * 160, y: 0, w, h, frames: 1, fps: 0 };
    slot += 1;
  };
  add('chapter_card', 128, 112);
  for (const id of [
    'empty_pocket',
    'first_stall',
    'first_hire',
    'moving_day',
    'first_branch',
    'skyline',
  ]) {
    add(`story_${id}`, 32, 32);
  }
  add('panel_9slice', 24, 24);
  add('toggle_on', 24, 16);
  add('toggle_off', 24, 16);
  add('button_normal', 48, 16);
  add('button_pressed', 48, 16);
  add('button_disabled', 48, 16);
  add('button_glow', 48, 16);
  add('icon_wallet', 24, 24);
  add('chest_closed', 24, 24);
  add('trophy', 24, 24);
  add('btn_close', 16, 16);
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    add(`font_${char}`, 5, 7);
  }
  add('font_dot', 5, 7);
  add('font_comma', 5, 7);
  add('font_plus', 5, 7);
  add('font_colon', 5, 7);
  return {
    image: { width: slot * 160, height: 128 } as unknown as CanvasImageSource,
    sprites,
    json: {
      image: 'test-atlas.png',
      size: [slot * 160, 128],
      sprites: Object.values(sprites),
    },
  };
}

const ATLAS = makeAtlas();

interface DrawImageCall {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

class RecordingContext {
  imageSmoothingEnabled = true;
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  globalAlpha = 1;
  drawImageCalls: DrawImageCall[] = [];
  translateCalls: number[][] = [];
  saveCount = 0;
  restoreCount = 0;

  save(): void {
    this.saveCount += 1;
  }

  restore(): void {
    this.restoreCount += 1;
  }

  translate(x: number, y: number): void {
    this.translateCalls.push([x, y]);
  }

  setTransform(): void {
    return undefined;
  }

  clearRect(): void {
    return undefined;
  }

  fillRect(): void {
    return undefined;
  }

  drawImage(
    _image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void {
    this.drawImageCalls.push({ sx, sy, sw, sh, dx, dy, dw, dh });
  }
}

let contexts = new WeakMap<HTMLCanvasElement, RecordingContext>();

function requireCanvas(element: HTMLElement): HTMLCanvasElement {
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error('Expected a canvas element');
  }
  return element;
}

function recordedContext(canvas: HTMLCanvasElement): RecordingContext {
  const context = contexts.get(canvas);
  if (!context) throw new Error('No recording context for canvas');
  return context;
}

function spriteNameAt(atlas: Atlas, sx: number, sy: number): string | null {
  for (const sprite of Object.values(atlas.sprites)) {
    if (sx >= sprite.x && sx < sprite.x + sprite.w && sy >= sprite.y && sy < sprite.y + sprite.h) {
      return sprite.name;
    }
  }
  return null;
}

function drawnSpriteNames(canvas: HTMLCanvasElement): string[] {
  const context = contexts.get(canvas);
  if (!context) return [];
  return context.drawImageCalls.map((call) => spriteNameAt(ATLAS, call.sx, call.sy) ?? 'unknown');
}

function renderMore(handle: TestStoreHandle) {
  handle.store.setTab('more');
  return renderWithStore(<MoreTab />, handle.store);
}

beforeEach(() => {
  clearAtlasHookCache();
  contexts = new WeakMap();
  loadAtlasMock.mockImplementation(() => Promise.resolve(ATLAS));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ): RenderingContext | null {
    if (contextId !== '2d') return null;
    let context = contexts.get(this);
    if (!context) {
      context = new RecordingContext();
      contexts.set(this, context);
    }
    return context as unknown as RenderingContext;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class implements ResizeObserver {
      private readonly callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe(): void {
        this.callback(
          [{ contentRect: { width: 320, height: 120 } } as unknown as ResizeObserverEntry],
          this,
        );
      }
      unobserve(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('More hub', () => {
  it('shows the hub heading, six cards, the story badge, Records and How to Play', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    expect(screen.getByTestId('more-hub')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'More', level: 2 })).toBeTruthy();
    expect(screen.getByTestId('story-new-badge')).toHaveTextContent('NEW');

    const hub = screen.getByTestId('more-hub');
    const hubCards = within(hub)
      .getAllByRole('button')
      .slice(0, 6)
      .map((button) => button.getAttribute('aria-label'));
    expect(hubCards).toEqual([
      'Story',
      'Seasons',
      'Rankings',
      'Preview Tools',
      'Settings',
      'New Game',
    ]);
    for (const label of hubCards) {
      expect(screen.getByRole('button', { name: label ?? '' })).toBeTruthy();
    }

    expect(screen.getByRole('heading', { name: 'Records' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'How to Play' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'How to Play' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'New Game' }));
    expect(handle.store.getSnapshot().runtime.modal).toEqual({ kind: 'new-game' });
    handle.store.dispose();
  });
});

describe('Story list', () => {
  it('opens from the hub with heading focus, only unlocked chapters clickable and hints visible', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Story' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('story');

    const heading = screen.getByRole('heading', { name: 'Story' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);

    const emptyPocket = screen.getByRole('button', { name: 'Empty Pocket' });
    expect(within(emptyPocket).getByTestId('story-new-badge-empty_pocket')).toHaveTextContent(
      'NEW',
    );
    await waitFor(() => {
      expect(emptyPocket.querySelector('canvas[data-sprite="story_empty_pocket"]')).not.toBeNull();
    });

    for (const def of STORY_CHAPTER_DEFS) {
      if (def.id === 'empty_pocket') continue;
      expect(screen.queryByRole('button', { name: def.title })).toBeNull();
      const locked = screen.getByRole('group', { name: `${def.title} (locked)` });
      expect(within(locked).getByText(`Chapter ${String(def.number)}`)).toBeTruthy();
      expect(within(locked).getByText(def.title)).toBeTruthy();
      expect(within(locked).getByText(def.unlockHint)).toBeTruthy();
      expect(within(locked).queryByRole('button')).toBeNull();
    }
    handle.store.dispose();
  });

  it('returns from the Story list to the hub and focuses the Story card', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Story' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Story' }));

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Story' }));
    handle.store.dispose();
  });

  it('returns to the hub on Escape from the list and from a chapter', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Story' }));
    act(() => {
      handle.store.handleEscape(NOW);
    });
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Story' }));

    await user.click(screen.getByRole('button', { name: 'Story' }));
    await user.click(screen.getByRole('button', { name: 'Empty Pocket' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('chapter');
    act(() => {
      handle.store.handleEscape(NOW);
    });
    const after = handle.store.getSnapshot();
    expect(after.runtime.moreView).toBe('hub');
    expect(after.runtime.storyChapterId).toBeNull();
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Story' }));
    handle.store.dispose();
  });

  it('keeps locked chapters unclickable and ignores locked chapter ids in the store', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Story' }));
    expect(screen.queryByRole('button', { name: 'First Hire' })).toBeNull();
    const locked = screen.getByRole('group', { name: 'First Hire (locked)' });
    expect(within(locked).getByText('Unlock your first crew member.')).toBeTruthy();

    act(() => {
      handle.store.openStoryChapter('first_hire', NOW);
    });
    const after = handle.store.getSnapshot();
    expect(after.runtime.moreView).toBe('story');
    expect(after.runtime.storyChapterId).toBeNull();
    expect(after.save.story.readIds).not.toContain('first_hire');
    handle.store.dispose();
  });
});

describe('Story chapter', () => {
  it('opens a chapter, records it read, draws the card and restores focus on Back', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const events: GameEvent[] = [];
    const unsubscribe = handle.store.subscribeEvents((event) => {
      events.push(event);
    });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Story' }));
    await user.click(screen.getByRole('button', { name: 'Empty Pocket' }));

    const snapshot = handle.store.getSnapshot();
    expect(snapshot.runtime.moreView).toBe('chapter');
    expect(snapshot.runtime.storyChapterId).toBe('empty_pocket');
    expect(snapshot.save.story.readIds).toContain('empty_pocket');

    const heading = screen.getByRole('heading', { name: 'Empty Pocket' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);

    const def = STORY_CHAPTER_DEFS.find((entry) => entry.id === 'empty_pocket');
    if (!def) throw new Error('Missing empty_pocket chapter definition');
    expect(screen.getByText(def.paragraph)).toBeTruthy();

    const card = screen.getByRole('img', { name: 'Empty Pocket chapter card' });
    expect(card.tagName).toBe('CANVAS');
    expect(card).toHaveAttribute('width', '256');
    expect(card).toHaveAttribute('height', '224');
    expect(card).toHaveClass('pixelated');
    expect(card).toHaveStyle({ imageRendering: 'pixelated' });
    const cardCanvas = requireCanvas(card);

    await waitFor(() => {
      expect(drawnSpriteNames(cardCanvas)).toContain('chapter_card');
    });
    const context = recordedContext(cardCanvas);
    const expectedGlyphs = 'EMPTYPOCKET'.split('').map((char) => `font_${char}`);
    expect(drawnSpriteNames(cardCanvas)).toEqual([
      'chapter_card',
      'story_empty_pocket',
      ...expectedGlyphs,
    ]);
    expect(context.drawImageCalls[0]).toMatchObject({ dx: 0, dy: 0, dw: 256, dh: 224 });
    expect(context.drawImageCalls[1]).toMatchObject({ dx: 64, dy: 26, dw: 64, dh: 64 });
    expect(context.translateCalls).toContainEqual([0, 182]);
    expect(context.imageSmoothingEnabled).toBe(false);

    expect(events).toEqual([{ type: 'chapterRead', chapterId: 'empty_pocket' }]);

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('story');
    expect(handle.store.getSnapshot().runtime.storyChapterId).toBeNull();

    const chapterButton = screen.getByRole('button', { name: 'Empty Pocket' });
    expect(document.activeElement).toBe(chapterButton);
    expect(screen.queryByTestId('story-new-badge-empty_pocket')).toBeNull();
    expect(within(chapterButton).getByText('Read')).toBeTruthy();

    await user.click(chapterButton);
    expect(handle.store.getSnapshot().runtime.moreView).toBe('chapter');
    expect(events).toEqual([{ type: 'chapterRead', chapterId: 'empty_pocket' }]);
    expect(
      handle.store.getSnapshot().save.story.readIds.filter((id) => id === 'empty_pocket'),
    ).toHaveLength(1);
    unsubscribe();
    handle.store.dispose();
  });

  it('clears the hub story badge once the only unlocked chapter is read', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    expect(screen.getByTestId('story-new-badge')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Story' }));
    await user.click(screen.getByRole('button', { name: 'Empty Pocket' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(screen.queryByTestId('story-new-badge')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Story' }));
    handle.store.dispose();
  });
});

describe('More sub-screens', () => {
  it('opens Settings with heading focus, the named switches and hint, and restores focus on Back', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('settings');
    const heading = screen.getByRole('heading', { name: 'Settings' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);

    const sound = screen.getByRole('switch', { name: 'Sound effects' });
    const music = screen.getByRole('switch', { name: 'Music' });
    const motion = screen.getByRole('switch', { name: 'Reduce motion' });
    expect(sound).toHaveAttribute('aria-checked', 'true');
    expect(music).toHaveAttribute('aria-checked', 'true');
    expect(motion).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Calms stage animation and screen effects.')).toBeTruthy();

    await user.click(sound);
    expect(sound).toHaveAttribute('aria-checked', 'false');
    expect(handle.store.getSnapshot().save.settings.sfx).toBe(false);
    await user.click(motion);
    expect(motion).toHaveAttribute('aria-checked', 'true');
    expect(handle.store.getSnapshot().save.settings.reduceMotion).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Settings' }));
    handle.store.dispose();
  });

  it('opens Preview Tools with heading focus, sim speeds and modal actions, and restores focus on Back', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Preview Tools' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('preview-tools');
    const heading = screen.getByRole('heading', { name: 'Preview Tools' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);
    expect(screen.getByText('Preview only')).toBeTruthy();

    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '×10' }));
    expect(screen.getByRole('button', { name: '×10' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(handle.store.getSnapshot().runtime.simSpeed).toBe(10);

    await user.click(screen.getByRole('button', { name: 'New Game…' }));
    expect(handle.store.getSnapshot().runtime.modal).toEqual({ kind: 'new-game' });
    act(() => {
      handle.store.cancelModal(NOW);
    });
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Simulate 8h away' }));
    const offline = handle.store.getSnapshot();
    expect(offline.runtime.modal?.kind).toBe('offline');
    expect(offline.runtime.pendingOffline?.kind).toBe('simulated');
    act(() => {
      handle.store.collectOffline(NOW);
    });
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview Tools' }));
    handle.store.dispose();
  });

  it('opens Seasons and Rankings with heading focus and restores their hub cards on Back', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderMore(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('season');
    const seasonHeading = await screen.findByRole('heading', { name: /Season \d+/ });
    await waitFor(() => {
      expect(document.activeElement).toBe(seasonHeading);
    });
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Seasons' }));

    await user.click(screen.getByRole('button', { name: 'Rankings' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('rankings');
    const rankingsHeading = await screen.findByRole('heading', { name: 'Rankings' });
    await screen.findByRole('heading', { name: 'This Season' });
    await waitFor(() => {
      expect(document.activeElement).toBe(rankingsHeading);
    });
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rankings' }));
    handle.store.dispose();
  });
});

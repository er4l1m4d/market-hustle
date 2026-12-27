/**
 * Story: chapter list and reader views, plus the StoryCard canvas.
 *
 * The list shows six chapters from `STORY_CHAPTER_DEFS`; locked chapters are
 * honest non-interactive groups with their unlock hint visible. Opening an
 * unlocked chapter marks it read through the store and renders the chapter
 * card (static canvas, no animation loop) and paragraph. StoryScreen owns
 * focus for the story/chapter views; MoreTab owns hub and other screens.
 */

import { useEffect, useRef, type ReactElement } from 'react';
import type { Atlas } from '../../art/atlas';
import { drawPixelText } from '../../art/cityStage';
import {
  STORY_CHAPTER_DEFS,
  storyStatus,
  type StoryChapterDef,
} from '../../game/story';
import type { StoryChapterId } from '../../game/types';
import { useGameSelector, useGameStore } from '../../store/useGame';
import { PixelText } from '../PixelText';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';
import { useAtlas } from '../kit/atlas';

export interface BackButtonProps {
  onClick?: () => void;
}

/** Sub-screen back control: closes the More view unless `onClick` overrides it. */
export function BackButton({ onClick }: BackButtonProps = {}): ReactElement {
  const store = useGameStore();
  return (
    <SpriteButton
      size="sm"
      className="self-start"
      onClick={() => {
        if (onClick !== undefined) onClick();
        else store.closeMoreView();
      }}
    >
      <SpriteIcon name="btn_close" scale={1} />
      <PixelText text="BACK" size={1} color="cream" label="Back" />
    </SpriteButton>
  );
}

function drawSpriteAt(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  name: string,
  x: number,
  y: number,
  scale: number,
): boolean {
  const sprite = atlas.sprites[name];
  if (!sprite) return false;
  ctx.drawImage(
    atlas.image,
    sprite.x,
    sprite.y,
    sprite.w,
    sprite.h,
    x,
    y,
    sprite.w * scale,
    sprite.h * scale,
  );
  return true;
}

// eslint-disable-next-line react-refresh/only-export-components -- pure canvas painter exported for tests
export function drawStoryCard(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  def: StoryChapterDef,
): void {
  // 2x destination: chapter_card 128x112 -> 256x224 at (0,0)
  drawSpriteAt(ctx, atlas, 'chapter_card', 0, 0, 2);
  // story scene 32x32 at logical (32,13) -> dest (64,26), 64x64
  drawSpriteAt(ctx, atlas, def.scene, 64, 26, 2);
  // title glyphs at logical y=91 -> 182 px, size 2 (16 px tall, 12 px per char)
  ctx.save();
  ctx.translate(0, 182);
  drawPixelText(ctx, atlas, def.title.toUpperCase(), { size: 2, color: 'cream' });
  ctx.restore();
}

export interface StoryCardProps {
  def: StoryChapterDef;
}

/** Static 256x224 chapter card canvas; blank while the atlas loads or fails. */
export function StoryCard({ def }: StoryCardProps): ReactElement {
  const atlas = useAtlas('common');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!atlas) return;
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, 256, 224);
    drawStoryCard(context, atlas, def);
  }, [atlas, def]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={224}
      role="img"
      aria-label={`${def.title} chapter card`}
      className="pixelated block max-w-full"
      style={{ width: 256, height: 224, imageRendering: 'pixelated' }}
    />
  );
}

export function StoryScreen(): ReactElement {
  const store = useGameStore();
  const save = useGameSelector((snapshot) => snapshot.save);
  const moreView = useGameSelector((snapshot) => snapshot.runtime.moreView);
  const storyChapterId = useGameSelector((snapshot) => snapshot.runtime.storyChapterId);
  const status = storyStatus(save);

  const listHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const chapterHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const cardRefs = useRef<Partial<Record<StoryChapterId, HTMLButtonElement | null>>>({});
  const lastChapterRef = useRef<StoryChapterId | null>(null);
  const previousViewRef = useRef<'list' | 'chapter' | null>(null);

  const chapterDef =
    moreView === 'chapter' && storyChapterId !== null
      ? (STORY_CHAPTER_DEFS.find((def) => def.id === storyChapterId) ?? null)
      : null;
  const view: 'list' | 'chapter' = chapterDef !== null ? 'chapter' : 'list';

  useEffect(() => {
    if (view === 'chapter') {
      if (storyChapterId !== null) lastChapterRef.current = storyChapterId;
      chapterHeadingRef.current?.focus();
    } else if (previousViewRef.current === 'chapter' && lastChapterRef.current !== null) {
      // Returning from a chapter: put focus back on the chapter that was open.
      cardRefs.current[lastChapterRef.current]?.focus();
    } else if (previousViewRef.current === null) {
      // Entering Story from the hub.
      listHeadingRef.current?.focus();
    }
    previousViewRef.current = view;
  }, [view, storyChapterId]);

  if (view === 'chapter' && chapterDef !== null) {
    return (
      <section aria-label={chapterDef.title} className="flex min-w-0 flex-col gap-3">
        <BackButton
          onClick={() => {
            store.openMoreView('story');
          }}
        />
        <h2 tabIndex={-1} ref={chapterHeadingRef} className="m-0 text-xl font-extrabold">
          {chapterDef.title}
        </h2>
        <StoryCard def={chapterDef} />
        <SpritePanel padded={false} className="p-3 sm:p-4">
          <p className="m-0 text-base leading-relaxed">{chapterDef.paragraph}</p>
        </SpritePanel>
      </section>
    );
  }

  return (
    <section aria-label="Story" className="flex min-w-0 flex-col gap-3">
      <BackButton />
      <h2 tabIndex={-1} ref={listHeadingRef} className="m-0 text-xl font-extrabold">
        Story
      </h2>
      <p className="m-0 text-sm">
        Chapters from your first stall to the skyline. New chapters unlock as your market grows.
      </p>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {status.map(({ def, unlocked, read, isNew }) => (
          <li key={def.id} data-testid={`story-card-${def.id}`}>
            {unlocked ? (
              <button
                type="button"
                aria-label={def.title}
                ref={(el) => {
                  cardRefs.current[def.id] = el;
                }}
                className="sprite-panel relative isolate flex w-full items-center gap-3 p-3 text-left"
                onClick={() => {
                  store.openStoryChapter(def.id);
                }}
              >
                <SpriteIcon name={def.scene} scale={2} />
                <span className="min-w-0 flex-1">
                  <span className="chip">Chapter {def.number}</span>
                  <span className="mt-1 block font-extrabold">{def.title}</span>
                </span>
                {isNew ? (
                  <span
                    data-testid={`story-new-badge-${def.id}`}
                    className="inline-flex shrink-0 items-center rounded-full border-2 border-ink bg-gold px-2 py-0.5 text-xs font-extrabold text-ink"
                  >
                    NEW
                  </span>
                ) : read ? (
                  <span className="shrink-0 text-sm font-bold">Read</span>
                ) : null}
              </button>
            ) : (
              <div
                role="group"
                aria-label={`${def.title} (locked)`}
                className="sprite-panel relative isolate flex w-full items-center gap-3 p-3"
              >
                <span className="opacity-60">
                  <SpriteIcon name={def.scene} scale={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="chip">Chapter {def.number}</span>
                  <span className="mt-1 block font-extrabold">{def.title}</span>
                  <p className="mt-1 text-sm">{def.unlockHint}</p>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

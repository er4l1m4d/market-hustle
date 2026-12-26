/**
 * Rankings: This Season and all-time Sprint Best leaderboards.
 *
 * Boards arrive asynchronously through `useRankingBoards`; the view renders
 * each board as returned by the provider (no client-side re-sorting, ties
 * stay in provider order). The heading is focused when the boards first
 * become ready after loading; MoreTab owns hub focus restoration.
 */

import {
  useCallback,
  useEffect,
  useRef,
  type ReactElement,
  type RefObject,
} from 'react';
import { formatFull } from '../../game/format';
import type { RankedBoard, RankingEntry } from '../../game/ranking';
import { SpriteButton } from '../kit/SpriteButton';
import { SpriteIcon } from '../kit/SpriteIcon';
import { SpritePanel } from '../kit/SpritePanel';
import { useRankingBoards } from '../providers';
import { BackButton } from './StoryScreen';

export interface RankingsScreenProps {
  headingRef?: RefObject<HTMLHeadingElement | null>;
}

interface RankRowProps {
  entry: RankingEntry;
}

function RankRow({ entry }: RankRowProps): ReactElement {
  const isPlayer = entry.isPlayer;
  return (
    <li
      data-testid={`rank-row-${entry.id}`}
      aria-current={isPlayer ? 'true' : undefined}
      className={`${
        isPlayer ? 'rank-row rank-row-player' : 'rank-row'
      } flex items-center gap-2 px-2 py-1.5 text-sm font-semibold`}
    >
      <span className="num w-6 shrink-0 text-right font-bold">{entry.rank}</span>{' '}
      {entry.rank <= 3 ? <SpriteIcon name={`rank_${String(entry.rank)}`} scale={1} /> : null}
      <span className="min-w-0 flex-1 truncate">{entry.name}</span>{' '}
      <span className="num shrink-0 font-bold">{formatFull(entry.score)}</span>
      {isPlayer ? <span className="rank-you shrink-0">You</span> : null}
    </li>
  );
}

interface BoardSectionProps {
  title: string;
  board: RankedBoard;
  subline: string;
}

const PODIUM_ORDER = ['order-2 pb-4', 'order-1', 'order-3'] as const;

function BoardSection({ title, board, subline }: BoardSectionProps): ReactElement {
  const podiumEntries = board.entries.slice(0, 3);
  return (
    <section aria-label={title} className="min-w-0">
      <SpritePanel padded={false} className="p-3 sm:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="m-0 text-lg font-extrabold">{title}</h3>
            <p className="num m-0 text-sm font-bold">
              {`Your rank: #${String(board.playerRank)}`}
            </p>
          </div>
          <p className="m-0 text-sm">{subline}</p>

          <div
            role="group"
            aria-label={`${title} top three`}
            className="flex flex-col items-center gap-2"
          >
            <SpriteIcon name="podium" scale={2} />
            <ol className="m-0 grid w-full list-none grid-cols-3 items-end gap-2 p-0">
              {podiumEntries.map((entry, index) => (
                <li
                  key={entry.id}
                  data-player={entry.isPlayer ? 'true' : undefined}
                  className={`rank-podium-item flex flex-col items-center gap-1 p-2 text-center text-xs font-semibold ${
                    PODIUM_ORDER[index] ?? ''
                  }${entry.isPlayer ? ' rank-player' : ''}`}
                >
                  <div className="flex items-center gap-1">
                    <SpriteIcon name={`rank_${String(index + 1)}`} scale={2} />
                    {index === 0 ? <SpriteIcon name="trophy" scale={2} /> : null}
                  </div>
                  <span className="min-w-0 max-w-full break-words font-bold">
                    {entry.name}
                  </span>
                  <span className="num font-bold">{formatFull(entry.score)}</span>
                  {entry.isPlayer ? <span className="rank-you">You</span> : null}
                </li>
              ))}
            </ol>
          </div>

          <ol
            aria-label={`${title} standings`}
            className="m-0 flex list-none flex-col gap-1 p-0"
          >
            {board.entries.map((entry) => (
              <RankRow key={entry.id} entry={entry} />
            ))}
          </ol>
        </div>
      </SpritePanel>
    </section>
  );
}

export function RankingsScreen({ headingRef }: RankingsScreenProps = {}): ReactElement {
  const { status, data, error, reload } = useRankingBoards();
  const localHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const mergedHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      localHeadingRef.current = node;
      if (headingRef) headingRef.current = node;
    },
    [headingRef],
  );

  const boards = status === 'ready' ? data : null;
  const headingReady = boards !== null;

  useEffect(() => {
    if (headingReady) localHeadingRef.current?.focus();
  }, [headingReady]);

  return (
    <section aria-label="Rankings" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton />
        <h2 tabIndex={-1} ref={mergedHeadingRef} className="m-0 text-xl font-extrabold">
          Rankings
        </h2>
      </div>
      {status === 'loading' ? (
        <p role="status" className="m-0 text-sm">
          Loading rankings…
        </p>
      ) : status === 'error' ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="m-0 text-sm">{error ?? 'Ranking data unavailable'}</p>
          <SpriteButton onClick={reload}>Retry</SpriteButton>
        </div>
      ) : boards !== null ? (
        <>
          <BoardSection
            title="This Season"
            board={boards.season}
            subline={`Season ${String(boards.seasonNumber)} · ${String(boards.season.entries.length)} hustlers`}
          />
          <BoardSection
            title="Sprint Best"
            board={boards.sprint}
            subline="All-time best Sprint scores"
          />
        </>
      ) : null}
    </section>
  );
}

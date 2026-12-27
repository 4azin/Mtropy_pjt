import { useState } from 'react';
import { Trophy } from 'lucide-react';
import {
  TOP_RANK_LIMIT,
  type MovieTile,
  type Planet,
  type UnfoldInteractionMode,
} from '../../types/cinema';
import { getArchiveSlotOrder } from '../../lib/rankingShift';
import { HexTile } from './HexTile';

type AllGridFilter = 'ALL' | 'UNRANKED' | 'TOP10';

interface AllGridProps {
  planet: Planet;
  mode: UnfoldInteractionMode;
  onMovieTap: (tileIndex: number) => void;
  onEmptyArchiveTap: () => void;
}

type GridCell =
  | { kind: 'ranked'; tile: MovieTile }
  | { kind: 'unranked'; tile: MovieTile }
  | { kind: 'empty'; key: string; virtualIdx: number }
  | { kind: 'spacer'; key: string };

/**
 * Splits cells into strictly alternating honeycomb rows (4, 3, 4, 3...).
 * Pads only the final row with spacers so every tile nests cleanly into notches.
 */
function buildHoneycombCells(cells: GridCell[], startWithFour: boolean): GridCell[][] {
  const rows: GridCell[][] = [];
  let cursor = 0;
  let fourCols = startWithFour;

  while (cursor < cells.length) {
    const cap = fourCols ? 4 : 3;
    const slice = cells.slice(cursor, cursor + cap);
    let pad = 0;
    while (slice.length < cap) {
      slice.push({ kind: 'spacer', key: `spacer-${rows.length}-${pad++}` });
    }
    rows.push(slice);
    cursor += cap;
    fourCols = !fourCols;
  }

  return rows;
}

export function AllGrid({
  planet,
  mode,
  onMovieTap,
  onEmptyArchiveTap,
}: AllGridProps) {
  const [filter, setFilter] = useState<AllGridFilter>('ALL');

  // 1) Collect TOP 10 ranked movies in rank order (#1..#10)
  const rankedMovies: MovieTile[] = [];
  for (let i = 0; i < TOP_RANK_LIMIT; i++) {
    const t = planet.tiles[i];
    if (t && t.rank === i + 1) {
      rankedMovies.push(t);
    }
  }

  // 2) Collect unranked Archive movies in deterministic archive slot order
  const archiveOrder = getArchiveSlotOrder(planet.polyhedronType);
  const unrankedMovies: MovieTile[] = [];
  for (const idx of archiveOrder) {
    const t = planet.tiles[idx];
    if (t && t.rank === undefined) {
      unrankedMovies.push(t);
    }
  }

  const totalFilled = rankedMovies.length + unrankedMovies.length;
  const remainingEmptyCount = Math.max(0, planet.polyhedronType - totalFilled);

  const emptyCells: GridCell[] = Array.from(
    { length: remainingEmptyCount },
    (_, i): GridCell => ({
      kind: 'empty',
      key: `empty-slot-${i}`,
      virtualIdx: 1000 + i,
    })
  );

  let visibleCells: GridCell[];
  if (filter === 'TOP10') {
    visibleCells = rankedMovies.map(
      (tile): GridCell => ({ kind: 'ranked', tile })
    );
  } else if (filter === 'UNRANKED') {
    visibleCells = [
      ...unrankedMovies.map((tile): GridCell => ({ kind: 'unranked', tile })),
      ...emptyCells,
    ];
  } else {
    // 'ALL': exact single N-slot planet capacity (ranked -> unranked -> remaining empty)
    visibleCells = [
      ...rankedMovies.map((tile): GridCell => ({ kind: 'ranked', tile })),
      ...unrankedMovies.map((tile): GridCell => ({ kind: 'unranked', tile })),
      ...emptyCells,
    ];
  }

  const honeycombRows = buildHoneycombCells(visibleCells, true);

  return (
    <div className="flex w-full flex-col items-center pb-10">
      {/* Compact Filter Pills */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`rounded-full border px-3 py-1 font-mono text-[11px] transition active:scale-95 ${
            filter === 'ALL'
              ? 'border-[#d4af37]/60 bg-slate-800/95 text-slate-100'
              : 'border-slate-800 bg-[#080d18]/90 text-slate-400 hover:text-slate-200'
          }`}
        >
          전체 {totalFilled}/{planet.polyhedronType}
        </button>

        <button
          type="button"
          onClick={() => setFilter('UNRANKED')}
          className={`rounded-full border px-3 py-1 font-mono text-[11px] transition active:scale-95 ${
            filter === 'UNRANKED'
              ? 'border-slate-500/80 bg-slate-800/95 text-slate-100'
              : 'border-slate-800 bg-[#080d18]/90 text-slate-400 hover:text-slate-200'
          }`}
        >
          일반만 {unrankedMovies.length}
        </button>

        <button
          type="button"
          onClick={() => setFilter('TOP10')}
          className={`flex items-center gap-1 rounded-full border px-3 py-1 font-mono text-[11px] transition active:scale-95 ${
            filter === 'TOP10'
              ? 'border-[#d4af37]/75 bg-[#d4af37]/15 text-[#f3dca2]'
              : 'border-slate-800 bg-[#080d18]/90 text-slate-400 hover:text-[#f3dca2]'
          }`}
        >
          <Trophy className="h-3 w-3 text-[#d4af37]" />
          <span>TOP 10 ({rankedMovies.length})</span>
        </button>
      </div>

      {/* Contextual Empty State Hints for Sub-filters */}
      {filter === 'TOP10' && rankedMovies.length === 0 ? (
        <div className="my-10 max-w-xs rounded-2xl border border-slate-800/90 bg-[#0b1120]/70 px-5 py-6 text-center">
          <Trophy className="mx-auto h-6 w-6 text-[#d4af37]/60" />
          <p className="mt-2.5 text-xs font-medium text-slate-200">
            아직 TOP 10에 지정된 영화가 없습니다
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            일반 기록 타일을 탭해 [TOP 10 순위 이동하기]로 최고의 작품을 골라보세요.
          </p>
        </div>
      ) : (
        <>
          {filter === 'UNRANKED' && unrankedMovies.length === 0 && (
            <p className="mb-4 text-center text-[11px] text-slate-400">
              {totalFilled === 0
                ? '아직 기록된 영화가 없습니다. 아래 빈 칸을 탭해 첫 영화를 추가해 보세요.'
                : '기록된 영화가 모두 TOP 10에 포함되어 있어요.'}
            </p>
          )}

          {/* Single N-Slot Honeycomb Grid */}
          <div className="flex flex-col items-center">
            {honeycombRows.map((row, rowIdx) => (
              <div
                key={`grid-row-${filter}-${rowIdx}`}
                className="flex items-center justify-center gap-1.5"
                style={
                  rowIdx > 0
                    ? { marginTop: 'calc(var(--hex-h) * -0.215)' }
                    : undefined
                }
              >
                {row.map((cell) => {
                  if (cell.kind === 'spacer') {
                    return (
                      <div
                        key={cell.key}
                        style={{
                          width: 'var(--hex-w)',
                          height: 'var(--hex-h)',
                        }}
                        className="pointer-events-none shrink-0"
                        aria-hidden="true"
                      />
                    );
                  }

                  if (cell.kind === 'empty') {
                    return (
                      <HexTile
                        key={cell.key}
                        tileIndex={cell.virtualIdx}
                        movie={undefined}
                        mode={mode}
                        isSelectedSource={false}
                        hasActiveSource={false}
                        disableDrag
                        forceUnranked
                        onTap={() => onEmptyArchiveTap()}
                      />
                    );
                  }

                  if (cell.kind === 'ranked') {
                    return (
                      <HexTile
                        key={`ranked-${cell.tile.id}`}
                        tileIndex={cell.tile.tileIndex}
                        movie={cell.tile}
                        mode={mode}
                        isSelectedSource={false}
                        hasActiveSource={false}
                        disableDrag
                        showTop10Badge
                        onTap={onMovieTap}
                      />
                    );
                  }

                  return (
                    <HexTile
                      key={`arch-${cell.tile.id}`}
                      tileIndex={cell.tile.tileIndex}
                      movie={cell.tile}
                      mode={mode}
                      isSelectedSource={false}
                      hasActiveSource={false}
                      disableDrag
                      forceUnranked
                      onTap={onMovieTap}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

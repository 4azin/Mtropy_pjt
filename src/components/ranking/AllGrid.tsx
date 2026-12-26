import type { MovieTile, Planet, UnfoldInteractionMode } from '../../types/cinema';
import { getArchiveSlotOrder } from '../../lib/rankingShift';
import { HexTile } from './HexTile';

interface AllGridProps {
  planet: Planet;
  mode: UnfoldInteractionMode;
  swapSourceIndex: number | null;
  onTop10TileTap: (tileIndex: number) => void;
  onArchiveMovieTap: (tileIndex: number) => void;
  onEmptyArchiveTap: () => void;
}

type ArchiveCell =
  | { kind: 'movie'; tile: MovieTile }
  | { kind: 'empty'; key: string; virtualIdx: number }
  | { kind: 'spacer'; key: string };

/**
 * Splits cells into strictly alternating honeycomb rows (4, 3, 4, 3...).
 * Pads only the final row with spacers so every tile nests cleanly into notches.
 */
function buildHoneycombCells(cells: ArchiveCell[], startWithFour: boolean): ArchiveCell[][] {
  const rows: ArchiveCell[][] = [];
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

// 10 ranked slots arranged in a clean symmetric 3-4-3 honeycomb
const TOP10_ROWS: number[][] = [
  [0, 1, 2],
  [3, 4, 5, 6],
  [7, 8, 9],
];

export function AllGrid({
  planet,
  mode,
  swapSourceIndex,
  onTop10TileTap,
  onArchiveMovieTap,
  onEmptyArchiveTap,
}: AllGridProps) {
  // Collect all unranked Archive films in deterministic archive slot order
  const archiveOrder = getArchiveSlotOrder(planet.polyhedronType);
  const unrankedMovies: MovieTile[] = [];
  for (const idx of archiveOrder) {
    const t = planet.tiles[idx];
    if (t && t.rank === undefined) {
      unrankedMovies.push(t);
    }
  }

  const totalFilled = Object.keys(planet.tiles).length;
  const remainingEmptyCount = Math.max(0, planet.polyhedronType - totalFilled);

  const archiveCells: ArchiveCell[] = [
    ...unrankedMovies.map((tile): ArchiveCell => ({ kind: 'movie', tile })),
    ...Array.from({ length: remainingEmptyCount }, (_, i): ArchiveCell => ({
      kind: 'empty',
      key: `empty-archive-${i}`,
      virtualIdx: 1000 + i,
    })),
  ];

  const archiveRows = buildHoneycombCells(archiveCells, true);

  return (
    <div className="flex w-full flex-col items-center pb-10">
      {/* Section 1: TOP 10 (Ranked Slots Only) */}
      <div className="mb-3 flex items-center gap-2">
        <span className="h-px w-6 bg-[#d4af37]/40" />
        <span className="font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
          TOP 10 · RANKED
        </span>
        <span className="h-px w-6 bg-[#d4af37]/40" />
      </div>

      <div className="flex flex-col items-center">
        {TOP10_ROWS.map((row, rowIdx) => (
          <div
            key={`top10-${rowIdx}`}
            className="flex items-center justify-center gap-1.5"
            style={
              rowIdx > 0
                ? { marginTop: 'calc(var(--hex-h) * -0.215)' }
                : undefined
            }
          >
            {row.map((tileIndex) => {
              const candidate = planet.tiles[tileIndex];
              const rankedMovie =
                candidate && candidate.rank === tileIndex + 1 ? candidate : undefined;
              return (
                <HexTile
                  key={tileIndex}
                  tileIndex={tileIndex}
                  movie={rankedMovie}
                  mode={mode}
                  isSelectedSource={swapSourceIndex === tileIndex}
                  hasActiveSource={swapSourceIndex !== null}
                  onTap={onTop10TileTap}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Section 2: Unranked Archive Films + Remaining Free Planet Slots */}
      {archiveRows.length > 0 && (
        <>
          <div className="mb-3 mt-7 flex items-center gap-2">
            <span className="h-px w-6 bg-slate-700/80" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-slate-400">
              ARCHIVE · 일반 기록 ({unrankedMovies.length}편 · 남은 칸 {remainingEmptyCount})
            </span>
            <span className="h-px w-6 bg-slate-700/80" />
          </div>

          <div className="flex flex-col items-center">
            {archiveRows.map((row, rowIdx) => (
              <div
                key={`archive-${rowIdx}`}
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
                      onTap={(idx) => onArchiveMovieTap(idx)}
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

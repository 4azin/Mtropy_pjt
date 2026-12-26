import type { Planet, UnfoldInteractionMode } from '../../types/cinema';
import { getArchiveSlotOrder } from '../../lib/rankingShift';
import { HexTile } from './HexTile';

interface AllGridProps {
  planet: Planet;
  mode: UnfoldInteractionMode;
  swapSourceIndex: number | null;
  onTileTap: (tileIndex: number) => void;
}

/**
 * Splits indices into strictly alternating honeycomb rows (4, 3, 4, 3...).
 * Pads only the final row with `null` spacers so every tile nests cleanly into notches.
 */
function buildHoneycombRows(indices: number[], startWithFour: boolean): (number | null)[][] {
  const rows: (number | null)[][] = [];
  let cursor = 0;
  let fourCols = startWithFour;

  while (cursor < indices.length) {
    const cap = fourCols ? 4 : 3;
    const slice: (number | null)[] = indices.slice(cursor, cursor + cap);
    if (slice.length < cap) {
      while (slice.length < cap) slice.push(null);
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
  onTileTap,
}: AllGridProps) {
  const archiveIndices = getArchiveSlotOrder(planet.polyhedronType);
  const archiveRows = buildHoneycombRows(archiveIndices, true);

  let archiveFilledCount = 0;
  for (const idx of archiveIndices) {
    if (planet.tiles[idx]) archiveFilledCount++;
  }

  return (
    <div className="flex w-full flex-col items-center pb-10">
      {/* Section 1: TOP 10 (Ranked Slots) */}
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
            {row.map((tileIndex) => (
              <HexTile
                key={tileIndex}
                tileIndex={tileIndex}
                movie={planet.tiles[tileIndex]}
                mode={mode}
                isSelectedSource={swapSourceIndex === tileIndex}
                hasActiveSource={swapSourceIndex !== null}
                onTap={onTileTap}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Section 2: Unranked Archive Slots (No rank numbers) */}
      {archiveRows.length > 0 && (
        <>
          <div className="mb-3 mt-7 flex items-center gap-2">
            <span className="h-px w-6 bg-slate-700/80" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-slate-400">
              ARCHIVE · 일반 기록 ({archiveFilledCount}/{archiveIndices.length})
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
                {row.map((tileIndex, colIdx) =>
                  tileIndex === null ? (
                    <div
                      key={`spacer-${rowIdx}-${colIdx}`}
                      style={{
                        width: 'var(--hex-w)',
                        height: 'var(--hex-h)',
                      }}
                      className="pointer-events-none shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <HexTile
                      key={tileIndex}
                      tileIndex={tileIndex}
                      movie={planet.tiles[tileIndex]}
                      mode={mode}
                      isSelectedSource={swapSourceIndex === tileIndex}
                      hasActiveSource={swapSourceIndex !== null}
                      disableDrag
                      onTap={onTileTap}
                    />
                  )
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

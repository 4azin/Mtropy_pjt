import { getPlanetLabel, type Planet, type UnfoldInteractionMode } from '../../types/cinema';
import { HexTile } from './HexTile';

interface Top10TriangleProps {
  planet: Planet;
  mode: UnfoldInteractionMode;
  swapSourceIndex: number | null;
  placementTargetMode?: boolean;
  onTileTap: (tileIndex: number) => void;
}

const PYRAMID_ROWS: number[][] = [
  [0],
  [1, 2],
  [3, 4, 5],
  [6, 7, 8, 9],
];

export function Top10Triangle({
  planet,
  mode,
  swapSourceIndex,
  placementTargetMode = false,
  onTileTap,
}: Top10TriangleProps) {
  let top10Filled = 0;
  for (let i = 0; i < 10; i++) {
    if (planet.tiles[i]?.rank === i + 1) top10Filled++;
  }

  return (
    <div className="flex flex-col items-center">
      {!placementTargetMode && (
        <div className="mb-5 flex items-center gap-2 rounded-full border border-slate-800/90 bg-[#0b101d]/70 px-3.5 py-1">
          <span className="font-mono text-[11px] font-semibold text-[#d4af37]">
            {top10Filled} / 10
          </span>
          <span className="text-[11px] text-slate-400">
            {top10Filled === 10
              ? `${getPlanetLabel(planet)} TOP 10 완성`
              : '채워짐 · 빈 슬롯을 탭해 추가'}
          </span>
        </div>
      )}

      {/* [1, 2, 3, 4] Interlocking Pointy-top Pyramid */}
      <div className="flex flex-col items-center">
        {PYRAMID_ROWS.map((row, rowIdx) => (
          <div
            key={rowIdx}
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
                  highlightEmptyGold
                  placementTargetMode={placementTargetMode}
                  onTap={onTileTap}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

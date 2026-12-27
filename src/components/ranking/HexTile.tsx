import { useDraggable, useDroppable } from '@dnd-kit/core';
import { Plus, Trophy } from 'lucide-react';
import { TOP_RANK_LIMIT, type MovieTile, type UnfoldInteractionMode } from '../../types/cinema';
import { getCssCropStyle } from '../../lib/textureCache';

interface HexTileProps {
  tileIndex: number;
  movie?: MovieTile;
  mode: UnfoldInteractionMode;
  isSelectedSource: boolean;
  hasActiveSource: boolean;
  highlightEmptyGold?: boolean;
  placementTargetMode?: boolean;
  disableDrag?: boolean;
  forceUnranked?: boolean;
  showTop10Badge?: boolean;
  onTap: (tileIndex: number) => void;
}

const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

/**
 * Pure visual hex card used by live grid tiles, the detached Placement tile, and <DragOverlay>.
 */
export function HexTileVisual({
  tileIndex,
  movie,
  mode,
  isSelectedSource,
  isSwapTarget,
  isDropOver,
  highlightEmptyGold = false,
  placementTargetMode = false,
  isOverlay = false,
  isDetachedStage = false,
  forceUnranked = false,
  showTop10Badge = false,
}: {
  tileIndex: number;
  movie?: MovieTile;
  mode: UnfoldInteractionMode;
  isSelectedSource: boolean;
  isSwapTarget: boolean;
  isDropOver: boolean;
  highlightEmptyGold?: boolean;
  placementTargetMode?: boolean;
  isOverlay?: boolean;
  isDetachedStage?: boolean;
  forceUnranked?: boolean;
  showTop10Badge?: boolean;
}) {
  const isRankedSlot = !forceUnranked && tileIndex >= 0 && tileIndex < TOP_RANK_LIMIT;
  const rankLabel = isRankedSlot ? String(tileIndex + 1).padStart(2, '0') : null;

  let strokeColor = isRankedSlot
    ? showTop10Badge && movie
      ? 'rgba(212, 175, 55, 0.92)'
      : 'rgba(212, 175, 55, 0.72)'
    : 'rgba(71, 85, 105, 0.65)';
  let strokeWidth = isRankedSlot ? (showTop10Badge && movie ? 1.9 : 1.4) : 1.1;
  let strokeDasharray: string | undefined;

  if (!movie && highlightEmptyGold && isRankedSlot) {
    strokeColor = 'rgba(212, 175, 55, 0.45)';
    strokeDasharray = '3 3';
  }
  if (placementTargetMode && isRankedSlot) {
    strokeColor = movie ? 'rgba(212, 175, 55, 0.85)' : 'rgba(212, 175, 55, 0.65)';
    strokeWidth = 1.6;
    strokeDasharray = movie ? undefined : '4 2.5';
  }
  if (isSelectedSource || isOverlay || isDetachedStage) {
    strokeColor = '#f3dca2';
    strokeWidth = 2.6;
    strokeDasharray = undefined;
  } else if (isDropOver) {
    strokeColor = '#f3dca2';
    strokeWidth = 2.8;
    strokeDasharray = undefined;
  } else if (isSwapTarget) {
    strokeColor = 'rgba(212, 175, 55, 0.85)';
    strokeWidth = 1.6;
    strokeDasharray = movie ? undefined : '4 2.5';
  }

  return (
    <div
      style={{
        width: 'var(--hex-w)',
        height: 'var(--hex-h)',
      }}
      className={`relative shrink-0 select-none ${
        isOverlay
          ? 'scale-110 drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)]'
          : isDetachedStage
            ? 'drop-shadow-[0_10px_20px_rgba(212,175,55,0.22)]'
            : showTop10Badge && movie && isRankedSlot
              ? 'drop-shadow-[0_0_10px_rgba(212,175,55,0.22)]'
              : ''
      }`}
    >
      {/* Clipped Hex Content */}
      <div
        className="relative h-full w-full overflow-hidden bg-[#0b1120]/90"
        style={{ clipPath: HEX_CLIP }}
      >
        {movie ? (
          <>
            <img
              src={movie.imageUrl}
              alt={movie.title}
              crossOrigin="anonymous"
              draggable={false}
              style={getCssCropStyle(movie.imageCrop)}
              className="pointer-events-none h-full w-full object-cover"
            />
            {(rankLabel || isDetachedStage) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#05070d]/90 via-[#05070d]/35 to-transparent" />
            )}
            {(isSelectedSource || isDropOver) && (
              <div className="pointer-events-none absolute inset-0 bg-[#d4af37]/25" />
            )}
            {rankLabel && !isDetachedStage && (
              showTop10Badge ? (
                <span className="pointer-events-none absolute bottom-[12%] left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-[#d4af37]/75 bg-[#05070d]/90 px-1.5 py-[1px] font-mono text-[9px] font-semibold tracking-wider text-[#f3dca2] shadow-sm">
                  <Trophy className="h-2.5 w-2.5 shrink-0 text-[#d4af37]" />
                  <span>{rankLabel}</span>
                </span>
              ) : (
                <span className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 font-mono text-[10px] font-semibold tracking-wider text-[#f3dca2]">
                  {rankLabel}
                </span>
              )
            )}
            {isDetachedStage && (
              <span className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 font-mono text-[9px] font-semibold tracking-widest text-[#f3dca2]">
                DRAG
              </span>
            )}
          </>
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center gap-0.5 text-slate-500 transition-colors ${
              isDropOver ? 'bg-[#d4af37]/20' : ''
            }`}
          >
            {rankLabel && (
              <span
                className={`font-mono text-[9px] tracking-wider ${
                  isDropOver || placementTargetMode ? 'text-[#f3dca2]' : 'text-[#d4af37]/75'
                }`}
              >
                {rankLabel}
              </span>
            )}
            {mode === 'VIEW' && !isDropOver && !placementTargetMode && (
              <Plus
                className={`h-3.5 w-3.5 transition-colors ${
                  isRankedSlot
                    ? 'text-[#d4af37]/65 group-hover:text-[#d4af37]'
                    : 'text-slate-600 group-hover:text-slate-400'
                }`}
              />
            )}
            {(isSwapTarget || isDropOver || placementTargetMode) && (
              <span className="font-mono text-[8px] tracking-widest text-[#f3dca2]">
                {isDropOver ? 'DROP' : 'HERE'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Razor-sharp SVG Hexagon Outline */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <polygon
          points="50,1 99,25.5 99,74.5 50,99 1,74.5 1,25.5"
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={strokeDasharray}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

export function HexTile({
  tileIndex,
  movie,
  mode,
  isSelectedSource,
  hasActiveSource,
  highlightEmptyGold = false,
  placementTargetMode = false,
  disableDrag = false,
  forceUnranked = false,
  showTop10Badge = false,
  onTap,
}: HexTileProps) {
  const isRankedSlot = !forceUnranked && tileIndex >= 0 && tileIndex < TOP_RANK_LIMIT;

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: forceUnranked ? `archive-slot-${tileIndex}` : `slot-${tileIndex}`,
    data: { tileIndex },
    disabled: !isRankedSlot,
  });

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: forceUnranked ? `archive-tile-${tileIndex}` : `tile-${tileIndex}`,
    data: { tileIndex },
    disabled: !movie || disableDrag || placementTargetMode || forceUnranked,
  });

  const setCombinedRef = (node: HTMLButtonElement | null) => {
    setDropRef(node);
    setDragRef(node);
  };

  const isSwapTarget = mode === 'EDIT' && hasActiveSource && !isSelectedSource && isRankedSlot;
  const isDisabledInEdit = mode === 'EDIT' && !hasActiveSource && !movie;

  const ariaLabel = movie
    ? isRankedSlot
      ? `TOP ${tileIndex + 1}위 ${movie.title}`
      : `기록된 영화 ${movie.title}`
    : isRankedSlot
      ? `TOP ${tileIndex + 1}위 빈 슬롯`
      : '일반 기록 빈 슬롯';

  return (
    <button
      ref={setCombinedRef}
      type="button"
      onClick={() => onTap(tileIndex)}
      onContextMenu={(e) => e.preventDefault()}
      disabled={isDisabledInEdit}
      aria-label={ariaLabel}
      {...(movie && !disableDrag && !placementTargetMode ? attributes : {})}
      {...(movie && !disableDrag && !placementTargetMode ? listeners : {})}
      style={{
        width: 'var(--hex-w)',
        height: 'var(--hex-h)',
        touchAction: 'pan-y',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
      className={`group relative shrink-0 select-none transition-transform duration-150 focus:outline-none ${
        isDragging
          ? 'z-0 opacity-30'
          : isOver
            ? 'z-20 scale-[1.06]'
            : isSelectedSource
              ? 'z-20 scale-[1.08]'
              : isSwapTarget || placementTargetMode
                ? 'z-10 active:scale-95'
                : isDisabledInEdit
                  ? 'cursor-default opacity-45'
                  : 'active:scale-95'
      }`}
    >
      <HexTileVisual
        tileIndex={tileIndex}
        movie={movie}
        mode={mode}
        isSelectedSource={isSelectedSource}
        isSwapTarget={isSwapTarget}
        isDropOver={isOver && !isDragging}
        highlightEmptyGold={highlightEmptyGold}
        placementTargetMode={placementTargetMode}
        forceUnranked={forceUnranked}
        showTop10Badge={showTop10Badge}
      />
    </button>
  );
}

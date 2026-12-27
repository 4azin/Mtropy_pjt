import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useDraggable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  HelpCircle,
  MoveUp,
  Share2,
  X,
} from 'lucide-react';
import { getPlanetLabel, TOP_RANK_LIMIT, type MovieTile } from '../../types/cinema';
import { isRankedTile } from '../../lib/rankingShift';
import { useCineStore } from '../../store/useCineStore';
import { Top10Triangle } from './Top10Triangle';
import { AllGrid } from './AllGrid';
import { HexTileVisual } from './HexTile';

const HEX_VARS = {
  '--hex-w': 'clamp(66px, calc((100vw - 56px) / 4), 96px)',
  '--hex-h': 'calc(var(--hex-w) * 1.1547)',
} as React.CSSProperties;

/**
 * Detached movie hexagon resting in the Placement Stage dock below the TOP 10 pyramid.
 * Uses touch-action: none so the user can immediately drag it upward onto any #1..#10 slot.
 */
function DetachedPlacementTile({ movie }: { movie: MovieTile }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: 'pending-placement-tile',
    data: { isPending: true },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        touchAction: 'none',
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
      className={`cursor-grab active:cursor-grabbing ${isDragging ? 'opacity-25' : ''}`}
    >
      <HexTileVisual
        tileIndex={-1}
        movie={movie}
        mode="EDIT"
        isSelectedSource={false}
        isSwapTarget={false}
        isDropOver={false}
        isDetachedStage
      />
    </div>
  );
}

export function UnfoldOverlay() {
  const viewMode = useCineStore((s) => s.viewMode);
  const planets = useCineStore((s) => s.planets);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const rankingLayout = useCineStore((s) => s.rankingLayout);
  const unfoldMode = useCineStore((s) => s.unfoldMode);
  const swapSourceIndex = useCineStore((s) => s.swapSourceIndex);
  const pendingPlacement = useCineStore((s) => s.pendingPlacement);
  const toastMessage = useCineStore((s) => s.toastMessage);

  const closeUnfold2D = useCineStore((s) => s.closeUnfold2D);
  const setRankingLayout = useCineStore((s) => s.setRankingLayout);
  const setUnfoldMode = useCineStore((s) => s.setUnfoldMode);
  const setSwapSourceIndex = useCineStore((s) => s.setSwapSourceIndex);
  const setDetailTile = useCineStore((s) => s.setDetailTile);
  const swapTiles = useCineStore((s) => s.swapTiles);
  const openMovieSearch = useCineStore((s) => s.openMovieSearch);
  const startPlacementFromExistingTile = useCineStore(
    (s) => s.startPlacementFromExistingTile
  );
  const commitPendingPlacement = useCineStore((s) => s.commitPendingPlacement);
  const cancelPendingPlacement = useCineStore((s) => s.cancelPendingPlacement);
  const setExportModalOpen = useCineStore((s) => s.setExportModalOpen);
  const setActiveTourScreen = useCineStore((s) => s.setActiveTourScreen);
  const setToast = useCineStore((s) => s.setToast);

  const [activeDragIndex, setActiveDragIndex] = useState<number | null>(null);
  const [draggingPending, setDraggingPending] = useState(false);
  const [overSlotIndex, setOverSlotIndex] = useState<number | null>(null);
  const lastDragEndAtRef = useRef(0);

  const planet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId) ?? null,
    [planets, selectedPlanetId]
  );

  const isPlacementActive = pendingPlacement !== null;

  // Instant drag for detached Placement Stage; hold-to-drag for scrollable board
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: isPlacementActive
      ? { delay: 0, tolerance: 5 }
      : { delay: unfoldMode === 'VIEW' ? 260 : 190, tolerance: 8 },
  });
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: isPlacementActive
      ? { distance: 4 }
      : unfoldMode === 'VIEW'
        ? { delay: 240, tolerance: 8 }
        : { distance: 6 },
  });
  const sensors = useSensors(touchSensor, mouseSensor);

  // Auto-dismiss transient toast while 2D overlay is open
  useEffect(() => {
    if (viewMode !== 'UNFOLD_2D' || !toastMessage) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [viewMode, toastMessage, setToast]);

  // Clear local drag state whenever overlay closes
  useEffect(() => {
    if (viewMode !== 'UNFOLD_2D') {
      setActiveDragIndex(null);
      setDraggingPending(false);
      setOverSlotIndex(null);
    }
  }, [viewMode]);

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { isPending?: boolean; tileIndex?: number }
      | undefined;

    if (data?.isPending) {
      navigator.vibrate?.(12);
      setDraggingPending(true);
      setActiveDragIndex(null);
      setOverSlotIndex(null);
      return;
    }

    const tileIndex = data?.tileIndex;
    if (tileIndex === undefined) return;

    navigator.vibrate?.(18);
    setDraggingPending(false);
    setActiveDragIndex(tileIndex);
    setOverSlotIndex(tileIndex);
    setSwapSourceIndex(null);
    setDetailTile(null);

    if (unfoldMode === 'VIEW') {
      setUnfoldMode('EDIT');
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const overIdx = event.over?.data.current?.tileIndex as number | undefined;
    setOverSlotIndex(overIdx ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    lastDragEndAtRef.current = performance.now();
    const activeData = event.active.data.current as
      | { isPending?: boolean; tileIndex?: number }
      | undefined;
    const toIndex = event.over?.data.current?.tileIndex as number | undefined;

    setDraggingPending(false);
    setActiveDragIndex(null);
    setOverSlotIndex(null);

    // Placement Stage drop onto #1..#10
    if (activeData?.isPending) {
      if (toIndex !== undefined && toIndex >= 0 && toIndex < TOP_RANK_LIMIT) {
        navigator.vibrate?.(18);
        commitPendingPlacement(toIndex);
      }
      return;
    }

    const fromIndex = activeData?.tileIndex;
    if (
      planet &&
      fromIndex !== undefined &&
      toIndex !== undefined &&
      fromIndex !== toIndex
    ) {
      navigator.vibrate?.(15);
      swapTiles(planet.id, fromIndex, toIndex);
    }
  };

  const handleDragCancel = () => {
    lastDragEndAtRef.current = performance.now();
    setDraggingPending(false);
    setActiveDragIndex(null);
    setOverSlotIndex(null);
  };

  const handleTop10TileTap = (tileIndex: number) => {
    if (performance.now() - lastDragEndAtRef.current < 160) return;
    if (!planet) return;

    // In Placement Stage, tapping any #1..#10 slot places the detached tile right there
    if (isPlacementActive) {
      if (tileIndex >= 0 && tileIndex < TOP_RANK_LIMIT) {
        navigator.vibrate?.(18);
        commitPendingPlacement(tileIndex);
      }
      return;
    }

    const candidate = planet.tiles[tileIndex];
    const rankedMovie = candidate && isRankedTile(candidate) ? candidate : undefined;

    // VIEW mode: tap ranked tile -> detail modal, tap open TOP 10 slot -> TMDB search
    if (unfoldMode === 'VIEW') {
      if (rankedMovie) {
        setDetailTile(rankedMovie);
      } else {
        openMovieSearch(planet.id, tileIndex);
      }
      return;
    }

    // EDIT mode: one-handed 2-tap reorder with domino shift
    if (swapSourceIndex === null) {
      if (!rankedMovie) return;
      navigator.vibrate?.(10);
      setSwapSourceIndex(tileIndex);
      return;
    }

    if (swapSourceIndex === tileIndex) {
      setSwapSourceIndex(null);
      return;
    }

    navigator.vibrate?.(15);
    swapTiles(planet.id, swapSourceIndex, tileIndex);
  };

  const handleArchiveMovieTap = (tileIndex: number) => {
    if (performance.now() - lastDragEndAtRef.current < 160) return;
    if (!planet) return;
    const movie = planet.tiles[tileIndex];
    if (!movie) return;

    if (unfoldMode === 'EDIT') {
      startPlacementFromExistingTile(planet.id, tileIndex);
    } else {
      setDetailTile(movie);
    }
  };

  const handleEmptyArchiveTap = () => {
    if (performance.now() - lastDragEndAtRef.current < 160) return;
    if (!planet || unfoldMode !== 'VIEW') return;
    openMovieSearch(planet.id);
  };

  const selectedSourceTile =
    planet && swapSourceIndex !== null ? planet.tiles[swapSourceIndex] : null;
  const activeDragTile =
    planet && activeDragIndex !== null ? planet.tiles[activeDragIndex] : null;
  const filledCount = planet ? Object.keys(planet.tiles).length : 0;

  return (
    <AnimatePresence>
      {viewMode === 'UNFOLD_2D' && planet && (
        <motion.div
          key="unfold-2d-overlay"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.94 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          style={HEX_VARS}
          className="fixed inset-0 z-30 flex flex-col bg-[#05070d]/84 backdrop-blur-md"
        >
          {/* Fixed Top Header */}
          <header className="shrink-0 border-b border-slate-800/70 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
            {isPlacementActive && pendingPlacement ? (
              <div className="mx-auto flex max-w-md items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={cancelPendingPlacement}
                  className="flex items-center gap-1 rounded-full border border-slate-700/80 bg-[#0b101d]/90 px-3 py-1.5 text-xs font-medium text-slate-300 transition active:scale-95"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>취소</span>
                </button>
                <div className="text-center">
                  <div className="font-mono text-xs font-semibold tracking-wider text-[#f3dca2]">
                    TOP 10 순위 배치
                  </div>
                  <div className="text-[10px] text-slate-400">
                    원하는 칸으로 드래그 또는 탭
                  </div>
                </div>
                <div className="w-14" />
              </div>
            ) : (
              <>
                <div className="mx-auto flex max-w-md items-center justify-between gap-2">
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={closeUnfold2D}
                      className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-700/80 bg-[#0b101d]/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition active:scale-95"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <span className="hidden sm:inline">3D 행성으로</span>
                      <span className="sm:hidden">3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTourScreen('UNFOLD_2D')}
                      aria-label="2D 순위판 가이드 보기"
                      title="2D 순위판 가이드"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-800/90 bg-[#0b101d]/90 text-slate-400 transition hover:border-[#d4af37]/50 hover:text-[#f3dca2] active:scale-95"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0 text-center">
                    <div className="truncate text-xs font-semibold tracking-wide text-slate-100">
                      {getPlanetLabel(planet)} 순위판
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {filledCount} / {planet.polyhedronType} FILMS
                    </div>
                  </div>

                  {unfoldMode === 'VIEW' ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      {rankingLayout === 'TOP10_TRIANGLE' && (
                        <button
                          type="button"
                          data-tour="share-btn"
                          onClick={() => setExportModalOpen(true)}
                          aria-label="TOP 10 이미지 공유"
                          className="flex items-center justify-center rounded-full border border-[#d4af37]/50 bg-[#d4af37]/12 p-1.5 text-[#f3dca2] transition active:scale-95"
                          title="SNS 공유 이미지 저장"
                        >
                          <Share2 className="h-3.5 w-3.5 text-[#d4af37]" />
                        </button>
                      )}
                      <button
                        type="button"
                        data-tour="edit-btn"
                        onClick={() => setUnfoldMode('EDIT')}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-700/80 bg-[#0b101d]/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition active:scale-95"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5 text-[#d4af37]" />
                        <span>편집</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUnfoldMode('VIEW')}
                      className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#d4af37]/70 bg-[#d4af37]/20 px-3.5 py-1.5 text-xs font-semibold text-[#f3dca2] transition active:scale-95"
                    >
                      <Check className="h-3.5 w-3.5 text-[#d4af37]" />
                      <span>완료</span>
                    </button>
                  )}
                </div>

                {/* Layout Segmented Control: TOP 10 | 전체 기록 */}
                <div className="mx-auto mt-3 flex max-w-md items-center justify-between gap-2">
                  <div
                    data-tour="layout-tabs"
                    className="grid w-full grid-cols-2 rounded-full border border-slate-800/90 bg-[#080d18]/90 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setRankingLayout('TOP10_TRIANGLE')}
                      className={`rounded-full py-1.5 text-xs font-medium transition ${
                        rankingLayout === 'TOP10_TRIANGLE'
                          ? 'bg-slate-800/95 text-slate-100 ring-1 ring-[#d4af37]/45'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      TOP 10 삼각형
                    </button>
                    <button
                      type="button"
                      onClick={() => setRankingLayout('ALL_GRID')}
                      className={`rounded-full py-1.5 text-xs font-medium transition ${
                        rankingLayout === 'ALL_GRID'
                          ? 'bg-slate-800/95 text-slate-100 ring-1 ring-[#d4af37]/45'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      전체 기록 ({filledCount})
                    </button>
                  </div>
                </div>
              </>
            )}
          </header>

          {/* Contextual Edit Mode Guidance Banner */}
          {!isPlacementActive && unfoldMode === 'EDIT' && (
            <div className="shrink-0 border-b border-[#d4af37]/25 bg-[#d4af37]/10 px-4 py-2">
              <div className="mx-auto flex max-w-md items-center justify-between gap-2 text-xs">
                {activeDragTile ? (
                  <span className="truncate text-[#f3dca2]">
                    <strong className="font-mono">
                      #{String(activeDragTile.rank ?? 0).padStart(2, '0')}
                    </strong>{' '}
                    {activeDragTile.title} 이동 중
                    {overSlotIndex !== null && overSlotIndex !== activeDragIndex
                      ? ` → #${String(overSlotIndex + 1).padStart(2, '0')}위로 삽입`
                      : ' · 원하는 순위에 놓으세요'}
                  </span>
                ) : selectedSourceTile ? (
                  <>
                    <span className="truncate text-[#f3dca2]">
                      <strong className="font-mono">
                        #{String(selectedSourceTile.rank ?? 0).padStart(2, '0')}
                      </strong>{' '}
                      {selectedSourceTile.title} 선택됨 · 이동할 순위를 탭하세요
                    </span>
                    <button
                      type="button"
                      onClick={() => setSwapSourceIndex(null)}
                      className="flex shrink-0 items-center gap-0.5 rounded-full border border-[#d4af37]/40 px-2 py-0.5 text-[10px] text-[#f3dca2]"
                    >
                      <X className="h-3 w-3" />
                      <span>취소</span>
                    </button>
                  </>
                ) : (
                  <span className="text-[#f3dca2]/90">
                    {rankingLayout === 'TOP10_TRIANGLE'
                      ? 'TOP 10 순위 편집 · 꾹 눌러 드래그하거나 두 칸을 탭해 이동'
                      : '전체 기록 편집 · 영화를 탭하면 TOP 10 순위판에 바로 배치해요'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Main Surface wrapped in DndContext */}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            {isPlacementActive && pendingPlacement ? (
              /* Dedicated TOP 10 Placement Stage: Pyramid on top + Detached Movie Tile below */
              <main className="flex flex-1 flex-col items-center justify-between overflow-hidden px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
                <div className="flex flex-1 flex-col items-center justify-center">
                  <Top10Triangle
                    planet={planet}
                    mode="EDIT"
                    swapSourceIndex={pendingPlacement.sourceTileIndex ?? null}
                    placementTargetMode
                    onTileTap={handleTop10TileTap}
                  />
                </div>

                {/* Detached Staging Dock */}
                <div className="w-full max-w-sm rounded-2xl border border-[#d4af37]/40 bg-[#0b1120]/90 px-4 py-3.5 shadow-xl">
                  <div className="flex items-center gap-4">
                    <DetachedPlacementTile movie={pendingPlacement.movie} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#d4af37]">
                        <MoveUp className="h-3 w-3" />
                        <span>
                          {draggingPending && overSlotIndex !== null
                            ? `#${String(overSlotIndex + 1).padStart(2, '0')}위에 배치`
                            : 'PLACE INTO TOP 10'}
                        </span>
                      </div>
                      <h4 className="mt-1 truncate text-sm font-semibold text-slate-100">
                        {pendingPlacement.movie.title}
                      </h4>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">
                        왼쪽 타일을 위로 끌어 원하는 순위 칸에 놓거나, 위 삼각형의 칸을
                        탭하세요. 기존 순위는 한 칸씩 밀립니다.
                      </p>
                    </div>
                  </div>
                </div>
              </main>
            ) : (
              /* Normal 2D Board Surface */
              <main
                className="flex-1 overflow-y-auto px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-5"
                style={{ touchAction: 'pan-y' }}
              >
                <div
                  className={`mx-auto flex max-w-md flex-col items-center ${
                    rankingLayout === 'TOP10_TRIANGLE' ? 'min-h-full justify-center' : ''
                  }`}
                >
                  {rankingLayout === 'TOP10_TRIANGLE' ? (
                    <Top10Triangle
                      planet={planet}
                      mode={unfoldMode}
                      swapSourceIndex={swapSourceIndex}
                      onTileTap={handleTop10TileTap}
                    />
                  ) : (
                    <AllGrid
                      planet={planet}
                      mode={unfoldMode}
                      onMovieTap={handleArchiveMovieTap}
                      onEmptyArchiveTap={handleEmptyArchiveTap}
                    />
                  )}

                  {unfoldMode === 'VIEW' && (
                    <p className="mt-6 text-center font-mono text-[10px] tracking-wider text-slate-500">
                      {rankingLayout === 'TOP10_TRIANGLE'
                        ? '1탭: 상세 보기 · 타일 꾹 누르기: 순위 편집 & 드래그 이동'
                        : '골드 배지는 TOP 10 선정작 · 타일을 탭해 상세 수정·TOP 10 이동'}
                    </p>
                  )}
                </div>
              </main>
            )}

            <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
              {draggingPending && pendingPlacement ? (
                <div style={HEX_VARS} className="pointer-events-none">
                  <HexTileVisual
                    tileIndex={-1}
                    movie={pendingPlacement.movie}
                    mode="EDIT"
                    isSelectedSource={false}
                    isSwapTarget={false}
                    isDropOver={false}
                    isOverlay
                    isDetachedStage
                  />
                </div>
              ) : activeDragTile && activeDragIndex !== null ? (
                <div style={HEX_VARS} className="pointer-events-none">
                  <HexTileVisual
                    tileIndex={activeDragIndex}
                    movie={activeDragTile}
                    mode="EDIT"
                    isSelectedSource={false}
                    isSwapTarget={false}
                    isDropOver={false}
                    isOverlay
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>

          {/* Bottom Floating Toast inside 2D Overlay */}
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                key="unfold-toast"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18 }}
                className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
              >
                <div className="rounded-full border border-slate-700/80 bg-[#0b101d]/95 px-4 py-1.5 text-xs text-slate-200 shadow-lg backdrop-blur-md">
                  {toastMessage}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

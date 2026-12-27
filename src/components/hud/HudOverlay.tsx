import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Cloud,
  FastForward,
  Grid2x2,
  HelpCircle,
  Loader2,
  Pause,
  PencilLine,
  Play,
  Plus,
  Sparkles,
  Star,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { getPlanetLabel } from '../../types/cinema';
import { useCineStore, type OrbitSpeedMode } from '../../store/useCineStore';

const ORBIT_SPEEDS: { mode: OrbitSpeedMode; label: string }[] = [
  { mode: 'PAUSED', label: '정지' },
  { mode: '1X', label: '1x' },
  { mode: '5X', label: '5x' },
];

export function HudOverlay() {
  const planets = useCineStore((s) => s.planets);
  const viewMode = useCineStore((s) => s.viewMode);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const previewTile = useCineStore((s) => s.previewTile);
  const toastMessage = useCineStore((s) => s.toastMessage);
  const authUser = useCineStore((s) => s.authUser);
  const syncStatus = useCineStore((s) => s.syncStatus);
  const orbitSpeedMode = useCineStore((s) => s.orbitSpeedMode);

  const focusPlanet = useCineStore((s) => s.focusPlanet);
  const returnToSolarSystem = useCineStore((s) => s.returnToSolarSystem);
  const openUnfold2D = useCineStore((s) => s.openUnfold2D);
  const setPreviewTile = useCineStore((s) => s.setPreviewTile);
  const setDetailTile = useCineStore((s) => s.setDetailTile);
  const setToast = useCineStore((s) => s.setToast);
  const openMovieSearch = useCineStore((s) => s.openMovieSearch);
  const startPlacementFromExistingTile = useCineStore(
    (s) => s.startPlacementFromExistingTile
  );
  const setAuthModalOpen = useCineStore((s) => s.setAuthModalOpen);
  const setCreatePlanetModalOpen = useCineStore((s) => s.setCreatePlanetModalOpen);
  const setPlanetSettingsOpen = useCineStore((s) => s.setPlanetSettingsOpen);
  const setOrbitSpeedMode = useCineStore((s) => s.setOrbitSpeedMode);
  const setActiveTourScreen = useCineStore((s) => s.setActiveTourScreen);

  const selectedPlanet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId) ?? null,
    [planets, selectedPlanetId]
  );

  const currentYearPlanet = useMemo(() => {
    const currentYear = Math.max(2026, new Date().getFullYear());
    return (
      planets.find((p) => p.year === currentYear) ??
      planets[planets.length - 1] ??
      null
    );
  }, [planets]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage, setToast]);

  if (viewMode === 'UNFOLD_2D') return null;

  const activePlanet = selectedPlanet ?? currentYearPlanet;
  const activeFilledCount = activePlanet ? Object.keys(activePlanet.tiles).length : 0;
  const isCurrentYearEmpty =
    currentYearPlanet !== null && Object.keys(currentYearPlanet.tiles).length === 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      {/* Top Minimal Observatory Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex min-w-0 items-center gap-1.5">
          {viewMode === 'PLANET_FOCUS' ? (
            <button
              type="button"
              onClick={returnToSolarSystem}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-700/70 bg-[#05070d]/80 px-2.5 py-1.5 text-xs font-medium tracking-wide text-slate-200 backdrop-blur-md transition active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
              <span>태양계</span>
            </button>
          ) : (
            <>
              <div className="flex shrink-0 items-center whitespace-nowrap rounded-full border border-slate-800/80 bg-[#05070d]/70 px-3 py-1.5 backdrop-blur-md">
                <span className="font-mono text-[11px] font-semibold tracking-[0.22em] text-slate-200">
                  MTROPY
                </span>
                <span className="mx-2 hidden text-slate-700 sm:inline">|</span>
                <span className="hidden font-mono text-[10px] tracking-widest text-slate-400 sm:inline">
                  SOLAR ARCHIVE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTourScreen('SOLAR_SYSTEM')}
                aria-label="태양계 사용 가이드 보기"
                title="사용 가이드 보기"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-800/90 bg-[#05070d]/75 text-slate-400 backdrop-blur-md transition hover:border-[#d4af37]/50 hover:text-[#f3dca2] active:scale-95"
              >
                <HelpCircle className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {viewMode === 'PLANET_FOCUS' && selectedPlanet && (
            <button
              type="button"
              data-tour="planet-badge"
              onClick={() => setPlanetSettingsOpen(true)}
              className="flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-700/80 bg-[#05070d]/78 px-2.5 py-1.5 backdrop-blur-md transition hover:border-[#d4af37]/50 active:scale-95"
              title="행성 이름 및 규격 설정"
            >
              <span className="max-w-[96px] truncate text-xs font-semibold tracking-wide text-slate-100">
                {getPlanetLabel(selectedPlanet)}
              </span>
              <span className="text-slate-700">·</span>
              <span className="shrink-0 font-mono text-[11px] text-[#d4af37]">
                {activeFilledCount}/{selectedPlanet.polyhedronType}
              </span>
              {selectedPlanet.polyhedronType < 92 && (
                <Sparkles className="h-3 w-3 shrink-0 text-[#d4af37]/80" />
              )}
            </button>
          )}
        </div>

        {/* Top-Right Controls: Orbit Speed (Solar) or Help (Planet Focus) + Account Pill */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {viewMode === 'PLANET_FOCUS' && (
            <button
              type="button"
              onClick={() => setActiveTourScreen('PLANET_FOCUS')}
              aria-label="행성 화면 사용 가이드 보기"
              title="행성 화면 가이드"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-800/90 bg-[#05070d]/75 text-slate-400 backdrop-blur-md transition hover:border-[#d4af37]/50 hover:text-[#f3dca2] active:scale-95"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          )}

          {viewMode === 'SOLAR_SYSTEM' && (
            <div
              className="flex shrink-0 items-center rounded-full border border-slate-800/90 bg-[#05070d]/80 p-0.5 backdrop-blur-md"
              role="group"
              aria-label="공전 속도 조절"
            >
              {ORBIT_SPEEDS.map(({ mode, label }) => {
                const active = orbitSpeedMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOrbitSpeedMode(mode)}
                    title={`공전 속도 ${label}`}
                    className={`flex items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-1 font-mono text-[10px] transition ${
                      active
                        ? 'bg-slate-800/95 text-[#f3dca2] ring-1 ring-[#d4af37]/45'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {mode === 'PAUSED' ? (
                      <Pause className="h-2.5 w-2.5" />
                    ) : mode === '1X' ? (
                      <Play className="h-2.5 w-2.5" />
                    ) : (
                      <FastForward className="h-2.5 w-2.5" />
                    )}
                    <span className="hidden sm:inline">{label}</span>
                    {mode !== 'PAUSED' && <span className="sm:hidden">{label}</span>}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            data-tour="auth-btn"
            onClick={() => setAuthModalOpen(true)}
            aria-label="계정 및 클라우드 동기화"
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-800/90 bg-[#05070d]/80 px-2.5 py-1.5 text-xs text-slate-200 backdrop-blur-md transition hover:border-slate-700 active:scale-95"
          >
            {authUser ? (
              <>
                {syncStatus === 'syncing' ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#d4af37]" />
                ) : (
                  <Cloud
                    className={`h-3.5 w-3.5 shrink-0 ${
                      syncStatus === 'error' ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  />
                )}
                <span className="max-w-[64px] truncate font-mono text-[11px] text-slate-200">
                  {authUser.name ?? 'SYNCED'}
                </span>
              </>
            ) : (
              <>
                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="text-[11px] text-slate-300">로그인</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Spacecraft Cockpit Digital Planet Title Readout (shown above planet in PLANET_FOCUS) */}
      <AnimatePresence mode="wait">
        {viewMode === 'PLANET_FOCUS' && selectedPlanet && (
          <motion.div
            key={`cockpit-title-${selectedPlanet.id}-${selectedPlanet.name ?? selectedPlanet.year}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-x-0 top-[max(4.4rem,calc(env(safe-area-inset-top)+3.6rem))] flex flex-col items-center px-6 text-center"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-px w-5 opacity-55"
                style={{ backgroundColor: selectedPlanet.themeColor }}
              />
              <span
                className="font-spacecraft text-[9px] tracking-[0.34em] uppercase opacity-75"
                style={{ color: selectedPlanet.themeColor }}
              >
                ORBIT LOCK · {selectedPlanet.polyhedronType}F
              </span>
              <span
                className="h-px w-5 opacity-55"
                style={{ backgroundColor: selectedPlanet.themeColor }}
              />
            </div>

            <h1
              className="font-spacecraft mt-1 max-w-[85vw] truncate text-xl font-semibold tracking-[0.22em] uppercase sm:text-2xl"
              style={{
                color: selectedPlanet.themeColor,
                textShadow: `0 0 14px ${selectedPlanet.themeColor}45`,
              }}
            >
              {getPlanetLabel(selectedPlanet)}
            </h1>

            <div className="mt-1.5 flex items-center gap-1.5 opacity-60">
              <span
                className="h-px w-12"
                style={{
                  background: `linear-gradient(90deg, transparent, ${selectedPlanet.themeColor})`,
                }}
              />
              <span
                className="h-1 w-1 rotate-45"
                style={{ backgroundColor: selectedPlanet.themeColor }}
              />
              <span
                className="h-px w-12"
                style={{
                  background: `linear-gradient(270deg, transparent, ${selectedPlanet.themeColor})`,
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center-Bottom Transient Toast, Tile Preview & Dock */}
      <div className="flex flex-col items-center gap-2.5">
        {toastMessage && (
          <div className="pointer-events-auto max-w-sm rounded-full border border-slate-700/70 bg-[#0b101d]/90 px-4 py-1.5 text-center text-[11px] text-slate-200 backdrop-blur-md">
            {toastMessage}
          </div>
        )}

        {viewMode === 'PLANET_FOCUS' && previewTile && (
          <div className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-slate-700/70 bg-[#080d18]/92 p-2.5 backdrop-blur-md">
            <img
              src={previewTile.backdropUrl ?? previewTile.imageUrl}
              alt={previewTile.title}
              crossOrigin="anonymous"
              className="h-14 w-20 shrink-0 rounded-lg object-cover object-center ring-1 ring-slate-700/70"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {previewTile.rank !== undefined ? (
                  <span className="font-mono text-[10px] font-semibold text-[#d4af37]">
                    TOP #{String(previewTile.rank).padStart(2, '0')}
                  </span>
                ) : (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-slate-400">
                    기록
                  </span>
                )}
                <span className="truncate text-xs font-semibold text-slate-100">
                  {previewTile.title}
                </span>
              </div>
              {previewTile.rating !== undefined && (
                <div className="mt-0.5 flex items-center gap-1 text-[10px] text-[#d4af37]">
                  <Star className="h-2.5 w-2.5 fill-[#d4af37]" />
                  <span className="font-mono">{previewTile.rating.toFixed(1)}</span>
                </div>
              )}
              {previewTile.review && (
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {previewTile.review}
                </p>
              )}

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDetailTile(previewTile)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-medium text-slate-200 transition active:scale-95"
                >
                  <PencilLine className="h-2.5 w-2.5 text-slate-400" />
                  <span>{previewTile.review ? '상세 · 수정' : '감상 남기기'}</span>
                </button>
                {previewTile.rank === undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      startPlacementFromExistingTile(
                        previewTile.planetId,
                        previewTile.tileIndex
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#d4af37]/45 bg-[#d4af37]/12 px-2.5 py-0.5 text-[10px] font-medium text-[#f3dca2] transition active:scale-95"
                  >
                    <Trophy className="h-2.5 w-2.5 text-[#d4af37]" />
                    <span>TOP 10에 넣기</span>
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewTile(null)}
              className="self-start rounded-full p-1 text-slate-500 transition hover:text-slate-300"
              aria-label="미리보기 닫기"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* First-User Onboarding Guide or Minimal Gesture Hint */}
        {isCurrentYearEmpty ? (
          <p className="rounded-full border border-[#d4af37]/25 bg-[#05070d]/75 px-3.5 py-1 text-[11px] text-[#f3dca2]/90 backdrop-blur-md">
            올해 본 첫 영화를 기록해 행성을 채워보세요
          </p>
        ) : viewMode === 'SOLAR_SYSTEM' ? (
          <p className="font-mono text-[10px] tracking-wider text-slate-500">
            행성 1탭 포커스 · 0.6초 꾹 눌러 2D 순위판
          </p>
        ) : null}

        {/* Primary Action Row: [2D 순위판] (in focus) + [+ 영화 기록] */}
        <div className="pointer-events-auto flex items-center gap-2">
          {viewMode === 'PLANET_FOCUS' && selectedPlanet && (
            <button
              type="button"
              data-tour="unfold-btn"
              onClick={() => openUnfold2D(selectedPlanet.id)}
              className="flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0b101d]/85 px-4 py-2.5 text-xs font-medium text-slate-100 backdrop-blur-md transition active:scale-95"
            >
              <Grid2x2 className="h-3.5 w-3.5 text-[#d4af37]" />
              <span>2D 순위판</span>
            </button>
          )}

          <button
            type="button"
            data-tour="record-btn"
            onClick={() => openMovieSearch(activePlanet?.id)}
            className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/60 bg-[#d4af37]/15 px-4 py-2.5 text-xs font-semibold text-[#f3dca2] backdrop-blur-md transition hover:bg-[#d4af37]/25 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>영화 기록</span>
          </button>
        </div>

        {/* Bottom Year Timeline Bar + [+ NEW] Planet Creator */}
        <nav
          data-tour="timeline-bar"
          aria-label="연도 타임라인"
          className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-slate-800/90 bg-[#05070d]/85 p-1 backdrop-blur-md"
        >
          {planets.map((planet) => {
            const isSelected = selectedPlanetId === planet.id;
            const count = Object.keys(planet.tiles).length;
            return (
              <button
                key={planet.id}
                type="button"
                onClick={() => focusPlanet(planet.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs transition ${
                  isSelected
                    ? 'bg-slate-800/90 text-slate-50 ring-1 ring-[#d4af37]/60'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{getPlanetLabel(planet)}</span>
                <span className="text-[10px] text-slate-500">
                  {count}/{planet.polyhedronType}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setCreatePlanetModalOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/80 px-2.5 py-1.5 font-mono text-[10px] font-medium text-slate-300 transition hover:border-[#d4af37]/50 hover:text-[#f3dca2] active:scale-95"
          >
            <Plus className="h-3 w-3 text-[#d4af37]" />
            <span>NEW</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import type { ViewMode } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';

const LEGACY_SOLAR_KEY = 'mtropy_onboarding_done_v1';

function tourStorageKey(screen: ViewMode): string {
  return `mtropy_tour_done_${screen}_v1`;
}

export function markScreenTourDone(screen: ViewMode): void {
  try {
    window.localStorage.setItem(tourStorageKey(screen), '1');
    if (screen === 'SOLAR_SYSTEM') {
      window.localStorage.setItem(LEGACY_SOLAR_KEY, '1');
    }
  } catch {
    // Ignore storage errors in private mode
  }
}

export function isScreenTourDone(screen: ViewMode): boolean {
  try {
    if (window.localStorage.getItem(tourStorageKey(screen)) === '1') return true;
    if (
      screen === 'SOLAR_SYSTEM' &&
      window.localStorage.getItem(LEGACY_SOLAR_KEY) === '1'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

interface TourStep {
  id: string;
  targetSelector: string | null;
  eyebrow: string;
  title: string;
  description: string;
  padding?: number;
  borderRadius?: number;
}

const SCREEN_TOURS: Record<ViewMode, TourStep[]> = {
  SOLAR_SYSTEM: [
    {
      id: 'solar-overview',
      targetSelector: null,
      eyebrow: 'STEP 01 · SOLAR ARCHIVE',
      title: '나만의 영화 태양계',
      description:
        '영화를 기록할 때마다 행성의 면이 하나씩 채워집니다. 행성을 1탭하면 가까이 보고, 0.6초 꾹 누르면 2D TOP 10 순위판이 열려요.',
    },
    {
      id: 'solar-record',
      targetSelector: '[data-tour="record-btn"]',
      eyebrow: 'STEP 02 · QUICK RECORD',
      title: '순위 부담 없이 바로 기록',
      description:
        '영화를 검색해 순위 없이 [그냥 기록]하거나, 올해 최고의 작품이라면 바로 [TOP 10 순위 타일]에 드래그해 배치할 수 있어요.',
      padding: 8,
    },
    {
      id: 'solar-timeline',
      targetSelector: '[data-tour="timeline-bar"]',
      eyebrow: 'STEP 03 · PLANETS',
      title: '연도 · 테마별 행성 & 진화',
      description:
        '12면체로 시작해 12칸을 다 채우면 32→42→92면체로 진화해요. [+ NEW]로 "인생영화", "감독전" 같은 테마 행성도 만들 수 있어요.',
      padding: 8,
    },
    {
      id: 'solar-cloud',
      targetSelector: '[data-tour="auth-btn"]',
      eyebrow: 'STEP 04 · CLOUD BACKUP',
      title: '클라우드 동기화',
      description:
        '로그인 없이 바로 써볼 수 있고, 나중에 로그인하면 지금까지 기록한 영화와 TOP 10 순위가 클라우드에 자동 백업됩니다.',
      padding: 6,
    },
  ],

  PLANET_FOCUS: [
    {
      id: 'planet-rotate',
      targetSelector: null,
      eyebrow: 'PLANET 01 · 3D EXPLORE',
      title: '행성 회전 & 타일 정면 보기',
      description:
        '화면을 드래그해 행성을 360° 돌려보고, 타일을 1탭하면 정면으로 회전하며 감상 정보가 열려요. 행성을 0.6초 꾹 누르면 2D 순위판이 펼쳐집니다.',
    },
    {
      id: 'planet-settings',
      targetSelector: '[data-tour="planet-badge"]',
      eyebrow: 'PLANET 02 · CUSTOMIZE',
      title: '행성 이름 · 색상 · 진화 & 폭파',
      description:
        '상단 행성 배지를 탭하면 이름과 디지털 글자색을 바꾸거나, 더 큰 다면체(12→32→42→92)로 진화·폭파할 수 있어요.',
      padding: 6,
    },
    {
      id: 'planet-unfold',
      targetSelector: '[data-tour="unfold-btn"]',
      eyebrow: 'PLANET 03 · 2D RANKING',
      title: '2D 순위판으로 펼치기',
      description:
        '꾹 누르기 대신 이 버튼으로도 언제든 TOP 10 삼각형 순위판과 전체 기록 보관함을 열 수 있어요.',
      padding: 8,
    },
  ],

  UNFOLD_2D: [
    {
      id: 'unfold-tabs',
      targetSelector: '[data-tour="layout-tabs"]',
      eyebrow: '2D 01 · TOP 10 & ARCHIVE',
      title: 'TOP 10과 일반 기록 분리',
      description:
        '[TOP 10 삼각형]에서는 최고 10편의 순위를 꾸미고, [전체 기록]에서는 순위 없이 저장한 모든 영화를 한눈에 관리할 수 있어요.',
      padding: 6,
    },
    {
      id: 'unfold-gestures',
      targetSelector: null,
      eyebrow: '2D 02 · TAP & DRAG',
      title: '1탭은 상세 · 꾹 누르기는 드래그',
      description:
        '채워진 타일을 1탭하면 별점·한줄평·크롭을 수정할 수 있어요. 타일을 꾹 누르면 자동으로 편집 모드가 켜져 드래그로 순위를 밀어낼 수 있습니다.',
    },
    {
      id: 'unfold-edit',
      targetSelector: '[data-tour="edit-btn"]',
      eyebrow: '2D 03 · ONE-HAND EDIT',
      title: '한 손 순위 편집 모드',
      description:
        '드래그 대신 [편집] 버튼을 켜면 두 칸을 순서대로 탭해 한 손으로도 간편하게 순위를 바꿀 수 있어요.',
      padding: 6,
    },
    {
      id: 'unfold-share',
      targetSelector: '[data-tour="share-btn"]',
      eyebrow: '2D 04 · SNS EXPORT',
      title: 'TOP 10 고화질 이미지 공유',
      description:
        '완성한 TOP 10 삼각형을 인스타 스토리(9:16)나 X·피드(4:5)용 고화질 PNG 카드로 저장하고 바로 공유해 보세요.',
      padding: 6,
    },
  ],
};

interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function OnboardingTour() {
  const activeScreen = useCineStore((s) => s.activeTourScreen);
  const viewMode = useCineStore((s) => s.viewMode);
  const pendingPlacement = useCineStore((s) => s.pendingPlacement);
  const setActiveTourScreen = useCineStore((s) => s.setActiveTourScreen);
  const setRankingLayout = useCineStore((s) => s.setRankingLayout);
  const setUnfoldMode = useCineStore((s) => s.setUnfoldMode);

  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  });

  // Auto-open the contextual tour on the user's VERY FIRST visit to each screen
  useEffect(() => {
    if (pendingPlacement) return;
    if (isScreenTourDone(viewMode)) return;

    const timer = window.setTimeout(() => {
      const s = useCineStore.getState();
      if (s.viewMode !== viewMode) return;
      if (
        s.activeTourScreen ||
        s.pendingPlacement ||
        s.movieSearchRequest ||
        s.detailTile ||
        s.authModalOpen ||
        s.createPlanetModalOpen ||
        s.planetSettingsOpen ||
        s.exportModalOpen ||
        s.evolutionPrompt ||
        s.detonatingPlanet
      ) {
        return;
      }

      if (viewMode === 'UNFOLD_2D') {
        setRankingLayout('TOP10_TRIANGLE');
        setUnfoldMode('VIEW');
      }
      setActiveTourScreen(viewMode);
    }, 620);

    return () => window.clearTimeout(timer);
  }, [viewMode, pendingPlacement, setActiveTourScreen, setRankingLayout, setUnfoldMode]);

  // Reset step to 0 whenever a tour opens; ensure UNFOLD_2D shows TOP 10 & VIEW for valid anchors
  useEffect(() => {
    if (!activeScreen) return;
    setStepIndex(0);
    if (activeScreen === 'UNFOLD_2D') {
      setRankingLayout('TOP10_TRIANGLE');
      setUnfoldMode('VIEW');
    }
  }, [activeScreen, setRankingLayout, setUnfoldMode]);

  // Close tour automatically if underlying viewMode changes away from the active tour screen
  useEffect(() => {
    if (activeScreen && activeScreen !== viewMode) {
      setActiveTourScreen(null);
    }
  }, [activeScreen, viewMode, setActiveTourScreen]);

  const steps = activeScreen ? SCREEN_TOURS[activeScreen] : [];
  const currentStep = steps[stepIndex] ?? steps[0] ?? null;

  const measureTarget = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport({ w, h });

    if (!activeScreen || !currentStep?.targetSelector) {
      setRect(null);
      return;
    }

    const el = document.querySelector(currentStep.targetSelector);
    if (!el) {
      setRect(null);
      return;
    }

    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) {
      setRect(null);
      return;
    }

    const pad = currentStep.padding ?? 8;
    setRect({
      x: Math.max(4, b.left - pad),
      y: Math.max(4, b.top - pad),
      width: b.width + pad * 2,
      height: b.height + pad * 2,
    });
  }, [activeScreen, currentStep]);

  useEffect(() => {
    measureTarget();
    const raf = requestAnimationFrame(measureTarget);
    const t = window.setTimeout(measureTarget, 180);
    window.addEventListener('resize', measureTarget);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener('resize', measureTarget);
    };
  }, [measureTarget]);

  const finishTour = () => {
    if (activeScreen) {
      markScreenTourDone(activeScreen);
    }
    setActiveTourScreen(null);
  };

  const handleNext = () => {
    if (stepIndex >= steps.length - 1) {
      finishTour();
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const cardWidth = Math.min(328, viewport.w - 32);
  const placeBelow = rect ? rect.y + rect.height / 2 < viewport.h * 0.45 : false;

  let cardStyle: React.CSSProperties;
  let caretLeft: number | null = null;

  if (!rect) {
    cardStyle = {
      width: cardWidth,
    };
  } else {
    const targetCenterX = rect.x + rect.width / 2;
    const clampedLeft = Math.max(
      16,
      Math.min(viewport.w - cardWidth - 16, targetCenterX - cardWidth / 2)
    );
    caretLeft = Math.max(20, Math.min(cardWidth - 20, targetCenterX - clampedLeft));

    if (placeBelow) {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        top: Math.min(viewport.h - 210, rect.y + rect.height + 14),
      };
    } else {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        bottom: Math.min(viewport.h - 140, viewport.h - rect.y + 14),
      };
    }
  }

  return (
    <AnimatePresence>
      {activeScreen && currentStep && (
        <motion.div
          key={`onboarding-tour-${activeScreen}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[60]"
          role="dialog"
          aria-modal="true"
          aria-label="Mtropy 사용 가이드"
        >
          {/* Dimmed backdrop with smooth SVG spotlight cutout */}
          <svg
            className="pointer-events-auto fixed inset-0 h-full w-full"
            width={viewport.w}
            height={viewport.h}
            onClick={handleNext}
          >
            <defs>
              <mask id="mtropy-tour-mask">
                <rect width="100%" height="100%" fill="white" />
                {rect && (
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.width}
                    height={rect.height}
                    rx={currentStep.borderRadius ?? 999}
                    ry={currentStep.borderRadius ?? 999}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              width="100%"
              height="100%"
              fill={rect ? 'rgba(5, 7, 13, 0.74)' : 'rgba(5, 7, 13, 0.58)'}
              mask="url(#mtropy-tour-mask)"
            />
            {rect && (
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                rx={currentStep.borderRadius ?? 999}
                ry={currentStep.borderRadius ?? 999}
                fill="none"
                stroke="#d4af37"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}
          </svg>

          {/* Floating Tooltip Card (flex-centered for center steps so Framer Motion never overrides translate) */}
          <div
            className={
              !rect
                ? 'pointer-events-none fixed inset-0 z-10 flex items-center justify-center px-4'
                : 'pointer-events-none fixed inset-0 z-10'
            }
          >
            <motion.div
              key={currentStep.id}
              initial={{ opacity: 0, y: placeBelow ? -8 : 8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              style={cardStyle}
              onClick={(e) => e.stopPropagation()}
              className={`pointer-events-auto rounded-2xl border border-[#d4af37]/50 bg-[#080d18]/96 p-4 shadow-[0_18px_42px_rgba(0,0,0,0.75)] backdrop-blur-md ${
                rect ? 'fixed' : 'relative'
              }`}
            >
              {/* Directional Caret */}
              {rect && caretLeft !== null && (
                <div
                  style={{ left: caretLeft }}
                  className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-[#d4af37]/50 bg-[#080d18] ${
                    placeBelow
                      ? '-top-[6px] border-l border-t'
                      : '-bottom-[6px] border-b border-r'
                  }`}
                />
              )}

              {/* Header Row */}
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#d4af37]">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>{currentStep.eyebrow}</span>
                </span>
                <button
                  type="button"
                  onClick={finishTour}
                  className="flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:text-slate-200"
                >
                  <span>건너뛰기</span>
                  <X className="h-3 w-3" />
                </button>
              </div>

              {/* Body */}
              <h3 className="mt-2 text-sm font-semibold text-slate-100">
                {currentStep.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {currentStep.description}
              </p>

              {/* Footer: Progress Dots + Prev / Next */}
              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                <div className="flex items-center gap-1.5">
                  {steps.map((s, idx) => (
                    <span
                      key={s.id}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === stepIndex
                          ? 'w-5 bg-[#d4af37]'
                          : 'w-1.5 bg-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {stepIndex > 0 && (
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="flex items-center gap-0.5 rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition active:scale-95"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>이전</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNext}
                    className="flex items-center gap-0.5 rounded-full border border-[#d4af37]/65 bg-[#d4af37]/20 px-3.5 py-1.5 text-[11px] font-semibold text-[#f3dca2] transition active:scale-95"
                  >
                    <span>
                      {stepIndex === steps.length - 1 ? '확인' : '다음'}
                    </span>
                    {stepIndex < steps.length - 1 && (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

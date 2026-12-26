import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { useCineStore } from '../../store/useCineStore';

const ONBOARDING_STORAGE_KEY = 'mtropy_onboarding_done_v1';

interface TourStep {
  id: string;
  targetSelector: string | null;
  eyebrow: string;
  title: string;
  description: string;
  padding?: number;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'solar-system',
    targetSelector: null,
    eyebrow: 'STEP 01 · SOLAR ARCHIVE',
    title: '나만의 영화 태양계',
    description:
      '영화를 기록할 때마다 행성의 면이 하나씩 채워집니다. 행성을 1탭하면 가까이 보고, 0.6초 꾹 누르면 2D TOP 10 순위판이 열려요.',
  },
  {
    id: 'record',
    targetSelector: '[data-tour="record-btn"]',
    eyebrow: 'STEP 02 · QUICK RECORD',
    title: '순위 부담 없이 바로 기록',
    description:
      '영화를 검색해 순위 없이 [그냥 기록]하거나, 올해 최고의 작품이라면 바로 [TOP 10 순위 타일]에 드래그해 배치할 수 있어요.',
    padding: 8,
  },
  {
    id: 'timeline',
    targetSelector: '[data-tour="timeline-bar"]',
    eyebrow: 'STEP 03 · PLANETS',
    title: '연도 · 테마별 행성 & 진화',
    description:
      '12면체로 시작해 칸을 다 채우면 32→42→92면체로 진화해요. [+ NEW]로 "인생영화", "감독전" 같은 나만의 테마 행성도 만들 수 있어요.',
    padding: 8,
  },
  {
    id: 'cloud',
    targetSelector: '[data-tour="auth-btn"]',
    eyebrow: 'STEP 04 · CLOUD BACKUP',
    title: '클라우드 동기화',
    description:
      '로그인 없이 바로 써볼 수 있고, 나중에 로그인하면 지금까지 기록한 영화와 TOP 10 순위가 클라우드에 자동 백업됩니다.',
    padding: 6,
  },
];

interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function markOnboardingDone(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
  } catch {
    // Ignore storage errors in private mode
  }
}

export function isOnboardingDone(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function OnboardingTour() {
  const open = useCineStore((s) => s.onboardingOpen);
  const viewMode = useCineStore((s) => s.viewMode);
  const setOnboardingOpen = useCineStore((s) => s.setOnboardingOpen);
  const returnToSolarSystem = useCineStore((s) => s.returnToSolarSystem);

  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  });

  // Auto-open on very first visit after the 3D scene settles
  useEffect(() => {
    if (isOnboardingDone()) return;
    const timer = window.setTimeout(() => {
      const s = useCineStore.getState();
      if (
        s.viewMode === 'SOLAR_SYSTEM' &&
        !s.movieSearchRequest &&
        !s.authModalOpen &&
        !s.createPlanetModalOpen
      ) {
        setOnboardingOpen(true);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [setOnboardingOpen]);

  // Reset step to 0 and ensure SOLAR_SYSTEM view whenever tour opens
  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    if (viewMode !== 'SOLAR_SYSTEM') {
      returnToSolarSystem();
    }
  }, [open, viewMode, returnToSolarSystem]);

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport({ w, h });

    if (!open || !currentStep.targetSelector) {
      setRect(null);
      return;
    }

    const el = document.querySelector(currentStep.targetSelector);
    if (!el) {
      setRect(null);
      return;
    }

    const b = el.getBoundingClientRect();
    const pad = currentStep.padding ?? 8;
    setRect({
      x: Math.max(4, b.left - pad),
      y: Math.max(4, b.top - pad),
      width: b.width + pad * 2,
      height: b.height + pad * 2,
    });
  }, [open, currentStep]);

  useEffect(() => {
    measureTarget();
    const raf = requestAnimationFrame(measureTarget);
    window.addEventListener('resize', measureTarget);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureTarget);
    };
  }, [measureTarget]);

  const finishTour = () => {
    markOnboardingDone();
    setOnboardingOpen(false);
  };

  const handleNext = () => {
    if (stepIndex >= TOUR_STEPS.length - 1) {
      finishTour();
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  // Compute safe non-clipping tooltip card placement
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
      {open && (
        <motion.div
          key="onboarding-tour-root"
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
                    rx={999}
                    ry={999}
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
                rx={999}
                ry={999}
                fill="none"
                stroke="#d4af37"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}
          </svg>

          {/* Floating Tooltip Card (flex-centered for Step 1 so Framer Motion never overrides translate) */}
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
              <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                <Sparkles className="h-3 w-3" />
                <span>{currentStep.eyebrow}</span>
              </span>
              <button
                type="button"
                onClick={finishTour}
                className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:text-slate-200"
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
                {TOUR_STEPS.map((s, idx) => (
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
                    {stepIndex === TOUR_STEPS.length - 1 ? '시작하기' : '다음'}
                  </span>
                  {stepIndex < TOUR_STEPS.length - 1 && (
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

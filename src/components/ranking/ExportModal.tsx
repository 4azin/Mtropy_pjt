import { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Loader2, Share2, X } from 'lucide-react';
import { getPlanetLabel, type Planet } from '../../types/cinema';
import { getCssCropStyle } from '../../lib/textureCache';
import { useCineStore } from '../../store/useCineStore';

type AspectPreset = 'STORY_9_16' | 'FEED_4_5';

const PYRAMID_ROWS: number[][] = [
  [0],
  [1, 2],
  [3, 4, 5],
  [6, 7, 8, 9],
];

const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

/**
 * Clean, read-only hexagon tile tailored for crisp PNG export (no edit buttons or + icons).
 */
function ExportHexTile({
  planet,
  tileIndex,
  hexWidth,
}: {
  planet: Planet;
  tileIndex: number;
  hexWidth: number;
}) {
  const candidate = planet.tiles[tileIndex];
  const movie =
    candidate && candidate.rank === tileIndex + 1 ? candidate : undefined;
  const hexHeight = hexWidth * 1.1547;
  const rankLabel = String(tileIndex + 1).padStart(2, '0');

  return (
    <div
      style={{ width: hexWidth, height: hexHeight }}
      className="relative shrink-0"
    >
      <div
        className="relative h-full w-full overflow-hidden bg-[#0c1324]"
        style={{ clipPath: HEX_CLIP }}
      >
        {movie ? (
          <>
            <img
              src={movie.imageUrl}
              alt={movie.title}
              crossOrigin="anonymous"
              style={getCssCropStyle(movie.imageCrop)}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#05070d]/90 via-[#05070d]/30 to-transparent" />
            <span className="absolute bottom-[11%] left-1/2 -translate-x-1/2 font-mono text-[9px] font-semibold tracking-wider text-[#f3dca2]">
              {rankLabel}
            </span>
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="font-mono text-[9px] text-[#d4af37]/35">
              {rankLabel}
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <polygon
          points="50,1 99,25.5 99,74.5 50,99 1,74.5 1,25.5"
          fill="none"
          stroke={movie ? 'rgba(212, 175, 55, 0.8)' : 'rgba(212, 175, 55, 0.25)'}
          strokeWidth={movie ? 1.4 : 1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

async function waitForImagesLoaded(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        window.setTimeout(done, 2500);
      });
    })
  );
}

export function ExportModal() {
  const open = useCineStore((s) => s.exportModalOpen);
  const planets = useCineStore((s) => s.planets);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const setExportModalOpen = useCineStore((s) => s.setExportModalOpen);
  const setToast = useCineStore((s) => s.setToast);

  const [aspect, setAspect] = useState<AspectPreset>('STORY_9_16');
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const planet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId) ?? null,
    [planets, selectedPlanetId]
  );

  const planetLabel = planet ? getPlanetLabel(planet) : '';
  const totalFilms = planet ? Object.keys(planet.tiles).length : 0;

  const top3Titles = useMemo(() => {
    if (!planet) return [];
    return [0, 1, 2]
      .map((i) => {
        const t = planet.tiles[i];
        return t && t.rank === i + 1 ? t : undefined;
      })
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [planet]);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const generatePngDataUrl = async (): Promise<string> => {
    const node = cardRef.current;
    if (!node) throw new Error('NO_CAPTURE_NODE');

    await waitForImagesLoaded(node);
    const opts = {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#05070d',
    };
    // Warmup pass mitigates intermittent blank images on iOS Safari first capture
    await toPng(node, opts);
    return await toPng(node, opts);
  };

  const handleDownload = async () => {
    if (!planet || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await generatePngDataUrl();
      const safeName = planetLabel.replace(/[^a-zA-Z0-9가-힣_-]/g, '-');
      const link = document.createElement('a');
      link.download = `mtropy-${safeName}-top10.png`;
      link.href = dataUrl;
      link.click();
      setToast('TOP 10 이미지가 저장되었습니다');
    } catch (err) {
      console.error('[Mtropy PNG Export Error]', err);
      setToast('이미지 생성 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!planet || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await generatePngDataUrl();
      const blob = await (await fetch(dataUrl)).blob();
      const safeName = planetLabel.replace(/[^a-zA-Z0-9가-힣_-]/g, '-');
      const file = new File([blob], `mtropy-${safeName}-top10.png`, {
        type: 'image/png',
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${planetLabel} TOP 10 — MTROPY`,
          text: `${planetLabel} 나의 영화 TOP 10 #Mtropy`,
          files: [file],
        });
      } else {
        // Fallback to download if browser supports navigator.share without file sharing
        const link = document.createElement('a');
        link.download = file.name;
        link.href = dataUrl;
        link.click();
        setToast('파일 공유 미지원 브라우저여서 이미지로 저장했습니다');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        console.error('[Mtropy Share Error]', err);
        setToast('공유에 실패했습니다. [PNG 저장]을 이용해 주세요.');
      }
    } finally {
      setExporting(false);
    }
  };

  const isStory = aspect === 'STORY_9_16';
  const hexW = isStory ? 66 : 62;
  const hexH = hexW * 1.1547;

  return (
    <AnimatePresence>
      {open && planet && (
        <motion.div
          key="export-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setExportModalOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05070d]/88 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                  SHARE CARD
                </p>
                <h3 className="text-sm font-semibold text-slate-100">
                  TOP 10 이미지 저장 · 공유
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Aspect Ratio Toggle */}
            <div className="shrink-0 px-4 pt-3">
              <div className="grid grid-cols-2 rounded-full border border-slate-800 bg-[#05070d] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAspect('STORY_9_16')}
                  className={`rounded-full py-1.5 font-medium transition ${
                    isStory
                      ? 'bg-slate-800 text-[#f3dca2] ring-1 ring-[#d4af37]/40'
                      : 'text-slate-400'
                  }`}
                >
                  스토리 (9:16)
                </button>
                <button
                  type="button"
                  onClick={() => setAspect('FEED_4_5')}
                  className={`rounded-full py-1.5 font-medium transition ${
                    !isStory
                      ? 'bg-slate-800 text-[#f3dca2] ring-1 ring-[#d4af37]/40'
                      : 'text-slate-400'
                  }`}
                >
                  피드 · X (4:5)
                </button>
              </div>
            </div>

            {/* Scrollable Preview Frame */}
            <div className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-3">
              {/* Actual Capture Target Node */}
              <div
                ref={cardRef}
                style={{
                  width: 312,
                  height: isStory ? 554 : 390,
                  background:
                    'radial-gradient(circle at 50% 18%, #121b30 0%, #070b15 52%, #05070d 100%)',
                }}
                className="relative flex shrink-0 flex-col items-center justify-between overflow-hidden rounded-2xl border border-[#d4af37]/30 px-4 py-5"
              >
                {/* Decorative hairline orbital arc */}
                <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full border border-[#d4af37]/15" />

                {/* Card Header */}
                <div className="relative z-10 text-center">
                  <div className="font-mono text-[9px] tracking-[0.3em] text-[#d4af37]/85">
                    MTROPY ARCHIVE
                  </div>
                  <h4 className="mt-1 text-lg font-semibold tracking-tight text-slate-50">
                    {planetLabel}{' '}
                    <span className="font-mono text-sm font-normal text-[#f3dca2]">
                      TOP 10
                    </span>
                  </h4>
                </div>

                {/* Pyramid */}
                <div className="relative z-10 flex flex-col items-center">
                  {PYRAMID_ROWS.map((row, rowIdx) => (
                    <div
                      key={rowIdx}
                      className="flex items-center justify-center gap-1"
                      style={
                        rowIdx > 0
                          ? { marginTop: -(hexH * 0.215) }
                          : undefined
                      }
                    >
                      {row.map((tileIndex) => (
                        <ExportHexTile
                          key={tileIndex}
                          planet={planet}
                          tileIndex={tileIndex}
                          hexWidth={hexW}
                        />
                      ))}
                    </div>
                  ))}
                </div>

                {/* Card Footer */}
                <div className="relative z-10 w-full text-center">
                  {isStory && top3Titles.length > 0 && (
                    <div className="mb-3 space-y-0.5 border-t border-slate-800/80 pt-2.5">
                      {top3Titles.map((t, idx) => (
                        <div
                          key={t.id}
                          className="truncate font-mono text-[10px] text-slate-300"
                        >
                          <span className="text-[#d4af37]">
                            0{idx + 1}
                          </span>{' '}
                          {t.title}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[9px] tracking-[0.18em] text-slate-500">
                    <span>{totalFilms} FILMS ARCHIVED</span>
                    <span className="text-[#d4af37]/75">MTROPY</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Export Action Buttons */}
            <div className="flex shrink-0 items-center gap-2 border-t border-slate-800/80 p-3.5">
              {canNativeShare && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleNativeShare()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#d4af37]/65 bg-[#d4af37]/20 py-2.5 text-xs font-semibold text-[#f3dca2] transition active:scale-[0.98] disabled:opacity-50"
                >
                  {exporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5 text-[#d4af37]" />
                  )}
                  <span>SNS 공유</span>
                </button>
              )}
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownload()}
                className={`flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 py-2.5 text-xs font-medium text-slate-100 transition active:scale-[0.98] disabled:opacity-50 ${
                  canNativeShare ? 'px-4' : 'w-full'
                }`}
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-[#d4af37]" />
                )}
                <span>PNG 저장</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

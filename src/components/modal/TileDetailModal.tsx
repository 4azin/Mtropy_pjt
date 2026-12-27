import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArchiveRestore,
  Check,
  Image as ImageIcon,
  Loader2,
  Save,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { ImageCrop, MovieTile } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';
import { DEFAULT_IMAGE_CROP } from '../../lib/textureCache';
import {
  getMovieHeroBackdrop,
  getMovieImages,
  type TmdbImageCandidate,
} from '../../lib/tmdb';
import { TileCropEditor } from './TileCropEditor';

export function TileDetailModal() {
  const tile = useCineStore((s) => s.detailTile);
  const setDetailTile = useCineStore((s) => s.setDetailTile);
  const updateMovieTile = useCineStore((s) => s.updateMovieTile);
  const deleteMovieTile = useCineStore((s) => s.deleteMovieTile);
  const startPlacementFromExistingTile = useCineStore(
    (s) => s.startPlacementFromExistingTile
  );
  const demoteFromTop10 = useCineStore((s) => s.demoteFromTop10);

  const [imageUrl, setImageUrl] = useState('');
  const [heroBackdropUrl, setHeroBackdropUrl] = useState<string | null>(null);
  const [imageCrop, setImageCrop] = useState<ImageCrop>({ ...DEFAULT_IMAGE_CROP });
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [review, setReview] = useState('');
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [imageCandidates, setImageCandidates] = useState<TmdbImageCandidate[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Sync draft form whenever opened tile changes
  useEffect(() => {
    if (!tile) {
      setShowImagePicker(false);
      setImageCandidates([]);
      setConfirmDelete(false);
      return;
    }
    setImageUrl(tile.imageUrl);
    setHeroBackdropUrl(tile.backdropUrl ?? null);
    setImageCrop(tile.imageCrop ? { ...tile.imageCrop } : { ...DEFAULT_IMAGE_CROP });
    setRating(tile.rating);
    setReview(tile.review ?? '');
    setShowImagePicker(false);
    setImageCandidates([]);
    setConfirmDelete(false);
  }, [tile]);

  // Backfill original 16:9 TMDB hero backdrop for tiles saved before backdropUrl existed
  useEffect(() => {
    if (!tile || tile.backdropUrl || !tile.imageUrl.includes('image.tmdb.org')) return;
    const controller = new AbortController();
    getMovieHeroBackdrop(tile.tmdbId, controller.signal)
      .then((url) => {
        if (url && !controller.signal.aborted) {
          setHeroBackdropUrl(url);
        }
      })
      .catch(() => {
        // Fallback silently if offline
      });
    return () => controller.abort();
  }, [tile]);

  // Lazily fetch TMDB stills/posters only when user opens the image picker
  useEffect(() => {
    if (!tile || !showImagePicker || imageCandidates.length > 0) return;

    const controller = new AbortController();
    setLoadingImages(true);
    getMovieImages(tile.tmdbId, controller.signal)
      .then((list) => setImageCandidates(list))
      .catch(() => {
        // Sample movies or offline: keep existing image
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingImages(false);
      });

    return () => controller.abort();
  }, [tile, showImagePicker, imageCandidates.length]);

  const isRanked = tile?.rank !== undefined;
  const origCrop = tile?.imageCrop ?? DEFAULT_IMAGE_CROP;
  const cropChanged =
    Math.abs(imageCrop.x - origCrop.x) > 0.005 ||
    Math.abs(imageCrop.y - origCrop.y) > 0.005 ||
    Math.abs(imageCrop.zoom - origCrop.zoom) > 0.005;
  const isDirty = Boolean(
    tile &&
      (imageUrl !== tile.imageUrl ||
        cropChanged ||
        rating !== tile.rating ||
        review.trim() !== (tile.review ?? '').trim())
  );

  const handleSave = (target: MovieTile) => {
    const isDefaultCrop =
      Math.abs(imageCrop.x) < 0.01 &&
      Math.abs(imageCrop.y) < 0.01 &&
      Math.abs(imageCrop.zoom - 1) < 0.01;
    updateMovieTile(target.planetId, target.tileIndex, {
      imageUrl,
      backdropUrl: heroBackdropUrl ?? target.backdropUrl,
      imageCrop: isDefaultCrop ? { ...DEFAULT_IMAGE_CROP } : imageCrop,
      rating,
      review: review.trim() || undefined,
    });
  };

  return (
    <AnimatePresence>
      {tile && (
        <motion.div
          key="tile-detail-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setDetailTile(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#05070d]/80 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
          >
            {/* Original 16:9 Main Movie Hero Banner (uncropped, Netflix/Watcha style) */}
            <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-slate-900">
              <img
                src={heroBackdropUrl ?? tile.backdropUrl ?? tile.imageUrl}
                alt={tile.title}
                crossOrigin="anonymous"
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080d18] via-transparent to-[#05070d]/45" />

              <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-[#05070d]/80 px-2.5 py-1 backdrop-blur-md">
                {isRanked ? (
                  <>
                    <span className="font-mono text-xs font-semibold text-[#d4af37]">
                      #{String(tile.rank).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[9px] tracking-widest text-[#d4af37]/85">
                      TOP 10
                    </span>
                  </>
                ) : (
                  <span className="font-mono text-[10px] tracking-widest text-slate-300">
                    ARCHIVE · 일반 기록
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setDetailTile(null)}
                aria-label="상세 닫기"
                className="absolute right-3 top-3 rounded-full border border-slate-700/70 bg-[#05070d]/80 p-1.5 text-slate-300 backdrop-blur-md transition active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowImagePicker((v) => !v)}
                className="absolute bottom-2.5 right-3 flex items-center gap-1 rounded-full border border-slate-600/70 bg-[#05070d]/80 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-md transition active:scale-95"
              >
                <ImageIcon className="h-3 w-3 text-[#d4af37]" />
                <span>{showImagePicker ? '타일 크롭 닫기' : '타일 이미지 · 크롭'}</span>
              </button>
            </div>

            {/* Scrollable Form & Actions */}
            <div className="flex-1 overflow-y-auto p-4">
              <h3 className="text-base font-semibold text-slate-100">{tile.title}</h3>

              {/* Optional Polygon Crop Editor + TMDB Still/Poster Picker */}
              {showImagePicker && (
                <div className="mt-3 space-y-2.5">
                  <TileCropEditor
                    imageUrl={imageUrl || tile.imageUrl}
                    crop={imageCrop}
                    shape={tile.isPentagon ? 'pentagon' : 'hexagon'}
                    onChange={setImageCrop}
                  />

                  <div className="rounded-xl border border-slate-800/90 bg-[#0b1120] p-2.5">
                    <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                      TMDB STILLS &amp; POSTERS
                    </div>
                    {loadingImages ? (
                      <div className="flex items-center gap-1.5 py-3 text-[11px] text-slate-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#d4af37]" />
                        <span>TMDB 스틸컷·포스터 불러오는 중...</span>
                      </div>
                    ) : imageCandidates.length > 0 ? (
                      <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
                        {imageCandidates.map((img) => {
                          const active = imageUrl === img.tileUrl;
                          return (
                            <button
                              key={img.path}
                              type="button"
                              onClick={() => {
                                setImageUrl(img.tileUrl);
                                setImageCrop({ ...DEFAULT_IMAGE_CROP });
                              }}
                              className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border transition ${
                                active
                                  ? 'border-[#d4af37] ring-1 ring-[#d4af37]'
                                  : 'border-slate-700/70 opacity-75 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={img.tileUrl}
                                alt=""
                                crossOrigin="anonymous"
                                className="h-full w-full object-cover"
                              />
                              {active && (
                                <span className="absolute right-1 top-1 rounded-full bg-[#d4af37] p-0.5 text-[#05070d]">
                                  <Check className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="py-1 text-[11px] text-slate-500">
                        변경 가능한 TMDB 이미지가 없습니다.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 0.5-Step Rating Editor */}
              <div className="mt-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-wider text-slate-400">
                    RATING
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#f3dca2]">
                      {rating !== undefined ? `${rating.toFixed(1)} / 5.0` : '미입력'}
                    </span>
                    {rating !== undefined && (
                      <button
                        type="button"
                        onClick={() => setRating(undefined)}
                        className="text-[10px] text-slate-500 hover:text-slate-300"
                      >
                        초기화
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRating((prev) =>
                        prev === undefined
                          ? 3.5
                          : Math.max(0.5, Number((prev - 0.5).toFixed(1)))
                      )
                    }
                    className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 active:scale-95"
                  >
                    -0.5
                  </button>
                  <div className="flex flex-1 justify-center gap-1">
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const filled = (rating ?? 0) >= starVal;
                      const half = !filled && (rating ?? 0) >= starVal - 0.5;
                      return (
                        <button
                          key={starVal}
                          type="button"
                          onClick={() => setRating(starVal)}
                          className="p-0.5 transition active:scale-90"
                          aria-label={`${starVal}점`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              filled
                                ? 'fill-[#d4af37] text-[#d4af37]'
                                : half
                                  ? 'fill-[#d4af37]/45 text-[#d4af37]'
                                  : 'text-slate-600'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setRating((prev) =>
                        prev === undefined
                          ? 4.0
                          : Math.min(5.0, Number((prev + 0.5).toFixed(1)))
                      )
                    }
                    className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 active:scale-95"
                  >
                    +0.5
                  </button>
                </div>
              </div>

              {/* One-line Review Editor */}
              <div className="mt-3.5">
                <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                  ONE-LINE REVIEW
                </div>
                <textarea
                  rows={2}
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  placeholder="이 영화에 대한 짧은 한줄평을 남겨보세요..."
                  className="w-full resize-none rounded-xl border border-slate-700/80 bg-[#0b1120] p-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                />
              </div>

              {isDirty && (
                <button
                  type="button"
                  onClick={() => handleSave(tile)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-200 transition active:scale-[0.98]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>변경사항 저장</span>
                </button>
              )}

              {/* Rank Placement & Archive Actions */}
              <div className="mt-4 flex flex-col gap-2 border-t border-slate-800/80 pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    if (isDirty) handleSave(tile);
                    startPlacementFromExistingTile(tile.planetId, tile.tileIndex);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#d4af37]/55 bg-[#d4af37]/15 py-2.5 text-xs font-semibold text-[#f3dca2] transition hover:bg-[#d4af37]/25 active:scale-95"
                >
                  <Trophy className="h-3.5 w-3.5 text-[#d4af37]" />
                  <span>
                    {isRanked ? 'TOP 10 순위 이동하기' : 'TOP 10 순위 타일로 이동'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  {isRanked && (
                    <button
                      type="button"
                      onClick={() => demoteFromTop10(tile.planetId, tile.tileIndex)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/70 py-2 text-xs font-medium text-slate-300 transition active:scale-95"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5 text-slate-400" />
                      <span>순위 제외</span>
                    </button>
                  )}

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className={`flex items-center justify-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 transition active:scale-95 ${
                        isRanked ? '' : 'flex-1'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>삭제</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => deleteMovieTile(tile.planetId, tile.tileIndex)}
                      className={`flex items-center justify-center gap-1 rounded-full border border-rose-500/70 bg-rose-500/25 px-4 py-2 text-xs font-semibold text-rose-100 transition active:scale-95 ${
                        isRanked ? '' : 'flex-1'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>정말 삭제</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

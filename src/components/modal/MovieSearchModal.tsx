import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Loader2,
  Search,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { getPlanetLabel, TOP_RANK_LIMIT, type ImageCrop } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';
import { DEFAULT_IMAGE_CROP } from '../../lib/textureCache';
import {
  getMovieImages,
  getTrendingMovies,
  pickDefaultTileImageUrl,
  searchMovies,
  tmdbHeroBackdropUrl,
  tmdbTileImageUrl,
  type TmdbImageCandidate,
  type TmdbMovieSummary,
} from '../../lib/tmdb';
import { TileCropEditor } from './TileCropEditor';

function formatTmdbError(err: unknown): string {
  if (!(err instanceof Error)) return '영화 검색 중 오류가 발생했습니다.';
  if (err.message === 'TMDB_MISSING_KEY') {
    return '.env.local에 VITE_TMDB_ACCESS_TOKEN이 비어 있습니다. 키를 입력 후 개발 서버를 재시작해 주세요.';
  }
  if (err.message === 'TMDB_UNAUTHORIZED') {
    return 'TMDB 토큰 인증에 실패했습니다. .env.local의 토큰을 확인하고 개발 서버를 재시작해 주세요.';
  }
  return 'TMDB 연결에 실패했습니다. 네트워크 상태를 확인해 주세요.';
}

export function MovieSearchModal() {
  const request = useCineStore((s) => s.movieSearchRequest);
  const planets = useCineStore((s) => s.planets);

  const closeMovieSearch = useCineStore((s) => s.closeMovieSearch);
  const recordMovieAsArchive = useCineStore((s) => s.recordMovieAsArchive);
  const recordMovieToSlot = useCineStore((s) => s.recordMovieToSlot);
  const startPlacementForNewMovie = useCineStore((s) => s.startPlacementForNewMovie);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbMovieSummary[]>([]);
  const [trending, setTrending] = useState<TmdbMovieSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 2: selected film confirmation & optional details
  const [selected, setSelected] = useState<TmdbMovieSummary | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState('');
  const [imageCrop, setImageCrop] = useState<ImageCrop>({ ...DEFAULT_IMAGE_CROP });
  const [imageCandidates, setImageCandidates] = useState<TmdbImageCandidate[]>([]);
  const [loadingImages, setLoadingImages] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [review, setReview] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  const targetPlanet = useMemo(
    () => (request ? planets.find((p) => p.id === request.planetId) ?? null : null),
    [planets, request]
  );

  const recordedTmdbIds = useMemo(() => {
    if (!targetPlanet) return new Set<number>();
    return new Set(Object.values(targetPlanet.tiles).map((t) => t.tmdbId));
  }, [targetPlanet]);

  // Reset modal state on open/close & fetch trending movies
  useEffect(() => {
    if (!request) {
      setQuery('');
      setResults([]);
      setSelected(null);
      setSelectedImageUrl('');
      setImageCrop({ ...DEFAULT_IMAGE_CROP });
      setImageCandidates([]);
      setShowOptionalDetails(false);
      setRating(undefined);
      setReview('');
      setErrorMsg(null);
      return;
    }

    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 120);
    const controller = new AbortController();

    setLoading(true);
    setErrorMsg(null);
    getTrendingMovies(controller.signal)
      .then((list) => setTrending(list))
      .catch((err) => {
        if (controller.signal.aborted) return;
        setErrorMsg(formatTmdbError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      window.clearTimeout(focusTimer);
      controller.abort();
    };
  }, [request]);

  // 300ms debounced Korean movie search
  useEffect(() => {
    if (!request) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setErrorMsg(null);
      searchMovies(trimmed, controller.signal)
        .then((list) => setResults(list))
        .catch((err) => {
          if (controller.signal.aborted) return;
          setErrorMsg(formatTmdbError(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, request]);

  // Fetch image candidates lazily when optional details panel is expanded
  useEffect(() => {
    if (!selected || !showOptionalDetails) return;
    if (imageCandidates.length > 0) return;

    const controller = new AbortController();
    setLoadingImages(true);
    getMovieImages(selected.id, controller.signal)
      .then((list) => setImageCandidates(list))
      .catch(() => {
        // Fallback to default image silently
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingImages(false);
      });

    return () => controller.abort();
  }, [selected, showOptionalDetails, imageCandidates.length]);

  const handleSelectMovie = (movie: TmdbMovieSummary) => {
    setSelected(movie);
    setSelectedImageUrl(pickDefaultTileImageUrl(movie));
    setImageCrop({ ...DEFAULT_IMAGE_CROP });
    setImageCandidates([]);
    setShowOptionalDetails(false);
    setRating(undefined);
    setReview('');
  };

  const buildPayload = () => {
    if (!selected) return null;
    const isCustomCrop =
      Math.abs(imageCrop.x) > 0.01 ||
      Math.abs(imageCrop.y) > 0.01 ||
      Math.abs(imageCrop.zoom - 1) > 0.01;
    return {
      tmdbId: selected.id,
      title: selected.title,
      imageUrl: selectedImageUrl || pickDefaultTileImageUrl(selected),
      backdropUrl: selected.backdropPath
        ? tmdbHeroBackdropUrl(selected.backdropPath)
        : undefined,
      imageCrop: isCustomCrop ? imageCrop : undefined,
      rating,
      review: review.trim() || undefined,
    };
  };

  const displayList = query.trim() ? results : trending;
  const targetSlot = request?.targetSlotIndex;
  const isTargetTop10 = targetSlot !== undefined && targetSlot < TOP_RANK_LIMIT;

  return (
    <AnimatePresence>
      {request && targetPlanet && (
        <motion.div
          key="movie-search-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={closeMovieSearch}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#05070d]/80 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#080d18] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800/80 px-4 py-3">
              <div className="flex items-center gap-2">
                {selected && (
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="검색 목록으로"
                    className="rounded-full p-1 text-slate-400 transition hover:text-slate-200"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div>
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#d4af37]">
                    {getPlanetLabel(targetPlanet)} ARCHIVE
                    {targetSlot !== undefined
                      ? isTargetTop10
                        ? ` · TOP #${String(targetSlot + 1).padStart(2, '0')}`
                        : ' · 일반 기록'
                      : ''}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {selected ? '기록 방식 선택' : '영화 검색'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeMovieSearch}
                aria-label="닫기"
                className="rounded-full p-1 text-slate-400 transition hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!selected ? (
              /* STEP 1: Live Korean Search & Trending List */
              <>
                <div className="shrink-0 border-b border-slate-800/70 px-4 py-3">
                  <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500" />
                    <input
                      ref={inputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="영화 제목 검색 (예: 듄, 기생충, 헤어질 결심)"
                      className="w-full rounded-xl border border-slate-700/80 bg-[#0b1120] py-2.5 pl-9 pr-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="검색어 지우기"
                        className="absolute right-2.5 rounded-full p-1 text-slate-500 hover:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 py-2.5">
                  <div className="mb-2 px-1 font-mono text-[10px] tracking-widest text-slate-500">
                    {query.trim() ? 'SEARCH RESULTS' : 'TRENDING THIS WEEK'}
                  </div>

                  {errorMsg && (
                    <div className="mx-1 my-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
                      {errorMsg}
                    </div>
                  )}

                  {loading && (
                    <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-[#d4af37]" />
                      <span>TMDB 검색 중...</span>
                    </div>
                  )}

                  {!loading && !errorMsg && displayList.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-500">
                      {query.trim()
                        ? `'${query.trim()}'에 대한 검색 결과가 없습니다.`
                        : '검색어를 입력해 영화를 찾아보세요.'}
                    </div>
                  )}

                  {!loading && displayList.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {displayList.map((movie) => {
                        const alreadySaved = recordedTmdbIds.has(movie.id);
                        const thumbUrl = pickDefaultTileImageUrl(movie);
                        return (
                          <button
                            key={movie.id}
                            type="button"
                            onClick={() => handleSelectMovie(movie)}
                            className="flex items-center gap-3 rounded-xl border border-transparent bg-[#0b1120]/70 p-2 text-left transition hover:border-slate-700/80 hover:bg-[#0f172a]/90 active:scale-[0.99]"
                          >
                            <img
                              src={thumbUrl}
                              alt={movie.title}
                              crossOrigin="anonymous"
                              loading="lazy"
                              className="h-12 w-20 shrink-0 rounded-lg bg-slate-900 object-cover ring-1 ring-slate-800"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-medium text-slate-100">
                                  {movie.title}
                                </span>
                                {alreadySaved && (
                                  <span className="shrink-0 rounded bg-[#d4af37]/15 px-1.5 py-0.5 font-mono text-[9px] text-[#f3dca2]">
                                    기록됨
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-slate-400">
                                {movie.releaseYear && <span>{movie.releaseYear}</span>}
                                {movie.voteAverage > 0 && (
                                  <span className="flex items-center gap-0.5 text-[#d4af37]/85">
                                    <Star className="h-2.5 w-2.5 fill-[#d4af37]" />
                                    {(movie.voteAverage / 2).toFixed(1)}
                                  </span>
                                )}
                                {movie.originalTitle &&
                                  movie.originalTitle !== movie.title && (
                                    <span className="truncate text-slate-500">
                                      {movie.originalTitle}
                                    </span>
                                  )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* STEP 2: WYSIWYG Polygon Crop Preview + 1-Tap Archive vs TOP 10 Placement */
              <div className="flex-1 overflow-y-auto p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="truncate text-base font-semibold text-slate-100">
                      {selected.title}
                    </h4>
                    {selected.releaseYear && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {selected.releaseYear}
                      </span>
                    )}
                  </div>

                  {/* Quick Backdrop / Poster toggle right next to title */}
                  {selected.backdropPath && selected.posterPath && (
                    <div className="flex shrink-0 rounded-full border border-slate-800 bg-[#0b1120] p-0.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedImageUrl(tmdbTileImageUrl(selected.backdropPath!));
                          setImageCrop({ ...DEFAULT_IMAGE_CROP });
                        }}
                        className={`rounded-full px-2.5 py-1 transition ${
                          selectedImageUrl === tmdbTileImageUrl(selected.backdropPath)
                            ? 'bg-slate-800 text-[#f3dca2]'
                            : 'text-slate-400'
                        }`}
                      >
                        스틸컷
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedImageUrl(tmdbTileImageUrl(selected.posterPath!));
                          setImageCrop({ ...DEFAULT_IMAGE_CROP });
                        }}
                        className={`rounded-full px-2.5 py-1 transition ${
                          selectedImageUrl === tmdbTileImageUrl(selected.posterPath)
                            ? 'bg-slate-800 text-[#f3dca2]'
                            : 'text-slate-400'
                        }`}
                      >
                        포스터
                      </button>
                    </div>
                  )}
                </div>

                <TileCropEditor
                  imageUrl={selectedImageUrl}
                  crop={imageCrop}
                  shape={isTargetTop10 || targetSlot === undefined ? 'pentagon' : 'hexagon'}
                  onChange={setImageCrop}
                />

                {/* Collapsible Optional Details (Default closed for 1-tap recording!) */}
                <button
                  type="button"
                  onClick={() => setShowOptionalDetails((v) => !v)}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-800/90 bg-[#0b1120]/60 px-3.5 py-2.5 text-xs text-slate-300 transition hover:border-slate-700"
                >
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                    <span>이미지 선택 · 별점 · 한줄평 지금 남기기 (선택)</span>
                  </span>
                  {showOptionalDetails ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  )}
                </button>

                {showOptionalDetails && (
                  <div className="mt-2.5 space-y-3 rounded-xl border border-slate-800/80 bg-[#0b1120]/70 p-3">
                    {/* Image Picker */}
                    <div>
                      <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                        STILL / POSTER
                      </div>
                      {loadingImages ? (
                        <div className="flex items-center gap-1.5 py-3 text-[11px] text-slate-500">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>이미지 불러오는 중...</span>
                        </div>
                      ) : imageCandidates.length > 0 ? (
                        <div className="no-scrollbar flex gap-2 overflow-x-auto py-0.5">
                          {imageCandidates.map((img) => {
                            const active = selectedImageUrl === img.tileUrl;
                            return (
                              <button
                                key={img.path}
                                type="button"
                                onClick={() => setSelectedImageUrl(img.tileUrl)}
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
                        <p className="text-[11px] text-slate-500">
                          기본 이미지를 사용합니다.
                        </p>
                      )}
                    </div>

                    {/* 0.5-Step Rating */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-mono text-[10px] tracking-wider text-slate-400">
                          RATING
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#f3dca2]">
                          {rating !== undefined ? `${rating.toFixed(1)} / 5.0` : '미입력'}
                        </span>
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

                    {/* One-line Review */}
                    <div>
                      <div className="mb-1.5 font-mono text-[10px] tracking-wider text-slate-400">
                        ONE-LINE REVIEW
                      </div>
                      <textarea
                        rows={2}
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                        placeholder="짧은 한줄평을 남겨보세요..."
                        className="w-full resize-none rounded-lg border border-slate-700/80 bg-[#080d18] p-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#d4af37]/60 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Primary Save Actions */}
                <div className="mt-4 flex flex-col gap-2.5">
                  {targetSlot !== undefined ? (
                    <button
                      type="button"
                      onClick={() => {
                        const payload = buildPayload();
                        if (payload) {
                          recordMovieToSlot(targetPlanet.id, targetSlot, payload);
                        }
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#d4af37]/60 bg-[#d4af37]/18 py-3 text-xs font-semibold text-[#f3dca2] transition hover:bg-[#d4af37]/25 active:scale-[0.98]"
                    >
                      {isTargetTop10 ? (
                        <>
                          <Trophy className="h-4 w-4 text-[#d4af37]" />
                          <span>TOP 10 #{targetSlot + 1}위에 바로 저장</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-4 w-4 text-[#d4af37]" />
                          <span>이 빈 칸에 바로 저장</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const payload = buildPayload();
                          if (payload) {
                            recordMovieAsArchive(targetPlanet.id, payload);
                          }
                        }}
                        className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-900/75 px-4 py-3 text-left transition hover:border-slate-600 active:scale-[0.98]"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-200">
                          <BookmarkPlus className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-100">
                            그냥 기록하기
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            순위 고민 없이 행성에 바로 저장 · 나중에 TOP 10 이동 가능
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const payload = buildPayload();
                          if (payload) {
                            startPlacementForNewMovie(targetPlanet.id, payload);
                          }
                        }}
                        className="flex items-center gap-3 rounded-xl border border-[#d4af37]/55 bg-[#d4af37]/12 px-4 py-3 text-left transition hover:bg-[#d4af37]/20 active:scale-[0.98]"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d4af37]/20 text-[#d4af37]">
                          <Trophy className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#f3dca2]">
                            TOP 10 순위 타일에 넣기
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#f3dca2]/75">
                            삼각형 순위판에서 원하는 칸에 직접 드래그해 배치
                          </div>
                        </div>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

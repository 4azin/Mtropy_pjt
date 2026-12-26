const TMDB_API_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';

export interface TmdbMovieSummary {
  id: number;
  title: string;
  originalTitle: string;
  releaseYear: string;
  backdropPath: string | null;
  posterPath: string | null;
  voteAverage: number;
  overview: string;
}

export interface TmdbImageCandidate {
  path: string;
  type: 'backdrop' | 'poster';
  tileUrl: string;
  previewUrl: string;
}

function getRawToken(): string {
  return (import.meta.env.VITE_TMDB_ACCESS_TOKEN ?? '').trim();
}

export function isTmdbConfigured(): boolean {
  return getRawToken().length > 0;
}

/**
 * Supports both TMDB v4 Read Access Token (JWT with dots, Bearer header)
 * and TMDB v3 API Key (32-char query parameter) seamlessly.
 */
function buildTmdbRequest(
  path: string,
  params: Record<string, string> = {}
): { url: string; headers: HeadersInit } {
  const token = getRawToken();
  const isV4Bearer = token.includes('.') || token.length > 40;

  const search = new URLSearchParams(params);
  if (!isV4Bearer && token) {
    search.set('api_key', token);
  }

  const qs = search.toString();
  const url = `${TMDB_API_BASE}${path}${qs ? `?${qs}` : ''}`;
  const headers: HeadersInit = {
    Accept: 'application/json',
    ...(isV4Bearer && token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return { url, headers };
}

export function tmdbTileImageUrl(path: string): string {
  return `${TMDB_IMG_BASE}/w300${path}`;
}

export function tmdbDetailImageUrl(path: string): string {
  return `${TMDB_IMG_BASE}/w500${path}`;
}

export function tmdbHeroBackdropUrl(path: string): string {
  return `${TMDB_IMG_BASE}/w780${path}`;
}

export function pickDefaultTileImageUrl(movie: {
  backdropPath: string | null;
  posterPath: string | null;
}): string {
  // Prefer widescreen still (backdrop) for hexagonal tiles; fallback to poster
  const chosen = movie.backdropPath ?? movie.posterPath;
  if (chosen) return tmdbTileImageUrl(chosen);
  return '/samples/sample-06.jpg';
}

interface RawTmdbMovie {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  backdrop_path?: string | null;
  poster_path?: string | null;
  vote_average?: number;
  overview?: string;
}

function mapRawMovie(raw: RawTmdbMovie): TmdbMovieSummary {
  return {
    id: raw.id,
    title: raw.title || raw.original_title || '제목 없음',
    originalTitle: raw.original_title || '',
    releaseYear: raw.release_date ? raw.release_date.slice(0, 4) : '',
    backdropPath: raw.backdrop_path ?? null,
    posterPath: raw.poster_path ?? null,
    voteAverage: typeof raw.vote_average === 'number' ? raw.vote_average : 0,
    overview: raw.overview || '',
  };
}

async function fetchTmdbJson<T>(
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  if (!isTmdbConfigured()) {
    throw new Error('TMDB_MISSING_KEY');
  }

  const { url, headers } = buildTmdbRequest(path, params);
  const res = await fetch(url, { headers, signal });

  if (res.status === 401) {
    throw new Error('TMDB_UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error(`TMDB_HTTP_${res.status}`);
  }

  return (await res.json()) as T;
}

export async function searchMovies(
  query: string,
  signal?: AbortSignal
): Promise<TmdbMovieSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const data = await fetchTmdbJson<{ results?: RawTmdbMovie[] }>(
    '/search/movie',
    {
      query: trimmed,
      language: 'ko-KR',
      include_adult: 'false',
      page: '1',
    },
    signal
  );

  return (data.results ?? [])
    .filter((m) => m.backdrop_path || m.poster_path)
    .slice(0, 15)
    .map(mapRawMovie);
}

export async function getTrendingMovies(
  signal?: AbortSignal
): Promise<TmdbMovieSummary[]> {
  const data = await fetchTmdbJson<{ results?: RawTmdbMovie[] }>(
    '/trending/movie/week',
    { language: 'ko-KR' },
    signal
  );

  return (data.results ?? [])
    .filter((m) => m.backdrop_path || m.poster_path)
    .slice(0, 10)
    .map(mapRawMovie);
}

interface RawImageItem {
  file_path: string;
}

export async function getMovieHeroBackdrop(
  tmdbId: number,
  signal?: AbortSignal
): Promise<string | null> {
  const data = await fetchTmdbJson<{ backdrop_path?: string | null }>(
    `/movie/${tmdbId}`,
    { language: 'ko-KR' },
    signal
  );
  return data.backdrop_path ? tmdbHeroBackdropUrl(data.backdrop_path) : null;
}

export async function getMovieImages(
  tmdbId: number,
  signal?: AbortSignal
): Promise<TmdbImageCandidate[]> {
  const data = await fetchTmdbJson<{
    backdrops?: RawImageItem[];
    posters?: RawImageItem[];
  }>(
    `/movie/${tmdbId}/images`,
    { include_image_language: 'null,ko,en' },
    signal
  );

  const candidates: TmdbImageCandidate[] = [];
  const seen = new Set<string>();

  for (const item of (data.backdrops ?? []).slice(0, 8)) {
    if (!item.file_path || seen.has(item.file_path)) continue;
    seen.add(item.file_path);
    candidates.push({
      path: item.file_path,
      type: 'backdrop',
      tileUrl: tmdbTileImageUrl(item.file_path),
      previewUrl: tmdbDetailImageUrl(item.file_path),
    });
  }

  for (const item of (data.posters ?? []).slice(0, 6)) {
    if (!item.file_path || seen.has(item.file_path)) continue;
    seen.add(item.file_path);
    candidates.push({
      path: item.file_path,
      type: 'poster',
      tileUrl: tmdbTileImageUrl(item.file_path),
      previewUrl: tmdbDetailImageUrl(item.file_path),
    });
  }

  return candidates;
}

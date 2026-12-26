export type PolyhedronType = 12 | 32 | 42 | 92;
export type ViewMode = 'SOLAR_SYSTEM' | 'PLANET_FOCUS' | 'UNFOLD_2D';
export type RankingLayout = 'TOP10_TRIANGLE' | 'TOP16_DIAMOND' | 'ALL_GRID';
export type UnfoldInteractionMode = 'VIEW' | 'EDIT';

export const TOP_RANK_LIMIT = 10;

export const POLYHEDRON_TIERS: PolyhedronType[] = [12, 32, 42, 92];

export function getNextPolyhedronTier(
  current: PolyhedronType
): PolyhedronType | null {
  const idx = POLYHEDRON_TIERS.indexOf(current);
  if (idx === -1 || idx >= POLYHEDRON_TIERS.length - 1) return null;
  return POLYHEDRON_TIERS[idx + 1];
}

export interface ImageCrop {
  x: number; // -1 (far left) .. 0 (center) .. +1 (far right)
  y: number; // -1 (very top) .. 0 (center) .. +1 (very bottom)
  zoom: number; // 1.0 .. 2.2
}

export interface MovieTile {
  id: string;
  planetId: string;
  tileIndex: number; // 0..9 = TOP 10 순위 타일, 10..N-1 = 일반 기록(순위 없음)
  isPentagon: boolean; // tileIndex < 12 (3D 기하학 구분)
  rank?: number; // 1..10 (tileIndex < 10일 때만 부여, 일반 기록은 undefined)
  tmdbId: number;
  title: string;
  imageUrl: string; // 3D/2D 타일용 이미지 (w300, 스틸컷 또는 포스터)
  backdropUrl?: string; // 상세 모달 상단용 원본 16:9 메인 이미지 (w780/w500)
  imageCrop?: ImageCrop;
  rating?: number; // 0.0 ~ 5.0
  review?: string;
}

export interface Planet {
  id: string;
  year: number;
  /** Optional custom curation title (e.g., "인생영화", "봉준호 감독전"). Falls back to `year`. */
  name?: string;
  polyhedronType: PolyhedronType;
  orbitRadius: number;
  themeColor: string;
  tiles: Record<number, MovieTile>; // key = tileIndex
}

export function getPlanetLabel(planet: Pick<Planet, 'name' | 'year'>): string {
  const trimmed = planet.name?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : String(planet.year);
}

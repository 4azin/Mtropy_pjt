import {
  TOP_RANK_LIMIT,
  type ImageCrop,
  type MovieTile,
  type Planet,
  type PolyhedronType,
} from '../types/cinema';

export interface DbPlanetRow {
  id: string;
  user_id: string;
  year: number;
  name?: string | null;
  polyhedron_type: number;
  orbit_radius: number;
  theme_color: string;
  created_at?: string;
  updated_at?: string;
}

export interface DbMovieTileRow {
  id: string;
  planet_id: string;
  user_id: string;
  tile_index: number;
  is_pentagon: boolean;
  rank: number | null;
  tmdb_id: number;
  title: string;
  image_url: string;
  backdrop_url: string | null;
  image_crop: ImageCrop | null;
  rating: number | null;
  review: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DbTileSyncItem {
  tile_index: number;
  is_pentagon: boolean;
  rank: number | null;
  tmdb_id: number;
  title: string;
  image_url: string;
  backdrop_url: string | null;
  image_crop: ImageCrop | null;
  rating: number | null;
  review: string;
}

function toValidPolyhedronType(val: number): PolyhedronType {
  if (val === 12 || val === 32 || val === 42 || val === 92) return val;
  return 12;
}

export function dbTileToApp(row: DbMovieTileRow): MovieTile {
  const tileIndex = row.tile_index;
  const validRank =
    row.rank !== null &&
    row.rank !== undefined &&
    row.rank >= 1 &&
    row.rank <= TOP_RANK_LIMIT &&
    tileIndex === row.rank - 1
      ? Number(row.rank)
      : undefined;
  return {
    id: row.id,
    planetId: row.planet_id,
    tileIndex,
    isPentagon: tileIndex < 12,
    rank: validRank,
    tmdbId: row.tmdb_id,
    title: row.title,
    imageUrl: row.image_url,
    backdropUrl: row.backdrop_url ?? undefined,
    imageCrop: row.image_crop ?? undefined,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : undefined,
    review: row.review ? row.review : undefined,
  };
}

export function dbPlanetToApp(
  row: DbPlanetRow,
  tileRows: DbMovieTileRow[],
  compactOrbitRadius?: number
): Planet {
  const tiles: Record<number, MovieTile> = {};
  for (const t of tileRows) {
    if (t.planet_id !== row.id) continue;
    tiles[t.tile_index] = dbTileToApp(t);
  }
  const trimmedName = row.name?.trim();
  return {
    id: row.id,
    year: row.year,
    name: trimmedName && trimmedName.length > 0 ? trimmedName : undefined,
    polyhedronType: toValidPolyhedronType(row.polyhedron_type),
    orbitRadius: compactOrbitRadius ?? (Number(row.orbit_radius) || 15.2),
    themeColor: row.theme_color || '#d4af37',
    tiles,
  };
}

export function appTilesToSyncPayload(
  tiles: Record<number, MovieTile>
): DbTileSyncItem[] {
  return Object.values(tiles)
    .sort((a, b) => a.tileIndex - b.tileIndex)
    .map((t) => ({
      tile_index: t.tileIndex,
      is_pentagon: t.tileIndex < 12,
      rank: t.rank !== undefined && t.tileIndex === t.rank - 1 ? t.rank : null,
      tmdb_id: t.tmdbId,
      title: t.title,
      image_url: t.imageUrl,
      backdrop_url: t.backdropUrl ?? null,
      image_crop: t.imageCrop ?? null,
      rating: t.rating ?? null,
      review: t.review ?? '',
    }));
}

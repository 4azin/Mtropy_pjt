import { supabase } from './supabase';
import {
  appTilesToSyncPayload,
  dbPlanetToApp,
  type DbMovieTileRow,
  type DbPlanetRow,
} from './mappers';
import { getCompactOrbitRadius } from './storage';
import type { MovieTile, Planet, PolyhedronType } from '../types/cinema';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export async function fetchUserPlanets(userId: string): Promise<Planet[]> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');

  const { data: planetRows, error: pErr } = await supabase
    .from('planets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (pErr) throw pErr;
  if (!planetRows || planetRows.length === 0) return [];

  const planetIds = (planetRows as DbPlanetRow[]).map((p) => p.id);
  const { data: tileRows, error: tErr } = await supabase
    .from('movie_tiles')
    .select('*')
    .in('planet_id', planetIds)
    .order('tile_index', { ascending: true });

  if (tErr) throw tErr;

  const allTiles = (tileRows ?? []) as DbMovieTileRow[];
  return (planetRows as DbPlanetRow[]).map((row, idx) =>
    dbPlanetToApp(row, allTiles, getCompactOrbitRadius(idx))
  );
}

export async function createCloudPlanet(
  userId: string,
  input: {
    year: number;
    name?: string;
    polyhedronType: PolyhedronType;
    orbitRadius: number;
    themeColor: string;
  }
): Promise<Planet> {
  if (!supabase) throw new Error('SUPABASE_NOT_CONFIGURED');

  const trimmedName = input.name?.trim() ?? '';

  // Attempt insert with `name` column first; fallback gracefully if user hasn't run the ALTER migration yet
  let res = await supabase
    .from('planets')
    .insert({
      user_id: userId,
      year: input.year,
      name: trimmedName,
      polyhedron_type: input.polyhedronType,
      orbit_radius: input.orbitRadius,
      theme_color: input.themeColor,
    })
    .select('*')
    .single();

  if (res.error && res.error.message.toLowerCase().includes('name')) {
    res = await supabase
      .from('planets')
      .insert({
        user_id: userId,
        year: input.year,
        polyhedron_type: input.polyhedronType,
        orbit_radius: input.orbitRadius,
        theme_color: input.themeColor,
      })
      .select('*')
      .single();
  }

  if (res.error) throw res.error;
  const created = dbPlanetToApp(res.data as DbPlanetRow, [], input.orbitRadius);
  return trimmedName ? { ...created, name: trimmedName } : created;
}

export async function updateCloudPlanetPolyhedron(
  userId: string,
  planetId: string,
  polyhedronType: PolyhedronType
): Promise<void> {
  if (!supabase || !isUuid(planetId)) return;

  const { error } = await supabase
    .from('planets')
    .update({
      polyhedron_type: polyhedronType,
      updated_at: new Date().toISOString(),
    })
    .eq('id', planetId)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function updateCloudPlanetName(
  userId: string,
  planetId: string,
  name: string
): Promise<void> {
  if (!supabase || !isUuid(planetId)) return;

  const { error } = await supabase
    .from('planets')
    .update({
      name: name.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', planetId)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function updateCloudPlanetThemeColor(
  userId: string,
  planetId: string,
  themeColor: string
): Promise<void> {
  if (!supabase || !isUuid(planetId)) return;

  const { error } = await supabase
    .from('planets')
    .update({
      theme_color: themeColor,
      updated_at: new Date().toISOString(),
    })
    .eq('id', planetId)
    .eq('user_id', userId);

  if (error) throw error;
}

export async function deleteCloudPlanet(
  userId: string,
  planetId: string
): Promise<void> {
  if (!supabase || !isUuid(planetId)) return;

  const { error } = await supabase
    .from('planets')
    .delete()
    .eq('id', planetId)
    .eq('user_id', userId);

  if (error) throw error;
}

/**
 * Atomically syncs all tiles of a planet via `sync_planet_tiles` RPC so domino shifts
 * and TOP 10 reorders never trigger (planet_id, tile_index) unique constraint errors.
 */
export async function syncCloudPlanetTiles(
  userId: string,
  planetId: string,
  tiles: Record<number, MovieTile>
): Promise<void> {
  if (!supabase || !isUuid(planetId)) return;

  const payload = appTilesToSyncPayload(tiles);

  const { error: rpcError } = await supabase.rpc('sync_planet_tiles', {
    p_planet_id: planetId,
    p_tiles: payload,
  });

  if (!rpcError) return;

  if (rpcError.code === 'PGRST202' || rpcError.message.includes('sync_planet_tiles')) {
    const { error: delErr } = await supabase
      .from('movie_tiles')
      .delete()
      .eq('planet_id', planetId)
      .eq('user_id', userId);
    if (delErr) throw delErr;

    if (payload.length > 0) {
      const { error: insErr } = await supabase.from('movie_tiles').insert(
        payload.map((item) => ({
          ...item,
          planet_id: planetId,
          user_id: userId,
        }))
      );
      if (insErr) throw insErr;
    }
    return;
  }

  throw rpcError;
}

function hasRealUserFilms(planet: Planet): boolean {
  return Object.values(planet.tiles).some(
    (t) => !t.imageUrl.startsWith('/samples/')
  );
}

/**
 * First-time sign-in migration & reconciliation:
 * - If cloud has 0 planets: migrates local planets (current year 12-face default + any real TMDB planets).
 * - If cloud already has planets: returns cloud planets + uploads any local-only real planets.
 */
export async function syncLocalAndCloudOnSignIn(
  userId: string,
  localPlanets: Planet[]
): Promise<{ planets: Planet[]; migratedCount: number }> {
  const existingCloud = await fetchUserPlanets(userId);
  const currentYear = Math.max(2026, new Date().getFullYear());

  if (existingCloud.length === 0) {
    const candidates = localPlanets.filter(
      (p) => p.year === currentYear || hasRealUserFilms(p)
    );
    const toUpload =
      candidates.length > 0
        ? candidates
        : [
            {
              id: `planet-${currentYear}`,
              year: currentYear,
              name: String(currentYear),
              polyhedronType: 12 as PolyhedronType,
              orbitRadius: getCompactOrbitRadius(0),
              themeColor: '#d4af37',
              tiles: {},
            },
          ];

    let migratedCount = 0;
    for (let i = 0; i < toUpload.length; i++) {
      const lp = toUpload[i];
      const created = await createCloudPlanet(userId, {
        year: lp.year,
        name: lp.name,
        polyhedronType: lp.polyhedronType,
        orbitRadius: getCompactOrbitRadius(i),
        themeColor: lp.themeColor,
      });
      const realTiles: Record<number, MovieTile> = {};
      for (const [k, tile] of Object.entries(lp.tiles)) {
        if (!tile.imageUrl.startsWith('/samples/')) {
          realTiles[Number(k)] = { ...tile, planetId: created.id };
          migratedCount++;
        }
      }
      if (Object.keys(realTiles).length > 0) {
        await syncCloudPlanetTiles(userId, created.id, realTiles);
      }
    }

    const synced = await fetchUserPlanets(userId);
    return { planets: synced, migratedCount };
  }

  const cloudKeys = new Set(
    existingCloud.map((p) => `${p.year}:${(p.name ?? '').trim()}`)
  );
  let migratedCount = 0;

  for (const lp of localPlanets) {
    const key = `${lp.year}:${(lp.name ?? '').trim()}`;
    if (cloudKeys.has(key) || !hasRealUserFilms(lp)) continue;
    const created = await createCloudPlanet(userId, {
      year: lp.year,
      name: lp.name,
      polyhedronType: lp.polyhedronType,
      orbitRadius: getCompactOrbitRadius(existingCloud.length + migratedCount),
      themeColor: lp.themeColor,
    });
    const realTiles: Record<number, MovieTile> = {};
    for (const [k, tile] of Object.entries(lp.tiles)) {
      if (!tile.imageUrl.startsWith('/samples/')) {
        realTiles[Number(k)] = { ...tile, planetId: created.id };
        migratedCount++;
      }
    }
    if (Object.keys(realTiles).length > 0) {
      await syncCloudPlanetTiles(userId, created.id, realTiles);
    }
  }

  const finalPlanets =
    migratedCount > 0 ? await fetchUserPlanets(userId) : existingCloud;
  return { planets: finalPlanets, migratedCount };
}

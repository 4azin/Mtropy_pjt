import { TOP_RANK_LIMIT, type MovieTile, type Planet } from '../types/cinema';

const STORAGE_KEY = 'mtropy_state_v1';

export const BASE_ORBIT_RADIUS = 9.5;
export const ORBIT_STEP = 5.7;

export function getCompactOrbitRadius(index: number): number {
  return Number((BASE_ORBIT_RADIUS + index * ORBIT_STEP).toFixed(1));
}

interface StoredPayload {
  version: 1;
  planets: Planet[];
}

/**
 * First-visit onboarding:
 * Starts cleanly with 1 planet (current year, 12-face polyhedron) so the solar system
 * grows naturally as the user records movies and creates themed/yearly planets.
 */
export function createInitialOnboardingPlanets(): Planet[] {
  const currentYear = Math.max(2026, new Date().getFullYear());

  return [
    {
      id: `planet-${currentYear}`,
      year: currentYear,
      name: String(currentYear),
      polyhedronType: 12,
      orbitRadius: getCompactOrbitRadius(0),
      themeColor: '#d4af37',
      tiles: {},
    },
  ];
}

function normalizeStoredPlanets(raw: Planet[]): Planet[] {
  return raw.map((planet, index) => {
    const normalizedTiles: Record<number, MovieTile> = {};
    for (const [k, tile] of Object.entries(planet.tiles ?? {})) {
      const idx = Number(k);
      if (!Number.isInteger(idx) || idx < 0 || idx >= planet.polyhedronType || !tile) {
        continue;
      }
      const validRank =
        typeof tile.rank === 'number' &&
        tile.rank >= 1 &&
        tile.rank <= TOP_RANK_LIMIT &&
        idx === tile.rank - 1
          ? tile.rank
          : undefined;
      normalizedTiles[idx] = {
        ...tile,
        planetId: planet.id,
        tileIndex: idx,
        isPentagon: idx < 12,
        rank: validRank,
      };
    }
    return {
      ...planet,
      name: planet.name?.trim() || undefined,
      orbitRadius: getCompactOrbitRadius(index),
      tiles: normalizedTiles,
    };
  });
}

export function loadStoredPlanets(): Planet[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPayload>;
    if (!Array.isArray(parsed.planets) || parsed.planets.length === 0) {
      return null;
    }
    return normalizeStoredPlanets(parsed.planets);
  } catch {
    return null;
  }
}

export function saveStoredPlanets(planets: Planet[]): void {
  try {
    const payload: StoredPayload = {
      version: 1,
      planets,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode exceptions gracefully
  }
}

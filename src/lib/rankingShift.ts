import { TOP_RANK_LIMIT, type MovieTile } from '../types/cinema';

/**
 * Returns the preferred fill order for unranked Archive tiles (tileIndex >= 10).
 * Starts at tileIndex 12 (upper-hemisphere hexagons right below the North Pole)
 * before using the two South-side pentagons (10, 11) so early unranked movies
 * appear prominently on the visible front/top half of the 3D planet.
 */
export function getArchiveSlotOrder(capacity: number): number[] {
  const order: number[] = [];
  for (let i = 12; i < capacity; i++) order.push(i);
  if (capacity > 10) order.push(10);
  if (capacity > 11) order.push(11);
  return order;
}

export function findNextEmptyArchiveSlot(
  tiles: Record<number, MovieTile>,
  capacity: number
): number {
  for (const idx of getArchiveSlotOrder(capacity)) {
    if (!tiles[idx]) return idx;
  }
  return -1;
}

function normalizeTileAt(tile: MovieTile, idx: number): MovieTile {
  return {
    ...tile,
    tileIndex: idx,
    isPentagon: idx < 12,
    rank: idx < TOP_RANK_LIMIT ? idx + 1 : undefined,
  };
}

/**
 * Reorders a tile within TOP 10 (0..9) via domino shift-right:
 * - Displaced tiles shift +1 backward, automatically filling any empty slot along the way.
 * - If `fromIndex < toIndex` and `toIndex..9` are all occupied, shifts `fromIndex+1..toIndex`
 *   forward by 1 so no TOP 10 movie is accidentally evicted during an internal reorder.
 */
export function reorderWithinTop10(
  tiles: Record<number, MovieTile>,
  fromIndex: number,
  toIndex: number
): { nextTiles: Record<number, MovieTile>; shiftedCount: number } {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= TOP_RANK_LIMIT ||
    toIndex >= TOP_RANK_LIMIT
  ) {
    return { nextTiles: tiles, shiftedCount: 0 };
  }

  const moving = tiles[fromIndex];
  if (!moving) return { nextTiles: tiles, shiftedCount: 0 };

  const nextTiles: Record<number, MovieTile> = { ...tiles };
  delete nextTiles[fromIndex];

  if (!nextTiles[toIndex]) {
    nextTiles[toIndex] = normalizeTileAt(moving, toIndex);
    return { nextTiles, shiftedCount: 0 };
  }

  let firstEmptyAfter = -1;
  for (let i = toIndex; i < TOP_RANK_LIMIT; i++) {
    if (!nextTiles[i]) {
      firstEmptyAfter = i;
      break;
    }
  }

  if (firstEmptyAfter !== -1) {
    let shiftedCount = 0;
    for (let i = firstEmptyAfter; i > toIndex; i--) {
      const prev = nextTiles[i - 1];
      if (prev) {
        nextTiles[i] = normalizeTileAt(prev, i);
        shiftedCount++;
      } else {
        delete nextTiles[i];
      }
    }
    nextTiles[toIndex] = normalizeTileAt(moving, toIndex);
    return { nextTiles, shiftedCount };
  }

  // Full tail in TOP 10 (`fromIndex < toIndex`): shift `fromIndex+1..toIndex` forward by 1
  let shiftedCount = 0;
  for (let i = fromIndex; i < toIndex; i++) {
    const next = nextTiles[i + 1];
    if (next) {
      nextTiles[i] = normalizeTileAt(next, i);
      shiftedCount++;
    } else {
      delete nextTiles[i];
    }
  }
  nextTiles[toIndex] = normalizeTileAt(moving, toIndex);
  return { nextTiles, shiftedCount };
}

export interface PlaceIntoTop10Result {
  nextTiles: Record<number, MovieTile>;
  shiftedCount: number;
  demotedToArchive?: MovieTile;
  blockedFull?: boolean;
}

/**
 * Places a new movie OR moves an existing Archive/TOP10 movie into `toRankIndex` (0..9).
 * - Shifts displaced TOP 10 tiles backward by +1, filling any empty TOP 10 gap.
 * - If TOP 10 is completely full (0..9 occupied), the displaced #10 film is safely moved
 *   into the first empty Archive slot (no film is ever lost).
 */
export function placeIntoTop10(
  tiles: Record<number, MovieTile>,
  capacity: number,
  movie: MovieTile,
  toRankIndex: number,
  sourceTileIndex?: number
): PlaceIntoTop10Result {
  if (toRankIndex < 0 || toRankIndex >= TOP_RANK_LIMIT) {
    return { nextTiles: tiles, shiftedCount: 0 };
  }

  // If moving an existing TOP 10 film inside TOP 10, reuse internal domino reorder
  if (sourceTileIndex !== undefined && sourceTileIndex < TOP_RANK_LIMIT) {
    const { nextTiles, shiftedCount } = reorderWithinTop10(
      tiles,
      sourceTileIndex,
      toRankIndex
    );
    return { nextTiles, shiftedCount };
  }

  const nextTiles: Record<number, MovieTile> = { ...tiles };

  // Remove from old Archive slot first so it can even absorb a demoted #10 if needed
  if (sourceTileIndex !== undefined && nextTiles[sourceTileIndex]) {
    delete nextTiles[sourceTileIndex];
  }

  // Target TOP 10 slot is empty -> direct placement
  if (!nextTiles[toRankIndex]) {
    nextTiles[toRankIndex] = normalizeTileAt(movie, toRankIndex);
    return { nextTiles, shiftedCount: 0 };
  }

  // Look for an empty gap inside TOP 10 at or after `toRankIndex`
  let firstEmptyInTop10 = -1;
  for (let i = toRankIndex; i < TOP_RANK_LIMIT; i++) {
    if (!nextTiles[i]) {
      firstEmptyInTop10 = i;
      break;
    }
  }

  if (firstEmptyInTop10 !== -1) {
    let shiftedCount = 0;
    for (let i = firstEmptyInTop10; i > toRankIndex; i--) {
      const prev = nextTiles[i - 1];
      if (prev) {
        nextTiles[i] = normalizeTileAt(prev, i);
        shiftedCount++;
      }
    }
    nextTiles[toRankIndex] = normalizeTileAt(movie, toRankIndex);
    return { nextTiles, shiftedCount };
  }

  // TOP 10 tail (toRankIndex..9) is full -> #10 (index 9) moves safely to an empty Archive slot
  const archiveSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
  if (archiveSlot === -1) {
    return { nextTiles: tiles, shiftedCount: 0, blockedFull: true };
  }

  const displacedTen = nextTiles[TOP_RANK_LIMIT - 1];
  const demotedToArchive = normalizeTileAt(displacedTen, archiveSlot);
  nextTiles[archiveSlot] = demotedToArchive;

  let shiftedCount = 1; // includes #10 moving to Archive
  for (let i = TOP_RANK_LIMIT - 1; i > toRankIndex; i--) {
    const prev = nextTiles[i - 1];
    if (prev) {
      nextTiles[i] = normalizeTileAt(prev, i);
      shiftedCount++;
    }
  }
  nextTiles[toRankIndex] = normalizeTileAt(movie, toRankIndex);

  return { nextTiles, shiftedCount, demotedToArchive };
}

/**
 * Moves a film out of TOP 10 (0..9) into an empty Archive slot (unranked).
 */
export function demoteTileToArchive(
  tiles: Record<number, MovieTile>,
  capacity: number,
  fromIndex: number
): { nextTiles: Record<number, MovieTile>; targetArchiveSlot: number } {
  const moving = tiles[fromIndex];
  if (!moving || fromIndex >= TOP_RANK_LIMIT) {
    return { nextTiles: tiles, targetArchiveSlot: -1 };
  }

  const targetArchiveSlot = findNextEmptyArchiveSlot(tiles, capacity);
  if (targetArchiveSlot === -1) {
    return { nextTiles: tiles, targetArchiveSlot: -1 };
  }

  const nextTiles: Record<number, MovieTile> = { ...tiles };
  delete nextTiles[fromIndex];
  nextTiles[targetArchiveSlot] = normalizeTileAt(moving, targetArchiveSlot);
  return { nextTiles, targetArchiveSlot };
}

import { TOP_RANK_LIMIT, type MovieTile } from '../types/cinema';

export function isRankedTile(tile?: MovieTile): boolean {
  return tile !== undefined && tile.rank !== undefined;
}

/**
 * Preferred slot allocation order for unranked Archive films:
 * 1) Upper-hemisphere hexagons first (`12..capacity-1`) on 32/42/92 planets
 * 2) South-side non-TOP10 pentagons (`10, 11`)
 * 3) Unused TOP 10 slots from bottom up (`9, 8, ..., 0`) so a 12-face planet
 *    can hold up to 12 unranked films before prompting evolution to 32-face.
 */
export function getArchiveSlotOrder(capacity: number): number[] {
  const order: number[] = [];
  for (let i = 12; i < capacity; i++) order.push(i);
  if (capacity > 10) order.push(10);
  if (capacity > 11) order.push(11);
  const topMax = Math.min(TOP_RANK_LIMIT, capacity);
  for (let i = topMax - 1; i >= 0; i--) order.push(i);
  return order;
}

export function findNextEmptyArchiveSlot(
  tiles: Record<number, MovieTile>,
  capacity: number,
  excludeIndices?: Set<number>
): number {
  for (const idx of getArchiveSlotOrder(capacity)) {
    if (excludeIndices?.has(idx)) continue;
    if (!tiles[idx]) return idx;
  }
  return -1;
}

function asRankedAt(tile: MovieTile, idx: number): MovieTile {
  return {
    ...tile,
    tileIndex: idx,
    isPentagon: idx < 12,
    rank: idx + 1,
  };
}

function asArchiveAt(tile: MovieTile, idx: number): MovieTile {
  return {
    ...tile,
    tileIndex: idx,
    isPentagon: idx < 12,
    rank: undefined,
  };
}

/**
 * Reorders an existing TOP 10 ranked tile from `fromIndex` (0..9) to `toIndex` (0..9):
 * - Only `rank !== undefined` tiles participate in the TOP 10 domino chain.
 * - Any unranked Archive tile temporarily sitting in a `0..9` slot is treated as
 *   a TOP 10 gap and safely relocated into another empty slot (or the vacated `fromIndex`).
 */
export function reorderWithinTop10(
  tiles: Record<number, MovieTile>,
  capacity: number,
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
  if (!moving || !isRankedTile(moving)) return { nextTiles: tiles, shiftedCount: 0 };

  const nextTiles: Record<number, MovieTile> = { ...tiles };
  delete nextTiles[fromIndex];

  // Target slot has no ranked TOP 10 film (either empty or temporarily holds an unranked film)
  if (!isRankedTile(nextTiles[toIndex])) {
    const displacedArchive = nextTiles[toIndex];
    nextTiles[toIndex] = asRankedAt(moving, toIndex);
    if (displacedArchive) {
      const targetSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
      if (targetSlot !== -1) {
        nextTiles[targetSlot] = asArchiveAt(displacedArchive, targetSlot);
      }
    }
    return { nextTiles, shiftedCount: 0 };
  }

  // Look for the first slot in `toIndex..9` without a ranked TOP 10 film
  let firstNonRankedAfter = -1;
  for (let i = toIndex; i < TOP_RANK_LIMIT; i++) {
    if (!isRankedTile(nextTiles[i])) {
      firstNonRankedAfter = i;
      break;
    }
  }

  if (firstNonRankedAfter !== -1) {
    const displacedArchive = nextTiles[firstNonRankedAfter];
    delete nextTiles[firstNonRankedAfter];

    let shiftedCount = 0;
    for (let i = firstNonRankedAfter; i > toIndex; i--) {
      const prev = nextTiles[i - 1];
      if (prev && isRankedTile(prev)) {
        nextTiles[i] = asRankedAt(prev, i);
        shiftedCount++;
      } else {
        delete nextTiles[i];
      }
    }
    nextTiles[toIndex] = asRankedAt(moving, toIndex);

    if (displacedArchive) {
      const targetSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
      if (targetSlot !== -1) {
        nextTiles[targetSlot] = asArchiveAt(displacedArchive, targetSlot);
      }
    }

    return { nextTiles, shiftedCount };
  }

  // Full ranked tail (`fromIndex < toIndex` and `toIndex..9` are all ranked):
  // Shift ranked films in `fromIndex+1..toIndex` forward by 1 into `fromIndex..toIndex-1`
  const displacedArchives: MovieTile[] = [];
  let shiftedCount = 0;
  for (let i = fromIndex; i < toIndex; i++) {
    const next = nextTiles[i + 1];
    if (next && isRankedTile(next)) {
      nextTiles[i] = asRankedAt(next, i);
      shiftedCount++;
    } else if (next) {
      displacedArchives.push(next);
      delete nextTiles[i];
    } else {
      delete nextTiles[i];
    }
  }
  nextTiles[toIndex] = asRankedAt(moving, toIndex);

  for (const arch of displacedArchives) {
    const targetSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
    if (targetSlot !== -1) {
      nextTiles[targetSlot] = asArchiveAt(arch, targetSlot);
    }
  }

  return { nextTiles, shiftedCount };
}

export interface PlaceIntoTop10Result {
  nextTiles: Record<number, MovieTile>;
  shiftedCount: number;
  demotedToArchive?: MovieTile;
  blockedFull?: boolean;
}

/**
 * Places a new film OR moves an existing Archive/TOP10 film into TOP 10 `toRankIndex` (0..9).
 * - If a brand-new film is added when all `capacity` slots are already occupied, returns `blockedFull: true`.
 * - Relocates any unranked film temporarily sitting in `0..9` to another empty slot (zero overwrites).
 * - If TOP 10 (`toRankIndex..9`) is full of ranked films, safely demotes `#10` to an unranked Archive slot.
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

  // Internal TOP 10 reorder
  if (sourceTileIndex !== undefined && isRankedTile(tiles[sourceTileIndex])) {
    const { nextTiles, shiftedCount } = reorderWithinTop10(
      tiles,
      capacity,
      sourceTileIndex,
      toRankIndex
    );
    return { nextTiles, shiftedCount };
  }

  // Brand-new film cannot fit when planet is already at full capacity (12/12, 32/32, etc.)
  if (sourceTileIndex === undefined && Object.keys(tiles).length >= capacity) {
    return { nextTiles: tiles, shiftedCount: 0, blockedFull: true };
  }

  const nextTiles: Record<number, MovieTile> = { ...tiles };

  // Remove promoted Archive film from its old slot first so that slot becomes available
  if (sourceTileIndex !== undefined && nextTiles[sourceTileIndex]) {
    delete nextTiles[sourceTileIndex];
  }

  // Subcase A: `toRankIndex` has no ranked TOP 10 film
  if (!isRankedTile(nextTiles[toRankIndex])) {
    const displacedArchive = nextTiles[toRankIndex];
    nextTiles[toRankIndex] = asRankedAt(movie, toRankIndex);
    if (displacedArchive) {
      const targetSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
      if (targetSlot !== -1) {
        nextTiles[targetSlot] = asArchiveAt(displacedArchive, targetSlot);
      }
    }
    return { nextTiles, shiftedCount: 0 };
  }

  // Subcase B: Find first slot in `toRankIndex..9` without a ranked TOP 10 film
  let firstNonRankedInTop10 = -1;
  for (let i = toRankIndex; i < TOP_RANK_LIMIT; i++) {
    if (!isRankedTile(nextTiles[i])) {
      firstNonRankedInTop10 = i;
      break;
    }
  }

  if (firstNonRankedInTop10 !== -1) {
    const displacedArchive = nextTiles[firstNonRankedInTop10];
    delete nextTiles[firstNonRankedInTop10];

    let shiftedCount = 0;
    for (let i = firstNonRankedInTop10; i > toRankIndex; i--) {
      const prev = nextTiles[i - 1];
      if (prev && isRankedTile(prev)) {
        nextTiles[i] = asRankedAt(prev, i);
        shiftedCount++;
      }
    }
    nextTiles[toRankIndex] = asRankedAt(movie, toRankIndex);

    if (displacedArchive) {
      const targetSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
      if (targetSlot !== -1) {
        nextTiles[targetSlot] = asArchiveAt(displacedArchive, targetSlot);
      }
    }

    return { nextTiles, shiftedCount };
  }

  // Subcase C: `toRankIndex..9` are ALL ranked TOP 10 films -> demote #10 to unranked Archive
  const displacedTen = nextTiles[TOP_RANK_LIMIT - 1];
  delete nextTiles[TOP_RANK_LIMIT - 1];

  let shiftedCount = 1;
  for (let i = TOP_RANK_LIMIT - 1; i > toRankIndex; i--) {
    const prev = nextTiles[i - 1];
    if (isRankedTile(prev)) {
      nextTiles[i] = asRankedAt(prev, i);
      shiftedCount++;
    }
  }
  nextTiles[toRankIndex] = asRankedAt(movie, toRankIndex);

  const archiveSlot = findNextEmptyArchiveSlot(nextTiles, capacity);
  if (archiveSlot === -1) {
    return { nextTiles: tiles, shiftedCount: 0, blockedFull: true };
  }

  const demotedToArchive = asArchiveAt(displacedTen, archiveSlot);
  nextTiles[archiveSlot] = demotedToArchive;

  return { nextTiles, shiftedCount, demotedToArchive };
}

/**
 * Removes a film from TOP 10 (`rank` -> undefined).
 * Prefers moving it to an empty non-TOP10 slot (12..N-1 or 10..11) if available;
 * if the planet is full (e.g. 12/12), simply clears its `rank` in-place so demotion always works.
 */
export function demoteTileToArchive(
  tiles: Record<number, MovieTile>,
  capacity: number,
  fromIndex: number
): { nextTiles: Record<number, MovieTile>; targetArchiveSlot: number } {
  const moving = tiles[fromIndex];
  if (!moving || !isRankedTile(moving)) {
    return { nextTiles: tiles, targetArchiveSlot: -1 };
  }

  const nextTiles: Record<number, MovieTile> = { ...tiles };

  // Prefer an empty slot outside 0..9 first so the TOP 10 crown slot opens visually
  const outerSlots: number[] = [];
  for (let i = 12; i < capacity; i++) outerSlots.push(i);
  if (capacity > 10) outerSlots.push(10);
  if (capacity > 11) outerSlots.push(11);

  const emptyOuter = outerSlots.find((idx) => !nextTiles[idx]);
  if (emptyOuter !== undefined) {
    delete nextTiles[fromIndex];
    nextTiles[emptyOuter] = asArchiveAt(moving, emptyOuter);
    return { nextTiles, targetArchiveSlot: emptyOuter };
  }

  // Otherwise clear rank in-place (works cleanly even when planet is 12/12 full)
  nextTiles[fromIndex] = asArchiveAt(moving, fromIndex);
  return { nextTiles, targetArchiveSlot: fromIndex };
}

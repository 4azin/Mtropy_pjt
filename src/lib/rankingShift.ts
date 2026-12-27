import { TOP_RANK_LIMIT, type MovieTile } from '../types/cinema';

export function isRankedTile(tile?: MovieTile): boolean {
  return tile !== undefined && tile.rank !== undefined;
}

/**
 * 일반 기록(미지정) 영화의 슬롯 배정 우선순위:
 * 1) 32/42/92면체의 육각형 아카이브 영역(`12..capacity-1`) 우선
 * 2) 남반구 비-TOP10 오각형(`10, 11`)
 * 3) 아직 비어 있는 TOP 10 슬롯을 역순(`9, 8, ..., 0`)으로 사용
 *    → 12면체에서도 TOP 10을 정하지 않고 일반 기록만으로 최대 12편을 저장할 수 있습니다.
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
 * 기존 TOP 10 영화(`fromIndex: 0..9`)를 다른 TOP 10 칸(`toIndex: 0..9`)으로 도미노 이동합니다.
 * - `rank !== undefined`인 실제 TOP 10 영화만 도미노 밀림 대상에 포함됩니다.
 * - `0..9` 칸에 임시로 자리 잡은 일반 기록 영화는 TOP 10 빈 칸으로 취급하며,
 *   덮어쓰지 않고 남은 빈 슬롯(또는 비워진 `fromIndex`)으로 안전하게 재배치합니다.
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
 * 새 영화 등록 또는 기존 일반/TOP 10 영화를 TOP 10 `toRankIndex`(`0..9`)에 배치합니다.
 * - 행성이 이미 만석(12/12, 32/32 등)인 상태에서 새 영화(`sourceTileIndex === undefined`)를
 *   추가하려 할 때만 `blockedFull: true`를 반환해 진화 팝업을 띄웁니다.
 * - `toRankIndex..9`가 모두 TOP 10 영화로 차 있으면 10위 영화를 일반 기록으로 강등해 보존합니다.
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
 * TOP 10 영화의 순위를 해제(`rank -> undefined`)해 일반 기록으로 전환합니다.
 * - `0..9` 바깥에 빈 칸이 있으면 그쪽으로 이동해 3D 상단 골드 칸을 시각적으로 비워 줍니다.
 * - 행성이 만석(예: 12/12)이면 자리 이동 없이 제자리에서 `rank`만 제거하므로 항상 실패 없이 동작합니다.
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

import * as THREE from 'three';
import type { MovieTile, PolyhedronType } from '../types/cinema';
import type { GoldbergTile } from '../geometry/goldberg';

/**
 * 다면체 규격별 아틀라스 격자 크기(모든 타일이 고유 셀 1칸을 점유):
 * 12면체 → 4×4(16), 32면체 → 6×6(36), 42면체 → 7×7(49), 92면체 → 10×10(100)
 */
export function getAtlasGridSize(type: PolyhedronType): number {
  switch (type) {
    case 12:
      return 4;
    case 32:
      return 6;
    case 42:
      return 7;
    case 92:
      return 10;
  }
}

/**
 * CORS(`anonymous`) 디코딩 이미지 공유 캐시:
 * - LOD 전환(512px ↔ 2048px) 시 네트워크 재요청 없이 <3ms 내 캔버스를 다시 그립니다.
 * - 로딩 실패(`onerror`) 시 캐시에서 즉시 제거해 일시적 네트워크 끊김 후 자동 재시도를 허용합니다.
 */
const decodedImageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  const existing = decodedImageCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      decodedImageCache.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  decodedImageCache.set(url, promise);
  return promise;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * 2D `HexTile` CSS 크롭(`getCssCropStyle`)과 1:1로 동일한 cover + (x, y, zoom) 영역을
 * 아틀라스 정사각형 셀에 그려 3D 행성과 2D 타일의 크롭 결과를 일치시킵니다.
 */
function drawCroppedCell(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  tile: MovieTile,
  dx: number,
  dy: number,
  size: number
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const baseSide = Math.min(iw, ih);
  const zoom = clamp(tile.imageCrop?.zoom ?? 1, 1, 2.2);
  const cx = clamp(tile.imageCrop?.x ?? 0, -1, 1);
  const cy = clamp(tile.imageCrop?.y ?? 0, -1, 1);

  const sw = baseSide / zoom;
  const sh = baseSide / zoom;
  const slackW = Math.max(0, iw - sw);
  const slackH = Math.max(0, ih - sh);

  // Canvas y=0 is top: cy=-1 -> sy=0 (top), cy=+1 -> sy=slackH (bottom)
  const sx = slackW * (0.5 + 0.5 * cx);
  const sy = slackH * (0.5 + 0.5 * cy);

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, size, size);
}

export interface PlanetAtlasHandle {
  texture: THREE.CanvasTexture;
  cancel: () => void;
  dispose: () => void;
}

/**
 * 행성의 모든 채워진 타일을 단일 `THREE.CanvasTexture` 아틀라스로 합성합니다.
 * (원거리 태양계 512px / 포커스 2048px LOD 전환, 호출 측 언마운트 시 `dispose()` 필수)
 */
export function buildPlanetTextureAtlas(
  polyhedronType: PolyhedronType,
  tiles: Record<number, MovieTile>,
  atlasSize: 512 | 1024 | 2048
): PlanetAtlasHandle {
  const grid = getAtlasGridSize(polyhedronType);
  const cellSize = atlasSize / grid;

  const canvas = document.createElement('canvas');
  canvas.width = atlasSize;
  canvas.height = atlasSize;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0d1424';
    ctx.fillRect(0, 0, atlasSize, atlasSize);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;

  let cancelled = false;
  let disposed = false;

  const filledEntries = Object.values(tiles);
  if (ctx && filledEntries.length > 0) {
    void Promise.all(
      filledEntries.map(async (movie) => {
        const img = await loadCorsImage(movie.imageUrl);
        if (cancelled || disposed || !img) return;
        const col = movie.tileIndex % grid;
        const row = Math.floor(movie.tileIndex / grid);
        const dx = col * cellSize;
        const dy = row * cellSize;
        drawCroppedCell(ctx, img, movie, dx, dy, cellSize);
      })
    ).then(() => {
      if (cancelled || disposed) return;
      texture.needsUpdate = true;
    });
  }

  return {
    texture,
    cancel: () => {
      cancelled = true;
    },
    dispose: () => {
      cancelled = true;
      if (!disposed) {
        disposed = true;
        texture.dispose();
      }
    },
  };
}

export interface MergedTileGroup {
  geometry: THREE.BufferGeometry;
  /** Maps Three.js raycast `faceIndex` -> Goldberg `tileIndex` in O(1) */
  triToTileIndex: Uint16Array;
}

/**
 * 여러 `GoldbergTile`을 단일 `BufferGeometry`(1 Draw Call)로 병합하고,
 * 아틀라스 셀 UV 재매핑(밉맵 번짐 방지 1.2% 패딩 포함)과 O(1) 레이캐스트용
 * `faceIndex -> tileIndex` 테이블(`triToTileIndex`)을 함께 생성합니다.
 */
export function buildMergedTilesGeometry(
  tiles: GoldbergTile[],
  atlasGridSize?: number,
  colorSelector?: (tile: GoldbergTile) => [number, number, number]
): MergedTileGroup {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const triTileMap: number[] = [];

  const cellSpan = atlasGridSize ? 1 / atlasGridSize : 1;
  // Subtle inset prevents mipmap bleeding across neighboring atlas cells
  const uvPad = atlasGridSize ? cellSpan * 0.012 : 0;

  let vertexOffset = 0;

  for (const tile of tiles) {
    const posAttr = tile.geometry.getAttribute('position');
    const normAttr = tile.geometry.getAttribute('normal');
    const uvAttr = tile.geometry.getAttribute('uv');
    const idxAttr = tile.geometry.getIndex();
    if (!posAttr || !normAttr || !uvAttr || !idxAttr) continue;

    const col = atlasGridSize ? tile.tileIndex % atlasGridSize : 0;
    const row = atlasGridSize ? Math.floor(tile.tileIndex / atlasGridSize) : 0;
    const u0 = col * cellSpan + uvPad;
    // Canvas row 0 is at top -> UV v=1
    const v0 = 1 - (row + 1) * cellSpan + uvPad;
    const usable = cellSpan - uvPad * 2;

    const rgb = colorSelector ? colorSelector(tile) : null;

    for (let i = 0; i < posAttr.count; i++) {
      positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
      normals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));

      const rawU = uvAttr.getX(i);
      const rawV = uvAttr.getY(i);
      if (atlasGridSize) {
        uvs.push(u0 + rawU * usable, v0 + rawV * usable);
      } else {
        uvs.push(rawU, rawV);
      }

      if (rgb) {
        colors.push(rgb[0], rgb[1], rgb[2]);
      }
    }

    for (let k = 0; k < idxAttr.count; k += 3) {
      indices.push(
        idxAttr.getX(k) + vertexOffset,
        idxAttr.getX(k + 1) + vertexOffset,
        idxAttr.getX(k + 2) + vertexOffset
      );
      triTileMap.push(tile.tileIndex);
    }

    vertexOffset += posAttr.count;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colorSelector && colors.length > 0) {
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  return {
    geometry,
    triToTileIndex: new Uint16Array(triTileMap),
  };
}

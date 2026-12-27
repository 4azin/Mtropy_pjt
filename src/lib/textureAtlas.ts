import * as THREE from 'three';
import type { MovieTile, PolyhedronType } from '../types/cinema';
import type { GoldbergTile } from '../geometry/goldberg';

/**
 * Grid dimension per polyhedron tier so every tile gets a dedicated cell in the atlas:
 * 12 -> 4x4 (16), 32 -> 6x6 (36), 42 -> 7x7 (49), 92 -> 10x10 (100)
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

// Shared decoded HTMLImageElement cache (CORS anonymous) so LOD upgrades redraw in <3ms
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
 * Draws a movie image into a square atlas cell using the exact cover + (x, y, zoom) crop
 * that matches 2D HexTile CSS `getCssCropStyle()`.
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
 * Builds a single per-planet THREE.CanvasTexture atlas for all filled tiles at `atlasSize`
 * (e.g., 512 for distant SOLAR_SYSTEM LOD, 2048 for sharp PLANET_FOCUS).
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
 * Merges a list of GoldbergTiles into a single BufferGeometry (1 draw call)
 * with optional atlas cell UV remapping and an O(1) raycast triangle -> tileIndex lookup.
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

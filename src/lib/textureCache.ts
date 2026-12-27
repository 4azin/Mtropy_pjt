import type { CSSProperties } from 'react';
import type { ImageCrop } from '../types/cinema';

export const DEFAULT_IMAGE_CROP: ImageCrop = { x: 0, y: 0, zoom: 1 };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes exact CSS img styles matching the 3D Texture Atlas `drawCroppedCell()`
 * cover + (x, y, zoom) crop for 2D HexTile & TileCropEditor.
 */
export function getCssCropStyle(crop?: ImageCrop): CSSProperties {
  const cx = clamp(crop?.x ?? 0, -1, 1);
  const cy = clamp(crop?.y ?? 0, -1, 1);
  const zoom = clamp(crop?.zoom ?? 1, 1, 2.2);
  const posX = `${50 + 50 * cx}%`;
  const posY = `${50 + 50 * cy}%`;

  return {
    objectPosition: `${posX} ${posY}`,
    transform: zoom > 1.001 ? `scale(${zoom})` : undefined,
    transformOrigin: `${posX} ${posY}`,
  };
}

import * as THREE from 'three';
import type { ImageCrop } from '../types/cinema';

const baseTextureCache = new Map<string, THREE.Texture>();
const imageLoadListeners = new Map<string, Set<() => void>>();
const loader = new THREE.TextureLoader();
loader.setCrossOrigin('anonymous');

export const DEFAULT_IMAGE_CROP: ImageCrop = { x: 0, y: 0, zoom: 1 };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Applies cover-crop + user pan/zoom transform onto a Three.js Texture.
 * Matches CSS `object-fit: cover` + `object-position` + `scale(zoom)` 1:1.
 */
export function applyCoverCropToTexture(
  texture: THREE.Texture,
  crop?: ImageCrop
): void {
  const img = texture.image as HTMLImageElement | undefined;
  if (!img || !img.width || !img.height) return;

  const aspect = img.width / img.height;
  const baseRepX = aspect >= 1 ? 1 / aspect : 1;
  const baseRepY = aspect >= 1 ? 1 : aspect;

  const zoom = clamp(crop?.zoom ?? 1, 1, 2.2);
  const cx = clamp(crop?.x ?? 0, -1, 1);
  const cy = clamp(crop?.y ?? 0, -1, 1);

  const repX = baseRepX / zoom;
  const repY = baseRepY / zoom;

  const slackX = Math.max(0, 1 - repX);
  const slackY = Math.max(0, 1 - repY);

  // Three.js UV origin: u=0 left, v=0 bottom (so cy=-1 top -> offsetY=slackY)
  texture.repeat.set(repX, repY);
  texture.offset.set(slackX * (0.5 + 0.5 * cx), slackY * (0.5 - 0.5 * cy));
  texture.needsUpdate = true;
}

/**
 * Loads the shared base image texture once (CORS enabled).
 */
function getBaseTexture(url: string): THREE.Texture {
  const cached = baseTextureCache.get(url);
  if (cached) return cached;

  const texture = loader.load(url, (loadedTex) => {
    applyCoverCropToTexture(loadedTex);
    const cbs = imageLoadListeners.get(url);
    if (cbs) {
      for (const cb of cbs) cb();
      imageLoadListeners.delete(url);
    }
  });

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;

  baseTextureCache.set(url, texture);
  return texture;
}

/**
 * Returns a texture configured with optional per-tile `imageCrop`.
 * - When no custom crop is set, returns the shared cached texture (`owned: false`).
 * - When a custom crop is set, returns a lightweight cloned Texture sharing the same
 *   underlying bitmap with independent UV offset/repeat (`owned: true`, caller disposes).
 */
export function acquireCroppedTexture(
  url: string,
  crop?: ImageCrop
): { texture: THREE.Texture; owned: boolean; unsubscribe?: () => void } {
  const base = getBaseTexture(url);
  const hasCustomCrop =
    crop !== undefined &&
    (Math.abs(crop.x) > 0.001 || Math.abs(crop.y) > 0.001 || Math.abs(crop.zoom - 1) > 0.001);

  if (!hasCustomCrop) {
    return { texture: base, owned: false };
  }

  const clone = base.clone();
  clone.colorSpace = THREE.SRGBColorSpace;
  clone.wrapS = THREE.ClampToEdgeWrapping;
  clone.wrapT = THREE.ClampToEdgeWrapping;
  clone.minFilter = THREE.LinearMipmapLinearFilter;
  clone.magFilter = THREE.LinearFilter;
  clone.anisotropy = 4;

  const img = base.image as HTMLImageElement | undefined;
  if (img && img.width > 0 && img.height > 0) {
    applyCoverCropToTexture(clone, crop);
    return { texture: clone, owned: true };
  }

  // Image is still loading -> apply crop automatically as soon as it finishes
  const onReady = () => {
    clone.image = base.image;
    applyCoverCropToTexture(clone, crop);
  };
  let set = imageLoadListeners.get(url);
  if (!set) {
    set = new Set();
    imageLoadListeners.set(url, set);
  }
  set.add(onReady);

  return {
    texture: clone,
    owned: true,
    unsubscribe: () => {
      imageLoadListeners.get(url)?.delete(onReady);
    },
  };
}

/**
 * Computes exact CSS img styles matching `applyCoverCropToTexture` for 2D HexTile & crop preview.
 */
export function getCssCropStyle(crop?: ImageCrop): React.CSSProperties {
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

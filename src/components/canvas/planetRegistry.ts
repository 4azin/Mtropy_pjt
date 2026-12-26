import * as THREE from 'three';
import type { PolyhedronType } from '../../types/cinema';

export interface PlanetSpatialState {
  position: THREE.Vector3;
  rotationY: number;
  radius: number;
}

/**
 * Non-reactive spatial registry updated inside R3F useFrame.
 * Prevents React setState calls in animation loops.
 */
export const planetRegistry = new Map<string, PlanetSpatialState>();

/**
 * Scales planet radius progressively with polyhedron complexity so higher-tier
 * planets (32 / 42 / 92) remain clearly readable while staying strictly smaller
 * than the Sun (SUN_RADIUS = 3.4).
 */
export function getPlanetRadius(type: PolyhedronType): number {
  switch (type) {
    case 12:
      return 1.0;
    case 32:
      return 1.35;
    case 42:
      return 1.62;
    case 92:
      return 2.08;
  }
}

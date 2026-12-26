import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import { useCineStore } from '../../store/useCineStore';
import { createGoldbergPolyhedron } from '../../geometry/goldberg';
import { getPlanetRadius, planetRegistry } from './planetRegistry';
import type { PolyhedronType } from '../../types/cinema';

const CAMERA_FOV_DEG = 44;
const POLE_TILT_RAD = 0.025; // ~1.4 deg off exact pole: dead-on frontal with zero gimbal lock
const tileNormalsCache = new Map<PolyhedronType, THREE.Vector3[]>();

function getTileNormal(type: PolyhedronType, tileIndex: number): THREE.Vector3 {
  let normals = tileNormalsCache.get(type);
  if (!normals) {
    const tiles = createGoldbergPolyhedron(type, 1);
    normals = tiles.map((t) => t.normal.clone());
    for (const t of tiles) t.geometry.dispose();
    tileNormalsCache.set(type, normals);
  }
  return (normals[tileIndex] ?? new THREE.Vector3(0, 1, 0)).clone();
}

/**
 * Computes aspect-aware camera distance scaled by the planet's actual radius
 * so 12/32/42/92 planets all fit comfortably (~76% viewport width on portrait mobile).
 */
function computeFocusDistance(
  width: number,
  height: number,
  planetRadius: number
): number {
  const aspect = Math.max(0.35, width / Math.max(1, height));
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV_DEG * 0.5));
  const tanHalfH = tanHalfV * aspect;
  const distForWidth = planetRadius / (tanHalfH * 0.76);
  const distForHeight = planetRadius / (tanHalfV * 0.65);
  return Math.max(planetRadius * 3.65, distForWidth, distForHeight);
}

/**
 * Computes the exact camera offset direction to view a tile dead-on AND right-side-up.
 * - For non-polar tiles, looking along `worldNormal` with Y-up is automatically upright.
 * - For North Pole (y > 0.97) and South Pole (y < -0.97), offsets slightly along the
 *   tile's exact world-space upright axis (rotated by planet.rotationY) so the image is
 *   dead-on frontal (~1.4 deg tilt) and 0 deg horizontal with zero gimbal flip.
 */
function computeTileCameraDirection(
  worldNormal: THREE.Vector3,
  planetRotationY: number
): THREE.Vector3 {
  const yAxis = new THREE.Vector3(0, 1, 0);

  if (worldNormal.y > 0.97) {
    // North Pole tile's UV up = local (0, 0, -1); camera stands on opposite side (+Z local)
    const camHorizontal = new THREE.Vector3(0, 0, 1).applyAxisAngle(
      yAxis,
      planetRotationY
    );
    return new THREE.Vector3(
      camHorizontal.x * Math.sin(POLE_TILT_RAD),
      Math.cos(POLE_TILT_RAD),
      camHorizontal.z * Math.sin(POLE_TILT_RAD)
    ).normalize();
  }

  if (worldNormal.y < -0.97) {
    // South Pole tile's UV up = local (0, 0, +1); camera stands on +Z local side looking up
    const camHorizontal = new THREE.Vector3(0, 0, 1).applyAxisAngle(
      yAxis,
      planetRotationY
    );
    return new THREE.Vector3(
      camHorizontal.x * Math.sin(POLE_TILT_RAD),
      -Math.cos(POLE_TILT_RAD),
      camHorizontal.z * Math.sin(POLE_TILT_RAD)
    ).normalize();
  }

  return worldNormal.clone().normalize();
}

export function CameraRig() {
  const controlsRef = useRef<CameraControls>(null);
  const size = useThree((s) => s.size);

  const viewMode = useCineStore((s) => s.viewMode);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const tileFocusRequest = useCineStore((s) => s.tileFocusRequest);
  const planets = useCineStore((s) => s.planets);

  const selectedPlanet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId) ?? null,
    [planets, selectedPlanetId]
  );

  const selectedPlanetRadius = selectedPlanet
    ? getPlanetRadius(selectedPlanet.polyhedronType)
    : 1.35;

  const focusDistance = useMemo(
    () => computeFocusDistance(size.width, size.height, selectedPlanetRadius),
    [size.width, size.height, selectedPlanetRadius]
  );

  // Move camera on viewMode / selectedPlanetId transitions
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (viewMode === 'SOLAR_SYSTEM') {
      controls.minDistance = 8;
      controls.maxDistance = 64;
      controls.setLookAt(0, 19, 31, 0, 0, 0, true);
      return;
    }

    if (!selectedPlanetId) return;
    const spatial = planetRegistry.get(selectedPlanetId);
    if (!spatial) return;

    const p = spatial.position;
    const distance = viewMode === 'UNFOLD_2D' ? focusDistance * 0.8 : focusDistance;

    controls.minDistance = Math.max(1.85, selectedPlanetRadius * 1.65);
    controls.maxDistance = Math.max(10, focusDistance * 2.1);

    if (
      tileFocusRequest &&
      tileFocusRequest.planetId === selectedPlanetId &&
      viewMode === 'PLANET_FOCUS'
    ) {
      return;
    }

    // Approach from planet's own upright +Z axis so North Pole #1 tile faces upright immediately
    const uprightFront = new THREE.Vector3(0, 0, 1).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      spatial.rotationY
    );

    const pitch = 0.58; // ~33 deg elevation
    const offset = uprightFront
      .multiplyScalar(Math.cos(pitch))
      .add(new THREE.Vector3(0, Math.sin(pitch), 0))
      .normalize()
      .multiplyScalar(distance);

    controls.setLookAt(p.x + offset.x, p.y + offset.y, p.z + offset.z, p.x, p.y, p.z, true);
  }, [viewMode, selectedPlanetId, tileFocusRequest, focusDistance]);

  // Smoothly rotate camera dead-on & upright onto any tapped or newly recorded tile face
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !tileFocusRequest || viewMode !== 'PLANET_FOCUS') return;
    if (!selectedPlanet || selectedPlanet.id !== tileFocusRequest.planetId) return;

    const spatial = planetRegistry.get(tileFocusRequest.planetId);
    if (!spatial) return;

    const p = spatial.position;
    const localNormal = getTileNormal(selectedPlanet.polyhedronType, tileFocusRequest.tileIndex);
    const worldNormal = localNormal.applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      spatial.rotationY
    );

    const viewDir = computeTileCameraDirection(worldNormal, spatial.rotationY);

    controls.minDistance = Math.max(1.85, selectedPlanetRadius * 1.65);
    controls.maxDistance = Math.max(10, focusDistance * 2.1);
    controls.setLookAt(
      p.x + viewDir.x * focusDistance,
      p.y + viewDir.y * focusDistance,
      p.z + viewDir.z * focusDistance,
      p.x,
      p.y,
      p.z,
      true
    );
  }, [tileFocusRequest, viewMode, selectedPlanet, focusDistance]);

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      enabled={viewMode !== 'UNFOLD_2D'}
      smoothTime={0.42}
      draggingSmoothTime={0.14}
      dollySpeed={0.85}
      polarRotateSpeed={0.75}
      azimuthRotateSpeed={0.75}
    />
  );
}

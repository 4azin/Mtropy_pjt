import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import { useCineStore } from '../../store/useCineStore';
import { createGoldbergPolyhedron } from '../../geometry/goldberg';
import { getPlanetRadius, planetRegistry } from './planetRegistry';
import type { PolyhedronType } from '../../types/cinema';

const CAMERA_FOV_DEG = 44;
/** 북극/남극 정면 정렬 시 짐벌 락(화면 뒤집힘)을 피하면서 체감상 완전 정면으로 보이게 하는 최소 오프셋(~1.4도) */
const POLE_TILT_RAD = 0.025;
const tileNormalsCache = new Map<PolyhedronType, THREE.Vector3[]>();

/** 규격별 타일 법선 벡터를 1회만 계산해 캐싱합니다 (타일 탭 시 정면 카메라 방향 계산용). */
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
 * 화면 가로세로 비율(모바일 세로 / 데스크탑 가로)과 행성 반지름(12/32/42/92면체)을 함께 반영해
 * 포커스 초기 화면에서 행성 전체가 뷰포트 폭의 약 76% 안에 깔끔하게 들어오도록 카메라 거리를 계산합니다.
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
 * 타일 면을 정면으로 바라보되 이미지가 회전·기울어지지 않고 똑바로(수평 0도) 보이도록 카메라 방향을 계산합니다.
 * - 일반 타일: 월드 법선 방향을 그대로 사용하면 Y-up 기준으로 자동 수평 정렬됩니다.
 * - 북극(#01, y > 0.97) / 남극(y < -0.97): 행성의 현재 자전각(`planetRotationY`)만큼 회전된 로컬 +Z 축 방향으로
 *   `POLE_TILT_RAD`만 살짝 기울여 정면성과 이미지 수평 정렬을 동시에 보장합니다.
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

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { createGoldbergPolyhedron, type GoldbergTile } from '../../geometry/goldberg';
import { TOP_RANK_LIMIT, type Planet } from '../../types/cinema';
import { useCineStore } from '../../store/useCineStore';
import {
  buildMergedTilesGeometry,
  buildPlanetTextureAtlas,
  getAtlasGridSize,
} from '../../lib/textureAtlas';
import { getPlanetRadius, planetRegistry } from './planetRegistry';
import { activePointerIds, longPressBus } from '../hud/gestureBus';

/**
 * 3D 행성 제스처 판정 임계값:
 * - 0.6초(600ms) 이상 손가락 고정 → 2D 순위판 전개
 * - 110ms 이후부터 롱프레스 진행 링 표시 (일반 탭과 시각적 충돌 방지)
 * - 10px 이상 이동하거나 두 손가락(핀치 줌) 감지 시 즉시 탭/롱프레스 취소
 */
const LONG_PRESS_MS = 600;
const RING_SHOW_DELAY_MS = 110;
const TAP_MAX_MS = 300;
const MOVE_CANCEL_PX = 10;

interface PlanetMeshProps {
  planet: Planet;
  initialAngle: number;
}

/**
 * 모든 다각형 타일의 외곽선(borderPoints)을 두 개의 단일 LineSegments 지오메트리로 병합합니다(2 Draw Calls).
 * - 골드 외곽선: TOP 10 슬롯(0..9) 중 비어 있거나 실제 TOP 10(`rank !== undefined`) 영화가 채워진 칸
 * - 슬레이트 외곽선: 일반 기록 영화(12면체에서 0..9에 임시 배치된 일반 기록 포함) 및 나머지 아카이브 칸
 */
function buildMergedBorders(
  tiles: GoldbergTile[],
  movieTiles: Planet['tiles']
) {
  const rankedPositions: number[] = [];
  const archivePositions: number[] = [];

  for (const tile of tiles) {
    const movie = movieTiles[tile.tileIndex];
    const isGold =
      tile.tileIndex < TOP_RANK_LIMIT && (!movie || movie.rank !== undefined);
    const target = isGold ? rankedPositions : archivePositions;
    const pts = tile.borderPoints;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      target.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }

  const pentGeo = new THREE.BufferGeometry();
  pentGeo.setAttribute('position', new THREE.Float32BufferAttribute(rankedPositions, 3));

  const hexGeo = new THREE.BufferGeometry();
  hexGeo.setAttribute('position', new THREE.Float32BufferAttribute(archivePositions, 3));

  return { pentGeo, hexGeo };
}

export function PlanetMesh({ planet, initialAngle }: PlanetMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const angleRef = useRef(initialAngle);
  const rotYRef = useRef(0);
  const cleanupGestureRef = useRef<(() => void) | null>(null);

  const viewMode = useCineStore((s) => s.viewMode);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);
  const isFocusedForLod =
    viewMode !== 'SOLAR_SYSTEM' && selectedPlanetId === planet.id;

  const planetRadius = getPlanetRadius(planet.polyhedronType);
  const atlasGrid = getAtlasGridSize(planet.polyhedronType);

  const tiles = useMemo(
    () => createGoldbergPolyhedron(planet.polyhedronType, planetRadius),
    [planet.polyhedronType, planetRadius]
  );

  const borders = useMemo(
    () => buildMergedBorders(tiles, planet.tiles),
    [tiles, planet.tiles]
  );

  // 내부 흑요석 코어가 평면 다각형 타일 중앙을 뚫고 나오지 않도록 최소 내접 거리 기준으로 반지름을 동적 제한합니다.
  const innerCoreRadius = useMemo(() => {
    const minCenterDist = tiles.reduce(
      (min, t) => Math.min(min, t.center.length()),
      planetRadius
    );
    return minCenterDist * 0.92;
  }, [tiles, planetRadius]);

  // 채워진 타일(단일 아틀라스 메시)과 빈 타일(정점 컬러 메시)을 각각 1 Draw Call로 병합합니다.
  const { filledMerged, emptyMerged } = useMemo(() => {
    const filledList: GoldbergTile[] = [];
    const emptyList: GoldbergTile[] = [];
    for (const t of tiles) {
      if (planet.tiles[t.tileIndex]) filledList.push(t);
      else emptyList.push(t);
    }

    const top10Rgb: [number, number, number] = [0.102, 0.133, 0.204]; // #1a2234
    const archiveRgb: [number, number, number] = [0.067, 0.094, 0.153]; // #111827

    return {
      filledMerged: buildMergedTilesGeometry(filledList, atlasGrid),
      emptyMerged: buildMergedTilesGeometry(emptyList, undefined, (t) =>
        t.tileIndex < TOP_RANK_LIMIT ? top10Rgb : archiveRgb
      ),
    };
  }, [tiles, planet.tiles, atlasGrid]);

  // LOD 텍스처 아틀라스: 원거리 태양계 뷰에서는 512px로 메모리 절감, 포커스 시 2048px로 선명하게 전환
  const atlasSize: 512 | 2048 = isFocusedForLod ? 2048 : 512;

  const atlasHandle = useMemo(() => {
    if (Object.keys(planet.tiles).length === 0) return null;
    return buildPlanetTextureAtlas(planet.polyhedronType, planet.tiles, atlasSize);
  }, [planet.polyhedronType, planet.tiles, atlasSize]);

  // Strict GPU disposal for base geometries, borders, merged geometries, and CanvasTexture atlas
  useEffect(() => {
    return () => {
      for (const t of tiles) t.geometry.dispose();
    };
  }, [tiles]);

  useEffect(() => {
    return () => {
      borders.pentGeo.dispose();
      borders.hexGeo.dispose();
    };
  }, [borders]);

  useEffect(() => {
    return () => {
      filledMerged.geometry.dispose();
      emptyMerged.geometry.dispose();
    };
  }, [filledMerged, emptyMerged]);

  useEffect(() => {
    return () => {
      atlasHandle?.dispose();
    };
  }, [atlasHandle]);

  // Initialize spatial registry immediately so CameraRig has valid coordinates on frame 0
  useEffect(() => {
    const x = Math.cos(angleRef.current) * planet.orbitRadius;
    const z = Math.sin(angleRef.current) * planet.orbitRadius;
    planetRegistry.set(planet.id, {
      position: new THREE.Vector3(x, 0, z),
      rotationY: rotYRef.current,
      radius: planetRadius,
    });
    return () => {
      cleanupGestureRef.current?.();
      planetRegistry.delete(planet.id);
    };
  }, [planet.id, planet.orbitRadius, planetRadius]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const {
      viewMode: liveMode,
      selectedPlanetId: liveSelectedId,
      detonatingPlanet,
      orbitSpeedMode,
    } = useCineStore.getState();

    const isDetonating = detonatingPlanet?.id === planet.id;
    const isFocused =
      isDetonating || (liveMode !== 'SOLAR_SYSTEM' && liveSelectedId === planet.id);

    const speedMultiplier =
      orbitSpeedMode === 'PAUSED' ? 0 : orbitSpeedMode === '5X' ? 5 : 1;

    if (!isFocused && speedMultiplier > 0) {
      const orbitSpeed = (0.055 / Math.sqrt(planet.orbitRadius)) * speedMultiplier;
      angleRef.current += delta * orbitSpeed;
      rotYRef.current += delta * 0.09 * speedMultiplier;
    }

    const x = Math.cos(angleRef.current) * planet.orbitRadius;
    const z = Math.sin(angleRef.current) * planet.orbitRadius;

    if (isDetonating && detonatingPlanet) {
      const elapsedS = (performance.now() - detonatingPlanet.startedAt) / 1000;
      if (elapsedS >= 0.18) {
        group.visible = false;
      } else {
        group.visible = true;
        const t = elapsedS / 0.18;
        const jitter = 0.07 * planetRadius;
        group.position.set(
          x + (Math.random() - 0.5) * jitter,
          (Math.random() - 0.5) * jitter,
          z + (Math.random() - 0.5) * jitter
        );
        group.scale.setScalar(1 + t * 0.08);
      }
      return;
    }

    group.visible = true;
    group.scale.setScalar(1);
    group.position.set(x, 0, z);
    group.rotation.y = rotYRef.current;

    const entry = planetRegistry.get(planet.id);
    if (entry) {
      entry.position.set(x, 0, z);
      entry.rotationY = rotYRef.current;
      entry.radius = planetRadius;
    } else {
      planetRegistry.set(planet.id, {
        position: new THREE.Vector3(x, 0, z),
        rotationY: rotYRef.current,
        radius: planetRadius,
      });
    }
  });

  /**
   * 3D 타일 포인터 다운 제스처 상태 머신:
   * - Orbit/CameraControls 회전·핀치 줌과 충돌하지 않도록 `activePointerIds` 및 이동 거리(10px)를 감시합니다.
   * - 짧은 탭(<300ms): 태양계에서는 행성 포커스, 포커스 상태에서는 해당 타일 정면 회전 + 프리뷰 표시.
   * - 롱프레스(>=600ms): 햅틱 피드백과 함께 2D 순위판(UNFOLD_2D)으로 전환.
   */
  const handleTilePointerDown = (e: ThreeEvent<PointerEvent>, tileIndex: number) => {
    const native = e.nativeEvent;
    if (native.pointerType === 'mouse' && native.button !== 0) return;

    const { viewMode: liveMode } = useCineStore.getState();
    if (liveMode === 'UNFOLD_2D') return;

    e.stopPropagation();

    if (activePointerIds.size > 1) return;

    cleanupGestureRef.current?.();

    const pointerId = native.pointerId;
    const startX = native.clientX;
    const startY = native.clientY;
    const startTime = performance.now();

    let cancelled = false;
    let completed = false;
    let rafId = 0;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('pointerdown', onAnyPointerDown);
      longPressBus.reset();
      if (cleanupGestureRef.current === cleanup) {
        cleanupGestureRef.current = null;
      }
    };

    const cancelGesture = () => {
      if (cancelled || completed) return;
      cancelled = true;
      cleanup();
    };

    const onAnyPointerDown = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) {
        cancelGesture();
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (dist >= MOVE_CANCEL_PX || activePointerIds.size > 1) {
        cancelGesture();
      }
    };

    const onPointerCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cancelGesture();
    };

    const onPointerEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const elapsed = performance.now() - startTime;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);

      const wasCleanTap =
        !cancelled &&
        !completed &&
        activePointerIds.size <= 1 &&
        elapsed < TAP_MAX_MS &&
        dist < MOVE_CANCEL_PX;

      cleanup();

      if (!wasCleanTap) return;

      const store = useCineStore.getState();
      if (store.viewMode === 'SOLAR_SYSTEM') {
        store.focusPlanet(planet.id);
      } else if (store.viewMode === 'PLANET_FOCUS') {
        if (store.selectedPlanetId !== planet.id) {
          store.focusPlanet(planet.id);
          return;
        }
        const livePlanet = store.planets.find((p) => p.id === planet.id);
        const tappedMovie = livePlanet?.tiles[tileIndex];
        store.focusTile(planet.id, tileIndex);
        if (tappedMovie) {
          store.setPreviewTile(tappedMovie);
        } else {
          store.setPreviewTile(null);
          store.setToast(
            tileIndex < TOP_RANK_LIMIT
              ? `TOP 10 #${tileIndex + 1} 빈 슬롯 · [+ 영화 기록]으로 채워보세요`
              : '일반 기록 빈 슬롯 · [+ 영화 기록]으로 추가할 수 있어요'
          );
        }
      }
    };

    const tickLongPress = () => {
      if (cancelled || completed) return;
      if (activePointerIds.size > 1) {
        cancelGesture();
        return;
      }

      const elapsed = performance.now() - startTime;
      if (elapsed >= LONG_PRESS_MS) {
        completed = true;
        cleanup();
        navigator.vibrate?.(25);
        useCineStore.getState().openUnfold2D(planet.id);
        return;
      }

      if (elapsed >= RING_SHOW_DELAY_MS) {
        longPressBus.emit({
          active: true,
          x: startX,
          y: startY,
          progress: Math.min(1, elapsed / LONG_PRESS_MS),
        });
      }

      rafId = requestAnimationFrame(tickLongPress);
    };

    cleanupGestureRef.current = cleanup;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });
    window.addEventListener('pointerdown', onAnyPointerDown, { passive: true });
    rafId = requestAnimationFrame(tickLongPress);
  };

  const handleMergedPointerDown = (
    e: ThreeEvent<PointerEvent>,
    lookup: Uint16Array
  ) => {
    const faceIdx = e.faceIndex;
    if (faceIdx === undefined || faceIdx === null || faceIdx >= lookup.length) return;
    handleTilePointerDown(e, lookup[faceIdx]);
  };

  const hasFilledTiles = atlasHandle !== null && filledMerged.triToTileIndex.length > 0;
  const hasEmptyTiles = emptyMerged.triToTileIndex.length > 0;

  return (
    <group ref={groupRef}>
      {/* Opaque dark obsidian inner core strictly inside inscribed tile centers */}
      <mesh>
        <sphereGeometry args={[innerCoreRadius, 32, 32]} />
        <meshStandardMaterial color="#070b14" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Single merged draw call for ALL filled movie tiles via LOD CanvasTexture Atlas */}
      {hasFilledTiles && (
        <mesh
          geometry={filledMerged.geometry}
          onPointerDown={(e) =>
            handleMergedPointerDown(e, filledMerged.triToTileIndex)
          }
        >
          <meshStandardMaterial
            color="#ffffff"
            map={atlasHandle.texture}
            roughness={0.82}
            metalness={0.04}
            emissive="#ffffff"
            emissiveMap={atlasHandle.texture}
            emissiveIntensity={0.42}
          />
        </mesh>
      )}

      {/* Single merged draw call for ALL empty tiles */}
      {hasEmptyTiles && (
        <mesh
          geometry={emptyMerged.geometry}
          onPointerDown={(e) =>
            handleMergedPointerDown(e, emptyMerged.triToTileIndex)
          }
        >
          <meshStandardMaterial
            vertexColors
            emissive={planet.themeColor}
            emissiveIntensity={0.025}
            roughness={0.92}
            metalness={0.1}
            transparent
            opacity={0.78}
          />
        </mesh>
      )}

      {/* Archive subtle slate borders (single merged draw call) */}
      <lineSegments geometry={borders.hexGeo}>
        <lineBasicMaterial color="#334155" transparent opacity={0.55} />
      </lineSegments>

      {/* TOP 10 champagne gold borders (single merged draw call) */}
      <lineSegments geometry={borders.pentGeo}>
        <lineBasicMaterial color="#d4af37" transparent opacity={0.85} />
      </lineSegments>
    </group>
  );
}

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

const LONG_PRESS_MS = 600;
const RING_SHOW_DELAY_MS = 110;
const TAP_MAX_MS = 300;
const MOVE_CANCEL_PX = 10;

interface PlanetMeshProps {
  planet: Planet;
  initialAngle: number;
}

/**
 * Merges polygon border loops into two single LineSegments geometries:
 * - Ranked TOP 10 films (and open TOP 10 crown slots) in champagne gold
 * - Unranked Archive films (including ones temporarily placed in 0..9 on a 12-face planet) in slate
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

  // Keep inner core strictly inside the inscribed polygon centers so it never pokes through flat tiles
  const innerCoreRadius = useMemo(() => {
    const minCenterDist = tiles.reduce(
      (min, t) => Math.min(min, t.center.length()),
      planetRadius
    );
    return minCenterDist * 0.92;
  }, [tiles, planetRadius]);

  // Split into 2 single-draw-call merged meshes (filled atlas mesh + empty slate mesh)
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

  // LOD Texture Atlas: 512px in distant SOLAR_SYSTEM, crisp 2048px when focused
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
            key={`atlas-${atlasSize}-${filledMerged.triToTileIndex.length}`}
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

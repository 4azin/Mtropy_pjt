import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useCineStore } from '../../store/useCineStore';
import { planetRegistry } from './planetRegistry';

const SHARD_COUNT = 36;
const SHATTER_DELAY_S = 0.18;
const TOTAL_DURATION_S = 1.15;

interface ShardData {
  dir: THREE.Vector3;
  speed: number;
  rotAxis: THREE.Vector3;
  rotSpeed: number;
  baseScale: number;
}

/**
 * Ultra-lightweight 3-draw-call planetary detonation effect:
 * 1) 36 tumbling polygonal shards (single InstancedMesh)
 * 2) 1 expanding equatorial shockwave ring
 * 3) 1 brief core flash sphere
 */
export function PlanetExplosionEffect() {
  const detonating = useCineStore((s) => s.detonatingPlanet);
  const finishPlanetDetonation = useCineStore((s) => s.finishPlanetDetonation);

  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const flashMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const finishedRef = useRef(false);

  const origin = useMemo(() => {
    if (!detonating) return new THREE.Vector3();
    const spatial = planetRegistry.get(detonating.id);
    return spatial ? spatial.position.clone() : new THREE.Vector3();
  }, [detonating]);

  const shards = useMemo<ShardData[]>(() => {
    if (!detonating) return [];
    let seed = 9137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    return Array.from({ length: SHARD_COUNT }, () => {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const dir = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      ).normalize();
      const rotAxis = new THREE.Vector3(
        rand() - 0.5,
        rand() - 0.5,
        rand() - 0.5
      ).normalize();

      return {
        dir,
        speed: (2.2 + rand() * 3.4) * detonating.radius,
        rotAxis,
        rotSpeed: 2.5 + rand() * 5.5,
        baseScale: (0.14 + rand() * 0.16) * detonating.radius,
      };
    });
  }, [detonating]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const shardGeo = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  const shardMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.55,
        metalness: 0.25,
        emissive: '#d4af37',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 1,
      }),
    []
  );

  // Assign per-shard theme / gold / obsidian tint once when detonation starts
  useEffect(() => {
    finishedRef.current = false;
    const mesh = instancedRef.current;
    if (!mesh || !detonating) return;

    const theme = new THREE.Color(detonating.themeColor);
    const gold = new THREE.Color('#f3dca2');
    const dark = new THREE.Color('#334155');

    for (let i = 0; i < SHARD_COUNT; i++) {
      const c = i % 3 === 0 ? theme : i % 3 === 1 ? gold : dark;
      mesh.setColorAt(i, c);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [detonating]);

  useEffect(() => {
    return () => {
      shardGeo.dispose();
      shardMat.dispose();
    };
  }, [shardGeo, shardMat]);

  useFrame(() => {
    if (!detonating) return;
    const elapsed = (performance.now() - detonating.startedAt) / 1000;

    if (elapsed >= TOTAL_DURATION_S) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        void finishPlanetDetonation(detonating.id);
      }
      return;
    }

    const mesh = instancedRef.current;
    const ring = ringRef.current;
    const ringMat = ringMatRef.current;
    const flash = flashRef.current;
    const flashMat = flashMatRef.current;

    if (elapsed < SHATTER_DELAY_S) {
      // Pre-shatter buildup flash
      if (mesh) mesh.visible = false;
      if (ring) ring.visible = false;
      if (flash && flashMat) {
        const t = elapsed / SHATTER_DELAY_S;
        flash.visible = true;
        flash.scale.setScalar(detonating.radius * (0.95 + t * 0.25));
        flashMat.opacity = t * 0.65;
      }
      return;
    }

    const burstT = Math.min(
      1,
      (elapsed - SHATTER_DELAY_S) / (TOTAL_DURATION_S - SHATTER_DELAY_S)
    );
    const easeOut = 1 - Math.pow(1 - burstT, 3);

    // 1) Shards expanding & tumbling
    if (mesh) {
      mesh.visible = true;
      shardMat.opacity = Math.max(0, 1 - Math.pow(burstT, 1.5));
      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        const dist = detonating.radius * 0.65 + s.speed * easeOut;
        dummy.position.copy(s.dir).multiplyScalar(dist);
        dummy.quaternion.setFromAxisAngle(s.rotAxis, s.rotSpeed * burstT * 2.0);
        const sc = s.baseScale * Math.max(0.01, 1 - burstT * 0.85);
        dummy.scale.set(sc, sc * 0.65, sc * 0.35);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // 2) Equatorial shockwave ring
    if (ring && ringMat) {
      ring.visible = true;
      const ringScale = detonating.radius * (1.0 + easeOut * 3.4);
      ring.scale.setScalar(ringScale);
      ringMat.opacity = Math.max(0, (1 - burstT) * 0.85);
    }

    // 3) Brief core flash fading rapidly
    if (flash && flashMat) {
      const flashFade = Math.max(0, 1 - burstT * 3.2);
      flash.visible = flashFade > 0.01;
      flash.scale.setScalar(detonating.radius * (1.2 + burstT * 1.1));
      flashMat.opacity = flashFade * 0.85;
    }
  });

  if (!detonating) return null;

  return (
    <group position={origin}>
      <instancedMesh
        ref={instancedRef}
        args={[shardGeo, shardMat, SHARD_COUNT]}
        frustumCulled={false}
      />

      <mesh ref={ringRef} rotation={[Math.PI / 2.2, 0.25, 0]}>
        <ringGeometry args={[0.88, 1.0, 64]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color={detonating.themeColor}
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh ref={flashRef}>
        <sphereGeometry args={[1, 24, 24]} />
        <meshBasicMaterial
          ref={flashMatRef}
          color="#fff4d6"
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

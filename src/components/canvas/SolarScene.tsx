import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import * as THREE from 'three';
import { RefreshCw } from 'lucide-react';
import { useCineStore } from '../../store/useCineStore';
import { SunMesh } from './SunMesh';
import { PlanetMesh } from './PlanetMesh';
import { PlanetExplosionEffect } from './PlanetExplosionEffect';
import { CameraRig } from './CameraRig';
import { activePointerIds, longPressBus } from '../hud/gestureBus';

/**
 * Restrained astronomical starfield (no cartoon glow, calm scientific observatory mood).
 */
function Starfield() {
  const geometry = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 68 + rand() * 52;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const brightness = 0.35 + rand() * 0.55;
      const tint = rand();
      colors[i * 3] = brightness * (tint > 0.7 ? 1.0 : 0.85);
      colors[i * 3 + 1] = brightness * 0.9;
      colors[i * 3 + 2] = brightness * (tint < 0.3 ? 1.0 : 0.92);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={0.22}
        sizeAttenuation
        vertexColors
        transparent
        opacity={0.78}
        depthWrite={false}
      />
    </points>
  );
}

/**
 * Hairline 1px circular orbit track for each planet's orbitRadius.
 */
function OrbitRing({ radius, highlighted }: { radius: number; highlighted: boolean }) {
  const geometry = useMemo(() => {
    const segments = 128;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [radius]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial
        color={highlighted ? '#d4af37' : '#334155'}
        transparent
        opacity={highlighted ? 0.42 : 0.32}
      />
    </lineLoop>
  );
}

const INITIAL_ANGLES = [0.75, -0.58, 2.25, -2.1];

export function SolarScene() {
  const planets = useCineStore((s) => s.planets);
  const viewMode = useCineStore((s) => s.viewMode);
  const selectedPlanetId = useCineStore((s) => s.selectedPlanetId);

  const [canvasReady, setCanvasReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [canvasEpoch, setCanvasEpoch] = useState(0);
  const cleanupContextRef = useRef<(() => void) | null>(null);

  // Track global pointer count so multi-touch pinch zoom cancels tap & long-press reliably
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      activePointerIds.add(e.pointerId);
      if (activePointerIds.size > 1) {
        longPressBus.reset();
      }
    };
    const onUpOrCancel = (e: PointerEvent) => {
      activePointerIds.delete(e.pointerId);
    };
    const onBlur = () => {
      activePointerIds.clear();
      longPressBus.reset();
    };

    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUpOrCancel, { passive: true });
    window.addEventListener('pointercancel', onUpOrCancel, { passive: true });
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUpOrCancel);
      window.removeEventListener('pointercancel', onUpOrCancel);
      window.removeEventListener('blur', onBlur);
      cleanupContextRef.current?.();
    };
  }, []);

  const handleCanvasCreated = useCallback((state: RootState) => {
    setCanvasReady(true);
    setContextLost(false);
    cleanupContextRef.current?.();

    const dom = state.gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };

    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);

    cleanupContextRef.current = () => {
      dom.removeEventListener('webglcontextlost', onLost);
      dom.removeEventListener('webglcontextrestored', onRestored);
    };
  }, []);

  return (
    <div
      className={`no-touch-select fixed inset-0 transition-all duration-300 ${
        viewMode === 'UNFOLD_2D' ? 'scale-[1.03] opacity-35 blur-[3px]' : 'opacity-100'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Minimal dark observatory loading state while WebGL initializes */}
      {!canvasReady && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#05070d]">
          <div className="h-10 w-10 animate-spin rounded-full border border-slate-800 border-t-[#d4af37]" />
          <span className="mt-3 font-mono text-[10px] tracking-[0.28em] text-slate-500">
            INITIALIZING ORBITAL VIEW
          </span>
        </div>
      )}

      {/* WebGL context lost recovery overlay (mobile background/memory reclaim safety) */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#05070d]/92 px-6 text-center backdrop-blur-md">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#d4af37]">
            WEBGL CONTEXT INTERRUPTED
          </p>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-300">
            모바일 그래픽 컨텍스트가 일시 중단되었습니다. 아래 버튼을 눌러 3D 태양계를
            다시 불러오세요.
          </p>
          <button
            type="button"
            onClick={() => {
              setContextLost(false);
              setCanvasReady(false);
              setCanvasEpoch((v) => v + 1);
            }}
            className="mt-4 flex items-center gap-1.5 rounded-full border border-[#d4af37]/60 bg-[#d4af37]/15 px-4 py-2 text-xs font-semibold text-[#f3dca2] active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#d4af37]" />
            <span>3D 씬 다시 불러오기</span>
          </button>
        </div>
      )}

      <Canvas
        key={canvasEpoch}
        frameloop={viewMode === 'UNFOLD_2D' ? 'demand' : 'always'}
        dpr={[1, 2]}
        camera={{ position: [0, 19, 31], fov: 44, near: 0.1, far: 300 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={handleCanvasCreated}
      >
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.72} color="#dbeafe" />
        <hemisphereLight args={['#cbd5e1', '#0f172a', 0.45]} />

        <Starfield />
        <SunMesh />

        {planets.map((planet, idx) => (
          <group key={planet.id}>
            <OrbitRing
              radius={planet.orbitRadius}
              highlighted={selectedPlanetId === planet.id}
            />
            <PlanetMesh
              planet={planet}
              initialAngle={INITIAL_ANGLES[idx % INITIAL_ANGLES.length]}
            />
          </group>
        ))}

        <PlanetExplosionEffect />
        <CameraRig />
      </Canvas>
    </div>
  );
}

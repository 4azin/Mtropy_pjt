import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const SUN_RADIUS = 3.4;

const sunVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vViewDir;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const sunFragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vViewDir;

  // Compact 3D value noise for calm scientific solar photosphere granulation
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(0.0, uTime * 0.03, 0.0);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewDir);
    float ndotv = clamp(dot(n, v), 0.0, 1.0);

    float gran = fbm(vPosition * 1.15 + vec3(uTime * 0.025, 0.0, -uTime * 0.02));
    float fine = noise(vPosition * 3.8 - vec3(uTime * 0.04));
    float surface = gran * 0.72 + fine * 0.28;

    // Astronomical warm photosphere with restrained limb darkening
    vec3 coreColor = vec3(1.0, 0.96, 0.86);
    vec3 midColor = vec3(0.93, 0.67, 0.28);
    vec3 limbColor = vec3(0.58, 0.28, 0.08);

    vec3 col = mix(limbColor, midColor, smoothstep(0.1, 0.75, surface));
    col = mix(col, coreColor, smoothstep(0.52, 0.95, surface) * pow(ndotv, 0.45));

    // Gentle solar limb darkening + subtle edge glow
    float limb = pow(ndotv, 0.42);
    col *= (0.58 + 0.52 * limb);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const coronaVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const coronaFragmentShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float rim = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float glow = pow(rim, 3.2) * 0.48;
    vec3 col = vec3(0.96, 0.76, 0.42);
    gl_FragColor = vec4(col, glow);
  }
`;

export function SunMesh() {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
    }),
    []
  );

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Primary astronomical solar light */}
      <pointLight position={[0, 0, 0]} intensity={3.2} distance={100} decay={0.28} color="#fff3dc" />

      {/* Photosphere core (radius >= 3.2, ~3x planet radius) */}
      <mesh>
        <sphereGeometry args={[SUN_RADIUS, 64, 64]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={sunVertexShader}
          fragmentShader={sunFragmentShader}
          uniforms={uniforms}
        />
      </mesh>

      {/* Restrained Fresnel corona shell */}
      <mesh scale={1.16}>
        <sphereGeometry args={[SUN_RADIUS, 48, 48]} />
        <shaderMaterial
          vertexShader={coronaVertexShader}
          fragmentShader={coronaFragmentShader}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Hairline astronomical equatorial halo ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SUN_RADIUS * 1.18, SUN_RADIUS * 1.21, 96]} />
        <meshBasicMaterial
          color="#e5c17b"
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

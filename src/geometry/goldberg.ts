import * as THREE from 'three';
import type { PolyhedronType } from '../types/cinema';

export interface GoldbergTile {
  tileIndex: number;
  isPentagon: boolean;
  center: THREE.Vector3;
  normal: THREE.Vector3;
  vertices: THREE.Vector3[];
  geometry: THREE.BufferGeometry;
  borderPoints: THREE.Vector3[];
}

interface TriMesh {
  vertices: THREE.Vector3[];
  faces: [number, number, number][];
}

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * 삼각형 (a, b, c)의 법선이 단위 구 바깥쪽(CCW)을 향하도록 정점 순서를 보정합니다.
 * 뒷면 컬링(backface culling)으로 타일이 보이지 않는 버그를 원천 차단합니다.
 */
function orientOutward(
  verts: THREE.Vector3[],
  a: number,
  b: number,
  c: number
): [number, number, number] {
  const va = verts[a];
  const vb = verts[b];
  const vc = verts[c];
  const ab = new THREE.Vector3().subVectors(vb, va);
  const ac = new THREE.Vector3().subVectors(vc, va);
  const cross = new THREE.Vector3().crossVectors(ab, ac);
  const centroid = new THREE.Vector3().add(va).add(vb).add(vc);
  return cross.dot(centroid) >= 0 ? [a, b, c] : [a, c, b];
}

/**
 * 기본 단위 정이십면체를 생성한 뒤, 0번 꼭짓점이 정확히 북극 (0, 1, 0)에 오도록 회전합니다.
 * 이를 통해 쌍대화 후 `tileIndex 0`(#1위 오각형)이 항상 행성 최상단 중앙에 고정됩니다.
 */
function createBaseIcosahedron(): TriMesh {
  const raw: [number, number, number][] = [
    [-1, PHI, 0],
    [1, PHI, 0],
    [-1, -PHI, 0],
    [1, -PHI, 0],
    [0, -1, PHI],
    [0, 1, PHI],
    [0, -1, -PHI],
    [0, 1, -PHI],
    [PHI, 0, -1],
    [PHI, 0, 1],
    [-PHI, 0, -1],
    [-PHI, 0, 1],
  ];

  const baseVerts = raw.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

  // Rotate vertex 0 to exact North Pole (0, 1, 0) so tileIndex 0 (#1) sits at the crown.
  const northPole = new THREE.Vector3(0, 1, 0);
  const rotQ = new THREE.Quaternion().setFromUnitVectors(baseVerts[0].clone(), northPole);
  const vertices = baseVerts.map((v) => v.clone().applyQuaternion(rotQ).normalize());

  const rawFaces: [number, number, number][] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];

  const faces = rawFaces.map(([a, b, c]) => orientOutward(vertices, a, b, c));
  return { vertices, faces };
}

/**
 * 32면체용 오각십이면체(Pentakis Dodecahedron: 꼭짓점 32개 = 차수5 12개 + 차수6 20개, 면 60개) 구성:
 * 1) 정이십면체 20개 삼각형의 정규화 무게중심을 정점으로 추가
 * 2) 기존 정이십면체의 30개 변 (u, v)를 제거하고 인접 무게중심 (c1, c2)를 잇는 Edge Flip 수행
 * 주의: Edge Flip 없이 단순 3분할만 쌍대화하면 십각형 12 + 삼각형 20이 되어 목표(오각형 12 + 육각형 20)와 달라집니다.
 */
function buildPentakisDodecahedron(ico: TriMesh): TriMesh {
  const vertices = ico.vertices.map((v) => v.clone());
  const centroidIndices: number[] = [];

  for (const [a, b, c] of ico.faces) {
    const centroid = new THREE.Vector3()
      .add(vertices[a])
      .add(vertices[b])
      .add(vertices[c])
      .normalize();
    centroidIndices.push(vertices.length);
    vertices.push(centroid);
  }

  // Map undirected original edge -> the two adjacent icosahedron face indices
  const edgeToFaces = new Map<string, { u: number; v: number; faces: number[] }>();
  const registerEdge = (u: number, v: number, faceIdx: number) => {
    const min = Math.min(u, v);
    const max = Math.max(u, v);
    const key = `${min}_${max}`;
    const entry = edgeToFaces.get(key);
    if (entry) {
      entry.faces.push(faceIdx);
    } else {
      edgeToFaces.set(key, { u: min, v: max, faces: [faceIdx] });
    }
  };

  ico.faces.forEach(([a, b, c], fIdx) => {
    registerEdge(a, b, fIdx);
    registerEdge(b, c, fIdx);
    registerEdge(c, a, fIdx);
  });

  // Edge flip: replace each original edge (u, v) with (c1, c2) -> 2 triangles per original edge (60 total)
  const faces: [number, number, number][] = [];
  for (const { u, v, faces: adj } of edgeToFaces.values()) {
    if (adj.length !== 2) continue;
    const c1 = centroidIndices[adj[0]];
    const c2 = centroidIndices[adj[1]];
    faces.push(orientOutward(vertices, u, c1, c2));
    faces.push(orientOutward(vertices, v, c2, c1));
  }

  return { vertices, faces };
}

/**
 * Class I frequency-k subdivision of the icosahedron (k=2 -> 42 vertices, k=3 -> 92 vertices).
 */
function buildFrequencySubdivision(ico: TriMesh, k: number): TriMesh {
  const vertices: THREE.Vector3[] = [];
  const vertMap = new Map<string, number>();

  const getOrAddVertex = (v: THREE.Vector3): number => {
    const n = v.clone().normalize();
    const key = `${Math.round(n.x * 1e5)}_${Math.round(n.y * 1e5)}_${Math.round(n.z * 1e5)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const idx = vertices.length;
    vertices.push(n);
    vertMap.set(key, idx);
    return idx;
  };

  const faces: [number, number, number][] = [];

  for (const [aIdx, bIdx, cIdx] of ico.faces) {
    const A = ico.vertices[aIdx];
    const B = ico.vertices[bIdx];
    const C = ico.vertices[cIdx];

    const grid: number[][] = [];
    for (let i = 0; i <= k; i++) {
      grid[i] = [];
      for (let j = 0; j <= k - i; j++) {
        const wA = (k - i - j) / k;
        const wB = i / k;
        const wC = j / k;
        const p = new THREE.Vector3(
          wA * A.x + wB * B.x + wC * C.x,
          wA * A.y + wB * B.y + wC * C.y,
          wA * A.z + wB * B.z + wC * C.z
        );
        grid[i][j] = getOrAddVertex(p);
      }
    }

    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k - i; j++) {
        const v00 = grid[i][j];
        const v10 = grid[i + 1][j];
        const v01 = grid[i][j + 1];
        faces.push(orientOutward(vertices, v00, v10, v01));

        if (i + j <= k - 2) {
          const v11 = grid[i + 1][j + 1];
          faces.push(orientOutward(vertices, v10, v11, v01));
        }
      }
    }
  }

  return { vertices, faces };
}

function buildBaseTriMesh(type: PolyhedronType): TriMesh {
  const ico = createBaseIcosahedron();
  switch (type) {
    case 12:
      return ico;
    case 32:
      return buildPentakisDodecahedron(ico);
    case 42:
      return buildFrequencySubdivision(ico, 2);
    case 92:
      return buildFrequencySubdivision(ico, 3);
  }
}

/**
 * 순수 Three.js 골드버그 다면체(12 | 32 | 42 | 92면체) 생성기:
 * - `tileIndex 0..11`: 항상 12개 오각형 (북극 +Y → 남극 -Y, 방위각 순 결정론적 정렬)
 * - `tileIndex 12..N-1`: 육각형 아카이브 타일 (동일 정렬 규칙)
 * 규격 진화 시 `tileIndex`가 일관되게 유지되어 TOP 10(#0~#9)이 항상 상단 오각형 영역에 보존됩니다.
 */
export function createGoldbergPolyhedron(
  type: PolyhedronType,
  radius = 1
): GoldbergTile[] {
  const triMesh = buildBaseTriMesh(type);

  // Precompute normalized centroid for each face of the triangulated sphere
  const faceCentroids = triMesh.faces.map(([a, b, c]) =>
    new THREE.Vector3()
      .add(triMesh.vertices[a])
      .add(triMesh.vertices[b])
      .add(triMesh.vertices[c])
      .normalize()
  );

  // Collect incident face indices for every vertex
  const vertexFaces: number[][] = Array.from({ length: triMesh.vertices.length }, () => []);
  triMesh.faces.forEach(([a, b, c], fIdx) => {
    vertexFaces[a].push(fIdx);
    vertexFaces[b].push(fIdx);
    vertexFaces[c].push(fIdx);
  });

  interface RawTile {
    isPentagon: boolean;
    center: THREE.Vector3;
    normal: THREE.Vector3;
    vertices: THREE.Vector3[];
    tangentX: THREE.Vector3;
    tangentY: THREE.Vector3;
  }

  const rawTiles: RawTile[] = [];

  for (let vIdx = 0; vIdx < triMesh.vertices.length; vIdx++) {
    const normal = triMesh.vertices[vIdx].clone().normalize();
    const adjFaceIndices = vertexFaces[vIdx];

    // Local tangent basis perpendicular to normal (Right = tangentX, Up = tangentY)
    const refUp =
      Math.abs(normal.y) > 0.99
        ? new THREE.Vector3(0, 0, normal.y > 0 ? -1 : 1)
        : new THREE.Vector3(0, 1, 0);
    const tangentX = new THREE.Vector3().crossVectors(refUp, normal).normalize();
    const tangentY = new THREE.Vector3().crossVectors(normal, tangentX).normalize();

    const dualVerts = adjFaceIndices.map((fIdx) =>
      faceCentroids[fIdx].clone().multiplyScalar(radius)
    );

    // Polygon planar barycenter (keeps shared boundary edges 100% watertight)
    const center = new THREE.Vector3();
    for (const dv of dualVerts) center.add(dv);
    center.divideScalar(dualVerts.length);

    // Sort dual vertices strictly CCW around outward normal
    dualVerts.sort((pA, pB) => {
      const dA = new THREE.Vector3().subVectors(pA, center);
      const dB = new THREE.Vector3().subVectors(pB, center);
      const angA = Math.atan2(dA.dot(tangentY), dA.dot(tangentX));
      const angB = Math.atan2(dB.dot(tangentY), dB.dot(tangentX));
      return angA - angB;
    });

    rawTiles.push({
      isPentagon: dualVerts.length === 5,
      center,
      normal,
      vertices: dualVerts,
      tangentX,
      tangentY,
    });
  }

  // Deterministic sort: y descending (with latitude quantization), then atan2(z, x) ascending
  const sortDeterministic = (a: RawTile, b: RawTile) => {
    const yDiff = b.normal.y - a.normal.y;
    if (Math.abs(yDiff) > 1e-4) return yDiff;
    const azA = Math.atan2(a.normal.z, a.normal.x);
    const azB = Math.atan2(b.normal.z, b.normal.x);
    return azA - azB;
  };

  const pentagons = rawTiles.filter((t) => t.isPentagon).sort(sortDeterministic);
  const hexagons = rawTiles.filter((t) => !t.isPentagon).sort(sortDeterministic);
  const ordered = [...pentagons, ...hexagons];

  return ordered.map((tile, tileIndex) => {
    const { center, normal, vertices, tangentX, tangentY, isPentagon } = tile;

    // Planar UV projection onto [0, 1] with uniform 1:1 scale (aspect-safe cover)
    const localCoords = vertices.map((v) => {
      const rel = new THREE.Vector3().subVectors(v, center);
      return { x: rel.dot(tangentX), y: rel.dot(tangentY) };
    });

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const { x, y } of localCoords) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const span = Math.max(maxX - minX, maxY - minY, 1e-6);
    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];

    // Vertex 0: polygon center
    positions.push(center.x, center.y, center.z);
    normals.push(normal.x, normal.y, normal.z);
    uvs.push(0.5 - midX / span, 0.5 - midY / span);

    // Vertices 1..m: boundary polygon vertices
    for (let i = 0; i < vertices.length; i++) {
      const v = vertices[i];
      const { x, y } = localCoords[i];
      positions.push(v.x, v.y, v.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(0.5 + (x - midX) / span, 0.5 + (y - midY) / span);
    }

    const indices: number[] = [];
    const m = vertices.length;
    for (let i = 0; i < m; i++) {
      const next = (i + 1) % m;
      indices.push(0, i + 1, next + 1);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    // Slightly lifted closed loop for crisp border rendering without z-fighting
    const borderOffset = 1.003;
    const borderPoints = [
      ...vertices.map((v) => v.clone().multiplyScalar(borderOffset)),
      vertices[0].clone().multiplyScalar(borderOffset),
    ];

    return {
      tileIndex,
      isPentagon,
      center,
      normal,
      vertices,
      geometry,
      borderPoints,
    };
  });
}

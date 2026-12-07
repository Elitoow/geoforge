import type { ElevationGrid } from '../core/elevation-grid.ts';

export interface TerrainMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  sourceHeights: Float64Array;
  vertexMask: Uint8Array;
  width: number;
  height: number;
  displayExaggeration: number;
}

function normalize(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

export function buildTerrainMesh(grid: ElevationGrid, displayExaggeration = 1): TerrainMesh {
  if (!Number.isFinite(displayExaggeration) || displayExaggeration <= 0) throw new RangeError('Display exaggeration must be finite and greater than zero.');
  const n = grid.width * grid.height;
  const positions = new Float32Array(n * 3);
  const normals = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const vertexMask = new Uint8Array(grid.validMask);
  const sourceHeights = new Float64Array(grid.values);
  const sampleOffsetX=grid.originAnchor==='outer-corner'?grid.spacingX/2:0;
  const sampleOffsetNorth=grid.originAnchor==='outer-corner'?-grid.spacingY/2:0;
  for (let row = 0; row < grid.height; row++) for (let col = 0; col < grid.width; col++) {
    const i = row * grid.width + col, p = i * 3, uv = i * 2;
    positions[p] = sampleOffsetX+col * grid.spacingX;
    positions[p + 1] = grid.values[i]! * displayExaggeration;
    positions[p + 2] = sampleOffsetNorth-row * grid.spacingY;
    uvs[uv] = col / (grid.width - 1);
    uvs[uv + 1] = 1 - row / (grid.height - 1);
  }
  const indices: number[] = [];
  const addFace = (a: number, b: number, c: number) => {
    if (!vertexMask[a] || !vertexMask[b] || !vertexMask[c]) return;
    indices.push(a, b, c);
    const pa = a * 3, pb = b * 3, pc = c * 3;
    const abx = positions[pb]! - positions[pa]!, aby = positions[pb + 1]! - positions[pa + 1]!, abz = positions[pb + 2]! - positions[pa + 2]!;
    const acx = positions[pc]! - positions[pa]!, acy = positions[pc + 1]! - positions[pa + 1]!, acz = positions[pc + 2]! - positions[pa + 2]!;
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    for (const v of [a, b, c]) { const q = v * 3; normals[q] += nx; normals[q + 1] += ny; normals[q + 2] += nz; }
  };
  for (let row = 0; row < grid.height - 1; row++) for (let col = 0; col < grid.width - 1; col++) {
    const nw = row * grid.width + col, ne = nw + 1, sw = nw + grid.width, se = sw + 1;
    addFace(nw, ne, sw);
    addFace(ne, se, sw);
  }
  for (let i = 0; i < n; i++) {
    const p = i * 3, [x, y, z] = normalize(normals[p]!, normals[p + 1]!, normals[p + 2]!);
    normals[p] = x; normals[p + 1] = y; normals[p + 2] = z;
  }
  return { positions, normals, uvs, indices: Uint32Array.from(indices), sourceHeights, vertexMask, width: grid.width, height: grid.height, displayExaggeration };
}

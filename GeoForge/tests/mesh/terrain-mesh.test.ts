import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { buildTerrainMesh } from '../../src/mesh/terrain-mesh.ts';

test('mesh uses local east/up/north axes, north-first rows, spacing, and normalized UVs', () => {
  const grid = createElevationGrid({ width: 2, height: 2, values: [3, 5, 1, 2], spacingX: 10, spacingY: 20, origin: { easting: 450000, northing: 7400000 } });
  const mesh = buildTerrainMesh(grid);
  assert.deepEqual(Array.from(mesh.positions.slice(0, 3)), [0, 3, 0]);
  assert.deepEqual(Array.from(mesh.positions.slice(3, 6)), [10, 5, 0]);
  assert.deepEqual(Array.from(mesh.positions.slice(6, 9)), [0, 1, -20]);
  assert.deepEqual(Array.from(mesh.uvs), [0,1, 1,1, 0,0, 1,0]);
  assert.equal(mesh.indices.length, 6);
  assert.ok(mesh.normals[1]! > 0);
});

test('NoData removes touching triangles and leaves valid zero visible', () => {
  const grid = createElevationGrid({ width: 3, height: 2, values: [0, 1, 2, 3, 4, 5], spacingX: 1, spacingY: 1, validMask: [1,1,1, 1,0,1] });
  const mesh = buildTerrainMesh(grid);
  assert.equal(mesh.indices.length, 3);
  assert.ok(Array.from(mesh.indices).every(i => i !== 4));
  assert.equal(mesh.sourceHeights[0], 0);
  assert.equal(mesh.vertexMask[0], 1);
  assert.equal(mesh.vertexMask[4], 0);
});

test('display exaggeration affects preview positions only, not physical source heights', () => {
  const grid = createElevationGrid({ width: 2, height: 2, values: [10,20,30,40], spacingX: 1, spacingY: 1 });
  const normal = buildTerrainMesh(grid, 1);
  const exaggerated = buildTerrainMesh(grid, 5);
  assert.equal(exaggerated.positions[1], normal.positions[1]! * 5);
  assert.deepEqual(exaggerated.sourceHeights, normal.sourceHeights);
  assert.ok(exaggerated.normals.some((n, i) => Math.abs(n - normal.normals[i]!) > 1e-4));
});

test('PixelIsArea mesh vertices lie at sample centers half a cell inside the affine edge',()=>{
  const grid=createElevationGrid({width:2,height:2,values:[1,2,3,4],spacingX:10,spacingY:20,origin:{easting:100,northing:200},originAnchor:'outer-corner'});
  const mesh=buildTerrainMesh(grid);
  assert.deepEqual([mesh.positions[0],mesh.positions[2]],[5,-10]);
  assert.deepEqual([mesh.positions[9],mesh.positions[11]],[15,-30]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { createAltitudeMap, createSlopeMap, sampleProfile } from '../../src/core/visual-analysis.ts';

test('altitude and slope maps return opaque visualization RGBA buffers', () => {
  const grid = createElevationGrid({ width: 3, height: 3, values: [0,1,2,0,1,2,0,1,2], spacingX: 1, spacingY: 1, spacingUnit:'m', verticalUnit:'m' });
  const altitude = createAltitudeMap(grid);
  const slope = createSlopeMap(grid);
  assert.equal(altitude.length, 36);
  assert.equal(slope.length, 36);
  assert.equal(altitude[3], 255);
  assert.equal(slope[3], 255);
  assert.notDeepEqual(Array.from(altitude.slice(0,3)), Array.from(altitude.slice(8*4,8*4+3)));
});

test('profile samples known bilinear values and metric distance, with NoData gaps', () => {
  const grid = createElevationGrid({ width: 3, height: 3, values: [0,10,20, 10,20,30, 20,30,40], spacingX: 2, spacingY: 3, spacingUnit:'m', verticalUnit:'m', validMask: [1,1,1,1,0,1,1,1,1] });
  const profile = sampleProfile(grid, { column: 0, row: 2 }, { column: 2, row: 0 }, 3);
  assert.equal(profile.distance, Math.hypot(4, 6));
  assert.deepEqual(profile.samples.map(s => s.elevation), [20, null, 20]);
});

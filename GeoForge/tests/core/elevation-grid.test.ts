import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid, sampleBilinear, computeStatistics } from '../../src/core/elevation-grid.ts';
import { computeSlopeAspect } from '../../src/core/analysis.ts';

test('grid preserves row-major samples, valid zero, and geospatial metadata', () => {
  const grid = createElevationGrid({
    width: 2, height: 2, values: [0, 2, 0, 2], spacingX: 2, spacingY: 3,
    crs: 'EPSG:31982', origin: { easting: 320000, northing: 7400000 },
    noData: -9999, validMask: [1, 1, 1, 0], verticalLabel: 'unknown',
  });
  assert.equal(grid.values[0], 0);
  assert.equal(grid.validMask[0], 1);
  assert.equal(grid.validMask[3], 0);
  assert.equal(grid.origin?.easting, 320000);
  assert.equal(grid.spacingY, 3);
});

test('grid rejects malformed dimensions, nonfinite samples, and mask mismatch', () => {
  assert.throws(() => createElevationGrid({ width: 2, height: 2, values: [1], spacingX: 1, spacingY: 1 }));
  assert.throws(() => createElevationGrid({ width: 2, height: 1, values: [1, Number.NaN], spacingX: 1, spacingY: 1 }));
  assert.throws(() => createElevationGrid({ width: 2, height: 1, values: [1, 2], validMask: [1], spacingX: 1, spacingY: 1 }));
  assert.throws(() => createElevationGrid({ width:2,height:1,values:[1,2],validMask:[0,2],spacingX:1,spacingY:1 }));
});

test('finite NoData sentinel is masked automatically while valid zero remains valid',()=>{
  const grid=createElevationGrid({width:2,height:2,values:[0,-9999,1,2],spacingX:1,spacingY:1,noData:-9999});
  assert.deepEqual(Array.from(grid.validMask),[1,0,1,1]);
});

test('bilinear interpolation uses sample coordinates and returns null across NoData', () => {
  const grid = createElevationGrid({ width: 2, height: 2, values: [0, 10, 20, 30], spacingX: 2, spacingY: 4 });
  assert.equal(sampleBilinear(grid, 0.5, 0.5), 15);
  const withNoData = createElevationGrid({ width: 2, height: 2, values: [0, 10, 20, 30], spacingX: 2, spacingY: 4, validMask: [1, 1, 1, 0] });
  assert.equal(sampleBilinear(withNoData, 0.5, 0.5), null);
  assert.equal(sampleBilinear(withNoData, 1, 1), null);
  assert.equal(sampleBilinear(grid, -0.01, 0), null);
});

test('statistics exclude NoData but include valid zero', () => {
  const grid = createElevationGrid({ width: 2, height: 2, values: [0, 2, 4, 999], spacingX: 1, spacingY: 1, validMask: [1, 1, 1, 0] });
  assert.deepEqual(computeStatistics(grid), { count: 3, min: 0, max: 4, mean: 2, range: 4 });
});

test('plane derivatives honor east/north spacing and downhill aspect convention', () => {
  const grid = createElevationGrid({ width: 3, height: 3, values: [0, 2, 4, 0, 2, 4, 0, 2, 4], spacingX: 2, spacingY: 3, spacingUnit:'m', verticalUnit:'m' });
  const d = computeSlopeAspect(grid);
  assert.ok(Math.abs(d.slopeDegrees[4]! - 45) < 1e-9);
  assert.ok(Math.abs(d.aspectDegrees[4]! - 270) < 1e-9);
});

test('slope is withheld unless both horizontal and vertical units are metres', () => {
  const grid = createElevationGrid({ width:3,height:3,values:[0,1,2,0,1,2,0,1,2],spacingX:1,spacingY:1,spacingUnit:'m' });
  assert.throws(()=>computeSlopeAspect(grid),/requires both horizontal spacing and elevation in metres/);
});

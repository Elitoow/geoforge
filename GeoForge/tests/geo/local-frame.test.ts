import test from 'node:test';
import assert from 'node:assert/strict';
import { localToProjected, projectedToLocal } from '../../src/geo/local-frame.ts';

test('large projected coordinates are translated before local float conversion and round-trip', () => {
  const origin = { easting: 500123.456, northing: 7412345.678, elevation: 800, crs: 'EPSG:31982' };
  const point = { easting: 500123.466, northing: 7412345.698, elevation: 812.5, crs: 'EPSG:31982' };
  const local = projectedToLocal(point, origin, 'unknown');
  assert.ok(Math.abs(local.x - 0.01) < 1e-9);
  assert.equal(local.y, 12.5);
  assert.ok(Math.abs(local.z - 0.02) < 1e-9);
  const back = localToProjected(local, origin, 'unknown');
  assert.ok(Math.abs(back.easting - point.easting) < 1e-9);
  assert.ok(Math.abs(back.northing - point.northing) < 1e-9);
});

test('vertical labels must match and missing conversion is rejected', () => {
  const origin = { easting: 10, northing: 20, elevation: 1, crs: 'EPSG:31982' };
  assert.throws(() => projectedToLocal({ easting: 11, northing: 21, elevation: 2, crs: 'EPSG:31982' }, origin, 'ellipsoidal', 'orthometric'));
  assert.throws(() => localToProjected({ x: 1, y: 2, z: 3 }, origin, 'ellipsoidal', 'orthometric'));
  assert.throws(() => projectedToLocal({ easting: 11, northing: 21, elevation: 2, crs: 'EPSG:4674' }, origin, 'ellipsoidal'));
});

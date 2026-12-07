import test from 'node:test';
import assert from 'node:assert/strict';
import { projectHorizontal } from '../../src/geo/crs.ts';

test('SIRGAS 2000 geographic to UTM 22S uses EPSG:31982 false easting and round-trips', () => {
  const p = projectHorizontal({ x: -51, y: -23 }, 'EPSG:4674', 'EPSG:31982');
  assert.ok(Math.abs(p.x - 500000) < 0.01);
  assert.ok(p.y > 7_400_000 && p.y < 7_500_000);
  const back = projectHorizontal(p, 'EPSG:31982', 'EPSG:4674');
  assert.ok(Math.abs(back.x + 51) < 1e-8);
  assert.ok(Math.abs(back.y + 23) < 1e-8);
});

test('unsupported CRS and out-of-range geographic coordinates fail explicitly', () => {
  assert.throws(() => projectHorizontal({ x: 1, y: 2 }, 'EPSG:4326', 'EPSG:31982'));
  assert.throws(() => projectHorizontal({ x: 400, y: 10 }, 'EPSG:4674', 'EPSG:31982'));
  assert.throws(() => projectHorizontal({ x: Number.NaN, y: 10 }, 'EPSG:4674', 'EPSG:31982'));
});

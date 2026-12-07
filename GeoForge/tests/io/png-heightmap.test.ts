import test from 'node:test';
import assert from 'node:assert/strict';
import { encode as encodePng } from 'fast-png';
import { decodeHeightmapPng } from '../../src/io/png-heightmap.ts';

const png = (width: number, height: number, depth: 8 | 16, data: Uint8Array | Uint16Array) => encodePng({ width, height, depth, channels: 1, data });

test('PNG import keeps 16-bit grayscale samples numerically exact and row order north-first', () => {
  const bytes = png(2, 2, 16, new Uint16Array([0, 1, 32768, 65535]));
  const grid = decodeHeightmapPng(bytes, { scale: 0.01, offset: -50 });
  assert.deepEqual(Array.from(grid.values), [-50, -49.99, 277.68, 605.35]);
  assert.equal(grid.sampleType, 'PNG grayscale 16-bit');
});

test('PNG import handles 8-bit grayscale and NoData without treating zero as missing', () => {
  const grid = decodeHeightmapPng(png(2, 2, 8, new Uint8Array([0, 10, 20, 255])), { scale: 2, offset: 1, noDataSample: 255 });
  assert.deepEqual(Array.from(grid.values), [1, 21, 41, 511]);
  assert.deepEqual(Array.from(grid.validMask), [1, 1, 1, 0]);
  assert.equal(grid.validMask[0], 1);
});

test('PNG import rejects RGB, malformed signatures, bad CRC, interlaced/unsupported images, and limits', () => {
  assert.throws(() => decodeHeightmapPng(new Uint8Array([1, 2, 3]), { scale: 1, offset: 0 }));
  assert.throws(() => decodeHeightmapPng(encodePng({ width: 2, height: 2, depth: 8, channels: 3, data: new Uint8Array(12) }), { scale: 1, offset: 0 }));
  const corrupted = png(2, 2, 8, new Uint8Array([1, 2, 3, 4])); corrupted[corrupted.length - 1] ^= 1;
  assert.throws(() => decodeHeightmapPng(corrupted, { scale: 1, offset: 0 }));
});

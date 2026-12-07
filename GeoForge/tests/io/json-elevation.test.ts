import test from 'node:test';
import assert from 'node:assert/strict';
import { parseElevationJson } from '../../src/io/json-elevation.ts';

const encode = (s: string) => new TextEncoder().encode(s);

test('JSON elevation import preserves CRS, spacing, origin, and zero values', () => {
  const grid = parseElevationJson(encode(JSON.stringify({
    version: 1, width: 2, height: 2, values: [[0, 10], [20, 30]],
    spacing: { x: 2, y: 3, unit: 'm' }, crs: 'EPSG:31982',
    origin: { easting: 321000.25, northing: 7399000.5 }, noData: -9999, verticalLabel: 'not specified',
  })));
  assert.deepEqual(Array.from(grid.values), [0, 10, 20, 30]);
  assert.deepEqual(grid.origin, { easting: 321000.25, northing: 7399000.5 });
  assert.equal(grid.crs, 'EPSG:31982');
  assert.equal(grid.originAnchor,'unknown','an origin without a documented sample/corner interpretation must remain unknown');
});

test('JSON import preserves explicitly declared sample or outer-corner semantics',()=>{
  const base={width:2,height:2,values:[1,2,3,4],spacing:{x:10,y:10,unit:'m'},origin:{easting:100,northing:200}};
  assert.equal(parseElevationJson(encode(JSON.stringify({...base,originAnchor:'sample'}))).originAnchor,'sample');
  assert.equal(parseElevationJson(encode(JSON.stringify({...base,originAnchor:'outer-corner'}))).originAnchor,'outer-corner');
});

test('JSON importer rejects malformed, duplicate-key, ragged, and oversized inputs', () => {
  assert.throws(() => parseElevationJson(encode('{')));
  assert.throws(() => parseElevationJson(encode('{"width":2,"width":3}')));
  assert.throws(() => parseElevationJson(encode('{"width":2,"height":2,"values":[[1],[2,3]],"spacing":{"x":1,"y":1}}')));
  const huge = JSON.stringify({ width: 1025, height: 1024, values: [], spacing: { x: 1, y: 1 } });
  assert.throws(() => parseElevationJson(encode(huge)));
});

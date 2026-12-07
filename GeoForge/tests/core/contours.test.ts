import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { createContours } from '../../src/core/contours.ts';

test('contours interpolate exact sample coordinates on an affine plane',()=>{
  const grid=createElevationGrid({width:2,height:2,values:[0.1,0.9,0.1,0.9],spacingX:2,spacingY:3});
  assert.deepEqual(createContours(grid,0.5),[{elevation:0.5,start:{column:0.5,row:0},end:{column:0.5,row:1}}]);
});

test('contours skip any cell whose corner is NoData and reject unsafe intervals',()=>{
  const grid=createElevationGrid({width:2,height:2,values:[0,1,2,3],spacingX:1,spacingY:1,validMask:[1,1,1,0]});
  assert.deepEqual(createContours(grid,1),[]);
  assert.throws(()=>createContours(grid,0));
});

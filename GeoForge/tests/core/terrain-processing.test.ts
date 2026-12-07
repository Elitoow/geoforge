import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { cropElevationGrid, estimateGridResources, gridAtMeshDensity, resampleElevationGrid, splitElevationGrid, spatialBounds } from '../../src/core/terrain-processing.ts';

function plane() {
  const values:number[]=[];
  for(let row=0;row<4;row++)for(let col=0;col<5;col++)values.push(100+2*col+3*row);
  return createElevationGrid({width:5,height:4,values,spacingX:10,spacingY:20,spacingUnit:'m',origin:{easting:100,northing:200},originAnchor:'sample',crs:'EPSG:31982',verticalUnit:'m'});
}

test('spatial bounds distinguish sample centers from pixel outer corners',()=>{
  const area=createElevationGrid({width:3,height:2,values:[1,2,3,4,5,6],spacingX:10,spacingY:20,origin:{easting:100,northing:200},originAnchor:'outer-corner'});
  assert.deepEqual(spatialBounds(area),{sampleCenters:{west:105,east:125,south:170,north:190},coverage:{west:100,east:130,south:160,north:200}});
  const points=createElevationGrid({width:3,height:2,values:[1,2,3,4,5,6],spacingX:10,spacingY:20,origin:{easting:100,northing:200},originAnchor:'sample'});
  assert.deepEqual(spatialBounds(points),{sampleCenters:{west:100,east:120,south:180,north:200},coverage:{west:100,east:120,south:180,north:200}});
});

test('crop uses inclusive sample indices and adjusts the sample origin and bounds',()=>{
  const cropped=cropElevationGrid(plane(),{columnStart:1,rowStart:1,columnEnd:3,rowEnd:2});
  assert.equal(cropped.width,3);assert.equal(cropped.height,2);
  assert.deepEqual(Array.from(cropped.values),[105,107,109,108,110,112]);
  assert.deepEqual(cropped.origin,{easting:110,northing:180});
  assert.deepEqual(spatialBounds(cropped).sampleCenters,{west:110,east:130,south:160,north:180});
});

test('bilinear resampling preserves an affine plane and physical extents',()=>{
  const result=resampleElevationGrid(plane(),{width:3,height:2});
  assert.deepEqual(Array.from(result.values),[100,104,108,109,113,117]);
  assert.equal(result.spacingX,20);assert.equal(result.spacingY,60);
  assert.deepEqual(spatialBounds(result).sampleCenters,{west:100,east:140,south:140,north:200});
});

test('resampling propagates NoData rather than fabricating samples',()=>{
  const grid=createElevationGrid({width:3,height:3,values:[0,1,2,3,4,5,6,7,8],spacingX:1,spacingY:1,validMask:[1,1,1,1,0,1,1,1,1]});
  const result=resampleElevationGrid(grid,{width:5,height:5});
  assert.equal(result.validMask[12],0);
  assert.equal(result.validMask[0],1);
});

test('PixelIsArea resampling preserves outer bounds and clamps target centers at source edges',()=>{
  const grid=createElevationGrid({width:2,height:2,values:[0,10,20,30],spacingX:10,spacingY:20,origin:{easting:100,northing:200},originAnchor:'outer-corner'});
  const result=resampleElevationGrid(grid,{width:4,height:4});
  assert.ok(result.validMask.every(Boolean));
  assert.deepEqual(spatialBounds(result).coverage,{west:100,east:120,south:160,north:200});
  assert.equal(result.spacingX,5);assert.equal(result.spacingY,10);
});

test('regular tiles overlap one edge sample and preserve global coordinates and values',()=>{
  const result=splitElevationGrid(plane(),{tileSamples:3});
  assert.equal(result.tiles.length,4);
  assert.deepEqual(result.tiles.map(t=>[t.columnIndex,t.rowIndex,t.grid.width,t.grid.height]),[[0,0,3,3],[1,0,3,3],[0,1,3,2],[1,1,3,2]]);
  const left=result.tiles[0]!.grid,right=result.tiles[1]!.grid;
  assert.equal(left.values[2],right.values[0]);
  assert.deepEqual(right.origin,{easting:120,northing:200});
  assert.deepEqual(result.manifest.tiles[1]!.bounds,{west:120,east:140,south:160,north:200});
});

test('resource estimate reports sample, vertex, triangle and memory bounds',()=>{
  assert.deepEqual(estimateGridResources(3,2),{samples:6,vertices:6,maximumTriangles:4,approximateWorkingBytes:768});
  assert.throws(()=>estimateGridResources(2048,2048),/1,048,576/);
});

test('mesh density reduction uses nearest samples and preserves sample-center extent',()=>{
  const result=gridAtMeshDensity(plane(),2);
  assert.deepEqual([result.width,result.height],[3,3]);
  assert.deepEqual(Array.from(result.values),[100,104,108,106,110,114,109,113,117]);
  assert.deepEqual(spatialBounds(result).sampleCenters,{west:100,east:140,south:140,north:200});
  assert.equal(result.metadata.processing && (result.metadata.processing as {newDetailCreated:boolean}).newDetailCreated,false);
  assert.throws(()=>gridAtMeshDensity(plane(),3));
  const peakValues=new Float64Array(25);peakValues[6]=100;
  const peak=createElevationGrid({width:5,height:5,values:peakValues,spacingX:2,spacingY:2});
  const reducedPeak=gridAtMeshDensity(peak,2);
  assert.equal(Math.max(...peak.values),100);
  assert.equal(Math.max(...reducedPeak.values),0,'nearest-sample decimation can omit a local peak between selected samples');
  assert.deepEqual(spatialBounds(reducedPeak).sampleCenters,spatialBounds(peak).sampleCenters);
});

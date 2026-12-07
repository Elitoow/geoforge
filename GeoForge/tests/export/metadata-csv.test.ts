import test from 'node:test';
import assert from 'node:assert/strict';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { sampleProfile } from '../../src/core/visual-analysis.ts';
import { createTerrainMetadata } from '../../src/export/terrain-metadata.ts';
import { exportProfileCsv } from '../../src/export/profile-csv.ts';

test('metadata retains CRS, origin, sample layout, and clearly disclaims vertical conversion', () => {
  const grid=createElevationGrid({width:2,height:2,values:[1,2,3,4],spacingX:10,spacingY:20,spacingUnit:'m',verticalUnit:'m',crs:'EPSG:31982',origin:{easting:500000,northing:7400000},verticalLabel:'not specified',metadata:{tag:'known'}});
  const metadata=createTerrainMetadata(grid);
  assert.equal(metadata.horizontal.crs,'EPSG:31982');assert.deepEqual(metadata.horizontal.origin,grid.origin);
  assert.equal(metadata.vertical.datumConversionApplied,false);assert.equal(metadata.raster.rowOrder,'top row is north');
  assert.equal(metadata.horizontal.reprojectionApplied,false);assert.equal(metadata.raster.originAnchor,'sample');
  assert.deepEqual(metadata.raster.bounds.sampleCenters,{west:500000,east:500010,south:7399980,north:7400000});
});

test('profile CSV is deterministic, unit-labelled, and writes empty elevations for NoData', () => {
  const grid=createElevationGrid({width:2,height:2,values:[1,2,3,4],spacingX:1,spacingY:1,spacingUnit:'m',verticalUnit:'m',validMask:[1,0,1,1],origin:{easting:100,northing:200},crs:'EPSG:31982'});
  const csv=exportProfileCsv(sampleProfile(grid,{column:0,row:0},{column:1,row:0},2),grid);
  assert.match(csv,/distance_m,easting_m,northing_m,elevation_m/);
  assert.match(csv,/^0\.000000,100\.000000,200\.000000,1\.000000/m);
  assert.match(csv,/^1\.000000,101\.000000,200\.000000,$/m);
});

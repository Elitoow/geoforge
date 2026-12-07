import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { createTerrainTileArchive } from '../../src/export/terrain-tiles.ts';

test('tile archive contains indexed tile files and spatial manifest',async()=>{
  const grid=createElevationGrid({width:5,height:4,values:Array.from({length:20},(_,i)=>i),spacingX:2,spacingY:3,spacingUnit:'m',origin:{easting:40,northing:80},crs:'EPSG:31982',verticalUnit:'m'});
  const result=await createTerrainTileArchive(grid,3,async tile=>new TextEncoder().encode(`${tile.id}:${tile.grid.width}x${tile.grid.height}`).buffer);
  const files=unzipSync(result.bytes);
  assert.deepEqual(Object.keys(files).sort(),['manifest.json','r000_c000.glb','r000_c001.glb','r001_c000.glb','r001_c001.glb']);
  const manifest=JSON.parse(strFromU8(files['manifest.json']!));
  assert.equal(manifest.tiles.length,4);assert.deepEqual(manifest.tiles[1].bounds,{west:44,east:48,south:74,north:80});
  assert.equal(manifest.continuity.positions,'one overlapping edge sample; shared edge elevations preserved');
  assert.equal(manifest.continuity.normals,'not guaranteed across independently generated tile meshes');
});

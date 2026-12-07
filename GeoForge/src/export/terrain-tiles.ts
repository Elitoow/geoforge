import { strToU8, zipSync } from 'fflate';
import { splitElevationGrid, type TileRecord } from '../core/terrain-processing.ts';
import type { ElevationGrid } from '../core/elevation-grid.ts';
import { exportTerrainGlb } from './glb-export.ts';

export async function createTerrainTileArchive(grid:ElevationGrid,tileSamples:number,exportTile:(tile:TileRecord)=>Promise<ArrayBuffer|Uint8Array>=tile=>exportTerrainGlb(tile.grid)){
  const set=splitElevationGrid(grid,{tileSamples});
  const tiledSamples=set.tiles.reduce((sum,tile)=>sum+tile.width*tile.height,0);
  if(tiledSamples>1_200_000)throw new RangeError('Tile export exceeds 1,200,000 total tile samples including shared borders. Increase tile edge size or reduce the source grid.');
  const files:Record<string,Uint8Array>={};
  let uncompressedBytes=0;
  for(const tile of set.tiles){const bytes=await exportTile(tile),data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);uncompressedBytes+=data.byteLength;if(uncompressedBytes>512*1024*1024)throw new RangeError('Tile GLB outputs exceed the 512 MiB archive limit.');files[tile.fileName]=data;}
  const manifest={schema:'geoforge-terrain-tiles',schemaVersion:1,generatedBy:'GeoForge 03-F.02 private candidate',source:{width:grid.width,height:grid.height,crs:grid.crs,origin:grid.origin,originAnchor:grid.originAnchor,spacingX:grid.spacingX,spacingY:grid.spacingY,spacingUnit:grid.spacingUnit,verticalUnit:grid.verticalUnit},method:{tileSamples,overlapSamples:1,interpolation:'none; source samples copied unchanged',totalTileSamples:tiledSamples,workingMemoryEstimateBytes:tiledSamples*128},continuity:{positions:'one overlapping edge sample; shared edge elevations preserved',normals:'not guaranteed across independently generated tile meshes'},tiles:set.manifest.tiles};
  files['manifest.json']=strToU8(JSON.stringify(manifest,null,2));
  return {bytes:zipSync(files,{level:6}),manifest};
}

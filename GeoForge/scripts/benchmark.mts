import { cpus, totalmem } from 'node:os';
import { performance } from 'node:perf_hooks';
import { createContours } from '../src/core/contours.ts';
import { resampleElevationGrid, splitElevationGrid, estimateGridResources } from '../src/core/terrain-processing.ts';
import { buildTerrainMesh } from '../src/mesh/terrain-mesh.ts';
import { createSyntheticPreset } from '../src/presets/synthetic.ts';
import { computeStatistics } from '../src/core/elevation-grid.ts';

const rows:Record<string,unknown>[]=[];
for(const size of [64,256,512,1024]){
  const t0=performance.now(),grid=createSyntheticPreset('mountains',size,17),generation=performance.now()-t0;
  const t1=performance.now();resampleElevationGrid(grid,{width:size,height:size});const resample=performance.now()-t1;
  const t2=performance.now();const mesh=buildTerrainMesh(grid);const meshMs=performance.now()-t2;
  const stats=computeStatistics(grid);const interval=Math.max(.1,stats.range/12);
  const t3=performance.now();const contours=createContours(grid,interval);const contoursMs=performance.now()-t3;
  const tileSamples=Math.min(1024,Math.max(2,Math.ceil((size-1)/15)+1));
  const t4=performance.now();const tileSet=splitElevationGrid(grid,{tileSamples});const tiling=performance.now()-t4;
  rows.push({size,gridGenerationMs:+generation.toFixed(2),bilinearResampleMs:+resample.toFixed(2),meshBuildMs:+meshMs.toFixed(2),contoursMs:+contoursMs.toFixed(2),contourSegments:contours.length,tilingMs:+tiling.toFixed(2),tileSamples,tileCount:tileSet.tiles.length,vertices:mesh.positions.length/3,maximumTriangles:estimateGridResources(size,size).maximumTriangles});
}
console.log(JSON.stringify({node:process.version,platform:process.platform,cpu:cpus()[0]?.model??'unknown',ramGiB:+(totalmem()/1024**3).toFixed(1),scope:'single local Node process; one cold measurement per operation; not a browser timing claim',results:rows},null,2));

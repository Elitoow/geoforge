import type { ElevationGrid } from '../core/elevation-grid.ts';
import { computeStatistics } from '../core/elevation-grid.ts';
import { spatialBounds } from '../core/terrain-processing.ts';

export function createTerrainMetadata(grid: ElevationGrid, exportInfo: Record<string, unknown> = {}) {
  const stats=computeStatistics(grid);
  return {
    format:'GeoForge terrain metadata',schemaVersion:1,
    source:{name:grid.source?.name??null,format:grid.source?.format??null,sampleType:grid.sampleType},
    raster:{width:grid.width,height:grid.height,spacing:{east:grid.spacingX,north:grid.spacingY,unit:grid.spacingUnit},rowOrder:'top row is north',originAnchor:grid.originAnchor,bounds:spatialBounds(grid),validSampleCount:stats.count,noDataSampleCount:grid.values.length-stats.count,noData:grid.noData},
    horizontal:{crs:grid.crs,origin:grid.origin,originAnchor:grid.originAnchor,operation:grid.origin?'source coordinate metadata retained; mesh uses local offsets':'grid-local coordinates; no georeferencing assigned',reprojectionApplied:false,horizontalDatumTransformationApplied:false},
    vertical:{label:grid.verticalLabel,datumConversionApplied:false,displayExaggerationAppliedToExport:false},
    elevation:{minimum:stats.min,maximum:stats.max,mean:stats.mean,unit:grid.verticalUnit},
    originalMetadata:grid.metadata,
    export:exportInfo,
    limitations:['No vertical datum conversion is implemented.','Unknown CRS, datum, and source metadata remain unknown.','Horizontal projection and local translation are distinct operations.'],
  };
}

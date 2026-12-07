import type { ElevationGrid } from '../core/elevation-grid.ts';
import type { TerrainProfile } from '../core/visual-analysis.ts';

export function exportProfileCsv(profile: TerrainProfile, grid?: ElevationGrid): string {
  const unit=(v:string|null|undefined)=>v&&/^[A-Za-z0-9_-]+$/.test(v)?v:'unknown';
  const coordUnit=grid?.crs==='EPSG:31982'?'m':'unknown';
  const lines=[`distance_${unit(profile.distanceUnit)},easting_${coordUnit},northing_${coordUnit},elevation_${unit(grid?.verticalUnit)}`];
  for(const p of profile.samples){
    const e=grid?.origin?grid.origin.easting+p.column*grid.spacingX:null;
    const n=grid?.origin?grid.origin.northing-p.row*grid.spacingY:null;
    lines.push(`${p.distanceMeters.toFixed(6)},${e===null?'':e.toFixed(6)},${n===null?'':n.toFixed(6)},${p.elevation===null?'':p.elevation.toFixed(6)}`);
  }
  return `${lines.join('\r\n')}\r\n`;
}

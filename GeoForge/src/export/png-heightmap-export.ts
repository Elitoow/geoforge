import { encode } from 'fast-png';
import type { ElevationGrid } from '../core/elevation-grid.ts';

export interface HeightmapQuantization { minimum: number; maximum: number; step: number; maximumError: number; noDataSample: 0 }
export interface HeightmapExport { bytes: Uint8Array; quantization: HeightmapQuantization }

export function exportHeightmapPng16(grid: ElevationGrid): HeightmapExport {
  let minimum=Infinity,maximum=-Infinity;
  for(let i=0;i<grid.values.length;i++)if(grid.validMask[i]){minimum=Math.min(minimum,grid.values[i]!);maximum=Math.max(maximum,grid.values[i]!);}
  if(!Number.isFinite(minimum))throw new RangeError('Cannot export a heightmap with no valid samples.');
  const range=maximum-minimum,step=range===0?0:range/65534;
  const samples=new Uint16Array(grid.values.length);
  for(let i=0;i<samples.length;i++)if(grid.validMask[i])samples[i]=range===0?32768:1+Math.round((grid.values[i]!-minimum)/range*65534);
  const bytes=new Uint8Array(encode({width:grid.width,height:grid.height,depth:16,channels:1,data:samples},{interlace:'null'}));
  return {bytes,quantization:{minimum,maximum,step,maximumError:step/2,noDataSample:0}};
}

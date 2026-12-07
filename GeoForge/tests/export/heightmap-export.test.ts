import test from 'node:test';
import assert from 'node:assert/strict';
import { decode } from 'fast-png';
import { createElevationGrid } from '../../src/core/elevation-grid.ts';
import { exportHeightmapPng16 } from '../../src/export/png-heightmap-export.ts';

test('16-bit PNG export round-trips heights numerically within reported quantization bound', () => {
  const grid=createElevationGrid({width:3,height:2,values:[-4.25,0,10.5,3.75,8.1,11.25],validMask:[1,1,1,1,0,1],spacingX:2,spacingY:4});
  const result=exportHeightmapPng16(grid);
  const png=decode(result.bytes,{checkCrc:true});
  assert.equal(png.depth,16);assert.equal(png.channels,1);assert.equal(png.width,3);assert.equal(png.height,2);
  const samples=png.data as Uint16Array;
  for(let i=0;i<samples.length;i++){
    if(!grid.validMask[i])assert.equal(samples[i],0);
    else {const restored=result.quantization.minimum+(samples[i]!-1)*result.quantization.step;assert.ok(Math.abs(restored-grid.values[i]!)<=result.quantization.maximumError+1e-12);}
  }
  assert.ok(result.quantization.step>0);
});

test('16-bit PNG export retains over 256 codes, row order, and explicit NoData reservation',()=>{
  const values=Array.from({length:1024},(_,i)=>i*0.25-8);
  const grid=createElevationGrid({width:32,height:32,values,spacingX:2,spacingY:3,validMask:Array.from({length:1024},(_,i)=>i===513?0:1)});
  const result=exportHeightmapPng16(grid),png=decode(result.bytes,{checkCrc:true});
  assert.equal(png.depth,16);assert.equal(png.channels,1);
  const samples=png.data as Uint16Array;
  assert.equal(samples.length,1024);assert.equal(samples[0],1);assert.equal(samples[1023],65535);assert.equal(samples[32],Math.round(1+(values[32]!-result.quantization.minimum)/(result.quantization.maximum-result.quantization.minimum)*65534));
  assert.equal(samples[513],result.quantization.noDataSample);
  assert.ok(new Set(Array.from(samples).filter(v=>v!==0)).size>256);
  for(let i=0;i<samples.length;i++)if(grid.validMask[i]){const restored=result.quantization.minimum+(samples[i]!-1)*result.quantization.step;assert.ok(Math.abs(restored-grid.values[i]!)<=result.quantization.maximumError+1e-10);}
});

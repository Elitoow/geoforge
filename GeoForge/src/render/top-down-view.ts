import type { ElevationGrid } from '../core/elevation-grid.ts';
import { createContours } from '../core/contours.ts';

export function paintRaster(canvas: HTMLCanvasElement, rgba: Uint8ClampedArray, grid: ElevationGrid): void {
  canvas.width = grid.width; canvas.height = grid.height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('2D canvas rendering is unavailable.');
  context.putImageData(new ImageData(new Uint8ClampedArray(rgba), grid.width, grid.height), 0, 0);
}

export function drawProfileMarkers(canvas: HTMLCanvasElement, points: Array<{ column: number; row: number }>): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  for (const [index, p] of points.entries()) {
    const x = (p.column + 0.5) / canvas.width * canvas.clientWidth;
    const y = (p.row + 0.5) / canvas.height * canvas.clientHeight;
    context.beginPath(); context.arc(x, y, 5, 0, Math.PI * 2);
    context.fillStyle = index ? '#d7b66e' : '#efe8d4'; context.fill();
    context.strokeStyle = '#1b211f'; context.lineWidth = 2; context.stroke();
  }
}

export function drawContours(canvas:HTMLCanvasElement,grid:ElevationGrid,interval:number):void {
  const context=canvas.getContext('2d');if(!context)return;
  context.save();context.scale(canvas.width/Math.max(1,grid.width-1),canvas.height/Math.max(1,grid.height-1));
  context.strokeStyle='rgba(24,34,28,.72)';context.lineWidth=Math.max(0.6,grid.width/1000);context.beginPath();
  for(const line of createContours(grid,interval)){context.moveTo(line.start.column,line.start.row);context.lineTo(line.end.column,line.end.row);}
  context.stroke();context.restore();
}

export function drawTileGrid(canvas:HTMLCanvasElement,grid:ElevationGrid,tileSamples:number):void {
  const context=canvas.getContext('2d');if(!context||tileSamples<2)return;const step=tileSamples-1;
  context.save();context.strokeStyle='rgba(255,246,212,.85)';context.lineWidth=Math.max(.8,grid.width/700);context.setLineDash([4,3]);context.beginPath();
  for(let column=step;column<grid.width-1;column+=step){const x=(column+.5)*canvas.width/grid.width;context.moveTo(x,0);context.lineTo(x,canvas.height);}
  for(let row=step;row<grid.height-1;row+=step){const y=(row+.5)*canvas.height/grid.height;context.moveTo(0,y);context.lineTo(canvas.width,y);}
  context.stroke();context.restore();
}

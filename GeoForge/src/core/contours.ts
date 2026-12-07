import type { ElevationGrid } from './elevation-grid.ts';

export interface ContourPoint { column:number; row:number }
export interface ContourSegment { elevation:number; start:ContourPoint; end:ContourPoint }

/** Marching-squares contours in sample-column/sample-row coordinates. Cells with NoData are omitted. */
export function createContours(grid:ElevationGrid,interval:number,maxSegments=200_000):ContourSegment[] {
  if(!Number.isFinite(interval)||interval<=0)throw new RangeError('Contour interval must be finite and positive.');
  if(!Number.isSafeInteger(maxSegments)||maxSegments<1)throw new RangeError('maxSegments must be a positive integer.');
  const values:number[]=[];
  for(let i=0;i<grid.values.length;i++)if(grid.validMask[i])values.push(grid.values[i]!);
  if(!values.length)return [];
  let min=Infinity,max=-Infinity;for(const value of values){min=Math.min(min,value);max=Math.max(max,value);}
  const levels=Math.floor(max/interval)-Math.ceil(min/interval)+1;
  if(levels>10_000)throw new RangeError('Contour interval would create more than 10,000 contour levels.');
  const result:ContourSegment[]=[];
  for(let row=0;row<grid.height-1;row++)for(let col=0;col<grid.width-1;col++){
    const indices=[row*grid.width+col,row*grid.width+col+1,(row+1)*grid.width+col+1,(row+1)*grid.width+col];
    if(indices.some(i=>!grid.validMask[i]))continue;
    const elevations=indices.map(i=>grid.values[i]!);
    const localMin=Math.min(...elevations),localMax=Math.max(...elevations);
    const firstLevel=Math.ceil(localMin/interval),lastLevel=Math.floor(localMax/interval);
    const corners:ContourPoint[]=[{column:col,row},{column:col+1,row},{column:col+1,row:row+1},{column:col,row:row+1}];
    for(let level=firstLevel;level<=lastLevel;level++){
      const elevation=level*interval,points:ContourPoint[]=[];
      for(let edge=0;edge<4;edge++){
        const next=(edge+1)%4,a=elevations[edge]!,b=elevations[next]!;
        if((a<elevation)===(b<elevation))continue;
        const ratio=(elevation-a)/(b-a),p=corners[edge]!,q=corners[next]!;
        points.push({column:p.column+(q.column-p.column)*ratio,row:p.row+(q.row-p.row)*ratio});
      }
      const add=(a:ContourPoint,b:ContourPoint)=>{if(result.length>=maxSegments)throw new RangeError(`Contour output exceeds ${maxSegments} segments.`);result.push({elevation,start:a,end:b});};
      if(points.length===2)add(points[0]!,points[1]!);
      else if(points.length===4){
        const center=elevations.reduce((sum,v)=>sum+v,0)/4;
        if(center<elevation){add(points[0]!,points[3]!);add(points[1]!,points[2]!);}
        else {add(points[0]!,points[1]!);add(points[2]!,points[3]!);}
      }
    }
  }
  return result;
}

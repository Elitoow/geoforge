import { createElevationGrid, sampleBilinear, type ElevationGrid, type GridOrigin } from './elevation-grid.ts';

export interface Bounds { west:number; east:number; south:number; north:number }
export interface SpatialBounds { sampleCenters:Bounds|null; coverage:Bounds|null }
export interface CropWindow { columnStart:number; rowStart:number; columnEnd:number; rowEnd:number }
export interface ResampleSize { width:number; height:number; method?:'bilinear'|'nearest' }
export interface ResourceEstimate { samples:number; vertices:number; maximumTriangles:number; approximateWorkingBytes:number }

export function estimateGridResources(width:number,height:number):ResourceEstimate {
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||width*height>1_048_576)throw new RangeError('Grid must be from 2×2 through 1,048,576 samples.');
  const samples=width*height;
  return {samples,vertices:samples,maximumTriangles:(width-1)*(height-1)*2,approximateWorkingBytes:samples*128};
}

/** Reduces GLB vertex density with nearest samples while keeping the declared grid extent. */
export function gridAtMeshDensity(grid:ElevationGrid,stride:number):ElevationGrid {
  if(![1,2,4,8].includes(stride))throw new RangeError('Mesh density stride must be 1, 2, 4, or 8.');
  if(stride===1)return grid;
  const width=Math.ceil((grid.width-1)/stride)+1,height=Math.ceil((grid.height-1)/stride)+1;
  return resampleElevationGrid(grid,{width,height,method:'nearest'});
}

function sampleOrigin(grid:ElevationGrid):GridOrigin|null {
  if(grid.origin&&grid.originAnchor==='unknown')return null;
  const origin=grid.origin??{easting:0,northing:0};
  const half=grid.originAnchor==='outer-corner';
  return {easting:origin.easting+(half?grid.spacingX/2:0),northing:origin.northing-(half?grid.spacingY/2:0)};
}

/** Spatial bounds distinguish center coordinates from the pixel footprint. Rows increase southward. */
export function spatialBounds(grid:ElevationGrid):SpatialBounds {
  const sample=sampleOrigin(grid);
  if(!sample)return {sampleCenters:null,coverage:null};
  const sampleCenters:Bounds={west:sample.easting,east:sample.easting+(grid.width-1)*grid.spacingX,south:sample.northing-(grid.height-1)*grid.spacingY,north:sample.northing};
  const coverage=grid.originAnchor==='outer-corner'
    ? {west:(grid.origin??{easting:0,northing:0}).easting,east:(grid.origin??{easting:0,northing:0}).easting+grid.width*grid.spacingX,south:(grid.origin??{easting:0,northing:0}).northing-grid.height*grid.spacingY,north:(grid.origin??{easting:0,northing:0}).northing}
    : {...sampleCenters};
  return {sampleCenters,coverage};
}

function shiftedOrigin(grid:ElevationGrid,column:number,row:number,spacingX=grid.spacingX,spacingY=grid.spacingY):GridOrigin|undefined {
  if(!grid.origin)return undefined;
  return {easting:grid.origin.easting+column*spacingX,northing:grid.origin.northing-row*spacingY};
}

export function cropElevationGrid(grid:ElevationGrid,window:CropWindow):ElevationGrid {
  const {columnStart,rowStart,columnEnd,rowEnd}=window;
  if(![columnStart,rowStart,columnEnd,rowEnd].every(Number.isSafeInteger)||columnStart<0||rowStart<0||columnEnd<columnStart||rowEnd<rowStart||columnEnd>=grid.width||rowEnd>=grid.height)throw new RangeError('Crop bounds must be inclusive integer sample indices inside the source grid.');
  const width=columnEnd-columnStart+1,height=rowEnd-rowStart+1;
  if(width<2||height<2)throw new RangeError('Crop must contain at least 2×2 samples.');
  const values=new Float64Array(width*height),mask=new Uint8Array(width*height);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){const src=(row+rowStart)*grid.width+col+columnStart,dst=row*width+col;values[dst]=grid.values[src]!;mask[dst]=grid.validMask[src]!;}
  return createElevationGrid({...grid,width,height,values,validMask:mask,origin:shiftedOrigin(grid,columnStart,rowStart),crs:grid.crs??undefined,source:grid.source??undefined,metadata:{...grid.metadata,processing:{operation:'crop',window,indices:'inclusive sample centers'}}});
}

/** Resamples to exact requested sample dimensions; bilinear is default, nearest is useful for categorical masks. */
export function resampleElevationGrid(grid:ElevationGrid,size:ResampleSize):ElevationGrid {
  const {width,height,method='bilinear'}=size;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||width*height>1_048_576)throw new RangeError('Resampled dimensions must be integers from 2×2 up to 1,048,576 samples.');
  if(method!=='bilinear'&&method!=='nearest')throw new TypeError('Resampling method must be bilinear or nearest.');
  const area=grid.originAnchor==='outer-corner';
  const spacingX=grid.spacingX*(area?grid.width/width:(grid.width-1)/(width-1));
  const spacingY=grid.spacingY*(area?grid.height/height:(grid.height-1)/(height-1));
  const values=new Float64Array(width*height),validMask=new Uint8Array(width*height);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const srcCol=area?Math.max(0,Math.min(grid.width-1,(col+0.5)*grid.width/width-0.5)):col*(grid.width-1)/(width-1);
    const srcRow=area?Math.max(0,Math.min(grid.height-1,(row+0.5)*grid.height/height-0.5)):row*(grid.height-1)/(height-1);
    const value=method==='nearest'?grid.values[Math.round(srcRow)*grid.width+Math.round(srcCol)]!:sampleBilinear(grid,srcCol,srcRow);
    const srcIndex=method==='nearest'?Math.round(srcRow)*grid.width+Math.round(srcCol):-1,dst=row*width+col;
    if(value!==null&&(method!=='nearest'||grid.validMask[srcIndex])){values[dst]=value;validMask[dst]=1;}
  }
  return createElevationGrid({...grid,width,height,spacingX,spacingY,origin:grid.origin??undefined,crs:grid.crs??undefined,source:grid.source??undefined,values,validMask,metadata:{...grid.metadata,processing:{operation:'resample',method,sourceDimensions:[grid.width,grid.height],targetDimensions:[width,height],newDetailCreated:false}}});
}

export interface TileRecord { id:string; columnIndex:number; rowIndex:number; columnOffset:number; rowOffset:number; width:number; height:number; origin:GridOrigin|null; bounds:Bounds|null; grid:ElevationGrid; fileName:string }
export interface TileManifest { sourceWidth:number; sourceHeight:number; tileSamples:number; overlapSamples:1; crs:string|null; spacingX:number; spacingY:number; spacingUnit:string|null; verticalUnit:string|null; origin:GridOrigin|null; tiles:Array<Omit<TileRecord,'grid'>> }
export interface TileSet { tiles:TileRecord[]; manifest:TileManifest }

/** Regular tiles repeat one border sample, keeping neighboring edge positions and heights identical. */
export function splitElevationGrid(grid:ElevationGrid,options:{tileSamples:number;maxTiles?:number}):TileSet {
  const tileSamples=options.tileSamples,maxTiles=options.maxTiles??256;
  if(!Number.isSafeInteger(tileSamples)||tileSamples<2||tileSamples>1024)throw new RangeError('tileSamples must be an integer from 2 through 1024.');
  if(!Number.isSafeInteger(maxTiles)||maxTiles<1||maxTiles>4096)throw new RangeError('maxTiles must be an integer from 1 through 4096.');
  const step=tileSamples-1,cols=Math.ceil((grid.width-1)/step),rows=Math.ceil((grid.height-1)/step);
  if(cols*rows>maxTiles)throw new RangeError(`Tile count ${cols*rows} exceeds configured limit ${maxTiles}.`);
  const tiles:TileRecord[]=[];
  for(let rowIndex=0,rowOffset=0;rowOffset<grid.height-1;rowIndex++,rowOffset+=step)for(let columnIndex=0,columnOffset=0;columnOffset<grid.width-1;columnIndex++,columnOffset+=step){
    const columnEnd=Math.min(columnOffset+tileSamples-1,grid.width-1),rowEnd=Math.min(rowOffset+tileSamples-1,grid.height-1);
    const tileGrid=cropElevationGrid(grid,{columnStart:columnOffset,rowStart:rowOffset,columnEnd,rowEnd});
    const id=`r${String(rowIndex).padStart(3,'0')}_c${String(columnIndex).padStart(3,'0')}`;
    const record:TileRecord={id,columnIndex,rowIndex,columnOffset,rowOffset,width:tileGrid.width,height:tileGrid.height,origin:tileGrid.origin,bounds:spatialBounds(tileGrid).coverage,grid:tileGrid,fileName:`${id}.glb`};
    tiles.push(record);
  }
  const manifest:TileManifest={sourceWidth:grid.width,sourceHeight:grid.height,tileSamples,overlapSamples:1,crs:grid.crs,spacingX:grid.spacingX,spacingY:grid.spacingY,spacingUnit:grid.spacingUnit,verticalUnit:grid.verticalUnit,origin:grid.origin,tiles:tiles.map(({grid:_grid,...record})=>record)};
  return {tiles,manifest};
}

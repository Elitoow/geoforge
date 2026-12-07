import { computeStatistics, type GridStatistics } from '../core/elevation-grid.ts';
import { computeSlopeAspect } from '../core/analysis.ts';
import type { ElevationGrid } from '../core/elevation-grid.ts';
import { createAltitudeMap, createSlopeMap, sampleProfile, type ProfilePoint } from '../core/visual-analysis.ts';
import { parseElevationJson } from '../io/json-elevation.ts';
import { decodeHeightmapPng } from '../io/png-heightmap.ts';
import { createSyntheticPreset, presetIds, type SyntheticPresetId } from '../presets/synthetic.ts';
import { SceneRenderer } from '../render/scene-renderer.ts';
import { drawProfile } from './profile-view.ts';
import { drawContours, drawProfileMarkers, drawTileGrid, paintRaster } from '../render/top-down-view.ts';
import { exportHeightmapPng16 } from '../export/png-heightmap-export.ts';
import { createTerrainMetadata } from '../export/terrain-metadata.ts';
import { exportProfileCsv } from '../export/profile-csv.ts';
import { cropElevationGrid, estimateGridResources, gridAtMeshDensity, resampleElevationGrid, spatialBounds, splitElevationGrid, type TileRecord } from '../core/terrain-processing.ts';
import { createTerrainTileArchive } from '../export/terrain-tiles.ts';
import { exportTerrainGlb } from '../export/glb-export.ts';

const presetNames: Record<SyntheticPresetId,string> = { flat:'Flat reference', ramp:'Uniform ramp', hills:'Rolling hills', valley:'River valley', mountains:'Mountain chain', missing:'NoData / missing samples' };

export class GeoForgeController {
  private grid: ElevationGrid;
  private sceneRenderer: SceneRenderer;
  private start: ProfilePoint = { column: 0, row: 0 };
  private end: ProfilePoint = { column: 63, row: 63 };
  private profileIndex = 0;
  private selectedFile = 'Synthetic hills · 64 × 64';
  private contoursEnabled=false;
  private showTileGrid=false;
  private tiles:TileRecord[]=[];
  private tileSamples=64;
  private processingComparison:{operation:string;before:GridStatistics;after:GridStatistics}|null=null;
  private readonly mapCanvas: HTMLCanvasElement;
  private readonly profileCanvas: HTMLCanvasElement;
  private readonly sceneHost: HTMLDivElement;

  constructor(private root: HTMLDivElement) {
    root.innerHTML = `
      <header class="topbar"><a class="brand" href="#home" aria-label="GeoForge home"><span class="brand-mark">G</span><span>GEO<span class="brand-accent">FORGE</span><small>OFFLINE TERRAIN LAB</small></span></a><div class="top-status"><span class="status-dot"></span> LOCAL SESSION <span class="top-divider"></span> SYNTHETIC DATA</div></header>
      <main class="layout" id="home">
        <section class="intro"><div><p class="eyebrow">GEOSPATIAL TOOLKIT / EXPERIMENTAL CANDIDATE</p><h1>Shape the ground.<br><em>Understand the terrain.</em></h1><p class="lede">Inspect elevation rasters, explore relief and export local terrain assets. Imported files remain on this device.</p></div><div class="edition-stamp"><span>v0.1.0</span><small>EXPERIMENTAL</small></div></section>
        <section class="workspace" aria-label="Terrain workspace">
          <aside class="control-panel">
            <div class="panel-heading"><span class="eyebrow">01 / DATA SOURCE</span><span class="step-number">01</span></div>
            <label class="field-label" for="preset">Synthetic terrain</label>
            <select id="preset" class="control-select">${presetIds.map(id=>`<option value="${id}" ${id==='hills'?'selected':''}>${presetNames[id]}</option>`).join('')}</select>
            <label class="field-label range-label" for="resolution">Grid resolution <output id="resolution-value">64 × 64</output></label>
            <input id="resolution" type="range" min="32" max="256" step="32" value="64" />
            <button id="import-button" class="button secondary full">Import elevation file <span>↗</span></button>
            <input id="file-input" type="file" accept=".json,.png,.tif,.tiff,application/json,image/png,image/tiff" hidden />
            <p class="microcopy">JSON grid · grayscale PNG 8/16-bit · single-band GeoTIFF</p>
            <div id="diagnostics" class="diagnostics"></div>
            <p id="resource-estimate" class="microcopy" aria-live="polite"></p>
            <div class="divider"></div>
            <div class="panel-heading"><span class="eyebrow">02 / DISPLAY</span><span class="step-number">02</span></div>
            <label class="field-label" for="view">View mode</label>
            <select id="view" class="control-select"><option value="3d">3D terrain</option><option value="altitude">Altitude map</option><option value="slope">Slope map</option></select>
            <label class="field-label range-label" for="exaggeration">Vertical exaggeration <output id="exaggeration-value">2.5×</output></label>
            <input id="exaggeration" type="range" min="0.5" max="5" step="0.1" value="2.5" />
            <label class="field-label range-label" for="light">Light intensity <output id="light-value">2.2</output></label>
            <input id="light" type="range" min="0.2" max="4" step="0.1" value="2.2" />
            <div class="display-row"><label class="check-label"><input id="wireframe" type="checkbox" /> Wireframe</label><button id="reset-camera" class="text-button">Reset camera ↺</button></div>
            <div class="display-row"><label class="check-label"><input id="contours" type="checkbox" /> Contours</label><label class="inline-number">Interval <input id="contour-interval" type="number" min="0.01" step="any" value="25" /></label></div>
            <div class="divider"></div>
            <div class="panel-heading"><span class="eyebrow">03 / PROCESSING</span><span class="step-number">03</span></div>
            <label class="field-label">Crop · inclusive sample indices</label><div class="field-grid"><input id="crop-col-start" type="number" min="0" aria-label="Crop first column"/><input id="crop-row-start" type="number" min="0" aria-label="Crop first row"/><input id="crop-col-end" type="number" min="1" aria-label="Crop last column"/><input id="crop-row-end" type="number" min="1" aria-label="Crop last row"/></div>
            <div class="action-row"><button id="crop-apply" class="button secondary">Apply crop</button><button id="crop-full" class="button secondary">Current extent</button></div>
            <label class="field-label">Resample dimensions</label><div class="field-grid two"><input id="resample-width" type="number" min="2" max="1024" aria-label="Resample width"/><input id="resample-height" type="number" min="2" max="1024" aria-label="Resample height"/></div>
            <select id="resample-method" class="control-select"><option value="bilinear">Bilinear · continuous elevation</option><option value="nearest">Nearest neighbor</option></select><button id="resample-apply" class="button secondary full">Resample current grid</button>
            <label class="field-label" for="tile-samples">Tile edge · samples</label><input id="tile-samples" type="number" min="2" max="1024" value="64"/><div class="action-row"><button id="build-tiles" class="button secondary">Prepare tiles</button><button id="export-tiles" class="button primary" disabled>Export tile ZIP</button></div>
            <label class="check-label"><input id="tile-overlay" type="checkbox" disabled/> Show tile grid on 2D map</label><p id="tile-summary" class="microcopy" aria-live="polite">Tile edge overlaps one sample; positions match, lighting normals may differ.</p>
            <div class="divider"></div>
            <div class="panel-heading"><span class="eyebrow">04 / EXPORT</span><span class="step-number">04</span></div>
            <label class="field-label" for="mesh-density">GLB mesh sampling</label><select id="mesh-density" class="control-select"><option value="1">Every sample · stride 1</option><option value="2">Every 2nd sample · stride 2</option><option value="4">Every 4th sample · stride 4</option><option value="8">Every 8th sample · stride 8</option></select>
            <p class="microcopy">Nearest-sample decimation preserves grid bounds but can omit local peaks; it creates no new detail.</p>
            <div class="export-grid"><button id="export-glb" class="button primary">Export GLB</button><button id="export-png" class="button secondary">Heightmap 16-bit</button><button id="export-json" class="button secondary">Metadata JSON</button><button id="export-csv" class="button secondary">Profile CSV</button></div>
            <p class="microcopy">Exports use physical source elevations. Display exaggeration changes preview only.</p>
            <output id="point-inspection" class="point-inspection" aria-live="polite">Move over the map to inspect a sample.</output>
          </aside>
          <section class="visual-panel" aria-label="Terrain visualization">
            <div class="visual-toolbar"><div><span class="live-pulse"></span><span id="document-name">Synthetic hills · 64 × 64</span></div><div class="visual-toolbar-right"><span id="view-label">PERSPECTIVE / 3D</span><button id="fullscreen" class="icon-button" title="Expand view" aria-label="Expand view">⛶</button></div></div>
            <div id="scene-host" class="scene-host"></div>
            <canvas id="raster-view" class="raster-view" aria-label="Top-down terrain map" hidden></canvas>
            <div id="empty-state" class="empty-state" hidden>Select a terrain dataset to begin.</div>
            <div class="visual-legend"><span><i class="legend-gradient"></i> RELIEF</span><span><i class="legend-scale"></i><b id="sample-size">64 × 64 SAMPLES</b></span><span id="crs-label">CRS · LOCAL GRID</span></div>
          </section>
        </section>
        <section class="analysis-grid">
          <article class="analysis-card stats-card"><div class="card-heading"><span class="eyebrow">TERRAIN SUMMARY</span><span class="card-icon">▥</span></div><div class="stat-grid"><div><strong id="stat-min">—</strong><span>MIN ELEVATION</span></div><div><strong id="stat-max">—</strong><span>MAX ELEVATION</span></div><div><strong id="stat-mean">—</strong><span>MEAN ELEVATION</span></div><div><strong id="stat-slope">—</strong><span>MEAN SLOPE</span></div></div><output id="processing-compare" class="processing-compare" aria-live="polite"></output></article>
          <article class="analysis-card profile-card"><div class="card-heading"><div><span class="eyebrow">ELEVATION PROFILE</span><span class="card-subtitle">Click two points on a map view to trace a section.</span></div><span class="profile-distance" id="profile-distance">—</span></div><canvas id="profile-chart" aria-label="Interactive elevation profile chart"></canvas><div class="profile-caption"><span>A / B PROFILE SECTION</span><span id="profile-units">HORIZONTAL DISTANCE · UNITS UNKNOWN</span></div></article>
          <article class="analysis-card method-card"><div class="card-heading"><span class="eyebrow">REFERENCE & METHOD</span><span class="card-icon">⌖</span></div><p>Horizontal translation and projection are separate operations. Vertical datum conversion is not implemented.</p><dl><div><dt>HORIZONTAL CRS</dt><dd id="meta-crs">Not assigned</dd></div><div><dt>VERTICAL DATUM</dt><dd id="meta-vertical">Not specified</dd></div><div><dt>LOCAL ORIGIN</dt><dd id="meta-origin">Grid-local / 0, 0</dd></div></dl></article>
        </section>
        <section id="status-line" class="status-line" role="status" aria-live="polite">Ready · local session</section>
      </main>
      <footer><span>GEOFORGE v0.1.0-experimental · CANDIDATE</span><span>NO REMOTE FILE TRANSFERS · SYNTHETIC DATA</span></footer>`;
    this.mapCanvas = root.querySelector<HTMLCanvasElement>('#raster-view')!;
    this.profileCanvas = root.querySelector<HTMLCanvasElement>('#profile-chart')!;
    this.sceneHost = root.querySelector<HTMLDivElement>('#scene-host')!;
    this.grid = createSyntheticPreset('hills', 64, 17);
    this.sceneRenderer = new SceneRenderer(this.sceneHost);
    this.bindEvents();
    this.update();
  }

  private bindEvents(): void {
    const q = <T extends HTMLElement>(selector: string) => this.root.querySelector<T>(selector)!;
    q<HTMLSelectElement>('#preset').addEventListener('change', e => {
      const id=(e.target as HTMLSelectElement).value as SyntheticPresetId, size=Number(q<HTMLInputElement>('#resolution').value);
      this.grid=createSyntheticPreset(id,size,17); this.processingComparison=null; this.selectedFile=`Synthetic ${presetNames[id]} · ${size} × ${size}`; this.start={column:0,row:0}; this.end={column:size-1,row:size-1}; this.update();this.setStatus('Ready · local synthetic terrain');
    });
    q<HTMLInputElement>('#resolution').addEventListener('input', e => {
      const size=Number((e.target as HTMLInputElement).value); q<HTMLOutputElement>('#resolution-value').value=`${size} × ${size}`;
      const preset=q<HTMLSelectElement>('#preset').value as SyntheticPresetId; this.grid=createSyntheticPreset(preset,size,17); this.processingComparison=null; this.selectedFile=`Synthetic ${presetNames[preset]} · ${size} × ${size}`; this.start={column:0,row:0}; this.end={column:size-1,row:size-1}; this.update();this.setStatus('Ready · local synthetic terrain');
    });
    q<HTMLButtonElement>('#import-button').addEventListener('click',()=>q<HTMLInputElement>('#file-input').click());
    q<HTMLInputElement>('#file-input').addEventListener('change',async e=>{const file=(e.target as HTMLInputElement).files?.[0];if(file)await this.importFile(file);});
    q<HTMLSelectElement>('#view').addEventListener('change',()=>this.updateView());
    q<HTMLInputElement>('#exaggeration').addEventListener('input',e=>{const v=Number((e.target as HTMLInputElement).value);q<HTMLOutputElement>('#exaggeration-value').value=`${v.toFixed(1)}×`;this.sceneRenderer.setDisplay(v,q<HTMLInputElement>('#wireframe').checked);});
    q<HTMLInputElement>('#light').addEventListener('input',e=>{const v=Number((e.target as HTMLInputElement).value);q<HTMLOutputElement>('#light-value').value=v.toFixed(1);this.sceneRenderer.setLightIntensity(v);});
    q<HTMLInputElement>('#wireframe').addEventListener('change',()=>this.sceneRenderer.setDisplay(Number(q<HTMLInputElement>('#exaggeration').value),q<HTMLInputElement>('#wireframe').checked));
    q<HTMLInputElement>('#contours').addEventListener('change',()=>{this.contoursEnabled=q<HTMLInputElement>('#contours').checked;this.updateView();});
    q<HTMLInputElement>('#contour-interval').addEventListener('change',()=>{const v=Number(q<HTMLInputElement>('#contour-interval').value);if(Number.isFinite(v)&&v>0)this.updateView();else this.setStatus('Contour interval must be a positive number.');});
    q<HTMLInputElement>('#tile-overlay').addEventListener('change',()=>{this.showTileGrid=q<HTMLInputElement>('#tile-overlay').checked;this.updateView();});
    q<HTMLButtonElement>('#crop-apply').addEventListener('click',()=>{try{const before=computeStatistics(this.grid),cropped=cropElevationGrid(this.grid,{columnStart:Number(q<HTMLInputElement>('#crop-col-start').value),rowStart:Number(q<HTMLInputElement>('#crop-row-start').value),columnEnd:Number(q<HTMLInputElement>('#crop-col-end').value),rowEnd:Number(q<HTMLInputElement>('#crop-row-end').value)});this.processingComparison={operation:'Crop',before,after:computeStatistics(cropped)};this.grid=cropped;this.tiles=[];this.resetProfile();this.selectedFile=`${this.selectedFile} · cropped`;this.update();this.setStatus(`Crop applied · ${cropped.width} × ${cropped.height} samples`);}catch(error){this.setStatus(`Crop rejected · ${this.errorText(error)}`);}});
    q<HTMLButtonElement>('#crop-full').addEventListener('click',()=>{q<HTMLInputElement>('#crop-col-start').value='0';q<HTMLInputElement>('#crop-row-start').value='0';q<HTMLInputElement>('#crop-col-end').value=String(this.grid.width-1);q<HTMLInputElement>('#crop-row-end').value=String(this.grid.height-1);this.setStatus('Crop bounds set to the current grid extent.');});
    q<HTMLButtonElement>('#resample-apply').addEventListener('click',()=>{try{const before=computeStatistics(this.grid),result=resampleElevationGrid(this.grid,{width:Number(q<HTMLInputElement>('#resample-width').value),height:Number(q<HTMLInputElement>('#resample-height').value),method:q<HTMLSelectElement>('#resample-method').value as 'bilinear'|'nearest'});this.processingComparison={operation:'Resample',before,after:computeStatistics(result)};this.grid=result;this.tiles=[];this.resetProfile();this.selectedFile=`${this.selectedFile} · resampled`;this.update();this.setStatus(`Resampled with ${q<HTMLSelectElement>('#resample-method').value} interpolation · ${result.width} × ${result.height}; no new terrain detail was acquired.`);}catch(error){this.setStatus(`Resampling rejected · ${this.errorText(error)}`);}});
    q<HTMLButtonElement>('#build-tiles').addEventListener('click',()=>{try{const set=splitElevationGrid(this.grid,{tileSamples:Number(q<HTMLInputElement>('#tile-samples').value)});this.tiles=set.tiles;this.tileSamples=Number(q<HTMLInputElement>('#tile-samples').value);q<HTMLButtonElement>('#export-tiles').disabled=false;q<HTMLInputElement>('#tile-overlay').disabled=false;q<HTMLInputElement>('#tile-overlay').checked=true;this.showTileGrid=true;q<HTMLElement>('#tile-summary').textContent=`${set.tiles.length} tiles · ${new Set(set.tiles.map(t=>t.columnIndex)).size} columns × ${new Set(set.tiles.map(t=>t.rowIndex)).size} rows · one shared edge sample`;this.updateView();this.setStatus(`Prepared ${set.tiles.length} regular tiles with one overlapping edge sample.`);}catch(error){this.setStatus(`Tiling rejected · ${this.errorText(error)}`);}});
    q<HTMLButtonElement>('#export-tiles').addEventListener('click',async()=>{try{if(!this.tiles.length)throw new RangeError('Prepare a tile set first.');q<HTMLButtonElement>('#export-tiles').disabled=true;this.setStatus(`Building ${this.tiles.length} tile GLBs locally…`);const result=await createTerrainTileArchive(this.grid,this.tileSamples);this.download(result.bytes,'application/zip','geoforge-terrain-tiles.zip');this.setStatus(`Tile ZIP exported · ${this.tiles.length} GLBs and spatial manifest.`);}catch(error){this.setStatus(`Tile export failed · ${this.errorText(error)}`);}finally{q<HTMLButtonElement>('#export-tiles').disabled=false;}});
    q<HTMLButtonElement>('#reset-camera').addEventListener('click',()=>this.sceneRenderer.resetCamera());
    q<HTMLButtonElement>('#fullscreen').addEventListener('click',()=>{const panel=q<HTMLElement>('.visual-panel');if(!document.fullscreenElement)void panel.requestFullscreen();else void document.exitFullscreen();});
    this.mapCanvas.addEventListener('pointerdown',e=>this.selectProfilePoint(e));
    this.mapCanvas.addEventListener('pointermove',e=>this.inspectPoint(e));
    q<HTMLButtonElement>('#export-glb').addEventListener('click',async()=>{try{const stride=Number(q<HTMLSelectElement>('#mesh-density').value) as 1|2|4|8,source=this.grid,meshGrid=gridAtMeshDensity(source,stride),bytes=await exportTerrainGlb(meshGrid,{sourceDimensions:[source.width,source.height],meshDensityStride:stride,meshSampling:'nearest sample decimation',newDetailCreated:false});this.download(bytes,'application/octet-stream','geoforge-terrain.glb');this.setStatus(`GLB exported · ${meshGrid.width} × ${meshGrid.height} mesh samples · stride ${stride} · physical elevations; display exaggeration excluded.`);}catch(e){this.setStatus(`GLB export failed: ${this.errorText(e)}`);}});
    q<HTMLButtonElement>('#export-png').addEventListener('click',()=>{try{const result=exportHeightmapPng16(this.grid);this.download(result.bytes,'image/png','geoforge-heightmap-16bit.png');this.setStatus(`16-bit PNG exported · step ${result.quantization.step.toPrecision(4)} m · max error ${result.quantization.maximumError.toPrecision(4)} m`);}catch(e){this.setStatus(`PNG export failed: ${this.errorText(e)}`);}});
    q<HTMLButtonElement>('#export-json').addEventListener('click',()=>{const json=createTerrainMetadata(this.grid);this.download(new TextEncoder().encode(JSON.stringify(json,null,2)),'application/json','geoforge-terrain-metadata.json');this.setStatus('Terrain metadata exported.');});
    q<HTMLButtonElement>('#export-csv').addEventListener('click',()=>{const profile=sampleProfile(this.grid,this.start,this.end,Math.max(this.grid.width,this.grid.height));this.download(new TextEncoder().encode(exportProfileCsv(profile,this.grid)),'text/csv;charset=utf-8','geoforge-profile.csv');this.setStatus('Profile CSV exported.');});
  }

  private async importFile(file: File): Promise<void> {
    if (file.size > 32*1024*1024) { this.setStatus('Import rejected · file exceeds 32 MiB.'); return; }
    try {
      const bytes=new Uint8Array(await file.arrayBuffer()), ext=file.name.toLowerCase().split('.').pop();
      if(ext==='json') this.grid=parseElevationJson(bytes);
      else if(ext==='png') this.grid=decodeHeightmapPng(bytes,{scale:1,offset:0});
      else if(ext==='tif'||ext==='tiff') this.grid=await (await import('../io/geotiff-elevation.ts')).readGeoTiffElevation(bytes);
      else throw new TypeError('Choose JSON elevation grid, grayscale PNG, or GeoTIFF.');
      this.processingComparison=null;this.selectedFile=file.name; this.start={column:0,row:0};this.end={column:this.grid.width-1,row:this.grid.height-1};
      const preset=this.root.querySelector<HTMLSelectElement>('#preset')!;preset.value='hills';
      this.update();this.setStatus(`${file.name} imported locally · ${this.grid.width} × ${this.grid.height}`);
    } catch(error) { this.setStatus(`Import rejected · ${this.errorText(error)}`); }
  }

  private update(): void {
    const q=<T extends HTMLElement>(s:string)=>this.root.querySelector<T>(s)!;
    q<HTMLElement>('#document-name').textContent=this.selectedFile;
    q<HTMLElement>('#sample-size').textContent=`${this.grid.width} × ${this.grid.height} SAMPLES`;
    q<HTMLOutputElement>('#resolution-value').value=`${this.grid.width} × ${this.grid.height}`;
    for(const [id,value] of [['#crop-col-start','0'],['#crop-row-start','0'],['#crop-col-end',String(this.grid.width-1)],['#crop-row-end',String(this.grid.height-1)],['#resample-width',String(this.grid.width)],['#resample-height',String(this.grid.height)]] as const)q<HTMLInputElement>(id).value=value;
    q<HTMLElement>('#meta-crs').textContent=this.grid.crs??'Not assigned';
    const verticalUnit=this.grid.verticalUnit??'unit unknown';
    q<HTMLElement>('#meta-vertical').textContent=`${this.grid.verticalLabel??'Datum not specified'} · ${verticalUnit}`;
    q<HTMLElement>('#meta-origin').textContent=this.grid.origin?`${this.grid.origin.easting}, ${this.grid.origin.northing}`:'Grid-local / 0, 0';
    q<HTMLElement>('#crs-label').textContent=`CRS · ${this.grid.crs??'LOCAL GRID'}`;
    const stats=computeStatistics(this.grid);
    const comparison=this.processingComparison;
    q<HTMLOutputElement>('#processing-compare').value=comparison?`${comparison.operation} · before ${comparison.before.count.toLocaleString()} valid · ${comparison.before.min}–${comparison.before.max} · after ${comparison.after.count.toLocaleString()} valid · ${comparison.after.min}–${comparison.after.max}`:'';
    q<HTMLElement>('#stat-min').textContent=`${stats.min.toFixed(1)} ${verticalUnit}`;q<HTMLElement>('#stat-max').textContent=`${stats.max.toFixed(1)} ${verticalUnit}`;q<HTMLElement>('#stat-mean').textContent=`${stats.mean.toFixed(1)} ${verticalUnit}`;
    // Mean slope is computed from the same grid math and only valid cells are counted.
    let meanSlope:number|null=null;
    try{const slopeValues=computeSlopeAspect(this.grid).slopeDegrees.filter((v,i)=>this.grid.validMask[i]&&Number.isFinite(v));meanSlope=slopeValues.length?slopeValues.reduce((a,b)=>a+b,0)/slopeValues.length:0;}catch{/* Slope is withheld until both unit declarations are metres. */}
    q<HTMLElement>('#stat-slope').textContent=meanSlope===null?'Requires m / m':`${meanSlope.toFixed(1)}°`;
    const diagnostics=q<HTMLElement>('#diagnostics'); diagnostics.replaceChildren();
    const bits=(this.grid.metadata.fileDirectory as {bitsPerSample?:number}|undefined)?.bitsPerSample??(this.grid.sampleType.match(/(8|16|32|64)-bit/)?.[1]??this.grid.sampleType);
    const bounds=spatialBounds(this.grid);
    const boundsText=bounds.sampleCenters?`${bounds.sampleCenters.west.toFixed(2)}, ${bounds.sampleCenters.south.toFixed(2)} → ${bounds.sampleCenters.east.toFixed(2)}, ${bounds.sampleCenters.north.toFixed(2)}`:'Unavailable · affine anchor unknown';
    const sourceType=this.grid.metadata.pixelInterpretation?`Pixel reference: ${String(this.grid.metadata.pixelInterpretation)}`:'Sample origin: '+this.grid.originAnchor;
    const coverage=bounds.coverage?`${bounds.coverage.west.toFixed(2)}, ${bounds.coverage.south.toFixed(2)} → ${bounds.coverage.east.toFixed(2)}, ${bounds.coverage.north.toFixed(2)}`:'Unavailable · affine anchor unknown';
    const boundsScope=this.grid.crs?'CRS':'local grid';
    const lines=[this.grid.source?.format==='synthetic'?'GENERATED PRESET':'IMPORTED SOURCE',`Dimensions: ${this.grid.width} × ${this.grid.height} · ${bits}`,`Resolution: ${this.grid.spacingX} × ${this.grid.spacingY} ${this.grid.spacingUnit??'unit unknown'}`,`CRS: ${this.grid.crs??'not specified'}`,`Origin: ${this.grid.origin?`${this.grid.origin.easting}, ${this.grid.origin.northing} · ${this.grid.originAnchor}`:'not georeferenced'}`,`Sample-center bounds (${boundsScope}): ${boundsText}`,`Coverage bounds (${boundsScope}): ${coverage}`,`Valid samples: ${stats.count.toLocaleString()} / ${this.grid.values.length.toLocaleString()}`,`NoData: ${this.grid.values.length-stats.count} · sentinel ${this.grid.noData??'not declared'}`,`Elevation: ${stats.min} to ${stats.max} ${verticalUnit}`,`Row order: ${String(this.grid.metadata.rowOrder??'top row is north')}`,sourceType,...((this.grid.metadata.warnings as string[]|undefined)??[])];
    for(const [i,text] of lines.entries()){const item=document.createElement(i===0?'b':'span');item.textContent=text;diagnostics.append(item);}
    const estimate=estimateGridResources(this.grid.width,this.grid.height);q<HTMLElement>('#resource-estimate').textContent=`Processing estimate: ${estimate.vertices.toLocaleString()} vertices · up to ${estimate.maximumTriangles.toLocaleString()} triangles · ≈${Math.round(estimate.approximateWorkingBytes/1048576)} MiB CPU working arrays; excludes decoder/browser/GPU overhead.`;
    this.sceneRenderer.setTerrain(this.grid,Number(q<HTMLInputElement>('#exaggeration').value),q<HTMLInputElement>('#wireframe').checked);
    this.drawProfile();this.updateView();
  }

  private updateView(): void {
    const mode=this.root.querySelector<HTMLSelectElement>('#view')!.value;
    this.sceneHost.hidden=mode!=='3d';this.mapCanvas.hidden=mode==='3d';
    this.root.querySelector<HTMLElement>('#view-label')!.textContent=mode==='3d'?'PERSPECTIVE / 3D':mode==='slope'?'SLOPE / DEGREES':'ALTITUDE / UNITS';
    if(mode!=='3d') {
      if(mode==='slope'&&(this.grid.spacingUnit!=='m'||this.grid.verticalUnit!=='m')){
        this.mapCanvas.width=this.grid.width;this.mapCanvas.height=this.grid.height;const ctx=this.mapCanvas.getContext('2d');if(ctx){ctx.fillStyle='#555b54';ctx.fillRect(0,0,this.grid.width,this.grid.height);}
        this.root.querySelector<HTMLElement>('#view-label')!.textContent='SLOPE / METRE UNITS REQUIRED';
      }else paintRaster(this.mapCanvas,mode==='slope'?createSlopeMap(this.grid):createAltitudeMap(this.grid),this.grid);
      if(this.contoursEnabled){const interval=Number(this.root.querySelector<HTMLInputElement>('#contour-interval')!.value);if(Number.isFinite(interval)&&interval>0)drawContours(this.mapCanvas,this.grid,interval);}
      if(this.showTileGrid&&this.tiles.length)drawTileGrid(this.mapCanvas,this.grid,this.tileSamples);
      drawProfileMarkers(this.mapCanvas,[this.start,this.end]);
    }
  }

  private selectProfilePoint(event: PointerEvent): void {
    const point=this.pointFromPointer(event);if(!point)return;
    if(this.profileIndex++%2===0)this.start=point;else this.end=point;
    this.drawProfile();this.updateView();
  }

  private pointFromPointer(event:PointerEvent):ProfilePoint|null {
    const rect=this.mapCanvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    const aspect=this.grid.width/this.grid.height, box=rect.width/rect.height;
    const shownWidth=box>aspect?rect.height*aspect:rect.width, shownHeight=box>aspect?rect.height:rect.width/aspect;
    const left=rect.left+(rect.width-shownWidth)/2, top=rect.top+(rect.height-shownHeight)/2;
    const column=Math.max(0,Math.min(this.grid.width-1,(event.clientX-left)/shownWidth*(this.grid.width-1)));
    const row=Math.max(0,Math.min(this.grid.height-1,(event.clientY-top)/shownHeight*(this.grid.height-1)));
    return {column,row};
  }

  private inspectPoint(event:PointerEvent):void {
    const p=this.pointFromPointer(event);if(!p)return;const col=Math.round(p.column),row=Math.round(p.row),index=row*this.grid.width+col;
    const value=this.grid.validMask[index]?`${this.grid.values[index]} ${this.grid.verticalUnit??'unit unknown'}`:'NoData / missing sample';
    const sampleBounds=spatialBounds(this.grid).sampleCenters;const east=sampleBounds?sampleBounds.west+col*this.grid.spacingX:null,north=sampleBounds?sampleBounds.north-row*this.grid.spacingY:null;
    const coords=east===null?'':this.grid.origin?` · E ${east.toFixed(2)} / N ${north!.toFixed(2)} ${this.grid.spacingUnit??''}`:` · local X ${east.toFixed(2)} / N ${north!.toFixed(2)} ${this.grid.spacingUnit??''}`;
    this.root.querySelector<HTMLOutputElement>('#point-inspection')!.value=`Column ${col} · row ${row} · ${value}${coords}`;
  }

  private resetProfile():void {this.profileIndex=0;this.start={column:0,row:0};this.end={column:this.grid.width-1,row:this.grid.height-1};}

  private drawProfile(): void {
    const profile=sampleProfile(this.grid,this.start,this.end,Math.max(this.grid.width,this.grid.height));
    drawProfile(this.profileCanvas,profile,this.grid.verticalUnit);
    const distanceUnit=profile.distanceUnit??'unit unknown';
    this.root.querySelector<HTMLElement>('#profile-distance')!.textContent=`${profile.distance.toFixed(1)} ${distanceUnit}`;
    this.root.querySelector<HTMLElement>('#profile-units')!.textContent=`HORIZONTAL DISTANCE · ${distanceUnit.toUpperCase()}`;
  }

  private download(bytes: Uint8Array | ArrayBuffer, type: string, name: string): void { const data=bytes instanceof ArrayBuffer?bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000); }
  private setStatus(text: string): void { this.root.querySelector<HTMLElement>('#status-line')!.textContent=text; }
  private errorText(error: unknown): string { return error instanceof Error?error.message:String(error); }
}


import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import validator from 'gltf-validator';
import { decode as decodePng, encode as encodePng } from 'fast-png';
import { writeArrayBuffer } from 'geotiff';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { strFromU8, unzipSync } from 'fflate';
import { createSyntheticPreset } from '../../src/presets/synthetic.ts';

const base=process.env.GEOFORGE_URL??'http://127.0.0.1:5173/';
const evidence='evidence';
const output='evidence/exports';
const captures='evidence/screenshots';

function assertMeshGeometry(mesh:import('three').Mesh,expectedVertices?:number):void {
  const geometry=mesh.geometry,positions=geometry.getAttribute('position'),normals=geometry.getAttribute('normal'),uvs=geometry.getAttribute('uv'),indices=geometry.getIndex();
  assert.ok(positions&&normals&&uvs&&indices,'GLB mesh must expose positions, normals, UVs, and indexed triangles');
  if(expectedVertices!==undefined)assert.equal(positions.count,expectedVertices);
  assert.equal(normals.count,positions.count);assert.equal(uvs.count,positions.count);assert.equal(indices.count%3,0);
  for(let i=0;i<indices.count;i++)assert.ok(indices.getX(i)<positions.count,'GLB index is within the vertex buffer');
  for(let i=0;i<positions.count;i++){
    const normalLength=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));
    assert.ok(Number.isFinite(normalLength)&&Math.abs(normalLength-1)<1e-4,'normal is finite and unit length');
    assert.ok(Number.isFinite(uvs.getX(i))&&Number.isFinite(uvs.getY(i))&&uvs.getX(i)>=0&&uvs.getX(i)<=1&&uvs.getY(i)>=0&&uvs.getY(i)<=1,'UV coordinates are finite and normalized');
  }
  geometry.computeBoundingBox();const bounds=geometry.boundingBox!;
  assert.ok(bounds.min.x<=bounds.max.x&&bounds.min.y<=bounds.max.y&&bounds.min.z<=bounds.max.z,'GLB bounds are ordered');
}

test('Chromium desktop/mobile, local imports, views, exports, and no remote requests', {timeout:120_000}, async()=>{
  await mkdir(output,{recursive:true});await mkdir(captures,{recursive:true});await mkdir('reports',{recursive:true});
  const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const context=await browser.newContext({viewport:{width:1920,height:1080},acceptDownloads:true});
  const page=await context.newPage();
  const errors:string[]=[], external:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('http://localhost:'))external.push(r.url());});
  try{
    await page.goto(base,{waitUntil:'networkidle'});
    await page.getByRole('heading',{name:/Shape the ground/i}).waitFor();
    await page.getByText('v0.1.0',{exact:true}).waitFor();
    await page.locator('[data-testid="terrain-webgl"]').waitFor();
    await page.screenshot({path:`${captures}/01-desktop-home-1920x1080.png`,fullPage:true});
    const initialLayout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.ok(initialLayout.scroll<=initialLayout.client+1);
    assert.match(await page.locator('#stat-mean').textContent()??'',/m/);
    await page.locator('#view').selectOption('altitude');
    await page.locator('#raster-view').waitFor({state:'visible'});
    await page.locator('#raster-view').click({position:{x:80,y:80}});await page.locator('#raster-view').click({position:{x:500,y:300}});
    await page.screenshot({path:`${captures}/02-altitude-profile-1920x1080.png`,fullPage:true});
    await page.locator('#view').selectOption('slope');
    await page.screenshot({path:`${captures}/03-slope-map-1920x1080.png`,fullPage:true});
    await page.locator('#view').selectOption('3d');
    await page.locator('#wireframe').check();await page.locator('#exaggeration').fill('2.5');await page.locator('#light').fill('1.5');await page.locator('#reset-camera').click();
    await page.locator('#preset').selectOption('missing');
    await page.locator('#preset').selectOption('mountains');
    const pngDownload=page.waitForEvent('download');await page.locator('#export-png').click();const pngFile=await pngDownload;const pngPath=`${output}/geoforge-heightmap-16bit.png`;await pngFile.saveAs(pngPath);
    const png=decodePng(new Uint8Array(await readFile(pngPath)),{checkCrc:true});assert.equal(png.depth,16);assert.equal(png.channels,1);assert.equal(png.width,64);assert.ok(new Set(Array.from(png.data as Uint16Array).filter(v=>v!==0)).size>256,'export must retain more than 256 codes');
    const jsonDownload=page.waitForEvent('download');await page.locator('#export-json').click();const jsonFile=await jsonDownload;const jsonPath=`${output}/geoforge-terrain-metadata.json`;await jsonFile.saveAs(jsonPath);const metadata=JSON.parse(await readFile(jsonPath,'utf8'));assert.equal(metadata.vertical.datumConversionApplied,false);
    const csvDownload=page.waitForEvent('download');await page.locator('#export-csv').click();const csvFile=await csvDownload;const csvPath=`${output}/geoforge-profile.csv`;await csvFile.saveAs(csvPath);assert.match(await readFile(csvPath,'utf8'),/^distance_m,easting_unknown,northing_unknown,elevation_m/);
    const glbDownload=page.waitForEvent('download');await page.locator('#export-glb').click();const glbFile=await glbDownload;const glbPath=`${output}/geoforge-terrain.glb`;await glbFile.saveAs(glbPath);const glbBytes=new Uint8Array(await readFile(glbPath));assert.equal(String.fromCharCode(...glbBytes.slice(0,4)),'glTF');const validation=await validator.validateBytes(glbBytes);assert.equal(validation.issues.numErrors,0,JSON.stringify(validation.issues));
    const parsed=await new GLTFLoader().parseAsync(glbBytes.buffer.slice(glbBytes.byteOffset,glbBytes.byteOffset+glbBytes.byteLength),'');
    const terrain=parsed.scene.getObjectByProperty('type','Mesh') as import('three').Mesh;assertMeshGeometry(terrain,64*64);const positions=terrain.geometry.getAttribute('position').array as ArrayLike<number>;const fullGeometry=terrain.geometry;fullGeometry.computeBoundingBox();assert.deepEqual([fullGeometry.boundingBox!.min.x,fullGeometry.boundingBox!.max.x,fullGeometry.boundingBox!.min.z,fullGeometry.boundingBox!.max.z],[0,630,-630,0]);
    const ys=Array.from({length:positions.length/3},(_,i)=>positions[i*3+1]!);const source=createSyntheticPreset('mountains',64,17);
    assert.ok(Math.abs(Math.min(...ys)-Math.min(...source.values))<1e-3);assert.ok(Math.abs(Math.max(...ys)-Math.max(...source.values))<1e-3,'GLB must contain physical elevations, not display exaggeration');
    const jsonFixture=JSON.stringify({width:2,height:2,values:[[1,2],[3,4]],spacing:{x:5,y:5,unit:'m'},crs:'EPSG:31982',origin:{easting:500000,northing:7400000}});
    await importFile(page,'fixture.json',jsonFixture,'application/json');await waitForDocument(page,'fixture.json');assert.equal(await page.locator('#meta-crs').textContent(),'EPSG:31982');assert.match(await page.locator('#meta-vertical').textContent()??'',/unit unknown/);assert.match(await page.locator('#stat-slope').textContent()??'',/Requires m \/ m/);await page.locator('#view').selectOption('slope');assert.match(await page.locator('#view-label').textContent()??'',/METRE UNITS REQUIRED/);await page.locator('#view').selectOption('3d');
    const pngFixture=encodePng({width:2,height:2,depth:16,channels:1,data:new Uint16Array([0,1,65534,65535])});
    await importFile(page,'fixture.png',pngFixture,'image/png');await waitForDocument(page,'fixture.png');
    const tiffFixture=writeArrayBuffer(new Uint8Array(Array.from({length:16},(_,i)=>10+i)),{width:4,height:4,BitsPerSample:[8],SampleFormat:[1],SamplesPerPixel:1,PhotometricInterpretation:1,ProjectedCSTypeGeoKey:31982,GTRasterTypeGeoKey:1,ModelPixelScale:[5,5,0],ModelTiepoint:[0,0,0,500000,7400000,0]});
    await importFile(page,'fixture.tif',new Uint8Array(tiffFixture),'image/tiff');await waitForDocument(page,'fixture.tif');assert.match(await page.locator('#diagnostics').textContent()??'',/Pixel reference: PixelIsArea/);assert.match(await page.locator('#diagnostics').textContent()??'',/Resolution: 5 × 5 m/);assert.match(await page.locator('#diagnostics').textContent()??'',/Sample-center bounds/);assert.match(await page.locator('#diagnostics').textContent()??'',/Coverage bounds/);
    await page.locator('#crop-col-start').fill('1');await page.locator('#crop-row-start').fill('1');await page.locator('#crop-col-end').fill('2');await page.locator('#crop-row-end').fill('2');await page.locator('#crop-apply').click();assert.match(await page.locator('#status-line').textContent()??'',/Crop applied/);assert.match(await page.locator('#sample-size').textContent()??'',/2 × 2/);assert.match(await page.locator('#processing-compare').textContent()??'',/Crop · before 16 valid .* after 4 valid/);
    await page.locator('#resample-width').fill('5');await page.locator('#resample-height').fill('5');await page.locator('#resample-apply').click();assert.match(await page.locator('#sample-size').textContent()??'',/5 × 5/);assert.match(await page.locator('#status-line').textContent()??'',/no new terrain detail/i);assert.match(await page.locator('#processing-compare').textContent()??'',/Resample · before 4 valid .* after 25 valid/);
    await page.locator('#mesh-density').selectOption('2');const decimatedDownload=page.waitForEvent('download');await page.locator('#export-glb').click();const decimatedFile=await decimatedDownload;const decimatedPath=`${output}/geoforge-terrain-stride2.glb`;await decimatedFile.saveAs(decimatedPath);const decimatedBytes=new Uint8Array(await readFile(decimatedPath));const decimatedValidation=await validator.validateBytes(decimatedBytes);assert.equal(decimatedValidation.issues.numErrors,0,JSON.stringify(decimatedValidation.issues));const decimatedParsed=await new GLTFLoader().parseAsync(decimatedBytes.buffer.slice(decimatedBytes.byteOffset,decimatedBytes.byteOffset+decimatedBytes.byteLength),'');const decimatedMesh=decimatedParsed.scene.getObjectByProperty('type','Mesh') as import('three').Mesh;assertMeshGeometry(decimatedMesh,9);assert.equal(decimatedMesh.geometry.getIndex()!.count,24);assert.equal((decimatedParsed.scene.userData.geoforge as {export:{meshDensityStride:number;sourceDimensions:number[];newDetailCreated:boolean}}).export.meshDensityStride,2);assert.deepEqual((decimatedParsed.scene.userData.geoforge as {export:{sourceDimensions:number[];newDetailCreated:boolean}}).export.sourceDimensions,[5,5]);assert.equal((decimatedParsed.scene.userData.geoforge as {export:{newDetailCreated:boolean}}).export.newDetailCreated,false);assert.deepEqual((decimatedParsed.scene.userData.geoforge as {raster:{bounds:{coverage:{west:number;east:number;south:number;north:number}}}}).raster.bounds.coverage,{west:500005,east:500015,south:7399985,north:7399995});await page.locator('#mesh-density').selectOption('1');
    await page.locator('#tile-samples').fill('3');await page.locator('#build-tiles').click();assert.match(await page.locator('#tile-summary').textContent()??'',/4 tiles/);await page.locator('#tile-overlay').check();await page.locator('#view').selectOption('altitude');await page.locator('#contours').check();await page.locator('#contour-interval').fill('2');await page.locator('#contour-interval').dispatchEvent('change');await page.screenshot({path:`${captures}/07-processing-contours-and-tiles-1920x1080.png`,fullPage:true});
    const tilesDownload=page.waitForEvent('download');await page.locator('#export-tiles').click();const tilesFile=await tilesDownload;const tilesPath=`${output}/geoforge-terrain-tiles.zip`;await tilesFile.saveAs(tilesPath);const tileFiles=unzipSync(new Uint8Array(await readFile(tilesPath)));const tileManifest=JSON.parse(strFromU8(tileFiles['manifest.json']!));assert.equal(tileManifest.tiles.length,4);assert.deepEqual(tileManifest.tiles.map((tile:{columnOffset:number;rowOffset:number})=>[tile.columnOffset,tile.rowOffset]),[[0,0],[2,0],[0,2],[2,2]]);assert.deepEqual(tileManifest.tiles.map((tile:{origin:{easting:number;northing:number}})=>tile.origin),[{easting:500005,northing:7399995},{easting:500009,northing:7399995},{easting:500005,northing:7399991},{easting:500009,northing:7399991}]);assert.equal(tileManifest.continuity.normals,'not guaranteed across independently generated tile meshes');
    const parsedTiles=new Map<string,import('three').Mesh>();
    for(const [name,bytes] of Object.entries(tileFiles).filter(([name])=>name.endsWith('.glb'))){const check=await validator.validateBytes(bytes);assert.equal(check.issues.numErrors,0,`${name}: ${JSON.stringify(check.issues)}`);const parsedTile=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),tileMesh=parsedTile.scene.getObjectByProperty('type','Mesh') as import('three').Mesh;assertMeshGeometry(tileMesh,9);parsedTiles.set(name,tileMesh);}
    const left=parsedTiles.get('r000_c000.glb')!,right=parsedTiles.get('r000_c001.glb')!,leftOrigin=tileManifest.tiles[0].origin,rightOrigin=tileManifest.tiles[1].origin;
    const edge=(mesh:import('three').Mesh,origin:{easting:number;northing:number},rightEdge:boolean)=>{const p=mesh.geometry.getAttribute('position').array as ArrayLike<number>;const xs=Array.from({length:p.length/3},(_,i)=>p[i*3]!);const edgeX=rightEdge?Math.max(...xs):Math.min(...xs);return Array.from({length:p.length/3},(_,i)=>i).filter(i=>Math.abs(p[i*3]!-edgeX)<1e-5).map(i=>[origin.easting+p[i*3]!,p[i*3+1]!,origin.northing+p[i*3+2]!].map(v=>Number(v.toFixed(4)))).sort((a,b)=>b[2]!-a[2]!);};
    assert.deepEqual(edge(left,leftOrigin,true),edge(right,rightOrigin,false),'adjacent GLB edge positions and elevations must coincide');
    await importFile(page,'bad.json','{','application/json');await page.locator('#status-line').filter({hasText:/rejected/i}).waitFor();
    for(const width of [1600,1366,1024,390]){
      await page.setViewportSize({width,height:width===390?844:(width===1024||width===1366)?768:900});await page.waitForTimeout(150);
      const geometry=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));assert.ok(geometry.scroll<=geometry.client+1,`horizontal overflow at ${width}: ${JSON.stringify(geometry)}`);
    }
    assert.deepEqual(external,[],'application attempted external requests');
    assert.deepEqual(errors,[],'browser console/page errors');
    await writeFile('reports/chromium-errors.json',JSON.stringify({errors,external,viewportChecks:['1920x1080','1600x900','1366x768','1024x768','390x844']},null,2));
    const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const mobilePage=await mobile.newPage();const mobileErrors:string[]=[],mobileExternal:string[]=[];mobilePage.on('pageerror',e=>mobileErrors.push(e.message));mobilePage.on('console',m=>{if(m.type()==='error')mobileErrors.push(m.text());});mobilePage.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('http://localhost:'))mobileExternal.push(r.url());});
    await mobilePage.goto(base,{waitUntil:'networkidle'});await mobilePage.screenshot({path:`${captures}/04-mobile-390x844.png`,fullPage:true});await mobilePage.locator('#view').selectOption('altitude');const map=await mobilePage.locator('#raster-view').boundingBox();assert.ok(map);await mobilePage.touchscreen.tap(map.x+map.width*.3,map.y+map.height*.4);await mobilePage.touchscreen.tap(map.x+map.width*.7,map.y+map.height*.6);await mobilePage.screenshot({path:`${captures}/05-touch-profile-390x844.png`,fullPage:true});
    await mobilePage.locator('#view').selectOption('3d');const canvas=await mobilePage.locator('[data-testid="terrain-webgl"]').boundingBox();assert.ok(canvas);await mobilePage.touchscreen.tap(canvas.x+canvas.width*.5,canvas.y+canvas.height*.5);await mobilePage.screenshot({path:`${captures}/06-mobile-3d-390x844.png`,fullPage:true});assert.deepEqual(mobileErrors,[]);assert.deepEqual(mobileExternal,[]);await mobile.close();
  }finally{await context.close();await browser.close();}
});

async function importFile(page:Page,name:string,buffer:string|Uint8Array,mimeType:string){
  await page.locator('#file-input').setInputFiles({name,mimeType,buffer:typeof buffer==='string'?Buffer.from(buffer):Buffer.from(buffer)});
}

async function waitForDocument(page:Page,name:string){await page.waitForFunction((n)=>document.querySelector('#document-name')?.textContent===n,name,{timeout:10_000});}

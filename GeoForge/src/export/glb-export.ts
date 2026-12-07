import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import type { ElevationGrid } from '../core/elevation-grid.ts';
import { buildTerrainMesh } from '../mesh/terrain-mesh.ts';
import { createTerrainMetadata } from './terrain-metadata.ts';

export async function exportTerrainGlb(grid: ElevationGrid, exportInfo: Record<string, unknown> = {}): Promise<ArrayBuffer> {
  const data=buildTerrainMesh(grid,1);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
  geometry.setAttribute('normal',new THREE.BufferAttribute(data.normals,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(data.uvs,2));
  geometry.setIndex(new THREE.BufferAttribute(data.indices,1));
  geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#829a70',roughness:0.9}));
  mesh.name='GeoForge terrain mesh';
  const scene=new THREE.Scene();scene.name='GeoForge terrain';scene.add(mesh);
  scene.userData={geoforge:createTerrainMetadata(grid,{format:'GLB 2.0',heightSource:'physical source elevations; display exaggeration excluded',coordinateFrame:'local east/up/north',...exportInfo})};
  const exporter=new GLTFExporter();
  try{
    const result=await exporter.parseAsync(scene,{binary:true,onlyVisible:true,trs:false});
    if(!(result instanceof ArrayBuffer))throw new TypeError('GLTFExporter did not return a binary GLB.');
    return result;
  }finally{geometry.dispose();mesh.material.dispose();}
}

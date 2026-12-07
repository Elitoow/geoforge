import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildTerrainMesh } from '../mesh/terrain-mesh.ts';
import type { ElevationGrid } from '../core/elevation-grid.ts';
import { computeStatistics } from '../core/elevation-grid.ts';

export class SceneRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 10_000_000);
  private controls: OrbitControls;
  private terrain: THREE.Mesh | null = null;
  private material = new THREE.MeshStandardMaterial({ color: '#829a70', roughness: 0.92, metalness: 0, wireframe: false, side: THREE.DoubleSide });
  private observer: ResizeObserver;
  private grid?: ElevationGrid;
  private exaggeration = 1;
  private directional = new THREE.DirectionalLight('#fff1d1', 2.2);

  constructor(private host: HTMLDivElement) {
    this.scene.background = new THREE.Color('#1b211f');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.setAttribute('aria-label', 'Interactive three-dimensional terrain preview');
    this.renderer.domElement.dataset.testid = 'terrain-webgl';
    host.append(this.renderer.domElement);
    this.scene.add(new THREE.HemisphereLight('#dce5dd', '#343e35', 1.15));
    this.directional.position.set(-250, 450, 250);
    this.scene.add(this.directional);
    this.camera.position.set(180, 220, 240);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => { this.controls.update(); this.renderer.render(this.scene, this.camera); });
  }

  setTerrain(grid: ElevationGrid, exaggeration = this.exaggeration, wireframe = false): void {
    this.grid = grid;
    this.exaggeration = exaggeration;
    const data = buildTerrainMesh(grid, exaggeration);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();
    this.material.wireframe = wireframe;
    if (this.terrain) { this.terrain.geometry.dispose(); this.terrain.geometry = geometry; }
    else { this.terrain = new THREE.Mesh(geometry, this.material); this.scene.add(this.terrain); }
    this.resetCamera();
  }

  setDisplay(exaggeration: number, wireframe: boolean): void {
    if (!this.grid) return;
    this.material.wireframe = wireframe;
    if (exaggeration !== this.exaggeration) this.setTerrain(this.grid, exaggeration, wireframe);
  }

  setLightIntensity(value: number): void { this.directional.intensity = value; }

  resetCamera(): void {
    if (!this.grid) return;
    const center = new THREE.Vector3((this.grid.width - 1) * this.grid.spacingX / 2, computeStatistics(this.grid).mean * this.exaggeration, -(this.grid.height - 1) * this.grid.spacingY / 2);
    this.controls.target.copy(center);
    const span = Math.max(this.grid.width * this.grid.spacingX, this.grid.height * this.grid.spacingY);
    this.camera.position.set(center.x + span * 0.8, center.y + span * 1.1, center.z + span * 1.3);
    this.camera.near = Math.max(0.01, span / 5000); this.camera.far = Math.max(1000, span * 20); this.camera.updateProjectionMatrix(); this.controls.update();
  }

  dispose(): void { this.observer.disconnect(); this.renderer.setAnimationLoop(null); this.terrain?.geometry.dispose(); this.material.dispose(); this.renderer.dispose(); }

  private resize(): void {
    const width = Math.max(1, this.host.clientWidth), height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false); this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
  }
}

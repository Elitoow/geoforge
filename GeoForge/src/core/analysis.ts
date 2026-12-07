import type { ElevationGrid } from './elevation-grid.ts';

export interface TerrainDerivatives {
  /** Gradient magnitude as degrees from horizontal; NoData samples are NaN. */
  slopeDegrees: Float64Array;
  /** Downhill azimuth clockwise from north in [0,360); flat/invalid samples are NaN. */
  aspectDegrees: Float64Array;
}

function derivatives(grid: ElevationGrid, x: number, y: number): { east: number; north: number } | null {
  const center = y * grid.width + x;
  if (!grid.validMask[center]) return null;
  const loX = x > 0 ? x - 1 : x, hiX = x + 1 < grid.width ? x + 1 : x;
  const loY = y > 0 ? y - 1 : y, hiY = y + 1 < grid.height ? y + 1 : y;
  const left = loY * grid.width + loX, right = loY * grid.width + hiX;
  const top = loY * grid.width + x, bottom = hiY * grid.width + x;
  const gx = grid.validMask[left] && grid.validMask[right]
    ? (grid.values[right]! - grid.values[left]!) / ((hiX - loX) * grid.spacingX)
    : null;
  const gn = grid.validMask[top] && grid.validMask[bottom]
    ? (grid.values[top]! - grid.values[bottom]!) / ((hiY - loY) * grid.spacingY)
    : null;
  if (gx === null || gn === null) return null;
  return { east: gx, north: gn };
}

export function computeSlopeAspect(grid: ElevationGrid): TerrainDerivatives {
  if (grid.spacingUnit !== 'm' || grid.verticalUnit !== 'm') throw new TypeError('Slope in degrees requires both horizontal spacing and elevation in metres.');
  const slopeDegrees = new Float64Array(grid.width * grid.height).fill(Number.NaN);
  const aspectDegrees = new Float64Array(grid.width * grid.height).fill(Number.NaN);
  for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
    const gradient = derivatives(grid, x, y);
    const i = y * grid.width + x;
    if (!gradient) continue;
    const { east, north } = gradient;
    const magnitude = Math.hypot(east, north);
    slopeDegrees[i] = Math.atan(magnitude) * 180 / Math.PI;
    if (magnitude > 1e-12) {
      const azimuth = Math.atan2(-east, -north) * 180 / Math.PI;
      aspectDegrees[i] = (azimuth + 360) % 360;
    }
  }
  return { slopeDegrees, aspectDegrees };
}

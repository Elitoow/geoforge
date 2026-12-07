import { sampleBilinear, type ElevationGrid } from './elevation-grid.ts';
import { computeSlopeAspect } from './analysis.ts';

type RGB = readonly [number, number, number];
const ALT_STOPS: Array<[number, RGB]> = [[0,[28,73,55]],[0.35,[119,145,81]],[0.7,[190,164,112]],[1,[245,242,224]]];
const SLOPE_STOPS: Array<[number, RGB]> = [[0,[43,122,83]],[0.25,[197,193,103]],[0.55,[226,137,67]],[1,[146,54,45]]];

function colorRamp(t: number, stops: Array<[number, RGB]>): RGB {
  const value = Math.max(0, Math.min(1, t));
  for (let i = 1; i < stops.length; i++) if (value <= stops[i]![0]) {
    const [a, ca] = stops[i - 1]!, [b, cb] = stops[i]!;
    const u = (value - a) / (b - a);
    return [0,1,2].map(k => Math.round(ca[k]! + (cb[k]! - ca[k]!) * u)) as unknown as RGB;
  }
  return stops.at(-1)![1];
}

function rgbaMap(grid: ElevationGrid, values: ArrayLike<number>, min: number, max: number, stops: Array<[number, RGB]>, scale: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(grid.width * grid.height * 4);
  for (let i = 0; i < grid.values.length; i++) {
    const rgba = i * 4;
    if (!grid.validMask[i] || !Number.isFinite(values[i])) { out.set([95, 99, 94, 255], rgba); continue; }
    const t = max === min ? 0.5 : (values[i]! - min) / (max - min);
    const c = colorRamp(t * scale, stops);
    out.set([c[0], c[1], c[2], 255], rgba);
  }
  return out;
}

export function createAltitudeMap(grid: ElevationGrid): Uint8ClampedArray {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < grid.values.length; i++) if (grid.validMask[i]) { min = Math.min(min, grid.values[i]!); max = Math.max(max, grid.values[i]!); }
  if (!Number.isFinite(min)) throw new RangeError('Grid contains no valid samples.');
  return rgbaMap(grid, grid.values, min, max, ALT_STOPS, 1);
}

export function createSlopeMap(grid: ElevationGrid, maxSlopeDegrees = 60): Uint8ClampedArray {
  if (!Number.isFinite(maxSlopeDegrees) || maxSlopeDegrees <= 0 || maxSlopeDegrees > 90) throw new RangeError('Slope map maximum must be within (0, 90].');
  if (grid.spacingUnit !== 'm' || grid.verticalUnit !== 'm') throw new TypeError('Slope map requires horizontal spacing and elevation units both declared in metres.');
  const { slopeDegrees } = computeSlopeAspect(grid);
  return rgbaMap(grid, slopeDegrees, 0, maxSlopeDegrees, SLOPE_STOPS, 1);
}

export interface ProfilePoint { column: number; row: number }
export interface ProfileSample extends ProfilePoint { distanceMeters: number; elevation: number | null }
export interface TerrainProfile { samples: ProfileSample[]; distance: number; distanceUnit: string | null }

export function sampleProfile(grid: ElevationGrid, start: ProfilePoint, end: ProfilePoint, count = Math.max(grid.width, grid.height)): TerrainProfile {
  if (!Number.isSafeInteger(count) || count < 2 || count > 100_000) throw new RangeError('Profile sample count must be an integer from 2 to 100,000.');
  const dx = end.column - start.column, dy = end.row - start.row;
  const distance = Math.hypot(dx * grid.spacingX, dy * grid.spacingY);
  const samples: ProfileSample[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), column = start.column + dx * t, row = start.row + dy * t;
    samples.push({ column, row, distanceMeters: distance * t, elevation: sampleBilinear(grid, column, row) });
  }
  return { samples, distance, distanceUnit: grid.spacingUnit };
}

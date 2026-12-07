export interface GridOrigin {
  easting: number;
  northing: number;
}

export interface ElevationGridInput {
  width: number;
  height: number;
  values: ArrayLike<number>;
  spacingX: number;
  spacingY: number;
  spacingUnit?: string | null;
  origin?: GridOrigin;
  /** Meaning of origin: first sample center, outer top-left pixel corner, or unknown. */
  originAnchor?: 'sample' | 'outer-corner' | 'unknown';
  crs?: string;
  noData?: number | null;
  validMask?: ArrayLike<number | boolean>;
  verticalLabel?: string | null;
  verticalUnit?: string | null;
  sampleType?: string;
  metadata?: Record<string, unknown>;
  source?: { name?: string; format?: string };
}

export interface ElevationGrid {
  readonly width: number;
  readonly height: number;
  readonly values: Float64Array;
  readonly spacingX: number;
  readonly spacingY: number;
  readonly spacingUnit: string | null;
  readonly origin: GridOrigin | null;
  readonly originAnchor: 'sample' | 'outer-corner' | 'unknown';
  readonly crs: string | null;
  readonly noData: number | null;
  readonly validMask: Uint8Array;
  readonly verticalLabel: string | null;
  readonly verticalUnit: string | null;
  readonly sampleType: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly source: Readonly<{ name?: string; format?: string }> | null;
}

export interface GridStatistics {
  count: number;
  min: number;
  max: number;
  mean: number;
  range: number;
}

export function createElevationGrid(input: ElevationGridInput): ElevationGrid {
  const { width, height, spacingX, spacingY } = input;
  const originAnchor=input.originAnchor??'sample';
  if(!['sample','outer-corner','unknown'].includes(originAnchor))throw new TypeError('Origin anchor must be sample, outer-corner, or unknown.');
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 2 || height < 2 || width * height > 1_048_576) {
    throw new RangeError('Grid dimensions must be integers from 2×2 up to 1,048,576 samples.');
  }
  if (!Number.isFinite(spacingX) || !Number.isFinite(spacingY) || spacingX <= 0 || spacingY <= 0) {
    throw new RangeError('Sample spacing must be finite and positive.');
  }
  const count = width * height;
  if (input.values.length !== count) throw new RangeError('Sample count does not match grid dimensions.');
  if (input.validMask && input.validMask.length !== count) throw new RangeError('Validity mask length does not match grid dimensions.');
  if (input.validMask) for (const v of Array.from(input.validMask)) if (!(v===0||v===1||v===false||v===true)) throw new TypeError('Validity mask entries must be boolean or 0/1.');
  if (input.origin && (!Number.isFinite(input.origin.easting) || !Number.isFinite(input.origin.northing))) {
    throw new RangeError('Grid origin must contain finite projected coordinates.');
  }
  const values = Float64Array.from(input.values);
  for (const value of values) if (!Number.isFinite(value)) throw new TypeError('Elevation samples must be finite.');
  const validMask = input.validMask ? Uint8Array.from(input.validMask, x => x ? 1 : 0) : new Uint8Array(count).fill(1);
  if(!input.validMask&&input.noData!==undefined&&input.noData!==null&&Number.isFinite(input.noData))for(let i=0;i<count;i++)if(values[i]===input.noData)validMask[i]=0;
  return Object.freeze({
    width, height, values, spacingX, spacingY,
    spacingUnit: input.spacingUnit ?? null,
    origin: input.origin ? Object.freeze({ ...input.origin }) : null,
    originAnchor,
    crs: input.crs ?? null,
    noData: input.noData ?? null,
    validMask,
    verticalLabel: input.verticalLabel ?? null,
    verticalUnit: input.verticalUnit ?? null,
    sampleType: input.sampleType ?? 'Float64',
    metadata: Object.freeze({ ...(input.metadata ?? {}) }),
    source: input.source ? Object.freeze({ ...input.source }) : null,
  });
}

/** Coordinates are floating sample-column/sample-row indices, with row 0 north. */
export function sampleBilinear(grid: ElevationGrid, column: number, row: number): number | null {
  if (!Number.isFinite(column) || !Number.isFinite(row) || column < 0 || row < 0 || column > grid.width - 1 || row > grid.height - 1) return null;
  const x0 = Math.floor(column), y0 = Math.floor(row);
  const x1 = Math.min(x0 + 1, grid.width - 1), y1 = Math.min(y0 + 1, grid.height - 1);
  const i00 = y0 * grid.width + x0, i10 = y0 * grid.width + x1;
  const i01 = y1 * grid.width + x0, i11 = y1 * grid.width + x1;
  const fx = column - x0, fy = row - y0;
  const weighted: Array<[number, number]> = [[i00,(1-fx)*(1-fy)],[i10,fx*(1-fy)],[i01,(1-fx)*fy],[i11,fx*fy]];
  let value=0;
  for(const [i,weight] of weighted)if(weight>0){if(!grid.validMask[i])return null;value+=grid.values[i]!*weight;}
  return value;
}

export function computeStatistics(grid: ElevationGrid): GridStatistics {
  let count = 0, min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i < grid.values.length; i++) if (grid.validMask[i]) {
    const v = grid.values[i]!;
    min = Math.min(min, v); max = Math.max(max, v); sum += v; count++;
  }
  if (!count) throw new RangeError('Grid contains no valid elevation samples.');
  return { count, min, max, mean: sum / count, range: max - min };
}

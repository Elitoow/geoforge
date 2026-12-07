import { decode } from 'fast-png';
import { createElevationGrid, type ElevationGrid, type GridOrigin } from '../core/elevation-grid.ts';

export interface PngHeightmapOptions {
  scale: number;
  offset: number;
  spacingX?: number;
  spacingY?: number;
  spacingUnit?: string;
  crs?: string;
  origin?: GridOrigin;
  noDataSample?: number;
  verticalLabel?: string;
  verticalUnit?: string;
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export function decodeHeightmapPng(bytes: Uint8Array, options: PngHeightmapOptions): ElevationGrid {
  if (bytes.byteLength > 32 * 1024 * 1024) throw new RangeError('PNG input exceeds 32 MiB.');
  if (bytes.length < 33 || !SIGNATURE.every((b, i) => bytes[i] === b)) throw new TypeError('Invalid PNG signature or truncated header.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.subarray(12, 16)) !== 'IHDR') throw new TypeError('PNG IHDR must be the first 13-byte chunk.');
  const width = view.getUint32(16), height = view.getUint32(20), depth = bytes[24]!, colorType = bytes[25]!, interlace = bytes[28]!;
  if (width < 2 || height < 2 || width > 1024 || height > 1024 || width * height > 1_048_576) throw new RangeError('PNG dimensions exceed supported 2–1024 sample bounds.');
  if ((depth !== 8 && depth !== 16) || colorType !== 0 || interlace !== 0) throw new TypeError('Only non-interlaced 8-bit or 16-bit grayscale PNG heightmaps are supported.');
  if (!Number.isFinite(options.scale) || options.scale === 0 || !Number.isFinite(options.offset)) throw new RangeError('PNG height scale must be finite and nonzero; offset must be finite.');
  const image = decode(bytes, { checkCrc: true });
  if (image.width !== width || image.height !== height || image.channels !== 1 || image.depth !== depth) throw new TypeError('PNG decoded format does not match the validated grayscale header.');
  const raw = image.data;
  const values = new Float64Array(raw.length);
  const validMask = new Uint8Array(raw.length).fill(1);
  for (let i = 0; i < raw.length; i++) {
    values[i] = raw[i]! * options.scale + options.offset;
    if (options.noDataSample !== undefined && raw[i] === options.noDataSample) validMask[i] = 0;
  }
  return createElevationGrid({ width, height, values, validMask, spacingX: options.spacingX ?? 1, spacingY: options.spacingY ?? 1, spacingUnit: options.spacingUnit,
    crs: options.crs, origin: options.origin, noData: options.noDataSample === undefined ? null : options.noDataSample * options.scale + options.offset,
    verticalLabel: options.verticalLabel, verticalUnit: options.verticalUnit, sampleType: `PNG grayscale ${depth}-bit`, source: { format: 'PNG heightmap' },
    metadata: { pngBitDepth: depth, pngColorType: colorType, rowOrder: 'top row is north' } });
}

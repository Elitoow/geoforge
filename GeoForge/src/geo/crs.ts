import proj4 from 'proj4';

export type SupportedHorizontalCrs = 'EPSG:4674' | 'EPSG:31982';
export interface Coordinate2D { x: number; y: number }

proj4.defs('EPSG:4674', '+proj=longlat +ellps=GRS80 +no_defs +type=crs');
proj4.defs('EPSG:31982', '+proj=utm +zone=22 +south +ellps=GRS80 +units=m +no_defs +type=crs');

export function projectHorizontal(point: Coordinate2D, sourceCrs: string, targetCrs: string): Coordinate2D {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new TypeError('Horizontal coordinates must be finite.');
  if (sourceCrs !== 'EPSG:4674' && sourceCrs !== 'EPSG:31982') throw new TypeError(`Unsupported source CRS: ${sourceCrs}.`);
  if (targetCrs !== 'EPSG:4674' && targetCrs !== 'EPSG:31982') throw new TypeError(`Unsupported target CRS: ${targetCrs}.`);
  if (sourceCrs === targetCrs) return { ...point };
  if (sourceCrs === 'EPSG:4674' && (point.x < -180 || point.x > 180 || point.y < -90 || point.y > 90)) throw new RangeError('EPSG:4674 longitude/latitude is out of range.');
  const result = proj4(sourceCrs, targetCrs, [point.x, point.y]);
  if (!Number.isFinite(result[0]) || !Number.isFinite(result[1])) throw new RangeError('Projection returned non-finite coordinates.');
  return { x: result[0], y: result[1] };
}

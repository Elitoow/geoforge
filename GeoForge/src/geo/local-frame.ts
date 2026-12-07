export interface ProjectedPoint {
  easting: number;
  northing: number;
  elevation: number;
  crs: string;
}
export interface LocalPoint { x: number; y: number; z: number }

function validate(point: ProjectedPoint, origin: ProjectedPoint, pointVerticalLabel: string, originVerticalLabel: string): void {
  if (![point.easting, point.northing, point.elevation, origin.easting, origin.northing, origin.elevation].every(Number.isFinite)) throw new TypeError('Coordinates and elevations must be finite.');
  if (!point.crs || point.crs !== origin.crs) throw new TypeError('Point and local origin must declare the same horizontal CRS.');
  if (pointVerticalLabel !== originVerticalLabel) throw new TypeError('Vertical labels differ; vertical datum conversion is unsupported.');
}

/** Subtracts a same-CRS projected origin in Float64 before render geometry conversion. */
export function projectedToLocal(point: ProjectedPoint, origin: ProjectedPoint, verticalLabel: string, originVerticalLabel = verticalLabel): LocalPoint {
  validate(point, origin, verticalLabel, originVerticalLabel);
  return { x: point.easting - origin.easting, y: point.elevation - origin.elevation, z: point.northing - origin.northing };
}

/** Restores coordinates in the original CRS; this is a translation, not reprojection. */
export function localToProjected(point: LocalPoint, origin: ProjectedPoint, verticalLabel: string, localVerticalLabel = verticalLabel): ProjectedPoint {
  if (![point.x, point.y, point.z].every(Number.isFinite)) throw new TypeError('Local coordinates must be finite.');
  if (verticalLabel !== localVerticalLabel) throw new TypeError('Vertical labels differ; vertical datum conversion is unsupported.');
  if (!origin.crs || ![origin.easting, origin.northing, origin.elevation].every(Number.isFinite)) throw new TypeError('Local origin must include finite coordinates and an explicit CRS.');
  return { easting: origin.easting + point.x, northing: origin.northing + point.z, elevation: origin.elevation + point.y, crs: origin.crs };
}

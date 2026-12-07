import { fromArrayBuffer } from 'geotiff';
import { createElevationGrid, type ElevationGrid } from '../core/elevation-grid.ts';

const MAX_BYTES = 32 * 1024 * 1024;
const MAX_SAMPLES = 1_048_576;

function numbers(value: unknown): number[] | null {
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return Array.from(value as ArrayLike<number>, Number);
  return null;
}

function arrayBufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function readGeoTiffElevation(bytes: Uint8Array | ArrayBuffer): Promise<ElevationGrid> {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (input.byteLength > MAX_BYTES) throw new RangeError('GeoTIFF input exceeds 32 MiB.');
  const tiff = await fromArrayBuffer(arrayBufferOf(input));
  const image = await tiff.getImage();
  const width = image.getWidth(), height = image.getHeight();
  if (width < 2 || height < 2 || width > 1024 || height > 1024 || width * height > MAX_SAMPLES) throw new RangeError('GeoTIFF dimensions exceed supported 2–1024 sample bounds.');
  const directory = image.getFileDirectory();
  const file = directory.toObject() as Record<string, unknown>;
  const samplesPerPixel = Number(file.SamplesPerPixel ?? 1);
  if (samplesPerPixel !== 1) throw new TypeError('Only single-band elevation GeoTIFFs are supported.');
  const bits = Number(Array.isArray(file.BitsPerSample) ? file.BitsPerSample[0] : file.BitsPerSample ?? 0);
  if (![8, 16, 32, 64].includes(bits)) throw new TypeError(`Unsupported GeoTIFF sample depth: ${bits}.`);
  const orientation = Number(Array.isArray(file.Orientation) ? file.Orientation[0] : file.Orientation ?? 1);
  if (orientation !== 1) throw new TypeError(`GeoTIFF orientation ${orientation} is unsupported; only top-left orientation is accepted.`);

  let spacingX = 1, spacingY = 1, origin: { easting: number; northing: number } | undefined;
  let georeference: Record<string, unknown> | null = null;
  const transform = numbers(file.ModelTransformation);
  const scale = numbers(file.ModelPixelScale);
  const tie = numbers(file.ModelTiepoint);
  if (transform) {
    if (transform.length < 16 || Math.abs(transform[1]!) > 1e-12 || Math.abs(transform[4]!) > 1e-12) throw new TypeError('Rotated or sheared GeoTIFF affine transforms are unsupported.');
    spacingX = Math.abs(transform[0]!); spacingY = Math.abs(transform[5]!);
    origin = { easting: transform[3]!, northing: transform[7]! };
    georeference = { kind: 'ModelTransformation', matrix: transform };
  } else if (scale && tie && scale.length >= 2 && tie.length >= 6) {
    spacingX = Math.abs(scale[0]!); spacingY = Math.abs(scale[1]!);
    origin = { easting: tie[3]! - tie[0]! * scale[0]!, northing: tie[4]! + tie[1]! * scale[1]! };
    georeference = { kind: 'ModelPixelScale+ModelTiepoint', scale, tiepoint: tie };
  }
  if (!(spacingX > 0 && spacingY > 0 && Number.isFinite(spacingX) && Number.isFinite(spacingY))) throw new TypeError('GeoTIFF affine transform has invalid pixel spacing.');
  if (origin && (!Number.isFinite(origin.easting) || !Number.isFinite(origin.northing))) throw new TypeError('GeoTIFF affine origin is not finite.');

  const raw = await image.readRasters({ samples: [0], interleave: true });
  if (!ArrayBuffer.isView(raw) || raw.length !== width * height) throw new TypeError('GeoTIFF decoder returned unexpected raster dimensions.');
  const rawNoData = image.getGDALNoData();
  const nanNoData=rawNoData!==null&&String(rawNoData).trim().toLowerCase()==='nan';
  const noData = rawNoData === null || nanNoData ? null : Number(rawNoData);
  if (noData !== null && !Number.isFinite(noData)) throw new TypeError('GeoTIFF GDAL_NODATA value is not numeric.');
  const values = new Float64Array(raw.length), validMask = new Uint8Array(raw.length).fill(1);
  for(let i=0;i<raw.length;i++){
    const value=Number((raw as ArrayLike<number>)[i]);
    if(!Number.isFinite(value)){
      if(nanNoData&&Number.isNaN(value)){values[i]=0;validMask[i]=0;continue;}
      throw new TypeError('GeoTIFF contains non-finite elevation samples that are not declared NoData.');
    }
    values[i]=value;if(noData!==null&&value===noData)validMask[i]=0;
  }
  const geoKeys = image.getGeoKeys() ?? {};
  const rasterTypeCode=Number(geoKeys.GTRasterTypeGeoKey??0);
  const pixelInterpretation=rasterTypeCode===1?'PixelIsArea':rasterTypeCode===2?'PixelIsPoint':'Unknown';
  const originAnchor: 'sample'|'outer-corner'|'unknown'=rasterTypeCode===1?'outer-corner':rasterTypeCode===2?'sample':'unknown';
  const projectedCode = Number(geoKeys.ProjectedCSTypeGeoKey ?? 0);
  const geographicCode = Number(geoKeys.GeographicTypeGeoKey ?? 0);
  const crs = projectedCode > 0 ? `EPSG:${projectedCode}` : geographicCode > 0 ? `EPSG:${geographicCode}` : null;
  const verticalUnitCode=Number(geoKeys.VerticalUnitsGeoKey??0);
  const verticalUnit=verticalUnitCode===9001?'m':verticalUnitCode===9002?'ft':verticalUnitCode===9003?'us_survey_ft':verticalUnitCode?`geokey_${verticalUnitCode}`:null;
  const spacingUnit=projectedCode===31982?'m':geographicCode>0?'degree':null;
  const sampleFormat = Number(Array.isArray(file.SampleFormat) ? file.SampleFormat[0] : file.SampleFormat ?? 1);
  const metadata = {
    rowOrder: 'top row is north', rasterType: geoKeys.GTRasterTypeGeoKey ?? null, pixelInterpretation, sourceNoDataOriginal: rawNoData,
    geoKeys, georeference,
    warnings: georeference ? [] : ['GeoTIFF has no usable affine georeferencing.'],
    fileDirectory: {
      bitsPerSample: bits, sampleFormat, compression: file.Compression ?? null,
      photometricInterpretation: file.PhotometricInterpretation ?? null,
      orientation, modelPixelScale: scale, modelTiepoint: tie, modelTransformation: transform,
    },
  };
  return createElevationGrid({ width, height, values, validMask, spacingX, spacingY, spacingUnit, verticalUnit, origin, originAnchor, crs: crs ?? undefined, noData,
    sampleType: `GeoTIFF ${bits}-bit format ${sampleFormat}`, source: { format: 'GeoTIFF' }, metadata });
}

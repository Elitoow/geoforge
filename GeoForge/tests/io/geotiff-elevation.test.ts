import test from 'node:test';
import assert from 'node:assert/strict';
import { writeArrayBuffer } from 'geotiff';
import { readGeoTiffElevation } from '../../src/io/geotiff-elevation.ts';

const fixture = (values: Uint8Array, extra: Record<string, unknown> = {}) => writeArrayBuffer(values, {
  width: 3, height: 2, BitsPerSample: [8], SampleFormat: [1], SamplesPerPixel: 1,
  PhotometricInterpretation: 1, Orientation: 1, ...extra,
});

test('GeoTIFF import preserves north-first asymmetric rows, projected origin, resolution, and GeoKeys', async () => {
  const bytes = fixture(new Uint8Array([10, 20, 30, 40, 50, 60]), {
    ModelPixelScale: [10, 20, 0], ModelTiepoint: [0, 0, 0, 320000, 7410000, 0],
    GTModelTypeGeoKey: 1, ProjectedCSTypeGeoKey: 31982, GTRasterTypeGeoKey: 1,
  });
  const grid = await readGeoTiffElevation(bytes);
  assert.deepEqual(Array.from(grid.values), [10, 20, 30, 40, 50, 60]);
  assert.equal(grid.spacingX, 10);
  assert.equal(grid.spacingY, 20);
  assert.equal(grid.origin?.easting, 320000);
  assert.equal(grid.originAnchor, 'outer-corner');
  assert.deepEqual(grid.metadata.pixelInterpretation, 'PixelIsArea');
  assert.equal(grid.crs, 'EPSG:31982');
  assert.equal(grid.metadata.rowOrder, 'top row is north');
});

test('GeoTIFF PixelIsPoint retains a sample-center origin without half-pixel shift', async()=>{
  const grid=await readGeoTiffElevation(fixture(new Uint8Array([1,2,3,4,5,6]),{ModelPixelScale:[2,4,0],ModelTiepoint:[0,0,0,50,80,0],GTModelTypeGeoKey:1,ProjectedCSTypeGeoKey:31982,GTRasterTypeGeoKey:2}));
  assert.equal(grid.originAnchor,'sample');
  assert.deepEqual(grid.origin,{easting:50,northing:80});
});

test('GeoTIFF NoData mask preserves a valid zero sample', async () => {
  const grid = await readGeoTiffElevation(fixture(new Uint8Array([0, 255, 2, 3, 4, 5]), { GDAL_NODATA: '255' }));
  assert.equal(grid.validMask[0], 1);
  assert.equal(grid.validMask[1], 0);
  assert.equal(grid.values[0], 0);
});

test('GeoTIFF rejects invalid input and unsupported multi-band data', async () => {
  await assert.rejects(readGeoTiffElevation(new Uint8Array([1, 2, 3, 4])));
  const multibandData = new Uint8Array(12) as Uint8Array & { width: number; height: number };
  multibandData.width = 3; multibandData.height = 2;
  const multiband = writeArrayBuffer(multibandData, { width: 3, height: 2, BitsPerSample: [8, 8], SamplesPerPixel: 2, PhotometricInterpretation: 2 });
  await assert.rejects(readGeoTiffElevation(multiband));
  await assert.rejects(readGeoTiffElevation(fixture(new Uint8Array([1,2,3,4,5,6]), { Orientation: 4 })));
});

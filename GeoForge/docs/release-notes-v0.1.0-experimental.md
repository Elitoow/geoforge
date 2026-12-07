# GeoForge v0.1.0-experimental — Release notes draft

GeoForge is a browser-based terrain generation, elevation processing and geospatial inspection toolkit for game development. It is an experimental candidate prepared for local, client-side use.

## Included

- Synthetic flat, ramp, hills, valley, mountains and NoData grids.
- Local import of GeoForge JSON grids, non-interlaced grayscale PNG 8/16-bit, and the documented single-band GeoTIFF subset.
- 2D altitude/slope views, 3D terrain preview, contours, point inspection and an interactive elevation profile.
- Crop and bilinear/nearest resampling with explicit before/after statistics.
- Regular tile creation and local ZIP export with spatial manifest.
- GLB terrain mesh, quantized 16-bit PNG, metadata JSON and profile CSV exports.
- Optional nearest-sample mesh strides 2/4/8. Decimation can omit local peaks and depressions.
- English and Brazilian Portuguese documentation; runtime third-party license texts and notices in the static distribution.

## Limitations

- Raster reprojection, horizontal datum conversion and vertical datum conversion are not implemented.
- GeoTIFF support is limited; it is not a general GIS reader.
- PNG16 output is quantized and requires companion metadata for elevation interpretation.
- No automatic mesh simplification, LOD generation, or validated Unity/Unreal/Blender integration is claimed.
- Browser/device support and performance beyond tested Chromium environments are not certified.

This is a draft for the private release candidate. GeoForge-owned code remains unlicensed for public redistribution until the owner authorizes a license and it is included in the release tree.

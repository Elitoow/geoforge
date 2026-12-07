# Supported formats and interpretation

This document describes the experimental browser candidate. It does not claim full compliance with every JSON, PNG, TIFF, or glTF feature.

## Inputs

- **GeoForge JSON grid:** rectangular numeric samples, optional validity/NoData mask, spacing, optional CRS and origin. Origin anchor is explicit when known; an unspecified anchor remains unknown.
- **PNG:** non-interlaced, grayscale, 8-bit or 16-bit, one channel. PNG contains no implicit CRS or elevation scale. The importer uses the stored channel values as elevations unless the application controls specify otherwise.
- **GeoTIFF:** single band, top-left row order, supported 8/16/32/64-bit sample encodings, unrotated affine transform, at most 1,024 × 1,024 samples and 32 MiB. Multi-band, rotated/sheared and unsupported encodings are rejected.

All imports are local browser file selections. The application does not send file bytes to a remote service.

## Outputs

- **GLB / glTF 2.0 binary:** terrain triangle mesh with positions, normals, UVs, indices and GeoForge metadata. GLB export uses local East/Up/North coordinates and physical elevation values; preview exaggeration is excluded. Stride 1 retains every selected grid sample. Strides 2/4/8 use nearest-sample decimation and may omit local highs and lows.
- **16-bit grayscale PNG:** linear remapping of valid elevations into codes 1–65,535, reserving 0 for NoData. The app reports quantization step and maximum half-step error. This is quantized, not a lossless Float64 encoding.
- **Metadata JSON:** source and raster interpretation, bounds, units and export processing notes; unknown values stay unknown.
- **Profile CSV:** sampled profile and explicit unit columns.
- **Tile ZIP:** per-tile GLBs and JSON manifest. Neighboring tiles share one sample row/column so positions and elevations coincide; independently calculated lighting normals can differ.

The Khronos glTF Validator is used for tested GLB outputs. This does not constitute complete glTF feature support or certification of arbitrary imported glTF files.

## Geographic interpretation

Raster projection is not implemented. EPSG:4674 ↔ EPSG:31982 conversion applies to supported point coordinates only. Local translation is a separate operation. Horizontal datum shifts and vertical datum conversions are not implemented. Vertical exaggeration affects the preview only.

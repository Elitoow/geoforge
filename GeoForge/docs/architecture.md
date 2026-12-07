# GeoForge architecture

## Overview

GeoForge is a browser-based TypeScript application that inspects elevation rasters, generates terrain meshes, and exports local assets. It uses Vite, Three.js, and pinned raster/geospatial packages. All examples are synthetic; selected files are processed locally in the browser. No project-owned public license is granted in this pre-publication candidate.

## Modules

- `src/core`: elevation grid, analysis, sample-center/outer-corner spatial bounds, crop, resampling, resource estimates, and marching-squares contour segments.
- `src/io`: strict JSON, direct 8/16-bit grayscale PNG decoding, and constrained GeoTIFF reading. Importers preserve unknown metadata as unknown.
- `src/geo`: horizontal coordinate conversion and local-origin translation as separate APIs; no vertical datum operation or raster reprojection.
- `src/mesh` and `src/render`: local East/Up/North mesh coordinates, top-down altitude/slope layers, profile and Three.js view. Preview exaggeration is never used in exports.
- `src/export`: full GLB, 16-bit PNG plus quantization record, terrain metadata, profile CSV, and tile GLB archive plus JSON manifest.
- `src/app`: local browser UI and controller.

## Raster coordinate semantics

Grid row zero is north and subsequent rows progress south. `origin` stores the original affine tie point or explicit JSON origin; `originAnchor` declares whether it references the first sample center, outer top-left pixel corner, or is unknown. GeoTIFF `GTRasterTypeGeoKey` PixelIsArea maps to an outer-corner anchor and PixelIsPoint maps to sample. Missing keys remain unknown. JSON with an origin and no explicit `originAnchor` also remains unknown. This metadata is not silently rewritten.

Spatial output reports both sample-center bounds and pixel coverage bounds when derivable. A PixelIsArea mesh offsets the first vertex by half a cell from the outer corner; a PixelIsPoint mesh starts at the sample origin. Projection, local translation, horizontal datum conversion, vertical datum conversion, resampling and display exaggeration have separate implementation status.

## Processing methods

- Crop bounds are inclusive integer sample indices. Values and validity mask are copied exactly; the affine origin shifts by the first included sample/pixel offset.
- Bilinear resampling is the default for continuous elevation; nearest-neighbor can be selected. PixelIsArea resampling maps target centers within unchanged outer coverage. NoData propagates rather than being interpolated into valid elevation. Metadata records method and dimensions and declares no new measured detail.
- Crop/resample exposes before/after valid counts and elevation extrema. GLB export can sample every 1st/2nd/4th/8th raster sample by nearest neighbor, preserves endpoint coverage, and records original dimensions and stride in GLB metadata. This reduces vertices; it can omit local extrema and creates no additional detail.
- Tiling repeats one shared edge sample between neighbors. The JSON manifest includes tile indices, source offsets, dimensions, origin, sample bounds, coverage bounds, CRS, spacing and units. GLBs use per-tile local coordinates and retain geospatial origin metadata. Edge positions/elevations are tested numerically; normals are not guaranteed continuous because each tile mesh derives lighting independently.
- Contours use marching squares and omit any cell with a NoData corner. Maximum contour levels and output segments are bounded.

## Limits and deployment preparation

Input: 32 MiB, maximum 1,024×1,024 samples. GeoTIFF: one band, top-left, supported sample formats and unrotated affine transform. Tile count: 256; tile GLB archive: 512 MiB and 1.2 million total tile samples including overlap. The approximate memory indicator uses 128 bytes/sample for CPU working arrays, not a process-memory ceiling. Processing is on the browser main thread; local benchmark results do not certify other devices.

Static `dist/` supports a `/geoforge/` base path. CI and a manual-only Pages workflow are prepared with immutable action commit pins and least-privilege job permissions, but were not run remotely; no repository or deployment was created. MIT remains unapproved.


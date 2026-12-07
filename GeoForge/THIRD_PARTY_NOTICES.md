# Third-party notices

The browser distribution includes these runtime packages and their transitive runtime dependencies. Upstream package metadata declares the SPDX licenses below. Corresponding available license texts and package-specific notices are included in `THIRD_PARTY_LICENSES/` and `dist/THIRD_PARTY_LICENSES/`.

| Package | Version | Declared license |
|---|---:|---|
| fast-png | 8.0.0 | MIT |
| fflate | 0.8.3 | MIT |
| iobuffer | 6.0.1 | MIT |
| geotiff | 3.0.5 | MIT |
| @petamoriken/float16 | 3.9.3 | MIT |
| lerc | 3.0.0 | Apache-2.0 |
| pako | 2.2.0 | MIT AND Zlib |
| parse-headers | 2.0.6 | MIT |
| quick-lru | 6.1.2 | MIT |
| web-worker | 1.5.0 | Apache-2.0 |
| xml-utils | 1.10.2 | CC0-1.0 |
| zstddec | 0.2.0 | MIT AND BSD-3-Clause |
| proj4 | 2.23.0 | MIT |
| mgrs | 1.0.0 | MIT |
| wkt-parser | 1.9.0 | MIT |
| three | 0.187.0 | MIT |

`lerc@3.0.0` and `parse-headers@2.0.6` do not include separate license text files in their package tarballs. The distribution records the declared SPDX identifier, upstream attribution/link, and a license text from another installed dependency under the same SPDX license for `lerc`. No third-party license is replaced or relicensed by GeoForge.

The lockfile contains 118 pinned package instances across runtime and development toolchains. The release candidate excludes `node_modules`; development-only packages are not bundled into the browser runtime. `node_modules` is excluded; development-only packages are not included in the browser runtime.

GeoForge-owned code is licensed under the MIT License in `LICENSE`. This grant applies only to GeoForge-owned code and does not alter any third-party license or notice.

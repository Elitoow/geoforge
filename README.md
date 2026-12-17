# GeoForge — Offline Terrain Generation, Elevation Processing & Geospatial Inspection

> **Status:** `v0.1.0-experimental` — Browser-based, local-first terrain workbench for game development and geospatial QA.  
> All elevation grids, GeoTIFF rasters, and meshes are processed **100% locally in the browser** — imported files are never uploaded.

![GeoForge 3D Terrain Lab Interface](assets/geoforge-ui-main.png)

---

## What GeoForge Does & How It Works

GeoForge converts raw elevation data (synthetic presets, JSON grids, grayscale PNG heightmaps, or single-band GeoTIFF rasters) into inspectable 3D terrain meshes, contour/slope maps, and game-ready exports through a deterministic browser pipeline:

```text
Input (Synthetic Preset / JSON / 8-16 bit PNG / Single-band GeoTIFF)
  │
  ▼  1. Parse & Bounds Audit (up to 32 MiB, max 1024×1024 samples)
     ├─ Dimensions, bit depth, row order, NoData sentinel, valid sample count
     └─ Distinct origin semantics: PixelIsArea vs. PixelIsPoint (never conflated)
  │
  ▼  2. Spatial & Grid Operations (browser-side)
     ├─ Horizontal CRS transform: EPSG:4674 ↔ EPSG:31982 (separate from local shift)
     ├─ Inclusive index crop with before/after statistics
     └─ Nearest-neighbor or bilinear resampling + configurable mesh stride (1/2/4/8)
  │
  ▼  3. 3D Inspection & Multi-Format Export
     ├─ Interactive Three.js relief, slope map, marching-squares contours, profile sampling
     └─ Exports: Full Terrain GLB · Tile Grid ZIP (per-tile GLBs + spatial manifest) · 16-bit PNG · Metadata JSON · Profile CSV
```

### Real TOPODATA Relief Example (CC BY 4.0)
Below is a derived relief sample from a `512×512` (`30 m`) INPE TOPODATA elevation tile (with `EGM96` vertical values preserved unchanged):

![GeoForge TOPODATA Derived Relief](assets/topodata-relief.png)

---

## Key Geospatial Integrity Rules

- **Strict separation of concepts:** Reprojection, local translation, horizontal datum transformation, vertical datum conversion, and visual vertical exaggeration are kept explicitly separate.
- **No fabricated precision:** An unspecified JSON pixel anchor stays `unknown`; `PixelIsArea` mesh vertices are placed at sample centers half a cell inside the recorded outer corner; resampling interpolates existing samples without inventing topographic detail.
- **License & provenance:** GeoForge-owned code under `GeoForge/` is MIT-licensed; third-party notices and full dependency licenses are bundled in `GeoForge/THIRD_PARTY_NOTICES.md` and `GeoForge/THIRD_PARTY_LICENSES/`.

---

## Running Locally & Tests

Requires **Node.js 22+** and `npm`:

```powershell
cd GeoForge
npm ci
npx playwright install chromium
npm run dev
```

Run unit, geospatial, and browser tests:

```powershell
cd GeoForge
npm test
npm run build
```

See [`GeoForge/README.md`](GeoForge/README.md) and [`GeoForge/docs/`](GeoForge/docs/) for full format specifications (`formats-supported.md`, `architecture.md`).

---

## Project History

- **Public release:** repository created 2026-12-07.
- **Lineage:** An earlier private predecessor (PAVI Geo) exists; continuity and original dates are not verified.
- **Last verified push:** 2026-12-16. Status: experimental.
- **Development and AI assistance:** Most code was generated with AI coding assistants (including Codex, ChatGPT and Claude) under the owner's direction; some parts were written by the owner. Line-by-line authorship is not claimed. Owner's contribution: requirements, technical direction, domain knowledge, testing, quality evaluation, integration and decisions.
- **Limits:** Experimental; limitations and negative results are kept in the docs.

## Em Português

**GeoForge** é uma bancada experimental offline (100% no navegador, sem envio de arquivos para servidores) para geração de terrenos, processamento de elevação e inspeção geoespacial voltada ao desenvolvimento de jogos e QA de dados.

- **Entradas suportadas:** presets sintéticos determinísticos (plano, rampa, colinas, vale, montanhas, NoData), grades JSON, PNG grayscale 8/16 bits e subconjunto documentado de GeoTIFF (banda única, até `32 MiB` / `1.024 × 1.024` amostras).
- **Análise e processamento:** diagnóstico de CRS (`EPSG:4674 ↔ EPSG:31982`), distinção explícita entre `PixelIsArea` e `PixelIsPoint`, mapas de altitude e inclinação, curvas de nível, recorte por índices, reamostragem bilinear/vizinho mais próximo e divisão em *tiles*.
- **Exportação:** malha 3D `.glb` completa, pacote `.zip` de *tiles* com manifesto espacial, PNG 16-bit, JSON de metadados e CSV de perfil.

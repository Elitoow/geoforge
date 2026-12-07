# GeoForge 03-F.03

**Private experimental candidate — offline terrain generation, elevation processing and geospatial inspection.** GeoForge processes local JSON, grayscale PNG and a supported single-band GeoTIFF subset in the browser. Demonstrations and fixtures are synthetic. Imported files are not uploaded.

The project is not published, and no public license has been applied to GeoForge-owned code. Third-party notices remain in the distribution.

## Run locally

Requires Node.js 26 and npm. From this directory:

```powershell
npm ci
npx playwright install chromium
npm run dev
```

Open the loopback URL printed by Vite. The development server binds to `127.0.0.1`. On Windows, use `start-geoforge.bat`.

To run tests, keep the local server running in another terminal, then run `npm test`. Type-check and build with `npm run build`; production subpath builds use `GEOFORGE_BASE=/geoforge/`. The optional local benchmark is `npm run benchmark`.

## Capabilities

- Deterministic synthetic flat, ramp, hills, valley, mountains and NoData examples.
- JSON grids, non-interlaced grayscale PNG 8/16-bit, and a single-band GeoTIFF subset.
- Diagnostics for dimensions, bit depth, spacing, CRS, origin semantics, sample and coverage bounds, NoData, valid sample counts, elevation range and available source metadata.
- EPSG:4674 ↔ EPSG:31982 horizontal projection and a separate same-CRS local translation operation.
- Altitude and slope views, marching-squares contours, point inspection, NoData display, profile sampling and vertical exaggeration limited to visualization.
- Inclusive sample-index crop with before/after statistics, bilinear or nearest-neighbor resampling, regular terrain tiles, tile-grid preview and a ZIP of per-tile GLBs with a spatial manifest.
- Configurable GLB mesh sampling (strides 1/2/4/8) using nearest samples. Endpoints are retained; decimation can omit local peaks and does not generate detail.
- Full terrain GLB, 16-bit grayscale PNG, metadata JSON and profile CSV exports.

## Geospatial rules and limits

Reprojection, local translation, horizontal datum transformation, vertical datum conversion and display exaggeration are distinct concepts. Raster reprojection and vertical datum conversion are not implemented. An unspecified JSON pixel anchor remains unknown; GeoTIFF `PixelIsArea` and `PixelIsPoint` are kept distinct. PNG has no implicit CRS or elevation scale. `PixelIsArea` mesh vertices are placed at pixel sample centers half a cell inside the recorded outer corner.

The parser accepts files up to 32 MiB and at most 1,024 × 1,024 samples. GeoTIFF accepts one band, top-left orientation, supported sample depths and unrotated affine grids. Resampling interpolates existing samples; it does not acquire real topographic detail. Tiles share one edge sample so positions and elevations match; independently computed lighting normals are not guaranteed continuous. Processing remains on the browser main thread; the approximate CPU working-array estimate excludes decoder, browser and GPU overhead.

See [architecture](docs/architecture.md), [supported formats](docs/formats-supported.md), [release notes](docs/release-notes-v0.1.0-experimental.md), and [third-party notices](THIRD_PARTY_NOTICES.md). This pre-publication candidate does not yet include a project `LICENSE`; the owner has not authorized public licensing.

---

# GeoForge 03-F.03 (Português)

**Candidata experimental privada — geração de terrenos, processamento de elevação e inspeção geoespacial offline.** GeoForge processa localmente JSON, PNG grayscale e o subconjunto documentado de GeoTIFF em banda única. Demonstrações e fixtures são sintéticas. Arquivos importados não são enviados a serviços externos.

O projeto não está publicado e o código próprio ainda não recebeu licença pública. Os avisos de terceiros são preservados na distribuição.

## Executar localmente

Requer Node.js 26 e npm. Neste diretório:

```powershell
npm ci
npx playwright install chromium
npm run dev
```

Abra o endereço loopback exibido pelo Vite. O servidor escuta em `127.0.0.1`. No Windows, também é possível iniciar com `start-geoforge.bat`.

Para executar os testes, mantenha o servidor local ativo em outro terminal e rode `npm test`. TypeScript e build: `npm run build`. Para compilar em `/geoforge/`, use `GEOFORGE_BASE=/geoforge/`. O benchmark local opcional é `npm run benchmark`.

## Funcionalidades

- Exemplos sintéticos determinísticos: plano, rampa, colinas, vale, montanhas e NoData.
- Importação de grades JSON, PNG grayscale não entrelaçado de 8/16 bits e subconjunto GeoTIFF em banda única.
- Diagnóstico de dimensões, bits, espaçamento, CRS, semântica da origem, bounds de amostras e cobertura, NoData, amostras válidas, faixa de elevação e metadados disponíveis.
- Projeção horizontal EPSG:4674 ↔ EPSG:31982, separada da translação local no mesmo CRS.
- Mapas de altitude e inclinação, curvas de nível, inspeção de pontos, exibição de NoData, perfil e exagero vertical somente visual.
- Recorte por índices inclusivos de amostras, reamostragem bilinear ou vizinho mais próximo, tiles regulares, prévia da grade e ZIP de GLBs com manifesto espacial.
- Amostragem configurável da malha GLB (passos 1/2/4/8) pelo vizinho mais próximo. Os extremos são mantidos; a redução pode omitir picos locais e não cria detalhe.
- Exportação GLB, PNG grayscale 16-bit, JSON de metadados e CSV de perfil.

## Regras e limites geográficos

Reprojeção, translação local, transformação de datum horizontal, conversão de datum vertical e exagero de visualização são operações distintas. Reprojeção raster e conversão de datum vertical não são implementadas. Se a âncora do pixel em JSON não estiver declarada, ela permanece desconhecida; `PixelIsArea` e `PixelIsPoint` do GeoTIFF não são confundidos. PNG não define CRS nem escala vertical implicitamente. Em `PixelIsArea`, os vértices da malha ficam nos centros das amostras, a meia célula do canto externo registrado.

Limites: 32 MiB por entrada e 1.024 × 1.024 amostras. GeoTIFF deve ter uma banda, orientação superior esquerda, profundidade suportada e affine sem rotação. Reamostragem interpola os dados existentes; não cria detalhe topográfico medido. Tiles repetem uma linha de amostras para coincidir posições e elevações nas bordas; continuidade das normais de iluminação entre malhas independentes não é garantida. O processamento permanece na thread principal; a estimativa aproximada de arrays CPU exclui decoder, navegador e GPU.

Consulte [arquitetura](docs/architecture.md), [formatos suportados](docs/formats-supported.md), [notas da versão](docs/release-notes-v0.1.0-experimental.md) e [avisos de terceiros](THIRD_PARTY_NOTICES.md). Esta candidata pré-publicação não inclui `LICENSE` do projeto: o proprietário ainda não autorizou o licenciamento público.

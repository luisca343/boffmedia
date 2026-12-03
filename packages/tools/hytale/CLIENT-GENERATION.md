# Hytale client seed viewer

Implemented 2026-10-16 for the locally installed stable 0.7.2, V1 `Hytale` / `Default` generator. The owner confirmed permission and no additional release conditions. Initial release is free and ad-free.

## What ships

`src/worldgen/evaluator.mjs` is a small, independent JavaScript interpreter of the seed-relevant Hytale rules, following the architecture of Deepslate and Boffmedia's Minecraft viewer. Deepslate itself is not a Hytale dependency, and its Minecraft algorithms are not substituted for Hytale algorithms.

- Exact V1 seed conversion, climate and unique-zone search, zone/biome selection, overview height interpolation, fluid overview masks, default spawn and unique temple placement.
- Java integer overflow, 64-bit hashing, RNG, float rounding, Hytale Simplex/OldSimplex and the active noise/cell/threshold operators required by this profile.
- A private build-time Java exporter resolves rule references and loader defaults. It exports seed-independent climate lookup tables, active rule graphs, landmark metadata and compact tree block stencils. No server JAR, full assets archive, NPCs, entities, models, textures or gameplay runtime are shipped.
- `seeds/worker.ts` evaluates locally through Comlink. The pool uses 1-4 workers, nearer-first tile scheduling, stable world-region locality with work stealing, updated priorities after panning, queued cancellation, cooperative cancellation during sampling batches, and stale-result/progress rejection. Each worker retains one seeded world. Low-memory devices use fewer isolates. The retained initial kernel remains synchronous.
- A persistent Leaflet raster canvas composes world-space coverage instead of replacing completed forests with bare screen-tile previews on zoom. Detailed terrain is generated in canonical 64x64-block pages at step 1, with a one-block neighbor ring. A world-space source deduplicates in-flight requests and shares completed data across camera zooms, seed revisits and remounts. Camera zoom and DPR do not enter detailed generation keys. Completed decorated pages always paint above overview data, including pages containing zero trees. Updates are atomic per completed 64-block region and repaint only changed screen regions, once per animation frame.
- Close views request at most 128 detailed pages per viewport (32 on low-memory devices). Zoom 0 and closer generate detailed pages; wider views preserve cached detail and fill unknown areas with an overview, capped at 128 overview pages. These bounds prevent fourfold tree-work growth at every zoom-out. The UI distinguishes overview loading, detail refinement and a bounded overview being ready. Trees remain visible in explored regions when zooming out.
- Terrain images composite exact sampled ground, canopies, fluid and relief at two pixels per block before building a filtered image pyramid. Biome and zone modes use nearest categorical sampling. Raster images have a 32 MiB LRU (8 MiB low-memory); the viewport backing canvas caps at 16 MiB (4 MiB low-memory). The raw page LRU targets 32 MiB, with currently desired/visible pages pinned; it is not a total process memory cap. Completed pages retire redundant previews. Worker profile objects and caches add memory beyond these figures.
- Seed-based tree prefabs retain the native placement grids, weighted variants, rotations, height/parent/cover checks, overlap masks, air removals and child prefabs. The new kernel can skip trees for biome/zone or tree-off views, and add them to existing terrain without recomputing the base samples. Workers send one terrain snapshot and a completed region, or only canopy arrays for an upgrade, rather than repeatedly cloning full partial grids. Candidate collection/projection now yield cooperatively. Each isolate keeps its bounded native projection/candidate caches. Historical kernels retain their original capabilities. See `TREES-AND-STRUCTURES.md` for the exact accuracy boundary.
- The current profile is a lazy, content-addressed JS data chunk: 1,469,713 compressed payload bytes (1.40 MiB), 86,771 resolved graph nodes, and 905 tree stencils. Both earlier terrain-only packs (443 KiB and 253 KiB) remain pinned to their retained engines. Base64 adds transport text overhead before HTTP compression. Worker state and parsed objects consume additional memory per isolate.
- Web and desktop use the same package. Desktop includes the supported profile/code chunks in the renderer build, so Hytale generation needs no API or remote asset capability. Web needs its static code/data chunks available; this does not add a website service worker or guarantee a first visit without internet.

The Nest Hytale module is a schema/reference helper and is **not registered in the production AppModule**. Production has no Java generation worker and no Hytale worker-token configuration. Serving static assets is the only server work added by this viewer. Existing host services such as session checks remain unrelated to generation.

The seed core is also available without React through `@boffmedia/tools-hytale/worldgen`:

```js
import { HytaleEvaluator } from '@boffmedia/tools-hytale/worldgen';
const world = HytaleEvaluator.fromProfile(resolvedProfile).forSeed('12345');
world.sample(100, 200); // biome, zone, overview height and fluid
world.metadata(engineId); // spawn and temple
```

`resolvedProfile` is the validated exporter output, not arbitrary game JSON. The UI uses the frozen catalog kernel through workers; direct consumers must pin their code/profile pair themselves.

## Evidence and boundaries

`src/worldgen/__fixtures__/stable-0.7.2.json` captures the matching Java reference. The production frozen kernel is checked against 248 points across eight seeds, two complete 16x16 tiles including their 18x18 neighbor rings, water/lava masks, and spawn/temple XYZ. Coverage includes zero, negatives, large signed-long strings beyond Number precision, effective 32-bit aliases, negative chunk edges, random nearby/distant coordinates, and points near +/-2 million. All captured comparisons pass. This is regression coverage, not a proof for every coordinate or seed.

Source revision: `387dc7e0aa08a887d3e013de7ec1752b8ae9e53e`.
Server revision: `d769dc3d57881261a62858e1394f0e4de9a21eca`.
Full source/server/assets hashes and kernel/data hashes are in `src/seeds/engines.manifest.json`.

Important limits:

- Base terrain/inspection height means Hytale's overview interpretation before decoration, buildings, caves and player edits. Close terrain views additionally composite the tree stencils. This is not an exact final-block or navigable surface map: building occlusion, static layers, caves and cover can still differ. Marker Y matches the placement overview; actual spawned blocks can alter nearby surfaces.
- Only this stable V1 Default profile is enabled. V2, custom/modded profiles, additional structure families and general-purpose 3D generation are outside this port.
- V1 reduces signed-long input to an effective signed 32-bit seed. Different displayed long strings can describe the same generated world.
- Stable 0.7.2's Java ZonePatternGeneratorCache rejects effective seed -1 because of its map empty-key sentinel. The JS evaluator can compute the underlying math for that seed, but full Java-runtime parity has not been established for it. Do not describe this corner case as reference-verified.
- The unique-zone climate path has an upstream mutable fade scratch-buffer quirk. Current spawn/temple custom biome fade settings make it irrelevant to this profile; a future profile must be audited before removing the version gate.
- Unknown active node semantics fail rather than yielding invented terrain. This evaluator is not a general Hytale JSON loader: a matching private exporter resolves the source configuration first.
- Performance is measured separately for first preview, full refinement and cached revisits. See `VALIDATION.md` for local browser measurements. Previews use each column's own height model before interpolation; full grids restore the exact overview height and radius-four tint blending. Native maps reuse already-generated chunk blocks; a new seed viewer must compute rules and is not a like-for-like benchmark of cached native map drawing. Slow/mobile-device measurements remain pending.


## Native-style appearance and orientation

The terrain view uses the stable server's `LayerContainer.getTopBlockAt` rules, block particle colours, self/biome tint mixing, radius-four tint averaging, environment water tints, depth blending, and ImageBuilder's eight-neighbour sunlight shading. Opaque tar/lava use depth darkening. Biome/zone layers keep their diagnostic palette. Pixel shading uses device pixel ratio up to 2. Painting writes directly to each tile canvas, without a temporary canvas or blurred colour interpolation.

This is a top-material overview with an optional close tree pass. The native map reads actual generated blocks. Static layers, ice caps, caves, cover, prefab roofs and player edits can therefore differ. Tree placement and isolated canopy stencils are reference-tested; their composition with the overview is not complete native block-map parity.

`CRS.Simple` projects latitude `-Z` to pixel Y `+Z`. Tile Z equals Leaflet tile Y, and raster rows increase in Z. Reversing either tile coordinates or rows causes incorrect placement; the original implementation reversed both and mirrored terrain relative to the markers. Tests cover multiple positive/negative tiles and browser hover-to-raster coordinates.

The hot numerical path uses exact two-word 64-bit hashing instead of BigInt, bounded component-hash caching, FIFO coordinate caches with numeric keys, lazy height noise, prebound threshold contexts, exact Basic threshold inversion, and a summed-edge certificate for uniform dense biome neighbourhoods. Reference tests preserve Java rounding and the upstream old-count averaging quirk.

## Reproducible reference/update workflow

The current default engine is `hytale-0.7.2-v1-c881e2ae7774ea0c`. The earlier optimized tree engine `hytale-0.7.2-v1-38ae4f58a07cb22f`, the original tree engine `hytale-0.7.2-v1-9d5320ce5e8cc97a` and both terrain-only engines, `hytale-0.7.2-v1-a7f666f05e20f716` and `hytale-0.7.2-v1-4d8469a6dcdef526`, remain available. Existing pinned links retain their historical generation kernel; select the latest version for separated, resumable tree generation. Zoom coverage/caching improvements apply to all retained versions through the shared renderer.

Run commands from the Boffmedia root. Keep licensed source, HytaleServer.jar, Assets.zip, verification outputs and tokens outside public assets and Git. `services/hytale-seed-worker/README.md` describes local startup. Java is needed only when developing or updating rules.

1. Acquire matching stable source, server and assets. Record game version, release patchline, source/server revisions and exact hashes. Never export a prerelease source snapshot against a different stable binary.
2. Build the private reference adapter with Java 25:

   ```powershell
   node services/hytale-seed-worker/scripts/build.mjs --server <private/HytaleServer.jar> --assets <private/Assets.zip> --java-home <JDK25> --source-revision <matching-commit>
   ```

3. Start the reference with a local random `HYTALE_SEED_TOKEN` of at least 32 characters and `HYTALE_SEED_VERIFY=1`. The runner validates Java and artifact hashes, disables default-world generation, and uses loopback listeners. Do not deploy this reference service to production.
4. Run `node services/hytale-seed-worker/scripts/verify-client.mjs --trees --out <private-output-directory>` with the same token and optional `HYTALE_SEED_URL`. It exports the decoration profile/engine, compares the editable JS evaluator with Java and records fixtures/failures, including `surface-fixtures.json` for top material, raw tint and environment, plus `tree-fixtures.json` for native tree placement and isolated canopy columns. Ground colour is captured from the JS formula and is not an independent native pixel reference. Omitting `--trees` keeps the terrain-only comparison workflow. A nonzero exit blocks publication. Compare intermediate climate/noise outputs when fixing a mismatch. Numeric material indexes can shift between resolved exports even with matching assets; keep each material fixture with the exact profile it verifies and retain old fixtures for supported engines.
5. For a new stable release, diff all reachable math, loaders/defaults, discovery order, seed handling, climate/unique search, biome interpolation, height, fluids and landmark placement. Also audit layer selection, tint averaging, block/particle colours, environment water tint and ImageBuilder shading. Add fixtures covering every changed or newly active branch. Port changed semantics before expanding the explicit version gate in `packages/tools/hytale/scripts/build-profile.mjs`. Audit unique-zone fade behavior and fixed landmark rotations. A version number change alone is not evidence of compatibility.
6. Build the curated client pack:

   ```powershell
   node packages/tools/hytale/scripts/build-profile.mjs --profile <private/profile.json> --engine <private/engine.json> --out <private/packed-output>
   ```

   The builder compiles/probes the overview dependencies of all 270 current biome definitions, prunes unused graph dependencies, hashes/compresses data, freezes the current `.mjs` kernel in `src/worldgen/kernels/<sha256>/`, and appends an immutable engine entry. It refuses conflicting metadata or modified archived kernels. Commit the manifest, generated catalog/loaders, lazy data modules, frozen kernel, updated editable source and reference fixtures together. The private `.bin` output is diagnostic; hosts load the generated lazy module.
7. Keep all supported previous catalog entries, data modules and frozen kernels. The worker loads the exact kernel/data pair for the engine in a shared link. Changing editable code creates a different kernel hash; it does not rewrite an old engine. Removing a version must be a deliberate support decision. Unknown engine links show an unavailable-version message instead of silently migrating.
8. Run package tests, schema checks, root sequential type-check, lint/guards and both host builds. Verify with generation API routes blocked; exercise seed changes, panning, marker focus, inspect, share and cancellation. Test the packaged desktop offline and slow/mobile devices before declaring native/offline performance verified. Current automated browser checks cover the desktop renderer and web, not a native Tauri release installation.
9. Deploy web static code/data and the desktop renderer release. No production Java, world generation endpoint or worker environment secret is required. Retain old hashed web chunks during rolling deployments so already-open tabs can still import them.

A data-only update can reuse the same frozen kernel if active semantics are unchanged. New algorithms need a new kernel. The catalog builder currently requires explicit validation of 0.7.2; intentionally update that gate only after the above comparison succeeds.

## Local checks

```powershell
pnpm --filter @boffmedia/tools-hytale test
pnpm --filter @boffmedia/tools-hytale type-check
pnpm --filter api generate:shared:hytale --check
pnpm type-check
pnpm lint
pnpm --filter desktop build:renderer
```

Shared DTOs are generated from the isolated Nest schema module. Do not manually edit `packages/shared/src/`.

## Zoom regression workflow

Serve the production desktop renderer at `http://127.0.0.1:5274`, then run:

```powershell
node packages/tools/hytale/scripts/verify-zoom.cjs --out=<private-output-directory> --runs=5
node packages/tools/hytale/scripts/verify-zoom.cjs --out=<private-output-directory> --dpr=2
node packages/tools/hytale/scripts/verify-zoom.cjs --out=<private-output-directory> --low
node packages/tools/hytale/scripts/verify-zoom.cjs --out=<private-output-directory> --web --url=http://localhost:3000
node packages/tools/hytale/scripts/verify-zoom.cjs --out=<private-output-directory> --web --url=http://localhost:3000 --low --mobile
```

The script checks completed coverage through zoom transitions, actual tree pixel
contribution, zero repeat detailed generation on resident warm zoom, far-zoom
canopy retention, JavaScript errors and generation API requests. Its fixed waits
make warm completion timings upper bounds; use the opt-in local counters to
distinguish CPU work from animation and observation delays. Native Tauri and real
mobile-hardware timings require separate platform verification.

The older `tile-source.ts` interface remains available for compatibility; the UI uses `world-page-source.ts` and the persistent raster compositor.

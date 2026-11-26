# Hytale zoom stability and rendering implementation plan

Date: 2026-10-16. Status: implemented in the shared package; browser validation recorded in VALIDATION.md.

Baseline: `hytale-0.7.2-v1-38ae4f58a07cb22f`, shared web/desktop package.
User symptom: details disappear when zoom changes, then reappear. Preserve the
current native-style terrain and tree fidelity while fixing that transition.

## Implementation delivered

- New default engine: `hytale-0.7.2-v1-c881e2ae7774ea0c`, frozen kernel
  `d8866489b986758e4dcb66ce341bc1bce7f3edfbabfdf5be50150552ca181bc2`.
  The profile payload is unchanged (`e188b8be821835ca`). All four previously
  supported engines remain pinned and available.
- `raster-layer.ts` replaces the disposable sample GridLayer with one persistent
  world-space canvas. Completed decorated pages always paint above overviews.
  Rendering is coalesced per animation frame and page updates use dirty clips.
- `world-page-source.ts` provides canonical 64x64 step-1 pages, shared in-flight
  ownership, explicit decorated completion (including empty tree pages), completed
  terrain reuse, retained visible detail and retirement of fully covered previews.
- `render-policy.ts` selects at most 128 detailed pages (32 on low-memory devices)
  at zoom 0 and closer. Wider views request overview only and preserve cached
  detailed pages. Overview selection also caps page count at 128; minimum-zoom
  page rectangles retain fractional pixel extents.
- `raster-cache.ts` shades and composites fixed-density detail before building
  filtered terrain mipmaps. Biome/zone images use categorical nearest sampling.
  The raster cache is 32 MiB (8 MiB on low-memory devices); the viewport backing
  surface caps at 16 MiB (4 MiB low-memory). DPR never changes generation identity.
- New-kernel tree work can be skipped, or added to existing terrain without
  resampling it. Candidate collection and projection yield cooperatively. Workers
  send terrain once, then one completed page; decoration-only upgrades transfer
  only canopy arrays. This uses atomic 64-block region updates rather than the
  optional finer chunk-delta protocol suggested below.
- Stable 256-block worker-region affinity replaces camera-relative sectors.
  Package-local worker types preserve the generated shared API DTO boundary.
- Local diagnostics are opt-in with `?hytaleDebug=1`. Reusable regression script:
  `scripts/verify-zoom.cjs --out=<private-output-directory>`; add `--web`, `--runs=5`,
  `--dpr=2`, `--low`, `--stress` or `--web --low --mobile` as needed. Diagnostics stay on the device.

The 32 MiB raw cache is an eviction target. Live desired pages and visible
completed coverage are pinned while on screen and can temporarily exceed it;
they are not a claim of a 32 MiB total process limit. Work targets, overview count,
raster cache and backing-surface caps bound the extra rendering work. Worker
profile objects and isolate-local caches remain additional memory. See measured
tour values and remaining platform checks in VALIDATION.md.

The original findings and proposed phases below are retained as the rationale
and acceptance contract. Browser timing targets remain goals unless explicitly
reported as measurements in VALIDATION.md.

## Decision

Separate **world generation quality** from **camera zoom**. Use a fixed one-block
sampling grid for detailed terrain and trees, cache it in world coordinates, and
scale or downsample its rendered images when zooming. Keep decorated coverage on
screen until replacement coverage is at least as complete. Generate new detail
only for missing world regions, within a bounded work/memory budget.

Keep Leaflet for the camera, coordinates, controls and markers. Introduce a
coverage-aware raster compositor; Leaflet display-tile lifetime must no longer
own world-generation lifetime. This remains entirely client-side.

A fixed number of samples per *screen tile* does not solve this: that is essentially
the current implementation. A fixed one-block grid over the entire visible world
at every zoom would also be unsuitable: each zoom-out exposes four times the area.
Use fixed detailed quality plus a bounded overview, not unlimited detailed generation.

## Confirmed findings

| Finding | Consequence | Source |
| --- | --- | --- |
| `createTile()` calls Leaflet `done()` on the first preview. | Leaflet fades in bare terrain and prunes the previous decorated tiles before trees are ready. | `src/seeds/_components/HytaleMap.tsx`; installed Leaflet `GridLayer._updateOpacity()` / `_pruneTiles()` |
| Cache identity includes display-tile coordinates, sample spacing and sample count. | Most zoom changes ask for different grids over already explored land. | `src/seeds/tile-source.ts` |
| Cross-zoom reuse handles only a 64-to-32 same-spacing parent crop. | Zoom-in has a useful shortcut; zoom-out cannot assemble completed children. | `src/seeds/tile-source.ts` |
| Trees run only on non-preview grids with `step <= 4`. | Trees vanish at zoom -2 and below, even after loading finishes. | `src/worldgen/evaluator.mjs`, `tileSteps()` |
| Tree sampling projects native 32x32 chunks, not just sampled pixels. | Coarser tiles still perform substantial native tree work over larger areas. | `tileSteps()`; `src/worldgen/decorations.mjs` |
| Detail follows the preview serially. | A missed preview costs extra work/latency even when completed coverage could be reused. | `HytaleMap.tsx` |
| Preview and full grids compete in one 32 MiB / 512-entry LRU. | Cheap previews and crop copies can evict expensive completed detail. | `tile-source.ts` |
| A tile unload aborts its request; there is no shared in-flight region request. | Camera changes can cancel work that the next zoom still needs. | `HytaleMap.tsx`, `tile-source.ts` |
| Worker locality is relative to current camera sectors; caches are isolate-local. | Moving the camera can change ownership and repeat projection work. | `src/seeds/pool.ts`, `worker.ts` |
| Progress clones the complete grid, then potentially repaints the complete canvas. | Up to ten snapshots/second per active worker, including unchanged terrain arrays. | `worker.ts`, `HytaleMap.tsx`, `paint.ts` |
| Tree generation is requested even with the tree checkbox off or biome/zone view active. | Display-only changes avoid regeneration, but cold loading still pays for unused trees. | `HytaleMap.tsx`, `worker.ts` |

The current full-grid geometry is:

| Camera zoom | World blocks per display tile | Samples per axis | Blocks per sample | Native tree chunks addressed per tile, including border |
| --- | ---: | ---: | ---: | ---: |
| 2 | 32 | 32 | 1 | 9 |
| 1, default | 64 | 64 | 1 | 16 |
| 0 | 128 | 64 | 2 | 36 |
| -1 | 256 | 64 | 4 | 100 |
| -2 | 512 | 64 | 8 | No tree pass |

These are chunk addresses, not necessarily cache misses. Adjacent tiles overlap,
and worker caches sometimes reuse their projections. Nevertheless, sparse output
does not imply proportionally cheap tree generation.

The native `ImageBuilder` samples existing generated chunks, using up to 32 samples
per axis and neighboring heights. It does not regenerate seed rules on every map
zoom. Reusing world-space results is the relevant architectural lesson; native
cached-map drawing and cold generation of an unknown seed are different workloads.

### Browser reproduction

Existing desktop production renderer in headless Chromium, 1440x1000, DPR 1,
seed 12345, default spawn view. No application source edits or rebuild during this
investigation. This tests the desktop renderer in a browser, not an installed
Tauri application. Web uses the same map implementation.

1. Wait for all 72 tiles at zoom 1 to finish.
2. Click zoom-out once.
3. At 0.81 seconds: 32 old completed tiles remained; the new level contained
   12 bare previews and 60 not-yet-painted tiles.
4. At 3.00 seconds: only 10 old tiles remained; the new level contained four full
   grids, including one still receiving trees, 13 previews and 55 unpainted tiles.
5. At 10.01 seconds: no old tiles remained; the new level had 20 completed grids,
   12 previews and 40 unpainted tiles.
6. New view completed at **35.63 seconds**. No JavaScript page errors were captured.
7. Returning to zoom 1 was already complete at the first observation, **0.81 seconds**,
   because that view remained cached. This is an upper-bound observation, not an
   exact render latency. The diagnostic's later `readyMs` for this return includes
   intentional screenshot waits and must not be used as a performance measurement.

Evidence on the investigation machine: `E:\Programación\Hytale\investigate-zoom.cjs`,
`runtime/zoom-investigation.json` and `runtime/zoom-*.png` under the same directory.
The screenshot at three seconds shows completed forest patches being replaced by
bare, differently sampled terrain. One run establishes the failure, not a reliable
benchmark distribution. The separate -1/-2 tree cutoff is confirmed in code;
this run did not benchmark all zoom levels or reproduce a coordinate inversion.

Minecraft's existing `BiomeLayer` also ties sample density to display tiles, but
calls Leaflet completion after the full result. Its progressive biome approach
does not directly solve Hytale's much more expensive decoration lifecycle.

## Required rendering contract

1. For the same seed, engine and display options, completed decorated coverage
   must never be replaced by a terrain-only preview because the camera changed.
2. Generation identity is world-space identity. Zoom, DPR and screen tile size
   are not part of a detailed generation key.
3. A terrain preview is allowed in previously unknown areas. Adding new detail
   there is expected; removing already-known trees is a regression.
4. Detail arrives atomically per small world region: publish its completed terrain
   and canopy together. A completed region with **zero trees** is still completed
   tree coverage; absence of canopy pixels must not be mistaken for missing data.
5. A partial result cannot overwrite a complete result, and stale seed/engine/job
   revisions cannot update the visible map or completed cache.
6. Map geometry remains X right, Z down, Leaflet latitude = -Z. Preserve negative
   coordinate floor division, exact boundaries and neighbor rings.
7. Coarse views can use downsampled completed detail. They must not manufacture
   exact tree locations in unexplored areas or label terrain-only overview as
   fully decorated.

## Target data and rendering design

### Fixed detailed pages and native tree chunks

- Start with **64x64-block canonical detail pages at step 1**, using the existing
  supported 64-sample kernel request and one-block neighbor ring. This matches
  the current default detail and avoids starting with an unvalidated terrain rewrite.
- Key pages by `(engine, seed, pageX, pageZ, detailSchema)`, with origins at
  `floor(worldCoordinate / 64) * 64`. Keep compressed profile/version integrity.
- Represent terrain-ready, decoration-in-progress and decoration-complete states
  explicitly. Carry a monotonic revision and completed-region mask. Do not use
  `treeY.some(...)` or a missing `treeProgress` as a completion test.
- Internally, trees retain their native 32x32 projection identity. Later expose
  independent terrain and tree jobs so multiple pages share those projections.
  Preserve candidate order, air removals, masks, tinting and placement semantics.
- Keep biome palettes attached to their page. When assembling grids, remap palette
  indexes by biome identity; copying numeric indexes between palettes is invalid.

### Persistent raster coverage

- Extract Leaflet raster logic into a dedicated layer/compositor. Keep React
  responsible for controls and lifecycle, not every progress paint.
- Render coverage in world coordinates independently of Leaflet's disposable
  screen tiles. Transform existing coverage during `zoomstart`/`zoomanim`; on
  `zoomend`/`moveend`, update the desired region set and generation priorities.
- Select the best available result for each world region: completed detail,
  completed ancestor/descendant imagery, then preview for uncovered portions.
  Mixed coverage needs a mask/quadtree; do not wait for all four children before
  preserving the children that are already complete.
- Keep a bounded transition backing image while rebuilding display coverage.
  Clip it to its true world bounds; never stretch it to represent newly exposed
  land. Replace it progressively without a whole-map clear or fade through bare ground.
- Update only changed regions, coalesced into one `requestAnimationFrame` pass.
  Preserve markers and coordinate inspection in Leaflet's coordinate system.
- Hover uses the highest-quality matching canonical page for the current world,
  not whichever retained zoom-level tile happens to appear first in a Map.

### Overview policy and image pyramid

- At close zoom, request fixed-quality detail. At wider zoom, draw cached detail
  immediately and fill unknown areas with a cheap, aligned overview pyramid.
- Build overview images from completed detail when available. Composite terrain,
  trees, fluids and shading at the canonical resolution **before** downsampling
  final colors; sampling every second/fourth tree column loses small canopies.
  Do not average biome IDs, block IDs or raw heights as a substitute for image filtering.
- Start with a stable canonical raster density of two pixels per block to retain
  the current default zoom-1/DPR-1 relief appearance. Generate further display
  variants from cached samples only if needed; DPR never triggers worldgen.
  Validate this density against close-up screenshots before locking the render revision.
- Use area filtering for reduced terrain images and crisp enlargement for close
  block inspection. Keep categorical biome/zone rendering and highlighting
  separately defined; raster cache identity includes mode, shade, tree visibility
  and highlight. Keep only a bounded number of cosmetic variants.
- Detailed work must have an explicit budget. Initial tuning candidate: at most
  a target set of 128 64x64 detail pages per settled desktop viewport (32 on
  low-memory devices), including required halo dependencies; request only the
  missing members. Repeated idle events must not expand this set without bound.
  Prioritize the center and
  adjacent regions. These values are proposals to benchmark, not measured optima.
- Once that budget is reached, distant unknown areas remain overview until the
  user navigates closer. Cached detail remains visible at every zoom; there is no
  `step > 4` rule that removes known trees. Additional world area still costs work.
- Use an approximately 150 ms navigation debounce for *new refinement only*.
  Never delay transforming cached imagery. Camera movement reprioritizes work;
  it does not automatically discard useful completed or in-flight pages.
- UI distinguishes loading new overview, refining detail, and overview available.
  A bounded overview is not reported as a completely detailed map. Use package
  es/en translations and existing Boffmedia status styling.

This deliberately makes distant unexplored areas less detailed than explored
areas. Generating every tree across a continent immediately is outside the latency
budget. A future fast forest-density approximation would require a separate,
explicit accuracy decision and is not part of this fix.

### Scheduling, cancellation and memory

- Maintain one in-flight task per canonical key with subscriber/reference counts.
  A display-tile unload removes a subscriber; cancel only when no current/fallback
  coverage needs the job. Rapid reverse zoom can attach to the existing task.
- Track a viewport epoch for subscriptions and a separate world/job revision for
  data validity. A result from an older camera epoch may still enter the same-world
  cache if useful; a superseded world result must not paint the current map.
- Priority order: missing visible coverage, visible detailed refinement, then
  limited neighboring prefetch. Update focus before dispatch, not after GridLayer
  has already enqueued its view. Bound queue length and prune stale subscribers.
- Give world regions stable worker affinity, with bounded work stealing. Measure
  duplicate native chunk projections before adding cross-worker exchanges; do not
  introduce SharedArrayBuffer or cross-origin isolation as a prerequisite.
- Retire redundant previews after completion. Prefer retaining expensive completed
  pages and overview mipmaps over crop copies. Pin current coverage and transition
  fallback only within the budget; evict distant data first.
- Keep the existing 32 MiB completed-data budget as the first comparison baseline.
  Account separately for live references, partial results, worker caches, canvases
  and bitmap/GPU memory; the existing LRU budget is not a total memory bound.
- Set a measured render-surface budget before rollout. If two full-DPR transition
  surfaces exceed it, reduce temporary raster density or detail radius, never
  silently discard the only visible decorated coverage. Close evicted ImageBitmaps
  and release canvas backing storage. Bound cache variants across seeds and engines.

## Implementation sequence

| Phase | Work and files | Exit condition |
| --- | --- | --- |
| 1. Reproducible diagnostics | Add browser zoom regression coverage and opt-in counters around `HytaleMap.tsx`, `tile-source.ts`, `pool.ts`, `worker.ts`, `paint.ts`. Record cache hits, job keys, native projections, cancellation latency, IPC bytes, paints, frame times and retained bytes. | Reproduce 1→0 disappearance and -1→-2 cutoff; separate cache warmth from cold world work. No always-on telemetry or seed uploads. |
| 2. Preserve coverage first | Extract raster lifecycle from `HytaleMap.tsx`; add `coverage.ts` and a raster layer under `_components/` or a non-React layer module under `seeds/`. Implement masked fallback from completed parent/child imagery and monotonic region publication. Retire previews, skip preview generation for covered regions. | Known trees never vanish during zoom, including partially loaded views. No generation-kernel change required for this phase. |
| 3. Decouple zoom and data | Add `world-page-source.ts`, `render-policy.ts`, `raster-cache.ts`; simplify `map-geometry.ts` to display/world transforms. Migrate `tile-source.ts` consumers to canonical pages with shared in-flight ownership. Add overview pyramid and bounded detail policy. | Warm zoom over retained regions reuses data; newly exposed terrain is the only missing work. Cross-zoom cropping and assembly work in both directions. |
| 4. Reduce generation and transport costs | Update `pool.ts`, `worker.ts`, evaluator declarations and, only as needed, editable `worldgen/evaluator.mjs` / `decorations.mjs`. Split terrain/tree demand, stable worker affinity, resumable tree batches and bounded progress deltas. | Tree-off/biome-only cold views skip tree work; chunk projection duplication, canceled CPU and IPC volume fall without parity changes. |
| 5. Finish UX and validate | Update `HytaleSeedViewer.tsx`, es/en status keys, tests and `VALIDATION.md` / `CLIENT-GENERATION.md`. Benchmark both hosts and low-memory behavior. | Correct transitions, documented performance/memory results, full required checks and no generation backend dependency. |

Implement phases 2 and 3 before attempting a WASM/GPU rewrite. A faster generator
alone does not fix completed trees being overwritten by previews. Phase 2 is an
independently useful correctness fix, not the final cache architecture.

## Performance audit priorities

1. **Eliminate repeated work:** canonical pages, in-flight deduplication, skip
   covered previews and preserve completed native chunk projections. Count actual
   cache misses; do not infer gains from output sample count.
2. **Generate only requested layers:** terrain plus trees when enabled; terrain
   alone for biome/zone or tree-off views. Toggling trees on schedules missing
   decoration only, while toggling them off cancels unused decoration subscribers
   and retains useful completed results. Requires kernel capability checks.
3. **Send small updates:** publish terrain arrays once, then completed decoration
   region deltas with IDs and revisions. Bound outstanding messages with
   acknowledgement/backpressure; transfer copies or owned buffers without
   detaching cached arrays. Coalesce superseded updates. Current 100 ms throttling
   alone does not bound all outstanding work.
4. **Paint once per frame:** dirty rectangles include affected shading neighbors;
   update canopy height/color and its one-block shading halo together. Avoid
   repeatedly merging unchanged biome palettes and pushing progress into React.
5. **Improve cancellation granularity:** checkpoints within expensive candidate
   collection/projection, preserving deterministic order and scratch ownership.
   The worker's nominal 8 ms yield is not guaranteed while a synchronous chunk
   projection is running. Profile p95/max non-yielding time before choosing slices.
6. **Reduce initialization overhead only if measured:** workers independently
   inflate/parse the same profile. The static compressed payload is already shared
   by the loader. Measure startup versus steady-state before changing transport.
7. **Defer optional complexity:** persistent IndexedDB cache, OffscreenCanvas,
   GPU rendering and WASM follow profiling. None is needed to fix coverage loss.
   Any persistence must use the host storage capability and content/version keys.

Also close small lifecycle gaps during the affected refactor: clean up controllers
for out-of-bounds tiles; remove abort listeners for canceled queued jobs; distinguish
visible pending work from retained/background jobs; prevent an old error/progress
callback from changing a replacement world's status. Verify each against tests
rather than combining unrelated cleanup into the rendering change.

## Compatibility and update safety

- Preserve all existing engine IDs, frozen kernels, profile hashes and pinned share
  links. A renderer revision is distinct from a generation revision.
- Use adapters for historical kernels. The oldest kernel is synchronous; do not
  claim cooperative cancellation or optional-decoration support for it. Use coarse
  job boundaries and stale-result guards where capabilities are absent.
- When editable worldgen behavior/API changes, use the existing profile builder
  to create a new immutable kernel/catalog entry. Never patch a retained frozen
  kernel. Keep the same native parity fixtures with their matching material profile.
- Do not edit generated shared API DTOs manually. Prefer package-local worker and
  renderer types for this client-only protocol; the public generation API is not needed.
- Shading/downsampling is a visual renderer change. Add golden coverage for its
  intended appearance and document it separately from native tree placement parity.
- Full generated Hytale-world pixel parity remains outside current coverage:
  buildings, rocks, caves and player changes are not introduced by this plan.

## Acceptance tests and performance gates

Correctness gates:

- Browser sequences 1→0→1, 1→2→1, 0→-1→-2→-1, -7→2, repeated wheel zoom and
  rapid reversal while terrain/trees are partial. Assert **no decorated-to-bare
  regression for already-covered world regions**, not just final screenshots.
- Instrument completed coverage and compare rendered crops at fixed world bounds;
  account for the expected camera scale/filtering. A final green `Mapa listo` is
  insufficient to detect the bug. Test a completed empty-tree region as well.
- Pan and resize during zoom; change seed/engine or toggle trees/mode/shade during
  pending work. No stale painting, wrong status, unresolved jobs or unhandled errors.
- Repack mixed palettes and negative-coordinate page boundaries; verify seams,
  neighbor shading, fluid/trees, spawn/temple alignment and hover coordinates.
- Validate memory-pressure eviction, partial parent/child coverage, detached
  buffers, cancellation with multiple subscribers and cache isolation across worlds.
- Retain the existing native terrain/tree fixtures and supported-engine tests.
  Add independent chunk/page composition checks rather than tests that only
  duplicate the chosen cache-key implementation.

Performance goals to measure, **not current claims**:

- Warm zoom within resident detailed coverage: zero new terrain/tree generation
  for that coverage; target first transformed/recomposited frame under 100 ms.
- Target p95 interaction frame time below 33 ms on the baseline machine, without
  Hytale main-thread tasks over 50 ms during a warm transition. Measure DPR 1 and 2.
- Target obsolete-work cancellation below 100 ms for the new asynchronous kernel;
  separately report older-kernel limitations and maximum synchronous chunk time.
- Cold default-view time to useful terrain, first complete decorated region and
  complete requested detail must not regress materially (>10% median) against the
  current engine at the same world coverage and quality. Do not compare a smaller
  detail budget with a fully detailed old viewport and call that a speedup.
- Bounded queued work and memory during a repeated zoom/pan/seed tour; after
  eviction/GC, usage returns to its budget rather than growing each cycle.
- Use at least five sequential runs per comparison with fresh and warm contexts,
  fixed seeds/coordinates/viewport/DPR/worker count and no concurrent build. Include
  dense forest and sparse terrain; report median/p95, cloned bytes and projection
  counts. Browser cold-start timing starts before route/tool navigation.

Run focused unit/browser tests, root sequential type checks, affected lint/guards,
desktop renderer production build and web verification with generation routes
blocked. Check the actual Tauri shell and a low-memory/mobile browser before
claiming their performance. Plan-only changes do not require rerunning code gates.

## Deliverable and scope

First release of this work should provide a stable decorated map while zooming,
reusable world-space detail, bounded overview generation and measured improvements
in wasted CPU, transfer and repaint work. Do not bundle additional structure
families, backend generation, authentication/licensing changes, or a general
world-generator rewrite into this fix.

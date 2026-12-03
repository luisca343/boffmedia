# Hytale map fidelity and performance validation - 2026-10-16

Current engine: `hytale-0.7.2-v1-c881e2ae7774ea0c`.
Retained earlier optimized tree engine: `hytale-0.7.2-v1-38ae4f58a07cb22f`.
Retained original tree engine: `hytale-0.7.2-v1-9d5320ce5e8cc97a`.
Retained terrain engines: `hytale-0.7.2-v1-a7f666f05e20f716` and
`hytale-0.7.2-v1-4d8469a6dcdef526`.

## Zoom rendering revision

The shared renderer now composes canonical 64x64-block, step-1 detail pages in
one persistent Leaflet canvas. Camera zoom/DPR do not change detailed generation
identity. Decorated coverage paints above previews at all zoom levels; a completed
page with zero tree pixels is explicitly complete. Tree-off/biome/zone demand can
skip decoration in the new kernel, or later add canopy arrays to existing terrain.
Worker tree collection/projection yields cooperatively, while retained historical
kernels keep their original capabilities and exact content hashes.

The hot path sends terrain once and publishes completed 64-block canopy regions,
with canopy-only replies for upgrades. It no longer clones a complete grid every
100 ms. Dirty clips are coalesced into animation frames. The overview samples a
quarter as many points as the initial implementation of this revision; final
one-block detail is unchanged. Stable worker locality uses 256-block world regions.

The final full package suite passes **42 tests in 16 files**, including native
parity, terrain reuse, empty-tree completion, shared in-flight upgrades, tree-off
cancellation, covered-preview retirement, negative bounds and fractional pixels
at minimum zoom. All 17 workspaces passed sequential type-checking; the package
also passed a final targeted check after the localized lifecycle refinements.

### Repeated production-browser measurements

Five sequential fresh contexts in Chromium, desktop production renderer,
1440x1000, DPR 1, four workers, seed 12345 at default spawn/zoom 1. No concurrent
compile/build. Results include route/tool navigation and a 200 ms ready observation
delay. The sample p95 is nearest-rank and therefore the maximum of only five runs;
it is not a population estimate.

| Measurement | Median | Sample p95 | Range |
| --- | ---: | ---: | ---: |
| First painted terrain | 2.152 s | 2.213 s | 2.142–2.213 s |
| First completed decorated page | 4.366 s | 4.448 s | 4.193–4.448 s |
| Complete default detailed view | 31.235 s | 32.915 s | 29.561–32.915 s |
| Zoom-out requested work complete | 19.390 s | 19.627 s | 18.857–19.627 s |

Completed coverage survives 1→0, warm return to 1, close zoom 2 and 0→-1→-2.
All five runs assert zero new resident detail jobs on warm zoom, actual pixel
changes when trees are hidden, zero JavaScript page errors and zero generation
API requests. Warm-ready observation is 0.690–0.709 s, including a fixed 650 ms wait;
this is not actual repaint latency. New-land overview/detail work is distinct
from reuse of the area already explored.

The original zoom-out reproducer took 35.631 s and erased the prior decorated
coverage. The revised bounded overview takes about 19 s in these runs, but it
requests at most 128 detailed pages rather than the old fully sampled larger
world footprint. **Do not present this as a matched-quality percentage speedup.**
The default close view still generates the same 72 canonical one-block pages;
its five-run median is close to the earlier single 30.688 s tree-rendering run,
with different route/observation timing. Cold/native performance equivalence is
not claimed. First page publication is now atomically decorated, so its timing
is also not comparable to the old first partial/possibly empty tree snapshot.

Initial default view raw cached data is about 8.3 MB, raster images 4.8 MB and the
viewport surface 3.62 MB, excluding worker profile objects/caches and browser
overhead. The tour ends around 17.7–17.8 MB of raw page data and 16.5 MB of raster
images. Observed cancellation after active page work was at most 16 ms. Cold
synchronous generator slices reached 51.1 ms in one run; the nominal 8 ms yield
budget is a cooperative target, not a guarantee for initialization or every
individual operation.

Detailed target: at most 128 pages (32 low-memory) at zoom 0 and closer. Wider
views generate overview only and retain explored detail. Overview selection caps
at 128 pages. The raw cache eviction target is 32 MiB with live/visible pins;
temporary pinned data, partial/live replies, worker state, the 32 MiB raster cache
(8 MiB low-memory), and up to 16 MiB of viewport backing pixels (4 MiB low-memory)
are separate costs. This is not a 32 MiB total-memory promise.

Evidence: `runtime/zoom-production/zoom-new-desktop-1-false.json` and screenshots
in the private Hytale investigation workspace. These five runs precede the last
same-map in-flight tree-toggle ownership edge fix; final post-fix high-DPI/web
stress results are recorded below. That fix does not change the ordinary
generation/rendering path exercised by the five-run comparison.

Use `scripts/verify-zoom.cjs --out=<private-output-directory>` to repeat the checks;
add `--runs=5`, `--dpr=2`, `--low`, `--web --url=http://localhost:3000`, or `--stress`.
Diagnostics require `?hytaleDebug=1` and remain local. The script captures local
coverage/job counters and warm-frame samples; no always-on telemetry was added.

### Final host and stress verification

Post-fix browser checks pass on the final production renderer and the existing
Next.js development website. These are individual functional/interaction runs,
not a claim of cold performance parity between hosts or devices.

| Browser check | First warm canvas transform | Warm rAF interval p95 | Warm long tasks |
| --- | ---: | ---: | ---: |
| DPR 2 desktop + stress | 50.4 ms | 16.7 ms | 0 |
| Low-memory policy, 980x720 | 40.3 ms | 16.7 ms | 0 |
| Next.js development web | 58.1 ms | 16.8 ms | 0 |
| Mobile-width web, 390x844 | 44.7 ms | 16.7 ms | 0 |

The first-transform timings include Playwright action scheduling. Frame intervals
measure the observed warm sequence, not every application interaction. First
cosmetic raster creation (for example the initial tree toggle) can still take
about 60 ms on a large view; further raster/worker rendering optimization remains
possible. No long tasks occurred during the measured warm zoom sequences.

The DPR 2 stress run covers -7→2, verifies that hiding trees changes actual canopy
pixels even at minimum zoom, cancels two distant pans and a seed change, and
checks the share link against the selected engine. The mobile-width check verifies
no horizontal overflow and one retained raster canvas across Settings/Map tabs.
The low-memory policy uses two workers and at most 32 detail pages; its tour raw
cache is about 5.3 MB, raster cache 5.1 MB and viewport surface 1.46 MB. The high-DPI
viewport surface is 14.47 MB, below the 16 MiB cap. Every run records zero page
errors and zero generation API requests.

All five supported frozen kernels execute a 64-sample step-1 detail page and an
aligned 32-sample step-4 overview successfully, including negative coordinates.
The source/terrain sample lookup agrees inside each retained page. This tests the
historical adapters without rewriting their archived code or capabilities.

The production renderer build passes; affected Hytale lint has zero errors and
zero warnings. Chassis and whitespace checks pass. The global i18n guard still
fails solely because its existing hardcoded-Spanish baseline is 32 while the
actual count is 30; it reports zero missing/orphan/dangling keys. That unrelated
baseline was not changed. New Hytale status/hint strings are present in es/en.

Evidence is under private `runtime/zoom-stress`, `runtime/zoom-low`,
`runtime/zoom-web` and `runtime/zoom-mobile`. The duplicate Next.js startup attempt
detected the existing development-server lock and exited; web checks reused the
existing server. No API/Java generation service, production deployment or native
Tauri release-installation test was performed. The mobile/low-memory checks are
browser emulations, not measurements on physical mobile hardware.

### Historical measurements below

The remaining sections document the earlier tile renderer and its validation.
Their tile counts, cache behavior and first-partial-update timings are historical,
not measurements of the new compositor. Current platform results are listed
above/below this revision section rather than inferred from historical tests.

## Correctness and detail

- 29 tests pass in 11 files, including Java reference parity, exact 32-bit-word
  hashing versus the BigInt reference, non-monotonic threshold inversion,
  dense biome-boundary shortcuts, progressive canopy snapshots, nearby-detail
  scheduling, worker locality with work stealing, cancellation of late progress
  and completed-grid cache isolation.
- Existing Java coverage remains green: 248 points across 8 seeds, spawn and
  unique temple XYZ, and 648 tile samples including borders and fluid masks.
- Another 248 Java comparisons verify top-material selection, raw biome tint
  and environment selection. The captured ground-colour fixture protects the
  reinterpretation of the source colour formula; it is not an independent
  capture of fully generated native-map pixels.
- Native tree checks match 587 placements and 131,072 canopy height/material
  columns in 128 chunks across eight seeds. They include square/hex grids,
  negative coordinates, 220 selected variants, overlapping canopies and a
  child-prefab composition. The probe pastes native trees into air; it does not
  claim full-world/native-map pixel parity. The exported catalog contains 278
  tree-bearing entries, 905 reachable tree stencils and 405,403 block records.
- Trees appear in close terrain detail (sample step <=4); coarse views and fast
  previews use terrain only. Painting tests cover the tree toggle and water
  occlusion. Cache crop tests include the canopy height/colour buffers.
- All 270 biome overview/material models compile and probe successfully. New
  interpolation radii above the verified maximum of 5 fail the pack builder.
- The raster inversion is fixed: Leaflet's tile Y equals world tile Z, and both
  screen rows and data rows increase toward positive Z. Tests cover multiple
  positive and negative tiles. Browser checks confirm that raster coordinates
  and displayed mouse coordinates agree.
- The default view uses natural terrain colours, radius-four tint blending,
  Hytale's eight-neighbour relief/sun direction and fluid-depth colouring.
  Tar and lava use opaque depth shading; empty fluid IDs are not painted as
  fluid materials. This is a top-material overview plus projected tree stencils;
  static layers, ice caps, caves, cover and building occlusion are not fully ported.
- Detail grids are up to 64x64 rather than 16x16: 16 times as many samples.
  At close zoom, each data sample is one block. Pixel shading supports DPR up
  to 2 without changing world-coordinate geometry. Biome/zone views remain.

## Measured browser behaviour

The tree optimization uses a matched production-renderer comparison: local
headless Chromium, 1440x1000, DPR 1, seed 12345, the same default camera/zoom,
72 tiles and four workers. Each run starts a fresh browser context/worker pool.
No Next.js compilation or other verification task ran during the final timing.

| Tree viewer | Before (`9d5320ce5e8cc97a`) | Optimized (`38ae4f58a07cb22f`) |
|---|---:|---:|
| First visible preview | 1,180 ms | 1,295 ms |
| First full-resolution terrain result displayed | 7,132 ms | 2,927 ms |
| First tree-detail grid update | 7,132 ms | 3,071 ms |
| Entire viewport completed | 42,497 ms | 30,688 ms |

Full completion improves by **28%**, and the first tree-detail update arrives
**57% earlier**. The new update is partial; the old result contained a tile's
entire tree pass. These timestamps measure delivered grids, not the first
nonempty leaf pixel. Both runs have zero page errors. An independent baseline
run completed in 43,460 ms. Timing varies with hardware and competing work;
running a Next.js compile concurrently noticeably distorted an earlier trial.

A separate single-threaded benchmark of four adjacent dense 64x64, step-1 forest
tiles reduced tree projection/placement work from 2,553 ms to 1,959 ms (23%).
Total terrain plus tree work for those tiles fell from 4,962 ms to 4,216 ms (15%).
Canopy counts stayed identical. Correctness is established separately by the
native fixtures, not by counts or timing. Do not substitute a wider step-2
benchmark for the actual dense default view: the rejected-point costs differ.

The optimized pool prefers nearby tiles within each viewport sector, with work
stealing and a bounded priority window. It reuses per-worker biome/candidate and
projected-chunk caches. Canopy progress is cloned at most ten times per second
per worker; unchanged canopies skip canvas repainting. Final buffers transfer
once, and only completed grids enter the session cache. Cached zoom previews
with trees remain visible until refinement completes.

The final production-renderer navigation check cancels two in-flight distant
pans and an in-flight seed change, completes all 72 tiles, and verifies that
the tree toggle changes 70 tiles and the share link pins the optimized engine.
There are no page errors or generation API requests. Returning to the default
seed/camera after that larger tour took 13,354 ms: the bounded cache had not
retained that entire viewport. Do not apply the historical 202 ms terrain-only
cached-revisit result below to arbitrary tree-view navigation.

Historical terrain-only measurements for engine `a7f666f05e20f716`, local
headless Chromium, 1440x1000 viewport, seed 12345, four workers. These timings
do not describe the subsequent tree engine:

| Build/view | First visible tile | Full refinement |
|---|---:|---:|
| Original production viewer/default view | 1,893 ms | 20,686 ms |
| New production terrain/default view | 1,377 ms | 11,443 ms |

These defaults use different zooms: the new default is a close block-level
terrain view, whereas the original starts zoomed out. The table describes the
user's initial experience and is not a same-camera or same-resolution benchmark.
The new final grids contain up to 16 times as many data samples per tile.

A browser check switched to seed 0 and then returned to the fully explored seed
12345 view in **202 ms**, using cached metadata/grids. Repeated panning completed
without page errors. Generation API requests were blocked; none were attempted.
Exact zoom-in quadrants can reuse a previous full grid without regeneration.

The renderer keeps at most 512 raw grids / 32 MiB estimated cache data across
seed changes and tool remounts, with a separate 16-world metadata cache. These
are session-memory caches, not persistent offline browser storage. Workers
terminate on unmount. Hardware concurrency and device memory limit the pool to
1-4 isolates; lower-memory devices use fewer workers.

Cold refinement remains computation-heavy, especially at distant zooms. Native
Hytale maps draw already-generated chunk blocks. No claim of equal cold/native
performance, complete native block-map parity or slow/mobile-device performance
has been established. First previews use uninterpolated heights; background
refinement restores the exact overview height/tint result.

## Integration checks

- All 17 workspaces pass sequential TypeScript checking. The final Hytale
  package also passes a targeted type check with the canopy grid types.
- The production desktop renderer builds and its worker/kernel/profile code
  remains split into lazy chunks. Tree data: 1,469,713 compressed payload bytes
  (1.40 MiB), 86,771 graph nodes. The production lazy data module is 1,959.66 kB /
  1,466.54 kB gzip. All three supported earlier engines remain available; the
  optimized kernel reuses the existing tree data rather than adding a new pack.
- Next.js and the desktop renderer use the same package. Fresh browser checks
  pass in both hosts with generation API requests blocked. The final Next.js
  tree check covers rendering, forest focus, the visibility toggle and share
  links, with no page errors or generation API requests. The earlier terrain
  integration checks also cover inspection and seed changes.
- Hytale lint has no errors. The existing React Compiler warning about the
  effect-local Leaflet class remains; it runs without compiler optimization.

Unrelated repository gate issues recorded previously remain: two Prettier
errors in `tcgpocket/tcg.facade.service.spec.ts`, and the i18n guard's stale
hardcoded-Spanish baseline of 32 versus an actual count of 30. The new layout and
tree labels are provided in both locales. No production environment variables
were introduced.

No deployment or native Tauri release-installation test was performed.

## Layout and tree browser checks

The shared Hytale page now uses Minecraft Schematics' compact ToolStrip chassis,
16-pixel settings padding/gaps, 21rem / 18.75rem side panes and Settings/Map tabs
on narrow viewports. Checks cover 1440, 980 and 390 pixel widths, no horizontal
overflow, and preservation of the map canvas across tab switches.

The desktop browser check loads the new engine, focuses a forest, verifies that
the Trees toggle changes canvas pixels, and checks the share link. Generation
API requests are blocked. The source investigation and remaining structure scope
are documented in `TREES-AND-STRUCTURES.md`.

The same check passes against the Next.js development website and the final
production desktop renderer. Both report 72 full tiles, 70 tiles changed by the
tree toggle, zero page errors and zero generation API requests. The mobile web
check confirms a 390px document width, no overflow, and a retained map element
across tab switches. The portable `verify-client.mjs --trees` update workflow
also completes against a fresh private native process with zero failures.

After the tree performance changes, the final Next.js development check again
passes with engine `38ae4f58a07cb22f`, 72 completed tiles, 70 changed by the tree
toggle, and zero page errors/generation requests. Final gates: 29 package tests,
all 17 sequential workspace type checks, production renderer build, chassis
guard and diff whitespace check pass. Hytale lint has no errors and retains its
existing effect-local Leaflet class warning.

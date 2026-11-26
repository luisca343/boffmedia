# Tree and structure investigation — stable Hytale 0.7.2 V1

The page uses the same compact `ToolStrip` / `ToolSeal` / `ToolTitle` chassis as
Minecraft Schematics, a padded settings pane, and Settings/Map tabs below 821px.
The map stays mounted while switching tabs. The host still owns viewport sizing.

## Why trees were missing

The previous evaluator stops at the terrain's overview height and top material.
Hytale's native `ImageBuilder.generateImageAsync` instead reads the generated
chunk's heightmap and the block at that height. Heightmap updates include blocks
whose opacity is not `Transparent`, so leaf blocks can become the visible top.
The native map does not add a separate generic tree-icon layer.

Relevant source paths, relative to the matching Hytale source checkout:

- `HytaleServer/CoreServer/src/main/java/com/hypixel/hytale/server/core/universe/world/worldmap/provider/chunk/ImageBuilder.java`
- `HytaleServer/CoreServer/src/main/java/com/hypixel/hytale/server/core/universe/world/chunk/heightmap/HeightmapColumn.java`
- `HytaleServer/WorldGenerator/src/main/java/com/hypixel/hytale/server/worldgen/chunk/ChunkGeneratorExecution.java`
- `HytaleServer/WorldGenerator/src/main/java/com/hypixel/hytale/server/worldgen/chunk/populator/PrefabPopulator.java`
- `HytaleServer/WorldGenerator/src/main/java/com/hypixel/hytale/server/worldgen/prefab/PrefabPasteUtil.java`
- `HytaleServer/ProceduralLibrary/src/main/java/com/hypixel/hytale/procedurallib/logic/point/PointGenerator.java`
- `HytaleServer/CoreServer/src/main/java/com/hypixel/hytale/server/core/prefab/selection/buffer/impl/PrefabBuffer.java`

`ChunkGeneratorExecution.execute` runs layers/covers, caves, prefabs and water.
Trees are prefab entries. For example, `Tile.Forest_Birch.json` selects weighted
Birch, Beech and Oak stages, with their own placement grids and masks. The same
biome also declares ruins, hunting cabins/camps, outposts and other monuments.

## Approved first pass: trees

The resolved catalog has 278 tree-bearing placement entries in 138 biomes.
There are 865 directly referenced tree variants and another 40 variants reached
through child prefabs: 905 stencils in the client pack. Eleven directly referenced
variants contain children. Their exported stencils contain 405,403 block records.

The client reproduces original biome IDs and entry ordinals, square/hex placement
grids, density/noise masks, weighted prefab selection, rotations, height and
deep-search rules, parent/ground-cover checks, and tree-to-tree replacement masks.
These details include the runtime's cover RNG consumption for constant parent
conditions and singleton weighted maps' omission of an RNG draw.

Air blocks are retained: a later prefab can clear an earlier canopy. Each worker
reuses a 32x32x320 block stencil, then keeps only each chunk's visible
tree heights/materials. Child prefab selection and inherited height conditions
are reproduced. Entity data, gameplay scripts, models and textures are omitted.
Map colours use the existing native-style particle/tint and relief calculations.

Trees appear by default in the terrain layer at sample steps 1, 2 and 4 (zoom -1
through 2). The Trees checkbox repaints cached grids. Coarse views and initial
fast previews show terrain; full close detail adds trees. The per-worker canopy
cache retains at most 128 compact chunks. Existing grid cache accounting includes
canopy buffers. All generation remains local in browser/desktop workers.

The optimized engine caches coarse biome lookups and complete placement
decisions, including rejected points, within each seeded world. Cache keys retain
the original biome/entry identity; native enumeration and paste order are kept.
An empty chunk skips voxel allocation/scanning. Occupied chunks scan only touched
column heights, with compiled replacement masks and numeric opacity lookup.
The full terrain grid is shown as soon as it is ready, followed by canopy chunks
from the tile center outward. Worker snapshots are cloned at most ten times per
second; the final result transfers its buffers and enters the normal cache.
Cancelled jobs cannot repaint a newer view. Nearby detail jobs interleave with
farther previews so trees do not wait for a viewport-wide preview barrier.
Workers prefer nearby jobs in the same viewport sector to reuse shared native
chunks, but steal work when their sector has no eligible queued jobs. Updates
whose canopy buffers have not changed do not repaint the canvas. Cached zoom
previews that already have trees remain visible until their refinement completes.

Private `TreeProbe` runs the real collector and pastes accepted trees into empty
chunks. Its captured fixtures cover 128 chunks across eight seeds, 587 placements,
131,072 height/material columns and 220 selected variants, including a child
prefab and overlapping canopies. These match the client. The existing independent
climate, material and landmark comparisons also remain applicable.

### Accuracy boundary

The native tree probe isolates tree prefabs. It is not a capture of complete
native map pixels after all world generation. The viewer composites those tree
stencils onto the existing terrain overview. Static layers, terrain carving,
caves, surface cover and building blocks can change the final native surface or
occlude a canopy. Current placement/noise avoidance rules are included; building
roof/volume occlusion requires the subsequent structure pass. Player edits and
trees grown after world generation cannot be predicted from the seed alone.

## Updating and validating trees

The normal reference `/profile` remains terrain-only for comparison. With the
private reference started using `HYTALE_SEED_VERIFY=1`, authenticated
`GET /decoration-profile` exports the resolved tree rules/stencils. Authenticated
`POST /tree-probe` accepts the reference engine, signed-long seed, chunkX and
chunkZ and returns native tree positions and isolated canopy columns. Never
deploy these development endpoints as production generation services.

Feed the decoration profile and matching engine metadata to `build-profile.mjs`.
It retains the original entry ordinals while pruning unrelated prefab rules.
It validates all active overview and tree models before freezing a new kernel
and data pair. Retain every supported old pair and refresh the native fixtures.

The initial tree subset deliberately rejects changed placement flags, category
priorities, unique-exclusion radii, base checks, child height fitting, block
probabilities and block IDs beyond the verified stencil format. Current tree
stencils have no probabilistic blocks. A future update activating these branches
must extend and validate the port before publishing the new profile.

## Subsequent structure pass

The same prefab framework can support rocks, ruins, camps/outposts and building
footprints. This needs resolved data for the selected families, their children,
unique-prefab exclusion, fitting/submergence/base checks where active, and
compositing their blocks with terrain and trees. Location markers and roof/block
footprints are separate product choices. Validate placement and map-visible
columns against native generation for each enabled family before exposing it.

General building generation is not enabled by the tree pass. Spawn and the unique
temple retain their existing location markers.

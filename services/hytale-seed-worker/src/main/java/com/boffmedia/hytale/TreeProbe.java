package com.boffmedia.hytale;

import com.hypixel.hytale.math.util.ChunkUtil;
import com.hypixel.hytale.server.worldgen.chunk.ChunkGenerator;
import com.hypixel.hytale.server.worldgen.chunk.ChunkGeneratorExecution;
import com.hypixel.hytale.server.worldgen.chunk.populator.PrefabPopulator;
import com.hypixel.hytale.server.core.universe.world.worldgen.GeneratedChunk;
import com.hypixel.hytale.server.worldgen.loader.WorldGenPrefabSupplier;
import com.hypixel.hytale.server.core.prefab.PrefabRotation;
import java.util.*;

/** Private verification only: run the real V1 collector, then paste trees in isolation. */
final class TreeProbe {
    static Object sample(ChunkGenerator generator, int seed, int chunkX, int chunkZ) throws Exception {
        if (Math.abs(chunkX) > 60000 || Math.abs(chunkZ) > 60000) throw new IllegalArgumentException("Chunk bounds");
        var chunk = new GeneratedChunk();
        chunk.getBlockChunk().setCoordinates(ChunkUtil.indexChunk(chunkX, chunkZ), chunkX, chunkZ);
        var execution = new ChunkGeneratorExecution(seed, generator, chunk);
        var populator = new PrefabPopulator();
        set(populator, "worldSeed", seed);
        set(populator, "uniquePrefabs", generator.getUniquePrefabs(seed));
        call(populator, "collectBiomes", seed, execution);
        call(populator, "collectPrefabs", seed, execution);
        call(populator, "invalidatePrefabs");
        @SuppressWarnings("unchecked") var candidates = (List<Object>) get(populator, "prefabs");
        var invalidated = (BitSet) get(populator, "invalidated");
        var positions = new ArrayList<Object>();
        var keep = new ArrayList<Object>();
        for (int i = 0; i < candidates.size(); i++) {
            var candidate = candidates.get(i);
            var supplier = (WorldGenPrefabSupplier) get(candidate, "supplier");
            var path = supplier.getPath().toString().replace('\\', '/');
            if (!path.contains("/Trees/") || invalidated.get(i)) continue;
            keep.add(candidate);
            int x = (int) get(candidate, "x"), y = (int) get(candidate, "y"), z = (int) get(candidate, "z");
            var rotation = (PrefabRotation) get(candidate, "rotation");
            var bounds = supplier.getBounds(supplier.get());
            if (x + bounds.getHighBoundX(rotation) < chunkX * 32 || x + bounds.getLowBoundX(rotation) > chunkX * 32 + 31 || z + bounds.getHighBoundZ(rotation) < chunkZ * 32 || z + bounds.getLowBoundZ(rotation) > chunkZ * 32 + 31) continue;
            positions.add(Map.of("x", x, "y", y, "z", z, "rotation", rotation.name(), "path", path.substring(path.indexOf("/Prefabs/") + 9)));
        }
        candidates.clear(); candidates.addAll(keep); invalidated.clear();
        call(populator, "generatePrefabs", seed, execution);
        int[] heights = new int[1024], blocks = new int[1024];
        Arrays.fill(heights, -1);
        for (int z = 0; z < 32; z++) for (int x = 0; x < 32; x++) for (int y = 319; y >= 0; y--) {
            int block = execution.getBlock(x, y, z);
            var type = com.hypixel.hytale.server.core.asset.type.blocktype.config.BlockType.getAssetMap().getAsset(block);
            if (type == null || type.getOpacity() == com.hypixel.hytale.protocol.Opacity.Transparent) continue;
            heights[z * 32 + x] = y; blocks[z * 32 + x] = block; break;
        }
        return Map.of("chunkX", chunkX, "chunkZ", chunkZ, "positions", positions, "heights", heights, "blocks", blocks, "scope", "native-tree-prefabs-pasted-into-air");
    }
    private static Object get(Object object, String name) throws Exception { var f = object.getClass().getDeclaredField(name); f.setAccessible(true); return f.get(object); }
    private static void set(Object object, String name, Object value) throws Exception { var f = object.getClass().getDeclaredField(name); f.setAccessible(true); f.set(object, value); }
    private static void call(Object object, String name, Object... args) throws Exception {
        var method = args.length == 0 ? object.getClass().getDeclaredMethod(name) : object.getClass().getDeclaredMethod(name, int.class, ChunkGeneratorExecution.class);
        method.setAccessible(true); method.invoke(object, args);
    }
}

package com.boffmedia.hytale;

import com.hypixel.hytale.server.worldgen.chunk.ChunkGenerator;
import com.hypixel.hytale.server.worldgen.climate.ClimateMaskProvider;
import com.hypixel.hytale.server.worldgen.biome.Biome;
import com.hypixel.hytale.server.worldgen.biome.CustomBiome;
import com.hypixel.hytale.common.map.IWeightedMap;
import java.lang.reflect.Array;
import java.lang.reflect.Modifier;
import java.util.*;

/** Build-time, seed-independent profile export. No server runtime ships to browsers. */
final class BrowserProfileExport {
    private boolean decorations;
    private final Map<String, Object> decorationBlockStyles = new TreeMap<>();
    private final Map<String, Boolean> treeOpacity = new TreeMap<>();
    private final IdentityHashMap<Object, Integer> ids = new IdentityHashMap<>();
    private final TreeSet<String> types = new TreeSet<>();
    private final List<Object> nodes = new ArrayList<>();
    private final List<Object> originals = new ArrayList<>();
    private static List<Object> comparisonNodes;
    static double noise(int id, int seed, int x, int z) {
        return ((com.hypixel.hytale.procedurallib.property.NoiseProperty) comparisonNodes.get(id)).get(seed, x, z);
    }

    static Object export(ChunkGenerator generator) { return export(generator, false); }

    static Object export(ChunkGenerator generator, boolean decorations) {
        try {
            var out = new BrowserProfileExport();
            out.decorations = decorations;
            var pattern = generator.getZonePatternProvider();
            var mask = (ClimateMaskProvider) pattern.getMaskProvider();
            var roots = new LinkedHashMap<String, Object>();
            roots.put("randomizer", out.walk(field(mask, "randomizer")));
            roots.put("noise", out.walk(field(mask, "noise")));
            roots.put("graph", out.walk(mask.getGraph()));
            roots.put("unique", out.walk(field(mask, "uniqueGenerator")));
            roots.put("pointGenerator", out.walk(field(pattern, "pointGenerator")));
            roots.put("cell2d", out.walk(com.hypixel.hytale.procedurallib.logic.CellularNoise.CELL_2D));
            var zones = new ArrayList<Object>();
            var landmarks = new ArrayList<Object>();
            var fluids = new TreeMap<String, String>();
            var fluidStyles = new TreeMap<String, Object>();
            Map<String, Object> blockStyles = decorations ? out.decorationBlockStyles : new TreeMap<>();
            var environmentStyles = new TreeMap<String, Object>();
            for (var zone : pattern.getZones()) {
                zones.add(Map.of("id", zone.id(), "name", zone.name(), "pattern", out.walk(zone.biomePatternGenerator())));
                for (var biome : zone.biomePatternGenerator().getBiomes()) {
                    addBlockStyle(blockStyles, biome.getLayerContainer().getFilling().blockId());
                    for (var layer : biome.getLayerContainer().getDynamicLayers()) {
                        var layerEntries = (com.hypixel.hytale.server.worldgen.container.LayerContainer.DynamicLayerEntry[]) field(layer, "entries");
                        for (var entry : layerEntries) for (var block : entry.getBlockArray().getEntries()) addBlockStyle(blockStyles, block.getBlockEntry().blockId());
                    }
                    var environments = biome.getEnvironmentContainer();
                    var environmentEntries = new ArrayList<Object>();
                    environmentEntries.add(field(environments, "defaultEntry"));
                    for (var entry : (Object[]) field(environments, "entries")) environmentEntries.add(entry);
                    for (var entry : environmentEntries) {
                        @SuppressWarnings("unchecked") var weighted = (IWeightedMap<Integer>) field(entry, "environmentMapping");
                        weighted.forEachEntry((id, weight) -> {
                            var environment = com.hypixel.hytale.server.core.asset.type.environment.config.Environment.getAssetMap().getAsset(id);
                            if (environment != null) environmentStyles.put(Integer.toString(id), Map.of("waterTint", rgb(environment.getWaterTint())));
                        });
                    }
                }
                for (var biome : zone.biomePatternGenerator().getBiomes()) for (var water : biome.getWaterContainer().getEntries()) {
                    var fluid = com.hypixel.hytale.server.core.asset.type.fluid.Fluid.getAssetMap().getAsset(water.getFluid());
                    if (fluid != null) {
                        fluids.put(Integer.toString(water.getFluid()), fluid.getId());
                        fluidStyles.put(Integer.toString(water.getFluid()), Map.of("color", rgb(fluid.getParticleColor()), "water", fluid.hasEffect(com.hypixel.hytale.protocol.ShaderType.Water)));
                    }
                }
                var generators = (com.hypixel.hytale.server.worldgen.prefab.unique.UniquePrefabGenerator[]) field(zone.uniquePrefabContainer(), "generators");
                for (var unique : generators) {
                    if (!Set.of("Spawn", "Temple").contains(unique.getName())) continue;
                    var config = unique.getConfiguration();
                    var rotations = (com.hypixel.hytale.server.core.prefab.PrefabRotation[]) field(config, "rotations");
                    if (rotations.length != 1) throw new IllegalArgumentException("Client landmark export requires a fixed rotation");
                    var offset = config.getSpawnOffset();
                    landmarks.add(Map.of("zone", zone.name(), "name", unique.getName(), "rotation", rotations[0].name(), "isSpawn", config.isSpawnLocation(), "offsetX", offset.x, "offsetY", offset.y, "offsetZ", offset.z));
                }
            }
            var colors = new TreeMap<String, Object>();
            var mapping = (Map<?, ?>) field(field(pattern, "zoneColorMapping"), "mapping");
            for (var entry : mapping.entrySet()) {
                var names = new ArrayList<String>();
                for (int i = 0; i < Array.getLength(entry.getValue()); i++) {
                    names.add(((com.hypixel.hytale.server.worldgen.zone.Zone) Array.get(entry.getValue(), i)).name());
                }
                colors.put(entry.getKey().toString(), names);
            }
            roots.put("zones", zones); roots.put("colors", colors); roots.put("landmarks", landmarks); roots.put("fluids", fluids);
            roots.put("blockStyles", blockStyles); roots.put("fluidStyles", fluidStyles); roots.put("environmentStyles", environmentStyles);
            if (decorations) roots.put("treeOpacity", out.treeOpacity);
            comparisonNodes = out.originals;
            return Map.of("schema", 1, "provider", "Hytale", "config", "Default", "roots", roots, "nodes", out.nodes, "types", out.types);
        } catch (ReflectiveOperationException error) { throw new IllegalStateException("Profile export failed", error); }
    }

    private static int rgb(com.hypixel.hytale.protocol.Color color) {
        return color == null ? 0xffffff : ((color.red & 255) << 16) | ((color.green & 255) << 8) | (color.blue & 255);
    }
    private static void addBlockStyle(Map<String, Object> styles, int id) {
        var block = com.hypixel.hytale.server.core.asset.type.blocktype.config.BlockType.getAssetMap().getAsset(id);
        if (block == null) return;
        var tint = block.getTintUp();
        styles.put(Integer.toString(id), Map.of("name", block.getId(), "particle", rgb(block.getParticleColor()), "tint", rgb(tint != null && tint.length > 0 ? tint[0] : null), "biomeTint", block.getBiomeTintUp()));
    }

    private Object walk(Object value) throws ReflectiveOperationException {
        if (value == null || value instanceof String || value instanceof Boolean) return value;
        if (value instanceof Number number) {
            if (number instanceof Double d && !Double.isFinite(d)) return d.toString();
            if (number instanceof Float f && !Float.isFinite(f)) return f.toString();
            return number;
        }
        if (value instanceof Enum<?> item) return item.name();
        if (value.getClass().isArray()) {
            var list = new ArrayList<Object>();
            for (int i = 0; i < Array.getLength(value); i++) list.add(walk(Array.get(value, i)));
            return list;
        }
        if (value instanceof Collection<?> collection) {
            var list = new ArrayList<Object>();
            for (var entry : collection) list.add(walk(entry));
            return list;
        }
        var existing = ids.get(value);
        if (existing != null) return Map.of("ref", existing);
        int id = nodes.size(); ids.put(value, id);
        originals.add(value);
        var node = new LinkedHashMap<String, Object>(); nodes.add(node);
        String className = value.getClass().getName();
        if (className.contains("$$Lambda")) {
            var captured = Arrays.stream(value.getClass().getDeclaredFields()).filter(f -> !Modifier.isStatic(f.getModifiers())).toArray(java.lang.reflect.Field[]::new);
            if (className.contains("DensityPointEvaluator$$Lambda")) {
                node.put("type", "DensityCondition");
                if (captured.length > 1) throw new IllegalArgumentException("Unexpected density capture");
                if (captured.length == 1) { captured[0].setAccessible(true); node.put("threshold", walk(captured[0].get(value))); }
            } else if (className.contains("DistancePointEvaluator$$Lambda")) {
                if (captured.length != 1) throw new IllegalArgumentException("Unexpected distance capture");
                captured[0].setAccessible(true); node.put("type", "DistanceModifier"); node.put("range", walk(captured[0].get(value)));
            } else throw new IllegalArgumentException("Unsupported captured function " + className);
            return Map.of("ref", id);
        }
        String type = value.getClass().getSimpleName();
        if (type.isEmpty()) type = value.toString().replace("{}", "");
        node.put("type", type); types.add(type);
        if (value instanceof com.hypixel.hytale.server.worldgen.container.PrefabContainer.PrefabContainerEntry entry) entry.getExtents();
        if (value instanceof Biome biome) {
            node.put("biomeId", biome.getId()); node.put("name", biome.getName()); node.put("color", biome.getMapColor() & 0xffffff);
            node.put("interpolation", walk(biome.getInterpolation()));
            node.put("heightmapNoise", walk(biome.getHeightmapNoise()));
            node.put("heightmapInterpreter", walk(biome.getHeightmapInterpreter()));
            node.put("fadeContainer", walk(biome.getFadeContainer()));
            node.put("waterContainer", walk(biome.getWaterContainer()));
            node.put("tintContainer", walk(biome.getTintContainer()));
            node.put("environmentContainer", walk(biome.getEnvironmentContainer()));
            var layers = biome.getLayerContainer();
            var surfaceLayers = new ArrayList<Object>();
            for (var layer : layers.getDynamicLayers()) surfaceLayers.add(Map.of("condition", walk(field(layer, "mapCondition")), "entries", walk(field(layer, "entries"))));
            node.put("surfaceLayers", Map.of("filling", layers.getFilling().blockId(), "layers", surfaceLayers));
            if (decorations) {
                node.put("prefabContainer", walk(biome.getPrefabContainer()));
                node.put("coverContainer", walk(biome.getCoverContainer()));
                var treeEntries = new ArrayList<Object>();
                if (biome.getPrefabContainer() != null) {
                    int ordinal = 0;
                    for (var entry : biome.getPrefabContainer().getEntries()) {
                        ordinal++;
                        if (Arrays.stream(entry.getPrefabs().internalKeys()).anyMatch(prefab -> prefab.getPath().toString().replace('\\', '/').contains("/Trees/"))) treeEntries.add(Map.of("index", ordinal, "entry", walk(entry)));
                    }
                }
                node.put("treeEntries", treeEntries);
            }
            if (biome instanceof CustomBiome custom) node.put("customBiomeGenerator", walk(custom.getCustomBiomeGenerator()));
        } else if (value instanceof com.hypixel.hytale.server.worldgen.loader.WorldGenPrefabSupplier supplier) {
            node.put("type", "PrefabAsset");
            node.put("name", supplier.getPrefabName());
            var path = supplier.getPath().toString().replace('\\', '/');
            node.put("path", path.substring(path.indexOf("/Prefabs/") + "/Prefabs/".length()));
            boolean tree = path.contains("/Trees/");
            node.put("tree", tree);
            var buffer = supplier.get();
            if (buffer == null) throw new IllegalArgumentException("Unavailable prefab " + supplier.getPrefabName());
            var bounds = supplier.getBounds(buffer);
            node.put("bounds", List.of(bounds.getLowBoundX(), buffer.getMinY(), bounds.getLowBoundZ(), bounds.getHighBoundX(), buffer.getMaxY(), bounds.getHighBoundZ()));
            node.put("childCount", buffer.getChildPrefabs().length);
            node.put("columnCount", buffer.getColumnCount());
            if (tree) {
                var columns = new ArrayList<Object>();
                // Keep native column/chance iteration order. The probability RNG is
                // sequential and is consumed even by blocks below the visible top.
                var current = new ArrayList<List<Object>>(); current.add(null);
                buffer.forEachRaw((x, z, count, unused) -> {
                    var column = new ArrayList<Object>();
                    column.add(x); column.add(z); column.add(Integer.MIN_VALUE); column.add(0);
                    column.add(new ArrayList<Object>()); column.add(new ArrayList<Object>()); columns.add(column); current.set(0, column); return true;
                }, (x, y, z, maskBits, block, chance, holder, support, rotation, filler, unused) -> {
                    var style = com.hypixel.hytale.server.core.asset.type.blocktype.config.BlockType.getAssetMap().getAsset(block);
                    boolean visible = style != null && style.getOpacity() != com.hypixel.hytale.protocol.Opacity.Transparent;
                    treeOpacity.put(Integer.toString(block), visible);
                    if (visible) addBlockStyle(decorationBlockStyles, block);
                    @SuppressWarnings("unchecked") var probabilities = (List<Object>) current.get(0).get(4);
                    @SuppressWarnings("unchecked") var voxels = (List<Object>) current.get(0).get(5);
                    voxels.add(y); voxels.add(block);
                    if (chance < 1) probabilities.add(List.of(y, visible ? block : 0, chance));
                    else if (visible && y >= (Integer) current.get(0).get(2)) { current.get(0).set(2, y); current.get(0).set(3, block); }
                }, (x, y, z, fluid, level, unused) -> {
                    if (fluid != 0) throw new IllegalArgumentException("Tree prefab fluid needs a map projection: " + supplier.getPrefabName());
                }, null, null);
                node.put("columns", columns);
                var children = new ArrayList<Object>();
                for (var child : buffer.getChildPrefabs()) {
                    var childNode = new LinkedHashMap<String, Object>();
                    childNode.put("x", child.getX()); childNode.put("y", child.getY()); childNode.put("z", child.getZ());
                    childNode.put("fitHeightmap", child.isFitHeightmap()); childNode.put("inheritSeed", child.isInheritSeed()); childNode.put("inheritHeightCondition", child.isInheritHeightCondition());
                    childNode.put("rotation", child.getRotation().name());
                    childNode.put("prefabs", walk(supplier.getLoader().get(child.getPath())));
                    childNode.put("defaultWeight", field(child.getWeights(), "defaultWeight"));
                    childNode.put("weights", walk(field(child.getWeights(), "weightsLookup")));
                    children.add(childNode);
                }
                node.put("children", children);
            }
        } else if (value instanceof com.hypixel.hytale.server.worldgen.util.condition.BlockMaskCondition mask) {
            if (mask == com.hypixel.hytale.server.worldgen.util.condition.BlockMaskCondition.DEFAULT_TRUE) node.put("always", true);
            else if (mask == com.hypixel.hytale.server.worldgen.util.condition.BlockMaskCondition.DEFAULT_FALSE) node.put("always", false);
            else { node.put("defaultMask", walk(field(mask, "defaultMask"))); node.put("specificMasks", walk(field(mask, "specificMasks"))); }
        } else if (value instanceof IWeightedMap<?> weighted) {
            node.put("type", "WeightedMap");
            var entries = new ArrayList<Object>();
            weighted.forEachEntry((item, weight) -> { try { entries.add(Map.of("value", walk(item), "weight", weight)); } catch (ReflectiveOperationException error) { throw new IllegalStateException(error); } });
            node.put("entries", entries);
        } else if (value instanceof Map<?, ?> map) {
            node.put("type", "Map"); var entries = new TreeMap<String, Object>();
            for (var entry : map.entrySet()) entries.put(entry.getKey().toString(), walk(entry.getValue()));
            node.put("entries", entries);
        } else {
            String name = value.getClass().getName();
            if (!(name.startsWith("com.hypixel.hytale.procedurallib.") || name.startsWith("com.hypixel.hytale.server.worldgen.") || name.startsWith("org.joml."))) throw new IllegalArgumentException("Unsupported export type " + name);
            for (Class<?> cls = value.getClass(); cls != Object.class; cls = cls.getSuperclass()) {
                var fields = cls.getDeclaredFields(); Arrays.sort(fields, Comparator.comparing(java.lang.reflect.Field::getName));
                for (var property : fields) {
                    if (Modifier.isStatic(property.getModifiers()) || property.isSynthetic()) continue;
                    // Type-to-id lookup has ClimateType object keys; id2TypeLookup is the authoritative exported array.
                    if (Set.of("type2IdLookup", "seedResource", "supplier2d", "supplier3d", "noiseSupplier").contains(property.getName())) continue;
                    property.setAccessible(true);
                    node.put(property.getName(), walk(property.get(value)));
                }
            }
        }
        return Map.of("ref", id);
    }

    static Object field(Object value, String name) throws ReflectiveOperationException {
        for (Class<?> cls = value.getClass(); cls != null; cls = cls.getSuperclass()) {
            try { var property = cls.getDeclaredField(name); property.setAccessible(true); return property.get(value); }
            catch (NoSuchFieldException ignored) { }
        }
        throw new NoSuchFieldException(value.getClass().getName() + "." + name);
    }
}

package com.boffmedia.hytale;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.hypixel.hytale.server.core.event.events.BootEvent;
import com.hypixel.hytale.server.core.HytaleServer;
import com.hypixel.hytale.math.util.ChunkUtil;
import com.hypixel.hytale.server.core.asset.type.fluid.Fluid;
import com.hypixel.hytale.server.core.plugin.JavaPlugin;
import com.hypixel.hytale.server.core.plugin.JavaPluginInit;
import com.hypixel.hytale.server.worldgen.HytaleWorldGenProvider;
import com.hypixel.hytale.server.worldgen.chunk.ChunkGenerator;
import com.hypixel.hytale.server.worldgen.util.ChunkWorkerThreadFactory;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.InputStreamReader;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/** Original Boffmedia adapter. The separately supplied Hytale runtime owns generation. */
public final class SeedViewerPlugin extends JavaPlugin {
    private static final Gson JSON = new Gson();
    private static final int LIMIT = 2_000_000;
    private final ThreadPoolExecutor httpExecutor = new ThreadPoolExecutor(4, 4, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(16));
    private final Map<String, byte[]> tiles = new LinkedHashMap<>(128, .75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, byte[]> entry) { return size() > 128; }
    };
    private ThreadPoolExecutor computeExecutor;
    private HttpServer http;
    private ChunkGenerator generator;
    private JsonObject engine;
    private byte[] authorization;

    public SeedViewerPlugin(JavaPluginInit init) { super(init); }

    @Override protected void setup() {
        if (!"1".equals(System.getenv("HYTALE_SEED_WORKER"))) throw new IllegalStateException("This adapter must run in its dedicated worker process");
        // This isolated service never needs a gameplay world.
        HytaleServer.get().getConfig().getDefaults().setWorld(null);
        getEventRegistry().register(BootEvent.class, event -> startViewer());
    }

    private void startViewer() {
        try {
            String token = System.getenv("HYTALE_SEED_TOKEN");
            if (token == null || token.length() < 32) throw new IllegalStateException("HYTALE_SEED_TOKEN must contain at least 32 characters");
            authorization = ("Bearer " + token).getBytes(StandardCharsets.UTF_8);
            try (var input = getClass().getResourceAsStream("/engine.json")) {
                if (input == null) throw new IllegalStateException("Missing build-time engine manifest");
                engine = JSON.fromJson(new InputStreamReader(input, StandardCharsets.UTF_8), JsonObject.class);
            }
            var provider = HytaleWorldGenProvider.CODEC.getDefaultValue();
            generator = (ChunkGenerator) provider.getGenerator();
            computeExecutor = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(8), new ChunkWorkerThreadFactory(generator, "Boffmedia-%d-Sampler-%d"));
            engine.addProperty("configVersion", provider.getVersion().toString());
            engine.addProperty("chunkSize", 32);
            engine.addProperty("maxCoordinate", LIMIT);
            engine.addProperty("accuracy", "terrain-overview");
            engine.add("structureCategories", JSON.toJsonTree(List.of("spawn", "temple")));
            http = HttpServer.create(new InetSocketAddress(env("HYTALE_SEED_HOST", "127.0.0.1"), Integer.parseInt(env("HYTALE_SEED_PORT", "34315"))), 16);
            http.setExecutor(httpExecutor);
            http.createContext("/", this::handle);
            http.start();
            getLogger().atInfo().log("Boffmedia seed worker ready: " + engine.get("id").getAsString());
        } catch (Exception error) {
            throw new IllegalStateException("Cannot start Boffmedia seed worker", error);
        }
    }

    private void handle(HttpExchange exchange) {
        try {
            String supplied = exchange.getRequestHeaders().getFirst("Authorization");
            if (supplied == null || !MessageDigest.isEqual(authorization, supplied.getBytes(StandardCharsets.UTF_8))) {
                send(exchange, 401, JSON.toJson(Map.of("error", "unauthorized")).getBytes(StandardCharsets.UTF_8)); return;
            }
            String path = exchange.getRequestURI().getPath();
            if (path.equals("/engine") && exchange.getRequestMethod().equals("GET")) { send(exchange, 200, bytes(engine)); return; }
            if (path.equals("/profile") && exchange.getRequestMethod().equals("GET") && "1".equals(System.getenv("HYTALE_SEED_VERIFY"))) {
                send(exchange, 200, computeExecutor.submit(() -> bytes(BrowserProfileExport.export(generator))).get()); return;
            }
            if (path.equals("/decoration-profile") && exchange.getRequestMethod().equals("GET") && "1".equals(System.getenv("HYTALE_SEED_VERIFY"))) {
                send(exchange, 200, computeExecutor.submit(() -> bytes(BrowserProfileExport.export(generator, true))).get()); return;
            }
            boolean verify = (path.equals("/verify") || path.equals("/probe") || path.equals("/tree-probe")) && "1".equals(System.getenv("HYTALE_SEED_VERIFY"));
            if (!exchange.getRequestMethod().equals("POST") || !(path.equals("/world") || path.equals("/tile") || path.equals("/inspect") || verify)) {
                send(exchange, 404, bytes(Map.of("error", "not_found"))); return;
            }
            byte[] body = exchange.getRequestBody().readNBytes(4097);
            if (body.length > 4096) { send(exchange, 413, bytes(Map.of("error", "body_too_large"))); return; }
            JsonObject request = JSON.fromJson(new String(body, StandardCharsets.UTF_8), JsonObject.class);
            if (request == null || !request.has("engine") || !request.get("engine").getAsString().equals(engine.get("id").getAsString())) {
                send(exchange, 409, bytes(Map.of("error", "engine_mismatch"))); return;
            }
            String seedText = request.get("seed").getAsString();
            if (!seedText.matches("-?(0|[1-9][0-9]{0,18})")) throw new IllegalArgumentException("Invalid seed");
            long seed = Long.parseLong(seedText);
            // One sampler, bounded queue, and Hytale's worker thread factory initializes/releases its resources.
            byte[] result = computeExecutor.submit(() -> switch (path) {
                case "/world" -> bytes(world(seedText, (int) seed));
                case "/tile" -> tile(request, (int) seed);
                case "/verify" -> bytes(verify(request, (int) seed));
                case "/probe" -> bytes(probe(request, (int) seed));
                case "/tree-probe" -> bytes(TreeProbe.sample(generator, (int) seed, integer(request, "chunkX"), integer(request, "chunkZ")));
                default -> bytes(inspect(request, (int) seed));
            }).get();
            send(exchange, 200, result);
        } catch (IllegalArgumentException | NullPointerException error) {
            safeSend(exchange, 400, "invalid_request");
        } catch (RejectedExecutionException error) {
            safeSend(exchange, 429, "worker_busy");
        } catch (ExecutionException error) {
            if ("1".equals(System.getenv("HYTALE_SEED_VERIFY"))) error.getCause().printStackTrace();
            safeSend(exchange, error.getCause() instanceof IllegalArgumentException ? 400 : 503, "generation_failed");
        } catch (Exception error) {
            getLogger().atWarning().log("Seed viewer request failed: " + error.getClass().getSimpleName());
            safeSend(exchange, 503, "generation_failed");
        } finally { exchange.close(); }
    }

    private Object world(String seedText, int seed) {
        var markers = new ArrayList<Object>();
        var unique = generator.getUniquePrefabs(seed);
        if (unique != null) for (var entry : unique) {
            if (!entry.isSpawnLocation() && !entry.getName().equals("Temple")) continue;
            var p = entry.getPosition();
            markers.add(Map.of("id", entry.getName() + ":" + p.x + ":" + p.z, "category", entry.isSpawnLocation() ? "spawn" : "temple", "name", entry.getName(), "x", p.x, "y", p.y, "z", p.z));
        }
        var spawns = new ArrayList<Object>();
        for (var transform : generator.getSpawnPoints(seed)) {
            var p = transform.getPosition();
            spawns.add(Map.of("x", p.x(), "y", p.y(), "z", p.z()));
        }
        return Map.of("engine", engine.get("id").getAsString(), "seed", seedText, "effectiveSeed", seed, "spawns", spawns, "markers", markers, "accuracy", "terrain-overview", "coverage", List.of("spawn", "temple"));
    }

    private byte[] tile(JsonObject request, int seed) {
        int samples = integer(request, "samples");
        int step = integer(request, "step");
        int tileX = integer(request, "tileX"), tileZ = integer(request, "tileZ");
        if (!(samples == 16 || samples == 32 || samples == 64) || step < 1 || step > 1024 || (step & (step - 1)) != 0) throw new IllegalArgumentException("Invalid resolution");
        long ox = (long) tileX * samples * step, oz = (long) tileZ * samples * step;
        if (ox - step < -LIMIT || oz - step < -LIMIT || ox + (long) samples * step > LIMIT || oz + (long) samples * step > LIMIT) throw new IllegalArgumentException("Invalid extent");
        String key = seed + ":" + tileX + ":" + tileZ + ":" + samples + ":" + step;
        byte[] cached = tiles.get(key);
        if (cached != null) return cached;
        int side = samples + 2, length = side * side;
        int[] biomes = new int[length], heights = new int[length], fluid = new int[length];
        var palette = new ArrayList<Object>();
        var paletteIndex = new LinkedHashMap<String, Integer>();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(30);
        for (int row = 0; row < side; row++) {
            if (System.nanoTime() > deadline) throw new IllegalStateException("Tile time budget exceeded");
            for (int col = 0; col < side; col++) {
                int x = Math.toIntExact(ox + (long) (col - 1) * step), z = Math.toIntExact(oz + (long) (row - 1) * step);
                var result = generator.getZoneBiomeResultAt(seed, x, z);
                var biome = result.getBiome();
                String id = result.getZoneResult().getZone().name() + "/" + biome.getName();
                Integer index = paletteIndex.get(id);
                if (index == null) {
                    index = palette.size(); paletteIndex.put(id, index);
                    int color = biome.getMapColor() & 0xFFFFFF;
                    if (color == 0) color = biome.getTintContainer().getTintColorAt(seed, x, z) & 0xFFFFFF;
                    palette.add(Map.of("id", id, "name", biome.getName(), "zone", result.getZoneResult().getZone().name(), "color", color));
                }
                int i = row * side + col;
                biomes[i] = index;
                heights[i] = generator.getHeight(seed, x, z);
                for (var water : biome.getWaterContainer().getEntries()) {
                    if (water.getFluid() == Fluid.EMPTY_ID) continue;
                    if (water.shouldPopulate(seed, x, z) && water.getMin(seed, x, z) <= water.getMax(seed, x, z) && water.getMax(seed, x, z) > heights[i]) {
                        var fluidAsset = Fluid.getAssetMap().getAsset(water.getFluid());
                        fluid[i] = fluidAsset != null && fluidAsset.getId().toLowerCase(java.util.Locale.ROOT).contains("lava") ? 2 : 1;
                        break;
                    }
                }
            }
        }
        byte[] result = bytes(Map.of("schema", 1, "engine", engine.get("id").getAsString(), "x0", ox, "z0", oz, "samples", samples, "step", step, "palette", palette, "biome", biomes, "surfaceY", heights, "fluid", fluid));
        tiles.put(key, result);
        return result;
    }

    private Object inspect(JsonObject request, int seed) {
        int x = integer(request, "x"), z = integer(request, "z");
        if (Math.abs((long) x) > LIMIT || Math.abs((long) z) > LIMIT) throw new IllegalArgumentException("Invalid coordinates");
        var result = generator.getZoneBiomeResultAt(seed, x, z);
        return Map.of("x", x, "z", z, "biome", result.getBiome().getName(), "zone", result.getZoneResult().getZone().name(), "surfaceY", generator.getHeight(seed, x, z), "accuracy", "terrain-overview");
    }

    /** Private opt-in integration probe. Generate final blocks independently of the overview tile path. */
    private Object probe(JsonObject request, int seed) throws ReflectiveOperationException {
        int x = integer(request, "x"), z = integer(request, "z");
        var mask = generator.getZonePatternProvider().getMaskProvider();
        if (request.has("node")) return Map.of("value", BrowserProfileExport.noise(integer(request, "node"), seed, x, z));
        var noise = (com.hypixel.hytale.server.worldgen.climate.ClimateNoise) BrowserProfileExport.field(mask, "noise");
        var graph = ((com.hypixel.hytale.server.worldgen.climate.ClimateMaskProvider) mask).getGraph();
        double rx = mask.getX(seed, x, z), rz = mask.getY(seed, x, z);
        var buffer = new com.hypixel.hytale.server.worldgen.climate.ClimateNoise.Buffer();
        int climate = noise.generate(seed, rx, rz, buffer, graph);
        var result = generator.getZoneBiomeResultAt(seed, x, z);
        var output = new LinkedHashMap<String, Object>();
        output.put("x", x); output.put("z", z); output.put("rx", rx); output.put("rz", rz);
        output.put("climate", climate); output.put("continent", buffer.continent); output.put("temperature", buffer.temperature); output.put("intensity", buffer.intensity); output.put("fade", buffer.fade);
        output.put("zone", result.getZoneResult().getZone().name()); output.put("biome", result.getBiome().getName()); output.put("biomeId", result.getBiome().getId()); output.put("surfaceY", generator.getHeight(seed, x, z));
        output.put("border", result.getZoneResult().getBorderDistance()); output.put("heightNoise", result.getHeightmapNoise());
        output.put("topBlock", result.getBiome().getLayerContainer().getTopBlockAt(seed, x, z).blockId());
        output.put("tint", result.getBiome().getTintContainer().getTintColorAt(seed, x, z) & 0xffffff);
        output.put("environment", result.getBiome().getEnvironmentContainer().getEnvironmentAt(seed, x, z));
        return output;
    }

    private Object verify(JsonObject request, int seed) {
        int x = integer(request, "x"), z = integer(request, "z");
        if (Math.abs((long) x) > LIMIT || Math.abs((long) z) > LIMIT) throw new IllegalArgumentException("Invalid coordinates");
        int before = generator.getHeight(seed, x, z), cx = Math.floorDiv(x, 32), cz = Math.floorDiv(z, 32);
        var chunk = generator.generate(seed, ChunkUtil.indexChunk(cx, cz), cx, cz, null, null).join();
        if (chunk == null) throw new IllegalArgumentException("Outside generation bounds");
        int finalHeight = chunk.getBlockChunk().getHeight(Math.floorMod(x, 32), Math.floorMod(z, 32));
        return Map.of("x", x, "z", z, "overviewHeight", before, "generatedHeight", finalHeight, "block", chunk.getBlockChunk().getBlock(Math.floorMod(x, 32), finalHeight, Math.floorMod(z, 32)));
    }

    private static int integer(JsonObject request, String key) {
        String value = request.get(key).getAsString();
        if (!value.matches("-?[0-9]{1,10}")) throw new IllegalArgumentException("Invalid integer");
        return Integer.parseInt(value);
    }
    private static String env(String key, String fallback) { String value = System.getenv(key); return value == null || value.isBlank() ? fallback : value; }
    private static byte[] bytes(Object value) { return JSON.toJson(value).getBytes(StandardCharsets.UTF_8); }
    private static void send(HttpExchange exchange, int status, byte[] body) throws java.io.IOException {
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(status, body.length);
        exchange.getResponseBody().write(body);
    }
    private static void safeSend(HttpExchange exchange, int status, String error) { try { send(exchange, status, bytes(Map.of("error", error))); } catch (java.io.IOException ignored) { } }
    @Override protected void shutdown() {
        if (http != null) http.stop(1);
        httpExecutor.shutdownNow();
        if (computeExecutor != null) computeExecutor.shutdownNow();
        if (generator != null) generator.shutdown();
        tiles.clear();
    }
}

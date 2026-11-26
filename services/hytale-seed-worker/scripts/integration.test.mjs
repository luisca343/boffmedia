import test from 'node:test';
import assert from 'node:assert/strict';
const base = process.env.HYTALE_SEED_URL || 'http://127.0.0.1:34315';
const token = process.env.HYTALE_SEED_TOKEN;
if (!token) throw new Error('Start a real verification worker and set HYTALE_SEED_TOKEN before running integration checks');
async function request(path, body, authenticated = true) {
  const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { ...(authenticated ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(45000) });
  return { status: response.status, value: await response.json() };
}

test('real stable engine: auth, signed seeds, tile seams, spawn and final generated blocks', async () => {
  assert.equal((await request('/engine', undefined, false)).status, 401);
  const { value: engine, status } = await request('/engine');
  assert.equal(status, 200); assert.equal(engine.patchline, 'release');
  const world = { engine: engine.id, seed: '12345' };
  const metadata = await request('/world', world);
  assert.equal(metadata.status, 200);
  assert.ok(metadata.value.markers.some((marker) => marker.category === 'temple'));
  assert.ok(metadata.value.spawns.length > 0);
  const alias = await request('/world', { ...world, seed: String(12345n + (1n << 32n)) });
  assert.deepEqual(alias.value.spawns, metadata.value.spawns);
  assert.deepEqual(alias.value.markers, metadata.value.markers);
  assert.equal((await request('/world', { ...world, seed: '9223372036854775808' })).status, 400);
  assert.equal((await request('/world', { ...world, engine: 'hytale-unknown' })).status, 409);
  const query = { ...world, tileX: -1, tileZ: 0, samples: 16, step: 8 };
  const a = await request('/tile', query), b = await request('/tile', { ...query, tileX: 0 });
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal(a.value.biome.length, 18 ** 2);
  for (let row = 1; row < 17; row++) {
    const ai = row * 18 + 17, bi = row * 18 + 1;
    assert.equal(a.value.surfaceY[ai], b.value.surfaceY[bi]);
    assert.equal(a.value.palette[a.value.biome[ai]].id, b.value.palette[b.value.biome[bi]].id);
  }
  const warm = await request('/tile', query);
  assert.deepEqual(warm.value, a.value);
  assert.equal((await request('/tile', { ...query, step: 3 })).status, 400);
  assert.equal((await request('/tile', { ...query, tileX: 125000 })).status, 400);
  const comparisons = [];
  for (const point of [{ x: -143, z: 146 }, { x: -333, z: 302 }, { x: 0, z: 0 }, { x: -33, z: -33 }]) {
    const reference = await request('/verify', { ...world, ...point });
    assert.equal(reference.status, 200, 'Run the worker with HYTALE_SEED_VERIFY=1');
    assert.ok(Number.isInteger(reference.value.generatedHeight));
    assert.ok(reference.value.block > 0, 'The generated surface must contain a real block');
    comparisons.push(reference.value);
  }
  console.log(JSON.stringify({ engine: engine.id, defaultSpawn: metadata.value.spawns, comparisons }));
});

import { env } from '../../../config/env';
import { wingullHttp } from '../../_utils/http/wingull-http';

// A SmartRotom socket and a Minecraft connection have different lifetimes.
// Cache only the dimension, never the coordinates returned by Teras.
type World = string | null | undefined;
const cache = new Map<string, { until: number; value: Promise<World> }>();
let active = 0;
async function readWorld(uuid: string): Promise<World> {
  active++;
  try {
    const { data } = await wingullHttp.post(
      env.WINGULL_API + '/position',
      { uuid },
      { timeout: 900 },
    );
    const p = data?.data;
    if (p?.online === false) return null;
    return p?.online === true && typeof p.dimension === 'string' && p.dimension
      ? p.dimension
      : undefined;
  } catch {
    return undefined;
  } finally {
    active--;
  }
}

export async function liveWorlds(users: { uuid: string }[]) {
  const worlds = new Map<string, World>();
  const deadline = Date.now() + 1000;
  let index = 0;
  async function worker() {
    while (index < users.length && Date.now() < deadline) {
      const { uuid } = users[index++];
      let entry = cache.get(uuid);
      if (!entry || entry.until <= Date.now()) {
        if (active >= 4) continue;
        if (cache.size >= 2048) cache.delete(cache.keys().next().value!);
        entry = { until: Date.now() + 5000, value: readWorld(uuid) };
        cache.set(uuid, entry);
      }
      worlds.set(uuid, await entry.value);
    }
  }
  await Promise.all([worker(), worker()]);
  return worlds;
}

// A file-backed Teras server may have no SQL catalog. Only report zero
// plots if the live region inventory positively confirms there are none.
export async function noOwnableRegions() {
  const { data } = await wingullHttp.get(env.WINGULL_API + '/regions', {
    timeout: 1800,
  });
  const regions = Array.isArray(data) ? data : data?.data;
  return (
    Array.isArray(regions) &&
    regions.every(
      (r) =>
        typeof r?.type === 'string' &&
        !['parcela', 'tienda'].includes(r.type.toLowerCase()),
    )
  );
}

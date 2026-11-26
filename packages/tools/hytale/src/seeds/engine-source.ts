import type { ClientEngine } from './engines.generated';
import { PROFILE_LOADERS } from './profile-loaders.generated';

/** Only static, content-addressed data is downloaded; seeds never leave the client. */
export async function loadEngineBytes(engine: ClientEngine, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  const loader = PROFILE_LOADERS[engine.id];
  if (!loader || engine.bytes > 2 * 1024 * 1024) throw new Error('Requested generation data is unavailable');
  const encoded = await loader();
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  const binary = atob(encoded);
  if (binary.length !== engine.bytes) throw new Error('Generation data size mismatch');
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(value => value.toString(16).padStart(2, '0')).join('');
  if (digest !== engine.sha256) throw new Error('Generation data fingerprint mismatch');
  return bytes;
}

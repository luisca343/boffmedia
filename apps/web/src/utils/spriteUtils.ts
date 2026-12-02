import { useSpriteManifestStore } from '@/stores/spriteManifestStore';
import { env } from '@/config/env.public';

interface GetSpriteUrlOptions {
  id: number;
  form?: string;
  palette?: string;
  baseUrl?: string;
}

/**
 * Gets the complete URL for a Pokémon sprite
 * @param options The sprite options
 * @returns The complete sprite URL or null if not found
 */
export function getSpriteUrl(options: GetSpriteUrlOptions): string | null {
  const { id, form = 'base', palette = 'none', baseUrl = env.NEXT_PUBLIC_ROTOM_API_URL } = options;
  
  const spriteInfo = useSpriteManifestStore.getState().getSprite({ id, form, palette });
  if (!spriteInfo) return null;
  
  // Extract the path from the sprite info and convert backslashes to forward slashes for URLs
  const normalizedPath = spriteInfo.path.replace(/\\/g, '/');
  
  // Combine the base URL with the sprite path
  return `${baseUrl}${normalizedPath}`;
}

/**
 * Hook version of getSpriteUrl to use within React components
 */
export function useGetSpriteUrl(): (options: GetSpriteUrlOptions) => string | null {
  return getSpriteUrl;
}
/**
 * URL for a sprite named by its Pixelmon resource path, e.g.
 * `pokemon/129_magikarp/male/base/shiny/sprite.png` (a `pixelmon:` prefix is accepted).
 *
 * The API names each gender's palette sprite exactly, while the manifest is keyed by
 * `id:form:palette` only — no gender, one path per key — so it cannot tell male from female
 * variants, nor two palettes that share a name. The resource carries no pack folder, so it is
 * borrowed from the manifest entry for the same key. Null when there is nothing to borrow from;
 * callers then fall back to {@link getSpriteUrl}.
 */
export function getResourceSpriteUrl(resource: string | undefined, options: GetSpriteUrlOptions): string | null {
  if (!resource) return null;
  const manifestUrl = getSpriteUrl(options);
  if (!manifestUrl) return null;
  const marker = '/textures/';
  const at = manifestUrl.toLowerCase().lastIndexOf(marker);
  if (at < 0) return null;
  const path = resource.slice(resource.indexOf(':') + 1).replace(/^\/+/, '');
  return `${manifestUrl.slice(0, at + marker.length)}${path}`;
}

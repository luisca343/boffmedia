/**
 * Joins class names, skipping falsy parts. No tailwind-merge on purpose: the
 * `text-mtw-*` size steps and colours share a prefix, so a merging `cn()`
 * reads two of them as colours and silently drops one. Callers order classes
 * deliberately instead (base, size, variant, state, extra).
 */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

/**
 * Keeps the selected vehicle by its `ref` across refreshes and reorders. When the selected ref is
 * gone (sold, revoked, another session) the first vehicle takes over; an empty garage selects nothing.
 * Position in the list is never an identifier.
 */
export function resolveSelection(refs: readonly string[], selectedRef: string | null): string | null {
  if (selectedRef !== null && refs.includes(selectedRef)) return selectedRef
  return refs[0] ?? null
}

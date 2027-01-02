// Legacy mode stays empty. With WINGULL_REWARDS enabled, the ledger checks
// the stable key as well as both historical routes to the mobile PC.
export const appsRequiringRight: ReadonlySet<string> = new Set<string>();

function key(value: string) {
  const name = value.trim().toLowerCase();
  return name === 'pcold' ? 'pc' : name;
}

export function requiresRight(name: string, url?: string | null): boolean {
  return [name, url].some(
    (value) => !!value && appsRequiringRight.has(key(value)),
  );
}

export function isEssential(name: string, url?: string | null): boolean {
  return [name, url].some(
    (value) => !!value && ['misiones', 'pasaporte'].includes(key(value)),
  );
}

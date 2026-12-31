// N3 will resolve grants before enabling the first entry. Never accept a client claim.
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

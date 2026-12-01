type AppSubdomain = "battlesim" | "smartrotom";

const publicHosts = new Map<string, AppSubdomain>([
  ["battlesim.boffmedia.es", "battlesim"],
  ["smartrotom.boffmedia.es", "smartrotom"],
  ["battlesim.ficuslab.es", "battlesim"],
  ["smartrotom.ficuslab.es", "smartrotom"],
]);

const localHosts = new Map<string, AppSubdomain>([
  ["battlesim.local.boffmedia.es", "battlesim"],
  ["smartrotom.local.boffmedia.es", "smartrotom"],
  ["battlesim.localhost", "battlesim"],
  ["smartrotom.localhost", "smartrotom"],
]);

export function getValidSubdomain(host?: string | null): AppSubdomain | null {
  const match = /^([a-z0-9.-]+)(?::([0-9]{1,5}))?$/i.exec(host ?? "");
  if (!match || (match[2] && (Number(match[2]) === 0 || Number(match[2]) > 65535))) {
    return null;
  }
  const hostname = match[1].toLowerCase().replace(/\.$/, "");
  return publicHosts.get(hostname)
    ?? (process.env.NODE_ENV === "production" ? undefined : localHosts.get(hostname))
    ?? null;
}

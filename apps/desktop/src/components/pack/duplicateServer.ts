export type ServerParse =
  | { ok: true; server: { host: string; port?: number } | null }
  | { ok: false };

/** Reads the dialog's single «host:puerto» field. Empty means "no server"; the
 *  port is optional (a bare host sits behind an SRV record). Anything the
 *  manifest schema would reject — a scheme, a slash, a port outside 1-65535, an
 *  IPv6 literal — is invalid here instead of failing later in Rust. */
export function parseServerAddress(text: string): ServerParse {
  const value = text.trim();
  if (!value) return { ok: true, server: null };
  if (/[\s/\\]/.test(value) || value.length > 255) return { ok: false };
  const colons = value.split(":").length - 1;
  if (colons > 1) return { ok: false };
  if (colons === 0) return { ok: true, server: { host: value } };
  const [host, portText] = value.split(":");
  if (!host || !/^\d+$/.test(portText)) return { ok: false };
  const port = Number(portText);
  if (port < 1 || port > 65535) return { ok: false };
  return { ok: true, server: { host, port } };
}

export function formatServerAddress(
  server: { host?: string | null; port?: number | null } | undefined,
): string {
  if (!server?.host) return "";
  return server.port ? `${server.host}:${server.port}` : server.host;
}

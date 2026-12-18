// Version IDs are globally unique on Modrinth. Scope the preference to one local pack.
function lockKey(slug: string, versionId: string) {
  return "desktop:mod-lock:" + encodeURIComponent(slug) + ":" + encodeURIComponent(versionId)
}

export function isModLocked(slug: string, versionId?: string): boolean {
  if (!versionId) return false
  try {
    return localStorage.getItem(lockKey(slug, versionId)) === "1"
  } catch {
    return false
  }
}

export function setModLocked(slug: string, versionId: string, locked: boolean) {
  const key = lockKey(slug, versionId)
  if (locked) localStorage.setItem(key, "1")
  else localStorage.removeItem(key)
}

export function sourceVersion(source: unknown, sha512?: string): string | undefined {
  const s = source as { kind?: string; blobSha512?: string; versionId?: string; url?: string } | undefined
  if (s?.kind === "modrinth") return s.versionId
  if (s?.kind === "url") {
    const id = s.url?.match(/^https:\/\/cdn\.modrinth\.com\/data\/[^/]+\/versions\/([^/]+)\//)?.[1]
    if (id) return id
  }
  const hash = sha512 || s?.blobSha512
  if (hash && /^[a-f0-9]{128}$/i.test(hash)) return "sha512:" + hash.toLowerCase()
}

export type Match = { projectId: string; versionId: string; provider?: "modrinth" | "curseforge"; restricted?: boolean }
export type ModPreference = Match | "local"
function preferenceKey(slug: string, id: string) {
  return "desktop:mod-preference:" + encodeURIComponent(slug) + ":" + id
}
export function preference(slug: string, id?: string): ModPreference | undefined {
  if (!id?.startsWith("sha512:")) return
  try {
    const value = JSON.parse(localStorage.getItem(preferenceKey(slug, id)) ?? "null")
    if (value === "local") return value
    if (value?.projectId && value?.versionId && ["modrinth","curseforge"].includes(value.provider)) return value
  } catch { /* Optional metadata */ }
}
export function savePreference(slug: string, id: string, value?: ModPreference) {
  const key = preferenceKey(slug, id)
  if (value) localStorage.setItem(key, JSON.stringify(value))
  else localStorage.removeItem(key)
}


export function rememberedMatch(id?: string): Match | undefined {
  if (!id?.startsWith("sha512:")) return
  try {
    const value = JSON.parse(localStorage.getItem("desktop:mod-match:" + id) ?? "null")
    if (typeof value?.projectId === "string" && typeof value.versionId === "string") return value
  } catch { /* Optional cache */ }
}

export function rememberMatch(id: string, match: Match) {
  try {
    localStorage.setItem("desktop:mod-match:" + id, JSON.stringify(match))
  } catch { /* The current session can still use the match. */ }
}

export function dropsLockedVersion(
  slug: string,
  previous: { source: unknown; sha512?: string }[],
  next: { source: unknown; sha512?: string }[],
) {
  const kept = new Set(next.map((f) => sourceVersion(f.source, f.sha512)))
  return previous.some((file) => {
    const version = sourceVersion(file.source, file.sha512)
    return !!version && !kept.has(version) && isModLocked(slug, version)
  })
}

// Bound request URLs. A failed batch must not discard the other projects.
export async function lookupBatches<T>(ids: string[], lookup: (ids: string[]) => Promise<T[]>, strict = false) {
  const unique = [...new Set(ids)]
  const out: T[] = []
  for (let i = 0; i < unique.length; i += 40) {
    const batch = unique.slice(i, i + 40)
    out.push(...(await lookup(batch).catch(error => { if (strict) throw error; return [] })))
  }
  return out
}

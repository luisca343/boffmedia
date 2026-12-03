"use server"

import { updateTag } from "next/cache"
import { getServerSession } from "next-auth/next"
import { USER_ROLES } from "@boffmedia/shared/roles"
import { authOptions } from "@/features/authOptions"
import { TOOL_ACCESS_TAG } from "@/services/api/boffmedia/toolAccessService"

/**
 * Expires the cached tool-access list right now (read-your-writes), so the next
 * request sees the change. Called after the PATCH, which the browser sends with
 * the admin's own token; this action only invalidates. It is role-checked so an
 * anonymous caller cannot bust the cache.
 */
export async function revalidateToolAccess(): Promise<{ ok: boolean }> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.roles?.includes(USER_ROLES.BOFF_ADMIN)) return { ok: false }
  updateTag(TOOL_ACCESS_TAG)
  return { ok: true }
}

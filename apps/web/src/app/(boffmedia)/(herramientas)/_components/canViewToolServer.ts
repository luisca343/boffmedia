import { cache } from "react"
import { getServerSession } from "next-auth/next"
import { canViewerAccessTool, resolveEffectiveAccess, type ToolId } from "@boffmedia/tool-access"
import { authOptions } from "@/features/authOptions"
import { findToolEntryById } from "@/data/games"
import { getToolAccessMap } from "@/services/api/boffmedia/toolAccessService"

const readSession = cache(() => getServerSession(authOptions))

/**
 * Whether the current viewer may see one tool. Single source of truth for `ToolGate`
 * (renders the 404) and `gatedMetadata` (hides the tool's name from the tab title).
 *
 * Disabled tools are hidden from everyone. The session is only read when the verdict
 * depends on who is asking (a staff tool, or one with `requiredRoles`).
 */
export async function canViewToolServer(id: ToolId): Promise<boolean> {
  const access = await getToolAccessMap()
  const effective = resolveEffectiveAccess(id, access)
  if (effective === "disabled") return false

  const requiredRoles = findToolEntryById(id)?.requiredRoles
  if (effective === "staff" || requiredRoles?.length) {
    const roles = (await readSession())?.user?.roles
    if (!canViewerAccessTool(id, { access, roles })) return false
    if (requiredRoles?.length && !requiredRoles.some((role) => roles?.includes(role))) return false
  }
  return true
}

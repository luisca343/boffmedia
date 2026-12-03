import type { ReactNode } from "react"
import { notFound } from "next/navigation"
import type { ToolId } from "@boffmedia/tool-access"
import { canViewToolServer } from "./canViewToolServer"

/**
 * Server gate for one tool route. Each tool's own `layout.tsx` renders it, so it
 * re-runs on soft navigation between sibling tools.
 *
 * Disabled tools 404 for everyone; the verdict lives in `canViewToolServer`.
 */
export async function ToolGate({ id, children }: { id: ToolId; children: ReactNode }) {
  if (!(await canViewToolServer(id))) notFound()
  return <>{children}</>
}

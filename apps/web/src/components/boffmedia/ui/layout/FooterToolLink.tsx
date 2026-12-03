"use client"

import * as React from "react"
import { canViewerAccessTool, type ToolId } from "@boffmedia/tool-access"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"

/** Renders its children only while the viewer may see `toolId`; keeps Footer a server component. */
export function FooterToolLink({ toolId, children }: { toolId: ToolId; children: React.ReactNode }) {
  const view = useToolAccessView()
  return canViewerAccessTool(toolId, view) ? <>{children}</> : null
}

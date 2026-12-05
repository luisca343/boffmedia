import { getTool, registerTools, type ToolCapability, type ToolManifest } from "@boffmedia/tool-kit"
import { battlesimTool, teamBuilderTool } from "@boffmedia/tools-battlesim/tools"
import { hytaleTools } from "@boffmedia/tools-hytale/tools"
import { mewgenicsTools } from "@boffmedia/tools-mewgenics/tools"
import { mhwildsTools } from "@boffmedia/tools-mhwilds/tools"
import { minecraftTools } from "@boffmedia/tools-minecraft/tools"
import { miscTools } from "@boffmedia/tools-misc/tools"
import { pokemonTools } from "@boffmedia/tools-pokemon/tools"

/**
 * The web's view of the tool catalogue: the SAME kit manifests the desktop
 * launcher registers (`apps/desktop/src/register-tools.ts`), so identity —
 * title, description, `addedAt`, keywords, `requiredRoles`, required
 * capabilities — is declared once, in `packages/tools/*\/src/tools.ts`.
 *
 * Battlesim is taken by manifest, NOT through `battlesimToolsFor()`: that
 * function flips the Showdown-proxy switch as a side effect, and the web turns
 * it on in exactly one place (`BsimRouted`).
 *
 * Keep this list in step with the desktop's; `__tests__/tool-catalog.test.ts`
 * fails when they diverge.
 */
export const WEB_MANIFESTS: readonly ToolManifest[] = [
  ...hytaleTools,
  ...minecraftTools,
  ...mhwildsTools,
  ...pokemonTools,
  ...mewgenicsTools,
  ...miscTools,
  battlesimTool,
  teamBuilderTool,
]

registerTools([...WEB_MANIFESTS])

/**
 * Which `ToolHost` capabilities the web provides — what `createWebToolHost()`
 * (see `lib/ui-runtime.ts`) puts on the host. `Record<ToolCapability, …>` makes a
 * newly added capability a compile error here, so someone has to decide for the
 * web instead of the listing silently offering a tool that cannot run.
 */
export const WEB_CAPABILITIES: Record<ToolCapability, boolean> = {
  saveFile: true,
  openUrl: true,
  storage: true,
  api: true,
  assetUrl: true,
  siteUrl: true,
  apiUrl: true,
  network: true,
  data: true,
  session: true,
}

/** Whether the web host can run every capability the manifest requires. */
export function isWebSupported(manifest: ToolManifest): boolean {
  return (manifest.requiredCapabilities ?? []).every((capability) => WEB_CAPABILITIES[capability])
}

export function getWebManifest(toolId: string | undefined): ToolManifest | undefined {
  return toolId ? getTool(toolId) : undefined
}

/**
 * Manifests that exist but have no card on the web, with the reason. Empty
 * today: every kit tool has a web route. A tool that is desktop-only (or that
 * needs a capability the web lacks) goes here instead of being forgotten.
 */
export const NOT_ON_WEB: Readonly<Record<string, string>> = {}

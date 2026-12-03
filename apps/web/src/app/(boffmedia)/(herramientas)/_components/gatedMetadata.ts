import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import type { ToolId } from "@boffmedia/tool-access"
import { canViewToolServer } from "./canViewToolServer"

/**
 * Wraps a gated page's metadata. Next streams page metadata independently of the
 * layout's `notFound()`, so without this a hidden tool's own title would replace the
 * 404 title once the page hydrates. Same output as `(herramientas)/not-found.tsx`.
 */
export async function gatedMetadata(
  id: ToolId,
  build: () => Metadata | Promise<Metadata>,
): Promise<Metadata> {
  if (await canViewToolServer(id)) return build()
  const t = await getTranslations("boffmedia")
  return { title: t("toolAccess.notFound.title"), robots: { index: false } }
}

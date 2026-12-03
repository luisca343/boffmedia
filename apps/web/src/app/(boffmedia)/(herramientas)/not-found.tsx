import { getTranslations } from "next-intl/server"
import type { Metadata } from "next"
import { Button } from "@boffmedia/ui"

/** Overrides the gated page's own metadata so a hidden tool's name never reaches the tab title. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("boffmedia")
  return { title: t("toolAccess.notFound.title"), robots: { index: false } }
}

/** Shown when a tool is disabled, staff-only or otherwise unavailable to the viewer. */
export default async function ToolNotFound() {
  const t = await getTranslations("boffmedia")
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center gap-4 px-6 py-16">
      <h1 className="font-display text-[2rem] font-bold uppercase leading-tight text-txt">
        {t("toolAccess.notFound.title")}
      </h1>
      <p className="text-[1rem] leading-[1.5] text-txt-muted">{t("toolAccess.notFound.body")}</p>
      <Button variant="pri" iconRight="arrow" href="/herramientas">
        {t("toolAccess.notFound.back")}
      </Button>
    </main>
  )
}

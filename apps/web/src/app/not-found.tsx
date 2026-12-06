import { getTranslations } from "next-intl/server"
import { Button, Empty } from "@boffmedia/ui"
import { HistoryBackButton } from "./_components/HistoryBackButton"
import "./globals.css"

export default async function NotFound() {
  const t = await getTranslations("common")
  return (
    <main className="grid min-h-screen place-items-center bg-base px-4 text-txt">
      <div className="w-full max-w-2xl">
        <p className="text-center font-mono text-13 tracking-caps text-accent">404</p>
        <Empty
          icon="compass"
          title={t("notFound.heading")}
          description={<>{t("notFound.body")} {t("notFound.cta")}</>}
          className="pt-6"
        >
          <Button variant="pri" icon="home" href="/">
            {t("notFound.home")}
          </Button>
          <HistoryBackButton>{t("notFound.back")}</HistoryBackButton>
        </Empty>
      </div>
    </main>
  )
}

import { Banner, Button, Markdown, Progress } from "@boffmedia/ui"
import { useEffect } from "react"

import { useT } from "../i18n"
import { dismissUpdate, installUpdate, startUpdateCheck, useUpdates } from "../services/updates"
import { openTextLink } from "../utils/openTextLink"

// Sits ABOVE the router, so it is visible on the sign-in screen too. It must
// never gate sign-in: the check runs in the background and this renders nothing
// at all until an update actually exists.

export function UpdateBanner() {
  const t = useT("updateBanner")
  const { phase, update, progress, error, dismissed } = useUpdates()

  useEffect(() => {
    startUpdateCheck()
  }, [])

  const installing = phase === "installing"

  // `failed` still needs the banner (the user asked for the install and it
  // broke); `checking`/`idle` never do — a silent check is the whole point.
  if (!update || (dismissed && !installing && phase !== "failed")) return null

  return (
    <div className="px-8 pt-4">
      <Banner
        tone={phase === "failed" ? "bad" : "info"}
        icon={phase === "failed" ? "alert" : "download"}
        title={
          phase === "failed"
            ? t("updateFailedTitle")
            : t("updateAvailableTitle", { version: update?.version })
        }
        onClose={installing ? undefined : dismissUpdate}
        actions={
          installing ? undefined : (
            <Button
              size="sm"
              icon="download"
              onClick={() => {
                void installUpdate()
              }}
            >
              {phase === "failed" ? t("retryButton") : t("updateButton")}
            </Button>
          )
        }
      >
        {phase === "failed" ? (
          <p className="text-sm">{error ?? t("failedMessage")}</p>
        ) : installing ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm">
              {t("downloadingMessage")}
            </p>
            {/* No Content-Length yet means the size is unknown — a bar pinned at
                0 % would read as "atascado", so it creeps instead. */}
            <Progress value={progress === null ? 4 : Math.round(progress * 100)} />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm text-txt-dim">
              {t("availableMessage", { currentVersion: update?.currentVersion })}
            </p>
            {update?.notes ? (
              // The release notes are a section of the changelog, so they carry
              // its headings and lists. Scaled down and scrollable: a long
              // release must not push the app below the fold.
              <Markdown
                breaks
                className="scroll max-h-48 max-w-none text-14 leading-6 text-txt-dim [&_h2]:mt-3 [&_h2]:text-14 [&_h3]:mt-3 [&_h3]:text-14 [&_ol]:my-1 [&_p]:my-1.5 [&_ul]:my-1"
                onOpenLink={openTextLink}
              >
                {update.notes}
              </Markdown>
            ) : null}
          </div>
        )}
      </Banner>
    </div>
  )
}

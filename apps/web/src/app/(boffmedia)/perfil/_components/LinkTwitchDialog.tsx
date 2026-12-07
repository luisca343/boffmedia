"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Button, Checkbox, Modal } from "@boffmedia/ui"

/** Where the link flow brings the user back to. Must stay in TWITCH_LINK_RETURN_TO. */
const RETURN_TO = "/perfil"

/**
 * Asks the wall question before the Twitch OAuth round trip (D-47): the consent
 * is chosen here, travels in the state cookie and is sent to the API with the
 * authorization code. Unchecked by default; the Modal supplies the focus trap,
 * Escape and focus return.
 */
export function LinkTwitchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("profile.linkTwitch")
  const [consent, setConsent] = React.useState(false)

  // Each opening starts from the safe default.
  React.useEffect(() => {
    if (open) setConsent(false)
  }, [open])

  const proceed = () => {
    // A full navigation: the route's redirect to Twitch must be followed by the browser.
    const href = `/api/twitch/link?consent=${consent ? 1 : 0}&returnTo=${encodeURIComponent(RETURN_TO)}`
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- API route, not a page
    window.location.assign(href)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={t("title")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button icon="twitch" onClick={proceed}>
            {t("continue")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <p className="m-0 font-body text-14 leading-normal text-txt-muted">{t("lead")}</p>
        <Checkbox checked={consent} onChange={setConsent} label={t("wallLabel")} />
        <p className="m-0 font-body text-13 leading-normal text-txt-muted">{t("wallHint")}</p>
      </div>
    </Modal>
  )
}

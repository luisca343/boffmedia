"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Badge, Button, Panel, Toggle, toast } from "@boffmedia/ui"
import { LinkedAccounts, LinkedAccountRow } from "@/components/boffmedia/ui/profile"
import { useApiError } from "@/hooks/useApiError"
import { useAccounts, useSetWallConsent } from "@/components/smartrotom/behavior/media/accountQueries"
import { LinkMinecraftModal } from "./LinkMinecraftModal"
import { LinkTwitchDialog } from "./LinkTwitchDialog"

type Provider = "google" | "discord" | "steam" | "twitch"

/**
 * The wall switch of the linked Twitch row (D-47). Reads the accounts query and
 * writes through the optimistic wall-consent mutation; it is mounted only while
 * Twitch is linked, so an unlinked profile never calls the media API.
 */
function TwitchWallSwitch() {
  const t = useTranslations("profile.linked")
  const apiError = useApiError()
  const accounts = useAccounts()
  const setConsent = useSetWallConsent()
  const twitch = accounts.data?.twitch
  const row =
    "border border-solid border-line bg-base px-[0.9375rem] py-3 cut-tag cut-tag-edge [--cut-line:var(--line)] [[data-theme=light]_&]:bg-panel"
  // A failed read must not look like "no setting": say so and offer a retry.
  if (accounts.isError && !twitch) {
    return (
      <div className={`${row} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`} role="status">
        <span className="text-14 text-txt-muted">{t("wallSwitchUnavailable")}</span>
        <Button variant="ghost" size="sm" onClick={() => void accounts.refetch()}>
          {t("wallSwitchRetry")}
        </Button>
      </div>
    )
  }
  if (!twitch?.linked) return null
  return (
    // The v3 Toggle label is a short caps tag; this is a sentence, so it sits
    // beside a label-less switch that carries the same accessible name.
    <div className={`${row} flex items-center justify-between gap-4`}>
      <span aria-hidden="true" className="text-14 text-txt">
        {t("wallSwitch")}
      </span>
      <Toggle
        checked={twitch.wallConsent}
        aria-label={t("wallSwitch")}
        className="shrink-0"
        onChange={(enabled) =>
          setConsent.mutate(enabled, {
            onError: (error) => toast.error(apiError(error, t("wallSwitchFailed"))),
          })
        }
      />
    </div>
  )
}

export function LinkedAccountsPanel({
  googleId,
  discordId,
  steamLinked,
  twitchLinked,
  mcLinked,
  mcUsername,
  editing,
  discordEnabled,
  twitchEnabled,
  onUnlink,
  onMinecraftLinked,
}: {
  googleId?: string | null
  discordId?: string | null
  steamLinked: boolean
  twitchLinked: boolean
  mcLinked: boolean
  mcUsername?: string | null
  editing: boolean
  discordEnabled: boolean
  twitchEnabled: boolean
  onUnlink: (provider: Provider) => void
  onMinecraftLinked?: () => void
}) {
  const t = useTranslations("profile")
  const [linkingMc, setLinkingMc] = React.useState(false)
  const [linkingTwitch, setLinkingTwitch] = React.useState(false)

  const linkEnd = (linked: boolean, provider?: Provider) => {
    if (linked) {
      if (editing && provider) {
        return (
          <Button size="sm" variant="ghost" icon="x" onClick={() => onUnlink(provider)}>
            {t("linked.unlink")}
          </Button>
        )
      }
      return <Badge tone="ok">{t("linked.linked")}</Badge>
    }
    // Steam/Google always link via their flow; Discord only when the app is
    // configured. A full navigation (not client-nav) is required so the route's
    // redirect to the provider is followed by the browser.
    const linkHref =
      provider === "steam"
        ? "/api/steam/link"
        : provider === "google"
          ? "/api/google/link"
          : provider === "discord" && discordEnabled
            ? "/api/discord/link"
            : provider === "twitch" && twitchEnabled
              ? "/api/twitch/link"
              : null
    if (provider === "twitch" && linkHref) {
      // The wall question comes first; the dialog navigates to the link route.
      return (
        <Button size="sm" icon="link" onClick={() => setLinkingTwitch(true)}>
          {t("linked.link")}
        </Button>
      )
    }
    if (linkHref) {
      return (
        <Button
          size="sm"
          icon="link"
          onClick={() => {
            window.location.href = linkHref
          }}
        >
          {t("linked.link")}
        </Button>
      )
    }
    return (
      <Button size="sm" disabled title={t("linked.soon")} icon="link">
        {t("linked.link")}
      </Button>
    )
  }

  return (
    <Panel title={t("section.linked")}>
      <LinkedAccounts>
        <LinkedAccountRow
          icon="google"
          name="Google"
          hue="#ea4335"
          linked={!!googleId}
          sub={googleId ? t("linked.linked") : t("linked.unlinked")}
          end={linkEnd(!!googleId, "google")}
        />
        <LinkedAccountRow
          icon="discord"
          name="Discord"
          hue="#5865F2"
          linked={!!discordId}
          sub={discordId ? t("linked.linked") : t("linked.unlinked")}
          end={linkEnd(!!discordId, "discord")}
        />
        <LinkedAccountRow
          icon="steam"
          name="Steam"
          hue="#66c0f4"
          linked={steamLinked}
          sub={steamLinked ? t("linked.linked") : t("linked.unlinked")}
          end={linkEnd(steamLinked, "steam")}
        />
        <LinkedAccountRow
          icon="twitch"
          name="Twitch"
          hue="#9146FF"
          linked={twitchLinked}
          sub={twitchLinked ? t("linked.linked") : t("linked.unlinked")}
          end={linkEnd(twitchLinked, "twitch")}
        />
        {twitchLinked && <TwitchWallSwitch />}
        <LinkedAccountRow
          icon="gamepad"
          name="Minecraft"
          hue="#3fbf5f"
          linked={mcLinked}
          sub={mcLinked ? (mcUsername ?? t("linked.linked")) : t("linked.unlinked")}
          end={
            mcLinked ? (
              <Badge tone="ok">{t("linked.linked")}</Badge>
            ) : (
              <Button size="sm" icon="link" onClick={() => setLinkingMc(true)}>
                {t("linked.link")}
              </Button>
            )
          }
        />
      </LinkedAccounts>

      <LinkTwitchDialog open={linkingTwitch} onClose={() => setLinkingTwitch(false)} />
      <LinkMinecraftModal
        open={linkingMc}
        onClose={() => setLinkingMc(false)}
        onLinked={() => {
          setLinkingMc(false)
          onMinecraftLinked?.()
        }}
      />
    </Panel>
  )
}

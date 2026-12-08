"use client"

import { useTranslations } from "next-intl"
import { useArcadePrefs, type ScanlineIntensity } from "../../_hooks/useArcadePrefs"
import { Panel, Segmented, Switch } from "../../_components/ui"
import { SettingsRow } from "./SettingsRow"

const HEADING =
  "mb-1.5 font-ar-display text-[0.6875rem] uppercase leading-relaxed tracking-[0.12em]"

/**
 * The three preferences the cabinet actually reads: Filtro CRT, movimiento and
 * sonido. They live in `useArcadePrefs` (localStorage `smartrotom.arcade.prefs`)
 * and apply the moment they change. Sound is only a stored flag here — the loot
 * reel is the single consumer.
 */
export function CabinaSection() {
  const t = useTranslations("arcade")
  const { sound, motion, scanlines, setPref } = useArcadePrefs()

  const crtOptions: { value: ScanlineIntensity; label: string }[] = [
    { value: "off", label: t("ajustes.cabina.crtOptions.off") },
    { value: "subtle", label: t("ajustes.cabina.crtOptions.subtle") },
    { value: "strong", label: t("ajustes.cabina.crtOptions.strong") },
  ]

  return (
    <>
      <Panel tone="void">
        <h2 className={`${HEADING} text-ar-magenta-2`}>{t("ajustes.cabina.visual")}</h2>

        <SettingsRow label={t("ajustes.cabina.crt")} hint={t("ajustes.cabina.crtHint")} stack>
          <Segmented
            label={t("ajustes.cabina.crt")}
            options={crtOptions}
            value={scanlines}
            onChange={(value) => setPref("scanlines", value)}
          />
        </SettingsRow>

        <SettingsRow label={t("ajustes.cabina.motion")} hint={t("ajustes.cabina.motionHint")}>
          <Switch label={t("ajustes.cabina.motion")} on={motion} onToggle={() => setPref("motion", !motion)} />
        </SettingsRow>
      </Panel>

      <Panel tone="void">
        <h2 className={`${HEADING} text-ar-cyan`}>{t("ajustes.cabina.audio")}</h2>

        <SettingsRow label={t("ajustes.cabina.sound")} hint={t("ajustes.cabina.soundHint")}>
          <Switch label={t("ajustes.cabina.sound")} on={sound} onToggle={() => setPref("sound", !sound)} />
        </SettingsRow>

        <p className="mt-3.5 font-ar-mono text-[0.6875rem] leading-relaxed text-ar-ink-muted">
          {t("ajustes.cabina.localNotice")}
        </p>
      </Panel>
    </>
  )
}

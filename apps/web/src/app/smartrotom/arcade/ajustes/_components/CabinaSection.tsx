"use client"

import { useTranslations } from "next-intl"
import { useArcadePrefs, type ScanlineIntensity } from "../../_hooks/useArcadePrefs"
import { Panel, Segmented, Switch } from "../../_components/ui"
import { SettingsRow } from "./SettingsRow"

const HEADING = "mb-1.5 font-ar-display text-[18px] font-normal leading-relaxed"

/**
 * The three preferences the arcade actually reads: Luces, Movimiento and Efectos del
 * rodillo. They live in `useArcadePrefs` (localStorage `smartrotom.arcade.prefs`; Luces is
 * the stored `scanlines` key) and apply the moment they change. Sound is a stored flag here;
 * the loot reel is its single consumer.
 */
export function CabinaSection() {
  const t = useTranslations("arcade")
  const { sound, motion, scanlines, setPref } = useArcadePrefs()

  const lightOptions: { value: ScanlineIntensity; label: string }[] = [
    { value: "off", label: t("ajustes.cabina.lightsOptions.off") },
    { value: "subtle", label: t("ajustes.cabina.lightsOptions.subtle") },
    { value: "strong", label: t("ajustes.cabina.lightsOptions.strong") },
  ]

  return (
    <>
      <Panel tone="void">
        <h2 className={`${HEADING} text-ar-acc`}>{t("ajustes.cabina.visual")}</h2>

        <SettingsRow label={t("ajustes.cabina.lights")} hint={t("ajustes.cabina.lightsHint")} stack>
          <Segmented
            label={t("ajustes.cabina.lights")}
            options={lightOptions}
            value={scanlines}
            onChange={(value) => setPref("scanlines", value)}
          />
        </SettingsRow>

        <SettingsRow label={t("ajustes.cabina.motion")} hint={t("ajustes.cabina.motionHint")}>
          <Switch label={t("ajustes.cabina.motion")} on={motion} onToggle={() => setPref("motion", !motion)} />
        </SettingsRow>
      </Panel>

      <Panel tone="void">
        <h2 className={`${HEADING} text-ar-acc`}>{t("ajustes.cabina.audio")}</h2>

        <SettingsRow label={t("ajustes.cabina.sound")} hint={t("ajustes.cabina.soundHint")}>
          <Switch label={t("ajustes.cabina.sound")} on={sound} onToggle={() => setPref("sound", !sound)} />
        </SettingsRow>

        <p className="mt-3.5 font-ar text-[14px] leading-relaxed text-ar-dim">{t("ajustes.cabina.localNotice")}</p>
      </Panel>
    </>
  )
}

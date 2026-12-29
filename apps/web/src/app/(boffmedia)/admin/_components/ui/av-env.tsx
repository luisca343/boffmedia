"use client"

import { useTranslations } from "next-intl"
import type { IconName, Tone } from "@boffmedia/ui"
import { AvStateIcon } from "./av-kit"

/* Which database am I about to mutate? NEXT_PUBLIC_* is inlined at build time,
 * so this resolves per-deploy, not per-request. Unset falls back to NODE_ENV,
 * which can only ever tell development from "some build" — set NEXT_PUBLIC_ENV
 * explicitly on staging or staging will label itself PROD. */
type AdminEnv = "production" | "staging" | "development"

const ENVS: readonly AdminEnv[] = ["production", "staging", "development"]

/* Validated, not cast: an empty or misspelt NEXT_PUBLIC_ENV would sail past a
 * `??` and land on a missing message key, which throws — a typo in a CI secret
 * must not be able to blank the admin console. */
const raw = process.env.NEXT_PUBLIC_ENV
export const ADMIN_ENV: AdminEnv = ENVS.includes(raw as AdminEnv)
  ? (raw as AdminEnv)
  : process.env.NODE_ENV === "production"
    ? "production"
    : "development"

/* Tone tracks blast radius, not novelty: prod is the one where a mistake is
 * permanent, so it is the one that stays coloured. The shape changes too, so
 * the three are told apart without relying on colour. */
const ENV_ICON: Record<AdminEnv, { icon: IconName; tone: Tone }> = {
  production: { icon: "globe", tone: "bad" },
  staging: { icon: "wrench", tone: "warn" },
  development: { icon: "monitor", tone: "neutral" },
}

export function AvEnvIcon() {
  const t = useTranslations("admin.shell")
  const { icon, tone } = ENV_ICON[ADMIN_ENV]
  return <AvStateIcon icon={icon} tone={tone} size={18} label={t(`envHint.${ADMIN_ENV}`)} />
}

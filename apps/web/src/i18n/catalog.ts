import { cache } from "react"
import type { AbstractIntlMessages } from "next-intl"
import { messages as toolsHytaleMessages } from "@boffmedia/tools-hytale/catalog"
import { messages as toolsMinecraftMessages } from "@boffmedia/tools-minecraft/catalog"
import { messages as toolsMhwildsMessages } from "@boffmedia/tools-mhwilds/catalog"
import { messages as toolsPokemonMessages } from "@boffmedia/tools-pokemon/catalog"
import { messages as toolsMewgenicsMessages } from "@boffmedia/tools-mewgenics/catalog"
import { messages as toolsMiscMessages } from "@boffmedia/tools-misc/catalog"
import { messages as toolsBattlesimMessages } from "@boffmedia/tools-battlesim/catalog"
import { messages as uiMessages } from "@boffmedia/ui/messages"
import { ALL_NAMESPACES, type Namespace } from "./manifest.generated"
import { coreNamespaces, segmentNamespaces, type ScopedPrefix } from "./scopes"
import { mergeMessages } from "./merge-messages"

export const SUPPORTED_LOCALES = ["en", "es"] as const
export const DEFAULT_LOCALE = "es"
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

const packageCatalogs = [
  toolsMinecraftMessages, toolsMhwildsMessages, toolsPokemonMessages,
  toolsMewgenicsMessages, toolsMiscMessages, toolsBattlesimMessages,
  toolsHytaleMessages, uiMessages,
]
const core = coreNamespaces(ALL_NAMESPACES)

const loadFile = cache(async (locale: SupportedLocale, namespace: Namespace): Promise<AbstractIntlMessages> => {
  try {
    const catalog = await import(/* @vite-ignore */ `../../locales/${locale}/${namespace}`)
    return catalog.default
  } catch (error) {
    console.warn(`Failed to load translation: ${namespace} for locale ${locale}`, error)
    return {}
  }
})

async function load(locale: SupportedLocale, scope: "core" | "all" | ScopedPrefix): Promise<AbstractIntlMessages> {
  const paths = scope === "core" ? core : scope === "all" ? ALL_NAMESPACES : segmentNamespaces(scope)
  const catalogs = await Promise.all(paths.map((path) => loadFile(locale, path)))
  if (scope === "core" || scope === "all") {
    for (const messages of packageCatalogs) catalogs.push(messages[locale] as AbstractIntlMessages)
  }
  return catalogs.reduce(mergeMessages, {})
}

export const loadMessages = cache(async (locale: string, scope: "core" | "all" | ScopedPrefix) => {
  if (locale !== "en") return load(DEFAULT_LOCALE, scope)
  const [fallback, translated] = await Promise.all([load(DEFAULT_LOCALE, scope), load(locale, scope)])
  return mergeMessages(fallback, translated)
})

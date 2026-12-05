import type { ToolActionLabels } from "@boffmedia/ui"

import { useToolT } from "./i18n"

/** The shared tool-bar action wording, from this package's `tools.actions.*`
 *  catalog block. One source so every Pokémon tool's bar reads the same. */
export function useToolActionLabels(): ToolActionLabels {
  const t = useToolT("tools.actions")
  return {
    share: t("share"),
    save: t("save"),
    saves: t("saves"),
    import: t("import"),
    export: t("export"),
    reset: t("reset"),
    resetConfirm: t("resetConfirm"),
    resetYes: t("resetYes"),
    cancel: t("cancel"),
    more: t("more"),
    noSaves: t("noSaves"),
  }
}

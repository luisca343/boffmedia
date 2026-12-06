"use client"

import { MHWILDS_UI_NS, useToolT } from "../../i18n"
import { ToolBarDivider, ToolHeaderButton } from "@boffmedia/ui"
import { MhActions, MhBar, MhModes } from "../../ui/mh-kit"
import { WishlistLink } from "./WishlistLink"

export function PlannerBar({
  name, onName, filled, total, skillCount, mode, onMode, onOpenSaved, onShare, onReset, onSave,
  onImport, onExport,
}: {
  name: string; onName: (v: string) => void; filled: number; total: number; skillCount: number
  mode: "build" | "compare"; onMode: (m: string) => void
  onOpenSaved: () => void; onShare: () => void; onReset: () => void; onSave: () => void
  onImport: () => void; onExport: () => void
}) {
  const t = useToolT("tools.mhwilds")
  const tUi = useToolT(MHWILDS_UI_NS)
  return (
    <MhBar
      titleSlot={
        <>
          {/* The h1's text is otherwise only the build name; this keeps the tool's
              name in the heading for screen readers. */}
          <span className="sr-only">{t("build_planner.title")}: </span>
          <input
            /* The build's editable name, rendered inside the bar's <h1>. It inherits the
               title typography; the dashed underline is the only edit affordance. */
            className="block max-w-full min-w-[3.75rem] [field-sizing:content] bg-transparent border-0 border-b-[1.5px] border-dashed border-transparent hover:border-line-2 focus:border-[var(--mh)] outline-none py-0.5 px-0.5 font-[inherit] text-[length:inherit] uppercase tracking-[inherit] text-txt"
            value={name}
            onChange={(e) => onName(e.target.value)}
            aria-label={t("build_planner.build_name_placeholder")}
            spellCheck={false}
          />
        </>
      }
      sub={`${t("build_planner.piecesCount", { filled, total })} · ${t("build_planner.skill_count", { count: skillCount })}`}
      tabs={
        <MhModes
          value={mode}
          onChange={onMode}
          options={[
            { value: "build", label: t("build_planner.compare.mode_edit") },
            { value: "compare", label: t("build_planner.compare.mode_compare") },
          ]}
        />
      }
      actions={
        <div className="flex items-center gap-1">
          <WishlistLink />
          <ToolBarDivider className="mx-1" />
          <ToolHeaderButton variant="primary" icon="save" label={tUi("actions.save")} iconOnlyBelow="sm" onClick={onSave} />
          <ToolHeaderButton variant="icon" icon="bookmark" label={t("build_planner.saved_builds")} onClick={onOpenSaved} />
          <MhActions onShare={onShare} onImport={onImport} onExport={onExport} rare={["import", "export"]} onReset={onReset} />
        </div>
      }
    />
  )
}

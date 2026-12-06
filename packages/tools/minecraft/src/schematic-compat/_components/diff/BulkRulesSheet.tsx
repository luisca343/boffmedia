"use client";

import { useEffect, useState } from "react";
import { useToolT } from "../../../i18n";
import { cn } from "@boffmedia/ui/cn";
import { Button, CAPTION, Icon, Modal, Seg } from "@boffmedia/ui";
import { AssetThumb } from "../../../ui";
import { type BulkAction, type BulkNsGroup } from "../ui/sch-tokens";

/** Drawer that resolves every missing block of a namespace in one pass. */
export function BulkRulesSheet({
  open,
  groups,
  onClose,
  onApply,
}: {
  open: boolean;
  groups: BulkNsGroup[];
  onClose: () => void;
  onApply: (actions: Record<string, BulkAction>) => void;
}) {
  const t = useToolT("tools.schematicCompat");
  const acts: [BulkAction, string][] = [
    ["skip", t("diff.bulkAction.skip")],
    ["remap", t("diff.bulkAction.remap")],
    ["air", t("diff.bulkAction.air")],
  ];
  const [actions, setActions] = useState<Record<string, BulkAction>>({});
  useEffect(() => {
    if (!open) setActions({});
  }, [open]);
  const set = (ns: string, a: BulkAction) => setActions((p) => ({ ...p, [ns]: a }));
  const canApply = Object.values(actions).some((a) => a && a !== "skip");

  return (
    <Modal
      open={open}
      onClose={onClose}
      placement="end"
      title={t("diff.bulkRulesTitle")}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t("diff.bulkCancel")}
          </Button>
          <Button variant="pri" size="sm" icon="check" disabled={!canApply} onClick={() => onApply(actions)}>
            {t("diff.bulkApply")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2.5">
        <div className="grid gap-1.5">
          <span className={cn(CAPTION, "text-accent-bright")}>{t("diff.bulkRules")}</span>
          <p className="text-13 text-txt-muted m-0 max-w-[40ch]">{t("diff.bulkRulesDesc")}</p>
        </div>
          {groups.map((g) => {
            const a = actions[g.namespace] || "skip";
            const would = a === "air" ? g.entries.length : a === "remap" ? g.remap : 0;
            return (
              <div key={g.namespace} className="border border-line bg-base-2 p-[0.6875rem]">
                <div className="flex items-center justify-between gap-2 mb-[0.5625rem]">
                  <span className="flex items-center gap-2">
                    <AssetThumb id={g.namespace + ":block"} size={20} />
                    <span className="font-mono text-13 font-semibold text-txt">{g.namespace}</span>
                    <span className="font-mono text-10 py-px px-1.5 bg-panel-2 text-txt-muted">{g.entries.length}</span>
                  </span>
                  {a !== "skip" && would > 0 ? (
                    <span className="inline-flex items-center gap-1 font-mono text-11 text-ok">
                      <Icon name="check" size={11} />
                      {t("diff.bulkWouldResolve", { count: would })}
                    </span>
                  ) : null}
                </div>
                <Seg
                  size="sm"
                  className="w-full"
                  aria-label={g.namespace}
                  value={a}
                  onChange={(v) => set(g.namespace, v as BulkAction)}
                  options={acts.map(([k, lbl]) => ({
                    value: k,
                    label: lbl + (k === "remap" && g.remap > 0 ? ` (${g.remap})` : ""),
                    disabled: k === "remap" && g.remap === 0,
                  }))}
                />
              </div>
            );
          })}
      </div>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import { useToolT } from "../../../i18n";
import { Button, CAPTION_11, Icon, Modal, Select, Seg } from "@boffmedia/ui";
import { cn } from "@boffmedia/ui/cn";
import { BUNDLED_VERSIONS, DEFAULT_VANILLA_VERSION } from "../../../engine/versions";
import type { ModLoader } from "../../../engine/registry/loader-detect";

export interface ManualEnvChoice {
  version: string;
  modLoader?: ModLoader;
}

const LOADERS: readonly (ModLoader | "none")[] = ["none", "forge", "neoforge", "fabric"];

/**
 * Shown when a picked folder carries no launcher metadata we recognise. Asking
 * for the version + loader directly is what turns "unsupported launcher" into a
 * one-question detour — the mod JARs already collected are still scanned, so the
 * resulting environment is identical to a detected one.
 */
export function ManualEnvDialog({
  open,
  jarCount,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  jarCount: number;
  onConfirm: (choice: ManualEnvChoice) => void;
  onCancel: () => void;
}) {
  const t = useToolT("tools.schematicCompat");
  const [version, setVersion] = useState<string>(DEFAULT_VANILLA_VERSION);
  const [loader, setLoader] = useState<ModLoader | "none">("none");

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      title={t("manualEnv.title")}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            {t("manualEnv.cancel")}
          </Button>
          <Button
            variant="pri"
            onClick={() => onConfirm({ version, modLoader: loader === "none" ? undefined : loader })}
          >
            {t("manualEnv.confirm")}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="flex items-start gap-2.5">
          <Icon name="info" size={18} className="shrink-0 mt-px text-accent-bright" />
          <div className="grid gap-1.5">
            <p className="m-0 text-13 leading-[1.5] text-txt-muted">{t("manualEnv.body")}</p>
            <p className="m-0 font-mono text-11 text-txt-dim">
              {t("manualEnv.jarsFound", { count: jarCount })}
            </p>
          </div>
        </div>

        <Select
          label={t("manualEnv.version")}
          value={version}
          onChange={setVersion}
          options={BUNDLED_VERSIONS.map((v) => ({ value: v, label: v }))}
        />

        <div className="grid gap-[0.4375rem]">
          <span className={cn(CAPTION_11, "text-txt-muted")}>{t("manualEnv.loader")}</span>
          <Seg
            size="sm"
            aria-label={t("manualEnv.loader")}
            value={loader}
            onChange={(v) => setLoader(v as ModLoader | "none")}
            options={LOADERS.map((l) => ({ value: l, label: l === "none" ? t("manualEnv.loaderNone") : l }))}
          />
        </div>
      </div>
    </Modal>
  );
}

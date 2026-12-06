"use client";

import { Seg } from "@boffmedia/ui";
import { useToolT } from "../../../i18n";
import type { PreviewMode } from "../../_store/tool.store";

/** Source / Result / Diff. Conversion-only — the last two need a diff. */
export function ModeSwitch({
  mode,
  convertedEnabled,
  onChange,
}: {
  mode: PreviewMode;
  convertedEnabled: boolean;
  onChange: (m: PreviewMode) => void;
}) {
  const t = useToolT("tools.schematicCompat");
  const disabledTitle = t("preview.modeDisabled");
  return (
    <Seg
      size="sm"
      value={mode}
      onChange={(v) => onChange(v as PreviewMode)}
      options={[
        { value: "source", label: t("preview.modeSource") },
        { value: "result", label: t("preview.modeResult"), disabled: !convertedEnabled, title: convertedEnabled ? undefined : disabledTitle },
        { value: "converted", label: t("preview.modeDiff"), disabled: !convertedEnabled, title: convertedEnabled ? undefined : disabledTitle },
      ]}
    />
  );
}

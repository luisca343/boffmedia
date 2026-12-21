import { useEffect, useState } from "react";

import { Button, Checkbox, Field, Icon, Input, Modal, RadioGroup, Textarea } from "@boffmedia/ui";

import { GameArt } from "../GameArt";
import { useT } from "../../i18n";
import { pickImageFile } from "../../runtime";
import type { DuplicateOptions } from "../../runtime";
import type { PackEntry } from "../../services/types";
import { formatServerAddress, parseServerAddress } from "./duplicateServer";

type IconChoice = "keep" | "none" | "pick";

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

/** The questions a duplicate asks before it starts: the new pack's details, its
 *  icon, and which parts of the instance come along. Mods, resource packs and
 *  shaders always do — a copy without them would not be the same pack. */
export function DuplicatePackDialog({
  open,
  entry,
  onClose,
  onSubmit,
}: {
  open: boolean;
  entry: PackEntry;
  onClose: () => void;
  onSubmit: (options: DuplicateOptions) => void;
}) {
  const t = useT("duplicateDialog");
  const { pack } = entry;
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [server, setServer] = useState("");
  const [iconChoice, setIconChoice] = useState<IconChoice>("keep");
  const [pickedPath, setPickedPath] = useState<string | null>(null);
  const [copyWorlds, setCopyWorlds] = useState(true);
  const [copyConfig, setCopyConfig] = useState(true);
  const [copyScreenshots, setCopyScreenshots] = useState(true);
  const [showErrors, setShowErrors] = useState(false);

  // Every opening starts from the source pack, so a cancelled attempt never
  // leaks its edits into the next one.
  useEffect(() => {
    if (!open) return;
    setName(t("copyName", { name: pack.name }));
    setSummary(pack.summary ?? "");
    setDescription(pack.description ?? "");
    setServer(formatServerAddress(entry.server));
    setIconChoice("keep");
    setPickedPath(null);
    setCopyWorlds(true);
    setCopyConfig(true);
    setCopyScreenshots(true);
    setShowErrors(false);
  }, [open, pack.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const parsed = parseServerAddress(server);
  const nameInvalid = !name.trim();

  const chooseIcon = async (value: string) => {
    if (value !== "pick") {
      setIconChoice(value as IconChoice);
      return;
    }
    try {
      const path = await pickImageFile();
      // Cancelling leaves the previous choice in place.
      if (path) {
        setPickedPath(path);
        setIconChoice("pick");
      }
    } catch {
      // The picker failing is no reason to lose the form; the choice stays.
    }
  };

  const submit = () => {
    if (nameInvalid || !parsed.ok) {
      setShowErrors(true);
      return;
    }
    const icon =
      iconChoice === "pick" && pickedPath ? { path: pickedPath } : iconChoice === "none" ? "none" : "keep";
    onSubmit({
      name: name.trim(),
      summary: summary.trim() || undefined,
      description: description.trim() || undefined,
      server: parsed.server,
      icon,
      copyWorlds,
      copyConfig,
      copyScreenshots,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("title")}
      footer={
        <>
          <Button size="sm" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button size="sm" variant="pri" onClick={submit}>
            {t("submit")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
          <h3 className="text-14 font-bold text-txt">{t("detailsSection")}</h3>
          <Field label={t("nameField")} error={showErrors && nameInvalid ? t("nameError") : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t("summaryField")}>
            <Input value={summary} maxLength={512} onChange={(e) => setSummary(e.target.value)} />
          </Field>
          <Field label={t("descriptionField")}>
            <Textarea
              rows={3}
              value={description}
              maxLength={2048}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field
            label={t("serverField")}
            hint={parsed.ok ? t("serverHint") : undefined}
            error={parsed.ok ? undefined : t("serverInvalid")}
          >
            <Input
              value={server}
              placeholder={t("serverPlaceholder")}
              onChange={(e) => setServer(e.target.value)}
            />
          </Field>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-14 font-bold text-txt">{t("iconSection")}</h3>
          <div className="flex items-start gap-4">
            {/* The preview follows the choice: the source icon, nothing, or a
                stand-in for a picked file (a local path cannot be shown here). */}
            <span className="grid size-14 flex-none place-items-center overflow-hidden border border-solid border-line bg-panel-2 text-txt-dim">
              {iconChoice === "keep" ? (
                <GameArt entry={entry} icon />
              ) : iconChoice === "pick" ? (
                <Icon name="image" size={22} />
              ) : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <RadioGroup
                aria-label={t("iconSection")}
                value={iconChoice}
                onChange={(v) => void chooseIcon(v)}
                options={[
                  { value: "keep", label: t("iconKeep") },
                  { value: "none", label: t("iconNone") },
                  {
                    value: "pick",
                    label: t("iconPick"),
                    description:
                      iconChoice === "pick" && pickedPath
                        ? t("iconPicked", { file: fileName(pickedPath) })
                        : undefined,
                  },
                ]}
              />
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="text-14 font-bold text-txt">{t("copySection")}</h3>
          {(
            [
              [copyWorlds, setCopyWorlds, "copyWorlds", "copyWorldsHint"],
              [copyConfig, setCopyConfig, "copyConfig", "copyConfigHint"],
              [copyScreenshots, setCopyScreenshots, "copyScreenshots", "copyScreenshotsHint"],
            ] as const
          ).map(([checked, set, label, hint]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <Checkbox checked={checked} onChange={set} label={t(label)} />
              <span className="pl-7 text-12 text-txt-dim">{t(hint)}</span>
            </div>
          ))}
          <p className="text-12 text-txt-dim">{t("alwaysCopied")}</p>
        </section>
      </div>
    </Modal>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { Badge, Button, Icon, LeadBar, Modal, cn, toast } from "@boffmedia/ui";

import { useT } from "../../i18n";
import { instanceDeletePath, localPackHandMods } from "../../runtime";
import {
  HAND_MODS_CHANGED,
  handModKey,
  handModLabels,
  jarFileName,
  keepOutOfPack,
  pendingHandMods,
} from "../../services/handMods";
import { adoptMod, removeFile, restorePackMod } from "../../services/localPackEdit";
import type { HandMod } from "../../services/types";
import { useApp } from "../../state/app";
import { failureReason, toOpError } from "./updateFailure";

// Mods changed by hand in the `mods/` folder of an own pack. The launcher
// installs and publishes the pack's list, so a jar swapped in the file explorer
// is undone at the next launch and never reaches anybody else. One list, shown
// in the three places where that matters: the Content tab, before playing and
// before publishing. Nothing is deleted or put back without the button saying so.

const NONE: HandMod[] = [];

/** The differences of one pack, read again when the window regains focus: the
 *  change is made in the file explorer, with the launcher open behind it. */
export function useHandMods(slug: string, active: boolean, refreshKey: string | number = 0) {
  const [found, setFound] = useState<{ slug: string; items: HandMod[] } | null>(null);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!active) {
      setFound(null);
      return;
    }
    let live = true;
    void localPackHandMods(slug).then((items) => {
      if (live) setFound({ slug, items });
    });
    return () => {
      live = false;
    };
  }, [slug, active, refreshKey, nonce]);

  useEffect(() => {
    if (!active) return;
    window.addEventListener("focus", reload);
    window.addEventListener(HAND_MODS_CHANGED, reload);
    return () => {
      window.removeEventListener("focus", reload);
      window.removeEventListener(HAND_MODS_CHANGED, reload);
    };
  }, [active, reload]);

  const current = active && found?.slug === slug ? found : null;
  const items = current?.items ?? NONE;
  const pending = useMemo(() => pendingHandMods(slug, items), [slug, items]);
  return { items, pending, ready: current !== null, loading: active && !current };
}

function HandModRow({
  slug,
  item,
  disabled,
  onSettled,
}: {
  slug: string;
  item: HandMod;
  disabled: boolean;
  onSettled?: () => void;
}) {
  const t = useT("handMods");
  const tc = useT("content");
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const { file, pack } = item;
  const { name, folder, pack: packLabel } = handModLabels(item);
  const fileName = file ? jarFileName(file) : "";
  const packName = pack ? jarFileName(pack) : "";

  const run = async (action: () => unknown, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      onSettled?.();
    } catch (err) {
      toast.error(failureReason(toOpError(err), tc));
    } finally {
      setBusy(false);
      // Also after a failure: "the pack has changed" means this list is stale.
      window.dispatchEvent(new Event(HAND_MODS_CHANGED));
    }
  };

  const detail =
    item.kind === "replaced"
      ? t(item.packOnDisk ? "replacedBoth" : "replacedGone", { file: fileName, pack: packName })
      : t(item.kind, { file: fileName || packName });
  const discardDetail =
    item.kind === "added"
      ? t("discardAdded")
      : item.packOnDisk
        ? t("discardKeep", { file: fileName, pack: packName })
        : t(item.packInstalled ? "discardRestore" : "discardLater", { file: fileName, pack: packName });
  const off = disabled || busy;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-solid border-line py-3 pl-5 pr-4">
      <div className="min-w-0 flex-1 basis-64">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          <span className="text-14 font-bold text-txt">{name}</span>
          {item.kind === "replaced" && (
            <span className="break-all font-mono text-12 text-txt-muted">
              {packLabel} → <span className="text-accent-bright">{folder}</span>
            </span>
          )}
        </p>
        <p className="mt-0.5 break-words text-13 leading-[1.45] text-txt-muted">{detail}</p>
      </div>

      {!discarding && (
        <div className="flex flex-wrap items-center gap-2">
          {file && (
            <>
              <Button
                size="sm"
                variant="pri"
                icon={pack ? "swap" : "plus"}
                loading={busy}
                disabled={off}
                onClick={() =>
                  void run(
                    () => adoptMod(slug, file, pack?.path),
                    t(pack ? "adoptedToast" : "addedToast", { name }),
                  )
                }
              >
                {item.kind === "replaced"
                  ? t("replaceAction", { pack: packLabel })
                  : t(item.kind === "changed" ? "changedAction" : "addAction")}
              </Button>
              <Button size="sm" variant="ghost" disabled={off} onClick={() => setDiscarding(true)}>
                {t("discardAction")}
              </Button>
            </>
          )}
          {!file && pack && (
            <>
              <Button
                size="sm"
                icon="refresh"
                loading={busy}
                disabled={off}
                onClick={() => void run(() => restorePackMod(slug, item), t("restoredToast", { name }))}
              >
                {t("restoreAction")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={off}
                onClick={() => void run(() => removeFile(slug, pack.path), tc("removed", { name }))}
              >
                {t("removeAction")}
              </Button>
            </>
          )}
        </div>
      )}

      {/* Inline and not a dialog: this list is already inside one when it asks
          before playing or publishing. */}
      {discarding && file && (
        <div className="flex basis-full flex-wrap items-center gap-x-4 gap-y-2.5 border border-solid border-line bg-panel px-3 py-2.5">
          <p className="min-w-0 flex-1 basis-64 break-words text-13 leading-[1.45] text-txt">{discardDetail}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" disabled={off} onClick={() => setDiscarding(false)}>
              {t("cancel")}
            </Button>
            {item.kind === "added" && (
              <Button
                size="sm"
                disabled={off}
                onClick={() => void run(() => keepOutOfPack(slug, file.sha512), t("keptToast", { name }))}
              >
                {t("keepAction")}
              </Button>
            )}
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              loading={busy}
              disabled={off}
              onClick={() =>
                void run(
                  () => (item.kind === "added" ? instanceDeletePath(slug, file.path) : restorePackMod(slug, item)),
                  t("discardedToast", { file: fileName }),
                )
              }
            >
              {t(item.kind === "added" ? "deleteFileAction" : "deleteAction")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function HandModsNotice({
  slug,
  items,
  lead,
  disabled = false,
  onSettled,
  className,
}: {
  slug: string;
  items: HandMod[];
  lead: ReactNode;
  disabled?: boolean;
  onSettled?: () => void;
  className?: string;
}) {
  const t = useT("handMods");
  if (items.length === 0) return null;
  return (
    <section aria-label={t("title")} className={cn("relative border border-solid border-line bg-panel-2", className)}>
      <LeadBar tone="warn" />
      <header className="flex items-start gap-3 py-3 pl-5 pr-4">
        <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-warn" />
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-body text-15 font-semibold normal-case not-italic text-txt">
            {t("title")} <Badge tone="warn">{items.length}</Badge>
          </h3>
          <p className="mt-0.5 text-13 leading-[1.45] text-txt-muted">{lead}</p>
        </div>
      </header>
      <ul className="scroll max-h-[45vh]">
        {items.map((item) => (
          <HandModRow key={handModKey(item)} slug={slug} item={item} disabled={disabled} onSettled={onSettled} />
        ))}
      </ul>
    </section>
  );
}

/** Asked by `play()` and `install()` when the folder and the pack disagree,
 *  because both of them put the pack's files back. */
export function HandModsGate() {
  const { handModsPrompt, answerHandMods, reloadPacks } = useApp();
  const t = useT("handMods");
  const { pending, loading } = useHandMods(handModsPrompt?.slug ?? "", handModsPrompt !== null);
  if (!handModsPrompt) return null;

  const { slug, name, action } = handModsPrompt;
  const items = loading ? handModsPrompt.items : pending;
  const settled = items.length === 0;
  const playing = action === "play";
  return (
    <Modal
      open
      size="lg"
      onClose={() => answerHandMods(false)}
      title={name}
      footer={
        <>
          <Button variant="ghost" onClick={() => answerHandMods(false)}>
            {t("cancel")}
          </Button>
          <Button
            variant={settled ? "pri" : "default"}
            icon={playing ? "play" : "download"}
            onClick={() => answerHandMods(true)}
          >
            {t(playing ? (settled ? "play" : "playAnyway") : settled ? "install" : "installAnyway")}
          </Button>
        </>
      }
    >
      {settled ? (
        <p className="text-14 text-txt">{t("settled")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <HandModsNotice slug={slug} items={items} lead={t("gateLead")} onSettled={reloadPacks} />
          <p className="text-13 leading-[1.45] text-txt-muted">
            {t(playing ? "playConsequence" : "installConsequence")}
          </p>
        </div>
      )}
    </Modal>
  );
}

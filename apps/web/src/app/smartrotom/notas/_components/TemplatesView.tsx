"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import type { NoteTemplate as OwnTemplate } from "@boffmedia/shared";
import { useRotomRequest } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import type { ApiResponse } from "@/services/boffAPI";
import { TEMPLATES } from "../_data/templates";
import { MARKERS } from "../_utils/colors";
import {
  Button,
  ContextMenu,
  Icon,
  IconButton,
  MODAL_PANEL,
  Overlay,
  toast,
  type MenuState,
} from "./ui";
import { ErrorState, ListSkeleton } from "./StateViews";

// Plantillas (RF-50): the built-in starters and the player's own templates. Own templates come
// from the server (the list carries their sanitised content, there is no get-one route), are
// fetched once per load and refetched after create / rename / delete.

export interface UseTemplates {
  list: OwnTemplate[];
  status: "loading" | "error" | "ready";
  reload: () => void;
  create: (name: string, noteId: number) => Promise<boolean>;
  rename: (id: number, name: string) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
}

export function useNoteTemplates(): UseTemplates {
  const t = useTranslations("notas");
  const req = useRotomRequest<OwnTemplate[]>(DocumentsService.getTemplates);
  const { refetch } = req;
  const list = req.data ?? [];
  const status: UseTemplates["status"] =
    req.isLoading && list.length === 0
      ? "loading"
      : req.error && list.length === 0
        ? "error"
        : "ready";

  // An HTTP failure resolves to `{ success: false }`; only `success` tells the two apart.
  const run = useCallback(
    async <T,>(
      call: Promise<ApiResponse<T>>,
      failKey: string,
    ): Promise<boolean> => {
      try {
        const res = await call;
        if (!res?.success) throw new Error(res?.userMessage ?? t(failKey));
        await refetch();
        return true;
      } catch (e) {
        toast(
          e instanceof Error && e.message ? e.message : t(failKey),
          "error",
        );
        return false;
      }
    },
    [refetch, t],
  );

  const create = useCallback(
    async (name: string, noteId: number) => {
      const ok = await run(
        DocumentsService.createTemplate({ name, noteId }),
        "templates.saveFailed",
      );
      if (ok) toast(t("templates.saved", { name }));
      return ok;
    },
    [run, t],
  );
  const rename = useCallback(
    async (id: number, name: string) => {
      const ok = await run(
        DocumentsService.renameTemplate(id, { name }),
        "templates.renameFailed",
      );
      if (ok) toast(t("templates.renamed"));
      return ok;
    },
    [run, t],
  );
  const remove = useCallback(
    async (id: number) => {
      const ok = await run(
        DocumentsService.deleteTemplate(id),
        "templates.deleteFailed",
      );
      if (ok) toast(t("templates.deleted"));
      return ok;
    },
    [run, t],
  );

  return { list, status, reload: () => void refetch(), create, rename, remove };
}

const NAME_MAX = 80;

// Name field dialog for "Guardar como plantilla" and "Renombrar": Enter submits, Escape and the
// scrim close it, the name field takes focus.
export function TemplateNameDialog({
  title,
  hint,
  initialName,
  submitLabel,
  onSubmit,
  onClose,
}: {
  title: string;
  hint?: string;
  initialName: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const clean = name.trim();
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <form
        className={`${MODAL_PANEL} w-full max-w-[520px]`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!clean || busy) return;
          setBusy(true);
          const ok = await onSubmit(clean);
          setBusy(false);
          if (ok) onClose();
        }}
      >
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          {hint && (
            <p className="m-0 mb-3.5 text-[14px] text-nt-ink2">{hint}</p>
          )}
          <label
            className="mb-[5px] block text-xs font-semibold text-nt-ink2"
            htmlFor="nt-tpl-name"
          >
            {t("templates.nameLabel")}
          </label>
          <input
            id="nt-tpl-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            className="h-[38px] w-full rounded-lg border border-nt-line2 bg-nt-raise px-[11px] text-nt-ink outline-none placeholder:text-nt-ink3 focus:border-nt-pen focus:shadow-[0_0_0_3px_rgb(var(--nt-pen-soft))]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={!clean} loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Overlay>
  );
}

function DeleteTemplateDialog({
  name,
  onConfirm,
  onClose,
}: {
  name: string;
  onConfirm: () => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [busy, setBusy] = useState(false);
  const title = t("templates.deleteTitle");
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[520px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          <p className="m-0 text-[14px] text-nt-ink2">
            {t("templates.deleteBody", { name })}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" autoFocus onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="bad"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await onConfirm();
              setBusy(false);
              if (ok) onClose();
            }}
          >
            {t("templates.delete")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}

function Preview({ rgb }: { rgb: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[92px] w-full flex-col gap-1.5 rounded-[9px] bg-nt-side p-[11px]"
    >
      <i
        className="block h-2.5 w-[55%] rounded-[3px]"
        style={{ background: `rgb(${rgb})` }}
      />
      <i className="block h-1.5 rounded-[3px] bg-nt-line2" />
      <i className="block h-1.5 w-[80%] rounded-[3px] bg-nt-line2" />
      <i className="block h-1.5 w-[65%] rounded-[3px] bg-nt-line2" />
    </span>
  );
}

export function TemplatesView({
  templates,
  onUse,
}: {
  templates: UseTemplates;
  onUse: (tpl: { name: string; content: string }) => void;
}) {
  const t = useTranslations("notas");
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [renaming, setRenaming] = useState<OwnTemplate | null>(null);
  const [deleting, setDeleting] = useState<OwnTemplate | null>(null);
  const { list, status } = templates;

  const open = (tpl: OwnTemplate, el: Element) => {
    const r = el.getBoundingClientRect();
    setMenu({
      x: Math.round(r.left),
      y: Math.round(r.bottom + 4),
      items: [
        {
          icon: "pencil",
          label: t("templates.rename"),
          onClick: () => setRenaming(tpl),
        },
        {
          icon: "trash",
          label: t("templates.delete"),
          danger: true,
          onClick: () => setDeleting(tpl),
        },
      ],
    });
  };

  const cardCls =
    "flex flex-col gap-2 rounded-[14px] border border-nt-line2 bg-nt-raise p-3.5";
  const grid =
    "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5 p-0";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-nt-paper">
      <div className="mx-auto max-w-[820px] px-9 pb-[60px] pt-[30px] m-compact:px-[18px] m-compact:pb-[30px] m-compact:pt-3.5 m-phone:px-4 m-phone:pt-[18px]">
        <h1 className="m-0 font-nt-display text-[38px] font-extrabold leading-[1.08] [font-variation-settings:'wdth'_82] m-compact:text-[25px] m-phone:text-[28px]">
          <span className="-mx-[.12em] bg-[linear-gradient(transparent_var(--nt-band),rgb(var(--nt-mk))_var(--nt-band))] px-[.12em]">
            {t("templates.title")}
          </span>
        </h1>
        <p className="mb-5 mt-2 max-w-[600px] text-nt-ink2">
          {t("templates.intro")}
        </p>

        <h2 className="mb-2.5 mt-0 font-nt-display text-[19px] font-bold">
          {t("templates.builtIn")}
        </h2>
        <ul className={grid}>
          {TEMPLATES.map((tpl) => (
            <li key={tpl.id} className={`${cardCls} flex-1`}>
              <Preview rgb={MARKERS[tpl.marker].rgb} />
              <b className="text-[16px] text-nt-ink">{t(tpl.nameKey)}</b>
              <span className="flex-1 text-[13px] text-nt-ink2">
                {t(tpl.descKey)}
              </span>
              <Button
                variant="neutral"
                size="sm"
                aria-label={t("templates.useNamed", { name: t(tpl.nameKey) })}
                onClick={() =>
                  onUse({ name: t(tpl.nameKey), content: t(tpl.contentKey) })
                }
              >
                {t("templates.use")}
              </Button>
            </li>
          ))}
        </ul>

        <h2 className="mb-2.5 mt-[30px] flex items-baseline gap-2 font-nt-display text-[19px] font-bold">
          {t("templates.own")}
          {list.length > 0 && (
            <span className="text-[13px] font-normal text-nt-ink3">
              {list.length}
            </span>
          )}
        </h2>
        {status === "loading" && <ListSkeleton rows={2} />}
        {status === "error" && <ErrorState onRetry={templates.reload} />}
        {status === "ready" && list.length === 0 && (
          <p className="m-0 text-nt-ink3">{t("templates.ownEmpty")}</p>
        )}
        {status === "ready" && list.length > 0 && (
          <ul className={grid}>
            {list.map((tpl) => (
              <li key={tpl.id} className={cardCls}>
                <Preview rgb={MARKERS.m3.rgb} />
                <b className="min-w-0 break-words text-[16px] text-nt-ink">
                  {tpl.name}
                </b>
                <span className="flex-1" />
                <div className="flex items-center gap-2">
                  <Button
                    variant="neutral"
                    size="sm"
                    className="flex-1"
                    aria-label={t("templates.useNamed", { name: tpl.name })}
                    onClick={() =>
                      onUse({ name: tpl.name, content: tpl.content })
                    }
                  >
                    {t("templates.use")}
                  </Button>
                  <IconButton
                    aria-label={t("templates.options", { name: tpl.name })}
                    aria-haspopup="menu"
                    onClick={(e) => open(tpl, e.currentTarget)}
                  >
                    <Icon name="more" size={18} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menu.items}
          onClose={() => setMenu(null)}
        />
      )}
      {renaming && (
        <TemplateNameDialog
          title={t("templates.renameTitle")}
          initialName={renaming.name}
          submitLabel={t("common.save")}
          onSubmit={(name) => templates.rename(renaming.id, name)}
          onClose={() => setRenaming(null)}
        />
      )}
      {deleting && (
        <DeleteTemplateDialog
          name={deleting.name}
          onConfirm={() => templates.remove(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

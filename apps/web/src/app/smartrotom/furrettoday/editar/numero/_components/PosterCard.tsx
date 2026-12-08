"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { FurretIssue, UpdateFurretIssueDto } from "@boffmedia/shared";

import { userMessageFrom } from "@/services/boffAPI";

import { Button, CardFlat, Field, Input } from "../../../_components/ui";
import { useSaveIssue } from "../../../_hooks/queries";
import { ftToast } from "../../../_utils/toast";
import { SaveFailureRow } from "../../_components/SaveFailureRow";
import { UploadButton } from "../../_components/UploadButton";

// Caps and the URL rule mirror the API's DTO (imageUrl 255, /uploads/ or https://; caption 120).
const MAX = { url: 255, caption: 120 } as const;
const URL_OK = /^(\/uploads\/|https:\/\/)/;

interface Failure {
  reason: string;
  retry: () => void;
}

/**
 * The «Este número» Póster card: the pull-out poster of Portada (image + short
 * caption). Like the other cards, nothing reaches Portada until «Guardar
 * número». An empty image removes the poster, and takes the caption with it.
 */
export function PosterCard({ state }: { state: FurretIssue }) {
  // The form restarts when another issue loads.
  return <PosterForm key={state.issue} state={state} />;
}

function PosterForm({ state }: { state: FurretIssue }) {
  const t = useTranslations("furrettoday.numero");
  const save = useSaveIssue(state.issue);

  const [url, setUrl] = useState(state.poster?.imageUrl ?? "");
  const [caption, setCaption] = useState(state.poster?.caption ?? "");
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const cleanUrl = url.trim();
  const cleanCaption = caption.trim();
  const dirty =
    cleanUrl !== (state.poster?.imageUrl ?? "") ||
    cleanCaption !== (state.poster?.caption ?? "");

  const urlError = attempted
    ? cleanUrl === "" && cleanCaption !== ""
      ? t("posterErrNoImage")
      : cleanUrl !== "" && (!URL_OK.test(cleanUrl) || cleanUrl.length > MAX.url)
        ? t("posterErrUrl")
        : null
    : null;

  function send() {
    setAttempted(true);
    const bad =
      (cleanUrl === "" && cleanCaption !== "") ||
      (cleanUrl !== "" && (!URL_OK.test(cleanUrl) || cleanUrl.length > MAX.url));
    if (bad) return;

    const data: UpdateFurretIssueDto = {
      poster: cleanUrl ? { imageUrl: cleanUrl, caption: cleanCaption || null } : null,
    };
    const run = () => {
      setFailure(null);
      save.mutate(data, {
        onSuccess: () => ftToast(t("saved")),
        onError: (error) =>
          setFailure({ reason: userMessageFrom(error, t("saveError")), retry: run }),
      });
    };
    run();
  }

  const busy = save.isPending;
  const previewable = URL_OK.test(cleanUrl);

  return (
    <CardFlat className="overflow-hidden">
      <div className="border-t-ft-hair flex flex-wrap items-center gap-2.5 border-b border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <h2 className="font-ft-display rounded-ft-pill bg-ft-yellow px-3 py-0.5 text-xl text-ft-ink">
          {t("posterCardTitle")}
        </h2>
        <Link
          href="/smartrotom/furrettoday#poster"
          className="font-ft-ui ml-auto inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4"
        >
          {t("viewOnCover")}
        </Link>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm font-semibold leading-snug text-ft-deck">{t("posterHelp")}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-start gap-x-4 gap-y-3 ftc-600:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-2">
            <Field
              label={t("posterImage")}
              counter={{ n: url.length, max: MAX.url }}
              error={urlError}
            >
              <Input
                value={url}
                maxLength={MAX.url}
                placeholder={t("posterImagePh")}
                onChange={(e) => setUrl(e.target.value)}
              />
            </Field>
            <UploadButton onUploaded={setUrl} disabled={busy} />
          </div>
          {previewable ? (
            <img
              src={cleanUrl}
              alt={t("posterPreviewAlt")}
              className="aspect-[4/5] w-32 justify-self-end border-[3px] border-ft-ink bg-white object-cover shadow-ft-pop-sm ftc-600:justify-self-start"
            />
          ) : null}
        </div>
        <Field label={t("posterCaption")} counter={{ n: caption.length, max: MAX.caption }}>
          <Input
            value={caption}
            maxLength={MAX.caption}
            placeholder={t("posterCaptionPh")}
            onChange={(e) => setCaption(e.target.value)}
          />
        </Field>

        {failure ? (
          <SaveFailureRow reason={failure.reason} onRetry={failure.retry} busy={busy} />
        ) : null}
      </div>

      <div className="border-t-ft-hair flex flex-wrap items-center gap-3 border-t border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-ft-deck">
          {t("draftNote")}
        </p>
        <Button
          variant={dirty ? "accent" : "ghost"}
          size="md"
          loading={busy}
          disabled={!dirty}
          reason={!dirty ? t("noChanges") : undefined}
          onClick={send}
        >
          {busy ? t("saving") : t("save")}
        </Button>
      </div>
    </CardFlat>
  );
}

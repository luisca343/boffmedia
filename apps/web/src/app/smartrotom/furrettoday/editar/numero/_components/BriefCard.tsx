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

// Caps mirror the API's DTO limits (briefTitle 48, briefWhen 14).
const MAX = { title: 48, when: 14 } as const;

interface Failure {
  reason: string;
  retry: () => void;
}

/**
 * The «Este número» Breve card: one short notice from Redacción for «En el
 * servidor» and the ticker. Like the poll card, nothing reaches Portada until
 * «Guardar número». Empty title = no breve (clears both fields).
 */
export function BriefCard({ state }: { state: FurretIssue }) {
  // The form restarts when another issue loads.
  return <BriefForm key={state.issue} state={state} />;
}

function BriefForm({ state }: { state: FurretIssue }) {
  const t = useTranslations("furrettoday.numero");
  const save = useSaveIssue(state.issue);

  const [title, setTitle] = useState(state.briefTitle ?? "");
  const [when, setWhen] = useState(state.briefWhen ?? "");
  const [failure, setFailure] = useState<Failure | null>(null);

  const cleanTitle = title.trim();
  const cleanWhen = when.trim();
  const dirty =
    cleanTitle !== (state.briefTitle ?? "") || cleanWhen !== (state.briefWhen ?? "");

  function send() {
    const data: UpdateFurretIssueDto = {
      briefTitle: cleanTitle || null,
      // A «cuándo» with no title would be an orphan: clear it together.
      briefWhen: cleanTitle ? cleanWhen || null : null,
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

  return (
    <CardFlat className="overflow-hidden">
      <div className="border-t-ft-hair flex flex-wrap items-center gap-2.5 border-b border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <h2 className="font-ft-display rounded-ft-pill bg-ft-yellow px-3 py-0.5 text-xl text-ft-ink">
          {t("briefTitleCard")}
        </h2>
        <Link
          href="/smartrotom/furrettoday#en-el-servidor"
          className="font-ft-ui ml-auto inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4"
        >
          {t("viewOnCover")}
        </Link>
      </div>

      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm font-semibold leading-snug text-ft-deck">{t("briefHelp")}</p>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,14rem)] gap-x-3 gap-y-3 ftc-600:grid-cols-1">
          <Field label={t("briefHeadline")} counter={{ n: title.length, max: MAX.title }}>
            <Input
              value={title}
              maxLength={MAX.title}
              placeholder={t("briefHeadlinePh")}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label={t("briefWhen")} counter={{ n: when.length, max: MAX.when }}>
            <Input
              value={when}
              maxLength={MAX.when}
              placeholder={t("briefWhenPh")}
              onChange={(e) => setWhen(e.target.value)}
            />
          </Field>
        </div>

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

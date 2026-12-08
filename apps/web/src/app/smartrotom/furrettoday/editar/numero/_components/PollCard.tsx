"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { FurretIssue, UpdateFurretIssueDto } from "@boffmedia/shared";

import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI";

import { Button, CardFlat, Field, Input, Pill, Select } from "../../../_components/ui";
import { POLL_LOCKED, useSaveIssue } from "../../../_hooks/queries";
import { closesAtFor, pollPercents, type ClosePreset } from "../../../_utils/issue";
import { ftToast } from "../../../_utils/toast";
import { SaveFailureRow } from "../../_components/SaveFailureRow";

// Caps mirror the API's DTO limits, so the client never sends what it refuses.
const MAX = { question: 160, option: 60 } as const;
const OPTIONS = { min: 2, max: 4 } as const;
const TONES = ["bg-ft-yellow", "bg-ft-cyan", "bg-ft-pink-soft", "bg-ft-yellow-soft"] as const;
const PRESETS: ClosePreset[] = ["thursday", "friday", "sunday"];

type Closes = "keep" | ClosePreset;

interface PollForm {
  question: string;
  options: string[];
  open: boolean;
  closes: Closes;
}

function formOf(state: FurretIssue): PollForm {
  return {
    question: state.question ?? "",
    options: state.options.length > 0 ? [...state.options] : ["", ""],
    open: state.open,
    closes: "keep",
  };
}

interface Failure {
  reason: string;
  retry: () => void;
}

const whenOptions: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Madrid",
};

/**
 * The «Este número» Encuesta card. Nothing reaches Portada until «Guardar
 * número». Once a vote exists the question and options are read-only (changing
 * them would change what people voted for) while «Cierra» and Abrir/Cerrar stay
 * editable. A 409 FURRET_POLL_LOCKED (a vote landed while the form was open)
 * switches the card to that locked view instead of showing a generic error.
 */
export function PollCard({ state }: { state: FurretIssue }) {
  const t = useTranslations("furrettoday.numero");
  // A vote that lands while editing re-reads the poll, which flips `locked` and
  // re-keys the form below; this note survives that remount.
  const [switchedToLocked, setSwitchedToLocked] = useState(false);

  return (
    <CardFlat className="overflow-hidden">
      <PollForm
        // The form restarts when the poll locks or another issue loads.
        key={`${state.issue}-${state.locked}`}
        state={state}
        notice={switchedToLocked && state.locked ? t("lockedSwitched") : null}
        onLockedConflict={() => setSwitchedToLocked(true)}
      />
    </CardFlat>
  );
}

function PollForm({
  state,
  notice,
  onLockedConflict,
}: {
  state: FurretIssue;
  notice: string | null;
  onLockedConflict: () => void;
}) {
  const t = useTranslations("furrettoday.numero");
  const { date } = useFormat();
  const save = useSaveIssue(state.issue);

  const [form, setForm] = useState<PollForm>(() => formOf(state));
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const locked = state.locked;
  const filled = form.options.map((o) => o.trim()).filter(Boolean);
  const question = form.question.trim();

  const questionChanged = question !== (state.question ?? "");
  const optionsChanged = JSON.stringify(filled) !== JSON.stringify(state.options);
  const openChanged = form.open !== state.open;
  const closesChanged = form.closes !== "keep";
  const dirty =
    (!locked && (questionChanged || optionsChanged)) || openChanged || closesChanged;

  // Validation mirrors the server's rules; shown only after the first attempt.
  const errors = {
    question: !locked && form.open && !question ? t("errQuestion") : null,
    options: locked
      ? null
      : filled.length > 0 && filled.length < OPTIONS.min
        ? t("errOptions")
        : form.open && filled.length < OPTIONS.min
          ? t("errOptions")
          : new Set(filled).size !== filled.length
            ? t("errDuplicate")
            : null,
  };

  function setOption(i: number, value: string) {
    setForm((f) => ({ ...f, options: f.options.map((o, k) => (k === i ? value : o)) }));
  }

  function send() {
    setAttempted(true);
    if (errors.question || errors.options) return;

    const data: UpdateFurretIssueDto = {};
    if (!locked) {
      if (questionChanged) data.question = question || null;
      if (optionsChanged) data.options = filled.length > 0 ? filled : null;
    }
    if (openChanged) data.open = form.open;
    if (form.closes !== "keep") data.closesAt = closesAtFor(form.closes).toISOString();

    const run = () => {
      setFailure(null);
      save.mutate(data, {
        onSuccess: () => {
          setAttempted(false);
          setForm((f) => ({ ...f, closes: "keep" }));
          ftToast(t("saved"));
        },
        onError: (error) => {
          if (apiErrorCodeFrom(error) === POLL_LOCKED) {
            onLockedConflict();
            return;
          }
          setFailure({ reason: userMessageFrom(error, t("saveError")), retry: run });
        },
      });
    };
    run();
  }

  const busy = save.isPending;
  const percents = pollPercents(state.counts);
  const effectiveOpen = state.hasPoll && !state.closed;
  const status = !state.hasPoll
    ? { variant: "neutral" as const, label: t("statusNone") }
    : effectiveOpen
      ? { variant: "ok" as const, label: t("statusOpen") }
      : { variant: "warn" as const, label: t("statusClosed") };

  const keepLabel = state.closesAt
    ? t("closeKeep", { when: date(new Date(state.closesAt), whenOptions) })
    : t("closeKeepNone");
  const closesHint =
    form.closes !== "keep"
      ? t("closesOn", { when: date(closesAtFor(form.closes), whenOptions) })
      : null;

  return (
    <>
      <div className="border-t-ft-hair flex flex-wrap items-center gap-2.5 border-b border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <h2 className="font-ft-display rounded-ft-pill bg-ft-pink px-3 py-0.5 text-xl text-ft-ink">
          {t("cardTitle")}
        </h2>
        <Pill variant="accent">{t("issueLabel", { issue: state.issue })}</Pill>
        <Pill variant={status.variant}>{status.label}</Pill>
        <span className="font-ft-ui text-sm font-bold">
          {t("totalVotes", { count: state.total })}
        </span>
        <Link
          href="/smartrotom/furrettoday#encuesta"
          className="font-ft-ui ml-auto inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4"
        >
          {t("viewOnCover")}
        </Link>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {notice ? (
          <p
            role="status"
            className="rounded-ft-md border-2 border-ft-ink bg-ft-yellow-soft px-3.5 py-2.5 text-sm font-bold leading-snug"
          >
            {notice}
          </p>
        ) : null}

        {locked ? (
          <div className="flex flex-col gap-3">
            <p className="font-ft-ui text-base font-bold leading-snug">{state.question}</p>
            <ul className="flex flex-col gap-2 ftw-2300:gap-3">
              {state.options.map((label, i) => (
                <li
                  key={`${i}-${label}`}
                  className="border-ft relative flex min-h-11 items-center gap-2.5 overflow-hidden rounded-ft-md border-ft-ink bg-white px-3"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 ${TONES[i % TONES.length]}`}
                    style={{ width: `${percents[i]}%` }}
                  />
                  {/* The fill's edge as two ticks, clear of the option text. */}
                  {percents[i] > 0 && percents[i] < 100 ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute top-0 h-2 w-0.5 -translate-x-1/2 bg-ft-ink"
                        style={{ left: `${percents[i]}%` }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 h-2 w-0.5 -translate-x-1/2 bg-ft-ink"
                        style={{ left: `${percents[i]}%` }}
                      />
                    </>
                  ) : null}
                  <span className="font-ft-ui relative text-sm font-bold leading-tight">{label}</span>
                  <span className="font-ft-ui relative ml-auto shrink-0 text-sm font-bold tabular-nums">
                    {t("totalVotes", { count: state.counts[i] ?? 0 })} · {percents[i]} %
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sm font-semibold leading-snug text-ft-deck">{t("lockedNote")}</p>
          </div>
        ) : (
          <>
            <Field
              label={t("question")}
              counter={{ n: form.question.length, max: MAX.question }}
              error={attempted ? errors.question : null}
            >
              <Input
                value={form.question}
                maxLength={MAX.question}
                placeholder={t("questionPh")}
                onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
              />
            </Field>

            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="lt font-ft-ui pb-1.5">{t("options")}</legend>
              {form.options.map((value, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[2rem_minmax(0,1fr)_2.75rem] items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={`font-ft-display grid size-8 place-items-center rounded-full border-2 border-ft-ink text-base ${TONES[i % TONES.length]}`}
                  >
                    {i + 1}
                  </span>
                  <Input
                    size="sm"
                    value={value}
                    maxLength={MAX.option}
                    aria-label={t("optionN", { n: i + 1 })}
                    placeholder={t("optionPh")}
                    aria-invalid={attempted && errors.options ? true : undefined}
                    onChange={(e) => setOption(i, e.target.value)}
                  />
                  <Button
                    variant="soft"
                    size="sm"
                    iconOnly
                    aria-label={t("removeOption", { n: i + 1 })}
                    disabled={form.options.length <= OPTIONS.min}
                    onClick={() =>
                      setForm((f) => ({ ...f, options: f.options.filter((_, k) => k !== i) }))
                    }
                  >
                    <span aria-hidden="true">×</span>
                  </Button>
                </div>
              ))}
              {attempted && errors.options ? (
                <p role="alert" className="font-ft-ui text-sm font-bold leading-snug text-ft-bad">
                  {errors.options}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="neutral"
                  size="sm"
                  disabled={form.options.length >= OPTIONS.max}
                  onClick={() => setForm((f) => ({ ...f, options: [...f.options, ""] }))}
                >
                  {t("addOption")}
                </Button>
                <span className="font-ft-ui text-sm font-semibold text-ft-deck">
                  {t("optionsCount", { count: form.options.length })}
                </span>
              </div>
            </fieldset>
          </>
        )}

        {/* The select takes the room it needs for the full date; the button wraps under it. */}
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <div className="min-w-[20rem] flex-1 ftc-600:min-w-full">
            <Field label={t("closes")}>
              <Select
                value={form.closes}
                onChange={(e) => setForm((f) => ({ ...f, closes: e.target.value as Closes }))}
              >
                <option value="keep">{keepLabel}</option>
                {PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {t(
                      p === "thursday"
                        ? "presetThursday"
                        : p === "friday"
                          ? "presetFriday"
                          : "presetSunday",
                    )}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-col items-start gap-1">
            <Button
              variant={form.open ? "soft" : "neutral"}
              size="md"
              onClick={() => setForm((f) => ({ ...f, open: !f.open }))}
            >
              {form.open ? t("closeNow") : t("reopen")}
            </Button>
          </div>
        </div>
        {closesHint || openChanged ? (
          <p className="font-ft-ui -mt-2 text-sm font-semibold text-ft-deck">
            {[closesHint, openChanged ? (form.open ? t("willOpen") : t("willClose")) : null]
              .filter(Boolean)
              .join(" ")}
          </p>
        ) : null}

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
    </>
  );
}

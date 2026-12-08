"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { UpdateNewsDto } from "@boffmedia/shared";

import { userMessageFrom } from "@/services/boffAPI";
import { useBoffSession } from "@/services/useBoffSession";

import { useSaveArticle } from "../../_hooks/queries";
import { accentFor } from "../../_utils/accents";
import {
  SECTIONS,
  isoToLocalInput,
  localInputToIso,
  sectionToDto,
  type FtArticle,
  type FtSection,
} from "../../_utils/article";
import {
  Button,
  CardFlat,
  EmptyState,
  Field,
  Input,
  Meta,
  Pill,
  Select,
  Textarea,
  Toggle,
} from "../../_components/ui";
import { ArticlePreview } from "./ArticlePreview";
import { LeadControl, type LeadFailure } from "./LeadControl";
import { SaveFailureRow } from "./SaveFailureRow";
import { UploadButton } from "./UploadButton";

const CustomEditor = dynamic(() => import("@/components/shared/ckeditor/TestEditor"), {
  ssr: false,
});

// Caps mirror the API's DTO limits, so the client never sends what it refuses.
const MAX = { title: 255, subtitle: 255, imageUrl: 255, coverFigure: 8, coverLabel: 40 } as const;
// The three SL7 fields carry no `maxLength`: typing past the cap shows the counter and an
// inline error rather than silently dropping characters.
const EXTRA_MAX = { aside: 280, eventFacts: 120 } as const;
const BIG_WORDS = { min: 1, max: 20 } as const;

interface MetaForm {
  title: string;
  subtitle: string;
  section: FtSection;
  imageUrl: string;
  issue: string;
  author: string;
  authorRole: string;
  subcategory: string;
  buttonText: string;
  coverFigure: string;
  coverLabel: string;
  /** null = automatic split. */
  bigWords: number | null;
  exclusive: boolean;
  aside: string;
  /** A `datetime-local` value (viewer-local wall clock), "" = no event. */
  eventAt: string;
  eventFacts: string;
}

function formFrom(article: FtArticle): MetaForm {
  return {
    title: article.title,
    // The RAW subtitle, never `deck`: `deck` falls back to the body's opening
    // sentence, so seeding the input with it would persist that fallback as a
    // real subtitle the moment anything else on this form is saved.
    subtitle: article.subtitle ?? "",
    section: article.section,
    imageUrl: article.imageUrl ?? "",
    issue: article.issue != null ? String(article.issue) : "",
    author: article.author ?? "",
    authorRole: article.authorRole ?? "",
    subcategory: article.subcategory ?? "",
    buttonText: article.buttonText ?? "",
    coverFigure: article.coverFigure ?? "",
    coverLabel: article.coverLabel ?? "",
    bigWords: article.bigWords,
    exclusive: article.exclusive,
    aside: article.aside ?? "",
    eventAt: isoToLocalInput(article.eventAt),
    eventFacts: article.eventFacts ?? "",
  };
}

type Failure = LeadFailure;

export function EditorPane({
  article,
  articles,
  onRequestNew,
}: {
  article: FtArticle | null;
  /** The editor's whole list (drafts included): LeadControl reads the stored copies. */
  articles: FtArticle[];
  onRequestNew: () => void;
}) {
  const t = useTranslations("furrettoday.editor");
  if (!article) {
    return (
      <EmptyState
        className="min-h-[18rem]"
        title={t("emptyTitle")}
        message={t("emptyMessage")}
        actionLabel={t("emptyAction")}
        onAction={onRequestNew}
      />
    );
  }

  // Keyed by id so switching articles gives CKEditor (uncontrolled by design)
  // a clean remount instead of showing the previous article's body.
  return <EditorPaneContent key={article.id} article={article} articles={articles} />;
}

function EditorPaneContent({
  article,
  articles,
}: {
  article: FtArticle;
  articles: FtArticle[];
}) {
  const t = useTranslations("furrettoday");
  const ts = useTranslations("furrettoday.sectionNames");
  const { date } = useFormat();
  const { session } = useBoffSession();
  const token = session?.user?.accessToken ?? "";
  const saveArticle = useSaveArticle();

  const [form, setForm] = useState<MetaForm>(() => formFrom(article));
  const [body, setBody] = useState(article.content);
  const [baseline, setBaseline] = useState<{ form: MetaForm; body: string }>(() => ({
    form: formFrom(article),
    body: article.content,
  }));
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline.form) || body !== baseline.body;
  const leads = article.featured && article.published;

  const eventIso = form.eventAt ? localInputToIso(form.eventAt) : null;
  const errors = {
    aside: form.aside.length > EXTRA_MAX.aside ? t("editor.asideTooLong", { max: EXTRA_MAX.aside }) : null,
    eventAt: form.eventAt && !eventIso ? t("editor.eventAtInvalid") : null,
    eventFacts:
      form.eventFacts.length > EXTRA_MAX.eventFacts
        ? t("editor.eventFactsTooLong", { max: EXTRA_MAX.eventFacts })
        : null,
  };
  const invalid = Boolean(errors.aside || errors.eventAt || errors.eventFacts);

  function set<K extends keyof MetaForm>(key: K, value: MetaForm[K]) {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  }

  const preview = useMemo<FtArticle>(() => {
    const issue = Number.parseInt(form.issue, 10);
    const subtitle = form.subtitle.trim() || null;
    return {
      ...article,
      title: form.title.trim() || t("editor.untitled"),
      subtitle,
      deck: subtitle ?? article.deck,
      section: form.section,
      accent: accentFor(form.section),
      imageUrl: form.imageUrl.trim() || null,
      issue: Number.isFinite(issue) && issue > 0 ? issue : null,
      author: form.author.trim() || null,
      authorRole: form.authorRole.trim() || null,
      coverFigure: form.coverFigure.trim() || null,
      coverLabel: form.coverLabel.trim() || null,
      bigWords: form.bigWords,
      exclusive: form.exclusive,
      aside: form.aside.trim() || null,
      eventAt: eventIso ? new Date(eventIso) : null,
      eventFacts: form.eventFacts.trim() || null,
    };
  }, [article, form, t, eventIso]);

  /**
   * One request carries the body AND the metadata (and, for Publicar / Volver a
   * borrador, `published`): there is no separate body save to race it. Failure is
   * an inline row with the reason and «Reintentar»; the edits stay in the form.
   */
  function send(published?: boolean) {
    if (invalid) return;
    const issue = Number.parseInt(form.issue, 10);
    const data: UpdateNewsDto = {
      title: form.title.trim() || t("editor.untitled"),
      subtitle: form.subtitle.trim() || undefined,
      category: sectionToDto(form.section),
      subcategory: form.subcategory.trim() || undefined,
      content: body,
      buttonText: form.buttonText.trim() || undefined,
      imageUrl: form.imageUrl.trim() || undefined,
      author: form.author.trim() || undefined,
      authorRole: form.authorRole.trim() || undefined,
      issue: Number.isFinite(issue) && issue > 0 ? issue : undefined,
      coverFigure: form.coverFigure.trim() || null,
      coverLabel: form.coverLabel.trim() || null,
      bigWords: form.bigWords,
      exclusive: form.exclusive,
      aside: form.aside.trim() || null,
      eventAt: eventIso,
      eventFacts: form.eventFacts.trim() || null,
      ...(published === undefined ? {} : { published }),
    };
    const sent = { form, body };

    const run = () => {
      setFailure(null);
      saveArticle.mutate(
        { id: article.id, data },
        {
          onSuccess: () => {
            setBaseline(sent);
            setSaved(true);
          },
          onError: (error) =>
            setFailure({
              reason: userMessageFrom(error, t("editor.saveError")),
              retry: run,
            }),
        },
      );
    };
    run();
  }

  const stateChip = saveArticle.isPending
    ? { variant: "info" as const, label: t("editor.saving") }
    : failure
      ? { variant: "bad" as const, label: t("editor.stateFailed") }
      : dirty
        ? { variant: "warn" as const, label: t("editor.stateDirty") }
        : saved
          ? { variant: "ok" as const, label: t("editor.stateSaved") }
          : { variant: "neutral" as const, label: t("editor.noChanges") };

  const busy = saveArticle.isPending;

  return (
    <CardFlat className="overflow-hidden">
      <div className="border-t-ft-hair border-b border-dashed border-ft-ink bg-ft-paper-2 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <span className="mi text-ft-pink-ink">{t("editor.editing", { id: article.id })}</span>
          <div className="flex flex-wrap items-center gap-2.5">
            <Pill variant={article.published ? "ok" : "warn"}>
              {t(article.published ? "editor.statusPublished" : "editor.statusDraft")}
            </Pill>
            {leads ? <Pill variant="accent">{t("editor.statusLead")}</Pill> : null}
            <Pill variant={stateChip.variant}>{stateChip.label}</Pill>
            <Meta>{t("editor.updated", { date: date(article.updatedAt) })}</Meta>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-3 ftw-2300:grid-cols-4 ftc-600:grid-cols-1">
          <Field label={t("editor.titleField")} full counter={{ n: form.title.length, max: MAX.title }}>
            <Input
              value={form.title}
              maxLength={MAX.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>
          <Field label={t("editor.leadField")} full counter={{ n: form.subtitle.length, max: MAX.subtitle }}>
            <Textarea
              rows={2}
              value={form.subtitle}
              maxLength={MAX.subtitle}
              onChange={(e) => set("subtitle", e.target.value)}
              placeholder={t("editor.leadPlaceholder")}
            />
          </Field>
          <Field label={t("editor.sectionField")}>
            <Select
              value={form.section}
              onChange={(e) => set("section", e.target.value as FtSection)}
            >
              {SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {ts(s.id)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("editor.issueField")}>
            <Input
              type="number"
              min={1}
              value={form.issue}
              onChange={(e) => set("issue", e.target.value)}
              placeholder={t("editor.issuePh")}
            />
          </Field>
          <div className="col-span-full flex flex-col gap-2 ftw-2300:order-last">
            <Field label={t("editor.imageUrlField")} counter={{ n: form.imageUrl.length, max: MAX.imageUrl }}>
              <Input
                value={form.imageUrl}
                maxLength={MAX.imageUrl}
                onChange={(e) => set("imageUrl", e.target.value)}
                placeholder={t("editor.imageUrlPh")}
              />
            </Field>
            <UploadButton onUploaded={(url) => set("imageUrl", url)} disabled={busy} />
          </div>
          <Field label={t("editor.authorField")}>
            <Input
              value={form.author}
              onChange={(e) => set("author", e.target.value)}
              placeholder={t("editor.authorPlaceholder")}
            />
          </Field>
          <Field label={t("editor.roleField")}>
            <Input
              value={form.authorRole}
              onChange={(e) => set("authorRole", e.target.value)}
              placeholder={t("editor.rolePlaceholder")}
            />
          </Field>
        </div>

        <details className="mt-3">
          <summary className="font-ft-ui inline-flex min-h-11 cursor-pointer items-center text-sm font-bold">
            {t("editor.moreFields")}
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-3 ftc-600:grid-cols-1">
            <Field label={t("editor.subsectionField")}>
              <Input
                value={form.subcategory}
                onChange={(e) => set("subcategory", e.target.value)}
                placeholder={t("editor.optionalPlaceholder")}
              />
            </Field>
            <Field label={t("editor.buttonTextField")}>
              <Input
                value={form.buttonText}
                onChange={(e) => set("buttonText", e.target.value)}
                placeholder={t("editor.readMorePlaceholder")}
              />
            </Field>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 ftc-600:grid-cols-1">
            <Field
              label={t("editor.asideField")}
              full
              counter={{ n: form.aside.length, max: EXTRA_MAX.aside }}
              error={errors.aside}
            >
              <Textarea
                rows={3}
                value={form.aside}
                onChange={(e) => set("aside", e.target.value)}
                placeholder={t("editor.asidePh")}
              />
            </Field>
            <div>
              <Field label={t("editor.eventAtField")} error={errors.eventAt}>
                <Input
                  type="datetime-local"
                  value={form.eventAt}
                  onChange={(e) => set("eventAt", e.target.value)}
                />
              </Field>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
                <span className="font-ft-ui text-sm font-semibold text-ft-deck">
                  {t("editor.eventAtHint")}
                </span>
                {form.eventAt ? (
                  <Button variant="ghost" size="sm" onClick={() => set("eventAt", "")}>
                    {t("editor.eventAtClear")}
                  </Button>
                ) : null}
              </div>
            </div>
            <Field
              label={t("editor.eventFactsField")}
              counter={{ n: form.eventFacts.length, max: EXTRA_MAX.eventFacts }}
              error={errors.eventFacts}
            >
              <Input
                value={form.eventFacts}
                onChange={(e) => set("eventFacts", e.target.value)}
                placeholder={t("editor.eventFactsPh")}
              />
            </Field>
          </div>
        </details>

        <div className="mt-3 grid grid-cols-2 gap-3 ftc-600:grid-cols-1">
          <Field label={t("editor.figureField")} counter={{ n: form.coverFigure.length, max: MAX.coverFigure }}>
            <Input
              value={form.coverFigure}
              maxLength={MAX.coverFigure}
              onChange={(e) => set("coverFigure", e.target.value)}
              placeholder={t("editor.figurePh")}
            />
          </Field>
          <Field label={t("editor.figureLabelField")} counter={{ n: form.coverLabel.length, max: MAX.coverLabel }}>
            <Input
              value={form.coverLabel}
              maxLength={MAX.coverLabel}
              onChange={(e) => set("coverLabel", e.target.value)}
              placeholder={t("editor.figureLabelPh")}
            />
          </Field>
        </div>
      </div>

      <div className="px-4 pt-3">
        <span className="mi text-ft-pink-ink">{t("editor.bodyHint")}</span>
      </div>

      {previewing ? (
        <ArticlePreview article={preview} />
      ) : (
        <div
          className="ft-article rounded-ft border-ft-hair border-ft-ink mx-4 my-3 overflow-hidden
          [&_.ck-editor\_\_editable]:min-h-[18rem] [&_.ck-editor\_\_editable]:bg-white
          [&_.ck-editor\_\_editable]:px-6 [&_.ck-editor\_\_editable]:py-5
          [&_.ck-editor\_\_editable]:text-[1.0625rem] [&_.ck-editor\_\_editable]:leading-[1.7]
          [&_.ck-editor\_\_editable]:border-0 [&_.ck-editor\_\_editable]:shadow-none
          [&_.ck-editor\_\_editable]:outline-none focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ft-ink [&_.ck-editor\_\_top]:border-0
          [&_.ck-editor\_\_top]:border-b [&_.ck-editor\_\_top]:border-dashed
          [&_.ck-editor\_\_top]:border-ft-ink [&_.ck-toolbar]:border-0
          [&_.ck-toolbar]:px-3 [&_.ck-toolbar]:py-2 [&_.ck.ck-toolbar]:bg-ft-paper-2"
        >
          <CustomEditor
            document={article}
            documentId={article.id}
            documentType={1}
            token={token}
            hideSaveButton
            onDataChange={(html: string) => {
              setSaved(false);
              setBody(html);
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 pb-3 pt-1">
        <div className="flex items-center gap-2">
          <span className="lt font-ft-ui" id="ft-bigwords-label">
            {t("editor.bigWordsField")}
          </span>
          <div role="group" aria-labelledby="ft-bigwords-label" className="flex items-center gap-1.5">
            <Button
              variant="soft"
              size="sm"
              iconOnly
              aria-label={t("editor.bigWordsLess")}
              onClick={() =>
                set("bigWords", form.bigWords != null && form.bigWords > BIG_WORDS.min ? form.bigWords - 1 : null)
              }
              disabled={form.bigWords == null}
            >
              <span aria-hidden="true">−</span>
            </Button>
            <output className="font-ft-ui min-w-[3.5rem] text-center text-sm font-bold" aria-live="polite">
              {form.bigWords ?? t("editor.bigWordsAuto")}
            </output>
            <Button
              variant="soft"
              size="sm"
              iconOnly
              aria-label={t("editor.bigWordsMore")}
              onClick={() =>
                set("bigWords", form.bigWords == null ? BIG_WORDS.min : Math.min(BIG_WORDS.max, form.bigWords + 1))
              }
              disabled={form.bigWords === BIG_WORDS.max}
            >
              <span aria-hidden="true">+</span>
            </Button>
          </div>
        </div>
        <Toggle
          checked={form.exclusive}
          label={t("editor.exclusiveField")}
          variant="pink"
          onChange={() => set("exclusive", !form.exclusive)}
        />
      </div>

      {invalid ? (
        <p role="alert" className="font-ft-ui mx-4 mb-3 text-sm font-bold text-ft-bad">
          {t("editor.fixFields")}
        </p>
      ) : null}

      {failure ? (
        <SaveFailureRow
          className="mx-4 mb-3"
          reason={failure.reason}
          onRetry={failure.retry}
          busy={busy}
        />
      ) : null}

      <div className="border-t-ft-hair flex flex-wrap items-center gap-2 border-t border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <Button
          variant={previewing ? "ink" : "neutral"}
          size="sm"
          aria-pressed={previewing}
          onClick={() => setPreviewing((p) => !p)}
        >
          {t("editor.preview")}
        </Button>
        {article.published ? (
          <Link
            href={`/smartrotom/furrettoday/leer/${article.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-ft-ui inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4"
          >
            {t("editor.viewLive")}
          </Link>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <LeadControl article={article} articles={articles} onFailure={setFailure} />
          <Button variant={dirty ? "accent" : "ghost"} size="sm" onClick={() => send()} disabled={busy || !dirty || invalid}>
            {busy ? t("editor.saving") : t("editor.save")}
          </Button>
          {article.published ? (
            <Button variant="soft" size="sm" onClick={() => send(false)} disabled={busy || invalid}>
              {t("editor.unpublish")}
            </Button>
          ) : (
            <Button variant="accent" size="sm" onClick={() => send(true)} disabled={busy || invalid}>
              {t("editor.publish")}
            </Button>
          )}
        </div>
        {leads ? (
          <p className="w-full text-right text-sm font-semibold text-ft-deck">
            {t("editor.unpublishLeadNote")}
          </p>
        ) : null}
      </div>
    </CardFlat>
  );
}

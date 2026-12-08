"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type {
  FurretIssue,
  FurretQuizResultDto,
  UpdateFurretIssueDto,
} from "@boffmedia/shared";

import { userMessageFrom } from "@/services/boffAPI";

import {
  Button,
  CardFlat,
  Field,
  Input,
  Textarea,
} from "../../../_components/ui";
import { useSaveIssue } from "../../../_hooks/queries";
import { QUIZ_LETTERS } from "../../../_utils/issue";
import { ftToast } from "../../../_utils/toast";
import { SaveFailureRow } from "../../_components/SaveFailureRow";

// Caps mirror the API's DTO (title 80, question 120, option 60, result title 60, text 200).
const MAX = {
  title: 80,
  question: 120,
  option: 60,
  resultTitle: 60,
  resultText: 200,
} as const;
const SIZE = 3;

interface QuizForm {
  title: string;
  questions: { text: string; options: string[] }[];
  results: { title: string; text: string }[];
}

const blank = (): QuizForm => ({
  title: "",
  questions: Array.from({ length: SIZE }, () => ({
    text: "",
    options: ["", "", ""],
  })),
  results: Array.from({ length: SIZE }, () => ({ title: "", text: "" })),
});

function formOf(state: FurretIssue): QuizForm {
  const quiz = state.quiz;
  if (!quiz) return blank();
  return {
    title: quiz.title,
    questions: quiz.questions.map((q) => ({
      text: q.text,
      options: [...q.options],
    })),
    results: QUIZ_LETTERS.map((letter) => {
      const r = quiz.results.find((x) => x.letter === letter);
      return { title: r?.title ?? "", text: r?.text ?? "" };
    }),
  };
}

const trimmed = (f: QuizForm): QuizForm => ({
  title: f.title.trim(),
  questions: f.questions.map((q) => ({
    text: q.text.trim(),
    options: q.options.map((o) => o.trim()),
  })),
  results: f.results.map((r) => ({
    title: r.title.trim(),
    text: r.text.trim(),
  })),
});

const isBlank = (f: QuizForm) =>
  !f.title &&
  f.questions.every((q) => !q.text && q.options.every((o) => !o)) &&
  f.results.every((r) => !r.title && !r.text);

/** Every field the quiz needs, filled and within its cap (the API's exact rules). */
function complete(f: QuizForm): boolean {
  const ok = (v: string, max: number) => v.length >= 1 && v.length <= max;
  return (
    ok(f.title, MAX.title) &&
    f.questions.every(
      (q) =>
        ok(q.text, MAX.question) && q.options.every((o) => ok(o, MAX.option)),
    ) &&
    f.results.every(
      (r) => ok(r.title, MAX.resultTitle) && ok(r.text, MAX.resultText),
    )
  );
}

interface Failure {
  reason: string;
  retry: () => void;
}

/**
 * The «Este número» Test card: a title, three questions with three options
 * each, and the three results (a, b, c: a reader gets the letter they picked
 * most). Nothing reaches Portada until «Guardar número». All blank = no test;
 * partly filled cannot be saved, and the empty fields say so.
 */
export function TestCard({ state }: { state: FurretIssue }) {
  // The form restarts when another issue loads.
  return <TestForm key={state.issue} state={state} />;
}

function TestForm({ state }: { state: FurretIssue }) {
  const t = useTranslations("furrettoday.numero");
  const save = useSaveIssue(state.issue);

  const [form, setForm] = useState<QuizForm>(() => formOf(state));
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const clean = trimmed(form);
  const empty = isBlank(clean);
  const dirty =
    JSON.stringify(clean) !== JSON.stringify(trimmed(formOf(state)));
  const invalid = !empty && !complete(clean);

  const missing = (v: string) =>
    attempted && invalid && v.trim() === "" ? t("testErrMissing") : null;

  function patch(next: (f: QuizForm) => QuizForm) {
    setForm(next);
  }

  function send() {
    setAttempted(true);
    if (invalid) return;

    const data: UpdateFurretIssueDto = {
      quiz: empty
        ? null
        : {
            title: clean.title,
            questions: clean.questions.map((q) => ({
              text: q.text,
              options: q.options,
            })),
            results: clean.results.map((r, i) => ({
              // The generated DTO types the letter as its own enum; the values are the same a/b/c.
              letter: QUIZ_LETTERS[i] as FurretQuizResultDto["letter"],
              title: r.title,
              text: r.text,
            })),
          },
    };
    const run = () => {
      setFailure(null);
      save.mutate(data, {
        onSuccess: () => ftToast(t("saved")),
        onError: (error) =>
          setFailure({
            reason: userMessageFrom(error, t("saveError")),
            retry: run,
          }),
      });
    };
    run();
  }

  const busy = save.isPending;

  return (
    <CardFlat className="overflow-hidden">
      <div className="border-t-ft-hair flex flex-wrap items-center gap-2.5 border-b border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <h2 className="font-ft-display rounded-ft-pill bg-ft-cyan px-3 py-0.5 text-xl text-ft-ink">
          {t("testCardTitle")}
        </h2>
        <Link
          href="/smartrotom/furrettoday#test"
          className="font-ft-ui ml-auto inline-flex min-h-11 items-center px-2 text-sm font-bold underline underline-offset-4"
        >
          {t("viewOnCover")}
        </Link>
      </div>

      <div className="flex flex-col gap-5 p-4">
        <p className="text-sm font-semibold leading-snug text-ft-deck">
          {t("testHelp")}
        </p>

        <Field
          label={t("testTitle")}
          counter={{ n: form.title.length, max: MAX.title }}
          error={missing(form.title)}
        >
          <Input
            value={form.title}
            maxLength={MAX.title}
            placeholder={t("testTitlePh")}
            onChange={(e) => patch((f) => ({ ...f, title: e.target.value }))}
          />
        </Field>

        <div className="grid grid-cols-3 items-start gap-4 ftc-1000:grid-cols-1">
          {form.questions.map((q, qi) => (
            <fieldset
              key={qi}
              className="m-0 flex min-w-0 flex-col gap-3 rounded-ft-md border-2 border-ft-ink bg-ft-paper p-3"
            >
              <legend className="font-ft-display rounded-ft-pill bg-ft-yellow px-2.5 text-base text-ft-ink">
                {t("testQuestionN", { n: qi + 1 })}
              </legend>
              <Field
                label={t("testQuestion")}
                counter={{ n: q.text.length, max: MAX.question }}
                error={missing(q.text)}
              >
                <Input
                  size="sm"
                  value={q.text}
                  maxLength={MAX.question}
                  placeholder={qi === 0 ? t("testQuestionPh") : undefined}
                  onChange={(e) =>
                    patch((f) => ({
                      ...f,
                      questions: f.questions.map((x, k) =>
                        k === qi ? { ...x, text: e.target.value } : x,
                      ),
                    }))
                  }
                />
              </Field>
              <div className="grid grid-cols-1 gap-3 ftc-1000:grid-cols-3 ftc-640:grid-cols-1">
                {q.options.map((o, oi) => (
                  <Field
                    key={oi}
                    label={t("testOptionN", {
                      letter: QUIZ_LETTERS[oi].toUpperCase(),
                    })}
                    counter={{ n: o.length, max: MAX.option }}
                    error={missing(o)}
                  >
                    <Input
                      size="sm"
                      value={o}
                      maxLength={MAX.option}
                      onChange={(e) =>
                        patch((f) => ({
                          ...f,
                          questions: f.questions.map((x, k) =>
                            k === qi
                              ? {
                                  ...x,
                                  options: x.options.map((y, j) =>
                                    j === oi ? e.target.value : y,
                                  ),
                                }
                              : x,
                          ),
                        }))
                      }
                    />
                  </Field>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-ft-ui text-sm font-extrabold uppercase tracking-[0.06em] text-ft-ink">
            {t("testResults")}
          </h3>
          <div className="grid grid-cols-3 gap-3 ftc-640:grid-cols-1">
            {form.results.map((r, ri) => {
              const letter = QUIZ_LETTERS[ri].toUpperCase();
              return (
                <fieldset
                  key={ri}
                  className="m-0 flex min-w-0 flex-col gap-3 rounded-ft-md border-2 border-ft-ink bg-ft-paper p-3"
                >
                  <legend className="font-ft-display rounded-ft-pill bg-ft-pink px-2.5 text-base text-ft-ink">
                    {t("testResultN", { letter })}
                  </legend>
                  <Field
                    label={t("testResultTitle")}
                    counter={{ n: r.title.length, max: MAX.resultTitle }}
                    error={missing(r.title)}
                  >
                    <Input
                      size="sm"
                      value={r.title}
                      maxLength={MAX.resultTitle}
                      onChange={(e) =>
                        patch((f) => ({
                          ...f,
                          results: f.results.map((x, k) =>
                            k === ri ? { ...x, title: e.target.value } : x,
                          ),
                        }))
                      }
                    />
                  </Field>
                  <Field
                    label={t("testResultText")}
                    counter={{ n: r.text.length, max: MAX.resultText }}
                    error={missing(r.text)}
                  >
                    <Textarea
                      size="sm"
                      rows={3}
                      value={r.text}
                      maxLength={MAX.resultText}
                      onChange={(e) =>
                        patch((f) => ({
                          ...f,
                          results: f.results.map((x, k) =>
                            k === ri ? { ...x, text: e.target.value } : x,
                          ),
                        }))
                      }
                    />
                  </Field>
                </fieldset>
              );
            })}
          </div>
        </div>

        {attempted && invalid ? (
          <p
            role="alert"
            className="font-ft-ui text-sm font-bold leading-snug text-ft-bad"
          >
            {t("testErrIncomplete")}
          </p>
        ) : null}

        {failure ? (
          <SaveFailureRow
            reason={failure.reason}
            onRetry={failure.retry}
            busy={busy}
          />
        ) : null}
      </div>

      <div className="border-t-ft-hair flex flex-wrap items-center gap-3 border-t border-dashed border-ft-ink bg-ft-paper-2 px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy || isBlank(trimmed(form))}
          reason={isBlank(trimmed(form)) ? t("testNothingToClear") : undefined}
          onClick={() => {
            setForm(blank());
            setAttempted(false);
          }}
        >
          {t("testClear")}
        </Button>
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

"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { FurretQuiz } from "@boffmedia/shared";

import { QUIZ_LETTERS, quizResult } from "../../_utils/issue";
import { Button } from "../ui";

const LETTER_TONE = ["bg-ft-yellow", "bg-ft-cyan", "bg-ft-pink-soft"] as const;

/**
 * «Test»: three questions, one at a time, three options each. Picking an
 * option moves on; after the third the result card shows the letter picked
 * most (a tie goes to the first letter). Everything is scored here: nothing is
 * sent or stored. «Repetir» starts over. Renders nothing without a quiz.
 */
export function Test({ quiz }: { quiz: FurretQuiz | null | undefined }) {
  if (!quiz) return null;
  return <TestBody quiz={quiz} />;
}

function TestBody({ quiz }: { quiz: FurretQuiz }) {
  const t = useTranslations("furrettoday.test");
  const [answers, setAnswers] = useState<number[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const total = quiz.questions.length;
  const step = answers.length;
  const letter = step >= total ? quizResult(answers) : null;
  const result = letter ? quiz.results.find((r) => r.letter === letter) : undefined;
  const question = quiz.questions[step];

  function pick(index: number) {
    setAnswers((a) => [...a, index]);
  }

  function restart() {
    setAnswers([]);
    headingRef.current?.focus();
  }

  return (
    <section
      id="test"
      aria-labelledby="ft-test"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-cyan-soft"
    >
      <div className="ft-wrap grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-8 gap-y-4 py-7 ftc-640:grid-cols-1 ftw-2300:gap-x-14 ftw-2300:py-10">
        <div className="flex flex-col items-start gap-2">
          <p className="mi text-xs text-ft-pink-ink">{t("kicker")}</p>
          <h2
            id="ft-test"
            ref={headingRef}
            tabIndex={-1}
            className="font-ft-display text-[2.5rem] leading-[0.95] text-ft-ink [text-shadow:3px_3px_0_rgb(var(--ft-yellow))] ftc-1000:text-3xl ftw-2300:text-6xl ftw-3200:text-7xl"
          >
            {quiz.title}
          </h2>
          <p className="text-sm font-semibold text-ft-deck ftw-2300:text-lg">
            {question ? t("progress", { n: step + 1, total }) : t("done")}
          </p>
          <ol aria-hidden="true" className="flex gap-1.5">
            {quiz.questions.map((_, i) => (
              <li
                key={i}
                className={`size-3 rounded-full border-2 border-ft-ink ${
                  i < step ? "bg-ft-pink" : i === step && question ? "bg-ft-yellow" : "bg-white"
                }`}
              />
            ))}
          </ol>
        </div>

        <div className="min-w-0 rounded-ft-md border-[3px] border-ft-ink bg-white p-4 shadow-ft-pop ftw-2300:p-7">
          {question ? (
            <div role="group" aria-labelledby="ft-test-q" className="flex flex-col gap-3 ftw-2300:gap-5">
              <p
                id="ft-test-q"
                aria-live="polite"
                className="font-ft-deck text-xl font-bold leading-snug text-ft-ink ftw-2300:text-3xl"
              >
                {question.text}
              </p>
              <ul className="flex flex-col gap-2.5">
                {question.options.map((option, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => pick(i)}
                      className={`font-ft-ui border-ft flex min-h-11 w-full items-center gap-3 rounded-ft-md border-ft-ink px-3 py-2 text-left text-base font-bold leading-snug text-ft-ink shadow-ft-pop-sm transition-[transform,box-shadow] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-ft-pop-md active:translate-x-px active:translate-y-px motion-reduce:transition-none ftw-2300:min-h-16 ftw-2300:text-2xl ${LETTER_TONE[i]}`}
                    >
                      <span
                        aria-hidden="true"
                        className="font-ft-display grid size-8 shrink-0 place-items-center rounded-full border-2 border-ft-ink bg-white text-lg leading-none ftw-2300:size-11 ftw-2300:text-2xl"
                      >
                        {QUIZ_LETTERS[i].toUpperCase()}
                      </span>
                      <span className="min-w-0 break-words">{option}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div role="status" className="flex flex-col items-start gap-2.5 ftw-2300:gap-4">
              <p className="mi text-xs text-ft-pink-ink">{t("youAre")}</p>
              {result ? (
                <>
                  <p className="font-ft-display text-4xl leading-none text-ft-ink ftw-2300:text-6xl">
                    {result.title}
                  </p>
                  <p className="font-ft-deck text-lg leading-relaxed text-ft-body ftw-2300:text-2xl">
                    {result.text}
                  </p>
                </>
              ) : null}
              <Button variant="neutral" size="md" onClick={restart}>
                {t("repeat")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

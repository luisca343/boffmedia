"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { FurretIssue } from "@boffmedia/shared";

import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";

import { SUBMISSION_QUOTA, useSendSubmission } from "../../_hooks/queries";
import { ftToast } from "../../_utils/toast";
import { Button, Field, FurretMascot, Textarea } from "../ui";

const MAX_TEXT = 300;
// Furret's reply bubbles alternate between two tones.
const REPLY_TONES = ["bg-ft-yellow", "bg-ft-cyan"] as const;

/**
 * «Cartas a Furret» (`#cartas`): up to two published letters (the question and
 * Furret's reply) and the form to write one. Like the photo, a player gets one
 * letter per issue: after sending, a confirmation replaces the form, and a 409
 * from the server (already sent) shows the same. Letters appear here only once
 * Redacción answers and publishes them.
 */
export function CartasAFurret({ issue }: { issue: FurretIssue }) {
  const t = useTranslations("furrettoday.cartas");
  const uuid = useRotomUuid();
  const send = useSendSubmission();

  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<"sent" | "quota" | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const letters = issue.letters;

  function fail(message: string) {
    setError(message);
    areaRef.current?.focus();
  }

  function submit() {
    const clean = text.trim();
    if (!clean) return fail(t("errEmpty"));
    setError(null);
    send.mutate(
      { kind: "carta", text: clean },
      {
        onSuccess: () => {
          setDone("sent");
          setOpen(false);
          setText("");
          ftToast(t("toastSent"));
        },
        onError: (e) => {
          if (apiErrorCodeFrom(e) === SUBMISSION_QUOTA) {
            setDone("quota");
            setOpen(false);
            return;
          }
          fail(userMessageFrom(e, t("errSend")));
        },
      },
    );
  }

  function start() {
    if (!uuid) {
      setAsked(true);
      return;
    }
    setOpen(true);
  }

  return (
    <section
      id="cartas"
      aria-labelledby="ft-cartas"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-pink-soft"
    >
      <div className="ft-wrap flex flex-col gap-4 py-6 ftw-2300:gap-6 ftw-2300:py-9">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <FurretMascot role="mascot" size={88} className="-rotate-6" />
          <h2
            id="ft-cartas"
            className="font-ft-display text-[2.5rem] leading-[0.95] text-ft-pink [text-shadow:4px_4px_0_rgb(var(--ft-ink))] ftc-1000:text-3xl ftw-2300:text-6xl ftw-3200:text-7xl"
          >
            {t("title")}
          </h2>
          <span className="font-ft-deck text-lg italic ftw-2300:text-2xl">{t("tagline")}</span>
        </div>

        {letters.length > 0 ? (
          <ul className="grid grid-cols-2 gap-5 ftc-1000:grid-cols-1 ftw-2300:gap-8">
            {letters.map((letter, i) => (
              <li key={letter.id} className="flex flex-col gap-2.5">
                <div className="max-w-[88%] self-start rounded-[18px_18px_18px_4px] border-[3px] border-ft-ink bg-white px-3.5 py-2.5">
                  {letter.by ? <p className="mi text-xs text-ft-deck">{letter.by}</p> : null}
                  <p className="text-base leading-snug ftw-2300:text-xl">{letter.text}</p>
                </div>
                <div
                  className={`max-w-[88%] self-end rounded-[18px_18px_4px_18px] border-[3px] border-ft-ink px-3.5 py-2.5 shadow-[4px_5px_0_rgb(var(--ft-ink))] ${REPLY_TONES[i % REPLY_TONES.length]}`}
                >
                  <p className="mi text-xs">{t("furretReplies")}</p>
                  <p className="font-ft-deck text-lg font-bold leading-snug ftw-2300:text-2xl">
                    {letter.reply}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-ft-deck text-xl italic">{t("empty")}</p>
        )}

        {done ? (
          <div
            role="status"
            className="max-w-[35rem] self-start rounded-ft-md border-[3px] border-ft-ink bg-ft-yellow px-3.5 py-2.5"
          >
            <p className="text-base font-bold leading-snug">
              {done === "sent" ? t("sent") : t("quota")}
            </p>
          </div>
        ) : open ? (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex w-full max-w-[35rem] flex-col gap-3 rounded-[18px_18px_18px_4px] border-[3px] border-ft-ink bg-white p-3.5 shadow-[4px_5px_0_rgb(var(--ft-ink))] ftw-2300:max-w-[50rem]"
          >
            <Field label={t("label")} error={error} counter={{ n: text.length, max: MAX_TEXT }}>
              <Textarea
                ref={areaRef}
                size="sm"
                rows={3}
                // The kit's Textarea merges pill and box radius by string order; the pill wins.
                className="!rounded-ft-md"
                value={text}
                maxLength={MAX_TEXT}
                placeholder={t("placeholder")}
                onChange={(e) => {
                  setText(e.target.value);
                  if (error) setError(null);
                }}
              />
            </Field>
            <p className="text-sm leading-snug text-ft-deck">{t("note")}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="accent" size="sm" loading={send.isPending}>
                {send.isPending ? t("sending") : t("submit")}
              </Button>
              <Button
                type="button"
                variant="neutral"
                size="sm"
                disabled={send.isPending}
                onClick={() => {
                  setOpen(false);
                  setError(null);
                }}
              >
                {t("cancel")}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex">
              <Button variant="accent" size="md" onClick={start}>
                {t("start")}
              </Button>
            </div>
            {asked && !uuid ? (
              <p
                role="alert"
                className="max-w-[35rem] rounded-ft-md border-2 border-ft-ink bg-white px-3.5 py-2.5 text-sm font-bold leading-snug"
              >
                {t("signedOut")}
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}

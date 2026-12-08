"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { FurretIssue, FurretPublicSubmission } from "@boffmedia/shared";

import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import { takeScreenshot } from "@/services/mcef/mcefApi";

import { SUBMISSION_QUOTA, useSendSubmission } from "../../_hooks/queries";
import { ftToast } from "../../_utils/toast";
import { Button, Field, Input } from "../ui";

// Mirrors the API: jpg / png / webp, 8 MB, caption 120.
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_CAPTION = 120;
const MAX_WIDTH = 1920;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const sizeLabel = (bytes: number) =>
  bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

/**
 * An in-game screenshot comes back as a data URL of the whole window (often
 * 4K). Draw it onto a canvas no wider than 1920 and keep it as a JPEG, which
 * lands well under the 8 MB cap.
 */
async function downscale(dataUrl: string): Promise<File> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
  if (!blob) throw new Error("no blob");
  return new File([blob], "captura.jpg", { type: "image/jpeg" });
}

function Polaroid({
  photo,
  label,
  className,
  alt,
}: {
  photo: FurretPublicSubmission;
  label?: string;
  className?: string;
  alt: string;
}) {
  return (
    <figure
      className={[
        "relative box-border border-[3px] border-white bg-white p-2.5 pb-0 text-ft-ink",
        className ?? "",
      ].join(" ")}
    >
      <img
        src={photo.imageUrl ?? ""}
        alt={alt}
        loading="lazy"
        className="block aspect-[16/10] w-full border-2 border-ft-ink object-cover"
      />
      {label ? (
        <span className="font-ft-display absolute -right-3 top-3 rotate-6 border-[3px] border-ft-ink bg-ft-yellow px-3 py-1 text-xl leading-none shadow-[3px_4px_0_rgb(var(--ft-ink))]">
          {label}
        </span>
      ) : null}
      <figcaption className="flex flex-col gap-0.5 px-1 pb-2.5 pt-2">
        {photo.text ? (
          <span className="font-ft-ui text-base font-bold leading-snug">{photo.text}</span>
        ) : null}
        {photo.by ? <span className="mi text-xs text-ft-deck">{photo.by}</span> : null}
      </figcaption>
    </figure>
  );
}

/**
 * «Foto de la semana» (`#foto`): the winning reader photo with its finalists,
 * or the empty prompt, and the form to send one. A player gets one photo per
 * issue: after sending, the form is replaced by «recibida»; a 409 from the
 * server (already sent) shows the same confirmation. In Minecraft the picture
 * is a screenshot of the game; outside it, a file from the device.
 */
export function FotoSemana({ issue }: { issue: FurretIssue }) {
  const t = useTranslations("furrettoday.foto");
  const uuid = useRotomUuid();
  const inGame = useIsMinecraft();
  const send = useSendSubmission();

  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [done, setDone] = useState<"sent" | "quota" | null>(null);
  const pickerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const winner = issue.winnerPhoto;
  const finalists = issue.finalistPhotos;
  const busy = send.isPending || capturing;

  function fail(message: string) {
    setError(message);
    pickerRef.current?.focus();
  }

  function accept(next: File) {
    if (!TYPES.includes(next.type)) return fail(t("errType"));
    if (next.size > MAX_BYTES) return fail(t("errSize"));
    setError(null);
    setFile(next);
  }

  async function capture() {
    setCapturing(true);
    try {
      const shot = await takeScreenshot({ includeUI: false, format: "png", quality: 90 });
      if (!shot.success || !shot.image) return fail(t("errCapture"));
      accept(await downscale(shot.image));
    } catch {
      fail(t("errCapture"));
    } finally {
      setCapturing(false);
    }
  }

  function pick() {
    if (inGame) void capture();
    else inputRef.current?.click();
  }

  function submit() {
    if (!file) return fail(t("errNoImage"));
    setError(null);
    send.mutate(
      { kind: "foto", text: caption.trim(), image: file },
      {
        onSuccess: () => {
          setDone("sent");
          setOpen(false);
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
      id="foto"
      aria-labelledby="ft-foto"
      className="border-x-0 border-t-0 border-b-[6px] border-ft-ink bg-ft-ink text-white"
    >
      <div className="ft-wrap grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-8 py-7 ftc-1000:gap-5 ftc-600:grid-cols-1 ftw-2300:gap-14 ftw-2300:py-10">
        {winner ? (
          <Polaroid
            photo={winner}
            label={t("winnerBadge")}
            alt={t("photoAlt", { name: winner.by ?? "—" })}
            className="-rotate-2 justify-self-center shadow-[9px_10px_0_rgb(var(--ft-pink))] w-full max-w-[32.5rem] ftw-2300:max-w-[48rem] ftc-600:rotate-0"
          />
        ) : (
          <div className="ft-halftone font-ft-display grid aspect-[16/10] w-full max-w-[32.5rem] -rotate-2 place-items-center justify-self-center border-[3px] border-dashed border-white bg-ft-yellow p-5 text-center text-ft-ink ftw-2300:max-w-[48rem] ftc-600:rotate-0">
            <span className="border-[3px] border-ft-ink bg-white px-3.5 py-1.5 text-2xl leading-none ftw-2300:text-4xl">
              {t("noWinner")}
            </span>
          </div>
        )}

        <div className="flex flex-col items-start gap-3">
          <h2
            id="ft-foto"
            className="font-ft-display text-[2.5rem] leading-[0.95] text-ft-yellow [text-shadow:4px_4px_0_rgb(var(--ft-pink))] ftc-1000:text-3xl ftw-2300:text-6xl ftw-3200:text-7xl"
          >
            {t("title")}
          </h2>
          <p className="max-w-[30rem] text-base leading-relaxed text-white ftw-2300:max-w-[44rem] ftw-2300:text-xl">
            {t("intro")}
          </p>

          {finalists.length > 0 ? (
            <div>
              <p className="mi mb-1.5 text-xs text-white/80">{t("finalists")}</p>
              <ul className="flex flex-wrap gap-3.5">
                {finalists.map((f, i) => (
                  <li key={f.id} className={i % 2 === 0 ? "-rotate-3" : "rotate-2"}>
                    <figure className="w-32 bg-white p-1 pb-0 text-ft-ink ftw-2300:w-44">
                      <img
                        src={f.imageUrl ?? ""}
                        alt={t("photoAlt", { name: f.by ?? "—" })}
                        loading="lazy"
                        className="block aspect-[4/3] w-full object-cover"
                      />
                      <figcaption className="font-ft-ui truncate px-0.5 pb-1 pt-0.5 text-center text-xs font-bold">
                        {f.by ?? ""}
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {done ? (
            <div
              role="status"
              className="flex max-w-[30rem] flex-wrap items-center gap-3 rounded-ft-md border-[3px] border-white bg-ft-yellow px-3.5 py-2.5 text-ft-ink"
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
              className="flex w-full max-w-[30rem] flex-col gap-3 rounded-ft-md border-[3px] border-white bg-ft-paper p-3.5 text-ft-ink ftw-2300:max-w-[44rem]"
            >
              <input
                ref={inputRef}
                type="file"
                accept={TYPES.join(",")}
                hidden
                onChange={(e) => {
                  const next = e.target.files?.[0];
                  e.target.value = "";
                  if (next) accept(next);
                }}
              />
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  ref={pickerRef}
                  type="button"
                  variant="cyan"
                  size="sm"
                  loading={capturing}
                  disabled={send.isPending}
                  onClick={pick}
                >
                  {inGame ? t("pickGame") : t("pickFile")}
                </Button>
                <span className="mi min-w-0 break-words text-xs">
                  {file ? t("picked", { name: file.name, size: sizeLabel(file.size) }) : t("noFile")}
                </span>
              </div>
              {error ? (
                <p role="alert" className="font-ft-ui text-sm font-bold leading-snug text-ft-bad">
                  {error}
                </p>
              ) : null}
              <Field label={t("caption")} counter={{ n: caption.length, max: MAX_CAPTION }}>
                <Input
                  size="sm"
                  value={caption}
                  maxLength={MAX_CAPTION}
                  placeholder={t("captionPh")}
                  onChange={(e) => setCaption(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="accent" size="sm" loading={send.isPending} disabled={busy}>
                  {send.isPending ? t("sending") : t("submit")}
                </Button>
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  disabled={busy}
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
              <Button variant="neutral" size="md" onClick={start} className="shadow-[3px_4px_0_rgb(var(--ft-pink))]">
                {t("start")}
              </Button>
              {asked && !uuid ? (
                <p
                  role="alert"
                  className="max-w-[30rem] rounded-ft-md border-2 border-ft-ink bg-white px-3.5 py-2.5 text-sm font-bold leading-snug text-ft-ink"
                >
                  {t("signedOut")}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

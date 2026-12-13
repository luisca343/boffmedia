"use client"

// PAPER — but a card ON the paper: the carné is its own pale-blue laminate, so its ink is
// `ps-info-*` and `ps-ink`, never desk chrome. One of the three boxed objects of the book
// (with the photo and the paper slips); everything else on the leaf is ruled.

import { useLocale, useTranslations } from "next-intl"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { docDate, expiryDate } from "../../_utils/dates"
import { passportUrl, qrModules } from "../../_utils/qr"
import { playtime } from "../../_utils/stats"
import type { ChapterProps } from "../Leaf"
import { PassportPhoto } from "../PassportPhoto"
import { Button, Icon } from "../ui"
import { LeafHead, profileClass } from "./Indice"
import { medalsEarned, mrzLines } from "./Identidad"

const LAMINATE = {
  background:
    "repeating-radial-gradient(circle at 28% 124%, transparent 0 6px, rgba(40,90,150,.06) 6px 7px), linear-gradient(135deg, #eaf0f8, #dde8f4 48%, #cedcee)",
}
const BAND = { background: "linear-gradient(90deg, #14223b, #2f5f99)" }
const SCANLINE = { background: "linear-gradient(180deg, transparent, rgb(var(--ps-teal) / .55), transparent)" }

/** Quiet zone around the code, in modules: the QR standard asks for four. */
const QUIET = 4

/**
 * A real QR code, drawn as ONE svg `<path>` (a unit square per dark module). The library only
 * gives the matrix; there is no `toString`, no `innerHTML`.
 */
function QrCode({ text, label }: { text: string; label: string }) {
  const { d, size } = useMemo(() => {
    const modules = qrModules(text)
    const side = modules.length + QUIET * 2
    let path = ""
    modules.forEach((row, y) =>
      row.forEach((on, x) => {
        if (on) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`
      }),
    )
    return { d: path, size: side }
  }, [text])

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className="block h-auto w-full">
      <path d={d} fill="rgb(var(--ps-ink))" />
    </svg>
  )
}

function Field({ label, value, wide, mono }: { label: string; value: ReactNode; wide?: boolean; mono?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "col-span-2")}>
      {/* unslop-anything-ignore tracked-caps-label */}
      <dt className="font-ps-mono text-[0.6875rem] font-medium uppercase tracking-[.12em] text-ps-info-deep">{label}</dt>
      <dd
        className={cn(
          "ps-num truncate text-ps-ink",
          mono
            ? "font-ps-mono text-[0.78125rem] font-semibold group-data-[mode=compact]/book:text-[0.71875rem]"
            : "font-ps text-[0.9375rem] font-semibold leading-[1.15] tracking-[-.01em] group-data-[mode=narrow]/book:text-sm group-data-[mode=compact]/book:text-[0.78125rem]",
        )}
      >
        {value}
      </dd>
    </div>
  )
}

export function Carne({ book }: ChapterProps) {
  const t = useTranslations("pasaporte")
  const locale = useLocale()
  const profile = book.data.profile.data
  const stats = book.data.stats
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  if (!profile) return null

  const issued = profile.memberSince ?? profile.createdAt
  const medals = medalsEarned(book)
  const lines = mrzLines(book, profile)
  const hours = stats.data ? playtime(stats.data).hours : null

  async function copy() {
    if (!profile) return
    try {
      await navigator.clipboard.writeText(profile.trainerId)
    } catch {
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <LeafHead>{t("carne.heading")}</LeafHead>

      <div
        style={LAMINATE}
        className="relative flex-none overflow-hidden rounded-[14px] border border-ps-info/35 shadow-[0_5px_16px_rgba(40,60,90,.22),inset_0_1px_0_rgba(255,255,255,.8)]"
      >
        <div style={BAND} className="flex items-center gap-2.5 px-3.5 py-2.5 text-white group-data-[mode=compact]/book:px-2.5 group-data-[mode=compact]/book:py-1.5">
          <Icon name="shield" className="h-6 w-6 flex-none opacity-85 group-data-[mode=compact]/book:h-[18px] group-data-[mode=compact]/book:w-[18px] group-data-[pw=296]/book:hidden group-data-[pw=320]/book:hidden" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-ps-ceremony text-base text-white group-data-[mode=compact]/book:text-[0.84375rem] group-data-[pw=296]/book:text-[0.90625rem]">
              {t("carne.cardTitle")}
            </p>
            {/* unslop-anything-ignore tracked-caps-label */}
            <p className="truncate font-ps-mono text-[0.6875rem] font-medium uppercase tracking-[.16em] text-white/80">
              {t("carne.authorityShort")}
              <span className="group-data-[mode=narrow]/book:hidden group-data-[mode=phone]/book:hidden"> · {t("carne.authorityLong")}</span>
            </p>
          </div>
          {/* unslop-anything-ignore tracked-caps-label */}
          <span className="flex-none rounded-[5px] border border-white/50 px-2 py-[3px] font-ps-mono text-[0.6875rem] font-bold tracking-[.08em] text-white">
            {t("carne.badge")}
          </span>
        </div>

        <div className="flex gap-3.5 p-3.5 group-data-[mode=narrow]/book:gap-2.5 group-data-[mode=narrow]/book:p-3 group-data-[mode=compact]/book:gap-2 group-data-[mode=compact]/book:px-2.5 group-data-[mode=compact]/book:py-2 group-data-[mode=phone]/book:flex-wrap group-data-[mode=phone]/book:gap-2.5">
          <div className="w-[92px] flex-none self-start rounded-[7px] border border-ps-info/30 bg-white p-[5px] group-data-[mode=narrow]/book:w-[76px] group-data-[mode=compact]/book:w-[54px] group-data-[mode=compact]/book:p-[3px] group-data-[mode=phone]/book:w-[70px]">
            <PassportPhoto uuid={book.uuid ?? profile.uuid} size={80} />
          </div>

          <dl className="grid min-w-0 flex-1 grid-cols-2 content-start gap-x-3 gap-y-2 group-data-[mode=compact]/book:gap-x-2 group-data-[mode=compact]/book:gap-y-1 group-data-[mode=phone]/book:basis-[180px]">
            <Field label={t("carne.field.holder")} value={profile.username} wide />
            <Field label={t("carne.field.number")} value={profile.trainerId} wide mono />
            <Field label={t("carne.field.class")} value={profileClass(t, profile)} />
            <Field label={t("carne.field.hours")} value={hours === null ? "—" : t("carne.hoursValue", { h: hours })} />
            <Field label={t("carne.field.region")} value={profile.region} />
            <Field label={t("carne.field.medals")} value={medals === null ? "—" : String(medals).padStart(2, "0")} />
            <Field label={t("carne.field.issued")} value={docDate(issued, locale)} />
            <Field label={t("carne.field.expires")} value={docDate(expiryDate(issued), locale)} />
          </dl>

          <div className="relative w-[104px] flex-none text-center group-data-[mode=narrow]/book:w-[88px] group-data-[mode=compact]/book:w-[70px] group-data-[mode=phone]/book:mx-auto group-data-[mode=phone]/book:w-24">
            <div className="relative overflow-hidden rounded-[7px] border border-ps-info/30 bg-[#f5efe1] p-[5px]">
              <QrCode text={passportUrl(book.uuid ?? profile.uuid)} label={t("carne.qrAlt")} />
              <span
                aria-hidden="true"
                style={SCANLINE}
                className="ps-uv-only pointer-events-none absolute inset-x-[5px] h-3.5 animate-ps-qrscan [animation-iteration-count:2] motion-reduce:animate-none"
              />
            </div>
            <p
              className={cn(
                "mt-1.5 flex items-center justify-center gap-1 whitespace-nowrap font-ps-mono text-[0.6875rem] font-medium tracking-[.04em] group-data-[mode=compact]/book:text-[0.625rem] group-data-[mode=compact]/book:tracking-normal",
                book.uv ? "font-bold text-ps-ok" : "text-ps-info-deep",
              )}
            >
              {book.uv ? (
                <>
                  <Icon name="check" className="h-3 w-3" />
                  {t("carne.verified")}
                </>
              ) : (
                profile.trainerId
              )}
            </p>
          </div>
        </div>

        {lines && (
          <p
            aria-hidden="true"
            className="ps-num mx-3.5 mb-3.5 overflow-hidden whitespace-nowrap rounded-b-md border-t border-ps-info/25 bg-white/55 px-2 py-1.5 font-ps-mono text-[0.6875rem] font-medium tracking-[.12em] text-ps-info-deep group-data-[mode=compact]/book:mx-2.5 group-data-[mode=compact]/book:mb-2 group-data-[mode=compact]/book:px-1.5 group-data-[mode=compact]/book:py-[3px] group-data-[mode=compact]/book:tracking-[.04em] group-data-[mode=narrow]/book:tracking-[.03em] group-data-[mode=phone]/book:tracking-normal group-data-[pw=296]/book:text-[0.59375rem] group-data-[pw=320]/book:text-[0.65625rem]"
          >
            {lines[0]}
          </p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2 group-data-[mode=compact]/book:mt-2">
        {!book.visitor && (
          <>
            <Button
              variant="paper"
              size="md"
              onClick={copy}
              className="min-w-[182px] group-data-[mode=compact]/book:h-8 group-data-[mode=compact]/book:min-w-0 group-data-[mode=compact]/book:text-xs group-data-[mode=phone]/book:w-full"
            >
              <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
              {copied ? t("carne.copied") : t("carne.copy")}
            </Button>
            <span role="status" className="sr-only">
              {copied ? t("carne.copied") : ""}
            </span>
          </>
        )}
        {book.uv && (
          <p className="ps-num flex items-center gap-1.5 font-ps-mono text-[0.71875rem] font-semibold text-ps-teal-deep">
            <Icon name="shield" className="h-3.5 w-3.5" />
            {t("uv.verified", { date: docDate(new Date(), locale) })}
          </p>
        )}
      </div>

      <p className="mt-2.5 text-[0.71875rem] leading-[1.4] text-ps-ink-soft group-data-[mode=compact]/book:hidden">
        {t("carne.note")}
      </p>
    </>
  )
}
